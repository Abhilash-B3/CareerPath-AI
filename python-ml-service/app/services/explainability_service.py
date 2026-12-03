from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier

from app.config import (
    APPROVED_FEATURE_COLUMNS,
    FEATURE_DISPLAY_NAMES,
    FEATURE_TO_SKILL_CODE,
    get_settings,
)
from app.schemas.explainability import (
    AdminModelExplainabilityResponse,
    DecisionPathStep,
    ExplainRequest,
    ExplainResponse,
    GlobalFeatureImportanceItem,
    GlobalFeatureImportanceResponse,
    LeafExplanation,
    RankedCareerOutput,
    ShapExplanationPayload,
    ShapFeatureContribution,
)
from app.schemas.prediction import SkillFeatureVector
from app.services.model_registry import ModelRegistryService

logger = logging.getLogger("careerpath.ml.xai")


def _extract_pipeline_parts(pipeline: Any) -> Tuple[Any, DecisionTreeClassifier]:
    if isinstance(pipeline, Pipeline):
        imputer = pipeline.named_steps.get("imputer")
        classifier = pipeline.named_steps.get("classifier")
        if isinstance(classifier, DecisionTreeClassifier):
            return imputer, classifier
    if isinstance(pipeline, DecisionTreeClassifier):
        return None, pipeline
    raise TypeError("Loaded model artifact does not contain a fitted DecisionTreeClassifier.")


def compute_global_feature_importance(classifier: DecisionTreeClassifier) -> List[GlobalFeatureImportanceItem]:
    raw_importances = np.asarray(classifier.feature_importances_, dtype=float)
    if len(raw_importances) != len(APPROVED_FEATURE_COLUMNS):
        raise ValueError(
            f"Model feature count mismatch: expected {len(APPROVED_FEATURE_COLUMNS)}, found {len(raw_importances)}."
        )

    total = float(np.sum(raw_importances))
    items: List[Dict[str, Any]] = []
    for idx, feat_key in enumerate(APPROVED_FEATURE_COLUMNS):
        score = float(raw_importances[idx])
        if total > 0:
            score = score / total
        else:
            score = 0.0
        items.append(
            {
                "feature_key": feat_key,
                "skill_code": FEATURE_TO_SKILL_CODE[feat_key],
                "skill_name": FEATURE_DISPLAY_NAMES[feat_key],
                "importance_score": round(score, 6),
                "importance_percentage": round(score * 100.0, 2),
                "_order": idx,
            }
        )

    items.sort(key=lambda item: (-item["importance_score"], item["_order"]))
    ranked: List[GlobalFeatureImportanceItem] = []
    for rank_idx, item in enumerate(items, start=1):
        ranked.append(
            GlobalFeatureImportanceItem(
                feature_key=item["feature_key"],
                skill_code=item["skill_code"],
                skill_name=item["skill_name"],
                importance_score=item["importance_score"],
                importance_percentage=item["importance_percentage"],
                rank=rank_idx,
            )
        )
    return ranked


def _build_dataframe_and_transform(
    features: SkillFeatureVector,
    imputer: Any,
) -> Tuple[pd.DataFrame, np.ndarray, Dict[str, Optional[float]], set[str]]:
    feature_vector_used: Dict[str, Optional[float]] = {
        feat: getattr(features, feat) for feat in APPROVED_FEATURE_COLUMNS
    }
    imputed_keys = {k for k, v in feature_vector_used.items() if v is None}

    row_dict = {
        feat: float(val) if val is not None else np.nan
        for feat, val in feature_vector_used.items()
    }
    X_df = pd.DataFrame([row_dict], columns=APPROVED_FEATURE_COLUMNS)
    X_trans = imputer.transform(X_df) if imputer is not None else X_df.to_numpy(dtype=float)
    return X_df, np.asarray(X_trans, dtype=float), feature_vector_used, imputed_keys


def compute_decision_path_and_leaf(
    classifier: DecisionTreeClassifier,
    X_trans: np.ndarray,
    imputed_keys: Optional[set[str]] = None,
) -> Tuple[List[DecisionPathStep], LeafExplanation, str, Dict[str, float]]:
    imputed_set = imputed_keys or set()
    tree = classifier.tree_
    node_indicator = classifier.decision_path(X_trans)
    leaf_id = int(classifier.apply(X_trans)[0])
    node_indices = node_indicator.indices[node_indicator.indptr[0] : node_indicator.indptr[1]]

    classes = [str(c) for c in classifier.classes_]
    probs = classifier.predict_proba(X_trans)[0]
    predicted_idx = int(np.argmax(probs))
    predicted_label = classes[predicted_idx]

    score_map: Dict[str, float] = {
        cls: round(float(prob), 4)
        for cls, prob in sorted(zip(classes, probs), key=lambda p: (-p[1], p[0]))
    }

    steps: List[DecisionPathStep] = []
    step_num = 1
    for depth_idx, nid_raw in enumerate(node_indices):
        nid = int(nid_raw)
        if nid == leaf_id:
            continue
        left_child = int(tree.children_left[nid])
        right_child = int(tree.children_right[nid])
        if left_child == right_child:
            continue

        feature_idx = int(tree.feature[nid])
        feat_key = APPROVED_FEATURE_COLUMNS[feature_idx]
        skill_name = FEATURE_DISPLAY_NAMES[feat_key]
        skill_code = FEATURE_TO_SKILL_CODE[feat_key]
        raw_threshold = float(tree.threshold[nid])
        threshold_val = round(raw_threshold, 4)
        student_val = round(float(X_trans[0, feature_idx]), 4)

        goes_left = float(X_trans[0, feature_idx]) <= raw_threshold
        operator = "<=" if goes_left else ">"
        branch_taken = "left" if goes_left else "right"
        node_samples = int(tree.n_node_samples[nid])

        rule_summary = (
            f"{skill_name} ({student_val:.2f}) {operator} {threshold_val:.2f} -> took {branch_taken} branch"
        )
        steps.append(
            DecisionPathStep(
                step_index=step_num,
                node_id=nid,
                depth=depth_idx,
                feature_key=feat_key,
                skill_code=skill_code,
                skill_name=skill_name,
                student_value=student_val,
                imputed=(feat_key in imputed_set),
                operator=operator,
                threshold=threshold_val,
                branch_taken=branch_taken,
                node_samples=node_samples,
                rule_summary=rule_summary,
            )
        )
        step_num += 1

    leaf_sample_count = int(tree.n_node_samples[leaf_id])
    leaf_weighted_samples = round(float(tree.weighted_n_node_samples[leaf_id]), 4)
    raw_leaf_values = np.asarray(tree.value[leaf_id][0], dtype=float)
    # In scikit-learn >= 1.4, tree.value[leaf][0] stores normalized class proportions.
    # Multiplying by weighted_n_node_samples recovers class sample weights consistently.
    class_probabilities = {
        cls: round(float(prob), 4)
        for cls, prob in sorted(zip(classes, probs), key=lambda p: (-p[1], p[0]))
    }
    class_sample_weights = {
        cls: round(float(val) * float(tree.weighted_n_node_samples[leaf_id]), 2)
        for cls, val in zip(classes, raw_leaf_values)
    }

    leaf_depth = max(0, len(node_indices) - 1)
    top_prob = class_probabilities.get(predicted_label, 0.0)
    summary = (
        f"Reached leaf node #{leaf_id} at depth {leaf_depth} covering {leaf_sample_count} training sample(s); "
        f"majority/highest-probability class is {predicted_label} ({top_prob * 100:.1f}%)."
    )

    leaf_explanation = LeafExplanation(
        leaf_node_id=leaf_id,
        leaf_depth=leaf_depth,
        leaf_sample_count=leaf_sample_count,
        leaf_weighted_samples=leaf_weighted_samples,
        predicted_career_code=predicted_label,
        class_probabilities=class_probabilities,
        class_sample_weights=class_sample_weights,
        summary=summary,
    )

    return steps, leaf_explanation, predicted_label, score_map


def check_shap_availability(classifier: DecisionTreeClassifier) -> Tuple[bool, Optional[str], str]:
    try:
        import shap  # type: ignore

        shap.TreeExplainer(classifier)
        return True, "shap.TreeExplainer", f"shap=={getattr(shap, '__version__', 'installed')} verified compatible with DecisionTreeClassifier."
    except Exception as exc:  # noqa: BLE001
        return False, None, f"SHAP TreeExplainer unavailable: {exc}"


def compute_shap_for_sample(
    classifier: DecisionTreeClassifier,
    X_trans: np.ndarray,
    predicted_class: str,
    predicted_probability: float,
) -> ShapExplanationPayload:
    try:
        import shap  # type: ignore
    except Exception as exc:  # noqa: BLE001
        return ShapExplanationPayload(
            status="UNAVAILABLE",
            target_class=predicted_class,
            reason=f"SHAP package not installed or failed to import ({exc}). Decision Tree path remains authoritative.",
            limitations=["Optional SHAP layer unavailable; exact Decision Tree split path is provided instead."],
        )

    try:
        explainer = shap.TreeExplainer(classifier)
        shap_vals = explainer.shap_values(X_trans)
        expected_vals = np.asarray(explainer.expected_value, dtype=float).ravel()
        classes = [str(c) for c in classifier.classes_]
        if predicted_class not in classes:
            raise ValueError(f"Predicted class '{predicted_class}' missing from classifier classes.")
        cls_idx = classes.index(predicted_class)

        if isinstance(shap_vals, list):
            class_shap = np.asarray(shap_vals[cls_idx][0], dtype=float).ravel()
        else:
            arr = np.asarray(shap_vals, dtype=float)
            if arr.ndim == 3:
                # Modern shap (>=0.45): (n_samples, n_features, n_classes)
                class_shap = arr[0, :, cls_idx].ravel()
            elif arr.ndim == 2:
                # Binary fallback if single output
                raw_vec = arr[0, :].ravel()
                class_shap = raw_vec if cls_idx == 1 else -raw_vec
            else:
                raise ValueError(f"Unsupported SHAP output tensor shape: {arr.shape}")

        if len(class_shap) != len(APPROVED_FEATURE_COLUMNS):
            raise ValueError(
                f"SHAP feature vector length mismatch: expected {len(APPROVED_FEATURE_COLUMNS)}, got {len(class_shap)}."
            )

        base_value = float(expected_vals[cls_idx]) if cls_idx < len(expected_vals) else float(expected_vals[0])
        reconstructed = base_value + float(np.sum(class_shap))
        delta = abs(reconstructed - float(predicted_probability))
        verified = delta <= 1e-3

        if not verified:
            return ShapExplanationPayload(
                status="UNAVAILABLE",
                explainer_type="shap.TreeExplainer",
                target_class=predicted_class,
                base_value=round(base_value, 6),
                predicted_probability=round(float(predicted_probability), 6),
                additivity_delta=round(float(delta), 6),
                additivity_verified=False,
                reason=(
                    f"SHAP additivity check failed (delta={delta:.6f} > 0.001). "
                    "Withholding SHAP contributions to guarantee mathematical accuracy; use exact Decision Tree path."
                ),
                limitations=["SHAP outputs did not reconcile cleanly against predict_proba; falling back to exact Decision Tree path."],
            )

        contributions: List[ShapFeatureContribution] = []
        for idx, feat_key in enumerate(APPROVED_FEATURE_COLUMNS):
            val = float(class_shap[idx])
            direction = "positive" if val > 1e-6 else ("negative" if val < -1e-6 else "neutral")
            contributions.append(
                ShapFeatureContribution(
                    feature_key=feat_key,
                    skill_code=FEATURE_TO_SKILL_CODE[feat_key],
                    skill_name=FEATURE_DISPLAY_NAMES[feat_key],
                    student_value=round(float(X_trans[0, idx]), 2),
                    shap_value=round(val, 6),
                    direction=direction,
                    magnitude=round(abs(val), 6),
                )
            )
        contributions.sort(key=lambda c: -c.magnitude)

        return ShapExplanationPayload(
            status="COMPUTED",
            explainer_type=f"shap.TreeExplainer (shap=={getattr(shap, '__version__', 'installed')})",
            target_class=predicted_class,
            base_value=round(base_value, 6),
            predicted_probability=round(float(predicted_probability), 6),
            additivity_delta=round(float(delta), 6),
            additivity_verified=True,
            contributions=contributions,
            limitations=[
                "SHAP attributions explain marginal contribution relative to the training baseline probability for this Decision Tree version only.",
                "If median imputation was applied for any missing skill, attribution reflects the imputed numeric value.",
            ],
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("SHAP TreeExplainer fallback triggered: %s", exc)
        return ShapExplanationPayload(
            status="UNAVAILABLE",
            target_class=predicted_class,
            reason=f"SHAP calculation skipped ({exc}). Exact Decision Tree path remains authoritative.",
            limitations=["Optional SHAP calculation failed; exact Decision Tree path provided instead."],
        )


def get_active_global_feature_importance(
    registry: Optional[ModelRegistryService] = None,
) -> GlobalFeatureImportanceResponse:
    settings = get_settings()
    reg = registry or ModelRegistryService()
    active = reg.get_active_model()
    if active is None:
        return GlobalFeatureImportanceResponse(
            status="MODEL_NOT_READY",
            feature_schema_version=settings.feature_schema_version,
            message="Global feature importance is not available yet because no validated ML model is trained and active.",
        )

    meta, pipeline = active
    _, classifier = _extract_pipeline_parts(pipeline)
    importances = compute_global_feature_importance(classifier)
    tree = classifier.tree_

    return GlobalFeatureImportanceResponse(
        status="OK",
        model_version=meta["model_version"],
        model_type=meta.get("model_type", "decision_tree_classifier"),
        feature_schema_version=meta.get("feature_schema_version", settings.feature_schema_version),
        importances=importances,
        tree_depth=int(tree.max_depth),
        tree_leaf_count=int(classifier.get_n_leaves()),
        tree_node_count=int(tree.node_count),
        target_career_labels=[str(c) for c in classifier.classes_],
        message=f"Extracted Gini feature importances across all 6 approved skills for active model '{meta['model_version']}'.",
    )


def get_versioned_global_feature_importance(
    model_version: str,
    registry: Optional[ModelRegistryService] = None,
) -> Optional[GlobalFeatureImportanceResponse]:
    settings = get_settings()
    reg = registry or ModelRegistryService()
    loaded = reg.get_model_with_pipeline(model_version)
    if loaded is None:
        return None
    meta, pipeline = loaded
    _, classifier = _extract_pipeline_parts(pipeline)
    importances = compute_global_feature_importance(classifier)
    tree = classifier.tree_

    return GlobalFeatureImportanceResponse(
        status="OK",
        model_version=meta["model_version"],
        model_type=meta.get("model_type", "decision_tree_classifier"),
        feature_schema_version=meta.get("feature_schema_version", settings.feature_schema_version),
        importances=importances,
        tree_depth=int(tree.max_depth),
        tree_leaf_count=int(classifier.get_n_leaves()),
        tree_node_count=int(tree.node_count),
        target_career_labels=[str(c) for c in classifier.classes_],
        message=f"Extracted Gini feature importances across all 6 approved skills for model '{meta['model_version']}'.",
    )


def get_versioned_model_explainability(
    model_version: str,
    registry: Optional[ModelRegistryService] = None,
) -> Optional[AdminModelExplainabilityResponse]:
    reg = registry or ModelRegistryService()
    loaded = reg.get_model_with_pipeline(model_version)
    if loaded is None:
        return None
    meta, pipeline = loaded
    _, classifier = _extract_pipeline_parts(pipeline)
    importances = compute_global_feature_importance(classifier)
    tree = classifier.tree_
    shap_ok, shap_type, shap_reason = check_shap_availability(classifier)

    limitations = list(meta.get("evaluation", {}).get("evaluation_limitations", []))
    limitations.append(
        "Decision Trees partition feature space orthogonally; small training cohorts can yield zero importance for unused skills or sharp step thresholds."
    )

    return AdminModelExplainabilityResponse(
        model_version=meta["model_version"],
        model_type=meta.get("model_type", "decision_tree_classifier"),
        readiness_status=meta.get("readiness_status", "unknown"),
        is_active=bool(meta.get("is_active", False)),
        is_synthetic_fixture=bool(meta.get("is_synthetic_fixture", False)),
        feature_schema_version=meta.get("feature_schema_version", "v1.0.0"),
        dataset_identifier=meta.get("dataset_identifier", "unknown"),
        dataset_version=meta.get("dataset_version", "unknown"),
        trained_at=meta.get("trained_at", ""),
        target_career_labels=[str(c) for c in classifier.classes_],
        tree_depth=int(tree.max_depth),
        tree_leaf_count=int(classifier.get_n_leaves()),
        tree_node_count=int(tree.node_count),
        global_feature_importance=importances,
        shap_available=shap_ok,
        shap_explainer_type=shap_type,
        shap_status_reason=shap_reason,
        limitations=limitations,
    )


def explain_career_prediction(
    request: ExplainRequest,
    registry: Optional[ModelRegistryService] = None,
    *,
    persist_record: bool = True,
) -> ExplainResponse:
    settings = get_settings()
    reg = registry or ModelRegistryService()
    now_iso = datetime.now(timezone.utc).isoformat()

    active = reg.get_active_model()
    if active is None:
        return ExplainResponse(
            status="MODEL_NOT_READY",
            explanation_timestamp=now_iso,
            correlation_id=request.correlation_id,
            feature_schema_version=settings.feature_schema_version,
            prediction_readiness="MODEL_NOT_READY",
            message="Career prediction is not available yet because no validated ML model is trained and active.",
        )

    meta, pipeline = active
    missing = request.features.missing_features()
    warnings: List[str] = []
    if missing and not request.allow_imputation:
        return ExplainResponse(
            status="INSUFFICIENT_SKILL_EVIDENCE",
            explanation_timestamp=now_iso,
            correlation_id=request.correlation_id,
            model_version=meta["model_version"],
            model_type=meta.get("model_type", "decision_tree_classifier"),
            feature_schema_version=meta.get("feature_schema_version", settings.feature_schema_version),
            prediction_readiness="INSUFFICIENT_SKILL_EVIDENCE",
            feature_vector_used={feat: getattr(request.features, feat) for feat in APPROVED_FEATURE_COLUMNS},
            missing_evidence_warnings=[
                f"Insufficient assessment evidence for: {', '.join(missing)}. Complete assessments across all 6 approved skills before requesting career explanation."
            ],
            message="Prediction and explanation withheld because one or more of the 6 approved skills lack assessment evidence.",
        )

    imputation_applied = False
    if missing and request.allow_imputation:
        imputation_applied = True
        warnings.append(
            f"Median training-set imputation applied for missing skill(s): {', '.join(missing)}. Decision steps reflect imputed values."
        )

    imputer, classifier = _extract_pipeline_parts(pipeline)
    _, X_trans, feature_vector_used, imputed_keys = _build_dataframe_and_transform(request.features, imputer)

    global_importance = compute_global_feature_importance(classifier)
    decision_path, leaf_explanation, predicted_label, score_map = compute_decision_path_and_leaf(
        classifier, X_trans, imputed_keys
    )

    ranked_predictions = [
        RankedCareerOutput(
            rank=idx + 1,
            career_code=code,
            probability=prob,
            probability_percentage=round(prob * 100.0, 2),
        )
        for idx, (code, prob) in enumerate(score_map.items())
    ]

    predicted_prob = score_map.get(predicted_label, 0.0)
    shap_payload: Optional[ShapExplanationPayload] = None
    explanation_method = "decision_tree_path_and_global_importance"
    if request.include_shap:
        shap_payload = compute_shap_for_sample(classifier, X_trans, predicted_label, predicted_prob)
        if shap_payload.status == "COMPUTED":
            explanation_method = "decision_tree_path_shap_and_global_importance"

    limitations = [
        "Predictions reflect statistical patterns in the active Decision Tree training dataset and are not deterministic career prescriptions.",
        "Global feature importance reflects overall tree splits and does not establish causal relationships for an individual student.",
    ]
    if leaf_explanation.leaf_sample_count < 5:
        limitations.append(
            f"This prediction terminated in a small leaf node ({leaf_explanation.leaf_sample_count} training sample(s)); interpret class probabilities cautiously."
        )

    prediction_id = f"pred_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}_{uuid.uuid4().hex[:10]}"

    response = ExplainResponse(
        status="EXPLANATION_OK",
        prediction_id=prediction_id,
        explanation_timestamp=now_iso,
        correlation_id=request.correlation_id,
        model_version=meta["model_version"],
        model_type=meta.get("model_type", "decision_tree_classifier"),
        feature_schema_version=meta.get("feature_schema_version", settings.feature_schema_version),
        prediction_readiness="MODEL_READY",
        predicted_career_code=predicted_label,
        model_output_scores=score_map,
        ranked_predictions=ranked_predictions,
        feature_vector_used=feature_vector_used,
        explanation_method=explanation_method,
        global_feature_importance=global_importance,
        decision_path=decision_path,
        leaf_explanation=leaf_explanation,
        shap_explanation=shap_payload,
        imputation_applied=imputation_applied,
        missing_evidence_warnings=warnings,
        limitations=limitations,
        message="Computed Decision Tree career classification with exact tree path, leaf statistics, and global importance.",
    )

    if persist_record:
        reg.save_explanation(prediction_id, response.model_dump())

    return response
