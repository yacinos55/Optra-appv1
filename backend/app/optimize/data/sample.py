"""
A small, realistic-ish refinery dataset so the module is demoable without
needing real plant data. Three crude slates, five refined products.
"""
from ..models import CostParameters, Crude, Product, RefineryModel, ResourceConstraints


def build_sample_model() -> RefineryModel:
    crudes = [
        Crude(
            id="light_sweet",
            name="Light Sweet Crude",
            cost_per_bbl=72.0,
            availability_bbl=8000.0,
            yields={
                "gasoline": 0.45,
                "diesel": 0.25,
                "jet_fuel": 0.12,
                "residual_fuel_oil": 0.10,
                "lpg": 0.05,
            },
            energy_per_bbl=15.0,
            raw_material_per_bbl=0.08,
            labor_per_bbl=1.20,
        ),
        Crude(
            id="medium_sour",
            name="Medium Sour Crude",
            cost_per_bbl=65.0,
            availability_bbl=6000.0,
            yields={
                "gasoline": 0.32,
                "diesel": 0.28,
                "jet_fuel": 0.10,
                "residual_fuel_oil": 0.22,
                "lpg": 0.03,
            },
            energy_per_bbl=18.0,
            raw_material_per_bbl=0.11,
            labor_per_bbl=1.35,
        ),
        Crude(
            id="heavy_sour",
            name="Heavy Sour Crude",
            cost_per_bbl=58.0,
            availability_bbl=5000.0,
            yields={
                "gasoline": 0.22,
                "diesel": 0.26,
                "jet_fuel": 0.06,
                "residual_fuel_oil": 0.38,
                "lpg": 0.02,
            },
            energy_per_bbl=22.0,
            raw_material_per_bbl=0.15,
            labor_per_bbl=1.50,
        ),
    ]

    products = [
        Product(id="gasoline", name="Gasoline", price_per_bbl=95.0, max_demand=5000.0, min_demand=0.0),
        Product(id="diesel", name="Diesel", price_per_bbl=90.0, max_demand=4500.0, min_demand=0.0),
        Product(id="jet_fuel", name="Jet Fuel", price_per_bbl=98.0, max_demand=2000.0, min_demand=0.0),
        Product(id="residual_fuel_oil", name="Residual Fuel Oil", price_per_bbl=55.0, max_demand=None, min_demand=0.0),
        Product(id="lpg", name="LPG", price_per_bbl=70.0, max_demand=1000.0, min_demand=0.0),
    ]

    constraints = ResourceConstraints(
        equipment_capacity_bbl=15000.0,
        energy_capacity=250000.0,
        raw_material_capacity=1400.0,
    )

    cost_params = CostParameters(
        energy_cost_per_unit=0.09,
        raw_material_cost_per_unit=40.0,
    )

    return RefineryModel(
        id="sample",
        name="Sample Gulf Coast Refinery",
        crudes=crudes,
        products=products,
        constraints=constraints,
        cost_params=cost_params,
    )
