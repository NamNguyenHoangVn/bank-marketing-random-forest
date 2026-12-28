"""Benchmark, tune, and export the telesales-ranking model."""

from __future__ import annotations

import json

import joblib
import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    f1_score,
    make_scorer,
    precision_score,
    recall_score,
)
from sklearn.model_selection import (
    RandomizedSearchCV,
    StratifiedKFold,
    cross_validate,
    train_test_split,
)
from sklearn.tree import DecisionTreeClassifier

from ml_utils import (
    ARTIFACT_DIR,
    DATA_PATH,
    POSITIVE_LABEL,
    RANDOM_STATE,
    TOP_FRACTION,
    build_lift_curve,
    build_metadata,
    calculate_eda,
    evaluate_model,
    feature_importances,
    load_data,
    make_pipeline,
    write_json,
)

MODEL_PATH = DATA_PATH.parent / "bank_marketing_rf.pkl"
SCORING = {
    "roc_auc": "roc_auc",
    "average_precision": make_scorer(
        average_precision_score,
        response_method="predict_proba",
        pos_label=POSITIVE_LABEL,
    ),
    "f1": make_scorer(f1_score, pos_label=POSITIVE_LABEL, zero_division=0),
    "precision": make_scorer(precision_score, pos_label=POSITIVE_LABEL, zero_division=0),
    "recall": make_scorer(recall_score, pos_label=POSITIVE_LABEL, zero_division=0),
}


def main() -> None:
    X, y, validation = load_data()
    # Duration is absent from X before the split, CV, and all model fitting.
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=RANDOM_STATE,
        stratify=y,
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    candidates = [
        ("Dummy", DummyClassifier(strategy="prior")),
        ("Logistic Regression", LogisticRegression(max_iter=1_000, random_state=RANDOM_STATE)),
        ("Decision Tree", DecisionTreeClassifier(random_state=RANDOM_STATE)),
        ("Random Forest", RandomForestClassifier(random_state=RANDOM_STATE, n_jobs=1)),
    ]

    benchmark = []
    for name, classifier in candidates:
        result = cross_validate(
            make_pipeline(classifier),
            X_train,
            y_train,
            cv=cv,
            scoring=SCORING,
            n_jobs=2,
            error_score="raise",
        )
        benchmark.append(
            {
                "model": name,
                **{
                    metric: float(result[f"test_{metric}"].mean())
                    for metric in SCORING
                },
            }
        )
    print("\n5-fold stratified CV (training set only):")
    print(pd.DataFrame(benchmark).set_index("model").to_string(
        float_format=lambda value: f"{value:.4f}"
    ))

    search = RandomizedSearchCV(
        estimator=make_pipeline(RandomForestClassifier(random_state=RANDOM_STATE, n_jobs=1)),
        param_distributions={
            "classifier__n_estimators": [120, 250],
            "classifier__max_depth": [None, 15],
            "classifier__min_samples_leaf": [2, 5],
            "classifier__class_weight": [None, "balanced_subsample"],
        },
        n_iter=8,
        scoring=SCORING["average_precision"],
        cv=cv,
        random_state=RANDOM_STATE,
        n_jobs=2,
        error_score="raise",
        refit=True,
    ).fit(X_train, y_train)

    model = search.best_estimator_
    metrics = evaluate_model(model, X_test, y_test)
    eda = calculate_eda(pd.read_csv(DATA_PATH, sep=";"), validation)
    importances = feature_importances(model)
    eda["top_feature_importances"] = importances
    positive_index = list(model.classes_).index(POSITIVE_LABEL)
    train_probabilities = model.predict_proba(X_train)[:, positive_index]
    priority_threshold = float(
        pd.Series(train_probabilities).quantile(1 - TOP_FRACTION)
    )
    lift_curve = build_lift_curve(
        y_test, model.predict_proba(X_test)[:, positive_index]
    )
    metadata = build_metadata(
        validation=validation,
        metrics=metrics,
        benchmark=benchmark,
        best_params={
            key.removeprefix("classifier__"): value
            for key, value in search.best_params_.items()
        },
        cv_best_average_precision=float(search.best_score_),
        priority_threshold=priority_threshold,
        train_rows=len(X_train),
        test_rows=len(X_test),
        feature_importances=importances,
    )
    print("\nBest Random Forest params:", search.best_params_)
    print("Held-out test metrics:")
    print(json.dumps(metrics, indent=2))
    print(
        f"Precision@Top12%: {metrics['precision_at_top12_pct']:.4f} | "
        f"Lift@Top12%: {metrics['lift_at_top12_pct']:.2f}x"
    )
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    write_json(ARTIFACT_DIR / "metadata.json", metadata)
    write_json(ARTIFACT_DIR / "eda_stats.json", eda)
    write_json(ARTIFACT_DIR / "lift_curve.json", lift_curve)
    print(f"\nModel saved to {MODEL_PATH}")
    print(f"JSON artifacts saved to {ARTIFACT_DIR}")


if __name__ == "__main__":
    main()
