"""FastAPI inference API and static Next.js export server."""

from __future__ import annotations

import json
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import ConfigDict, Field, ValidationError, create_model

from ml_utils import ARTIFACT_DIR, POSITIVE_LABEL, prepare_features

ROOT = Path(__file__).resolve().parent
MODEL_PATH = ROOT / "bank_marketing_rf.pkl"
FRONTEND_OUT = ROOT / "frontend" / "out"


def input_model_from_metadata(metadata: dict):
    fields = {}
    for name, feature in metadata["validation"]["feature_schema"].items():
        if feature["type"] == "categorical":
            value_type = Literal[tuple(feature["categories"])]
        else:
            base_type = int if feature["integer"] else float
            value_type = Annotated[
                base_type,
                Field(ge=feature["minimum"], le=feature["maximum"]),
            ]
        fields[name] = (value_type, ...)
    return create_model(
        "LeadFeatures", __config__=ConfigDict(extra="forbid"), **fields
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    required = [
        MODEL_PATH,
        ARTIFACT_DIR / "metadata.json",
        ARTIFACT_DIR / "eda_stats.json",
        ARTIFACT_DIR / "lift_curve.json",
    ]
    missing = [str(path) for path in required if not path.is_file()]
    if missing:
        raise RuntimeError(f"Missing model artifacts: {missing}. Run `python main.py`.")
    app.state.model = joblib.load(MODEL_PATH)
    app.state.metadata = json.loads((ARTIFACT_DIR / "metadata.json").read_text())
    app.state.analytics = json.loads((ARTIFACT_DIR / "eda_stats.json").read_text())
    app.state.lift_curve = json.loads((ARTIFACT_DIR / "lift_curve.json").read_text())
    app.state.input_model = input_model_from_metadata(app.state.metadata)
    yield


app = FastAPI(
    title="Xếp hạng Telesales Ngân hàng",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


@app.get("/health")
def health(request: Request):
    return {"status": "ok", "model_loaded": hasattr(request.app.state, "model")}


@app.get("/metadata")
def metadata(request: Request):
    return request.app.state.metadata


@app.post("/predict")
async def predict(request: Request):
    try:
        body = await request.json()
        features = request.app.state.input_model.model_validate(body).model_dump()
    except (ValidationError, ValueError) as exc:
        detail = exc.errors() if isinstance(exc, ValidationError) else str(exc)
        raise HTTPException(status_code=422, detail=detail) from exc

    model = request.app.state.model
    row = prepare_features(pd.DataFrame([features]))
    probabilities = model.predict_proba(row)[0]
    positive_index = list(model.classes_).index(POSITIVE_LABEL)
    probability = float(probabilities[positive_index])
    threshold = request.app.state.metadata["priority_threshold"]
    return {
        "prediction": str(model.predict(row)[0]),
        "probability": probability,
        "priority_tier": (
            "Gọi ưu tiên — Top 12%" if probability >= threshold else "Gọi sau"
        ),
        "top_factors": request.app.state.metadata["top_feature_importances"][:5],
    }


@app.api_route("/analytics", methods=["GET", "HEAD"])
def analytics(request: Request):
    if "text/html" in request.headers.get("accept", ""):
        page = FRONTEND_OUT / "analytics" / "index.html"
        if page.is_file():
            return FileResponse(page)
    return request.app.state.analytics


@app.get("/model-info")
def model_info(request: Request):
    metadata = request.app.state.metadata
    return {
        "metrics": metadata["test_metrics"],
        "benchmark": metadata["benchmark_cv_5fold"],
        "best_params": metadata["best_params"],
        "lift_curve": request.app.state.lift_curve,
        "feature_importances": metadata["top_feature_importances"],
        "duration_dropped": metadata["duration_dropped"],
    }


@app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
def static_export(path: str):
    if not FRONTEND_OUT.is_dir():
        raise HTTPException(
            status_code=503,
            detail="Frontend export not found. Run `npm run build` in frontend/.",
        )
    root = FRONTEND_OUT.resolve()
    requested = (root / path).resolve()
    try:
        requested.relative_to(root)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Not found") from exc

    candidates = [requested]
    if path in ("", "/"):
        candidates.insert(0, root / "index.html")
    elif not requested.suffix:
        candidates.extend([requested / "index.html", requested.with_suffix(".html")])
    for candidate in candidates:
        if candidate.is_file():
            return FileResponse(candidate)
    fallback = root / "index.html"
    if fallback.is_file():
        return FileResponse(fallback)
    raise HTTPException(status_code=404, detail="Frontend page not found")
