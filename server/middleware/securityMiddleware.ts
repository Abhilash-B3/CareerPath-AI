import { Request, Response, NextFunction } from 'express';
import { serverEnv } from '../config/env';
import { AuthenticatedRequest } from '../types/auth';

interface RateLimitBucket {
  timestamps: number[];
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}

/**
 * Sets standard HTTP security headers and explicit origin-safe CORS headers
 * supporting HttpOnly session cookies for local origins without wildcard exposure.
 */
export function applySecurityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  const requestOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  const configuredAppUrl = serverEnv.APP_URL;
  const allowedOrigins = new Set<string>(
    [
      configuredAppUrl,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ].filter(Boolean)
  );

  if (requestOrigin && allowedOrigins.has(requestOrigin.replace(/\/+$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-CSRF-Token, X-Correlation-Id'
    );
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

/**
 * Lightweight sliding-window in-memory rate limiter for auth, AI, and ML routes.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const windowStart = now - options.windowMs;
    const identity =
      req.profile?.id ||
      req.user?.id ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    const key = `${options.keyPrefix}:${identity}`;

    const existing = buckets.get(key) || { timestamps: [] };
    const recent = existing.timestamps.filter((ts) => ts > windowStart);

    if (recent.length >= options.maxRequests) {
      const oldestInWindow = recent[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        success: false,
        error:
          options.message ||
          `Too many requests for ${options.keyPrefix}. Please wait ${retryAfterSec}s before retrying.`,
        code: 'RATE_LIMIT_EXCEEDED',
        retry_after_seconds: retryAfterSec,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    recent.push(now);
    buckets.set(key, { timestamps: recent });

    if (buckets.size > 2000) {
      for (const [bKey, bVal] of buckets.entries()) {
        if (bVal.timestamps.every((ts) => ts <= windowStart)) {
          buckets.delete(bKey);
        }
      }
    }

    next();
  };
}
