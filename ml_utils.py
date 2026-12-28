"""Shared data preparation, evaluation, and artifact helpers."""

from __future__ import annotations

import json
from io import BytesIO
from pathlib import Path
from typing import Any
from urllib.error import URLError
from urllib.request import urlopen
from zipfile import BadZipFile, ZipFile

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "bank-additional-full.csv"
ARTIFACT_DIR = ROOT / "artifacts"
TARGET = "y"
POSITIVE_LABEL = "yes"
RANDOM_STATE = 42
CALL_CAPACITY = 5_000
REFERENCE_POPULATION = 41_188
TOP_FRACTION = CALL_CAPACITY / REFERENCE_POPULATION
UCI_ARCHIVE_URL = "https://archive.ics.uci.edu/static/public/222/bank+marketing.zip"

RAW_FEATURES = [
    "age", "job", "marital", "education", "default", "housing", "loan",
    "contact", "month", "day_of_week", "campaign", "pdays", "previous",
    "poutcome", "emp.var.rate", "cons.price.idx", "cons.conf.idx",
    "euribor3m", "nr.employed",
]
CATEGORICAL_COLUMNS = [
    "job", "marital", "education", "default", "housing", "loan",
    "contact", "month", "day_of_week", "poutcome",
]
NUMERIC_COLUMNS = [
    "age", "campaign", "pdays", "previous", "emp.var.rate",
    "cons.price.idx", "cons.conf.idx", "euribor3m", "nr.employed",
    "was_contacted_before",
]


def prepare_features(frame: pd.DataFrame) -> pd.DataFrame:
    """Create call-time features and reject post-call duration leakage."""
    result = frame.drop(columns=["duration"], errors="ignore").copy()
    if "pdays" in result:
        result["was_contacted_before"] = (result["pdays"] != 999).astype(int)
        result["pdays"] = result["pdays"].where(result["pdays"] != 999, 0)
    return result


def download_dataset(path: Path = DATA_PATH) -> None:
    """Fetch the official UCI archive and extract its full additional dataset."""
    try:
        with urlopen(UCI_ARCHIVE_URL, timeout=60) as response:
            archive_bytes = response.read()
        with ZipFile(BytesIO(archive_bytes)) as archive:
            nested_name = next(
                name for name in archive.namelist() if name.endswith("bank-additional.zip")
            )
            nested_bytes = archive.read(nested_name)
        with ZipFile(BytesIO(nested_bytes)) as nested:
            csv_name = next(
                name for name in nested.namelist() if name.endswith("bank-additional-full.csv")
            )
            path.write_bytes(nested.read(csv_name))
    except (URLError, BadZipFile, StopIteration) as exc:
        raise RuntimeError(
            f"Could not download the UCI Bank Marketing dataset from {UCI_ARCHIVE_URL}. "
            f"Download bank-additional-full.csv manually and place it at {path}."
        ) from exc


def load_data(path: Path = DATA_PATH) -> tuple[pd.DataFrame, pd.Series, dict[str, Any]]:
    """Load and validate the semicolon-separated UCI source dataset."""
    if not path.is_file():
        print(f"Dataset not found at {path}; downloading the official UCI archive.")
        download_dataset(path)
    frame = pd.read_csv(path, sep=";")
    expected = set(RAW_FEATURES + ["duration", TARGET])
    if set(frame.columns) != expected or len(frame.columns) != 21:
        raise ValueError(
            "Unexpected dataset schema; expected the 21-column "
            "bank-additional-full.csv file from UCI."
        )
    if frame[TARGET].isna().any() or not set(frame[TARGET].unique()) <= {"yes", "no"}:
        raise ValueError("Target y must contain only non-missing 'yes'/'no' labels.")

    missing_cells = int(frame.isna().sum().sum())
    duplicate_rows = int(frame.duplicated().sum())
    unknown_counts = {
        str(column): int(count)
        for column, count in frame.select_dtypes(include="object")
        .eq("unknown").sum().items()
        if count
    }
    class_counts = frame[TARGET].value_counts().to_dict()
    class_balance = {
        str(label): {
            "count": int(count),
            "share": float(count / len(frame)),
        }
        for label, count in class_counts.items()
    }
    print(
        f"Data quality: missing_cells={missing_cells}, "
        f"duplicate_rows={duplicate_rows}, "
        f"unknown_values={sum(unknown_counts.values()):,}"
    )
    feature_schema = {}
    for column in RAW_FEATURES:
        if column in CATEGORICAL_COLUMNS:
            feature_schema[column] = {
                "type": "categorical",
                "categories": sorted(str(value) for value in frame[column].unique()),
            }
        else:
            feature_schema[column] = {
                "type": "numeric",
                "minimum": float(frame[column].min()),
                "maximum": float(frame[column].max()),
                "integer": column in {"age", "campaign", "pdays", "previous"},
            }
    print(
        f"Target balance: yes={class_balance['yes']['share']:.1%} "
        f"({class_balance['yes']['count']:,}), "
        f"no={class_balance['no']['share']:.1%} "
        f"({class_balance['no']['count']:,})"
    )

    # Remove duration before producing any split: it is only known after a call.
    X = frame.drop(columns=[TARGET, "duration"])
    X = prepare_features(X)
    y = frame[TARGET].copy()
    validation = {
        "rows": int(len(frame)),
        "columns": int(len(frame.columns)),
        "missing_cells": missing_cells,
        "duplicate_rows": duplicate_rows,
        "unknown_counts": unknown_counts,
        "class_balance": class_balance,
        "feature_schema": feature_schema,
        "dropped_columns": ["duration"],
    }
    return X, y, validation


def make_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            ("categorical", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL_COLUMNS),
            ("numeric", StandardScaler(), NUMERIC_COLUMNS),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )


def make_pipeline(classifier: Any) -> Pipeline:
    return Pipeline(
        [("preprocessor", make_preprocessor()), ("classifier", classifier)]
    )


def top_k_metrics(
    y_true: pd.Series,
    probabilities: np.ndarray,
    fraction: float = TOP_FRACTION,
) -> dict[str, float | int]:
    """Evaluate the best-scored fraction of the evaluated population."""
    k = max(1, int(np.ceil(len(y_true) * fraction)))
    order = np.argsort(probabilities)[::-1][:k]
    prevalence = float(np.mean(np.asarray(y_true) == POSITIVE_LABEL))
    precision_at_k = float(
        np.mean(np.asarray(y_true)[order] == POSITIVE_LABEL)
    )
    return {
        "k": k,
        "population": int(len(y_true)),
        "fraction": float(fraction),
        "precision_at_top12_pct": precision_at_k,
        "lift_at_top12_pct": float(precision_at_k / prevalence) if prevalence else 0.0,
        "random_precision": prevalence,
    }


def evaluate_model(
    model: Pipeline, X: pd.DataFrame, y: pd.Series
) -> dict[str, Any]:
    probabilities = model.predict_proba(X)[:, list(model.classes_).index(POSITIVE_LABEL)]
    predictions = model.predict(X)
    ranking = top_k_metrics(y, probabilities)
    return {
        "roc_auc": float(roc_auc_score(y, probabilities)),
        "pr_auc": float(
            average_precision_score(y, probabilities, pos_label=POSITIVE_LABEL)
        ),
        "f1": float(f1_score(y, predictions, pos_label=POSITIVE_LABEL, zero_division=0)),
        "recall": float(recall_score(y, predictions, pos_label=POSITIVE_LABEL, zero_division=0)),
        "precision": float(precision_score(y, predictions, pos_label=POSITIVE_LABEL, zero_division=0)),
        "precision_at_top12_pct": ranking["precision_at_top12_pct"],
        "lift_at_top12_pct": ranking["lift_at_top12_pct"],
        "top_k": ranking["k"],
        "top_fraction": ranking["fraction"],
        "confusion_matrix": confusion_matrix(
            y, predictions, labels=["no", "yes"]
        ).tolist(),
    }


def benchmark_row(name: str, cv_results: dict[str, np.ndarray]) -> dict[str, Any]:
    return {
        "model": name,
        **{
            metric: float(np.mean(cv_results[f"test_{metric}"]))
            for metric in ("roc_auc", "average_precision", "f1", "precision", "recall")
        },
    }


def build_lift_curve(
    y_true: pd.Series, probabilities: np.ndarray
) -> dict[str, Any]:
    order = np.argsort(probabilities)[::-1]
    labels = (np.asarray(y_true)[order] == POSITIVE_LABEL).astype(int)
    total_positives = int(labels.sum())
    rows = []
    for decile in range(1, 11):
        end = int(np.ceil(len(labels) * decile / 10))
        selected = labels[:end]
        precision = float(selected.mean()) if len(selected) else 0.0
        recall = float(selected.sum() / total_positives) if total_positives else 0.0
        prevalence = float(labels.mean()) if len(labels) else 0.0
        rows.append(
            {
                "decile": decile,
                "population_fraction": decile / 10,
                "precision": precision,
                "cumulative_gain": recall,
                "lift": precision / prevalence if prevalence else 0.0,
            }
        )
    return {
        "random_baseline": float(labels.mean()) if len(labels) else 0.0,
        "deciles": rows,
    }


def conversion_rates(frame: pd.DataFrame, column: str) -> list[dict[str, Any]]:
    rates = (
        frame.groupby(column, dropna=False)["y"]
        .agg(conversions=lambda values: int((values == POSITIVE_LABEL).sum()), total="size")
        .reset_index()
    )
    rates["conversion_rate"] = rates["conversions"] / rates["total"]
    return [
        {
            "name": str(row[column]),
            "conversions": int(row["conversions"]),
            "total": int(row["total"]),
            "conversion_rate": float(row["conversion_rate"]),
        }
        for _, row in rates.iterrows()
    ]


def calculate_eda(frame: pd.DataFrame, validation: dict[str, Any]) -> dict[str, Any]:
    grouped = {
        column: conversion_rates(frame, column)
        for column in ("contact", "month", "job", "poutcome")
    }
    macro = {}
    for column in ("euribor3m", "nr.employed"):
        cut = pd.qcut(frame[column], q=5, duplicates="drop")
        macro[column] = conversion_rates(
            frame.assign(**{f"{column}_band": cut.astype(str)}),
            f"{column}_band",
        )
    return {
        **validation,
        "target": TARGET,
        "positive_label": POSITIVE_LABEL,
        "conversion_rates": grouped,
        "macroeconomic_conversion_rates": macro,
    }


def feature_importances(model: Pipeline, limit: int = 10) -> list[dict[str, Any]]:
    preprocessor = model.named_steps["preprocessor"]
    classifier = model.named_steps["classifier"]
    names = preprocessor.get_feature_names_out()
    importances = getattr(classifier, "feature_importances_", None)
    if importances is None:
        return []
    ranked = sorted(zip(names, importances, strict=True), key=lambda item: item[1], reverse=True)
    return [
        {"feature": str(name), "importance": float(value)}
        for name, value in ranked[:limit]
    ]


def build_metadata(
    *,
    validation: dict[str, Any],
    metrics: dict[str, Any],
    benchmark: list[dict[str, Any]],
    best_params: dict[str, Any],
    cv_best_average_precision: float,
    priority_threshold: float,
    train_rows: int,
    test_rows: int,
    feature_importances: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "project": "Bank Marketing Telesales Ranking (TT-03-Random-Forest)",
        "source": "UCI Bank Marketing, bank-additional-full.csv",
        "target": TARGET,
        "positive_label": POSITIVE_LABEL,
        "duration_dropped": True,
        "dropped_columns": ["duration"],
        "features": RAW_FEATURES,
        "train_rows": train_rows,
        "test_rows": test_rows,
        "validation": validation,
        "cv": {"strategy": "StratifiedKFold", "folds": 5, "random_state": RANDOM_STATE},
        "benchmark_cv_5fold": benchmark,
        "best_params": best_params,
        "cv_best_average_precision": cv_best_average_precision,
        "test_metrics": metrics,
        "priority_threshold": priority_threshold,
        "ranking": {
            "reference_population": REFERENCE_POPULATION,
            "call_capacity": CALL_CAPACITY,
            "fraction": TOP_FRACTION,
            "metric_label": "Precision@Top12%",
        },
        "top_feature_importances": feature_importances,
        "dataset_license": "CC BY 4.0",
    }


def write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
