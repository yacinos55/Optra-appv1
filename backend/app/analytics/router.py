"""
OPTRA Analytics — API router.

Mounted by app/main.py at /api/analytics. Route bodies are unchanged from the
standalone module; only the app object, CORS and path prefixes moved out.
See ../../../README.md for what changed.
"""
from __future__ import annotations

import io
import math
from typing import Any

import numpy as np
import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile

from .sample_data import generate_sample_dataframe
from .schemas import ForecastRequest, MLTrainRequest, StatsRequest
from .services.forecasting import run_forecast
from .services.ml import train_model
from .services.processing import clean_dataset
from .services.stats import descriptive_stats
from .state import store

router = APIRouter()


def _sanitize(obj: Any) -> Any:
    """Recursively replace NaN/Inf with None so the JSON encoder never chokes."""
    if isinstance(obj, float):
        return None if (math.isnan(obj) or math.isinf(obj)) else obj
    if isinstance(obj, dict):
        return {k: _sanitize(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_sanitize(v) for v in obj]
    return obj


def _require_raw() -> pd.DataFrame:
    if not store.is_loaded():
        raise HTTPException(
            status_code=400,
            detail="No dataset loaded yet. Call /api/analytics/sample or /api/analytics/upload first.",
        )
    return store.raw_df


def _require_processed() -> pd.DataFrame:
    if not store.is_processed():
        raise HTTPException(
            status_code=400,
            detail="Dataset not processed yet. Call /api/analytics/dataset/summary first.",
        )
    return store.processed_df


def _df_preview(df: pd.DataFrame, rows: int = 15) -> list[dict[str, Any]]:
    preview = df.head(rows).copy()
    for col in preview.columns:
        if pd.api.types.is_datetime64_any_dtype(preview[col]):
            preview[col] = preview[col].dt.strftime("%Y-%m-%d")
    return _sanitize(preview.to_dict(orient="records"))


def _dataset_info(df: pd.DataFrame, source_name: str | None) -> dict[str, Any]:
    dtypes = {c: str(t) for c, t in df.dtypes.items()}
    return {
        "source_name": source_name,
        "n_rows": int(len(df)),
        "n_columns": int(len(df.columns)),
        "columns": list(df.columns),
        "dtypes": dtypes,
        "missing_counts": {c: int(v) for c, v in df.isna().sum().items()},
        "preview": _df_preview(df),
    }


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "optra-analytics"}


@router.get("/sample")
def load_sample() -> dict[str, Any]:
    df = generate_sample_dataframe()
    store.raw_df = df
    store.processed_df = None
    store.source_name = "sample_refinery_production.csv (built-in)"
    return _dataset_info(df, store.source_name)


@router.post("/upload")
async def upload_file(file: UploadFile = File(...)) -> dict[str, Any]:
    name = file.filename or "uploaded_file"
    content = await file.read()
    try:
        if name.lower().endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))
        else:
            df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Could not parse file: {exc}") from exc

    if df.empty:
        raise HTTPException(status_code=400, detail="Uploaded file contains no rows.")

    store.raw_df = df
    store.processed_df = None
    store.source_name = name
    return _dataset_info(df, name)


@router.get("/dataset/preview")
def dataset_preview(rows: int = 15) -> dict[str, Any]:
    df = _require_raw()
    return {"preview": _df_preview(df, rows), "source_name": store.source_name}


@router.get("/dataset/processed")
def dataset_processed(rows: int = 2000) -> dict[str, Any]:
    """Full (or capped) processed dataset, for client-side charting."""
    df = _require_processed()
    return {"rows": _df_preview(df, rows), "n_rows": int(len(df))}


@router.get("/dataset/columns")
def dataset_columns() -> dict[str, Any]:
    df = store.processed_df if store.is_processed() else _require_raw()
    roles = store.roles if store.is_processed() else {}
    return {
        "columns": list(df.columns),
        "roles": roles,
        "numeric": [c for c, r in roles.items() if r == "numeric"],
        "datetime": [c for c, r in roles.items() if r == "datetime"],
        "categorical": [c for c, r in roles.items() if r == "categorical"],
    }


@router.get("/dataset/summary")
def dataset_summary() -> dict[str, Any]:
    raw_df = _require_raw()
    result = clean_dataset(raw_df)
    store.processed_df = result["processed_df"]
    store.column_report = result["column_report"]
    store.roles = result["roles"]
    store.processing_log = result["log"]

    return _sanitize(
        {
            "source_name": store.source_name,
            "n_rows_in": result["n_rows_in"],
            "n_rows_out": result["n_rows_out"],
            "log": result["log"],
            "column_report": result["column_report"],
            "roles": result["roles"],
            "preview": _df_preview(result["processed_df"]),
        }
    )


@router.post("/analysis/stats")
def analysis_stats(req: StatsRequest) -> dict[str, Any]:
    df = _require_processed()
    result = descriptive_stats(df, store.roles, req.columns)
    return _sanitize(result)


@router.post("/ml/train")
def ml_train(req: MLTrainRequest) -> dict[str, Any]:
    df = _require_processed()
    try:
        result = train_model(
            df,
            target=req.target,
            features=req.features,
            task=req.task,
            test_size=req.test_size,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _sanitize(result)


@router.post("/forecast")
def forecast(req: ForecastRequest) -> dict[str, Any]:
    df = _require_processed()
    try:
        result = run_forecast(
            df,
            date_column=req.date_column,
            value_column=req.value_column,
            periods=req.periods,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _sanitize(result)
