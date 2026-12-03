# CareerPath AI — Explainable AI (XAI) & Intelligent Career Recommendations (Phase 9)

## 1. Overview & Architectural Separation

Phase 9 adds transparent **Explainable AI (XAI)** directly on top of the Phase 8 Python `DecisionTreeClassifier` (`Pipeline(SimpleImputer + DecisionTreeClassifier)`) and integrates predictions cleanly with Phase 6 Skill-Gap Analysis and Phase 7 Algorithm Learning guidance.

The platform explicitly separates two distinct analytical engines:

| Engine | Methodology | Output | Scope |
| --- | --- | --- | --- |
| **Phase 8–9 ML Career Prediction & XAI** | Supervised `DecisionTreeClassifier` trained on authorized 6-skill labeled career datasets | Predicted career class, ranked output probabilities, exact split node trace, leaf distribution, Gini feature importance, optional SHAP attributions | Statistical pattern matching learned from training cohorts; never guarantees hiring or employability |
| **Phase 6 Career Skill-Gap Analysis** | Deterministic comparison (`max(0, target - current)`) against admin-configured Supabase `career_profiles` | Per-skill current proficiency (`0–100`), target proficiency, weighted gap, priority improvement skills | Rule-based competency gap indicator independent of ML probability |

---

## 2. Authentic Decision Tree Explainability Layers (`python-ml-service/`)

All XAI outputs are extracted directly from the active (or versioned) serialized `joblib` scikit-learn `Pipeline` in `python-ml-service/app/services/explainability_service.py`:

1. **Global Feature Importance (`GET /api/v1/ml/models/active/feature-importance`, `GET /api/v1/ml/models/{version}/feature-importance`)**
   - Reads `classifier.feature_importances_` (Gini impurity reduction) aligned against `APPROVED_FEATURE_COLUMNS`.
   - Always reports **all 6 approved skills** (`Python`, `OOPs`, `Data Structures`, `Algorithms`, `SQL`, `Web Development`), including `0.0%` skills when shallow trees omit a feature.
   - Explicitly states that global importance characterizes overall tree splits across the training cohort and is **not** causal proof for an individual student.

2. **Individual Decision Path & Leaf Breakdown (`POST /api/v1/ml/explain`, `POST /api/v1/ml/explain/decision-path`)**
   - Applies the exact `SimpleImputer` transform on the 6-skill pandas `DataFrame` column schema.
   - Walks `classifier.decision_path(X_trans)` and `classifier.apply(X_trans)` to extract each split node (`node_id`, `depth`, `feature_key`, `skill_name`, student's numeric value, real `tree_.threshold[node_id]`, `<=` / `>`, `left` / `right` branch taken, `n_node_samples`).
   - Summarizes the terminal leaf (`leaf_node_id`, `leaf_sample_count`, `leaf_weighted_samples`, `class_probabilities`, `class_sample_weights`).

3. **Optional `shap.TreeExplainer` Layer (`POST /api/v1/ml/explain/shap`)**
   - Attempts local additive Shapley contributions via `shap.TreeExplainer(classifier)` (`shap==0.51.0`).
   - Enforces a numerical additivity check (`|base_value + sum(shap_values) - predict_proba[class]| <= 1e-3`).
   - If `shap` is unavailable, incompatible, or fails additivity verification, returns `shap_explanation.status = "UNAVAILABLE"` cleanly while keeping Decision Tree path and global feature importance 100% functional.

4. **Strict Integrity & Evidence Guards**
   - Returns `MODEL_NOT_READY` honestly when no validated non-synthetic model is active.
   - Returns `INSUFFICIENT_SKILL_EVIDENCE` when any of the 6 approved skills lacks finalized assessment evidence (`allow_imputation = false` default).
   - Preserves historical explanations under their exact originating `model_version` (`GET /api/v1/ml/explanations/{prediction_id}` and Supabase `ml_prediction_explanations`), never silently regenerating old records with newer models.

---

## 3. Express Orchestration, Career Mapping & Personalized Guidance

In `server/routes/mlRoutes.ts` and `server/services/xaiGuidanceService.ts`:

- **Authoritative Server Feature Derivation**: Student 6-skill inputs are computed strictly on the Express backend via `SkillGapService.getStudentSkillAnalysis(req.profile.id)`. Client-supplied scores are ignored.
- **Strict Career Label Mapping**: `XaiGuidanceService.mapModelLabelsToCareerProfiles` matches model class codes against SQLite `career_profiles.career_code` by exact equality only. Unmapped classes are flagged cleanly (`unmapped` / `partially_supported`) without guessing.
- **Personalized Learning Guidance**:
  - When a predicted career maps to an active `career_profiles` row, Express computes the Phase 6 gap snapshot against that career.
  - Gaps in **Data Structures (`SKILL_03`)** or **Algorithms (`SKILL_04`)** link directly to published Phase 7 `/student/algorithm-learning` topics; other skill gaps link to `/student/learning-roadmap` or `/student/skill-analysis`.
- **Optional Grounded Gemini Plain-Language Summary**:
  - Only runs if `GEMINI_API_KEY` is configured on Express.
  - Receives strictly verified, already-computed XAI JSON (prediction, thresholds, leaf outcome, global importance, Phase 6 gap topics) and translates it into 2–3 readable sentences.
  - If `GEMINI_API_KEY` is missing or the API fails, deterministic XAI outputs succeed cleanly with `plain_language_source = "none"`.

---

## 4. Database Persistence & Security (`server/database/migrations/001_initial_sqlite_schema.sql`)

Applied automatically via `npm run db:init` or Express startup:

- **`ml_predictions`**: Stores immutable student prediction snapshots (`external_prediction_id`, `student_id`, `model_version`, `career_profile_id`, `predicted_career_code`, `career_mapping_status`, `feature_vector_used`, `model_output_scores`, `ranked_predictions`).
- **`ml_prediction_explanations`**: Stores bound XAI artifacts (`decision_path`, `leaf_explanation`, `global_feature_importance`, `shap_explanation`, `plain_language_summary`, `career_gap_snapshot`, `recommended_learning_topics`).
- **Server-Side Ownership Enforcement**:
  - Browsers cannot query SQLite directly; Express serves `ml_predictions` and `ml_prediction_explanations` strictly to the authenticated student via `requireAuth` and `assertExplanationOwnership` (`403 FORBIDDEN` on cross-student access).

---

## 5. Known Limitations & Ethical Safeguards

- Decision Trees partition skill features with axis-aligned step thresholds; small training cohorts may yield zero Gini importance for unused features or sharp threshold sensitivity near split boundaries.
- Global feature importance describes overall training-set splits and never explains causality for an individual student.
- Neither ML output probabilities nor Phase 6 skill-gap indicators constitute hiring guarantees, salary forecasts, or deterministic career locks.
