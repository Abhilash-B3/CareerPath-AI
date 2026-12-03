import { Router, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware';
import { AuthenticatedRequest } from '../types/auth';
import { SystemSettingsService } from '../services/systemSettingsService';
import { AuthService } from '../services/authService';
import { createBackup, getDatabaseStatus, listBackups, restoreBackup } from '../database/connection';
import { DatabaseError } from '../utils/databaseErrors';

export const adminSystemRouter = Router();

/**
 * GET /api/admin/settings
 * Returns all non-secret platform settings and sanitized runtime environment summary.
 */
adminSystemRouter.get(
  '/admin/settings',
  requireAuth,
  requireAdmin,
  (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const config = SystemSettingsService.getEffectiveRuntimeConfig();
      const items = SystemSettingsService.getAllSettings();
      res.json({
        success: true,
        data: {
          ...config,
          items,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/admin/settings
 * Updates non-secret configurable platform settings. Rejects API keys/secrets/passwords.
 */
adminSystemRouter.put(
  '/admin/settings',
  requireAuth,
  requireAdmin,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const payload = req.body?.settings && typeof req.body.settings === 'object' ? req.body.settings : req.body;
      const updated = SystemSettingsService.updateSettings(req.profile!.id, payload, req.ip);
      const effective = SystemSettingsService.getEffectiveRuntimeConfig();

      res.json({
        success: true,
        message: 'Platform settings saved successfully.',
        data: {
          ...effective,
          items: updated,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/database/status
 * Returns live local SQLite file path, size, journal mode, PRAGMAs, migration count, and backup count.
 */
adminSystemRouter.get(
  '/admin/database/status',
  requireAuth,
  requireAdmin,
  (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const status = getDatabaseStatus();
      res.json({
        success: true,
        data: status,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/database/backups
 * Lists existing local SQLite backup snapshots.
 */
adminSystemRouter.get(
  '/admin/database/backups',
  requireAuth,
  requireAdmin,
  (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const backups = listBackups();
      res.json({
        success: true,
        count: backups.length,
        data: backups,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/admin/database/backup
 * Creates an online WAL-safe SQLite backup snapshot in the local backup directory.
 */
adminSystemRouter.post(
  '/admin/database/backup',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'admin-manual';
      const backup = await createBackup(reason);

      AuthService.logAudit(
        req.profile!.id,
        'database.backup_created',
        'database',
        backup.filename,
        { sizeBytes: backup.sizeBytes, reason },
        req.ip
      );

      res.status(201).json({
        success: true,
        message: 'Local SQLite backup snapshot created successfully.',
        data: backup,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/admin/database/restore
 * Validates a backup snapshot, takes a pre-restore safety backup, restores active SQLite file,
 * and reopens the database connection cleanly.
 */
adminSystemRouter.post(
  '/admin/database/restore',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const filename = typeof req.body?.filename === 'string' ? req.body.filename.trim() : '';
      if (!filename) {
        throw new DatabaseError('Backup filename is required for restore.', 400, 'VALIDATION_ERROR');
      }

      const result = await restoreBackup(filename);

      AuthService.logAudit(
        req.profile!.id,
        'database.restored',
        'database',
        result.restoredFrom,
        { safetyBackup: result.safetyBackup.filename },
        req.ip
      );

      res.json({
        success: true,
        message: `Database restored cleanly from ${result.restoredFrom}. Pre-restore safety snapshot saved as ${result.safetyBackup.filename}.`,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      if (err instanceof DatabaseError) {
        next(err);
        return;
      }
      next(new DatabaseError(err?.message || 'Database restore failed.', 400, 'RESTORE_FAILED'));
    }
  }
);

/**
 * GET /api/admin/audit-logs
 * Lists recent local authentication and administrative security audit logs.
 */
adminSystemRouter.get(
  '/admin/audit-logs',
  requireAuth,
  requireAdmin,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const rawLimit = Number(req.query.limit || 40);
      const logs = SystemSettingsService.listAuditLogs(Number.isFinite(rawLimit) ? rawLimit : 40);
      res.json({
        success: true,
        count: logs.length,
        data: logs,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);
