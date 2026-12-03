from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator

from app.schemas.prediction import SkillFeatureVector


class GlobalFeatureImportanceItem(BaseModel):
    feature_key: str
    skill_code: str
    skill_name: str
    importance_score: float = Field(ge=0.0, le=1.0)
    importance_percentage: float = Field(ge=0.0, le=100.0)
    rank: int = Field(ge=1)


class GlobalFeatureImportanceResponse(BaseModel):
    status: Literal["OK", "MODEL_NOT_READY"]
    model_version: Optional[str] = None
    model_type: Optional[str] = None
    feature_schema_version: str = "v1.0.0"
    importance_method: str = "scikit_learn_gini_importance"
    importances: List[GlobalFeatureImportanceItem] = Field(default_factory=list)
    tree_depth: Optional[int] = None
    tree_leaf_count: Optional[int] = None
    tree_node_count: Optional[int] = None
    target_career_labels: List[str] = Field(default_factory=list)
    message: str
    note: str = (
        "Global feature importance measures average impurity reduction across splits in the trained Decision Tree. "
        "It describes the model overall and is NOT causal proof or the reason for an individual student prediction."
    )


class DecisionPathStep(BaseModel):
    step_index: int = Field(ge=1)
    node_id: int = Field(ge=0)
    depth: int = Field(ge=0)
    feature_key: str
    skill_code: str
    skill_name: str
    student_value: float
    imputed: bool = False
    operator: Literal["<=", ">"]
    threshold: float
    branch_taken: Literal["left", "right"]
    node_samples: int = Field(ge=1)
    rule_summary: str


class LeafExplanation(BaseModel):
    leaf_node_id: int = Field(ge=0)
    leaf_depth: int = Field(ge=0)
    leaf_sample_count: int = Field(ge=1)
    leaf_weighted_samples: float = Field(ge=0.0)
    predicted_career_code: str
    class_probabilities: Dict[str, float] = Field(default_factory=dict)
    class_sample_weights: Dict[str, float] = Field(default_factory=dict)
    summary: str


class ShapFeatureContribution(BaseModel):
    feature_key: str
    skill_code: str
    skill_name: str
    student_value: float
    shap_value: float
    direction: Literal["positive", "negative", "neutral"]
    magnitude: float = Field(ge=0.0)


class ShapExplanationPayload(BaseModel):
    status: Literal["COMPUTED", "UNAVAILABLE"]
    explainer_type: Optional[str] = None
    target_class: Optional[str] = None
    base_value: Optional[float] = None
    predicted_probability: Optional[float] = None
    additivity_delta: Optional[float] = None
    additivity_verified: bool = False
    contributions: List[ShapFeatureContribution] = Field(default_factory=list)
    reason: Optional[str] = None
    limitations: List[str] = Field(default_factory=list)


class RankedCareerOutput(BaseModel):
    rank: int = Field(ge=1)
    career_code: str
    probability: float = Field(ge=0.0, le=1.0)
    probability_percentage: float = Field(ge=0.0, le=100.0)


class ExplainRequest(BaseModel):
    features: SkillFeatureVector
    feature_schema_version: str = Field(default="v1.0.0", min_length=1)
    correlation_id: Optional[str] = Field(default=None, max_length=128)
    allow_imputation: bool = Field(
        default=False,
        description="Defaults to False: prediction & explanation require evidence across all 6 approved skills.",
    )
    include_shap: bool = Field(
        default=True,
        description="Attempt TreeExplainer SHAP contribution calculation when compatible; falls back cleanly if unavailable.",
    )

    @field_validator("feature_schema_version")
    @classmethod
    def check_schema_version(cls, v: str) -> str:
        if v.strip() != "v1.0.0":
            raise ValueError(f"Unsupported feature_schema_version '{v}'. Expected 'v1.0.0'.")
        return v.strip()


class ExplainResponse(BaseModel):
    status: Literal["EXPLANATION_OK", "MODEL_NOT_READY", "INSUFFICIENT_SKILL_EVIDENCE"]
    prediction_id: Optional[str] = None
    explanation_timestamp: str
    correlation_id: Optional[str] = None
    model_version: Optional[str] = None
    model_type: Optional[str] = None
    feature_schema_version: str = "v1.0.0"
    prediction_readiness: str
    predicted_career_code: Optional[str] = None
    model_output_scores: Dict[str, float] = Field(default_factory=dict)
    ranked_predictions: List[RankedCareerOutput] = Field(default_factory=list)
    feature_vector_used: Dict[str, Optional[float]] = Field(default_factory=dict)
    explanation_method: str = "decision_tree_path_and_global_importance"
    global_feature_importance: List[GlobalFeatureImportanceItem] = Field(default_factory=list)
    decision_path: List[DecisionPathStep] = Field(default_factory=list)
    leaf_explanation: Optional[LeafExplanation] = None
    shap_explanation: Optional[ShapExplanationPayload] = None
    imputation_applied: bool = False
    missing_evidence_warnings: List[str] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)
    message: str
    disclaimer: str = (
        "Decision Tree predictions and explanations describe patterns learned from authorized training data "
        "for educational guidance and do NOT guarantee employability, job placement, or hiring outcomes."
    )


class AdminModelExplainabilityResponse(BaseModel):
    model_version: str
    model_type: str
    readiness_status: str
    is_active: bool
    is_synthetic_fixture: bool = False
    feature_schema_version: str = "v1.0.0"
    dataset_identifier: str
    dataset_version: str
    trained_at: str
    target_career_labels: List[str] = Field(default_factory=list)
    tree_depth: int
    tree_leaf_count: int
    tree_node_count: int
    importance_method: str = "scikit_learn_gini_importance"
    global_feature_importance: List[GlobalFeatureImportanceItem] = Field(default_factory=list)
    shap_available: bool
    shap_explainer_type: Optional[str] = None
    shap_status_reason: str
    limitations: List[str] = Field(default_factory=list)
    disclaimer: str = (
        "Global importance and tree structure reflect how this Decision Tree version partitioned its training set "
        "and should be interpreted alongside out-of-sample evaluation metrics and dataset provenance."
    )
