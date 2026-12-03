import { Router, Request, Response, NextFunction } from 'express';
import { AssessmentConfigService } from '../services/assessmentConfigService';
import { DatabaseError, DatabaseUnavailableError } from '../utils/databaseErrors';

export const assessmentConfigRouter = Router();

assessmentConfigRouter.get('/assessment-config', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const config = await AssessmentConfigService.getAssessmentConfig();

    res.json({
      success: true,
      data: config,
      source: 'local_sqlite',
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    if (err instanceof DatabaseUnavailableError) {
      res.status(503).json({
        success: false,
        error: err.message,
        code: 'DATABASE_UNAVAILABLE',
        migrationNotice: 'To initialize or migrate the local SQLite database, run: npm run db:init',
        timestamp: new Date().toISOString(),
      });
      return;
    }
    next(err);
  }
});
