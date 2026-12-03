import { serverEnv } from '../config/env';
import { generateUuid, getDb, intToBool, nowIso } from '../database/connection';
import {
  ProfileUpdatePayload,
  RegisterStudentPayload,
  SafeUserProfile,
  UserRole,
} from '../types/auth';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  validateEmailFormat,
  validatePasswordStrength,
  verifyPassword,
} from '../utils/cryptoAuth';
import { DatabaseError } from '../utils/databaseErrors';

interface DbProfileRow {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  role: UserRole;
  is_active: number;
  last_login_at: string | null;
  student_number: string | null;
  degree: string | null;
  branch: string | null;
  institution: string | null;
  graduation_year: number | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ValidatedSessionContext {
  sessionId: string;
  userId: string;
  csrfToken: string;
  expiresAt: string;
  profile: SafeUserProfile;
}

export interface LoginResult {
  rawSessionToken: string;
  csrfToken: string;
  expiresAt: string;
  profile: SafeUserProfile;
}

function mapSafeProfile(row: DbProfileRow): SafeUserProfile {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    is_active: intToBool(row.is_active),
    last_login_at: row.last_login_at,
    student_number: row.student_number,
    degree: row.degree,
    branch: row.branch,
    institution: row.institution,
    graduation_year: row.graduation_year,
    bio: row.bio,
    avatar_url: row.avatar_url,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function parseGraduationYear(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = typeof value === 'string' ? parseInt(value, 10) : Number(value);
  if (Number.isNaN(parsed) || parsed < 2020 || parsed > 2040) {
    throw new DatabaseError(
      'Validation Error: Graduation year must be between 2020 and 2040.',
      400
    );
  }
  return parsed;
}

function recordAudit(
  actorUserId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown>,
  ipAddress?: string
): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, details_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateUuid(),
      actorUserId,
      action,
      entityType,
      entityId,
      JSON.stringify(details),
      ipAddress || null,
      nowIso()
    );
  } catch {
    // Non-blocking audit insert failure
  }
}

export class AuthService {
  static logAudit(
    actorUserId: string | null,
    action: string,
    entityType: string,
    entityId: string | null,
    details: Record<string, unknown>,
    ipAddress?: string
  ): void {
    recordAudit(actorUserId, action, entityType, entityId, details, ipAddress);
  }

  /**
   * Registers a new student account locally.
   * STRICT SECURITY: Always enforces role = 'student'. Never trusts client role.
   */
  static async registerStudent(
    payload: RegisterStudentPayload,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<LoginResult> {
    const email = (payload.email || '').trim().toLowerCase();
    const fullName = (payload.fullName || '').trim();
    const password = payload.password || '';

    if (fullName.length < 2) {
      throw new DatabaseError('Full name must be at least 2 characters long.', 400);
    }
    if (!validateEmailFormat(email)) {
      throw new DatabaseError('Please provide a valid email address.', 400);
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      throw new DatabaseError(pwErr, 400);
    }

    const gradYear = parseGraduationYear(payload.graduationYear);
    const studentNumber = payload.studentId?.trim() || null;

    const db = getDb();
    const existingEmail = db
      .prepare('SELECT id FROM profiles WHERE LOWER(email) = LOWER(?)')
      .get(email);
    if (existingEmail) {
      throw new DatabaseError('An account with this email address already exists.', 409);
    }

    if (studentNumber) {
      const existingNumber = db
        .prepare('SELECT id FROM profiles WHERE student_number = ?')
        .get(studentNumber);
      if (existingNumber) {
        throw new DatabaseError(
          'A student with this University Roll / Student ID is already registered.',
          409
        );
      }
    }

    const { hash, salt } = hashPassword(password);
    const userId = generateUuid();
    const now = nowIso();

    db.prepare(
      `INSERT INTO profiles (
        id, full_name, email, password_hash, password_salt, role, is_active,
        student_number, degree, branch, institution, graduation_year, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'student', 1, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      fullName,
      email,
      hash,
      salt,
      studentNumber,
      payload.degree?.trim() || null,
      payload.branch?.trim() || null,
      payload.institution?.trim() || null,
      gradYear,
      now,
      now
    );

    recordAudit(
      userId,
      'student_registered',
      'profile',
      userId,
      { email, full_name: fullName },
      meta?.ipAddress
    );

    return this.createSessionForUser(userId, meta);
  }

  /**
   * Authenticates email + password via scrypt + constant-time verification and creates a session.
   */
  static async login(
    emailInput: string,
    password: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<LoginResult> {
    const email = (emailInput || '').trim().toLowerCase();
    if (!email || !password) {
      throw new DatabaseError('Email and password are required.', 400);
    }

    const db = getDb();
    const user = db
      .prepare('SELECT * FROM profiles WHERE LOWER(email) = LOWER(?)')
      .get(email) as DbProfileRow | undefined;

    if (!user || !verifyPassword(password, user.password_hash, user.password_salt)) {
      recordAudit(null, 'login_failed', 'profile', user?.id || null, { email }, meta?.ipAddress);
      throw new DatabaseError('Invalid email or password.', 401);
    }

    if (!intToBool(user.is_active)) {
      throw new DatabaseError(
        'This account is inactive. Please contact your institution administrator.',
        403
      );
    }

    const now = nowIso();
    db.prepare('UPDATE profiles SET last_login_at = ?, updated_at = ? WHERE id = ?').run(
      now,
      now,
      user.id
    );

    recordAudit(user.id, 'user_logged_in', 'profile', user.id, { role: user.role }, meta?.ipAddress);

    return this.createSessionForUser(user.id, meta);
  }

  static async createSessionForUser(
    userId: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): Promise<LoginResult> {
    const db = getDb();
    const profileRow = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId) as
      | DbProfileRow
      | undefined;

    if (!profileRow) {
      throw new DatabaseError('User account not found.', 404);
    }

    const rawSessionToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawSessionToken);
    const csrfToken = generateOpaqueToken(24);
    const nowMs = Date.now();
    const expiresAt = new Date(nowMs + serverEnv.SESSION_TTL_HOURS * 3600 * 1000).toISOString();

    db.prepare(
      `INSERT INTO sessions (id, user_id, token_hash, csrf_token, expires_at, ip_address, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateUuid(),
      userId,
      tokenHash,
      csrfToken,
      expiresAt,
      meta?.ipAddress || null,
      meta?.userAgent?.slice(0, 255) || null,
      new Date(nowMs).toISOString()
    );

    return {
      rawSessionToken,
      csrfToken,
      expiresAt,
      profile: mapSafeProfile(profileRow),
    };
  }

  /**
   * Validates an opaque session token against the server-side sessions table.
   */
  static validateSessionToken(rawSessionToken: string): ValidatedSessionContext | null {
    if (!rawSessionToken || rawSessionToken.length < 16) return null;
    const db = getDb();
    const tokenHash = hashToken(rawSessionToken);

    const row = db
      .prepare(
        `SELECT
           s.id AS session_id,
           s.user_id,
           s.csrf_token,
           s.expires_at,
           s.revoked_at,
           p.*
         FROM sessions s
         JOIN profiles p ON p.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash) as (DbProfileRow & {
        session_id: string;
        user_id: string;
        csrf_token: string;
        expires_at: string;
        revoked_at: string | null;
      }) | undefined;

    if (!row || row.revoked_at !== null || !intToBool(row.is_active)) {
      return null;
    }

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(nowIso(), row.session_id);
      return null;
    }

    return {
      sessionId: row.session_id,
      userId: row.user_id,
      csrfToken: row.csrf_token,
      expiresAt: row.expires_at,
      profile: mapSafeProfile(row),
    };
  }

  static revokeSessionByToken(rawSessionToken: string): void {
    if (!rawSessionToken) return;
    const db = getDb();
    const tokenHash = hashToken(rawSessionToken);
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL').run(
      nowIso(),
      tokenHash
    );
  }

  static async getProfileByUserId(userId: string): Promise<SafeUserProfile> {
    const db = getDb();
    const row = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId) as
      | DbProfileRow
      | undefined;
    if (!row) {
      throw new DatabaseError('User profile not found.', 404);
    }
    return mapSafeProfile(row);
  }

  /**
   * Updates permitted profile fields for the authenticated user.
   * STRICT SECURITY: Never allows updating 'role', 'id', 'email', or passwords here.
   */
  static async updateProfile(
    userId: string,
    payload: ProfileUpdatePayload
  ): Promise<SafeUserProfile> {
    if (payload.full_name !== undefined) {
      if (!payload.full_name || payload.full_name.trim().length < 2) {
        throw new DatabaseError(
          'Validation Error: Full legal name must be at least 2 characters long.',
          400
        );
      }
    }

    const gradYear =
      payload.graduation_year !== undefined
        ? parseGraduationYear(payload.graduation_year)
        : undefined;

    const db = getDb();
    const existing = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId) as
      | DbProfileRow
      | undefined;

    if (!existing) {
      throw new DatabaseError('Profile not found.', 404);
    }

    const nextStudentNumber =
      payload.student_number !== undefined
        ? payload.student_number?.trim() || null
        : existing.student_number;

    if (nextStudentNumber && nextStudentNumber !== existing.student_number) {
      const conflict = db
        .prepare('SELECT id FROM profiles WHERE student_number = ? AND id != ?')
        .get(nextStudentNumber, userId);
      if (conflict) {
        throw new DatabaseError(
          'A student with this University Roll / Student ID is already registered.',
          409
        );
      }
    }

    const now = nowIso();
    db.prepare(
      `UPDATE profiles SET
         full_name = ?,
         student_number = ?,
         degree = ?,
         branch = ?,
         institution = ?,
         graduation_year = ?,
         bio = ?,
         updated_at = ?
       WHERE id = ?`
    ).run(
      payload.full_name !== undefined ? payload.full_name.trim() : existing.full_name,
      nextStudentNumber,
      payload.degree !== undefined ? payload.degree?.trim() || null : existing.degree,
      payload.branch !== undefined ? payload.branch?.trim() || null : existing.branch,
      payload.institution !== undefined
        ? payload.institution?.trim() || null
        : existing.institution,
      gradYear !== undefined ? gradYear : existing.graduation_year,
      payload.bio !== undefined ? payload.bio?.trim() || null : existing.bio,
      now,
      userId
    );

    const updated = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId) as DbProfileRow;
    return mapSafeProfile(updated);
  }

  static async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    currentSessionId?: string,
    ipAddress?: string
  ): Promise<void> {
    if (!currentPassword) {
      throw new DatabaseError('Current password is required.', 400);
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) {
      throw new DatabaseError(pwErr, 400);
    }
    if (currentPassword === newPassword) {
      throw new DatabaseError('New password must be different from your current password.', 400);
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId) as
      | DbProfileRow
      | undefined;
    if (!user) {
      throw new DatabaseError('User account not found.', 404);
    }

    if (!verifyPassword(currentPassword, user.password_hash, user.password_salt)) {
      throw new DatabaseError('Current password is incorrect.', 401);
    }

    const { hash, salt } = hashPassword(newPassword);
    const now = nowIso();

    db.transaction(() => {
      db.prepare(
        'UPDATE profiles SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?'
      ).run(hash, salt, now, userId);

      if (currentSessionId) {
        db.prepare(
          'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL'
        ).run(now, userId, currentSessionId);
      } else {
        db.prepare(
          'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL'
        ).run(now, userId);
      }
    })();

    recordAudit(userId, 'password_changed', 'profile', userId, {}, ipAddress);
  }

  /**
   * Records a local password reset request safely without exposing secret reset tokens
   * to unauthenticated HTTP callers.
   */
  static async requestPasswordReset(emailInput: string, ipAddress?: string): Promise<void> {
    const email = (emailInput || '').trim().toLowerCase();
    if (!validateEmailFormat(email)) {
      throw new DatabaseError('Please provide a valid email address.', 400);
    }

    const db = getDb();
    const user = db
      .prepare('SELECT id, is_active FROM profiles WHERE LOWER(email) = LOWER(?)')
      .get(email) as { id: string; is_active: number } | undefined;

    if (!user || !intToBool(user.is_active)) {
      // Do not reveal account existence to unauthenticated requests
      return;
    }

    const rawResetToken = generateOpaqueToken(24);
    const tokenHash = hashToken(rawResetToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, requested_by, created_at)
       VALUES (?, ?, ?, ?, 'self_service', ?)`
    ).run(generateUuid(), user.id, tokenHash, expiresAt, nowIso());

    recordAudit(user.id, 'password_reset_requested', 'profile', user.id, { email }, ipAddress);
  }

  /**
   * Issues a one-time local recovery token by an authorized admin for an offline student.
   */
  static async adminIssueResetToken(
    adminId: string,
    targetStudentId: string,
    ipAddress?: string
  ): Promise<{ resetToken: string; expiresAt: string; studentEmail: string }> {
    const db = getDb();
    const student = db
      .prepare('SELECT id, email, role FROM profiles WHERE id = ?')
      .get(targetStudentId) as { id: string; email: string; role: string } | undefined;

    if (!student) {
      throw new DatabaseError('Target user not found.', 404);
    }

    const rawResetToken = generateOpaqueToken(16);
    const tokenHash = hashToken(rawResetToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const now = nowIso();

    db.transaction(() => {
      db.prepare(
        'UPDATE password_reset_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL'
      ).run(now, student.id);

      db.prepare(
        `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, requested_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(generateUuid(), student.id, tokenHash, expiresAt, adminId, now);
    })();

    recordAudit(
      adminId,
      'admin_issued_password_reset',
      'profile',
      student.id,
      { target_email: student.email },
      ipAddress
    );

    return {
      resetToken: rawResetToken,
      expiresAt,
      studentEmail: student.email,
    };
  }

  /**
   * Completes a password reset using a valid, non-expired recovery token.
   */
  static async resetPasswordWithToken(
    rawResetToken: string,
    newPassword: string,
    ipAddress?: string
  ): Promise<void> {
    const token = (rawResetToken || '').trim();
    if (!token) {
      throw new DatabaseError('Recovery token is required.', 400);
    }

    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) {
      throw new DatabaseError(pwErr, 400);
    }

    const db = getDb();
    const tokenHash = hashToken(token);
    const record = db
      .prepare(
        `SELECT id, user_id, expires_at, used_at
         FROM password_reset_tokens
         WHERE token_hash = ?`
      )
      .get(tokenHash) as
      | { id: string; user_id: string; expires_at: string; used_at: string | null }
      | undefined;

    if (!record || record.used_at !== null || new Date(record.expires_at).getTime() <= Date.now()) {
      throw new DatabaseError('Invalid or expired password recovery token.', 400);
    }

    const { hash, salt } = hashPassword(newPassword);
    const now = nowIso();

    db.transaction(() => {
      db.prepare(
        'UPDATE profiles SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?'
      ).run(hash, salt, now, record.user_id);

      db.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE id = ?').run(now, record.id);
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
        now,
        record.user_id
      );
    })();

    recordAudit(
      record.user_id,
      'password_reset_completed',
      'profile',
      record.user_id,
      {},
      ipAddress
    );
  }

  /**
   * Lists all registered students (excluding any credential fields).
   */
  static async listStudents(): Promise<SafeUserProfile[]> {
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM profiles WHERE role = 'student' ORDER BY created_at DESC")
      .all() as DbProfileRow[];
    return rows.map(mapSafeProfile);
  }
}
