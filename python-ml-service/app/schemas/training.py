from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class DatasetProvenance(BaseModel):
    dataset_identifier: str = Field(min_length=2, max_length=120)
    dataset_version: str = Field(min_length=1, max_length=64)
    source_name: str = Field(min_length=3, max_length=255)
    source_type: Literal[
        "institutional_outcomes",
        "licensed_public_dataset",
        "curated_authorized_dataset",
        "synthetic_test_fixture",
    ]
    license_or_permission: str = Field(min_length=3, max_length=255)
    provenance_notes: Optional[str] = None
    is_occupational_proxy: bool = Field(
        default=False,
        description="Must be true when data describes occupational skill benchmarks rather than actual student career outcomes.",
    )
    label_mapping: Dict[str, str] = Field(
        default_factory=dict,
        description="Maps raw source career labels to approved CareerPath AI career_code values.",
    )


class DatasetRecordInput(BaseModel):
    student_ref: Optional[str] = Field(
        default=None,
        description="Optional anonymized group identifier to enforce group-aware train/test split and prevent leakage.",
    )
    python_score: Optional[float] = None
    oops_score: Optional[float] = None
    data_structures_score: Optional[float] = None
    algorithms_score: Optional[float] = None
    sql_score: Optional[float] = None
    web_development_score: Optional[float] = None
    career_label: Optional[str] = None
    extra_attributes: Dict[str, Any] = Field(default_factory=dict)


class ValidateDatasetRequest(BaseModel):
    provenance: DatasetProvenance
    records: Optional[List[Dict[str, Any]]] = None
    dataset_path: Optional[str] = None
    allowed_career_codes: Optional[List[str]] = None
    min_total_samples: Optional[int] = Field(default=None, ge=1)
    min_samples_per_class: Optional[int] = Field(default=None, ge=1)


class ValidationCheckSummary(BaseModel):
    status: Literal["READY", "INSUFFICIENT_TRAINING_DATA", "VALIDATION_FAILED"]
    dataset_identifier: str
    dataset_version: str
    source_type: str
    total_records: int
    valid_records: int
    excluded_records: int
    duplicate_records: int
    missing_values_by_feature: Dict[str, int]
    class_distribution: Dict[str, int]
    distinct_classes: int
    has_student_groups: bool
    warnings: List[str] = Field(default_factory=list)
    errors: List[str] = Field(default_factory=list)
    requirements_needed: List[str] = Field(default_factory=list)


class DecisionTreeConfig(BaseModel):
    random_state: int = Field(default=42)
    max_depth: Optional[int] = Field(default=5, ge=1, le=30)
    min_samples_split: int = Field(default=4, ge=2, le=100)
    min_samples_leaf: int = Field(default=2, ge=1, le=100)
    class_weight: Optional[Literal["balanced"]] = Field(default="balanced")
    test_size: float = Field(default=0.2, gt=0.05, lt=0.5)
    cv_folds: int = Field(default=5, ge=2, le=10)
    imputation_strategy: Literal["median"] = Field(default="median")
    tune_hyperparameters: bool = Field(
        default=False,
        description="Performs GridSearchCV on training split only when sample size supports CV.",
    )


class TrainModelRequest(BaseModel):
    provenance: DatasetProvenance
    records: Optional[List[Dict[str, Any]]] = None
    dataset_path: Optional[str] = None
    allowed_career_codes: Optional[List[str]] = None
    config: DecisionTreeConfig = Field(default_factory=DecisionTreeConfig)
    allow_synthetic_test_fixture: bool = Field(
        default=False,
        description="Must remain False in production; synthetic fixtures cannot be marked active.",
    )


class TrainingRunResponse(BaseModel):
    run_id: str
    status: Literal[
        "completed",
        "failed",
        "rejected_insufficient_data",
        "validation_failed",
    ]
    model_version: Optional[str] = None
    readiness_status: Optional[Literal["candidate", "validated", "rejected"]] = None
    is_active: bool = False
    error_code: Optional[str] = None
    message: str
    validation: ValidationCheckSummary
    evaluation: Optional[Dict[str, Any]] = None
    started_at: str
    completed_at: str
