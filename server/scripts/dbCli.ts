import dotenv from 'dotenv';
dotenv.config();

import {
  closeDb,
  createBackup,
  getDatabaseStatus,
  listBackups,
  restoreBackup,
} from '../database/connection';
import { initializeDatabase, runPendingMigrations } from '../database/migrationRunner';

async function main() {
  const command = (process.argv[2] || 'status').toLowerCase();
  const arg = process.argv[3];

  try {
    switch (command) {
      case 'init': {
        const result = initializeDatabase();
        const status = getDatabaseStatus();
        console.log(
          JSON.stringify(
            {
              action: 'db:init',
              appliedCount: result.applied.length,
              skippedCount: result.skipped.length,
              totalMigrations: result.totalAppliedCount,
              filePath: status.filePath,
              tablesCount: status.tablesCount,
            },
            null,
            2
          )
        );
        break;
      }

      case 'migrate': {
        const result = runPendingMigrations();
        console.log(
          JSON.stringify(
            {
              action: 'db:migrate',
              newlyApplied: result.applied.map((m) => m.filename),
              skipped: result.skipped,
              totalApplied: result.totalAppliedCount,
            },
            null,
            2
          )
        );
        break;
      }

      case 'status': {
        const status = getDatabaseStatus();
        const backups = listBackups().slice(0, 5);
        console.log(JSON.stringify({ ...status, recentBackups: backups }, null, 2));
        break;
      }

      case 'backup': {
        initializeDatabase();
        const backup = await createBackup(arg || 'cli');
        console.log(JSON.stringify({ action: 'db:backup', backup }, null, 2));
        break;
      }

      case 'restore': {
        if (!arg) {
          console.error('Usage: tsx server/scripts/dbCli.ts restore <backup-filename-or-path>');
          process.exit(1);
        }
        const restored = await restoreBackup(arg);
        const migResult = runPendingMigrations();
        console.log(
          JSON.stringify(
            {
              action: 'db:restore',
              restored,
              postRestoreMigrationsApplied: migResult.applied.map((m) => m.filename),
            },
            null,
            2
          )
        );
        break;
      }

      default:
        console.error(`Unknown db command: "${command}". Supported: init | migrate | status | backup | restore`);
        process.exit(1);
    }
  } finally {
    closeDb();
  }
}

main().catch((err) => {
  console.error('[CareerPath AI DB CLI Error]', err?.message || err);
  closeDb();
  process.exit(1);
});
