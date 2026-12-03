import { getDb, nowIso, parseJsonSafe } from '../database/connection';
import { serverEnv } from '../config/env';
import { DatabaseError } from '../utils/databaseErrors';
import { AuthService } from './authService';

export interface SystemSettingItem {
  key: string;
  value: string;
  description: string | null;
  updated_by: string | null;
  updated_at: string;
}

const SECRET_KEY_PATTERN = /api_?key|secret|token|password|credential|private|service_role/i;

const SETTING_VALIDATORS: Record<string, (val: string) => void> = {
  platform_mode: (val) => {
    if (val !== 'local_sqlite') {
      throw new DatabaseError('platform_mode must remain "local_sqlite" in local standalone mode.', 400, 'VALIDATION_ERROR');
    }
  },
  default_assessment_duration_minutes: (val) => {
    const n = Number(val);
    if (!Number.isInteger(n) || n < 30 || n > 180) {
      throw new DatabaseError('default_assessment_duration_minutes must be an integer between 30 and 180.', 400, 'VALIDATION_ERROR');
    }
  },
  default_passing_percentage: (val) => {
    const n = Number(val);
    if (Number.isNaN(n) || n < 1 || n > 100) {
      throw new DatabaseError('default_passing_percentage must be a number between 1 and 100.', 400, 'VALIDATION_ERROR');
    }
  },
  question_cooldown_days: (val) => {
    const n = Number(val);
    if (!Number.isInteger(n) || n < 1 || n > 365) {
      throw new DatabaseError('question_cooldown_days must be an integer between 1 and 365.', 400, 'VALIDATION_ERROR');
    }
  },
  recent_attempts_exclusion_count: (val) => {
    const n = Number(val);
    if (!Number.isInteger(n) || n < 0 || n > 20) {
      throw new DatabaseError('recent_attempts_exclusion_count must be an integer between 0 and 20.', 400, 'VALIDATION_ERROR');
    }
  },
  gemini_model: (val) => {
    if (!val.trim() || val.trim().length > 80) {
      throw new DatabaseError('gemini_model must be a non-empty model identifier.', 400, 'VALIDATION_ERROR');
    }
  },
  ml_explanation_default_mode: (val) => {
    if (!['shap_with_tree_path', 'tree_path_only'].includes(val.trim())) {
      throw new DatabaseError(
        'ml_explanation_default_mode must be "shap_with_tree_path" or "tree_path_only".',
        400,
        'VALIDATION_ERROR'
      );
    }
  },
  ml_service_url: (val) => {
    if (!val.trim()) return;
    let parsed: URL;
    try {
      parsed = new URL(val.trim());
    } catch {
      throw new DatabaseError('ml_service_url must be a valid HTTP/HTTPS URL.', 400, 'VALIDATION_ERROR');
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new DatabaseError('ml_service_url must use http or https.', 400, 'VALIDATION_ERROR');
    }
  },
};

export class SystemSettingsService {
  static getAllSettings(): SystemSettingItem[] {
    const db = getDb();
    const rows = db
      .prepare('SELECT key, value, description, updated_by, updated_at FROM system_settings ORDER BY key ASC')
      .all() as SystemSettingItem[];
    return rows;
  }

  static getSettingsMap(): Record<string, string> {
    const rows = this.getAllSettings();
    const map: Record<string, string> = {};
    for (const r of rows) {
      if (!SECRET_KEY_PATTERN.test(r.key)) {
        map[r.key] = r.value;
      }
    }
    return map;
  }

  static getSettingValue(key: string, fallback = ''): string {
    if (SECRET_KEY_PATTERN.test(key)) return fallback;
    try {
      const db = getDb();
      const row = db
        .prepare('SELECT value FROM system_settings WHERE key = ?')
        .get(key) as { value: string } | undefined;
      if (row && row.value !== undefined && row.value !== null && row.value !== '') {
        return row.value;
      }
      return fallback;
    } catch {
      return fallback;
    }
  }

  static getNumericSetting(key: string, fallback: number): number {
    const raw = this.getSettingValue(key, String(fallback));
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  static updateSettings(
    adminUserId: string,
    updates: Record<string, unknown>,
    ipAddress?: string
  ): SystemSettingItem[] {
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      throw new DatabaseError('Settings payload must be a JSON object.', 400, 'VALIDATION_ERROR');
    }

    const entries = Object.entries(updates);
    if (entries.length === 0) {
      throw new DatabaseError('No settings provided to update.', 400, 'VALIDATION_ERROR');
    }

    const allowedKeys = new Set(Object.keys(SETTING_VALIDATORS));
    for (const [key, rawVal] of entries) {
      if (SECRET_KEY_PATTERN.test(key)) {
        throw new DatabaseError(
          `Setting "${key}" is prohibited in system_settings. Secrets must be provided exclusively via server environment variables.`,
          400,
          'SECRET_IN_SETTINGS_FORBIDDEN'
        );
      }
      if (!allowedKeys.has(key)) {
        throw new DatabaseError(
          `Unsupported system setting key "${key}".`,
          400,
          'UNSUPPORTED_SETTING_KEY'
        );
      }
      const strVal = String(rawVal ?? '').trim();
      SETTING_VALIDATORS[key](strVal);
    }

    const db = getDb();
    const now = nowIso();
    const upsertStmt = db.prepare(`
      INSERT INTO system_settings (key, value, updated_by, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (key) DO UPDATE SET
        value = excluded.value,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
    `);

    const applyTx = db.transaction(() => {
      for (const [key, rawVal] of entries) {
        upsertStmt.run(key, String(rawVal ?? '').trim(), adminUserId, now);
      }
    });
    applyTx();

    AuthService.logAudit(
      adminUserId,
      'system_settings.updated',
      'system_settings',
      'global',
      { keys: entries.map(([k]) => k) },
      ipAddress
    );

    return this.getAllSettings();
  }

  static getEffectiveRuntimeConfig() {
    const settings = this.getSettingsMap();
    const mlOverride = (settings.ml_service_url || '').trim();
    return {
      settings,
      environmentSummary: {
        databaseMode: 'local_sqlite',
        mlServiceUrl: (mlOverride || serverEnv.ML_SERVICE_URL || '').replace(/\/+$/, ''),
        mlTokenConfigured: Boolean(serverEnv.ML_SERVICE_API_TOKEN),
        geminiApiKeyConfigured: Boolean(serverEnv.GEMINI_API_KEY),
        sessionTtlHours: serverEnv.SESSION_TTL_HOURS,
      },
    };
  }

  static listAuditLogs(limit = 40) {
    const db = getDb();
    const clamped = Math.min(200, Math.max(1, limit));
    const rows = db
      .prepare(
        `SELECT a.id, a.actor_user_id, a.action, a.entity_type, a.entity_id, a.details_json, a.ip_address, a.created_at,
                p.full_name as actor_name, p.email as actor_email, p.role as actor_role
         FROM audit_logs a
         LEFT JOIN profiles p ON p.id = a.actor_user_id
         ORDER BY a.created_at DESC
         LIMIT ?`
      )
      .all(clamped) as any[];

    return rows.map((r) => ({
      id: r.id,
      actor_user_id: r.actor_user_id,
      actor_name: r.actor_name || null,
      actor_email: r.actor_email || null,
      actor_role: r.actor_role || null,
      action: r.action,
      entity_type: r.entity_type,
      entity_id: r.entity_id,
      details: parseJsonSafe<Record<string, unknown>>(r.details_json, {}),
      ip_address: r.ip_address,
      created_at: r.created_at,
    }));
  }
}
