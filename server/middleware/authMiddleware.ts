import { Response, NextFunction } from 'express';
import { serverEnv } from '../config/env';
import { AuthService } from '../services/authService';
import { AuthenticatedRequest, UserRole } from '../types/auth';
import { timingSafeStringEqual } from '../utils/cryptoAuth';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Validates the local HttpOnly session cookie (or explicit Bearer token for non-browser tests)
 * against the SQLite sessions table. Enforces CSRF token validation on cookie-authenticated mutations.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const cookieToken = req.cookies?.[serverEnv.SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const rawToken = typeof cookieToken === 'string' && cookieToken ? cookieToken : bearerToken;
  const authSource: 'cookie' | 'bearer' | null =
    typeof cookieToken === 'string' && cookieToken
      ? 'cookie'
      : bearerToken
      ? 'bearer'
      : null;

  if (!rawToken || !authSource) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to continue.',
      code: 'UNAUTHORIZED',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  try {
    const sessionCtx = AuthService.validateSessionToken(rawToken);
    if (!sessionCtx) {
      res.status(401).json({
        success: false,
        error: 'Invalid, expired, or revoked authentication session. Please sign in again.',
        code: 'TOKEN_INVALID',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Enforce double-submit + session-bound CSRF validation on mutating browser requests
    if (authSource === 'cookie' && MUTATING_METHODS.has(req.method.toUpperCase())) {
      const headerCsrf =
        typeof req.headers['x-csrf-token'] === 'string'
          ? req.headers['x-csrf-token'].trim()
          : '';
      const cookieCsrf =
        typeof req.cookies?.[serverEnv.CSRF_COOKIE_NAME] === 'string'
          ? req.cookies[serverEnv.CSRF_COOKIE_NAME].trim()
          : '';

      if (
        !headerCsrf ||
        !cookieCsrf ||
        !timingSafeStringEqual(headerCsrf, cookieCsrf) ||
        !timingSafeStringEqual(headerCsrf, sessionCtx.csrfToken)
      ) {
        res.status(403).json({
          success: false,
          error: 'Invalid or missing CSRF verification token.',
          code: 'CSRF_INVALID',
          timestamp: new Date().toISOString(),
        });
        return;
      }
    }

    req.user = {
      id: sessionCtx.userId,
      email: sessionCtx.profile.email,
      created_at: sessionCtx.profile.created_at,
    };
    req.profile = sessionCtx.profile;
    req.sessionId = sessionCtx.sessionId;
    req.csrfToken = sessionCtx.csrfToken;
    req.authSource = authSource;
    req.token = rawToken;

    next();
  } catch {
    res.status(500).json({
      success: false,
      error: 'Authentication verification encountered an unexpected error.',
      code: 'AUTH_VERIFICATION_ERROR',
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Enforces double-submit CSRF check on unauthenticated browser cookie mutations
 * (e.g., login/register/forgot-password when cp_csrf cookie is active).
 */
export function verifyAnonymousCsrf(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const cookieCsrf = req.cookies?.[serverEnv.CSRF_COOKIE_NAME];
  const headerCsrf =
    typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'].trim() : '';

  // Allow non-browser programmatic clients without cookies while strictly verifying browser submissions
  if (cookieCsrf) {
    if (!headerCsrf || !timingSafeStringEqual(String(cookieCsrf), headerCsrf)) {
      res.status(403).json({
        success: false,
        error: 'Security verification failed: invalid or missing CSRF token.',
        code: 'CSRF_INVALID',
        timestamp: new Date().toISOString(),
      });
      return;
    }
  }
  next();
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.profile) {
      res.status(401).json({
        success: false,
        error: 'Authentication context missing. Ensure requireAuth middleware runs first.',
        code: 'UNAUTHORIZED',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (!allowedRoles.includes(req.profile.role)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Endpoint requires ${allowedRoles.join(' or ')} privileges.`,
        code: 'FORBIDDEN',
        userRole: req.profile.role,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    next();
  };
}

export const requireAdmin = requireRole(['admin']);
export const requireStudent = requireRole(['student']);
