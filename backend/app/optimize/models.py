"""
Pydantic schemas for OPTRA's refining optimization module.

A RefineryModel describes everything needed to build a linear program:
  - Crudes       -> decision variables (how many barrels of each crude to run)
  - Products     -> derived quantities (barrels of each product produced, via yields)
  - Constraints  -> plant-wide resource limits (equipment / energy / raw material)
  - Cost params  -> per-unit costs used to build the objective function
"""
from __future__ import annotations

from typing import Dict, List, Optional
from uuid import uuid4

from pydantic import BaseModel, Field, field_validator


def _new_id() -> str:
    return uuid4().hex[:12]


class Crude(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str
    cost_per_bbl: float = Field(..., ge=0, description="Purchase cost in $/bbl")
    availability_bbl: float = Field(..., ge=0, description="Max barrels/day available from suppliers")
    yields: Dict[str, float] = Field(
        default_factory=dict,
        description="Fractional yield of each product per barrel of this crude, keyed by product id (0-1)",
    )
    energy_per_bbl: float = Field(0.0, ge=0, description="Energy required to process 1 bbl, in kWh")
    raw_material_per_bbl: float = Field(0.0, ge=0, description="Auxiliary raw material (e.g. catalyst) per bbl, in kg")
    labor_per_bbl: float = Field(0.0, ge=0, description="Labor cost per bbl processed, in $")

    @field_validator("yields")
    @classmethod
    def _yields_in_range(cls, v: Dict[str, float]) -> Dict[str, float]:
        for product_id, frac in v.items():
            if frac < 0 or frac > 1:
                raise ValueError(f"yield for '{product_id}' must be between 0 and 1, got {frac}")
        total = sum(v.values())
        if total > 1.0 + 1e-6:
            raise ValueError(f"sum of yields ({total:.4f}) cannot exceed 1.0 (bbl in = bbl out, minus losses)")
        return v


class Product(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str
    price_per_bbl: float = Field(..., ge=0, description="Market sale price in $/bbl")
    max_demand: Optional[float] = Field(None, ge=0, description="Market cap on volume sellable, bbl/day (None = unlimited)")
    min_demand: Optional[float] = Field(0.0, ge=0, description="Contractual minimum to produce, bbl/day")


class ResourceConstraints(BaseModel):
    equipment_capacity_bbl: float = Field(..., gt=0, description="Max total crude throughput, bbl/day (distillation unit capacity)")
    energy_capacity: float = Field(..., gt=0, description="Max energy available, kWh/day")
    raw_material_capacity: float = Field(..., gt=0, description="Max auxiliary raw material available, kg/day")


class CostParameters(BaseModel):
    energy_cost_per_unit: float = Field(..., ge=0, description="$ per kWh")
    raw_material_cost_per_unit: float = Field(..., ge=0, description="$ per kg")


class RefineryModel(BaseModel):
    id: str = Field(default_factory=_new_id)
    name: str = "Untitled Refinery Model"
    crudes: List[Crude]
    products: List[Product]
    constraints: ResourceConstraints
    cost_params: CostParameters

    @field_validator("crudes")
    @classmethod
    def _at_least_one_crude(cls, v: List[Crude]) -> List[Crude]:
        if not v:
            raise ValueError("a model needs at least one crude input")
        return v

    @field_validator("products")
    @classmethod
    def _at_least_one_product(cls, v: List[Product]) -> List[Product]:
        if not v:
            raise ValueError("a model needs at least one product output")
        return v


class RefineryModelCreate(BaseModel):
    """Payload for creating a model — same shape minus server-assigned id."""
    name: str = "Untitled Refinery Model"
    crudes: List[Crude]
    products: List[Product]
    constraints: ResourceConstraints
    cost_params: CostParameters


# ---------------------------------------------------------------------------
# Solution / results shapes
# ---------------------------------------------------------------------------

class CrudeAllocation(BaseModel):
    crude_id: str
    crude_name: str
    barrels_per_day: float
    pct_of_availability: float
    pct_of_total_throughput: float


class ProductOutput(BaseModel):
    product_id: str
    product_name: str
    barrels_per_day: float
    revenue: float
    pct_of_max_demand: Optional[float] = None


class CostBreakdownItem(BaseModel):
    category: str
    amount: float
    pct_of_total: float


class CostReductionOpportunity(BaseModel):
    title: str
    detail: str
    estimated_daily_impact: float
    category: str


class ResourceUtilization(BaseModel):
    resource: str
    used: float
    capacity: float
    pct_utilized: float
    shadow_price: float = Field(
        0.0, description="Marginal value ($ of profit) of one more unit of this resource (LP dual value)"
    )


class Solution(BaseModel):
    id: str = Field(default_factory=_new_id)
    model_id: str
    status: str
    objective_profit: float
    total_revenue: float
    total_cost: float
    crude_allocations: List[CrudeAllocation]
    product_outputs: List[ProductOutput]
    cost_breakdown: List[CostBreakdownItem]
    resource_utilization: List[ResourceUtilization]
    cost_reduction_opportunities: List[CostReductionOpportunity]


class ScenarioOverride(BaseModel):
    """A named variation to apply on top of a base model before solving."""
    name: str
    equipment_capacity_bbl: Optional[float] = None
    energy_capacity: Optional[float] = None
    raw_material_capacity: Optional[float] = None
    energy_cost_per_unit: Optional[float] = None
    raw_material_cost_per_unit: Optional[float] = None
    crude_cost_overrides: Dict[str, float] = Field(default_factory=dict, description="crude_id -> new cost_per_bbl")
    crude_availability_overrides: Dict[str, float] = Field(default_factory=dict, description="crude_id -> new availability_bbl")
    product_price_overrides: Dict[str, float] = Field(default_factory=dict, description="product_id -> new price_per_bbl")


class ScenarioRequest(BaseModel):
    scenarios: List[ScenarioOverride]


class ScenarioResult(BaseModel):
    name: str
    solution: Solution


class ScenarioComparison(BaseModel):
    model_id: str
    baseline: ScenarioResult
    scenarios: List[ScenarioResult]
    comparison_table: List[Dict[str, float | str]]
