"""
Supervised ML on the processed dataset: trains a real scikit-learn
model (regression or classification, auto-detected from the target
column) on user-selected feature columns, and returns genuine
evaluation metrics plus feature importances and test-set predictions.
"""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    r2_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder


def _is_classification_target(series: pd.Series) -> bool:
    if series.dtype == object or str(series.dtype).startswith("category"):
        return True
    nunique = series.nunique(dropna=True)
    if pd.api.types.is_integer_dtype(series) and nunique <= 10:
        return True
    return False


def train_model(
    df: pd.DataFrame,
    target: str,
    features: list[str],
    task: str = "auto",
    test_size: float = 0.2,
    random_state: int = 42,
) -> dict[str, Any]:
    if target not in df.columns:
        raise ValueError(f"Target column '{target}' not found in dataset.")
    missing_features = [f for f in features if f not in df.columns]
    if missing_features:
        raise ValueError(f"Feature column(s) not found: {missing_features}")
    if target in features:
        features = [f for f in features if f != target]
    if not features:
        raise ValueError("At least one feature column is required.")

    work = df[[target] + features].dropna().copy()
    if len(work) < 20:
        raise ValueError("Not enough complete rows (need at least 20) to train a model.")

    y_raw = work[target]
    resolved_task = task
    if task == "auto":
        resolved_task = "classification" if _is_classification_target(y_raw) else "regression"

    label_encoder = None
    if resolved_task == "classification":
        label_encoder = LabelEncoder()
        y = label_encoder.fit_transform(y_raw.astype(str))
    else:
        y = pd.to_numeric(y_raw, errors="coerce")
        if y.isna().any():
            raise ValueError(f"Target column '{target}' is not usable as a numeric regression target.")
        y = y.values

    X = pd.DataFrame(index=work.index)
    encoders: dict[str, LabelEncoder] = {}
    for col in features:
        col_series = work[col]
        if pd.api.types.is_numeric_dtype(col_series):
            X[col] = col_series.astype(float)
        else:
            le = LabelEncoder()
            X[col] = le.fit_transform(col_series.astype(str))
            encoders[col] = le

    stratify = y if (resolved_task == "classification" and pd.Series(y).value_counts().min() >= 2) else None
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=random_state, stratify=stratify
    )

    if resolved_task == "classification":
        model = RandomForestClassifier(n_estimators=300, random_state=random_state, max_depth=None)
    else:
        model = RandomForestRegressor(n_estimators=300, random_state=random_state, max_depth=None)

    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)

    # Also fit a simple linear baseline for regression, for an interpretable comparison
    baseline_metrics = None
    if resolved_task == "regression":
        lin = LinearRegression()
        lin.fit(X_train, y_train)
        lin_pred = lin.predict(X_test)
        baseline_metrics = {
            "model": "LinearRegression",
            "r2": round(float(r2_score(y_test, lin_pred)), 4),
            "mae": round(float(mean_absolute_error(y_test, lin_pred)), 4),
            "rmse": round(float(np.sqrt(mean_squared_error(y_test, lin_pred))), 4),
        }

    if resolved_task == "classification":
        metrics = {
            "model": "RandomForestClassifier",
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "f1_weighted": round(float(f1_score(y_test, y_pred, average="weighted")), 4),
        }
    else:
        metrics = {
            "model": "RandomForestRegressor",
            "r2": round(float(r2_score(y_test, y_pred)), 4),
            "mae": round(float(mean_absolute_error(y_test, y_pred)), 4),
            "rmse": round(float(np.sqrt(mean_squared_error(y_test, y_pred))), 4),
        }

    importances = sorted(
        (
            {"feature": f, "importance": round(float(imp), 4)}
            for f, imp in zip(features, model.feature_importances_)
        ),
        key=lambda d: d["importance"],
        reverse=True,
    )

    if resolved_task == "classification" and label_encoder is not None:
        y_test_out = label_encoder.inverse_transform(y_test.astype(int)).tolist()
        y_pred_out = label_encoder.inverse_transform(y_pred.astype(int)).tolist()
    else:
        y_test_out = [round(float(v), 4) for v in np.asarray(y_test)]
        y_pred_out = [round(float(v), 4) for v in np.asarray(y_pred)]

    sample_n = min(200, len(y_test_out))
    predictions_sample = [
        {"actual": y_test_out[i], "predicted": y_pred_out[i]} for i in range(sample_n)
    ]

    return {
        "task": resolved_task,
        "target": target,
        "features": features,
        "n_train": int(len(X_train)),
        "n_test": int(len(X_test)),
        "metrics": metrics,
        "baseline_metrics": baseline_metrics,
        "feature_importances": importances,
        "predictions_sample": predictions_sample,
    }
