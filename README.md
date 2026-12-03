# CareerPath AI — Self-Contained Local Full-Stack Platform

CareerPath AI is a standardized 6-skill engineering diagnostic, Algorithm Learning CMS, Decision Tree ML career classification, Explainable AI (SHAP + decision-path trace), and personalized learning roadmap platform running **100% locally on SQLite** without Docker, cloud databases, or external auth services.

---

## Core Architecture

1. **Frontend Client (`src/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Recharts, Lucide React.
   - Communicates exclusively with Express (`/api/*`) using `HttpOnly` session cookies (`cp_session`) and CSRF double-submit verification (`X-CSRF-Token`).
   - Zero database credentials, API keys, or ML tokens exist in frontend bundles.
2. **Primary Backend & Unified Server (`server.ts`, `server/`)**: Node.js 20+, Express, TypeScript (`tsx`).
   - Stores all relational state locally in **SQLite (WAL mode)** at `./data/careerpath.db` via `better-sqlite3`.
   - Implements local `crypto.scryptSync` password hashing, server-tracked opaque sessions, CSRF protection, sliding-window rate limiting, HTTP security headers, deterministic assessment grading, optional server-side Google Gemini drafting (`@google/genai`), and authenticated server-to-server ML proxy requests.
3. **Python ML & Explainability Microservice (`python-ml-service/`)**: Python 3.11+, FastAPI, scikit-learn, pandas, NumPy, SHAP, joblib.
   - Isolated on `127.0.0.1:8001` behind `Authorization: Bearer <ML_SERVICE_API_TOKEN>`.

---

## Strict Six-Skill Assessment Boundary

All question banks, assessments, ML feature vectors (`v1.0.0`), career profiles, and skill-gap diagnostics enforce strictly these six approved skills:
1. `SKILL_01` — Python
2. `SKILL_02` — OOPs
3. `SKILL_03` — Data Structures
4. `SKILL_04` — Algorithms
5. `SKILL_05` — SQL
6. `SKILL_06` — Web Development

Assessments draw **8 to 10 approved active questions per skill** (**48 to 60 total**). Algorithm Learning curriculum topics map strictly to Data Structures (`SKILL_03`) and Algorithms (`SKILL_04`).

---

## Quick Start (Windows / Linux / macOS)

### Windows Single-Click Launch
Double-click `start-careerpath.bat` in the project root, or run it from Command Prompt.

### Manual Terminal Setup
1. **Install Node dependencies & configure environment**:
   ```bash
   npm install
   cp .env.example .env
   ```
   Edit `.env` to set your `ML_SERVICE_API_TOKEN` (and optional `GEMINI_API_KEY`).

2. **Initialize the local SQLite database & seed master data**:
   ```bash
   npm run db:init
   npm run db:status
   ```

3. **Bootstrap the initial Administrator account (zero hardcoded passwords)**:
   ```bash
   npm run admin:bootstrap -- --email admin@institution.edu --name "Faculty Administrator" --password "YourStrongPassword123!"
   ```
   *(Or pass `--interactive` for interactive prompts.)*

4. **Set up and start the Python FastAPI ML Service (port 8001)**:
   ```bash
   cd python-ml-service
   python3 -m venv .venv
   # Linux/macOS: source .venv/bin/activate
   # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   cp .env.example .env   # match ML_SERVICE_API_TOKEN with root .env
   uvicorn app.main:app --host 127.0.0.1 --port 8001
   ```

5. **Start the CareerPath AI Web Server (port 3000)**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Database & Administration CLI Commands

| Command | Purpose |
| :--- | :--- |
| `npm run db:init` | Creates `./data/careerpath.db`, applies SQLite migrations `001`–`002`, and verifies master seeds. |
| `npm run db:migrate` | Applies any pending SQL migrations in `server/database/migrations/`. |
| `npm run db:status` | Reports SQLite WAL status, table counts, and applied migration history. |
| `npm run db:backup` | Creates an online SQLite backup snapshot in `./data/backups/`. |
| `npm run db:restore -- <filename>` | Validates and restores a local SQLite snapshot safely. |
| `npm run admin:bootstrap` | Creates or promotes an institutional administrator securely via CLI. |
| `npm test` | Runs the automated SQLite, auth, RBAC, assessment, and analytics integration test suite. |
| `npm run lint` | Runs `tsc --noEmit` across frontend and backend TypeScript sources. |
| `npm run build` | Builds the production Vite bundle into `dist/`. |
