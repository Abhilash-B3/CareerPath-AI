import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getDb, nowIso } from './connection';

export interface MigrationRecord {
  version: string;
  filename: string;
  checksum: string;
  applied_at: string;
}

export interface MigrationRunResult {
  applied: MigrationRecord[];
  skipped: string[];
  totalAppliedCount: number;
}

function resolveMigrationsDir(customDir?: string): string {
  if (customDir) return customDir;
  return path.resolve(process.cwd(), 'server', 'database', 'migrations');
}

function extractVersion(filename: string): string {
  const match = filename.match(/^(\d+)_/);
  return match ? match[1] : filename;
}

function ensureMigrationsTable(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
}

export function getAppliedMigrations(): MigrationRecord[] {
  ensureMigrationsTable();
  const db = getDb();
  return db
    .prepare('SELECT version, filename, checksum, applied_at FROM schema_migrations ORDER BY version ASC')
    .all() as MigrationRecord[];
}

export function runPendingMigrations(customDir?: string): MigrationRunResult {
  const migrationsDir = resolveMigrationsDir(customDir);
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`SQLite migrations directory not found: ${migrationsDir}`);
  }

  const db = getDb();
  ensureMigrationsTable();

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const appliedMap = new Map<string, MigrationRecord>();
  for (const row of getAppliedMigrations()) {
    appliedMap.set(row.version, row);
  }

  const insertStmt = db.prepare(
    'INSERT INTO schema_migrations (version, filename, checksum, applied_at) VALUES (?, ?, ?, ?)'
  );

  const newlyApplied: MigrationRecord[] = [];
  const skipped: string[] = [];

  for (const filename of files) {
    const version = extractVersion(filename);
    const fullPath = path.join(migrationsDir, filename);
    const sql = fs.readFileSync(fullPath, 'utf8');
    const checksum = crypto.createHash('sha256').update(sql).digest('hex');

    const existing = appliedMap.get(version);
    if (existing) {
      if (existing.checksum !== checksum) {
        throw new Error(
          `Migration checksum mismatch for ${filename} (version ${version}). Existing=${existing.checksum}, Current=${checksum}.`
        );
      }
      skipped.push(filename);
      continue;
    }

    const appliedAt = nowIso();
    const runOne = db.transaction(() => {
      db.exec(sql);
      insertStmt.run(version, filename, checksum, appliedAt);
    });

    try {
      runOne();
      const record: MigrationRecord = {
        version,
        filename,
        checksum,
        applied_at: appliedAt,
      };
      newlyApplied.push(record);
    } catch (err: any) {
      throw new Error(`Migration failed [${filename}]: ${err?.message || String(err)}`);
    }
  }

  const totalRow = db
    .prepare('SELECT COUNT(*) as cnt FROM schema_migrations')
    .get() as { cnt: number };

  return {
    applied: newlyApplied,
    skipped,
    totalAppliedCount: totalRow.cnt,
  };
}

export function initializeDatabase(customDir?: string): MigrationRunResult {
  getDb();
  return runPendingMigrations(customDir);
}
