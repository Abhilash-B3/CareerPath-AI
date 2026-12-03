from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from app.config import APPROVED_FEATURE_COLUMNS, DISALLOWED_SENSITIVE_COLUMNS
from app.schemas.training import DatasetProvenance


def load_raw_dataframe(
    records: Optional[List[Dict[str, Any]]] = None,
    dataset_path: Optional[str] = None,
) -> pd.DataFrame:
    """Loads raw dataset rows from JSON records or CSV/JSON file without fabricating rows."""
    if records is not None:
        return pd.DataFrame(records)

    if dataset_path:
        path = Path(dataset_path)
        if not path.exists() or not path.is_file():
            raise FileNotFoundError(f"Dataset file not found at '{dataset_path}'.")
        if path.suffix.lower() == ".csv":
            return pd.read_csv(path)
        if path.suffix.lower() == ".json":
            raw = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(raw, list):
                return pd.DataFrame(raw)
            if isinstance(raw, dict) and isinstance(raw.get("records"), list):
                return pd.DataFrame(raw["records"])
            raise ValueError("JSON dataset file must contain a list of objects or {'records': [...]}.")
        raise ValueError(f"Unsupported dataset file format '{path.suffix}'. Use CSV or JSON.")

    return pd.DataFrame()


def detect_sensitive_columns(df: pd.DataFrame) -> List[str]:
    lower_cols = {str(col).strip().lower(): str(col) for col in df.columns}
    found: List[str] = []
    for col_lower, orig_col in lower_cols.items():
        if col_lower in DISALLOWED_SENSITIVE_COLUMNS:
            found.append(orig_col)
    return found


def prepare_dataset_dataframe(
    raw_df: pd.DataFrame,
    provenance: DatasetProvenance,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Normalizes feature columns, applies documented career label mapping,
    preserves missing skill values as NaN (NEVER converting missing evidence to 0),
    and returns cleaned DataFrame plus preparation exclusions metadata.
    """
    if raw_df.empty:
        return pd.DataFrame(columns=APPROVED_FEATURE_COLUMNS + ["career_label", "student_ref"]), {
            "missing_columns": APPROVED_FEATURE_COLUMNS + ["career_label"],
            "sensitive_columns_detected": [],
            "invalid_score_rows": [],
            "unmapped_label_rows": 0,
            "duplicate_count": 0,
        }

    df = raw_df.copy()
    df.columns = [str(c).strip() for c in df.columns]

    sensitive_cols = detect_sensitive_columns(df)

    # Identify label column (support 'career_label' or 'career_code')
    if "career_label" not in df.columns and "career_code" in df.columns:
        df["career_label"] = df["career_code"]

    missing_columns = [
        col for col in APPROVED_FEATURE_COLUMNS + ["career_label"] if col not in df.columns
    ]

    if missing_columns:
        return df, {
            "missing_columns": missing_columns,
            "sensitive_columns_detected": sensitive_cols,
            "invalid_score_rows": [],
            "unmapped_label_rows": 0,
            "duplicate_count": 0,
        }

    # Ensure optional student_ref column for group-aware splitting
    if "student_ref" not in df.columns:
        df["student_ref"] = None

    # Parse numeric feature scores strictly preserving NaN for missingness
    invalid_score_rows: List[str] = []
    for col in APPROVED_FEATURE_COLUMNS:
        numeric_series = pd.to_numeric(df[col], errors="coerce")
        non_null_raw = df[col].notna()
        failed_parse = non_null_raw & numeric_series.isna()
        if failed_parse.any():
            invalid_score_rows.append(f"Column '{col}' contains non-numeric values.")
        out_of_range = numeric_series.notna() & ((numeric_series < 0.0) | (numeric_series > 100.0))
        if out_of_range.any():
            invalid_score_rows.append(f"Column '{col}' contains scores outside [0, 100].")
        df[col] = numeric_series.astype(float)

    # Normalize & map target labels
    df["career_label"] = df["career_label"].where(df["career_label"].notna(), None)
    unmapped_label_rows = 0

    def map_label(val: Any) -> Optional[str]:
        nonlocal unmapped_label_rows
        if val is None or (isinstance(val, float) and np.isnan(val)):
            unmapped_label_rows += 1
            return None
        s = str(val).strip()
        if not s:
            unmapped_label_rows += 1
            return None
        if provenance.label_mapping:
            if s in provenance.label_mapping:
                return provenance.label_mapping[s]
            return s
        return s

    df["career_label"] = df["career_label"].apply(map_label)

    # Detect exact duplicate feature+label(+student_ref) records
    dedup_subset = APPROVED_FEATURE_COLUMNS + ["career_label"]
    duplicate_mask = df.duplicated(subset=dedup_subset, keep="first")
    duplicate_count = int(duplicate_mask.sum())

    # Drop invalid/missing target rows from valid training pool, drop exact duplicates cleanly
    valid_df = df[df["career_label"].notna()].copy()
    if duplicate_count > 0:
        valid_df = valid_df.drop_duplicates(subset=dedup_subset, keep="first").copy()

    # Drop any row where ALL 6 features are missing
    all_missing_mask = valid_df[APPROVED_FEATURE_COLUMNS].isna().all(axis=1)
    all_missing_count = int(all_missing_mask.sum())
    if all_missing_count > 0:
        valid_df = valid_df[~all_missing_mask].copy()

    return valid_df, {
        "missing_columns": [],
        "sensitive_columns_detected": sensitive_cols,
        "invalid_score_rows": invalid_score_rows,
        "unmapped_label_rows": unmapped_label_rows,
        "duplicate_count": duplicate_count,
        "all_missing_excluded": all_missing_count,
    }
