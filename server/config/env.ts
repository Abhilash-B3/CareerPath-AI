import crypto from 'crypto';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

export interface ServerEnvironment {
  PORT: number;
  NODE_ENV: string;
  APP_URL: string;
  DATABASE_PATH: string;
  BACKUP_DIR: string;
  SESSION_SECRET: string;
  SESSION_COOKIE_NAME: string;
  CSRF_COOKIE_NAME: string;
  SESSION_TTL_HOURS: number;
  ML_SERVICE_URL: string;
  ML_SERVICE_API_TOKEN: string;
  ML_SERVICE_TIMEOUT_MS: number;
  GEMINI_API_KEY: string;
  isProduction: boolean;
}

function resolveSessionSecret(isProduction: boolean): string {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (configured && configured.length >= 24 && !configured.includes('change-this')) {
    return configured;
  }
  if (isProduction) {
    console.warn(
      '[CareerPath AI] WARNING: SESSION_SECRET is unset or too short for production. Generating ephemeral process secret; existing sessions will not survive restarts.'
    );
  }
  // Ephemeral random secret per process when unset locally (never hardcoded static secret)
  return crypto.randomBytes(32).toString('hex');
}

function resolveEnvironment(): ServerEnvironment {
  const nodeEnv = (process.env.NODE_ENV || 'development').trim();
  const isProduction = nodeEnv === 'production';

  const rawDbPath = (process.env.DATABASE_PATH || './data/careerpath.db').trim();
  const resolvedDbPath = path.isAbsolute(rawDbPath)
    ? rawDbPath
    : path.resolve(process.cwd(), rawDbPath);

  const rawBackupDir = (process.env.BACKUP_DIR || './data/backups').trim();
  const resolvedBackupDir = path.isAbsolute(rawBackupDir)
    ? rawBackupDir
    : path.resolve(process.cwd(), rawBackupDir);

  const sessionTtl = Math.max(
    1,
    Math.min(720, parseInt(process.env.SESSION_TTL_HOURS || '24', 10) || 24)
  );

  const mlTimeout = Math.max(
    1000,
    Math.min(120000, parseInt(process.env.ML_SERVICE_TIMEOUT_MS || '15000', 10) || 15000)
  );

  return {
    PORT: parseInt(process.env.PORT || '3000', 10) || 3000,
    NODE_ENV: nodeEnv,
    APP_URL: (process.env.APP_URL || 'http://localhost:3000').trim().replace(/\/+$/, ''),
    DATABASE_PATH: resolvedDbPath,
    BACKUP_DIR: resolvedBackupDir,
    SESSION_SECRET: resolveSessionSecret(isProduction),
    SESSION_COOKIE_NAME: 'cp_session',
    CSRF_COOKIE_NAME: 'cp_csrf',
    SESSION_TTL_HOURS: sessionTtl,
    ML_SERVICE_URL: (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001').trim().replace(/\/+$/, ''),
    ML_SERVICE_API_TOKEN: (process.env.ML_SERVICE_API_TOKEN || '').trim(),
    ML_SERVICE_TIMEOUT_MS: mlTimeout,
    GEMINI_API_KEY: (process.env.GEMINI_API_KEY || '').trim(),
    isProduction,
  };
}

export const serverEnv = resolveEnvironment();
