# CareerPath AI — Python ML Microservice (Phase 8)

Independent FastAPI + scikit-learn microservice providing Decision Tree career classification across the **6 strictly approved skills** (`python_score`, `oops_score`, `data_structures_score`, `algorithms_score`, `sql_score`, `web_development_score` on a `0–100` scale, schema `v1.0.0`).

## Architecture Role
- **Express (`server.ts`)** remains the primary web/API backend and orchestrates student skill proficiency retrieval from Phase 6 `SkillGapService`.
- **Python ML Service (`app.main:app`)** executes dataset validation, scikit-learn `Pipeline(SimpleImputer + DecisionTreeClassifier)` training, `DummyClassifier` baseline benchmarking, `joblib` artifact persistence, and inference.
- Communication is server-to-server over HTTP authenticated via `Authorization: Bearer <ML_SERVICE_API_TOKEN>`.

## Honest Initial State
No genuine labeled career-outcome dataset ships with the repository. Until an administrator supplies an authorized dataset meeting sufficiency rules, the service boots cleanly in `MODEL_NOT_READY` / `NOT_CONFIGURED` state and refuses to serve fabricated predictions.

## Local Setup & Commands
```bash
cd python-ml-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # set ML_SERVICE_API_TOKEN

# Run automated pytest suite
pytest -v

# Start FastAPI server (port 8001)
uvicorn app.main:app --host 0.0.0.0 --port 8001
```
