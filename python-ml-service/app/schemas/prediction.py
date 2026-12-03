from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class SkillFeatureVector(BaseModel):
    python_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    oops_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    data_structures_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    algorithms_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    sql_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    web_development_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)

    def missing_features(self) -> List[str]:
        missing: List[str] = []
        for field_name in (
            "python_score",
            "oops_score",
            "data_structures_score",
            "algorithms_score",
            "sql_score",
            "web_development_score",
        ):
            if getattr(self, field_name) is None:
                missing.append(field_name)
        return missing


class PredictionRequest(BaseModel):
    features: SkillFeatureVector
    feature_schema_version: str = Field(default="v1.0.0", min_length=1)
    correlation_id: Optional[str] = Field(default=None, max_length=128)
    allow_imputation: bool = Field(
        default=False,
        description="Explicit missing-evidence policy: defaults to False (prediction requires all 6 skill scores).",
    )

    @field_validator("feature_schema_version")
    @classmethod
    def check_schema_version(cls, v: str) -> str:
        if v.strip() != "v1.0.0":
            raise ValueError(f"Unsupported feature_schema_version '{v}'. Expected 'v1.0.0'.")
        return v.strip()


class PredictionResponse(BaseModel):
    status: Literal["PREDICTION_OK", "MODEL_NOT_READY", "INSUFFICIENT_SKILL_EVIDENCE"]
    correlation_id: Optional[str] = None
    model_version: Optional[str] = None
    model_type: Optional[str] = None
    feature_schema_version: str = "v1.0.0"
    predicted_career_code: Optional[str] = None
    model_output_scores: Dict[str, float] = Field(
        default_factory=dict,
        description="Normalized Decision Tree class probability outputs (statistical model scores, NOT guaranteed career outcomes).",
    )
    prediction_readiness: str
    imputation_applied: bool = False
    missing_evidence_warnings: List[str] = Field(default_factory=list)
    message: str
    disclaimer: str = (
        "Decision Tree model outputs reflect patterns in training data and do NOT guarantee employability, job placement, or hiring outcomes."
    )
