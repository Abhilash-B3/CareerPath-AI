import { getDatabaseStatus } from '../database/connection';

export interface DatabaseHealthStatus {
  connected: boolean;
  provider: string;
  status: 'operational' | 'pending_configuration' | 'unavailable';
  message: string;
  latencyMs?: number;
  tablesVerified?: number;
  filePath?: string;
  fileSizeBytes?: number;
  journalMode?: string;
  foreignKeysEnabled?: boolean;
  integrityCheck?: string;
  migrationCount?: number;
  lastMigrationVersion?: string | null;
  backupCount?: number;
  timestamp: string;
}

/**
 * Performs an actual lightweight SQLite query and PRAGMA health check.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealthStatus> {
  const startTime = Date.now();
  const statusInfo = getDatabaseStatus();
  const latencyMs = Date.now() - startTime;

  return {
    connected: statusInfo.connected,
    provider: statusInfo.provider,
    status: statusInfo.connected ? 'operational' : 'unavailable',
    message: statusInfo.message,
    latencyMs,
    tablesVerified: statusInfo.tablesCount,
    filePath: statusInfo.filePath,
    fileSizeBytes: statusInfo.fileSizeBytes,
    journalMode: statusInfo.journalMode,
    foreignKeysEnabled: statusInfo.foreignKeysEnabled,
    integrityCheck: statusInfo.integrityCheck,
    migrationCount: statusInfo.migrationCount,
    lastMigrationVersion: statusInfo.lastMigrationVersion,
    backupCount: statusInfo.backupCount,
    timestamp: statusInfo.timestamp,
  };
}
