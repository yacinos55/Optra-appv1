#!/usr/bin/env python3
"""
End-to-end smoke test of the MERGED app, through its real HTTP routes.

Drives both modules' sample-data demos exactly the way the frontend does,
using FastAPI's in-process TestClient (no server needs to be running):

    pip install -r requirements-dev.txt
    python scripts/smoke_test.py

Exit code 0 = everything passed.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)
passed = 0


def check(label: str, condition: bool, detail: str = "") -> None:
    global passed
    if not condition:
        print(f"  FAIL  {label}  {detail}")
        sys.exit(1)
    passed += 1
    print(f"  ok    {label}")


def section(title: str) -> None:
    print(f"\n== {title}")


def main() -> None:
    # ------------------------------------------------------------------ health
    section("Health + route layout")
    r = client.get("/api/health")
    check("GET /api/health -> 200 ok", r.status_code == 200 and r.json()["status"] == "ok")
    check("GET /api/optimize/health -> 200", client.get("/api/optimize/health").status_code == 200)
    check("GET /api/analytics/health -> 200", client.get("/api/analytics/health").status_code == 200)
    # the standalone (un-prefixed) paths must NOT leak through the merge
    check("old /api/models/sample is gone (404)", client.get("/api/models/sample").status_code == 404)
    check("old /api/sample is gone (404)", client.get("/api/sample").status_code == 404)

    # ---------------------------------------------------------------- optimize
    section("Optimize module (/api/optimize) - sample demo")
    r = client.get("/api/optimize/models/sample")
    check("GET models/sample -> 200", r.status_code == 200, r.text[:200])
    model = r.json()
    model_id = model["id"]

    r = client.post(f"/api/optimize/models/{model_id}/optimize")
    check("POST models/{id}/optimize -> 200", r.status_code == 200, r.text[:300])
    sol = r.json()
    check("solver status is optimal", sol["status"] == "optimal", str(sol["status"]))
    check(
        "sample profit is ~$101.6k/day (per OVERVIEW)",
        abs(sol["objective_profit"] - 101_584.24) < 1_016,  # within 1%
        f"got {sol['objective_profit']}",
    )
    check("allocations are non-trivial", sum(a["barrels_per_day"] for a in sol["crude_allocations"]) > 0)

    r = client.get(f"/api/optimize/models/{model_id}/cost-breakdown/{sol['id']}")
    check("GET cost-breakdown/{solution_id} -> 200", r.status_code == 200)

    cap = model["constraints"]["equipment_capacity_bbl"]
    r = client.post(
        f"/api/optimize/models/{model_id}/scenarios",
        json={"scenarios": [{"name": "Expanded equipment (+20%)", "equipment_capacity_bbl": cap * 1.2}]},
    )
    check("POST models/{id}/scenarios -> 200", r.status_code == 200, r.text[:300])
    table = r.json()["comparison_table"]
    check("comparison table = Baseline + 1 scenario", len(table) == 2 and table[0]["scenario"] == "Baseline")
    check("relaxing a constraint never lowers profit", table[1]["profit"] >= table[0]["profit"] - 1e-6)

    check("unknown model id -> 404", client.post("/api/optimize/models/nope/optimize").status_code == 404)

    # --------------------------------------------------------------- analytics
    section("Analytics module (/api/analytics) - sample demo")
    # Fresh process: nothing loaded yet, so a dependent call must give the 400 + hint.
    r = client.get("/api/analytics/dataset/summary")
    check(
        "summary before loading data -> 400 with updated hint",
        r.status_code == 400 and "/api/analytics/sample" in r.json()["detail"],
        r.text[:200],
    )

    r = client.get("/api/analytics/sample")
    check("GET sample -> 200", r.status_code == 200, r.text[:200])
    check("sample has >700 rows", r.json()["n_rows"] > 700)

    r = client.get("/api/analytics/dataset/summary")
    check("GET dataset/summary (clean) -> 200", r.status_code == 200, r.text[:200])
    s = r.json()
    check("cleaning dropped duplicate rows", s["n_rows_out"] < s["n_rows_in"])

    r = client.get("/api/analytics/dataset/columns")
    cols = r.json()
    check("GET dataset/columns lists numeric cols", "efficiency_pct" in cols["numeric"])

    r = client.post("/api/analytics/analysis/stats", json={"columns": ["feed_rate_bpd", "efficiency_pct"]})
    check("POST analysis/stats -> 200 with correlation", r.status_code == 200 and "correlation" in r.json())

    r = client.post(
        "/api/analytics/ml/train",
        json={
            "target": "efficiency_pct",
            "features": ["feed_rate_bpd", "downtime_hours", "catalyst_age_days", "ambient_temp_c"],
            "task": "auto",
            "test_size": 0.2,
        },
    )
    check("POST ml/train -> 200", r.status_code == 200, r.text[:300])
    check("ML task auto-detected as regression, R2 > 0.5", r.json()["task"] == "regression" and r.json()["metrics"]["r2"] > 0.5)

    r = client.post(
        "/api/analytics/forecast",
        json={"date_column": "date", "value_column": "efficiency_pct", "periods": 30},
    )
    check("POST forecast -> 200", r.status_code == 200, r.text[:300])
    check("forecast returns 30 points + backtest", len(r.json()["forecast"]) == 30 and r.json()["backtest"] is not None)

    # -------------------------------------------------------------------- CORS
    section("CORS")
    configured = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
    good_origin = (configured[0].rstrip("/") if configured else "http://localhost:5173")
    r = client.options(
        "/api/optimize/models/sample",
        headers={
            "Origin": good_origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    allow = r.headers.get("access-control-allow-origin")
    check(f"preflight from {good_origin} is allowed", allow in (good_origin, "*"), f"got {allow!r}")
    if "*" not in configured:
        r = client.options(
            "/api/optimize/models/sample",
            headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
        )
        check("preflight from an unlisted origin is refused", r.headers.get("access-control-allow-origin") is None)

    print(f"\nALL {passed} SMOKE CHECKS PASSED")


if __name__ == "__main__":
    main()
