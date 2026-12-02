#!/usr/bin/env python3
"""
Builds the built-in sample refinery model, solves it, runs a scenario
comparison, and asserts the results are sensible and internally consistent.

Run from backend/ after `pip install -r requirements.txt`:

    python scripts/validate_optimize.py
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.optimize.data.sample import build_sample_model  # noqa: E402
from app.optimize.models import ScenarioOverride  # noqa: E402
from app.optimize.scenarios import run_scenario_comparison  # noqa: E402
from app.optimize.solver import InfeasibleModelError, solve_refinery_model  # noqa: E402


def main() -> None:
    model = build_sample_model()
    print(f"Model: {model.name}  ({len(model.crudes)} crudes, {len(model.products)} products)")

    # --- 1. Solve the base model -------------------------------------------------
    solution = solve_refinery_model(model)

    print("\n=== OPTIMIZE RESULT ===")
    print(f"status: {solution.status}")
    print(f"profit/day: ${solution.objective_profit:,.2f}")
    print(f"revenue/day: ${solution.total_revenue:,.2f}")
    print(f"cost/day: ${solution.total_cost:,.2f}")

    print("\nCrude allocations:")
    total_alloc = 0.0
    for ca in solution.crude_allocations:
        print(f"  {ca.crude_name:22s} {ca.barrels_per_day:>10.2f} bbl/day  ({ca.pct_of_availability:5.1f}% of availability)")
        total_alloc += ca.barrels_per_day

    print("\nProduct outputs:")
    for po in solution.product_outputs:
        print(f"  {po.product_name:22s} {po.barrels_per_day:>10.2f} bbl/day  revenue ${po.revenue:,.2f}")

    print("\nCost breakdown:")
    cost_sum = 0.0
    for cb in solution.cost_breakdown:
        print(f"  {cb.category:22s} ${cb.amount:>14,.2f}  ({cb.pct_of_total:5.1f}%)")
        cost_sum += cb.amount

    print("\nResource utilization:")
    for ru in solution.resource_utilization:
        print(
            f"  {ru.resource:38s} {ru.used:>12.2f}/{ru.capacity:<12.2f} "
            f"({ru.pct_utilized:5.1f}%)  shadow price: {ru.shadow_price}"
        )

    print("\nCost reduction opportunities:")
    for o in solution.cost_reduction_opportunities:
        print(f"  [{o.category}] {o.title}: ~${o.estimated_daily_impact:,.2f}/day")

    # --- assertions: the solution must be real, non-trivial, and internally consistent
    assert solution.status == "optimal", "solver did not report an optimal solution"
    assert total_alloc > 0, "allocation must be non-trivial (processing SOME crude)"
    assert all(ca.barrels_per_day >= 0 for ca in solution.crude_allocations), "no negative allocations"
    assert abs(cost_sum - solution.total_cost) < 0.5, "cost breakdown items must sum to total_cost"
    assert abs(solution.total_revenue - solution.total_cost - solution.objective_profit) < 0.5, "profit = revenue - cost"
    assert solution.objective_profit > 0, "sample model should be profitable at optimum"
    # at least one resource constraint should bind at the optimum (a non-trivial LP)
    assert any(ru.pct_utilized >= 99.0 for ru in solution.resource_utilization), "expected at least one binding constraint"
    print("\n>>> OPTIMIZE ASSERTIONS PASSED <<<")

    # --- 2. Scenario comparison ---------------------------------------------------
    print("\n=== SCENARIO COMPARISON ===")
    overrides = [
        ScenarioOverride(
            name="Expanded equipment capacity (+20%)",
            equipment_capacity_bbl=model.constraints.equipment_capacity_bbl * 1.2,
        ),
        ScenarioOverride(
            name="Energy price spike (+50%)",
            energy_cost_per_unit=model.cost_params.energy_cost_per_unit * 1.5,
        ),
    ]
    comparison = run_scenario_comparison(model, overrides)
    for row in comparison.comparison_table:
        print(
            f"  {row['scenario']:38s} profit=${row['profit']:>12,.2f}  "
            f"delta=${row['profit_delta_vs_baseline']:>10,.2f}  ({row['profit_delta_pct']}%)"
        )

    assert comparison.comparison_table[0]["scenario"] == "Baseline"
    expanded_row = next(r for r in comparison.comparison_table if "Expanded" in r["scenario"])
    assert expanded_row["profit"] >= comparison.comparison_table[0]["profit"] - 1e-6, (
        "relaxing a constraint must never decrease optimal profit"
    )
    costly_row = next(r for r in comparison.comparison_table if "spike" in r["scenario"])
    assert costly_row["profit"] <= comparison.comparison_table[0]["profit"] + 1e-6, (
        "raising a cost must never increase optimal profit"
    )
    print("\n>>> SCENARIO ASSERTIONS PASSED <<<")

    # --- 3. Infeasibility is handled, not silently wrong --------------------------
    print("\n=== INFEASIBILITY HANDLING ===")
    bad_model = build_sample_model()
    bad_model.constraints.equipment_capacity_bbl = 0.0001
    for p in bad_model.products:
        p.min_demand = 999_999.0
    try:
        solve_refinery_model(bad_model)
        print("ERROR: expected InfeasibleModelError, solver returned a result instead")
        sys.exit(1)
    except InfeasibleModelError as e:
        print(f"Correctly raised InfeasibleModelError: {str(e)[:90]}...")

    print("\nALL VALIDATION CHECKS PASSED.")


if __name__ == "__main__":
    main()
