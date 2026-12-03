import { GoogleGenAI, GenerateContentParameters } from '@google/genai';
import { serverEnv } from '../config/env';
import { DatabaseError } from './databaseErrors';
import { SystemSettingsService } from '../services/systemSettingsService';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

const TRANSIENT_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

function extractHttpStatus(err: any): number | null {
  const raw =
    err?.status ??
    err?.statusCode ??
    err?.response?.status ??
    err?.error?.code ??
    null;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 100 && num < 600 ? num : null;
}

function isTransientGeminiError(err: any): boolean {
  const status = extractHttpStatus(err);
  if (status !== null && TRANSIENT_STATUS_CODES.has(status)) {
    return true;
  }
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('temporarily unavailable') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('503') ||
    msg.includes('429')
  );
}

export function normalizeGeminiError(err: any, fallbackContext = 'Gemini AI request'): DatabaseError {
  if (err instanceof DatabaseError) {
    return err;
  }

  const status = extractHttpStatus(err);
  const rawMessage = String(err?.message || 'Unknown upstream error');
  // Scrub any accidental query string key params
  const safeMessage = rawMessage.replace(/key=[A-Za-z0-9_-]+/gi, 'key=[REDACTED]');

  if (status === 401 || status === 403 || safeMessage.toLowerCase().includes('api key')) {
    return new DatabaseError(
      `${fallbackContext} failed: Invalid or unauthorized GEMINI_API_KEY configured on the server.`,
      502,
      'GEMINI_AUTH_FAILED'
    );
  }

  if (status === 429 || safeMessage.toLowerCase().includes('quota') || safeMessage.toLowerCase().includes('resource_exhausted')) {
    return new DatabaseError(
      `${fallbackContext} throttled by Gemini rate limits or quota. Wait briefly and retry.`,
      503,
      'GEMINI_RATE_LIMITED'
    );
  }

  if (status === 404 || safeMessage.toLowerCase().includes('model') && safeMessage.toLowerCase().includes('not found')) {
    return new DatabaseError(
      `${fallbackContext} failed: Configured Gemini model is unavailable or invalid. Verify Admin Settings -> Gemini Model Alias.`,
      502,
      'GEMINI_MODEL_UNAVAILABLE'
    );
  }

  return new DatabaseError(`${fallbackContext} failed: ${safeMessage}`, 502, 'GEMINI_UPSTREAM_ERROR');
}

export function getConfiguredGeminiApiKey(): string {
  return (serverEnv.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
}

export function getConfiguredGeminiModel(): string {
  try {
    return SystemSettingsService.getSettingValue('gemini_model', DEFAULT_GEMINI_MODEL) || DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateGeminiContentWithRetry(
  params: GenerateContentParameters,
  options: {
    apiKey?: string;
    maxRetries?: number;
    baseDelayMs?: number;
    contextLabel?: string;
  } = {}
) {
  const apiKey = (options.apiKey || getConfiguredGeminiApiKey()).trim();
  if (!apiKey) {
    throw new DatabaseError(
      'GEMINI_API_KEY is not configured in server environment variables (.env).',
      400,
      'GEMINI_API_KEY_MISSING'
    );
  }

  const ai = createGeminiClient(apiKey);
  const maxRetries = Math.max(0, Math.min(options.maxRetries ?? 2, 3));
  const baseDelayMs = options.baseDelayMs ?? 600;
  const contextLabel = options.contextLabel || 'Gemini AI request';

  let lastError: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: any) {
      lastError = err;
      if (attempt < maxRetries && isTransientGeminiError(err)) {
        const delayMs = baseDelayMs * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw normalizeGeminiError(err, contextLabel);
    }
  }

  throw normalizeGeminiError(lastError, contextLabel);
}

export function parseGeminiJsonResponse<T = any>(rawText: string | undefined | null, contextLabel = 'Gemini response'): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new DatabaseError(`${contextLabel} returned an empty response.`, 502, 'GEMINI_EMPTY_RESPONSE');
  }

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced) as T;
  } catch {
    throw new DatabaseError(
      `${contextLabel} returned malformed JSON output that could not be validated.`,
      502,
      'GEMINI_INVALID_JSON'
    );
  }
}
