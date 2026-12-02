"""
Standalone verification script (no FastAPI/server needed).

Loads the built-in sample dataset, runs the cleaning pipeline, trains
the ML model, and runs the forecast — then asserts the outputs are
real, well-formed, and statistically sensible. Run with:

    python3 scripts/verify_analytics.py
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.analytics.sample_data import generate_sample_dataframe
from app.analytics.services.processing import clean_dataset
from app.analytics.services.ml import train_model
from app.analytics.services.forecasting import run_forecast


def section(title):
    print("\n" + "=" * 70)
    print(title)
    print("=" * 70)


def main():
    section("1. Sample data generation")
    raw = generate_sample_dataframe()
    print(f"raw shape: {raw.shape}")
    assert raw.shape[0] > 700, "expected ~730+ rows (with injected dupes)"
    assert raw.isna().sum().sum() > 0, "expected injected missing values in raw data"
    assert raw["feed_rate_bpd"].dtype == object, "expected feed_rate_bpd to contain stray strings"
    print("raw dtypes:\n", raw.dtypes)
    print("raw missing values per column:\n", raw.isna().sum())

    section("2. Cleaning / processing pipeline")
    result = clean_dataset(raw)
    df = result["processed_df"]
    print(f"rows in: {result['n_rows_in']}  rows out: {result['n_rows_out']}")
    print(f"log ({len(result['log'])} steps):")
    for line in result["log"]:
        print(" -", line)

    assert result["n_rows_out"] < result["n_rows_in"], "duplicates should have been dropped"
    assert df.isna().sum().sum() == 0, "processed dataset should have zero missing values"
    assert str(df["feed_rate_bpd"].dtype).startswith("float"), "feed_rate_bpd should be coerced to numeric"
    assert str(df["date"].dtype).startswith("datetime"), "date column should be coerced to datetime"
    assert df["date"].is_monotonic_increasing, "rows should be sorted by date"
    print("\ncolumn_report sample (feed_rate_bpd):", result["column_report"]["feed_rate_bpd"])
    print("roles:", result["roles"])

    section("3. ML model (RandomForest regression on efficiency_pct)")
    ml_result = train_model(
        df,
        target="efficiency_pct",
        features=[
            "feed_rate_bpd",
            "energy_consumption_mwh",
            "product_yield_pct",
            "downtime_hours",
            "ambient_temp_c",
            "catalyst_age_days",
        ],
        task="auto",
    )
    print("task:", ml_result["task"])
    print("metrics:", ml_result["metrics"])
    print("baseline (linear):", ml_result["baseline_metrics"])
    print("feature importances:", ml_result["feature_importances"])
    print("n_train:", ml_result["n_train"], "n_test:", ml_result["n_test"])
    print("sample predictions[:5]:", ml_result["predictions_sample"][:5])

    assert ml_result["task"] == "regression"
    assert ml_result["metrics"]["r2"] > 0.5, f"expected reasonably predictive model, got r2={ml_result['metrics']['r2']}"
    assert ml_result["n_train"] + ml_result["n_test"] > 500
    assert len(ml_result["feature_importances"]) == 6
    importance_sum = sum(f["importance"] for f in ml_result["feature_importances"])
    assert abs(importance_sum - 1.0) < 0.05, "feature importances should sum to ~1"

    section("3b. ML model (classification on maintenance_flag)")
    ml_class = train_model(
        df,
        target="maintenance_flag",
        features=["downtime_hours", "catalyst_age_days", "energy_consumption_mwh"],
        task="auto",
    )
    print("task:", ml_class["task"])
    print("metrics:", ml_class["metrics"])
    assert ml_class["task"] == "classification"
    assert 0.0 <= ml_class["metrics"]["accuracy"] <= 1.0
    assert ml_class["metrics"]["accuracy"] > 0.8, "classification should be reasonably accurate on this signal"

    section("4. Forecast (Holt-Winters on efficiency_pct)")
    fc = run_forecast(df, date_column="date", value_column="efficiency_pct", periods=30)
    print("method:", fc["method"])
    print("params:", fc["params"])
    print("backtest:", fc["backtest"])
    print("historical points:", len(fc["historical"]))
    print("forecast points:", len(fc["forecast"]))
    print("first 3 forecast points:", fc["forecast"][:3])
    print("last 3 forecast points:", fc["forecast"][-3:])

    assert len(fc["forecast"]) == 30
    assert len(fc["historical"]) == len(df["date"].drop_duplicates())
    assert fc["backtest"] is not None
    assert fc["backtest"]["mae"] < 15, f"forecast backtest MAE implausibly large: {fc['backtest']}"
    # sanity: forecast values should be in a plausible range given history
    hist_vals = np.array([h["actual"] for h in fc["historical"]])
    fc_vals = np.array([f["forecast"] for f in fc["forecast"]])
    lo, hi = hist_vals.min() - 15, hist_vals.max() + 15
    assert np.all((fc_vals > lo) & (fc_vals < hi)), "forecast values drifted outside a plausible range"
    # confidence band should widen with horizon
    first_band = fc["forecast"][0]["upper"] - fc["forecast"][0]["lower"]
    last_band = fc["forecast"][-1]["upper"] - fc["forecast"][-1]["lower"]
    assert last_band > first_band, "confidence band should widen further into the forecast horizon"

    section("4b. Forecast on a second column (feed_rate_bpd) to check generality")
    fc2 = run_forecast(df, date_column="date", value_column="feed_rate_bpd", periods=14)
    print("method:", fc2["method"])
    print("backtest:", fc2["backtest"])
    assert len(fc2["forecast"]) == 14
    assert fc2["backtest"]["mape_pct"] < 20

    section("ALL CHECKS PASSED")
    print("Processing pipeline, ML model, and forecast all produced real, sensible outputs.")


if __name__ == "__main__":
    try:
        main()
    except AssertionError as e:
        print("\nVERIFICATION FAILED:", e)
        sys.exit(1)
