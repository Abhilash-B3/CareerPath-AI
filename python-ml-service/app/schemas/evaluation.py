from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class EvaluationReport(BaseModel):
    model_version: str
    model_type: str = "decision_tree_classifier"
    dataset_identifier: str
    dataset_version: str
    feature_schema_version: str = "v1.0.0"
    target_career_labels: List[str]
    sample_count_total: int
    sample_count_train: int
    sample_count_test: int
    split_strategy: str
    accuracy: float
    macro_precision: float
    macro_recall: float
    macro_f1: float
    weighted_f1: float
    balanced_accuracy: float
    baseline_model_type: str = "DummyClassifier(strategy='most_frequent')"
    baseline_accuracy: float
    baseline_macro_f1: float
    per_career_metrics: Dict[str, Dict[str, Any]]
    confusion_matrix: Dict[str, Any]
    cross_validation_summary: Dict[str, Any]
    evaluation_limitations: List[str] = Field(default_factory=list)
    readiness_passed: bool
    readiness_reasons: List[str] = Field(default_factory=list)
    evaluated_at: str


class ModelRegistryEntry(BaseModel):
    model_version: str
    model_type: str
    training_run_id: str
    dataset_identifier: str
    dataset_version: str
    source_type: str
    is_synthetic_fixture: bool = False
    feature_schema_version: str
    target_career_labels: List[str]
    training_config: Dict[str, Any]
    artifact_location: str
    readiness_status: Literal["candidate", "validated", "rejected", "retired"]
    is_active: bool
    trained_at: str
    activated_at: Optional[str] = None
    activated_by: Optional[str] = None
    evaluation: EvaluationReport


class ActivateModelRequest(BaseModel):
    activated_by: str = Field(min_length=1)
    notes: Optional[str] = None


class MlStatusResponse(BaseModel):
    service: str = "careerpath-python-ml-service"
    service_status: Literal["operational"]
    model_readiness: Literal["MODEL_READY", "MODEL_NOT_READY"]
    training_data_status: Literal[
        "READY", "INSUFFICIENT_TRAINING_DATA", "NOT_CONFIGURED"
    ]
    active_model_version: Optional[str] = None
    active_model_type: Optional[str] = None
    feature_schema_version: str
    approved_features: List[str]
    total_registered_models: int
    total_training_runs: int
    message: str
    required_for_training: List[str]
