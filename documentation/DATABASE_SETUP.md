# CareerPath AI — Database Setup & Execution Guide
## Local SQLite Database (WAL Mode)

CareerPath AI stores all persistent state locally in a single SQLite file (`./data/careerpath.db` by default) managed by `better-sqlite3`. No cloud PostgreSQL instance, Docker container, or external database server is required.

---

### 1. Environment Configuration

Copy `.env.example` to `.env` and review the local storage paths:

```bash
DATABASE_PATH="./data/careerpath.db"
BACKUP_DIR="./data/backups"
SESSION_SECRET=""        # Optional 32+ char hex secret; random secret generated when blank
SESSION_TTL_HOURS=168
PORT=3000
APP_URL="http://localhost:3000"
```

---

### 2. SQLite Migrations (`server/database/migrations/`)

| Order | Migration Script | Purpose |
| :--- | :--- | :--- |
| **001** | `server/database/migrations/001_initial_sqlite_schema.sql` | Creates all relational tables, foreign keys, CHECK constraints, triggers (`re_review_on_question_edit`, timestamp triggers), and indexes for Auth/Sessions, Question Bank, Assessments, Comparisons/Career Profiles, Algorithm Learning, ML Registry/XAI, Learning Roadmaps, System Settings, and Audit Logs. |
| **002** | `server/database/migrations/002_seed_master_data.sql` | Idempotently seeds the 6 approved skills, 36 curriculum topics, `assessment_skill_config` (8–10 quotas), 4 default career reference profiles + 24 requirements, and 21 curated DS/Algo learning topics + 36 exercises. |

Migrations run automatically at Express startup (`initializeDatabase()`) or manually via CLI:

```bash
npm run db:init
npm run db:status
```

---

### 3. Backup & Restore

Online consistent backups use SQLite's native `.backup()` API:

```bash
# Create timestamped snapshot in ./data/backups/
npm run db:backup

# Restore from a snapshot filename (creates pre-restore safety backup)
npm run db:restore -- careerpath-backup-YYYY-MM-DDTHH-MM-SS.db
```

Administrators can also create and restore backups directly inside the web UI at `/admin/settings`.

---

### 4. Verifying Database & API Endpoints

```bash
npm test
curl http://localhost:3000/api/health
curl http://localhost:3000/api/skills
curl http://localhost:3000/api/assessment-config
```
