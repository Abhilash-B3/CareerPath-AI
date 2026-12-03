/**
 * Database Error Handling Utilities
 * Ensures no raw database error objects, credentials, or internal stacks leak to clients.
 */

export class DatabaseError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = 'DATABASE_ERROR') {
    super(message);
    this.name = 'DatabaseError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class DatabaseUnavailableError extends DatabaseError {
  constructor(message = 'Database service is temporarily unavailable or credentials are unconfigured.') {
    super(message, 503, 'DATABASE_UNAVAILABLE');
    this.name = 'DatabaseUnavailableError';
  }
}

export class DatabaseConfigurationError extends DatabaseError {
  constructor(message = 'Required database environment configuration is incomplete.') {
    super(message, 500, 'DATABASE_CONFIG_ERROR');
    this.name = 'DatabaseConfigurationError';
  }
}

/**
 * Sanitizes an error object for API output, stripping sensitive parameters and stack traces.
 */
export function sanitizeErrorForResponse(err: unknown): {
  error: string;
  code: string;
  statusCode: number;
} {
  if (err instanceof DatabaseError) {
    return {
      error: err.message,
      code: err.code,
      statusCode: err.statusCode,
    };
  }

  // Generic fallback without leaking internal details
  return {
    error: 'An internal server error occurred while processing the database request.',
    code: 'INTERNAL_ERROR',
    statusCode: 500,
  };
}
