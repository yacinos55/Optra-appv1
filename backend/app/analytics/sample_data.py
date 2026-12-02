"""
Generates a synthetic but realistic refinery production dataset.

Simulates two years of daily historian/ERP exports for a single
distillation unit: feed rate, energy use, yield, downtime, ambient
temperature, catalyst age, and overall efficiency. Deliberately
injects missing values and string-typed numeric columns so the
cleaning pipeline has real work to do.
"""
from __future__ import annotations

import io
import numpy as np
import pandas as pd


def generate_sample_dataframe(n_days: int = 730, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    dates = pd.date_range(end=pd.Timestamp.today().normalize(), periods=n_days, freq="D")
    t = np.arange(n_days)

    # Seasonal + trend components shared across signals
    annual_cycle = np.sin(2 * np.pi * t / 365.25)
    weekly_cycle = np.sin(2 * np.pi * t / 7)

    # Feed rate (barrels per day): slow upward trend, mild seasonality, noise
    feed_rate_bpd = (
        42000
        + 6.0 * t
        + 1500 * annual_cycle
        + 300 * weekly_cycle
        + rng.normal(0, 450, n_days)
    )

    # Catalyst age climbs between regeneration events (sawtooth-ish)
    catalyst_age_days = np.zeros(n_days)
    age = 0
    regen_cycle = 90
    for i in range(n_days):
        age = 0 if (i % regen_cycle == 0 and i > 0) else age + 1
        catalyst_age_days[i] = age

    # Ambient temperature (C): yearly seasonality
    ambient_temp_c = 14 + 10 * annual_cycle + rng.normal(0, 1.8, n_days)

    # Energy consumption scales with feed rate and ambient temp, catalyst drag
    energy_consumption_mwh = (
        0.021 * feed_rate_bpd
        + 4.2 * np.maximum(0, 20 - ambient_temp_c) * 0.5
        + 0.015 * catalyst_age_days
        + rng.normal(0, 25, n_days)
    )

    # Unplanned downtime hours: mostly zero, occasional events, worse with old catalyst
    downtime_base = rng.poisson(0.12 + catalyst_age_days / 4000, n_days)
    downtime_hours = downtime_base * rng.uniform(0.5, 6.0, n_days)

    # Product yield (%): degrades with catalyst age, recovers after regen, noisy
    product_yield_pct = (
        94.5
        - 0.018 * catalyst_age_days
        + 0.4 * annual_cycle
        - 0.08 * downtime_hours
        + rng.normal(0, 0.6, n_days)
    )
    product_yield_pct = np.clip(product_yield_pct, 80, 99)

    # Overall efficiency (%) — the main target: a function of the above plus noise
    efficiency_pct = (
        0.55 * product_yield_pct
        + 0.30 * (100 - (energy_consumption_mwh / (feed_rate_bpd / 1000)) * 2.0)
        - 0.9 * downtime_hours
        - 0.01 * catalyst_age_days
        + rng.normal(0, 1.1, n_days)
    )
    efficiency_pct = np.clip(efficiency_pct, 55, 100)

    maintenance_flag = (downtime_hours > 2.5).astype(int)
    unit_id = np.where(t % 2 == 0, "CDU-1", "CDU-2")

    df = pd.DataFrame(
        {
            "date": dates,
            "unit_id": unit_id,
            "feed_rate_bpd": feed_rate_bpd.round(1),
            "energy_consumption_mwh": energy_consumption_mwh.round(2),
            "product_yield_pct": product_yield_pct.round(2),
            "downtime_hours": downtime_hours.round(2),
            "ambient_temp_c": ambient_temp_c.round(1),
            "catalyst_age_days": catalyst_age_days.astype(int),
            "maintenance_flag": maintenance_flag,
            "efficiency_pct": efficiency_pct.round(2),
        }
    )

    # --- Inject realistic messiness so the cleaning pipeline has real work ---
    # 1) Random missing values in several columns
    for col, frac in [
        ("feed_rate_bpd", 0.015),
        ("energy_consumption_mwh", 0.02),
        ("ambient_temp_c", 0.01),
        ("downtime_hours", 0.03),
    ]:
        idx = rng.choice(n_days, size=int(n_days * frac), replace=False)
        df.loc[idx, col] = np.nan

    # 2) Some numeric columns exported from the historian as strings with
    #    stray whitespace/units, to force type coercion in the pipeline.
    str_idx = rng.choice(n_days, size=int(n_days * 0.08), replace=False)
    df["feed_rate_bpd"] = df["feed_rate_bpd"].astype(object)
    for i in str_idx:
        val = df.at[i, "feed_rate_bpd"]
        if pd.notna(val):
            df.at[i, "feed_rate_bpd"] = f" {val:.1f} "

    # 3) A few duplicate rows, as historian exports often contain
    dup_rows = df.sample(n=max(1, n_days // 200), random_state=seed)
    df = pd.concat([df, dup_rows], ignore_index=True)

    return df


def generate_sample_csv_bytes(n_days: int = 730, seed: int = 42) -> bytes:
    df = generate_sample_dataframe(n_days=n_days, seed=seed)
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue().encode("utf-8")


if __name__ == "__main__":
    d = generate_sample_dataframe()
    print(d.dtypes)
    print(d.isna().sum())
    print(d.head())
