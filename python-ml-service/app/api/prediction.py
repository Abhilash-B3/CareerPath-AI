from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_registry, verify_service_token
from app.schemas.prediction import PredictionRequest, PredictionResponse
from app.services.model_registry import ModelRegistryService
from app.services.prediction_service import predict_career_from_features

router = APIRouter(
    prefix="/api/v1/ml",
    tags=["Prediction"],
    dependencies=[Depends(verify_service_token)],
)


@router.post("/predict", response_model=PredictionResponse)
def predict(
    request: PredictionRequest,
    registry: ModelRegistryService = Depends(get_registry),
) -> PredictionResponse:
    return predict_career_from_features(request=request, registry=registry)
