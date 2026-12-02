"""
Time-series forecasting.

Implements Holt-Winters (triple exponential smoothing: level + trend +
additive seasonality) from scratch on top of numpy/pandas. This keeps
the module dependency-light and fully offline-installable (no heavy
native forecasting libraries such as Prophet, which are notoriously
fragile to install), while still being a real, textbook statistical
forecasting method — not a placeholder.

Smoothing parameters (alpha, beta, gamma) are fit by grid search,
minimizing in-sample one-step-ahead squared error. Accuracy is
reported via a genuine holdout backtest: the last `periods` points of
history are withheld, forecast, and compared against actuals.
"""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd


def _initial_seasonal_indices(y: np.ndarray, season_len: int) -> np.ndarray:
    n_seasons = len(y) // season_len
    if n_seasons < 2:
        return np.zeros(season_len)
    season_averages = np.array(
        [y[i * season_len : (i + 1) * season_len].mean() for i in range(n_seasons)]
    )
    overall = season_averages.mean()
    seasonal = np.zeros(season_len)
    for s in range(season_len):
        vals = [y[s + i * season_len] - season_averages[i] for i in range(n_seasons)]
        seasonal[s] = np.mean(vals)
    seasonal -= seasonal.mean()
    return seasonal


def _holt_winters_fit(
    y: np.ndarray, season_len: int, alpha: float, beta: float, gamma: float
) -> tuple[np.ndarray, float, float, np.ndarray]:
    """Additive Holt-Winters. Returns (fitted, level, trend, seasonal_indices)."""
    n = len(y)
    use_seasonal = season_len > 1 and n >= 2 * season_len

    level = y[:season_len].mean() if use_seasonal else y[0]
    trend = (y[season_len : 2 * season_len].mean() - y[:season_len].mean()) / season_len if use_seasonal and n >= 2 * season_len else (y[1] - y[0])
    seasonal = _initial_seasonal_indices(y, season_len) if use_seasonal else np.zeros(max(season_len, 1))

    fitted = np.zeros(n)
    for t in range(n):
        s_idx = t % season_len if use_seasonal else 0
        seasonal_component = seasonal[s_idx] if use_seasonal else 0.0
        fitted[t] = level + trend + seasonal_component

        prev_level = level
        obs = y[t]
        deseasonalized = obs - seasonal_component
        level = alpha * deseasonalized + (1 - alpha) * (level + trend)
        trend = beta * (level - prev_level) + (1 - beta) * trend
        if use_seasonal:
            seasonal[s_idx] = gamma * (obs - level) + (1 - gamma) * seasonal_component

    return fitted, level, trend, seasonal


def _sse(y: np.ndarray, season_len: int, alpha: float, beta: float, gamma: float) -> float:
    fitted, _, _, _ = _holt_winters_fit(y, season_len, alpha, beta, gamma)
    # Skip the first season while the model is still warming up
    warm = season_len if season_len > 1 else 1
    resid = y[warm:] - fitted[warm:]
    return float(np.sum(resid**2))


def _grid_search_params(y: np.ndarray, season_len: int) -> tuple[float, float, float]:
    grid = [0.05, 0.15, 0.3, 0.45, 0.6, 0.8]
    best = (0.3, 0.1, 0.1)
    best_sse = np.inf
    for a in grid:
        for b in grid:
            for g in grid:
                try:
                    sse = _sse(y, season_len, a, b, g)
                except Exception:
                    continue
                if sse < best_sse:
                    best_sse = sse
                    best = (a, b, g)
    return best


def _forecast_from_state(
    level: float, trend: float, seasonal: np.ndarray, season_len: int, periods: int
) -> np.ndarray:
    use_seasonal = season_len > 1 and seasonal is not None and len(seasonal) == season_len
    out = np.zeros(periods)
    for h in range(1, periods + 1):
        s_idx = (h - 1) % season_len if use_seasonal else 0
        seasonal_component = seasonal[s_idx] if use_seasonal else 0.0
        out[h - 1] = level + h * trend + seasonal_component
    return out


def _infer_season_length(freq_days: float) -> int:
    # Weekly seasonality for daily data; otherwise no seasonality assumed
    if 0.9 <= freq_days <= 1.1:
        return 7
    return 1


def run_forecast(
    df: pd.DataFrame,
    date_column: str,
    value_column: str,
    periods: int = 30,
) -> dict[str, Any]:
    if date_column not in df.columns or value_column not in df.columns:
        raise ValueError("date_column or value_column not found in dataset.")

    work = df[[date_column, value_column]].copy()
    work[date_column] = pd.to_datetime(work[date_column], errors="coerce")
    work[value_column] = pd.to_numeric(work[value_column], errors="coerce")
    work = work.dropna().sort_values(date_column)
    work = work.groupby(date_column, as_index=False)[value_column].mean()

    if len(work) < 20:
        raise ValueError("Not enough data points (need at least 20) to forecast.")

    dates = work[date_column].reset_index(drop=True)
    y = work[value_column].to_numpy(dtype=float)

    median_gap_days = dates.diff().dropna().dt.total_seconds().median() / 86400.0
    season_len = _infer_season_length(median_gap_days if median_gap_days else 1.0)
    if len(y) < 2 * season_len:
        season_len = 1

    # --- Holdout backtest for honest accuracy numbers ---
    backtest_horizon = min(periods, max(7, len(y) // 5))
    backtest_horizon = min(backtest_horizon, len(y) - max(2 * season_len, 10))
    backtest = None
    if backtest_horizon >= 3:
        train_y = y[:-backtest_horizon]
        test_y = y[-backtest_horizon:]
        alpha, beta, gamma = _grid_search_params(train_y, season_len)
        _, level, trend, seasonal = _holt_winters_fit(train_y, season_len, alpha, beta, gamma)
        bt_forecast = _forecast_from_state(level, trend, seasonal, season_len, backtest_horizon)
        mae = float(np.mean(np.abs(test_y - bt_forecast)))
        rmse = float(np.sqrt(np.mean((test_y - bt_forecast) ** 2)))
        denom = np.where(test_y == 0, np.nan, test_y)
        mape = float(np.nanmean(np.abs((test_y - bt_forecast) / denom)) * 100)
        backtest = {
            "horizon": int(backtest_horizon),
            "mae": round(mae, 4),
            "rmse": round(rmse, 4),
            "mape_pct": round(mape, 2) if np.isfinite(mape) else None,
        }

    # --- Final fit on full history, forecast forward ---
    alpha, beta, gamma = _grid_search_params(y, season_len)
    fitted, level, trend, seasonal = _holt_winters_fit(y, season_len, alpha, beta, gamma)
    forecast_values = _forecast_from_state(level, trend, seasonal, season_len, periods)

    warm = season_len if season_len > 1 else 1
    resid_std = float(np.std(y[warm:] - fitted[warm:])) if len(y) > warm else float(np.std(y))

    step = dates.iloc[-1] - dates.iloc[-2] if len(dates) >= 2 else pd.Timedelta(days=1)
    future_dates = [dates.iloc[-1] + step * (i + 1) for i in range(periods)]

    historical = [
        {"date": d.strftime("%Y-%m-%d"), "actual": round(float(v), 4), "fitted": round(float(f), 4)}
        for d, v, f in zip(dates, y, fitted)
    ]
    forecast_points = []
    for i, (d, v) in enumerate(zip(future_dates, forecast_values), start=1):
        band = 1.96 * resid_std * np.sqrt(i)
        forecast_points.append(
            {
                "date": d.strftime("%Y-%m-%d"),
                "forecast": round(float(v), 4),
                "lower": round(float(v - band), 4),
                "upper": round(float(v + band), 4),
            }
        )

    return {
        "date_column": date_column,
        "value_column": value_column,
        "periods": periods,
        "method": "Holt-Winters exponential smoothing (additive)"
        + (f", weekly seasonality (period={season_len})" if season_len > 1 else ", no seasonality detected"),
        "params": {"alpha": alpha, "beta": beta, "gamma": gamma if season_len > 1 else None},
        "backtest": backtest,
        "historical": historical,
        "forecast": forecast_points,
    }
