from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple
import pandas as pd

from app.config import (
    APPROVED_FEATURE_COLUMNS,
    DEFAULT_CAREER_LABELS,
    get_settings,
)
from app.schemas.training import DatasetProvenance, ValidationCheckSummary
from app.services.data_preparation import load_raw_dataframe, prepare_dataset_dataframe


def validate_training_dataset(
    provenance: DatasetProvenance,
    records: Optional[List[Dict[str, Any]]] = None,
    dataset_path: Optional[str] = None,
    allowed_career_codes: Optional[List[str]] = None,
    min_total_samples: Optional[int] = None,
    min_samples_per_class: Optional[int] = None,
) -> Tuple[ValidationCheckSummary, pd.DataFrame]:
    """
    Validates provenance, schema, sensitive-attribute absence, score bounds [0..100],
    target label validity, duplicates, group leakage risk, and class counts.
    Never invents records when data is missing or insufficient.
    """
    settings = get_settings()
    req_total = min_total_samples if min_total_samples is not None else settings.min_total_samples
    req_per_class = (
        min_samples_per_class
        if min_samples_per_class is not None
        else settings.min_samples_per_class
    )
    allowed_labels = set(allowed_career_codes or DEFAULT_CAREER_LABELS)

    warnings: List[str] = []
    errors: List[str] = []
    requirements_needed: List[str] = []

    if provenance.is_occupational_proxy:
        warnings.append(
            "Dataset is flagged as occupational skill proxy data rather than longitudinal student placement outcomes; document this limitation in evaluation reports."
        )

    if provenance.source_type == "synthetic_test_fixture":
        warnings.append(
            "Dataset is an explicitly labeled synthetic test fixture. Suitable ONLY for automated pipeline unit tests — never promote to an active student-facing model."
        )

    try:
        raw_df = load_raw_dataframe(records=records, dataset_path=dataset_path)
    except (FileNotFoundError, ValueError) as exc:
        errors.append(str(exc))
        return (
            ValidationCheckSummary(
                status="INSUFFICIENT_TRAINING_DATA",
                dataset_identifier=provenance.dataset_identifier,
                dataset_version=provenance.dataset_version,
                source_type=provenance.source_type,
                total_records=0,
                valid_records=0,
                excluded_records=0,
                duplicate_records=0,
                missing_values_by_feature={c: 0 for c in APPROVED_FEATURE_COLUMNS},
                class_distribution={},
                distinct_classes=0,
                has_student_groups=False,
                warnings=warnings,
                errors=errors,
                requirements_needed=[
                    f"Provide at least {req_total} labeled records across >= {settings.min_distinct_classes} approved career profiles ({sorted(allowed_labels)}).",
                    "Each record must include the 6 approved skill proficiency features on a 0-100 scale plus documented source & license.",
                ],
            ),
            pd.DataFrame(),
        )

    total_records = int(len(raw_df))
    if total_records == 0:
        errors.append("No training records supplied (0 rows found).")
        return (
            ValidationCheckSummary(
                status="INSUFFICIENT_TRAINING_DATA",
                dataset_identifier=provenance.dataset_identifier,
                dataset_version=provenance.dataset_version,
                source_type=provenance.source_type,
                total_records=0,
                valid_records=0,
                excluded_records=0,
                duplicate_records=0,
                missing_values_by_feature={c: 0 for c in APPROVED_FEATURE_COLUMNS},
                class_distribution={},
                distinct_classes=0,
                has_student_groups=False,
                warnings=warnings,
                errors=errors,
                requirements_needed=[
                    f"Supply at least {req_total} genuine labeled records (>= {req_per_class} per career class).",
                ],
            ),
            pd.DataFrame(),
        )

    clean_df, prep_meta = prepare_dataset_dataframe(raw_df, provenance)

    if prep_meta["sensitive_columns_detected"]:
        errors.append(
            f"Sensitive personal attributes detected and prohibited as model features: {', '.join(prep_meta['sensitive_columns_detected'])}."
        )

    if prep_meta["missing_columns"]:
        errors.append(
            f"Missing required columns: {', '.join(prep_meta['missing_columns'])}. Expected 6 approved skill features + career_label."
        )

    if prep_meta["invalid_score_rows"]:
        errors.extend(prep_meta["invalid_score_rows"])

    if prep_meta.get("unmapped_label_rows", 0) > 0:
        warnings.append(
            f"Excluded {prep_meta['unmapped_label_rows']} record(s) with missing target career labels."
        )

    duplicate_count = int(prep_meta.get("duplicate_count", 0))
    if duplicate_count > 0:
        warnings.append(
            f"Removed {duplicate_count} duplicate record(s) to prevent train/test leakage and inflated metrics."
        )

    if errors:
        return (
            ValidationCheckSummary(
                status="VALIDATION_FAILED",
                dataset_identifier=provenance.dataset_identifier,
                dataset_version=provenance.dataset_version,
                source_type=provenance.source_type,
                total_records=total_records,
                valid_records=0,
                excluded_records=total_records,
                duplicate_records=duplicate_count,
                missing_values_by_feature={c: 0 for c in APPROVED_FEATURE_COLUMNS},
                class_distribution={},
                distinct_classes=0,
                has_student_groups=False,
                warnings=warnings,
                errors=errors,
                requirements_needed=[
                    "Resolve schema, score bounds [0..100], or prohibited sensitive column violations before training.",
                ],
            ),
            clean_df,
        )

    # Check unsupported career categories
    observed_labels = set(clean_df["career_label"].dropna().unique().tolist())
    unsupported = sorted(observed_labels - allowed_labels)
    if unsupported:
        errors.append(
            f"Unsupported career category label(s): {', '.join(unsupported)}. Allowed career_code targets: {', '.join(sorted(allowed_labels))}."
        )

    missing_by_feature = {
        col: int(clean_df[col].isna().sum()) for col in APPROVED_FEATURE_COLUMNS
    }
    total_missing_cells = sum(missing_by_feature.values())
    if total_missing_cells > 0:
        warnings.append(
            f"Preserved {total_missing_cells} missing skill cell(s) across valid records; median imputation will be fitted strictly on the training split."
        )

    class_counts_series = clean_df["career_label"].value_counts()
    class_distribution = {str(k): int(v) for k, v in class_counts_series.items()}
    valid_records = int(len(clean_df))
    distinct_classes = len(class_distribution)

    # Leakage check via optional student_ref groups
    has_student_groups = (
        "student_ref" in clean_df.columns
        and clean_df["student_ref"].notna().sum() >= 2
        and clean_df["student_ref"].dropna().nunique() >= settings.min_distinct_classes
    )
    if "student_ref" in clean_df.columns and clean_df["student_ref"].notna().any():
        repeated_students = int(clean_df["student_ref"].dropna().duplicated().sum())
        if repeated_students > 0:
            warnings.append(
                f"Detected {repeated_students} additional record(s) sharing a student_ref identifier; GroupShuffleSplit will isolate students across train and test sets."
            )

    if errors:
        return (
            ValidationCheckSummary(
                status="VALIDATION_FAILED",
                dataset_identifier=provenance.dataset_identifier,
                dataset_version=provenance.dataset_version,
                source_type=provenance.source_type,
                total_records=total_records,
                valid_records=valid_records,
                excluded_records=max(0, total_records - valid_records),
                duplicate_records=duplicate_count,
                missing_values_by_feature=missing_by_feature,
                class_distribution=class_distribution,
                distinct_classes=distinct_classes,
                has_student_groups=has_student_groups,
                warnings=warnings,
                errors=errors,
                requirements_needed=["Fix unsupported career labels or map them to existing career_profiles.career_code values."],
            ),
            clean_df,
        )

    # Sufficiency checks
    insufficient_reasons: List[str] = []
    if distinct_classes < settings.min_distinct_classes:
        insufficient_reasons.append(
            f"Found {distinct_classes} distinct career class(es); minimum {settings.min_distinct_classes} required for supervised classification."
        )
    if valid_records < req_total:
        insufficient_reasons.append(
            f"Found {valid_records} valid unique records; minimum {req_total} required for reliable evaluation."
        )
    small_classes = [
        f"{lbl} ({cnt} < {req_per_class})"
        for lbl, cnt in class_distribution.items()
        if cnt < req_per_class
    ]
    if small_classes:
        insufficient_reasons.append(
            f"Classes below minimum {req_per_class} samples: {', '.join(small_classes)}."
        )

    if insufficient_reasons:
        return (
            ValidationCheckSummary(
                status="INSUFFICIENT_TRAINING_DATA",
                dataset_identifier=provenance.dataset_identifier,
                dataset_version=provenance.dataset_version,
                source_type=provenance.source_type,
                total_records=total_records,
                valid_records=valid_records,
                excluded_records=max(0, total_records - valid_records),
                duplicate_records=duplicate_count,
                missing_values_by_feature=missing_by_feature,
                class_distribution=class_distribution,
                distinct_classes=distinct_classes,
                has_student_groups=has_student_groups,
                warnings=warnings,
                errors=insufficient_reasons,
                requirements_needed=[
                    f"Collect >= {req_total} unique labeled records with >= {req_per_class} records per career category.",
                ],
            ),
            clean_df,
        )

    return (
        ValidationCheckSummary(
            status="READY",
            dataset_identifier=provenance.dataset_identifier,
            dataset_version=provenance.dataset_version,
            source_type=provenance.source_type,
            total_records=total_records,
            valid_records=valid_records,
            excluded_records=max(0, total_records - valid_records),
            duplicate_records=duplicate_count,
            missing_values_by_feature=missing_by_feature,
            class_distribution=class_distribution,
            distinct_classes=distinct_classes,
            has_student_groups=has_student_groups,
            warnings=warnings,
            errors=[],
            requirements_needed=[],
        ),
        clean_df,
    )
