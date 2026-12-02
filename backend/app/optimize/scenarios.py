from __future__ import annotations

from typing import Dict, List

from .models import RefineryModel, ScenarioComparison, ScenarioOverride, ScenarioResult
from .solver import solve_refinery_model


def apply_override(base: RefineryModel, override: ScenarioOverride) -> RefineryModel:
    """Return a new RefineryModel with the override applied on top of base. Pure function — base is untouched."""
    model = base.model_copy(deep=True)

    if override.equipment_capacity_bbl is not None:
        model.constraints.equipment_capacity_bbl = override.equipment_capacity_bbl
    if override.energy_capacity is not None:
        model.constraints.energy_capacity = override.energy_capacity
    if override.raw_material_capacity is not None:
        model.constraints.raw_material_capacity = override.raw_material_capacity
    if override.energy_cost_per_unit is not None:
        model.cost_params.energy_cost_per_unit = override.energy_cost_per_unit
    if override.raw_material_cost_per_unit is not None:
        model.cost_params.raw_material_cost_per_unit = override.raw_material_cost_per_unit

    for crude in model.crudes:
        if crude.id in override.crude_cost_overrides:
            crude.cost_per_bbl = override.crude_cost_overrides[crude.id]
        if crude.id in override.crude_availability_overrides:
            crude.availability_bbl = override.crude_availability_overrides[crude.id]

    for product in model.products:
        if product.id in override.product_price_overrides:
            product.price_per_bbl = override.product_price_overrides[product.id]

    return model


def run_scenario_comparison(base: RefineryModel, overrides: List[ScenarioOverride]) -> ScenarioComparison:
    baseline_solution = solve_refinery_model(base)
    baseline_result = ScenarioResult(name="Baseline", solution=baseline_solution)

    scenario_results: List[ScenarioResult] = []
    for override in overrides:
        variant_model = apply_override(base, override)
        variant_solution = solve_refinery_model(variant_model)
        scenario_results.append(ScenarioResult(name=override.name, solution=variant_solution))

    comparison_table: List[Dict[str, float | str]] = []
    all_results = [baseline_result] + scenario_results
    for res in all_results:
        s = res.solution
        comparison_table.append(
            {
                "scenario": res.name,
                "profit": s.objective_profit,
                "revenue": s.total_revenue,
                "total_cost": s.total_cost,
                "throughput_bbl": round(sum(a.barrels_per_day for a in s.crude_allocations), 2),
                "profit_delta_vs_baseline": round(s.objective_profit - baseline_solution.objective_profit, 2),
                "profit_delta_pct": round(
                    100 * (s.objective_profit - baseline_solution.objective_profit) / baseline_solution.objective_profit, 2
                )
                if baseline_solution.objective_profit
                else 0.0,
            }
        )

    return ScenarioComparison(
        model_id=base.id,
        baseline=baseline_result,
        scenarios=scenario_results,
        comparison_table=comparison_table,
    )
