# CareerPath AI — Deployment and Local Production Readiness Guide

### 1. Self-Contained Architecture

1. **Frontend Client (`src/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Recharts, Lucide React.
2. **Primary Application Server (`server.ts`, `server/`)**: Node.js + Express listening on port `3000`, serving API endpoints + built frontend static files (`dist/` in production, Vite middleware in development).
3. **Database Engine (`server/database/`)**: Local SQLite in WAL mode (`./data/careerpath.db`) with automated migrations (`001_initial_sqlite_schema.sql`, `002_seed_master_data.sql`) and consistent `.backup()` snapshots (`./data/backups/`).
4. **Python ML & Explainability Microservice (`python-ml-service/`)**: Python 3.11 + FastAPI (`127.0.0.1:8001`) authenticated via `Authorization: Bearer <ML_SERVICE_API_TOKEN>`.

---

### 2. Startup Commands

#### Database & Admin Preparation
```bash
npm run db:init
npm run admin:bootstrap -- --email admin@institution.edu --name "Faculty Admin" --password "StrongPassword123!"
```

#### Python ML Service (`port 8001`)
```bash
cd python-ml-service
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

#### Express Web Application (`port 3000`)
```bash
# Development (Express + Vite middleware)
npm run dev

# Production (build static assets, then serve via Express)
npm run build
NODE_ENV=production npm start
```

---

### 3. Pre-Demonstration Verification Checklist

1. Run `npm test` — verifies SQLite migrations, seed invariants, scrypt auth, CSRF, RBAC, assessment grading, skill gaps, Algorithm Learning, XAI/roadmaps builders, and backup/restore.
2. Run `pytest` inside `python-ml-service/` — verifies Decision Tree pipeline, dataset sufficiency gates, SHAP & tree path trace XAI.
3. Run `npm run lint` and `npm run build` — verifies TypeScript and production bundle integrity.
4. Check `GET /api/health` — confirms `databaseConfigured: true` (`provider: "sqlite"`), ML connectivity, and Gemini readiness.
5. Seed/approve at least 8–10 active questions per skill before activating student exams, and train/activate a Decision Tree model on an authorized dataset in `/admin/ml-management`.
