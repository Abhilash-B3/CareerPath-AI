# CareerPath AI — Python ML Microservice & Decision Tree Architecture (Phase 8)

## 1. Service Purpose and Architectural Separation
The Python Machine Learning service (`python-ml-service/`) is an independent FastAPI microservice dedicated to supervised career-profile classification using scikit-learn's `DecisionTreeClassifier`.
- **Main Application (`server.ts` / Express)**: Retains full authority over Supabase Authentication, student & admin RBAC, PostgreSQL database reads/writes, assessment delivery, and Phase 6 proficiency derivation (`SkillGapService`).
- **Python ML Microservice (`app.main:app`)**: Handles dataset provenance/schema validation, leakage-safe splitting, preprocessing + Decision Tree `Pipeline` training, `DummyClassifier` baseline benchmarking, `joblib` artifact versioning, and inference.
- **Communication**: Node.js calls Python exclusively via authenticated server-to-server HTTP requests (`server/services/mlServiceClient.ts`).

---

## 2. Python Runtime & Package Stack
Verified installed inside `python-ml-service/.venv`:
- **Python**: `3.11.2`
- **FastAPI**: `0.115.6` / **Uvicorn**: `0.34.0`
- **Pydantic**: `2.10.4` / **pydantic-settings**: `2.7.1`
- **scikit-learn**: `1.6.1`
- **pandas**: `2.2.3` / **numpy**: `2.2.1`
- **joblib**: `1.4.2`
- **pytest**: `8.3.4` / **httpx**: `0.28.1`

---

## 3. Canonical Feature Schema (`v1.0.0`) & Skill Boundary
The ML pipeline consumes **exactly the 6 strictly approved CareerPath AI assessment skills** on a `0–100` numeric scale:
1. `python_score` (`SKILL_01` — Python)
2. `oops_score` (`SKILL_02` — OOPs)
3. `data_structures_score` (`SKILL_03` — Data Structures)
4. `algorithms_score` (`SKILL_04` — Algorithms)
5. `sql_score` (`SKILL_05` — SQL)
6. `web_development_score` (`SKILL_06` — Web Development)

Disallowed subjects (e.g., C, C++, Java, Operating Systems, Computer Networks, Aptitude) and sensitive personal/demographic attributes (`religion`, `caste`, `gender`, `sex`, `race`, `ethnicity`, `disability`, `nationality`, `date_of_birth`, etc.) are rejected during dataset validation.

---

## 4. Training Dataset Reality, Provenance & Honest Initial State
- **Zero Labeled Dataset Included**: No genuine labeled student career-outcome dataset ships with the repository.
- **No Circular Target Fabrication**: Phase 6 reference benchmarks (`career_profiles` / `career_skill_requirements` in Migration 007) define target rubrics—NOT supervised ground-truth labels—and are never converted into synthetic training datasets.
- **Default State (`MODEL_NOT_READY`)**: Before an administrator supplies an authorized dataset (`institutional_outcomes`, `licensed_public_dataset`, or `curated_authorized_dataset`) meeting minimum sufficiency thresholds (`>= 40` valid deduplicated records, `>= 2` classes, `>= 10` samples per class), the ML service reports `model_readiness: "MODEL_NOT_READY"` and `training_data_status: "NOT_CONFIGURED"` and withholds predictions rather than returning hardcoded guesses.

---

## 5. Missing-Evidence Policy & Leakage-Safe Preprocessing
- **No Coercion of Missing Skills to Zero**: Missing student assessment proficiencies (`null` / `NaN`) are never replaced with `0`.
- **Inference Policy (`allow_imputation = False` default)**: Student predictions require evaluated proficiency evidence across all 6 approved skills (`INSUFFICIENT_SKILL_EVIDENCE` is returned otherwise).
- **Consistent Pipeline (`SimpleImputer(strategy="median")` + `DecisionTreeClassifier`)**: Whenever a training dataset contains partial missing cells (`NaN`), the `SimpleImputer` median parameters are fitted strictly inside the training split and serialized inside the same `joblib` `Pipeline` artifact alongside the trained `DecisionTreeClassifier`.
- **Deduplication & Group Isolation**: Exact duplicates across features + target are dropped prior to splitting. When `student_ref` identifiers are provided, `GroupShuffleSplit` and `GroupKFold` isolate all records of a student into either train or test, preventing student-level data leakage.

---

## 6. Model Training, Baseline Comparison & Evaluation
- **Model**: `sklearn.tree.DecisionTreeClassifier` (`class_weight="balanced"`, configurable `max_depth`, `min_samples_split`, `min_samples_leaf`, optional `GridSearchCV` inside training split only).
- **Mandatory Baseline**: Every trained model is benchmarked on the identical held-out test split against `DummyClassifier(strategy="most_frequent")`.
- **Recorded Metrics**: Accuracy, balanced accuracy, macro precision/recall/F1, weighted F1, per-career precision/recall/F1/support, full confusion matrix (`labels x labels`), cross-validation mean/std summary, and documented `evaluation_limitations`.
- **Readiness Gate**: Models must outperform the `DummyClassifier` baseline and must **not** originate from `synthetic_test_fixture` data to achieve `readiness_status = "validated"`.

---

## 7. Versioned Model Registry & Active Pointer Safety
- Artifacts are stored as immutable `<model_version>.joblib` files alongside `registry.json` and `training_runs.json` in `ML_ARTIFACT_DIR`, and mirrored cleanly into local SQLite tables created by `server/database/migrations/001_initial_sqlite_schema.sql` (`ml_datasets`, `ml_training_runs`, `ml_model_versions`, `ml_model_evaluations`).
- **Non-Destructive Retraining**: Failed or rejected training runs never overwrite or deactivate the currently active validated model.
- **Single-Active Constraint**: Both local registry logic and SQLite partial unique index (`uq_ml_single_active_model`) enforce at most one active model at any time.

---

## 8. Security & Credential Boundaries
- **Server-to-Server Bearer Token**: Protected `/api/v1/ml/*` endpoints validate `Authorization: Bearer <ML_SERVICE_API_TOKEN>` using constant-time `hmac.compare_digest` (failing closed with `503` if unset).
- **Frontend Isolation**: `ML_SERVICE_URL` and `ML_SERVICE_API_TOKEN` are strictly Express backend variables (never `VITE_` prefixed or exposed to React).
- **Authoritative Feature Sourcing**: Express `/api/student/ml/predict` always computes the 6-skill feature vector from Phase 6 `SkillGapService.getStudentSkillAnalysis(req.profile!.id)` and ignores client-submitted skill numbers.
- **Database Access Isolation**: Express mediates all reads and writes to the local SQLite ML registry tables behind `requireAuth` + `requireAdmin` (admin endpoints) or `requireStudent` (student prediction endpoints).

---

## 9. Running Locally & Testing
```bash
# 1. Start Python ML microservice (port 8001)
cd python-ml-service
cp .env.example .env   # Configure ML_SERVICE_API_TOKEN
.venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8001

# 2. Run Python test suite
.venv/bin/python -m pytest -v

# 3. Configure Express root .env (server-side only)
# ML_SERVICE_URL=http://127.0.0.1:8001
# ML_SERVICE_API_TOKEN=<same token>
```

---

## 10. Scope Boundary (Phase 8 vs Phase 9)
Phase 8 provides classification, normalized `model_output_scores` probabilities, and readiness/evaluation infrastructure with explicit employability disclaimers (*outputs reflect patterns in training data and do not guarantee placement*). Tree path extraction, SHAP/feature attribution, and natural-language student explanations remain reserved for **Phase 9 (Explainable AI)**.
