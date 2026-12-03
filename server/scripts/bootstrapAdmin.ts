import dotenv from 'dotenv';
dotenv.config();

import { closeDb, generateUuid, getDb, nowIso } from '../database/connection';
import { initializeDatabase } from '../database/migrationRunner';
import { hashPassword, validateEmailFormat, validatePasswordStrength } from '../utils/cryptoAuth';

function readArg(flag: string): string | undefined {
  const prefix = `--${flag}=`;
  const eqMatch = process.argv.find((a) => a.startsWith(prefix));
  if (eqMatch) {
    return eqMatch.slice(prefix.length).trim();
  }
  const flagIndex = process.argv.indexOf(`--${flag}`);
  if (flagIndex !== -1 && flagIndex + 1 < process.argv.length) {
    const nextVal = process.argv[flagIndex + 1];
    if (nextVal && !nextVal.startsWith('--')) {
      return nextVal.trim();
    }
  }
  return undefined;
}

async function main() {
  const email = (readArg('email') || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = readArg('password') || process.env.ADMIN_PASSWORD || '';
  const fullName = (readArg('name') || process.env.ADMIN_FULL_NAME || 'System Administrator').trim();

  if (!validateEmailFormat(email)) {
    console.error(
      'ERROR: Valid admin email required. Set ADMIN_EMAIL environment variable or pass --email=admin@example.edu'
    );
    process.exit(1);
  }

  const pwError = validatePasswordStrength(password);
  if (pwError) {
    console.error(`ERROR: Invalid ADMIN_PASSWORD — ${pwError}`);
    process.exit(1);
  }

  if (fullName.length < 2) {
    console.error('ERROR: ADMIN_FULL_NAME must be at least 2 characters.');
    process.exit(1);
  }

  try {
    initializeDatabase();
    const db = getDb();
    const { hash, salt } = hashPassword(password);
    const now = nowIso();

    const existing = db
      .prepare('SELECT id, role FROM profiles WHERE LOWER(email) = LOWER(?)')
      .get(email) as { id: string; role: string } | undefined;

    let adminId: string;
    let mode: 'created' | 'updated_promoted';

    if (existing) {
      adminId = existing.id;
      db.prepare(
        `UPDATE profiles
         SET full_name = ?,
             password_hash = ?,
             password_salt = ?,
             role = 'admin',
             is_active = 1,
             updated_at = ?
         WHERE id = ?`
      ).run(fullName, hash, salt, now, adminId);
      mode = 'updated_promoted';
    } else {
      adminId = generateUuid();
      db.prepare(
        `INSERT INTO profiles (
          id, full_name, email, password_hash, password_salt, role, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'admin', 1, ?, ?)`
      ).run(adminId, fullName, email, hash, salt, now, now);
      mode = 'created';
    }

    db.prepare(
      `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
       VALUES (?, ?, 'admin_bootstrapped', 'profile', ?, ?, ?)`
    ).run(
      generateUuid(),
      adminId,
      adminId,
      JSON.stringify({ email, mode }),
      now
    );

    console.log(
      JSON.stringify(
        {
          success: true,
          mode,
          adminId,
          email,
          fullName,
          role: 'admin',
        },
        null,
        2
      )
    );
  } finally {
    closeDb();
  }
}

main().catch((err) => {
  console.error('[CareerPath AI Admin Bootstrap Error]', err?.message || err);
  closeDb();
  process.exit(1);
});
