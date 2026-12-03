from __future__ import annotations

from typing import Dict, Optional
import numpy as np
import pandas as pd

from app.config import APPROVED_FEATURE_COLUMNS, get_settings
from app.schemas.prediction import PredictionRequest, PredictionResponse
from app.services.model_registry import ModelRegistryService


def predict_career_from_features(
    request: PredictionRequest,
    registry: Optional[ModelRegistryService] = None,
) -> PredictionResponse:
    """
    Runs inference using ONLY an active validated model and its saved preprocessing Pipeline.
    Never returns fabricated predictions when no active model exists or evidence is missing.
    """
    settings = get_settings()
    reg = registry or ModelRegistryService()

    active = reg.get_active_model()
    if active is None:
        return PredictionResponse(
            status="MODEL_NOT_READY",
            correlation_id=request.correlation_id,
            feature_schema_version=settings.feature_schema_version,
            prediction_readiness="MODEL_NOT_READY",
            message="Career prediction is not available yet because no validated ML model is trained and active.",
        )

    meta, pipeline = active
    missing = request.features.missing_features()
    warnings = []
    if missing and not request.allow_imputation:
        return PredictionResponse(
            status="INSUFFICIENT_SKILL_EVIDENCE",
            correlation_id=request.correlation_id,
            model_version=meta["model_version"],
            model_type=meta.get("model_type"),
            feature_schema_version=settings.feature_schema_version,
            prediction_readiness="INSUFFICIENT_SKILL_EVIDENCE",
            missing_evidence_warnings=[
                f"Insufficient assessment evidence for: {', '.join(missing)}. Complete assessments across all 6 approved skills before requesting a career prediction."
            ],
            message="Prediction withheld because one or more of the 6 approved skills lack assessment evidence.",
        )

    imputation_applied = False
    if missing and request.allow_imputation:
        imputation_applied = True
        warnings.append(
            f"Median training-set imputation was applied for missing skill(s): {', '.join(missing)}. Interpret output cautiously."
        )

    row_dict = {
        "python_score": request.features.python_score if request.features.python_score is not None else np.nan,
        "oops_score": request.features.oops_score if request.features.oops_score is not None else np.nan,
        "data_structures_score": request.features.data_structures_score if request.features.data_structures_score is not None else np.nan,
        "algorithms_score": request.features.algorithms_score if request.features.algorithms_score is not None else np.nan,
        "sql_score": request.features.sql_score if request.features.sql_score is not None else np.nan,
        "web_development_score": request.features.web_development_score if request.features.web_development_score is not None else np.nan,
    }
    X_df = pd.DataFrame([row_dict], columns=APPROVED_FEATURE_COLUMNS)

    predicted_label = str(pipeline.predict(X_df)[0])
    probabilities = pipeline.predict_proba(X_df)[0]
    classes = [str(c) for c in pipeline.classes_]
    score_map: Dict[str, float] = {
        cls: round(float(prob), 4)
        for cls, prob in sorted(zip(classes, probabilities), key=lambda pair: pair[1], reverse=True)
    }

    return PredictionResponse(
        status="PREDICTION_OK",
        correlation_id=request.correlation_id,
        model_version=meta["model_version"],
        model_type=meta.get("model_type", "decision_tree_classifier"),
        feature_schema_version=settings.feature_schema_version,
        predicted_career_code=predicted_label,
        model_output_scores=score_map,
        prediction_readiness="MODEL_READY",
        imputation_applied=imputation_applied,
        missing_evidence_warnings=warnings,
        message="Decision Tree classification computed from validated 6-skill proficiency vector.",
    )
