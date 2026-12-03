import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { serverEnv } from '../config/env';

let dbInstance: Database.Database | null = null;
let activeDbPath: string = serverEnv.DATABASE_PATH;

export interface BackupMetadata {
  filename: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
}

export interface DatabaseStatusInfo {
  connected: boolean;
  provider: string;
  status: 'operational' | 'unavailable';
  filePath: string;
  backupDir: string;
  fileSizeBytes: number;
  journalMode: string;
  foreignKeysEnabled: boolean;
  integrityCheck: string;
  migrationCount: number;
  lastMigrationVersion: string | null;
  lastMigrationFilename: string | null;
  tablesCount: number;
  backupCount: number;
  message: string;
  timestamp: string;
}

export function ensureDirectoryExists(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function generateUuid(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function toIntBool(val: boolean | number | null | undefined): number {
  return val ? 1 : 0;
}

export function intToBool(val: unknown): boolean {
  return val === true || val === 1 || val === '1';
}

export function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== 'string') return raw as T;
  if (!raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function toJsonString(val: unknown, fallback = '{}'): string {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

function configureConnection(db: Database.Database): void {
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');
}

export function setDatabasePathForRuntime(customPath: string): void {
  const resolved = path.isAbsolute(customPath)
    ? customPath
    : path.resolve(process.cwd(), customPath);
  if (dbInstance && activeDbPath !== resolved) {
    closeDb();
  }
  activeDbPath = resolved;
}

export function getActiveDatabasePath(): string {
  return activeDbPath;
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    ensureDirectoryExists(path.dirname(activeDbPath));
    dbInstance = new Database(activeDbPath);
    configureConnection(dbInstance);
  }
  return dbInstance;
}

export function closeDb(): void {
  if (dbInstance) {
    try {
      dbInstance.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      // Ignore checkpoint errors during shutdown/restore
    }
    dbInstance.close();
    dbInstance = null;
  }
}

export function reopenDb(): Database.Database {
  closeDb();
  return getDb();
}

export function listBackups(backupDir = serverEnv.BACKUP_DIR): BackupMetadata[] {
  if (!fs.existsSync(backupDir)) {
    return [];
  }

  const entries = fs.readdirSync(backupDir, { withFileTypes: true });
  const backups: BackupMetadata[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.db')) continue;
    const fullPath = path.join(backupDir, entry.name);
    const stat = fs.statSync(fullPath);
    backups.push({
      filename: entry.name,
      filePath: fullPath,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    });
  }

  backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return backups;
}

export async function createBackup(
  reason = 'manual',
  backupDir = serverEnv.BACKUP_DIR
): Promise<BackupMetadata> {
  ensureDirectoryExists(backupDir);
  const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 32) || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `careerpath-${safeReason}-${stamp}.db`;
  const targetPath = path.join(backupDir, filename);

  const db = getDb();
  await db.backup(targetPath);

  const stat = fs.statSync(targetPath);
  return {
    filename,
    filePath: targetPath,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
  };
}

export async function restoreBackup(
  backupFilenameOrPath: string,
  backupDir = serverEnv.BACKUP_DIR
): Promise<{
  restoredFrom: string;
  safetyBackup: BackupMetadata;
  restoredAt: string;
}> {
  const trimmed = (backupFilenameOrPath || '').trim();
  if (!trimmed) {
    throw new Error('Backup filename is required.');
  }

  let resolvedSource: string;
  if (path.isAbsolute(trimmed)) {
    resolvedSource = trimmed;
  } else {
    const cleanName = path.basename(trimmed);
    if (cleanName !== trimmed || cleanName.includes('..')) {
      throw new Error('Invalid backup filename. Path traversal is not permitted.');
    }
    resolvedSource = path.join(backupDir, cleanName);
  }

  if (!fs.existsSync(resolvedSource)) {
    throw new Error(`Backup file not found: ${path.basename(resolvedSource)}`);
  }

  // 1. Validate candidate backup file before touching active database
  const verifyDb = new Database(resolvedSource, { readonly: true, fileMustExist: true });
  try {
    const integrityRow = verifyDb.pragma('integrity_check', { simple: true }) as string;
    if (integrityRow !== 'ok') {
      throw new Error(`Backup integrity check failed: ${integrityRow}`);
    }
    const tables = verifyDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;
    const tableSet = new Set(tables.map((t) => t.name));
    for (const required of ['profiles', 'skills', 'assessments', 'schema_migrations']) {
      if (!tableSet.has(required)) {
        throw new Error(`Backup file is missing required schema table: ${required}`);
      }
    }
  } finally {
    verifyDb.close();
  }

  // 2. Create automatic safety backup of the current live database
  const safetyBackup = await createBackup('pre-restore', backupDir);

  // 3. Close active DB handle cleanly, remove WAL/SHM sidecars, copy backup over active DB
  const targetDbPath = getActiveDatabasePath();
  closeDb();

  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${targetDbPath}${suffix}`;
    if (fs.existsSync(sidecar)) {
      fs.unlinkSync(sidecar);
    }
  }

  fs.copyFileSync(resolvedSource, targetDbPath);

  // 4. Re-open singleton connection and verify
  const reopened = getDb();
  const postIntegrity = reopened.pragma('integrity_check', { simple: true }) as string;
  if (postIntegrity !== 'ok') {
    throw new Error(`Restored database failed post-restore integrity check: ${postIntegrity}`);
  }

  return {
    restoredFrom: path.basename(resolvedSource),
    safetyBackup,
    restoredAt: nowIso(),
  };
}

export function getDatabaseStatus(): DatabaseStatusInfo {
  const timestamp = nowIso();
  const dbPath = getActiveDatabasePath();
  try {
    const db = getDb();
    const journalMode = String(db.pragma('journal_mode', { simple: true }) || 'unknown');
    const fkVal = db.pragma('foreign_keys', { simple: true });
    const integrityCheck = String(db.pragma('quick_check', { simple: true }) || 'ok');

    const tables = db
      .prepare("SELECT COUNT(*) as cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .get() as { cnt: number };

    let migrationCount = 0;
    let lastMigrationVersion: string | null = null;
    let lastMigrationFilename: string | null = null;

    const hasMigrationsTable = db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'")
      .get();

    if (hasMigrationsTable) {
      const migRow = db
        .prepare('SELECT COUNT(*) as cnt FROM schema_migrations')
        .get() as { cnt: number };
      migrationCount = migRow.cnt;
      const lastRow = db
        .prepare('SELECT version, filename FROM schema_migrations ORDER BY version DESC LIMIT 1')
        .get() as { version: string; filename: string } | undefined;
      if (lastRow) {
        lastMigrationVersion = lastRow.version;
        lastMigrationFilename = lastRow.filename;
      }
    }

    const fileSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
    const backupCount = listBackups().length;

    return {
      connected: true,
      provider: 'SQLite (Local File)',
      status: 'operational',
      filePath: dbPath,
      backupDir: serverEnv.BACKUP_DIR,
      fileSizeBytes,
      journalMode,
      foreignKeysEnabled: fkVal === 1 || fkVal === true,
      integrityCheck,
      migrationCount,
      lastMigrationVersion,
      lastMigrationFilename,
      tablesCount: tables.cnt,
      backupCount,
      message: 'Local SQLite database operational with WAL mode and foreign key constraints enabled.',
      timestamp,
    };
  } catch (err: any) {
    return {
      connected: false,
      provider: 'SQLite (Local File)',
      status: 'unavailable',
      filePath: dbPath,
      backupDir: serverEnv.BACKUP_DIR,
      fileSizeBytes: 0,
      journalMode: 'unavailable',
      foreignKeysEnabled: false,
      integrityCheck: 'error',
      migrationCount: 0,
      lastMigrationVersion: null,
      lastMigrationFilename: null,
      tablesCount: 0,
      backupCount: 0,
      message: err?.message || 'SQLite database is unavailable.',
      timestamp,
    };
  }
}
