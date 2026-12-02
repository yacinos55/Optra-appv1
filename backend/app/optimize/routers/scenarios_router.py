from __future__ import annotations

from fastapi import APIRouter, HTTPException

from .. import store
from ..models import ScenarioComparison, ScenarioRequest
from ..scenarios import run_scenario_comparison
from ..solver import InfeasibleModelError

router = APIRouter(prefix="/models", tags=["scenarios"])


@router.post("/{model_id}/scenarios", response_model=ScenarioComparison)
def compare_scenarios(model_id: str, payload: ScenarioRequest) -> ScenarioComparison:
    model = store.get_model(model_id)
    if model is None:
        raise HTTPException(status_code=404, detail=f"model '{model_id}' not found")
    if not payload.scenarios:
        raise HTTPException(status_code=400, detail="provide at least one scenario to compare against the baseline")
    try:
        return run_scenario_comparison(model, payload.scenarios)
    except InfeasibleModelError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
