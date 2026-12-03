import express, { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load local environment
dotenv.config();

// SQLite Initialization & Schema Migration Runner
import { initializeDatabase } from './server/database/migrationRunner';

// Modular Route Handlers & Middlewares
import { healthRouter } from './server/routes/healthRoutes';
import { skillRouter } from './server/routes/skillRoutes';
import { assessmentConfigRouter } from './server/routes/assessmentConfigRoutes';
import { authRouter } from './server/routes/authRoutes';
import { questionRouter } from './server/routes/questionRoutes';
import { assessmentRouter } from './server/routes/assessmentRoutes';
import { analyticsRouter } from './server/routes/analyticsRoutes';
import { algorithmLearningRouter } from './server/routes/algorithmLearningRoutes';
import { mlRouter } from './server/routes/mlRoutes';
import { adminSystemRouter } from './server/routes/adminSystemRoutes';
import { globalErrorHandler } from './server/middleware/errorHandler';
import { applySecurityHeaders, createRateLimiter } from './server/middleware/securityMiddleware';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Six strictly approved skills as mandated by the architectural blueprint
export const MANDATORY_SKILLS = [
  {
    id: 'python',
    name: 'Python',
    code: 'SKILL_01',
    domain: 'Core Programming',
    description: 'Data structures, standard library, syntax, memory management, and idiomatic Python.',
    minQuestions: 8,
    maxQuestions: 10,
  },
  {
    id: 'oops',
    name: 'OOPs',
    code: 'SKILL_02',
    domain: 'Object-Oriented Programming',
    description: 'Encapsulation, inheritance, polymorphism, abstraction, design patterns, and SOLID principles.',
    minQuestions: 8,
    maxQuestions: 10,
  },
  {
    id: 'dsa',
    name: 'Data Structures',
    code: 'SKILL_03',
    domain: 'Core Computer Science',
    description: 'Arrays, linked lists, stacks, queues, trees, graphs, heaps, and hash tables.',
    minQuestions: 8,
    maxQuestions: 10,
  },
  {
    id: 'algorithms',
    name: 'Algorithms',
    code: 'SKILL_04',
    domain: 'Problem Solving & Analysis',
    description: 'Sorting, searching, recursion, dynamic programming, divide-and-conquer, and asymptotic complexity.',
    minQuestions: 8,
    maxQuestions: 10,
  },
  {
    id: 'sql',
    name: 'SQL',
    code: 'SKILL_05',
    domain: 'Relational Database Queries',
    description: 'Relational schema design, normalization, joins, subqueries, indexing, and aggregate analysis.',
    minQuestions: 8,
    maxQuestions: 10,
  },
  {
    id: 'webdev',
    name: 'Web Development',
    code: 'SKILL_06',
    domain: 'Modern Web Engineering',
    description: 'Frontend fundamentals, DOM, HTTP/REST protocols, state management, web security, and API integration.',
    minQuestions: 8,
    maxQuestions: 10,
  },
] as const;

export const ASSESSMENT_CONFIG = {
  minSkillQuestions: 8,
  maxSkillQuestions: 10,
  totalApprovedSkills: 6,
  minTotalQuestions: 48,
  maxTotalQuestions: 60,
  passingScorePercentage: 60,
};

async function startServer() {
  // Ensure local SQLite file and all pending schema/seed migrations are applied before serving requests
  //const migrationResult = initializeDatabase();
  if (migrationResult.applied.length > 0) {
    console.log(
      `[CareerPath AI] Applied ${migrationResult.applied.length} SQLite migration(s): ${migrationResult.applied
        .map((m) => m.filename)
        .join(', ')}`
    );
  }

  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';
  const PORT = isProduction ? parseInt(process.env.PORT || '3000', 10) : 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(applySecurityHeaders);
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  const sensitiveAiMlLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    keyPrefix: 'ai-ml-operations',
    message: 'Rate limit exceeded for AI or ML compute operations. Please retry shortly.',
  });
  const loginLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 15,
    keyPrefix: 'auth-login',
    message: 'Too many sign-in attempts. Please wait a minute before trying again.',
  });
  const registerLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 10,
    keyPrefix: 'auth-register',
    message: 'Too many registration requests. Please wait a minute before retrying.',
  });
  const passwordRecoveryLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 10,
    keyPrefix: 'auth-recovery',
    message: 'Too many password recovery attempts. Please wait before retrying.',
  });
  const authEndpointLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
    keyPrefix: 'auth-operations',
  });

  app.use('/api/auth/login', loginLimiter);
  app.use('/api/auth/register', registerLimiter);
  app.use('/api/auth/forgot-password', passwordRecoveryLimiter);
  app.use('/api/auth/reset-password', passwordRecoveryLimiter);
  app.use('/api/auth', authEndpointLimiter);
  app.use('/api/admin/generate-questions', sensitiveAiMlLimiter);
  app.use('/api/admin/algorithm-learning/generate-draft', sensitiveAiMlLimiter);
  app.use('/api/admin/ml/train', sensitiveAiMlLimiter);
  app.use('/api/student/ml/predict', sensitiveAiMlLimiter);
  app.use('/api/student/ml/predict-with-explanation', sensitiveAiMlLimiter);

  // Mount Database & Architecture API Routes
  app.use('/api', healthRouter);
  app.use('/api', skillRouter);
  app.use('/api', assessmentConfigRouter);
  app.use('/api', authRouter);
  app.use('/api', questionRouter);
  app.use('/api', assessmentRouter);
  app.use('/api', analyticsRouter);
  app.use('/api', algorithmLearningRouter);
  app.use('/api', mlRouter);
  app.use('/api', adminSystemRouter);

  // Global Error Handler for API routes
  app.use(globalErrorHandler);

  // Development: Initialize Vite SPA middlewares in background while Express listens immediately on 3000
  if (!isProduction) {
    const viteReady = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      })
    );

    app.use((req: Request, res: Response, next) => {
      viteReady
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    // Production: Serve built assets
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[CareerPath AI] Express server active on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[CareerPath AI] Server start failure:', err);
  process.exit(1);
});
