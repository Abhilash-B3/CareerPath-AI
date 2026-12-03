from __future__ import annotations

from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends

from app.api.deps import get_registry, verify_service_token
from app.config import APPROVED_FEATURE_COLUMNS, Settings, get_settings
from app.schemas.evaluation import MlStatusResponse
from app.services.model_registry import ModelRegistryService

router = APIRouter(tags=["Health & Status"])


@router.get("/health")
def health_check(
    settings: Settings = Depends(get_settings),
    registry: ModelRegistryService = Depends(get_registry),
):
    active = registry.get_active_model()
    return {
        "status": "ok",
        "service": "careerpath-python-ml-service",
        "model_readiness": "MODEL_READY" if active else "MODEL_NOT_READY",
        "active_model_version": active[0]["model_version"] if active else None,
        "feature_schema_version": settings.feature_schema_version,
        "artifact_dir_exists": Path(settings.ml_artifact_dir).exists(),
    }


@router.get("/ready")
def readiness_check(
    settings: Settings = Depends(get_settings),
    registry: ModelRegistryService = Depends(get_registry),
):
    active = registry.get_active_model()
    token_configured = bool((settings.ml_service_api_token or "").strip())
    return {
        "service_ready": True,
        "auth_configured": token_configured,
        "model_readiness": "MODEL_READY" if active else "MODEL_NOT_READY",
        "active_model_version": active[0]["model_version"] if active else None,
        "feature_schema_version": settings.feature_schema_version,
    }


@router.get(
    "/api/v1/ml/status",
    response_model=MlStatusResponse,
    dependencies=[Depends(verify_service_token)],
)
def get_ml_status(
    settings: Settings = Depends(get_settings),
    registry: ModelRegistryService = Depends(get_registry),
) -> MlStatusResponse:
    active = registry.get_active_model()
    models = registry.list_models()
    runs = registry.list_training_runs()

    training_data_status = "NOT_CONFIGURED"
    requirements: List[str] = [
        "Supply a documented, authorized labeled career dataset containing all 6 approved skill features (0-100 scale) and target career_code labels.",
        f"Provide at least {settings.min_total_samples} unique records across >= {settings.min_distinct_classes} approved career profiles (>= {settings.min_samples_per_class} samples per class).",
    ]

    if settings.ml_dataset_path:
        dataset_file = Path(settings.ml_dataset_path)
        if dataset_file.exists() and dataset_file.is_file():
            training_data_status = "READY"
        else:
            training_data_status = "INSUFFICIENT_TRAINING_DATA"
            requirements.insert(0, f"Configured ML_DATASET_PATH was not found: {settings.ml_dataset_path}")

    if active:
        meta, _ = active
        return MlStatusResponse(
            service_status="operational",
            model_readiness="MODEL_READY",
            training_data_status=training_data_status if settings.ml_dataset_path else "READY",
            active_model_version=meta["model_version"],
            active_model_type=meta.get("model_type", "decision_tree_classifier"),
            feature_schema_version=settings.feature_schema_version,
            approved_features=APPROVED_FEATURE_COLUMNS,
            total_registered_models=len(models),
            total_training_runs=len(runs),
            message=f"Active Decision Tree model '{meta['model_version']}' is loaded and ready for prediction.",
            required_for_training=[],
        )

    return MlStatusResponse(
        service_status="operational",
        model_readiness="MODEL_NOT_READY",
        training_data_status=training_data_status,
        active_model_version=None,
        active_model_type=None,
        feature_schema_version=settings.feature_schema_version,
        approved_features=APPROVED_FEATURE_COLUMNS,
        total_registered_models=len(models),
        total_training_runs=len(runs),
        message="Python ML service is operational, but no validated Decision Tree model is active yet (MODEL_NOT_READY).",
        required_for_training=requirements,
    )
