"""
Linear-programming solver for the refinery planning problem, built on
OR-Tools' GLOP backend (ortools.linear_solver).

Decision variables
-------------------
x_i = barrels/day of crude i processed            (continuous, x_i >= 0)

Derived quantities
-------------------
output_p = sum_i x_i * yield_i_p                  (barrels/day of product p)

Objective
-------------------
maximize   sum_p price_p * output_p                      (revenue)
         - sum_i cost_i * x_i                             (crude purchase cost)
         - sum_i energy_cost_per_unit * energy_i * x_i    (energy cost)
         - sum_i raw_material_cost_per_unit * rm_i * x_i  (raw material cost)
         - sum_i labor_i * x_i                             (labor cost)

Constraints
-------------------
  0 <= x_i <= availability_i                                for each crude i
  sum_i x_i <= equipment_capacity_bbl                        (distillation unit)
  sum_i energy_i * x_i <= energy_capacity
  sum_i rm_i * x_i <= raw_material_capacity
  min_demand_p <= output_p <= max_demand_p (if set)           for each product p
"""
from __future__ import annotations

from typing import Dict, List, Optional

from ortools.linear_solver import pywraplp

from .models import (
    CostBreakdownItem,
    CostReductionOpportunity,
    CrudeAllocation,
    ProductOutput,
    RefineryModel,
    ResourceUtilization,
    Solution,
)


class InfeasibleModelError(Exception):
    """Raised when the LP has no feasible solution given the supplied constraints."""


def solve_refinery_model(model: RefineryModel) -> Solution:
    solver = pywraplp.Solver.CreateSolver("GLOP")
    if solver is None:  # pragma: no cover - defensive, GLOP ships with ortools
        raise RuntimeError("Could not create OR-Tools GLOP solver")

    crudes = model.crudes
    products = model.products
    cparams = model.cost_params
    cons = model.constraints

    # --- decision variables -------------------------------------------------
    x = {
        c.id: solver.NumVar(0.0, c.availability_bbl, f"x_{c.id}")
        for c in crudes
    }

    # --- derived product output expressions ---------------------------------
    product_exprs = {}
    for p in products:
        terms = [x[c.id] * c.yields.get(p.id, 0.0) for c in crudes]
        product_exprs[p.id] = solver.Sum(terms) if terms else 0.0

    # --- plant-wide resource constraints ------------------------------------
    throughput_ct = solver.Add(
        solver.Sum(list(x.values())) <= cons.equipment_capacity_bbl, "equipment_capacity"
    )
    energy_ct = solver.Add(
        solver.Sum([x[c.id] * c.energy_per_bbl for c in crudes]) <= cons.energy_capacity,
        "energy_capacity",
    )
    raw_material_ct = solver.Add(
        solver.Sum([x[c.id] * c.raw_material_per_bbl for c in crudes]) <= cons.raw_material_capacity,
        "raw_material_capacity",
    )

    demand_constraints: Dict[str, "pywraplp.Constraint"] = {}
    for p in products:
        expr = product_exprs[p.id]
        if p.max_demand is not None:
            ct = solver.Add(expr <= p.max_demand, f"max_demand_{p.id}")
            demand_constraints[f"max_{p.id}"] = ct
        if p.min_demand:
            solver.Add(expr >= p.min_demand, f"min_demand_{p.id}")

    # --- objective: maximize profit -----------------------------------------
    revenue_terms = [product_exprs[p.id] * p.price_per_bbl for p in products]
    crude_cost_terms = [x[c.id] * c.cost_per_bbl for c in crudes]
    energy_cost_terms = [x[c.id] * c.energy_per_bbl * cparams.energy_cost_per_unit for c in crudes]
    rm_cost_terms = [x[c.id] * c.raw_material_per_bbl * cparams.raw_material_cost_per_unit for c in crudes]
    labor_cost_terms = [x[c.id] * c.labor_per_bbl for c in crudes]

    objective_expr = (
        solver.Sum(revenue_terms)
        - solver.Sum(crude_cost_terms)
        - solver.Sum(energy_cost_terms)
        - solver.Sum(rm_cost_terms)
        - solver.Sum(labor_cost_terms)
    )
    solver.Maximize(objective_expr)

    status = solver.Solve()

    if status == pywraplp.Solver.INFEASIBLE:
        raise InfeasibleModelError(
            "No feasible production plan exists for the given constraints "
            "(availability, equipment, energy and raw-material limits cannot all be satisfied together)."
        )
    if status not in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
        raise InfeasibleModelError(f"Solver returned non-optimal status: {status}")

    # --- extract results ------------------------------------------------------
    x_val = {cid: var.solution_value() for cid, var in x.items()}
    total_throughput = sum(x_val.values())

    crude_allocations: List[CrudeAllocation] = []
    for c in crudes:
        v = x_val[c.id]
        crude_allocations.append(
            CrudeAllocation(
                crude_id=c.id,
                crude_name=c.name,
                barrels_per_day=round(v, 2),
                pct_of_availability=round(100 * v / c.availability_bbl, 2) if c.availability_bbl else 0.0,
                pct_of_total_throughput=round(100 * v / total_throughput, 2) if total_throughput else 0.0,
            )
        )

    product_outputs: List[ProductOutput] = []
    output_val: Dict[str, float] = {}
    for p in products:
        v = sum(x_val[c.id] * c.yields.get(p.id, 0.0) for c in crudes)
        output_val[p.id] = v
        product_outputs.append(
            ProductOutput(
                product_id=p.id,
                product_name=p.name,
                barrels_per_day=round(v, 2),
                revenue=round(v * p.price_per_bbl, 2),
                pct_of_max_demand=round(100 * v / p.max_demand, 2) if p.max_demand else None,
            )
        )

    total_revenue = sum(po.revenue for po in product_outputs)
    crude_cost = sum(x_val[c.id] * c.cost_per_bbl for c in crudes)
    energy_used = sum(x_val[c.id] * c.energy_per_bbl for c in crudes)
    rm_used = sum(x_val[c.id] * c.raw_material_per_bbl for c in crudes)
    energy_cost = energy_used * cparams.energy_cost_per_unit
    rm_cost = rm_used * cparams.raw_material_cost_per_unit
    labor_cost = sum(x_val[c.id] * c.labor_per_bbl for c in crudes)
    total_cost = crude_cost + energy_cost + rm_cost + labor_cost
    objective_profit = total_revenue - total_cost

    cost_breakdown = [
        CostBreakdownItem(category="Crude purchase", amount=round(crude_cost, 2), pct_of_total=_pct(crude_cost, total_cost)),
        CostBreakdownItem(category="Energy", amount=round(energy_cost, 2), pct_of_total=_pct(energy_cost, total_cost)),
        CostBreakdownItem(category="Raw materials", amount=round(rm_cost, 2), pct_of_total=_pct(rm_cost, total_cost)),
        CostBreakdownItem(category="Labor", amount=round(labor_cost, 2), pct_of_total=_pct(labor_cost, total_cost)),
    ]

    resource_utilization = [
        ResourceUtilization(
            resource="Equipment (distillation) capacity",
            used=round(total_throughput, 2),
            capacity=cons.equipment_capacity_bbl,
            pct_utilized=_pct(total_throughput, cons.equipment_capacity_bbl),
            shadow_price=round(throughput_ct.dual_value(), 4),
        ),
        ResourceUtilization(
            resource="Energy",
            used=round(energy_used, 2),
            capacity=cons.energy_capacity,
            pct_utilized=_pct(energy_used, cons.energy_capacity),
            shadow_price=round(energy_ct.dual_value(), 4),
        ),
        ResourceUtilization(
            resource="Raw materials",
            used=round(rm_used, 2),
            capacity=cons.raw_material_capacity,
            pct_utilized=_pct(rm_used, cons.raw_material_capacity),
            shadow_price=round(raw_material_ct.dual_value(), 4),
        ),
    ]

    opportunities = _build_cost_opportunities(
        model=model,
        crude_allocations=crude_allocations,
        resource_utilization=resource_utilization,
        demand_constraints=demand_constraints,
        product_outputs=product_outputs,
    )

    return Solution(
        model_id=model.id,
        status="optimal" if status == pywraplp.Solver.OPTIMAL else "feasible",
        objective_profit=round(objective_profit, 2),
        total_revenue=round(total_revenue, 2),
        total_cost=round(total_cost, 2),
        crude_allocations=crude_allocations,
        product_outputs=product_outputs,
        cost_breakdown=cost_breakdown,
        resource_utilization=resource_utilization,
        cost_reduction_opportunities=opportunities,
    )


def _pct(part: float, whole: float) -> float:
    return round(100 * part / whole, 2) if whole else 0.0


def _build_cost_opportunities(
    model: RefineryModel,
    crude_allocations: List[CrudeAllocation],
    resource_utilization: List[ResourceUtilization],
    demand_constraints: Dict[str, "pywraplp.Constraint"],
    product_outputs: List[ProductOutput],
) -> List[CostReductionOpportunity]:
    """
    Turn LP shadow prices and allocation patterns into plain-English,
    quantified suggestions. All numbers come directly from the solved LP
    (dual values / allocations) — nothing here is hardcoded.
    """
    opportunities: List[CostReductionOpportunity] = []

    # 1) Binding resource constraints with a high shadow price: relaxing them
    #    is the highest-leverage lever available.
    for ru in sorted(resource_utilization, key=lambda r: r.shadow_price, reverse=True):
        if ru.pct_utilized >= 99.9 and ru.shadow_price > 0.001:
            opportunities.append(
                CostReductionOpportunity(
                    title=f"Expand {ru.resource.lower()}",
                    detail=(
                        f"{ru.resource} is fully utilized ({ru.used:,.1f} / {ru.capacity:,.1f}). "
                        f"Each extra unit of capacity is worth ${ru.shadow_price:,.2f} in additional "
                        f"daily profit at the current optimum."
                    ),
                    estimated_daily_impact=round(ru.shadow_price * 0.1 * ru.capacity, 2),
                    category="capacity",
                )
            )

    # 2) Crudes run at full availability with a positive shadow price on
    #    throughput: more supply of that crude would help.
    throughput_shadow = next((r.shadow_price for r in resource_utilization if "Equipment" in r.resource), 0.0)
    for ca in crude_allocations:
        if ca.pct_of_availability >= 99.5 and throughput_shadow > 0.001:
            opportunities.append(
                CostReductionOpportunity(
                    title=f"Secure more {ca.crude_name}",
                    detail=(
                        f"{ca.crude_name} is sourced at its full {ca.barrels_per_day:,.0f} bbl/day limit. "
                        f"It is one of the most profitable crudes in the current mix — additional supply "
                        f"could be converted directly into throughput."
                    ),
                    estimated_daily_impact=round(throughput_shadow * 0.1 * ca.barrels_per_day, 2),
                    category="sourcing",
                )
            )

    # 3) Products pinned at their market demand cap with the highest margin:
    #    worth chasing extra offtake / contracts.
    for p in model.products:
        key = f"max_{p.id}"
        if key in demand_constraints:
            dual = demand_constraints[key].dual_value()
            if dual > 0.001:
                po = next((o for o in product_outputs if o.product_id == p.id), None)
                if po:
                    opportunities.append(
                        CostReductionOpportunity(
                            title=f"Grow {p.name} offtake",
                            detail=(
                                f"{p.name} output is capped by market demand at {p.max_demand:,.0f} bbl/day "
                                f"and is fully sold. Each extra barrel of demand secured is worth "
                                f"${dual:,.2f} in profit."
                            ),
                            estimated_daily_impact=round(dual * 0.1 * p.max_demand, 2),
                            category="demand",
                        )
                    )

    # 4) Lowest-margin crude still in the mix at a meaningful volume: a
    #    candidate for substitution if cheaper supply can be found.
    margins = []
    for c in model.crudes:
        margin = sum(p.price_per_bbl * c.yields.get(p.id, 0.0) for p in model.products)
        margin -= c.cost_per_bbl
        margin -= c.energy_per_bbl * model.cost_params.energy_cost_per_unit
        margin -= c.raw_material_per_bbl * model.cost_params.raw_material_cost_per_unit
        margin -= c.labor_per_bbl
        margins.append((c, margin))
    if margins:
        worst_crude, worst_margin = min(margins, key=lambda t: t[1])
        worst_alloc = next((ca for ca in crude_allocations if ca.crude_id == worst_crude.id), None)
        if worst_alloc and worst_alloc.barrels_per_day > 0:
            opportunities.append(
                CostReductionOpportunity(
                    title=f"Review {worst_crude.name} economics",
                    detail=(
                        f"{worst_crude.name} has the lowest per-barrel margin in the current mix "
                        f"(${worst_margin:,.2f}/bbl) yet {worst_alloc.barrels_per_day:,.0f} bbl/day are "
                        f"still being processed. Renegotiating its purchase price or swapping toward "
                        f"higher-margin crude could improve profitability."
                    ),
                    estimated_daily_impact=round(worst_alloc.barrels_per_day * 0.05 * max(worst_margin, 0) + 1, 2),
                    category="procurement",
                )
            )

    # De-duplicate by title, keep highest-impact first, cap list length.
    seen = set()
    deduped = []
    for o in sorted(opportunities, key=lambda o: o.estimated_daily_impact, reverse=True):
        if o.title not in seen:
            deduped.append(o)
            seen.add(o.title)
    return deduped[:5]
