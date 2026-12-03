from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.impute import SimpleImputer
from sklearn.model_selection import (
    GridSearchCV,
    GroupKFold,
    GroupShuffleSplit,
    StratifiedKFold,
    cross_val_score,
    train_test_split,
)
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier

from app.config import APPROVED_FEATURE_COLUMNS, get_settings
from app.schemas.training import TrainModelRequest, TrainingRunResponse
from app.services.evaluation_service import evaluate_classifier
from app.services.model_registry import ModelRegistryService
from app.services.validation import validate_training_dataset

logger = logging.getLogger("careerpath.ml.training")


def run_training_pipeline(
    request: TrainModelRequest,
    registry: Optional[ModelRegistryService] = None,
) -> TrainingRunResponse:
    """
    Executes dataset validation, leakage-safe train/test split, reproducible Pipeline fitting
    (SimpleImputer + DecisionTreeClassifier), DummyClassifier baseline comparison,
    and candidate model registration without overwriting any existing active model.
    """
    settings = get_settings()
    reg = registry or ModelRegistryService()
    run_id = f"run_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}_{uuid.uuid4().hex[:8]}"
    started_at = datetime.now(timezone.utc).isoformat()

    validation, clean_df = validate_training_dataset(
        provenance=request.provenance,
        records=request.records,
        dataset_path=request.dataset_path,
        allowed_career_codes=request.allowed_career_codes,
    )

    is_synthetic = request.provenance.source_type == "synthetic_test_fixture"
    if is_synthetic and not request.allow_synthetic_test_fixture:
        completed_at = datetime.now(timezone.utc).isoformat()
        resp = TrainingRunResponse(
            run_id=run_id,
            status="validation_failed",
            error_code="SYNTHETIC_FIXTURE_DISALLOWED",
            message="Synthetic test fixtures are blocked unless allow_synthetic_test_fixture=true inside automated unit tests.",
            validation=validation,
            started_at=started_at,
            completed_at=completed_at,
        )
        reg.save_training_run(resp.model_dump())
        return resp

    if validation.status != "READY":
        completed_at = datetime.now(timezone.utc).isoformat()
        status_map = {
            "INSUFFICIENT_TRAINING_DATA": "rejected_insufficient_data",
            "VALIDATION_FAILED": "validation_failed",
        }
        resp = TrainingRunResponse(
            run_id=run_id,
            status=status_map.get(validation.status, "validation_failed"),  # type: ignore[arg-type]
            error_code=validation.status,
            message="; ".join(validation.errors) or "Training dataset is not ready.",
            validation=validation,
            started_at=started_at,
            completed_at=completed_at,
        )
        reg.save_training_run(resp.model_dump())
        return resp

    try:
        X = clean_df[APPROVED_FEATURE_COLUMNS].copy()
        y = clean_df["career_label"].astype(str).copy()
        labels = sorted(y.unique().tolist())

        # Group-aware split if student_ref groups exist; otherwise stratified split
        if validation.has_student_groups:
            groups = clean_df["student_ref"].fillna(
                clean_df.index.to_series().apply(lambda i: f"anon_{i}")
            )
            gss = GroupShuffleSplit(
                n_splits=1,
                test_size=request.config.test_size,
                random_state=request.config.random_state,
            )
            train_idx, test_idx = next(gss.split(X, y, groups=groups))
            X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
            y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
            groups_train = groups.iloc[train_idx]
            split_strategy = "GroupShuffleSplit(student_ref)"
        else:
            X_train, X_test, y_train, y_test = train_test_split(
                X,
                y,
                test_size=request.config.test_size,
                random_state=request.config.random_state,
                stratify=y,
            )
            groups_train = None
            split_strategy = "StratifiedShuffleSplit"

        pipeline = Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy=request.config.imputation_strategy)),
                (
                    "classifier",
                    DecisionTreeClassifier(
                        random_state=request.config.random_state,
                        max_depth=request.config.max_depth,
                        min_samples_split=request.config.min_samples_split,
                        min_samples_leaf=request.config.min_samples_leaf,
                        class_weight=request.config.class_weight,
                    ),
                ),
            ]
        )

        chosen_params: Dict[str, Any] = {
            "max_depth": request.config.max_depth,
            "min_samples_split": request.config.min_samples_split,
            "min_samples_leaf": request.config.min_samples_leaf,
            "class_weight": request.config.class_weight,
            "random_state": request.config.random_state,
        }

        min_train_class_count = int(y_train.value_counts().min())
        cv_folds = min(request.config.cv_folds, min_train_class_count)

        if request.config.tune_hyperparameters and cv_folds >= 2 and not validation.has_student_groups:
            grid = GridSearchCV(
                estimator=pipeline,
                param_grid={
                    "classifier__max_depth": [3, 5, 7],
                    "classifier__min_samples_leaf": [1, 2, 4],
                },
                cv=StratifiedKFold(
                    n_splits=cv_folds,
                    shuffle=True,
                    random_state=request.config.random_state,
                ),
                scoring="f1_macro",
            )
            grid.fit(X_train, y_train)
            fitted_pipeline = grid.best_estimator_
            chosen_params["tuned_best_params"] = grid.best_params_
        else:
            fitted_pipeline = pipeline.fit(X_train, y_train)

        # Baseline DummyClassifier comparison
        baseline = Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy=request.config.imputation_strategy)),
                ("dummy", DummyClassifier(strategy="most_frequent", random_state=request.config.random_state)),
            ]
        )
        baseline.fit(X_train, y_train)

        y_pred = fitted_pipeline.predict(X_test)
        y_base_pred = baseline.predict(X_test)

        # Cross-validation summary on training fold
        cv_summary: Dict[str, Any] = {"performed": False, "folds": 0}
        if validation.has_student_groups and groups_train is not None:
            n_groups = int(groups_train.nunique())
            if n_groups >= 3:
                k = min(request.config.cv_folds, n_groups)
                scores = cross_val_score(
                    pipeline,
                    X_train,
                    y_train,
                    groups=groups_train,
                    cv=GroupKFold(n_splits=k),
                    scoring="accuracy",
                )
                cv_summary = {
                    "performed": True,
                    "strategy": f"GroupKFold({k})",
                    "folds": k,
                    "mean_accuracy": round(float(np.mean(scores)), 4),
                    "std_accuracy": round(float(np.std(scores)), 4),
                }
        elif cv_folds >= 2:
            skf = StratifiedKFold(
                n_splits=cv_folds,
                shuffle=True,
                random_state=request.config.random_state,
            )
            scores = cross_val_score(pipeline, X_train, y_train, cv=skf, scoring="f1_macro")
            cv_summary = {
                "performed": True,
                "strategy": f"StratifiedKFold({cv_folds})",
                "folds": cv_folds,
                "mean_macro_f1": round(float(np.mean(scores)), 4),
                "std_macro_f1": round(float(np.std(scores)), 4),
            }

        model_version = f"dt_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
        evaluation = evaluate_classifier(
            model_version=model_version,
            dataset_identifier=request.provenance.dataset_identifier,
            dataset_version=request.provenance.dataset_version,
            feature_schema_version=settings.feature_schema_version,
            labels=labels,
            y_test=y_test,
            y_pred=y_pred,
            y_baseline_pred=y_base_pred,
            sample_count_total=int(len(clean_df)),
            sample_count_train=int(len(X_train)),
            sample_count_test=int(len(X_test)),
            split_strategy=split_strategy,
            cv_summary=cv_summary,
            is_synthetic_fixture=is_synthetic,
        )

        readiness_status = "validated" if evaluation.readiness_passed else "rejected"
        trained_at = datetime.now(timezone.utc).isoformat()

        reg.register_model_version(
            model_version=model_version,
            pipeline=fitted_pipeline,
            metadata={
                "model_type": "decision_tree_classifier",
                "training_run_id": run_id,
                "dataset_identifier": request.provenance.dataset_identifier,
                "dataset_version": request.provenance.dataset_version,
                "source_type": request.provenance.source_type,
                "is_synthetic_fixture": is_synthetic,
                "feature_schema_version": settings.feature_schema_version,
                "target_career_labels": labels,
                "training_config": chosen_params,
                "readiness_status": readiness_status,
                "trained_at": trained_at,
                "evaluation": evaluation.model_dump(),
            },
        )

        completed_at = datetime.now(timezone.utc).isoformat()
        resp = TrainingRunResponse(
            run_id=run_id,
            status="completed",
            model_version=model_version,
            readiness_status=readiness_status,  # type: ignore[arg-type]
            is_active=False,
            message=(
                f"Decision Tree candidate '{model_version}' trained and evaluated ({evaluation.readiness_reasons[0]}). Requires explicit admin activation."
            ),
            validation=validation,
            evaluation=evaluation.model_dump(),
            started_at=started_at,
            completed_at=completed_at,
        )
        reg.save_training_run(resp.model_dump())
        return resp
    except Exception as exc:  # noqa: BLE001
        logger.exception("Training failed safely without touching active model: %s", exc)
        completed_at = datetime.now(timezone.utc).isoformat()
        resp = TrainingRunResponse(
            run_id=run_id,
            status="failed",
            error_code="TRAINING_FAILURE",
            message=f"Training failed safely: {exc}",
            validation=validation,
            started_at=started_at,
            completed_at=completed_at,
        )
        reg.save_training_run(resp.model_dump())
        return resp
