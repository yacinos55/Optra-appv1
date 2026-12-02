from __future__ import annotations

from fastapi import APIRouter, HTTPException

from .. import store
from ..models import Solution
from ..solver import InfeasibleModelError, solve_refinery_model

router = APIRouter(prefix="/models", tags=["optimize"])


@router.post("/{model_id}/optimize", response_model=Solution)
def optimize_model(model_id: str) -> Solution:
    model = store.get_model(model_id)
    if model is None:
        raise HTTPException(status_code=404, detail=f"model '{model_id}' not found")
    try:
        solution = solve_refinery_model(model)
    except InfeasibleModelError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return store.save_solution(solution)


@router.get("/{model_id}/cost-breakdown/{solution_id}", response_model=Solution)
def get_cost_breakdown(model_id: str, solution_id: str) -> Solution:
    """
    The solve already computes a full cost breakdown + opportunities; this
    endpoint re-exposes a previously computed solution for a model, useful
    when the frontend wants to revisit a result without re-solving.
    """
    solution = store.get_solution(solution_id)
    if solution is None or solution.model_id != model_id:
        raise HTTPException(status_code=404, detail="solution not found for this model")
    return solution
