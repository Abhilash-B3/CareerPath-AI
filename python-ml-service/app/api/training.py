from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_registry, verify_service_token
from app.schemas.training import (
    TrainModelRequest,
    TrainingRunResponse,
    ValidateDatasetRequest,
    ValidationCheckSummary,
)
from app.services.model_registry import ModelRegistryService
from app.services.training_service import run_training_pipeline
from app.services.validation import validate_training_dataset

router = APIRouter(
    prefix="/api/v1/ml",
    tags=["Training & Dataset Validation"],
    dependencies=[Depends(verify_service_token)],
)


@router.post("/validate-dataset", response_model=ValidationCheckSummary)
def validate_dataset(request: ValidateDatasetRequest) -> ValidationCheckSummary:
    summary, _ = validate_training_dataset(
        provenance=request.provenance,
        records=request.records,
        dataset_path=request.dataset_path,
        allowed_career_codes=request.allowed_career_codes,
        min_total_samples=request.min_total_samples,
        min_samples_per_class=request.min_samples_per_class,
    )
    return summary


@router.post("/train", response_model=TrainingRunResponse)
def train_model(
    request: TrainModelRequest,
    registry: ModelRegistryService = Depends(get_registry),
) -> TrainingRunResponse:
    return run_training_pipeline(request=request, registry=registry)


@router.get("/training-runs")
def list_training_runs(registry: ModelRegistryService = Depends(get_registry)):
    runs = registry.list_training_runs()
    return {"runs": runs, "total": len(runs)}


@router.get("/training-runs/{run_id}")
def get_training_run(
    run_id: str,
    registry: ModelRegistryService = Depends(get_registry),
):
    run = registry.get_training_run(run_id)
    if not run:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Training run '{run_id}' not found.",
        )
    return run
