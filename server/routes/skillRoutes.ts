import { Router, Request, Response, NextFunction } from 'express';
import { SkillService } from '../services/skillService';
import { DatabaseError, DatabaseUnavailableError } from '../utils/databaseErrors';

export const skillRouter = Router();

skillRouter.get('/skills', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const skills = await SkillService.getSkills();

    res.json({
      success: true,
      count: skills.length,
      data: skills,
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
