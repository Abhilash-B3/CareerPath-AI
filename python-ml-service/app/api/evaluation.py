from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_registry, verify_service_token
from app.schemas.evaluation import ActivateModelRequest
from app.services.model_registry import ModelRegistryService

router = APIRouter(
    prefix="/api/v1/ml",
    tags=["Model Registry & Evaluation"],
    dependencies=[Depends(verify_service_token)],
)


@router.get("/models")
def list_models(registry: ModelRegistryService = Depends(get_registry)):
    models = registry.list_models()
    active = registry.get_active_model()
    return {
        "active_version": active[0]["model_version"] if active else None,
        "models": models,
        "total": len(models),
    }


@router.get("/models/{version}/evaluation")
def get_model_evaluation(
    version: str,
    registry: ModelRegistryService = Depends(get_registry),
):
    model = registry.get_model(version)
    if not model:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Model version '{version}' not found.",
        )
    return {
        "model_version": model["model_version"],
        "readiness_status": model["readiness_status"],
        "is_active": model["is_active"],
        "is_synthetic_fixture": model.get("is_synthetic_fixture", False),
        "evaluation": model["evaluation"],
    }


@router.post("/models/{version}/activate")
def activate_model(
    version: str,
    request: ActivateModelRequest,
    registry: ModelRegistryService = Depends(get_registry),
):
    try:
        activated = registry.activate_model(
            model_version=version,
            activated_by=request.activated_by,
            allow_fixture_in_test=False,
        )
        return {
            "activated": True,
            "model_version": activated["model_version"],
            "activated_by": activated["activated_by"],
            "activated_at": activated["activated_at"],
            "readiness_status": activated["readiness_status"],
        }
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
