"""
In-memory dataset store for this standalone module.

This is intentionally a simple process-wide singleton: OPTRA Analytics
is a local, single-user demo/analysis tool. If this module is later
mounted into a multi-user shell app, swap this for a session- or
user-keyed store (see OVERVIEW.md -> Integration notes).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Optional

import pandas as pd


@dataclass
class DatasetState:
    source_name: Optional[str] = None
    raw_df: Optional[pd.DataFrame] = None
    processed_df: Optional[pd.DataFrame] = None
    column_report: dict[str, Any] = field(default_factory=dict)
    roles: dict[str, str] = field(default_factory=dict)
    processing_log: list[str] = field(default_factory=list)

    def is_loaded(self) -> bool:
        return self.raw_df is not None

    def is_processed(self) -> bool:
        return self.processed_df is not None


store = DatasetState()
