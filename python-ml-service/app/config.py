from __future__ import annotations

import logging
import os
from functools import lru_cache
from pathlib import Path
from typing import Dict, List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


APPROVED_FEATURE_COLUMNS: List[str] = [
    "python_score",
    "oops_score",
    "data_structures_score",
    "algorithms_score",
    "sql_score",
    "web_development_score",
]

APPROVED_SKILL_CODES: Dict[str, str] = {
    "SKILL_01": "python_score",
    "SKILL_02": "oops_score",
    "SKILL_03": "data_structures_score",
    "SKILL_04": "algorithms_score",
    "SKILL_05": "sql_score",
    "SKILL_06": "web_development_score",
}

FEATURE_TO_SKILL_CODE: Dict[str, str] = {v: k for k, v in APPROVED_SKILL_CODES.items()}

FEATURE_DISPLAY_NAMES: Dict[str, str] = {
    "python_score": "Python",
    "oops_score": "OOPs",
    "data_structures_score": "Data Structures",
    "algorithms_score": "Algorithms",
    "sql_score": "SQL",
    "web_development_score": "Web Development",
}

DEFAULT_CAREER_LABELS: List[str] = [
    "CAREER_BACKEND",
    "CAREER_FULLSTACK",
    "CAREER_DATA_ENG",
    "CAREER_CORE_SWE",
]

DISALLOWED_SENSITIVE_COLUMNS = {
    "religion",
    "caste",
    "ethnicity",
    "race",
    "sex",
    "gender",
    "health",
    "medical_status",
    "disability",
    "political_belief",
    "political_affiliation",
    "marital_status",
    "sexual_orientation",
    "nationality",
    "date_of_birth",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ml_service_host: str = Field(default="0.0.0.0", alias="ML_SERVICE_HOST")
    ml_service_port: int = Field(default=8001, alias="ML_SERVICE_PORT")
    ml_service_log_level: str = Field(default="INFO", alias="ML_SERVICE_LOG_LEVEL")
    ml_service_api_token: str = Field(default="", alias="ML_SERVICE_API_TOKEN")

    ml_artifact_dir: str = Field(
        default=str(Path(__file__).resolve().parent / "models" / "registry"),
        alias="ML_ARTIFACT_DIR",
    )
    ml_dataset_path: str = Field(default="", alias="ML_DATASET_PATH")

    feature_schema_version: str = Field(default="v1.0.0", alias="FEATURE_SCHEMA_VERSION")
    min_total_samples: int = Field(default=40, alias="MIN_TOTAL_SAMPLES")
    min_samples_per_class: int = Field(default=10, alias="MIN_SAMPLES_PER_CLASS")
    min_distinct_classes: int = Field(default=2, alias="MIN_DISTINCT_CLASSES")


@lru_cache()
def get_settings() -> Settings:
    return Settings()


def configure_logging(level: str = "INFO") -> logging.Logger:
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    return logging.getLogger("careerpath.ml")
