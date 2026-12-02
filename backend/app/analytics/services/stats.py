"""Descriptive statistics and correlation analysis on the processed dataset."""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd


def descriptive_stats(df: pd.DataFrame, roles: dict[str, str], columns: list[str] | None = None) -> dict[str, Any]:
    numeric_cols = [c for c, r in roles.items() if r == "numeric"]
    if columns:
        numeric_cols = [c for c in columns if c in numeric_cols]
    if not numeric_cols:
        return {"columns": [], "describe": {}, "correlation": {}}

    desc = df[numeric_cols].describe().to_dict()
    desc = {
        col: {k: (None if pd.isna(v) else round(float(v), 4)) for k, v in stats.items()}
        for col, stats in desc.items()
    }

    corr_df = df[numeric_cols].corr(numeric_only=True)
    corr = {
        col: {other: (None if pd.isna(v) else round(float(v), 4)) for other, v in row.items()}
        for col, row in corr_df.to_dict().items()
    }

    return {"columns": numeric_cols, "describe": desc, "correlation": corr}
