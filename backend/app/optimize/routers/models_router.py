from __future__ import annotations

from fastapi import APIRouter, HTTPException

from .. import store
from ..data.sample import build_sample_model
from ..models import RefineryModel, RefineryModelCreate

router = APIRouter(prefix="/models", tags=["models"])


@router.get("/sample", response_model=RefineryModel)
def get_sample_model() -> RefineryModel:
    """Returns the built-in sample refinery so the frontend can pre-fill the form."""
    existing = store.get_model("sample")
    return existing if existing else build_sample_model()


@router.get("", response_model=list[RefineryModel])
def list_models() -> list[RefineryModel]:
    return store.list_models()


@router.post("", response_model=RefineryModel)
def create_model(payload: RefineryModelCreate) -> RefineryModel:
    model = RefineryModel(**payload.model_dump())
    return store.save_model(model)


@router.get("/{model_id}", response_model=RefineryModel)
def get_model(model_id: str) -> RefineryModel:
    model = store.get_model(model_id)
    if model is None:
        raise HTTPException(status_code=404, detail=f"model '{model_id}' not found")
    return model


@router.put("/{model_id}", response_model=RefineryModel)
def update_model(model_id: str, payload: RefineryModelCreate) -> RefineryModel:
    existing = store.get_model(model_id)
    if existing is None:
        raise HTTPException(status_code=404, detail=f"model '{model_id}' not found")
    model = RefineryModel(id=model_id, **payload.model_dump())
    return store.save_model(model)
