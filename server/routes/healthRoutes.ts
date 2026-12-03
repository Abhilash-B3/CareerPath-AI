import { Router, Request, Response } from 'express';
import { checkDatabaseHealth } from '../services/databaseHealthService';
import { MlServiceClient } from '../services/mlServiceClient';
import { PERMITTED_SKILL_NAMES } from '../services/skillService';

export const healthRouter = Router();

healthRouter.get('/health', async (_req: Request, res: Response) => {
  try {
    const dbHealth = await checkDatabaseHealth();
    const mlConfigured = MlServiceClient.isConfigured();
    let mlAvailable = false;
    let mlModelReadiness: string = 'NOT_CONFIGURED';

    if (mlConfigured) {
      try {
        const mlHealth = await MlServiceClient.getHealth({ timeoutMs: 2500 });
        mlAvailable = mlHealth?.status === 'ok';
        mlModelReadiness = mlHealth?.model_readiness || 'MODEL_NOT_READY';
      } catch {
        mlAvailable = false;
        mlModelReadiness = 'SERVICE_UNAVAILABLE';
      }
    }

    res.json({
      status: dbHealth.connected ? 'operational' : 'degraded',
      project: 'CareerPath AI',
      phase: 'Local Standalone Edition (SQLite + Local Auth + FastAPI ML)',
      runtime: 'Node.js + Express (TypeScript)',
      frontend: 'React 19 + Vite + Tailwind CSS',
      database: dbHealth,
      integrations: {
        databaseConfigured: dbHealth.connected,
        sqliteConfigured: dbHealth.connected,
        databaseProvider: dbHealth.provider,
        mlServiceConfigured: mlConfigured,
        mlServiceAvailable: mlAvailable,
        mlModelReadiness,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      },
      assessmentRules: {
        enforcedSkillCount: 6,
        minTotalQuestions: 48,
        maxTotalQuestions: 60,
        skills: [...PERMITTED_SKILL_NAMES],
      },
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(500).json({
      status: 'degraded',
      error: 'Failed to inspect application health',
      timestamp: new Date().toISOString(),
    });
  }
});
