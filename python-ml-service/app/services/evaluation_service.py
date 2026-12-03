from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List
import numpy as np
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)

from app.schemas.evaluation import EvaluationReport


def evaluate_classifier(
    *,
    model_version: str,
    dataset_identifier: str,
    dataset_version: str,
    feature_schema_version: str,
    labels: List[str],
    y_test: Any,
    y_pred: Any,
    y_baseline_pred: Any,
    sample_count_total: int,
    sample_count_train: int,
    sample_count_test: int,
    split_strategy: str,
    cv_summary: Dict[str, Any],
    is_synthetic_fixture: bool = False,
) -> EvaluationReport:
    acc = float(accuracy_score(y_test, y_pred))
    macro_prec = float(precision_score(y_test, y_pred, average="macro", zero_division=0))
    macro_rec = float(recall_score(y_test, y_pred, average="macro", zero_division=0))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro", zero_division=0))
    weighted_f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    bal_acc = float(balanced_accuracy_score(y_test, y_pred))

    base_acc = float(accuracy_score(y_test, y_baseline_pred))
    base_macro_f1 = float(f1_score(y_test, y_baseline_pred, average="macro", zero_division=0))

    raw_report = classification_report(
        y_test, y_pred, labels=labels, output_dict=True, zero_division=0
    )
    per_career: Dict[str, Dict[str, Any]] = {}
    for lbl in labels:
        entry = raw_report.get(lbl, {})
        per_career[lbl] = {
            "precision": round(float(entry.get("precision", 0.0)), 4),
            "recall": round(float(entry.get("recall", 0.0)), 4),
            "f1_score": round(float(entry.get("f1-score", 0.0)), 4),
            "support": int(entry.get("support", 0)),
        }

    cm = confusion_matrix(y_test, y_pred, labels=labels).tolist()

    limitations: List[str] = []
    if sample_count_total < 100:
        limitations.append(
            f"Small dataset ({sample_count_total} samples): evaluation metrics may exhibit high variance and should not be claimed as production-grade accuracy."
        )
    if is_synthetic_fixture:
        limitations.append(
            "Trained on synthetic test fixture data for unit-testing pipeline verification only; metrics do not represent real student career outcomes."
        )
    if not cv_summary.get("performed", False):
        limitations.append(
            "Cross-validation skipped or limited due to insufficient class sample count in training split."
        )

    readiness_reasons: List[str] = []
    readiness_passed = True

    if is_synthetic_fixture:
        readiness_passed = False
        readiness_reasons.append("Synthetic test fixtures cannot pass production readiness checks.")
    if sample_count_test < 4:
        readiness_passed = False
        readiness_reasons.append("Test split has fewer than 4 samples; evaluation unreliable.")
    if acc <= base_acc and macro_f1 <= base_macro_f1:
        readiness_passed = False
        readiness_reasons.append(
            "Decision Tree did not outperform DummyClassifier(most_frequent) baseline on held-out test set."
        )
    if not np.isfinite(acc) or not np.isfinite(macro_f1):
        readiness_passed = False
        readiness_reasons.append("Non-finite evaluation metrics encountered.")

    if readiness_passed:
        readiness_reasons.append(
            f"Decision Tree outperformed DummyClassifier baseline (accuracy {acc:.4f} vs {base_acc:.4f}, macro_f1 {macro_f1:.4f} vs {base_macro_f1:.4f})."
        )

    return EvaluationReport(
        model_version=model_version,
        model_type="decision_tree_classifier",
        dataset_identifier=dataset_identifier,
        dataset_version=dataset_version,
        feature_schema_version=feature_schema_version,
        target_career_labels=labels,
        sample_count_total=sample_count_total,
        sample_count_train=sample_count_train,
        sample_count_test=sample_count_test,
        split_strategy=split_strategy,
        accuracy=round(acc, 4),
        macro_precision=round(macro_prec, 4),
        macro_recall=round(macro_rec, 4),
        macro_f1=round(macro_f1, 4),
        weighted_f1=round(weighted_f1, 4),
        balanced_accuracy=round(bal_acc, 4),
        baseline_accuracy=round(base_acc, 4),
        baseline_macro_f1=round(base_macro_f1, 4),
        per_career_metrics=per_career,
        confusion_matrix={
            "labels": labels,
            "matrix": cm,
        },
        cross_validation_summary=cv_summary,
        evaluation_limitations=limitations,
        readiness_passed=readiness_passed,
        readiness_reasons=readiness_reasons,
        evaluated_at=datetime.now(timezone.utc).isoformat(),
    )
