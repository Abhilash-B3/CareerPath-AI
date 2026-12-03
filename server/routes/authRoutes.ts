import { Router, Request, Response } from 'express';
import { serverEnv } from '../config/env';
import { requireAuth, requireAdmin, verifyAnonymousCsrf } from '../middleware/authMiddleware';
import { AuthService } from '../services/authService';
import { AuthenticatedRequest } from '../types/auth';
import { generateOpaqueToken } from '../utils/cryptoAuth';

export const authRouter = Router();

function resolveCookiePolicy(req: Request): {
  secure: boolean;
  sameSite: 'lax' | 'none';
} {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const originHeader = String(req.headers.origin || req.headers.referer || '').toLowerCase();
  const isHttps =
    req.secure ||
    forwardedProto === 'https' ||
    originHeader.startsWith('https://');

  if (isHttps) {
    return {
      secure: true,
      sameSite: 'none',
    };
  }

  return {
    secure: false,
    sameSite: 'lax',
  };
}

function setSessionCookies(
  req: Request,
  res: Response,
  rawSessionToken: string,
  csrfToken: string,
  expiresAt: string
): void {
  const maxAgeMs = Math.max(60_000, new Date(expiresAt).getTime() - Date.now());
  const policy = resolveCookiePolicy(req);

  res.cookie(serverEnv.SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    sameSite: policy.sameSite,
    secure: policy.secure,
    path: '/',
    maxAge: maxAgeMs,
  });

  res.cookie(serverEnv.CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: policy.sameSite,
    secure: policy.secure,
    path: '/',
    maxAge: maxAgeMs,
  });
}

function clearSessionCookies(req: Request, res: Response): void {
  const policy = resolveCookiePolicy(req);
  res.clearCookie(serverEnv.SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: policy.sameSite,
    secure: policy.secure,
    path: '/',
  });
  res.clearCookie(serverEnv.CSRF_COOKIE_NAME, {
    httpOnly: false,
    sameSite: policy.sameSite,
    secure: policy.secure,
    path: '/',
  });
}

/**
 * GET /api/auth/csrf
 * Issues or refreshes a double-submit CSRF token cookie for browser sessions.
 */
authRouter.get('/auth/csrf', (req: Request, res: Response) => {
  const rawSession = req.cookies?.[serverEnv.SESSION_COOKIE_NAME];
  const sessionCtx = typeof rawSession === 'string' ? AuthService.validateSessionToken(rawSession) : null;
  const csrfToken =
    sessionCtx?.csrfToken ||
    (typeof req.cookies?.[serverEnv.CSRF_COOKIE_NAME] === 'string' &&
    req.cookies[serverEnv.CSRF_COOKIE_NAME].length >= 16
      ? req.cookies[serverEnv.CSRF_COOKIE_NAME]
      : generateOpaqueToken(24));

  const policy = resolveCookiePolicy(req);
  res.cookie(serverEnv.CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: policy.sameSite,
    secure: policy.secure,
    path: '/',
    maxAge: serverEnv.SESSION_TTL_HOURS * 3600 * 1000,
  });

  res.json({
    success: true,
    csrfToken,
    timestamp: new Date().toISOString(),
  });
});

/**
 * POST /api/auth/register
 * Registers a local student account (always student role) and opens an authenticated session cookie.
 */
authRouter.post('/auth/register', verifyAnonymousCsrf, async (req: Request, res: Response, next) => {
  try {
    const {
      fullName,
      email,
      password,
      studentId,
      degree,
      branch,
      institution,
      graduationYear,
    } = req.body;

    const result = await AuthService.registerStudent(
      {
        fullName,
        email,
        password,
        studentId,
        degree,
        branch,
        institution,
        graduationYear,
      },
      {
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || undefined,
      }
    );

    setSessionCookies(req, res, result.rawSessionToken, result.csrfToken, result.expiresAt);

    res.status(201).json({
      success: true,
      message: 'Student account registered successfully.',
      user: {
        id: result.profile.id,
        email: result.profile.email,
        created_at: result.profile.created_at,
      },
      profile: result.profile,
      csrfToken: result.csrfToken,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/login
 * Verifies local email/password and sets HttpOnly session cookie + CSRF cookie.
 */
authRouter.post('/auth/login', verifyAnonymousCsrf, async (req: Request, res: Response, next) => {
  try {
    const { email, password } = req.body;
    const result = await AuthService.login(email, password, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent') || undefined,
    });

    setSessionCookies(req, res, result.rawSessionToken, result.csrfToken, result.expiresAt);

    res.json({
      success: true,
      message: 'Signed in successfully.',
      user: {
        id: result.profile.id,
        email: result.profile.email,
        created_at: result.profile.created_at,
      },
      profile: result.profile,
      csrfToken: result.csrfToken,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/logout
 * Revokes the current session in SQLite and clears session/CSRF cookies.
 */
authRouter.post('/auth/logout', (req: Request, res: Response) => {
  const cookieToken = req.cookies?.[serverEnv.SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const rawToken = typeof cookieToken === 'string' && cookieToken ? cookieToken : bearerToken;

  if (rawToken) {
    AuthService.revokeSessionByToken(rawToken);
  }
  clearSessionCookies(req, res);

  res.json({
    success: true,
    message: 'Signed out and session revoked.',
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/auth/me
 * Retrieves current authenticated user context and authoritative profile.
 */
authRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.csrfToken) {
    const policy = resolveCookiePolicy(req);
    res.cookie(serverEnv.CSRF_COOKIE_NAME, req.csrfToken, {
      httpOnly: false,
      sameSite: policy.sameSite,
      secure: policy.secure,
      path: '/',
      maxAge: serverEnv.SESSION_TTL_HOURS * 3600 * 1000,
    });
  }

  res.json({
    success: true,
    user: {
      id: req.user?.id,
      email: req.user?.email,
      created_at: req.user?.created_at,
    },
    profile: req.profile,
    csrfToken: req.csrfToken,
    timestamp: new Date().toISOString(),
  });
});

/**
 * POST /api/auth/profile
 * Updates profile onboarding fields for the authenticated user (never touches role).
 */
authRouter.post('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const userId = req.user!.id;
    const { fullName, studentId, degree, branch, institution, graduationYear } = req.body;

    const profile = await AuthService.updateProfile(userId, {
      full_name: fullName,
      student_number: studentId,
      degree,
      branch,
      institution,
      graduation_year: graduationYear,
    });

    res.status(200).json({
      success: true,
      message: 'Student profile recorded successfully.',
      profile,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/auth/profile
 * Updates permitted profile fields for the authenticated user.
 */
authRouter.patch('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const userId = req.user!.id;
    const { full_name, student_number, degree, branch, institution, graduation_year, bio } = req.body;

    if ('role' in req.body) {
      res.status(403).json({
        success: false,
        error: 'Security Violation: Account role cannot be modified by user.',
        code: 'ROLE_MODIFICATION_FORBIDDEN',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const updatedProfile = await AuthService.updateProfile(userId, {
      full_name,
      student_number,
      degree,
      branch,
      institution,
      graduation_year,
      bio,
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      profile: updatedProfile,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/change-password
 * Changes password for the authenticated user after verifying current password.
 */
authRouter.post('/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    await AuthService.changePassword(
      req.user!.id,
      currentPassword,
      newPassword,
      req.sessionId,
      req.ip
    );

    res.json({
      success: true,
      message: 'Password updated successfully.',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/forgot-password
 * Logs an audited local reset request without leaking token existence or account status.
 */
authRouter.post('/auth/forgot-password', verifyAnonymousCsrf, async (req: Request, res: Response, next) => {
  try {
    const { email } = req.body;
    await AuthService.requestPasswordReset(email, req.ip);

    res.json({
      success: true,
      message:
        'If an active local account matches that email, the recovery request has been logged. Obtain your one-time recovery token from your institution administrator to complete the reset locally.',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/reset-password
 * Resets a local account password using an administrator-issued recovery token.
 */
authRouter.post('/auth/reset-password', verifyAnonymousCsrf, async (req: Request, res: Response, next) => {
  try {
    const { token, newPassword } = req.body;
    await AuthService.resetPasswordWithToken(token, newPassword, req.ip);

    res.json({
      success: true,
      message: 'Password has been reset successfully. You may now sign in with your new password.',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/admin-check
 */
authRouter.get('/auth/admin-check', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    isAdmin: true,
    adminUser: {
      id: req.user?.id,
      email: req.user?.email,
      name: req.profile?.full_name,
      role: req.profile?.role,
    },
    message: 'Verified administrator session.',
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/admin/users
 */
authRouter.get('/admin/users', requireAuth, requireAdmin, async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const students = await AuthService.listStudents();
    res.json({
      success: true,
      count: students.length,
      data: students,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/users/:id/reset-password-token
 * Allows an authenticated admin to generate a one-time 30-minute recovery token for a student.
 */
authRouter.post(
  '/admin/users/:id/reset-password-token',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      const issued = await AuthService.adminIssueResetToken(req.user!.id, targetId, req.ip);
      res.json({
        success: true,
        message: 'One-time password recovery token generated.',
        data: issued,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);
