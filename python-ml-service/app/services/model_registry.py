from __future__ import annotations

import json
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import joblib

from app.config import get_settings


class ModelRegistryService:
    """Manages versioned scikit-learn Pipeline artifacts, training runs, and active model pointers."""

    def __init__(self, base_dir: Optional[str] = None) -> None:
        settings = get_settings()
        self.base_dir = Path(base_dir or settings.ml_artifact_dir)
        self.base_dir.mkdir(parents=True, exist_ok=True)
        self.registry_path = self.base_dir / "registry.json"
        self.runs_path = self.base_dir / "training_runs.json"
        self.explanations_path = self.base_dir / "explanations.json"

    def _read_json(self, path: Path, default: Any) -> Any:
        if not path.exists():
            return default
        return json.loads(path.read_text(encoding="utf-8"))

    def _write_json_atomic(self, path: Path, data: Any) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=str(path.parent),
            delete=False,
        ) as tmp:
            json.dump(data, tmp, indent=2)
            tmp_path = Path(tmp.name)
        tmp_path.replace(path)

    def _load_registry(self) -> Dict[str, Any]:
        return self._read_json(
            self.registry_path,
            {"active_version": None, "models": {}},
        )

    def _save_registry(self, data: Dict[str, Any]) -> None:
        self._write_json_atomic(self.registry_path, data)

    def _load_runs(self) -> Dict[str, Any]:
        return self._read_json(self.runs_path, {"runs": {}})

    def _save_runs(self, data: Dict[str, Any]) -> None:
        self._write_json_atomic(self.runs_path, data)

    def save_training_run(self, run_record: Dict[str, Any]) -> None:
        runs_data = self._load_runs()
        runs_data["runs"][run_record["run_id"]] = run_record
        self._save_runs(runs_data)

    def get_training_run(self, run_id: str) -> Optional[Dict[str, Any]]:
        runs_data = self._load_runs()
        return runs_data["runs"].get(run_id)

    def list_training_runs(self) -> List[Dict[str, Any]]:
        runs_data = self._load_runs()
        runs = list(runs_data["runs"].values())
        runs.sort(key=lambda r: r.get("started_at", ""), reverse=True)
        return runs

    def register_model_version(
        self,
        *,
        model_version: str,
        pipeline: Any,
        metadata: Dict[str, Any],
    ) -> Dict[str, Any]:
        registry = self._load_registry()
        if model_version in registry["models"]:
            raise ValueError(f"Model version '{model_version}' already exists in registry.")

        artifact_path = self.base_dir / f"{model_version}.joblib"
        joblib.dump(pipeline, artifact_path)

        entry = {
            **metadata,
            "model_version": model_version,
            "artifact_location": str(artifact_path),
            "is_active": False,
            "activated_at": None,
            "activated_by": None,
        }
        registry["models"][model_version] = entry
        self._save_registry(registry)
        return entry

    def list_models(self) -> List[Dict[str, Any]]:
        registry = self._load_registry()
        models = list(registry["models"].values())
        models.sort(key=lambda m: m.get("trained_at", ""), reverse=True)
        return models

    def get_model(self, model_version: str) -> Optional[Dict[str, Any]]:
        registry = self._load_registry()
        return registry["models"].get(model_version)

    def get_model_with_pipeline(self, model_version: str) -> Optional[Tuple[Dict[str, Any], Any]]:
        meta = self.get_model(model_version)
        if not meta:
            return None
        artifact_path = Path(meta["artifact_location"])
        if not artifact_path.exists():
            return None
        pipeline = joblib.load(artifact_path)
        return meta, pipeline

    def get_active_model(self) -> Optional[Tuple[Dict[str, Any], Any]]:
        registry = self._load_registry()
        active_ver = registry.get("active_version")
        if not active_ver:
            return None
        meta = registry["models"].get(active_ver)
        if not meta or not meta.get("is_active"):
            return None
        artifact_path = Path(meta["artifact_location"])
        if not artifact_path.exists():
            return None
        pipeline = joblib.load(artifact_path)
        return meta, pipeline

    def _load_explanations(self) -> Dict[str, Any]:
        return self._read_json(self.explanations_path, {"explanations": {}})

    def save_explanation(self, prediction_id: str, record: Dict[str, Any]) -> None:
        data = self._load_explanations()
        data["explanations"][prediction_id] = record
        self._write_json_atomic(self.explanations_path, data)

    def get_explanation(self, prediction_id: str) -> Optional[Dict[str, Any]]:
        data = self._load_explanations()
        return data["explanations"].get(prediction_id)

    def activate_model(
        self,
        model_version: str,
        activated_by: str,
        allow_fixture_in_test: bool = False,
    ) -> Dict[str, Any]:
        registry = self._load_registry()
        target = registry["models"].get(model_version)
        if not target:
            raise KeyError(f"Model version '{model_version}' not found.")

        if target.get("readiness_status") != "validated":
            raise ValueError(
                f"Model '{model_version}' has readiness_status='{target.get('readiness_status')}'. Only validated models may be activated."
            )

        if target.get("is_synthetic_fixture") and not allow_fixture_in_test:
            raise ValueError(
                "Models trained on synthetic test fixtures cannot be activated for student career prediction."
            )

        artifact_path = Path(target["artifact_location"])
        if not artifact_path.exists():
            raise FileNotFoundError(f"Model artifact missing at '{artifact_path}'.")

        now_iso = datetime.now(timezone.utc).isoformat()
        for ver, m in registry["models"].items():
            if m.get("is_active") and ver != model_version:
                m["is_active"] = False
                m["readiness_status"] = "retired"

        target["is_active"] = True
        target["activated_by"] = activated_by
        target["activated_at"] = now_iso
        registry["active_version"] = model_version
        self._save_registry(registry)
        return target
