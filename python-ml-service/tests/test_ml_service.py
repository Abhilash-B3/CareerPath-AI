from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

import joblib
import pytest
from fastapi.testclient import TestClient

from app.config import APPROVED_FEATURE_COLUMNS, get_settings
from app.main import create_app
from app.schemas.training import DatasetProvenance, DecisionTreeConfig, TrainModelRequest
from app.services.model_registry import ModelRegistryService
from app.services.training_service import run_training_pipeline


def _build_synthetic_fixture_records(per_class: int = 15, include_groups: bool = False) -> List[Dict[str, Any]]:
    """
    Explicitly labeled SYNTHETIC TEST FIXTURE records used strictly inside isolated unit tests
    to verify Decision Tree training, pipeline serialization, evaluation math, and prediction formatting.
    """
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
            row: Dict[str, Any] = {
                "python_score": float(max(0, min(100, base[0] + offset))),
                "oops_score": float(max(0, min(100, base[1] - offset))),
                "data_structures_score": float(max(0, min(100, base[2] + (i % 3)))),
                "algorithms_score": float(max(0, min(100, base[3] - (i % 3)))),
                "sql_score": float(max(0, min(100, base[4] + (i % 4) - 1))),
                "web_development_score": float(max(0, min(100, base[5] + (i % 4) - 1))),
                "career_label": label,
            }
            if include_groups:
                row["student_ref"] = f"{label}_grp_{i // 2}"
            records.append(row)
    return records


def _unit_test_provenance(source_type: str = "synthetic_test_fixture") -> Dict[str, Any]:
    return {
        "dataset_identifier": "unit-test-fixture-v1",
        "dataset_version": "1.0.0",
        "source_name": "Automated Pytest Fixture",
        "source_type": source_type,
        "license_or_permission": "Internal Unit Test Fixture Only",
        "provenance_notes": "Synthetic fixture strictly for unit testing ML pipeline mechanics.",
        "is_occupational_proxy": False,
        "label_mapping": {},
    }


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    artifact_dir = tmp_path / "registry"
    artifact_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("ML_ARTIFACT_DIR", str(artifact_dir))
    monkeypatch.setenv("ML_SERVICE_API_TOKEN", "test-secret-token-123")
    monkeypatch.setenv("ML_DATASET_PATH", "")
    get_settings.cache_clear()
    yield artifact_dir
    get_settings.cache_clear()


@pytest.fixture()
def client(isolated_env: Path) -> TestClient:
    app = create_app()
    return TestClient(app)


AUTH_HEADER = {"Authorization": "Bearer test-secret-token-123"}


# 1. Health & readiness endpoints
def test_health_and_ready_endpoints(client: TestClient):
    h = client.get("/health")
    assert h.status_code == 200
    body = h.json()
    assert body["status"] == "ok"
    assert body["model_readiness"] == "MODEL_NOT_READY"
    assert body["feature_schema_version"] == "v1.0.0"

    r = client.get("/ready")
    assert r.status_code == 200
    assert r.json()["service_ready"] is True
    assert r.json()["model_readiness"] == "MODEL_NOT_READY"


# 2. Honest empty-registry status
def test_status_honestly_reports_model_not_ready(client: TestClient):
    res = client.get("/api/v1/ml/status", headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert data["model_readiness"] == "MODEL_NOT_READY"
    assert data["training_data_status"] == "NOT_CONFIGURED"
    assert data["active_model_version"] is None
    assert data["approved_features"] == APPROVED_FEATURE_COLUMNS


# 3. Bearer token authentication enforcement
def test_auth_token_enforcement(client: TestClient, monkeypatch: pytest.MonkeyPatch):
    no_auth = client.get("/api/v1/ml/status")
    assert no_auth.status_code == 401

    bad_auth = client.get("/api/v1/ml/status", headers={"Authorization": "Bearer wrong-token"})
    assert bad_auth.status_code == 403

    monkeypatch.setenv("ML_SERVICE_API_TOKEN", "")
    get_settings.cache_clear()
    locked = client.get("/api/v1/ml/status", headers=AUTH_HEADER)
    assert locked.status_code == 503


# 4. Dataset schema & sufficiency validation passes for complete fixture
def test_dataset_validation_ready(client: TestClient):
    payload = {
        "provenance": _unit_test_provenance(),
        "records": _build_synthetic_fixture_records(per_class=12),
    }
    res = client.post("/api/v1/ml/validate-dataset", headers=AUTH_HEADER, json=payload)
    assert res.status_code == 200
    summary = res.json()
    assert summary["status"] == "READY"
    assert summary["valid_records"] == 48
    assert summary["distinct_classes"] == 4


# 5. Rejects invalid scores (<0, >100, non-numeric)
def test_validation_rejects_invalid_scores(client: TestClient):
    records = _build_synthetic_fixture_records(per_class=12)
    records[0]["python_score"] = 140.0
    records[1]["sql_score"] = -5.0
    records[2]["oops_score"] = "not-a-number"

    res = client.post(
        "/api/v1/ml/validate-dataset",
        headers=AUTH_HEADER,
        json={"provenance": _unit_test_provenance(), "records": records},
    )
    assert res.status_code == 200
    summary = res.json()
    assert summary["status"] == "VALIDATION_FAILED"
    assert any("outside [0, 100]" in e for e in summary["errors"])
    assert any("non-numeric" in e for e in summary["errors"])


# 6. Preserves missing values honestly instead of coercing to 0
def test_missing_values_preserved_during_validation(client: TestClient):
    records = _build_synthetic_fixture_records(per_class=12)
    records[0]["sql_score"] = None
    records[5]["web_development_score"] = None

    res = client.post(
        "/api/v1/ml/validate-dataset",
        headers=AUTH_HEADER,
        json={"provenance": _unit_test_provenance(), "records": records},
    )
    assert res.status_code == 200
    summary = res.json()
    assert summary["status"] == "READY"
    assert summary["missing_values_by_feature"]["sql_score"] == 1
    assert summary["missing_values_by_feature"]["web_development_score"] == 1
    assert any("median imputation" in w.lower() for w in summary["warnings"])


# 7. Rejects prohibited sensitive demographic attributes
def test_rejects_disallowed_sensitive_attributes(client: TestClient):
    records = _build_synthetic_fixture_records(per_class=12)
    for idx, row in enumerate(records):
        row["gender"] = "M" if idx % 2 == 0 else "F"
        row["religion"] = "undisclosed"

    res = client.post(
        "/api/v1/ml/validate-dataset",
        headers=AUTH_HEADER,
        json={"provenance": _unit_test_provenance(), "records": records},
    )
    assert res.status_code == 200
    summary = res.json()
    assert summary["status"] == "VALIDATION_FAILED"
    assert any("gender" in e.lower() or "religion" in e.lower() for e in summary["errors"])


# 8. Rejects unsupported career labels
def test_rejects_unsupported_career_labels(client: TestClient):
    records = _build_synthetic_fixture_records(per_class=12)
    records[0]["career_label"] = "CAREER_UNAPPROVED_ROLE"

    res = client.post(
        "/api/v1/ml/validate-dataset",
        headers=AUTH_HEADER,
        json={"provenance": _unit_test_provenance(), "records": records},
    )
    assert res.status_code == 200
    summary = res.json()
    assert summary["status"] == "VALIDATION_FAILED"
    assert any("CAREER_UNAPPROVED_ROLE" in e for e in summary["errors"])


# 9. Rejects insufficient training data clearly
def test_insufficient_training_data_rejection(client: TestClient):
    records = _build_synthetic_fixture_records(per_class=3)  # Only 12 rows total
    res = client.post(
        "/api/v1/ml/train",
        headers=AUTH_HEADER,
        json={
            "provenance": _unit_test_provenance(),
            "records": records,
            "allow_synthetic_test_fixture": True,
        },
    )
    assert res.status_code == 200
    run = res.json()
    assert run["status"] == "rejected_insufficient_data"
    assert run["error_code"] == "INSUFFICIENT_TRAINING_DATA"
    assert run["model_version"] is None


# 10. Deduplicates exact records and enables group-aware split when student_ref exists
def test_deduplication_and_group_split(client: TestClient):
    records = _build_synthetic_fixture_records(per_class=15, include_groups=True)
    # Append 4 exact duplicates
    records.extend([dict(records[0]), dict(records[1]), dict(records[16]), dict(records[17])])

    res = client.post(
        "/api/v1/ml/train",
        headers=AUTH_HEADER,
        json={
            "provenance": _unit_test_provenance(),
            "records": records,
            "allow_synthetic_test_fixture": True,
        },
    )
    assert res.status_code == 200
    run = res.json()
    assert run["status"] == "completed"
    assert run["validation"]["duplicate_records"] == 4
    assert run["validation"]["has_student_groups"] is True
    assert run["evaluation"]["split_strategy"] == "GroupShuffleSplit(student_ref)"


# 11. Prediction returns MODEL_NOT_READY when no active model exists
def test_predict_returns_model_not_ready_without_active_model(client: TestClient):
    res = client.post(
        "/api/v1/ml/predict",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 82,
                "oops_score": 78,
                "data_structures_score": 75,
                "algorithms_score": 74,
                "sql_score": 85,
                "web_development_score": 68,
            },
            "feature_schema_version": "v1.0.0",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "MODEL_NOT_READY"
    assert data["predicted_career_code"] is None
    assert data["model_output_scores"] == {}


# 12. Synthetic fixture blocks HTTP activation & reports readiness_status='rejected'
def test_synthetic_fixture_cannot_activate_in_production_http(client: TestClient):
    records = _build_synthetic_fixture_records(per_class=15)
    # Without allow_synthetic_test_fixture=True -> rejected at train entry
    blocked = client.post(
        "/api/v1/ml/train",
        headers=AUTH_HEADER,
        json={"provenance": _unit_test_provenance(), "records": records},
    )
    assert blocked.status_code == 200
    assert blocked.json()["error_code"] == "SYNTHETIC_FIXTURE_DISALLOWED"

    # With allow_synthetic_test_fixture=True -> candidate saved with rejected readiness, HTTP activate refuses
    trained = client.post(
        "/api/v1/ml/train",
        headers=AUTH_HEADER,
        json={
            "provenance": _unit_test_provenance(),
            "records": records,
            "allow_synthetic_test_fixture": True,
        },
    ).json()
    ver = trained["model_version"]
    assert ver is not None
    assert trained["readiness_status"] == "rejected"

    act = client.post(
        f"/api/v1/ml/models/{ver}/activate",
        headers=AUTH_HEADER,
        json={"activated_by": "admin@test.edu"},
    )
    assert act.status_code == 400


# 13 & 14. Full Pipeline training, joblib artifact persistence, evaluation metrics, activation & prediction
def test_full_training_activation_prediction_and_pipeline_consistency(
    client: TestClient, isolated_env: Path
):
    records = _build_synthetic_fixture_records(per_class=16)
    # Use curated_authorized_dataset inside isolated tmp_path unit test to exercise full validation -> activation -> prediction flow
    prov = _unit_test_provenance(source_type="curated_authorized_dataset")
    train_res = client.post(
        "/api/v1/ml/train",
        headers=AUTH_HEADER,
        json={"provenance": prov, "records": records},
    )
    assert train_res.status_code == 200
    run = train_res.json()
    assert run["status"] == "completed"
    assert run["readiness_status"] == "validated"
    assert run["is_active"] is False

    ver = run["model_version"]
    eval_data = run["evaluation"]
    assert eval_data["accuracy"] > eval_data["baseline_accuracy"]
    assert "macro_f1" in eval_data
    assert "per_career_metrics" in eval_data
    assert len(eval_data["confusion_matrix"]["matrix"]) == 4

    # Check joblib artifact exists and loads cleanly as Pipeline(imputer + classifier)
    artifact_file = isolated_env / f"{ver}.joblib"
    assert artifact_file.exists()
    loaded_pipeline = joblib.load(artifact_file)
    assert [name for name, _ in loaded_pipeline.steps] == ["imputer", "classifier"]

    # Activate model via HTTP
    act = client.post(
        f"/api/v1/ml/models/{ver}/activate",
        headers=AUTH_HEADER,
        json={"activated_by": "admin@careerpath.edu"},
    )
    assert act.status_code == 200
    assert act.json()["activated"] is True

    # Status now reflects MODEL_READY
    st = client.get("/api/v1/ml/status", headers=AUTH_HEADER).json()
    assert st["model_readiness"] == "MODEL_READY"
    assert st["active_model_version"] == ver

    # Predict with missing skill evidence + allow_imputation=False -> INSUFFICIENT_SKILL_EVIDENCE
    missing_pred = client.post(
        "/api/v1/ml/predict",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 88,
                "oops_score": 80,
                "data_structures_score": 75,
                "algorithms_score": 72,
                "sql_score": None,
                "web_development_score": 55,
            },
            "allow_imputation": False,
        },
    ).json()
    assert missing_pred["status"] == "INSUFFICIENT_SKILL_EVIDENCE"

    # Predict with allow_imputation=True -> Pipeline handles NaN cleanly without fabricating 0
    imputed_pred = client.post(
        "/api/v1/ml/predict",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 88,
                "oops_score": 80,
                "data_structures_score": 75,
                "algorithms_score": 72,
                "sql_score": None,
                "web_development_score": 55,
            },
            "allow_imputation": True,
        },
    ).json()
    assert imputed_pred["status"] == "PREDICTION_OK"
    assert imputed_pred["imputation_applied"] is True
    assert imputed_pred["predicted_career_code"] in eval_data["target_career_labels"]

    # Complete 6-skill feature vector prediction
    full_pred = client.post(
        "/api/v1/ml/predict",
        headers=AUTH_HEADER,
        json={
            "features": {
                "python_score": 89,
                "oops_score": 66,
                "data_structures_score": 72,
                "algorithms_score": 70,
                "sql_score": 94,
                "web_development_score": 44,
            },
            "correlation_id": "test-cid-001",
        },
    ).json()
    assert full_pred["status"] == "PREDICTION_OK"
    assert full_pred["predicted_career_code"] == "CAREER_DATA_ENG"
    assert abs(sum(full_pred["model_output_scores"].values()) - 1.0) < 0.01

    # 15. Failed subsequent training run preserves currently active model
    failed_run = client.post(
        "/api/v1/ml/train",
        headers=AUTH_HEADER,
        json={"provenance": prov, "records": records[:5]},
    ).json()
    assert failed_run["status"] == "rejected_insufficient_data"

    st_after = client.get("/api/v1/ml/status", headers=AUTH_HEADER).json()
    assert st_after["model_readiness"] == "MODEL_READY"
    assert st_after["active_model_version"] == ver

    eval_endpoint = client.get(f"/api/v1/ml/models/{ver}/evaluation", headers=AUTH_HEADER)
    assert eval_endpoint.status_code == 200
    assert eval_endpoint.json()["evaluation"]["model_version"] == ver
