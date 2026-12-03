import { Request, Response, NextFunction } from 'express';
import { sanitizeErrorForResponse, DatabaseError } from '../utils/databaseErrors';

/**
 * Global Express Error Handling Middleware
 * Intercepts uncaught exceptions and database errors, ensuring client responses
 * are structured and sanitized with no credential leakage.
 */
export function globalErrorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const sanitized = sanitizeErrorForResponse(err);

  // Log sanitized summary server-side without leaking secrets
  console.error(`[Server Error] [${sanitized.code}] ${sanitized.error}`);

  res.status(sanitized.statusCode).json({
    success: false,
    error: sanitized.error,
    code: sanitized.code,
    timestamp: new Date().toISOString(),
  });
}
