from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class MLTrainRequest(BaseModel):
    target: str
    features: list[str]
    task: str = Field(default="auto", pattern="^(auto|regression|classification)$")
    test_size: float = 0.2


class ForecastRequest(BaseModel):
    date_column: str
    value_column: str
    periods: int = Field(default=30, ge=1, le=365)


class StatsRequest(BaseModel):
    columns: Optional[list[str]] = None
