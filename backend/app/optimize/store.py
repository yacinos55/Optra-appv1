"""
Simple in-memory store. This module is designed to run standalone for
demo/testing; swap this for a real database when integrating into the
larger OPTRA app without touching the routers' public interface.
"""
from __future__ import annotations

from typing import Dict

from .data.sample import build_sample_model
from .models import RefineryModel, Solution

_models: Dict[str, RefineryModel] = {}
_solutions: Dict[str, Solution] = {}


def _seed() -> None:
    sample = build_sample_model()
    _models[sample.id] = sample


_seed()


def save_model(model: RefineryModel) -> RefineryModel:
    _models[model.id] = model
    return model


def get_model(model_id: str) -> RefineryModel | None:
    return _models.get(model_id)


def list_models() -> list[RefineryModel]:
    return list(_models.values())


def save_solution(solution: Solution) -> Solution:
    _solutions[solution.id] = solution
    return solution


def get_solution(solution_id: str) -> Solution | None:
    return _solutions.get(solution_id)
