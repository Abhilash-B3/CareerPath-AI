# Archived Legacy Supabase & PostgreSQL Migrations

This directory preserves the historical Phase 2–10 PostgreSQL/Supabase SQL migration files (`001` through `011`) for academic architecture comparison and reference only.

**Runtime Notice**:
CareerPath AI now executes **100% locally on SQLite** (`./data/careerpath.db`) using the active relational migrations under `/server/database/migrations/`:
- `001_initial_sqlite_schema.sql`
- `002_seed_master_data.sql`

No Supabase client, PostgreSQL server, or cloud database connection is used at runtime.
