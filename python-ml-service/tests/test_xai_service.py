from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.config import APPROVED_FEATURE_COLUMNS, get_settings
from app.main import create_app
from app.schemas.training import DatasetProvenance, DecisionTreeConfig, TrainModelRequest
from app.services import explainability_service
from app.services.model_registry import ModelRegistryService
from app.services.training_service import run_training_pipeline


AUTH_HEADER = {"Authorization": "Bearer test-xai-secret-999"}


def _build_synthetic_xai_records(per_class: int = 15, shift: float = 0.0) -> List[Dict[str, Any]]:
    """Explicit synthetic unit-test fixture strictly for verifying Decision Tree XAI extraction."""
    records: List[Dict[str, Any]] = []
    profiles = {
        "CAREER_BACKEND": (85, 82, 74, 72, 86, 55),
        "CAREER_FULLSTACK": (70, 74, 65, 62, 72, 92),
        "CAREER_DATA_ENG": (88, 65, 72, 70, 93, 45),
        "CAREER_CORE_SWE": (78, 86, 92, 93, 66, 58),
    }
    for label, base in profiles.items():
        for i in range(per_class):
            offset = (i % 5) - 2
            records.append(
                {
                    "python_score": float(max(0, min(100, base[0] + offset + shift))),
                    "oops_score": float(max(0, min(100, base[1] - offset))),
                    "data_structures_score": float(max(0, min(100, base[2] + (i % 3)))),
                    "algorithms_score": float(max(0, min(100, base[3] - (i % 3)))),
                    "sql_score": float(max(0, min(100, base[4] + (i % 4) - 1))),
                    "web_development_score": float(max(0, min(100, base[5] + (i % 4) - 1))),
                    "career_label": label,
                }
            )
    return records


def _train_and_activate(
    artifact_dir: Path,
    *,
    dataset_version: str = "1.0.0",
    max_depth: int = 4,
    shift: float = 0.0,
) -> str:
    reg = ModelRegistryService(str(artifact_dir))
    req = TrainModelRequest(
        provenance=DatasetProvenance(
            dataset_identifier="xai-unit-fixture",
            dataset_version=dataset_version,
            source_name="Automated XAI Pytest Fixture",
            source_type="curated_authorized_dataset",
            license_or_permission="Internal Unit Test Fixture Only",
        ),
        records=_build_synthetic_xai_records(per_class=16, shift=shift),
        config=DecisionTreeConfig(max_depth=max_depth, min_samples_leaf=2, random_state=42),
    )
    run = run_training_pipeline(req, registry=reg)
    assert run.status == "completed"
    assert run.readiness_status == "validated"
    assert run.model_version is not None
    reg.activate_model(run.model_version, activated_by="pytest-xai", allow_fixture_in_test=False)
    return run.model_version


@pytest.fixture()
def isolated_xai_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    artifact_dir = tmp_path / "xai_registry"
    artifact_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("ML_ARTIFACT_DIR", str(artifact_dir))
    monkeypatch.setenv("ML_SERVICE_API_TOKEN", "test-xai-secret-999")
    monkeypatch.setenv("ML_DATASET_PATH", "")
    get_settings.cache_clear()
    yield artifact_dir
    get_settings.cache_clear()


@pytest.fixture()
def client(isolated_xai_env: Path) -> TestClient:
    return TestClient(create_app())


# 1. Model-not-ready honest response on XAI endpoints
def test_xai_endpoints_report_model_not_ready_without_active_model(client: TestClient):
    imp_res = client.get("/api/v1/ml/models/active/feature-importance", headers=AUTH_HEADER)
    assert imp_res.status_code == 200
    assert imp_res.json()["status"] == "MODEL_NOT_READY"
    assert imp_res.json()["importances"] == []

    exp_res = client.post(
        "/api/v1/ml/explain",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 85,
                "oops_score": 80,
                "data_structures_score": 75,
                "algorithms_score": 74,
                "sql_score": 88,
                "web_development_score": 55,
            }
        },
    )
    assert exp_res.status_code == 200
    body = exp_res.json()
    assert body["status"] == "MODEL_NOT_READY"
    assert body["prediction_readiness"] == "MODEL_NOT_READY"
    assert body["predicted_career_code"] is None
    assert body["decision_path"] == []


# 2. Global feature importance covers all 6 approved skills cleanly
def test_global_feature_importance_all_six_skills(client: TestClient, isolated_xai_env: Path):
    model_version = _train_and_activate(isolated_xai_env)
    res = client.get("/api/v1/ml/models/active/feature-importance", headers=AUTH_HEADER)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "OK"
    assert body["model_version"] == model_version
    assert len(body["importances"]) == 6
    returned_keys = {item["feature_key"] for item in body["importances"]}
    assert returned_keys == set(APPROVED_FEATURE_COLUMNS)
    total_score = sum(item["importance_score"] for item in body["importances"])
    assert abs(total_score - 1.0) < 1e-4
    # Must remain sorted descending by importance_score
    scores = [item["importance_score"] for item in body["importances"]]
    assert scores == sorted(scores, reverse=True)


# 3. Decision Tree path tracing & leaf statistics match actual scikit-learn tree_ values
def test_decision_path_and_leaf_match_sklearn_tree(client: TestClient, isolated_xai_env: Path):
    model_version = _train_and_activate(isolated_xai_env)
    features = {
        "python_score": 70.0,
        "oops_score": 74.0,
        "data_structures_score": 66.0,
        "algorithms_score": 61.0,
        "sql_score": 72.0,
        "web_development_score": 92.0,
    }
    res = client.post(
        "/api/v1/ml/explain",
        headers=AUTH_HEADER,
        json={"features": features, "include_shap": True},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "EXPLANATION_OK"
    assert body["model_version"] == model_version
    assert body["predicted_career_code"] == "CAREER_FULLSTACK"
    assert len(body["decision_path"]) >= 1
    assert body["leaf_explanation"] is not None

    # Verify directly against loaded joblib pipeline
    reg = ModelRegistryService(str(isolated_xai_env))
    active = reg.get_active_model()
    assert active is not None
    _, pipeline = active
    X_df = pd.DataFrame([features], columns=APPROVED_FEATURE_COLUMNS)
    X_trans = pipeline.named_steps["imputer"].transform(X_df)
    clf = pipeline.named_steps["classifier"]

    expected_leaf = int(clf.apply(X_trans)[0])
    assert body["leaf_explanation"]["leaf_node_id"] == expected_leaf
    assert body["leaf_explanation"]["leaf_sample_count"] == int(clf.tree_.n_node_samples[expected_leaf])

    for step in body["decision_path"]:
        nid = step["node_id"]
        feat_idx = int(clf.tree_.feature[nid])
        assert step["feature_key"] == APPROVED_FEATURE_COLUMNS[feat_idx]
        assert abs(step["threshold"] - round(float(clf.tree_.threshold[nid]), 4)) < 1e-4
        val = float(features[step["feature_key"]])
        if val <= float(clf.tree_.threshold[nid]):
            assert step["operator"] == "<="
            assert step["branch_taken"] == "left"
        else:
            assert step["operator"] == ">"
            assert step["branch_taken"] == "right"

    # Ranked probabilities are sorted descending and sum to ~1
    probs = [item["probability"] for item in body["ranked_predictions"]]
    assert probs == sorted(probs, reverse=True)
    assert abs(sum(probs) - 1.0) < 1e-2


# 4. Optional SHAP compatibility & additivity check
def test_shap_explanation_additivity_when_available(client: TestClient, isolated_xai_env: Path):
    _train_and_activate(isolated_xai_env)
    res = client.post(
        "/api/v1/ml/explain/shap",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 88.0,
                "oops_score": 65.0,
                "data_structures_score": 73.0,
                "algorithms_score": 69.0,
                "sql_score": 93.0,
                "web_development_score": 45.0,
            }
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "EXPLANATION_OK"
    shap_exp = body["shap_explanation"]
    assert shap_exp is not None
    assert shap_exp["status"] == "COMPUTED"
    assert shap_exp["additivity_verified"] is True
    assert shap_exp["additivity_delta"] is not None
    assert shap_exp["additivity_delta"] <= 1e-3
    assert len(shap_exp["contributions"]) == 6
    assert {c["feature_key"] for c in shap_exp["contributions"]} == set(APPROVED_FEATURE_COLUMNS)


# 5. Graceful SHAP fallback when SHAP calculation fails or is incompatible
def test_graceful_shap_fallback_preserves_decision_path(
    client: TestClient,
    isolated_xai_env: Path,
    monkeypatch: pytest.MonkeyPatch,
):
    _train_and_activate(isolated_xai_env)

    def broken_shap(*args, **kwargs):
        raise RuntimeError("Simulated TreeExplainer incompatibility")

    # Monkeypatch shap.TreeExplainer inside shap module dynamically if imported
    import shap  # type: ignore

    monkeypatch.setattr(shap, "TreeExplainer", broken_shap)

    res = client.post(
        "/api/v1/ml/explain",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 78.0,
                "oops_score": 86.0,
                "data_structures_score": 92.0,
                "algorithms_score": 93.0,
                "sql_score": 66.0,
                "web_development_score": 58.0,
            },
            "include_shap": True,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "EXPLANATION_OK"
    assert len(body["decision_path"]) >= 1
    assert body["leaf_explanation"] is not None
    assert body["shap_explanation"]["status"] == "UNAVAILABLE"
    assert "decision_tree_path" in body["explanation_method"]


# 6. Missing skill evidence & explicit imputation behavior
def test_missing_evidence_rejection_and_explicit_imputation(client: TestClient, isolated_xai_env: Path):
    _train_and_activate(isolated_xai_env)
    incomplete = {
        "python_score": 85.0,
        "oops_score": 80.0,
        "data_structures_score": 75.0,
        "algorithms_score": 72.0,
        "sql_score": None,
        "web_development_score": 55.0,
    }
    res_block = client.post(
        "/api/v1/ml/explain",
        headers=AUTH_HEADER,
        json={"features": incomplete, "allow_imputation": False},
    )
    assert res_block.status_code == 200
    assert res_block.json()["status"] == "INSUFFICIENT_SKILL_EVIDENCE"
    assert res_block.json()["predicted_career_code"] is None

    res_imp = client.post(
        "/api/v1/ml/explain",
        headers=AUTH_HEADER,
        json={"features": incomplete, "allow_imputation": True},
    )
    assert res_imp.status_code == 200
    body_imp = res_imp.json()
    assert body_imp["status"] == "EXPLANATION_OK"
    assert body_imp["imputation_applied"] is True
    assert len(body_imp["missing_evidence_warnings"]) >= 1


# 7. Historical explanation immutability across active model upgrades
def test_historical_explanation_preserves_original_model_version(client: TestClient, isolated_xai_env: Path):
    v1 = _train_and_activate(isolated_xai_env, dataset_version="1.0.0", max_depth=3, shift=0.0)
    features = {
        "python_score": 85.0,
        "oops_score": 82.0,
        "data_structures_score": 74.0,
        "algorithms_score": 72.0,
        "sql_score": 86.0,
        "web_development_score": 55.0,
    }
    exp1 = client.post("/api/v1/ml/explain", headers=AUTH_HEADER, json={"features": features})
    assert exp1.status_code == 200
    pred_id = exp1.json()["prediction_id"]
    assert pred_id is not None
    assert exp1.json()["model_version"] == v1

    # Train and activate newer v2
    v2 = _train_and_activate(isolated_xai_env, dataset_version="2.0.0", max_depth=5, shift=1.0)
    assert v2 != v1

    # Fetch stored historical explanation for pred_id -> MUST remain bound to v1
    hist = client.get(f"/api/v1/ml/explanations/{pred_id}", headers=AUTH_HEADER)
    assert hist.status_code == 200
    assert hist.json()["prediction_id"] == pred_id
    assert hist.json()["model_version"] == v1


# 8. Admin model explainability endpoint + schema validation + bearer token auth
def test_admin_model_explainability_auth_and_schema_guards(client: TestClient, isolated_xai_env: Path):
    v1 = _train_and_activate(isolated_xai_env)

    # Unauthorized request blocked
    unauth = client.get(f"/api/v1/ml/models/{v1}/explainability")
    assert unauth.status_code == 401

    adm = client.get(f"/api/v1/ml/models/{v1}/explainability", headers=AUTH_HEADER)
    assert adm.status_code == 200
    body = adm.json()
    assert body["model_version"] == v1
    assert body["is_active"] is True
    assert body["tree_depth"] >= 1
    assert body["tree_leaf_count"] >= 2
    assert len(body["global_feature_importance"]) == 6
    assert body["shap_available"] is True

    # Missing model version returns 404
    missing = client.get("/api/v1/ml/models/nonexistent_v99/explainability", headers=AUTH_HEADER)
    assert missing.status_code == 404

    # Out-of-bounds score & unsupported schema rejected (422)
    bad_schema = client.post(
        "/api/v1/ml/explain",
        headers=AUTH_HEADER,
        json={
            "feature_schema_version": "v9.9.9",
            "features": {
                "python_score": 150.0,
                "oops_score": 70.0,
                "data_structures_score": 70.0,
                "algorithms_score": 70.0,
                "sql_score": 70.0,
                "web_development_score": 70.0,
            },
        },
    )
    assert bad_schema.status_code == 422

    # Decision-path-only endpoint sets include_shap=False cleanly
    dp_res = client.post(
        "/api/v1/ml/explain/decision-path",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 85.0,
                "oops_score": 82.0,
                "data_structures_score": 74.0,
                "algorithms_score": 72.0,
                "sql_score": 86.0,
                "web_development_score": 55.0,
            },
            "include_shap": True,
        },
    )
    assert dp_res.status_code == 200
    assert dp_res.json()["shap_explanation"] is None
    assert dp_res.json()["explanation_method"] == "decision_tree_path_and_global_importance"


# 9. Zero-importance features preserved across all 6 skills + versioned feature-importance + 404 explanation lookup
def test_zero_importance_skills_retained_and_versioned_endpoints(client: TestClient, isolated_xai_env: Path):
    v_shallow = _train_and_activate(isolated_xai_env, dataset_version="3.0.0", max_depth=1)
    res = client.get(f"/api/v1/ml/models/{v_shallow}/feature-importance", headers=AUTH_HEADER)
    assert res.status_code == 200
    body = res.json()
    assert body["model_version"] == v_shallow
    assert body["tree_depth"] == 1
    assert len(body["importances"]) == 6
    assert {item["feature_key"] for item in body["importances"]} == set(APPROVED_FEATURE_COLUMNS)
    zero_count = sum(1 for item in body["importances"] if item["importance_score"] == 0.0)
    assert zero_count >= 4

    missing_exp = client.get("/api/v1/ml/explanations/pred_does_not_exist", headers=AUTH_HEADER)
    assert missing_exp.status_code == 404

