from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_registry, verify_service_token
from app.schemas.explainability import (
    AdminModelExplainabilityResponse,
    ExplainRequest,
    ExplainResponse,
    GlobalFeatureImportanceResponse,
)
from app.services.explainability_service import (
    explain_career_prediction,
    get_active_global_feature_importance,
    get_versioned_global_feature_importance,
    get_versioned_model_explainability,
)
from app.services.model_registry import ModelRegistryService

router = APIRouter(
    prefix="/api/v1/ml",
    tags=["Explainable AI (XAI)"],
    dependencies=[Depends(verify_service_token)],
)


@router.get("/models/active/feature-importance", response_model=GlobalFeatureImportanceResponse)
def get_active_model_feature_importance(
    registry: ModelRegistryService = Depends(get_registry),
) -> GlobalFeatureImportanceResponse:
    return get_active_global_feature_importance(registry=registry)


@router.get("/models/{version}/feature-importance", response_model=GlobalFeatureImportanceResponse)
def get_model_version_feature_importance(
    version: str,
    registry: ModelRegistryService = Depends(get_registry),
) -> GlobalFeatureImportanceResponse:
    res = get_versioned_global_feature_importance(model_version=version, registry=registry)
    if res is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Model version '{version}' not found or artifact missing.",
        )
    return res


@router.get("/models/{version}/explainability", response_model=AdminModelExplainabilityResponse)
def get_model_explainability(
    version: str,
    registry: ModelRegistryService = Depends(get_registry),
) -> AdminModelExplainabilityResponse:
    res = get_versioned_model_explainability(model_version=version, registry=registry)
    if res is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Model version '{version}' not found or artifact missing.",
        )
    return res


@router.post("/explain", response_model=ExplainResponse)
def explain_prediction(
    request: ExplainRequest,
    registry: ModelRegistryService = Depends(get_registry),
) -> ExplainResponse:
    return explain_career_prediction(request=request, registry=registry, persist_record=True)


@router.post("/explain/decision-path", response_model=ExplainResponse)
def explain_decision_path_only(
    request: ExplainRequest,
    registry: ModelRegistryService = Depends(get_registry),
) -> ExplainResponse:
    forced = request.model_copy(update={"include_shap": False})
    return explain_career_prediction(request=forced, registry=registry, persist_record=True)


@router.post("/explain/shap", response_model=ExplainResponse)
def explain_with_shap(
    request: ExplainRequest,
    registry: ModelRegistryService = Depends(get_registry),
) -> ExplainResponse:
    forced = request.model_copy(update={"include_shap": True})
    return explain_career_prediction(request=forced, registry=registry, persist_record=True)


@router.get("/explanations/{prediction_id}", response_model=ExplainResponse)
def get_persisted_explanation(
    prediction_id: str,
    registry: ModelRegistryService = Depends(get_registry),
) -> ExplainResponse:
    record = registry.get_explanation(prediction_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Prediction explanation '{prediction_id}' not found.",
        )
    return ExplainResponse(**record)
