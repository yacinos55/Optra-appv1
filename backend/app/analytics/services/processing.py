"""
Cleaning / normalization pipeline.

Takes a raw, possibly messy DataFrame (mixed dtypes, stray strings,
missing values, duplicate rows) and returns a cleaned DataFrame plus
a structured, JSON-serializable log of every decision the pipeline
made. Nothing here is hardcoded to the sample dataset — it inspects
whatever columns it is given.
"""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

DATE_HINT_TOKENS = ("date", "time", "timestamp", "day", "month", "year", "dates", "days", "timestamps")


def _name_hints_date(lowered_col_name: str) -> bool:
    """Whole-token match only, so 'downtime_hours' or 'catalyst_age_days'
    (which merely *contain* the substrings 'time'/'day') don't falsely match."""
    tokens = lowered_col_name.replace("-", "_").split("_")
    return lowered_col_name in DATE_HINT_TOKENS or any(t in DATE_HINT_TOKENS for t in tokens)


def _try_parse_dates(series: pd.Series) -> pd.Series | None:
    try:
        parsed = pd.to_datetime(series, errors="coerce", utc=False)
    except Exception:
        return None
    # Require that we actually recovered real dates for most non-null values
    non_null = series.notna().sum()
    if non_null == 0:
        return None
    success_rate = parsed.notna().sum() / max(non_null, 1)
    if success_rate >= 0.9:
        return parsed
    return None


def _coerce_numeric_strings(series: pd.Series) -> tuple[pd.Series, bool]:
    """Strip whitespace/common unit noise and try to coerce to numeric."""
    if pd.api.types.is_numeric_dtype(series):
        return series, False

    cleaned = series.astype(str).str.strip()
    cleaned = cleaned.str.replace(r"[,$%]", "", regex=True)
    cleaned = cleaned.replace({"": np.nan, "nan": np.nan, "None": np.nan, "NaT": np.nan})
    numeric = pd.to_numeric(cleaned, errors="coerce")

    original_non_null = series.notna().sum()
    if original_non_null == 0:
        return series, False
    recovered_rate = numeric.notna().sum() / original_non_null
    if recovered_rate >= 0.85:
        return numeric, True
    return series, False


def infer_column_roles(df: pd.DataFrame) -> dict[str, str]:
    """Best-effort role per column: 'datetime' | 'numeric' | 'categorical'."""
    roles: dict[str, str] = {}
    for col in df.columns:
        series = df[col]
        lowered = col.lower()
        if pd.api.types.is_datetime64_any_dtype(series):
            roles[col] = "datetime"
            continue
        # Only trust the name-hint heuristic for already-textual columns.
        # Numeric columns (ages, durations, counts) can superficially match
        # tokens like "day"/"time" in their name (e.g. "catalyst_age_days",
        # "downtime_hours") but are not dates, and pandas will happily (and
        # wrongly) reinterpret raw integers as epoch-nanosecond timestamps.
        if pd.api.types.is_object_dtype(series) and _name_hints_date(lowered):
            parsed = _try_parse_dates(series)
            if parsed is not None:
                roles[col] = "datetime"
                continue
        if pd.api.types.is_numeric_dtype(series):
            roles[col] = "numeric"
            continue
        _, recovered = _coerce_numeric_strings(series)
        if recovered:
            roles[col] = "numeric"
            continue
        roles[col] = "categorical"
    return roles


def clean_dataset(raw_df: pd.DataFrame) -> dict[str, Any]:
    """
    Runs the full cleaning/normalization pipeline.

    Returns a dict with:
      - processed_df: the cleaned DataFrame
      - log: list of human-readable steps taken
      - column_report: per-column before/after stats
    """
    df = raw_df.copy()
    log: list[str] = []

    # 1) Drop exact duplicate rows
    n_before = len(df)
    df = df.drop_duplicates()
    n_dupes = n_before - len(df)
    if n_dupes:
        log.append(f"Removed {n_dupes} exact duplicate row(s).")

    # 2) Type coercion: dates first, then numeric-looking strings
    column_report: dict[str, dict[str, Any]] = {}
    for col in df.columns:
        series = df[col]
        before_dtype = str(series.dtype)
        missing_before = int(series.isna().sum())

        lowered = col.lower()
        coerced_to = None

        if (
            not pd.api.types.is_datetime64_any_dtype(series)
            and pd.api.types.is_object_dtype(series)
            and _name_hints_date(lowered)
        ):
            parsed = _try_parse_dates(series)
            if parsed is not None:
                df[col] = parsed
                coerced_to = "datetime"

        if coerced_to is None and not pd.api.types.is_numeric_dtype(df[col]):
            numeric, recovered = _coerce_numeric_strings(df[col])
            if recovered:
                df[col] = numeric
                coerced_to = "numeric"

        if coerced_to:
            log.append(f"Column '{col}': coerced {before_dtype} -> {coerced_to}.")

        column_report[col] = {
            "original_dtype": before_dtype,
            "missing_before": missing_before,
        }

    # 3) Missing value imputation
    roles = infer_column_roles(df)
    for col in df.columns:
        missing = int(df[col].isna().sum())
        if missing == 0:
            column_report[col]["missing_after"] = 0
            column_report[col]["imputation"] = None
            continue

        role = roles.get(col, "categorical")
        if role == "numeric":
            median_val = df[col].median()
            df[col] = df[col].fillna(median_val)
            log.append(
                f"Column '{col}': filled {missing} missing value(s) with median "
                f"({median_val:.3f})."
            )
            column_report[col]["imputation"] = f"median={round(float(median_val), 3)}"
        elif role == "datetime":
            df[col] = df[col].ffill().bfill()
            log.append(f"Column '{col}': filled {missing} missing date(s) via forward/backward fill.")
            column_report[col]["imputation"] = "ffill/bfill"
        else:
            mode_series = df[col].mode(dropna=True)
            fill_val = mode_series.iloc[0] if not mode_series.empty else "unknown"
            df[col] = df[col].fillna(fill_val)
            log.append(
                f"Column '{col}': filled {missing} missing value(s) with mode ('{fill_val}')."
            )
            column_report[col]["imputation"] = f"mode={fill_val}"

        column_report[col]["missing_after"] = int(df[col].isna().sum())

    # 4) Final role classification + per-column stats on the cleaned data
    roles = infer_column_roles(df)
    for col in df.columns:
        role = roles.get(col, "categorical")
        column_report[col]["role"] = role
        column_report[col]["final_dtype"] = str(df[col].dtype)
        if role == "numeric":
            column_report[col]["stats"] = {
                "mean": round(float(df[col].mean()), 4),
                "std": round(float(df[col].std()), 4),
                "min": round(float(df[col].min()), 4),
                "max": round(float(df[col].max()), 4),
            }
        elif role == "categorical":
            vc = df[col].astype(str).value_counts().head(5)
            column_report[col]["top_values"] = {str(k): int(v) for k, v in vc.items()}

    # Sort by date if we have a datetime column, for sane downstream charts/forecasts
    datetime_cols = [c for c, r in roles.items() if r == "datetime"]
    if datetime_cols:
        df = df.sort_values(datetime_cols[0]).reset_index(drop=True)
        log.append(f"Sorted rows by '{datetime_cols[0]}'.")

    return {
        "processed_df": df,
        "log": log,
        "column_report": column_report,
        "roles": roles,
        "n_rows_in": int(n_before),
        "n_rows_out": int(len(df)),
    }
