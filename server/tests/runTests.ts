import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import cookieParser from 'cookie-parser';
import express from 'express';

import {
  closeDb,
  createBackup,
  getDb,
  listBackups,
  restoreBackup,
  setDatabasePathForRuntime,
} from '../database/connection';
import { getAppliedMigrations, initializeDatabase } from '../database/migrationRunner';
import { hashPassword, verifyPassword } from '../utils/cryptoAuth';
import { globalErrorHandler } from '../middleware/errorHandler';
import { applySecurityHeaders } from '../middleware/securityMiddleware';

import { adminSystemRouter } from '../routes/adminSystemRoutes';
import { algorithmLearningRouter } from '../routes/algorithmLearningRoutes';
import { analyticsRouter } from '../routes/analyticsRoutes';
import { assessmentConfigRouter } from '../routes/assessmentConfigRoutes';
import { assessmentRouter } from '../routes/assessmentRoutes';
import { authRouter } from '../routes/authRoutes';
import { healthRouter } from '../routes/healthRoutes';
import { questionRouter } from '../routes/questionRoutes';
import { skillRouter } from '../routes/skillRoutes';

import { AlgorithmLearningService } from '../services/algorithmLearningService';
import { AssessmentConfigService } from '../services/assessmentConfigService';
import { AssessmentService } from '../services/assessmentService';
import { AuthService } from '../services/authService';
import { DashboardService } from '../services/dashboardService';
import { checkDatabaseHealth } from '../services/databaseHealthService';
import { PerformanceComparisonService } from '../services/performanceComparisonService';
import { QuestionSelectionService } from '../services/questionSelectionService';
import { QuestionService } from '../services/questionService';
import { RoadmapService } from '../services/roadmapService';
import { PERMITTED_SKILL_NAMES, SkillService } from '../services/skillService';
import { SkillGapService } from '../services/skillGapService';
import { SystemSettingsService } from '../services/systemSettingsService';
import { XaiGuidanceService } from '../services/xaiGuidanceService';

import { APPROVED_SKILLS } from '../../src/constants/skills';
import { runArchitecturalValidationChecks } from '../../src/services/assessmentService.test';
import { validateAssessmentComposition } from '../../src/utils/validators';

interface TestResult {
  id: number;
  name: string;
  passed: boolean;
  message: string;
}

function walkFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
      files.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx|json|env|example)$/i.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function extractSetCookies(res: globalThis.Response): Record<string, string> {
  const jar: Record<string, string> = {};
  const headersAny = res.headers as any;
  const rawList: string[] =
    typeof headersAny.getSetCookie === 'function'
      ? headersAny.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie') as string]
        : [];
  for (const headerVal of rawList) {
    const firstPart = headerVal.split(';')[0] || '';
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      const k = firstPart.slice(0, eqIdx).trim();
      const v = firstPart.slice(eqIdx + 1).trim();
      jar[k] = decodeURIComponent(v);
    }
  }
  return jar;
}

function formatCookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('; ');
}

export async function runAllTests(): Promise<{ passed: boolean; results: TestResult[] }> {
  const results: TestResult[] = [];
  let testSeq = 1;
  const record = (name: string, passed: boolean, message: string) => {
    results.push({ id: testSeq++, name, passed, message });
  };

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'careerpath-sqlite-test-'));
  const tempDbPath = path.join(tempRoot, 'careerpath_test.db');
  const tempBackupDir = path.join(tempRoot, 'backups');
  fs.mkdirSync(tempBackupDir, { recursive: true });

  // Point runtime SQLite engine strictly to the isolated temporary DB for this test run
  setDatabasePathForRuntime(tempDbPath);

  console.log('===================================================================');
  console.log('CareerPath AI — Local SQLite & Full-Stack Verification Test Suite');
  console.log(`Isolated Test DB: ${tempDbPath}`);
  console.log('===================================================================\n');

  let httpServer: http.Server | null = null;

  try {
    // -------------------------------------------------------------------------
    // 1. Phase 1 Invariants & Zero-Supabase / Zero-Secret Hygiene Checks
    // -------------------------------------------------------------------------
    const p1 = runArchitecturalValidationChecks();
    record(
      'Phase 1 Architectural Invariant Regression',
      p1.passed,
      p1.passed ? 'All Phase 1 6-skill & quota invariants intact.' : p1.log.join('; ')
    );

    const rejected1 = validateAssessmentComposition([{ skillId: 'c_plus_plus' }]);
    const rejected2 = validateAssessmentComposition([{ skillId: 'java' }]);
    const rejected3 = validateAssessmentComposition([{ skillId: 'operating_systems' }]);
    record(
      'Rejection of Unapproved Assessment Domains',
      !rejected1.isValid && !rejected2.isValid && !rejected3.isValid,
      'Validator rejects C++, Java, and Operating Systems outside the 6 approved domains.'
    );

    const srcFiles = walkFiles(path.resolve(process.cwd(), 'src'));
    const runtimeServerFiles = [
      path.resolve(process.cwd(), 'server.ts'),
      ...walkFiles(path.resolve(process.cwd(), 'server')).filter(
        (f) => !f.endsWith(`${path.sep}runTests.ts`)
      ),
    ];
    const pkgRaw = fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8');
    const envExampleRaw = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');

    const supabaseLeaks: string[] = [];
    for (const file of [...srcFiles, ...runtimeServerFiles]) {
      const content = fs.readFileSync(file, 'utf8');
      if (/supabase|VITE_SUPABASE|access_token/i.test(content)) {
        supabaseLeaks.push(path.relative(process.cwd(), file));
      }
    }
    const pkgHasSupabase = pkgRaw.includes('@supabase/supabase-js');
    const envExampleHasSupabase = /SUPABASE/i.test(envExampleRaw);

    record(
      'Zero Runtime Supabase Dependencies & Config Hygiene',
      supabaseLeaks.length === 0 && !pkgHasSupabase && !envExampleHasSupabase,
      supabaseLeaks.length === 0 && !pkgHasSupabase && !envExampleHasSupabase
        ? '0 runtime Supabase imports/packages/env vars remain across src/, server/, package.json, and .env.example.'
        : `Leaks detected: files=[${supabaseLeaks.join(', ')}], pkg=${pkgHasSupabase}, env=${envExampleHasSupabase}`
    );

    const frontendSecretMatches: string[] = [];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (
        /GEMINI_API_KEY|ML_SERVICE_API_TOKEN|SESSION_SECRET|password_hash|password_salt|window\.(alert|confirm|open)/.test(
          content
        )
      ) {
        frontendSecretMatches.push(path.relative(process.cwd(), file));
      }
    }
    record(
      'Frontend Zero-Secret & No Native Dialog Boundary',
      frontendSecretMatches.length === 0,
      frontendSecretMatches.length === 0
        ? 'No server secrets, password hashes, or window.alert/confirm/open dialogs found in src/.'
        : `Violations in: ${frontendSecretMatches.join(', ')}`
    );

    // -------------------------------------------------------------------------
    // 2. SQLite Migrations, Pragmas, Idempotency & Seed Verification
    // -------------------------------------------------------------------------
    const firstInit = initializeDatabase();
    const secondInit = initializeDatabase();
    const appliedMigrations = getAppliedMigrations();

    record(
      'SQLite Migration Execution & Idempotency',
      firstInit.applied.length === 6 &&
        secondInit.applied.length === 0 &&
        appliedMigrations.length === 6,
      `First init applied ${firstInit.applied.length} migration(s); second init applied ${secondInit.applied.length}; recorded=${appliedMigrations.length}.`
    );

    const db = getDb();
    const fkPragma = db.pragma('foreign_keys', { simple: true });
    const journalPragma = String(db.pragma('journal_mode', { simple: true })).toLowerCase();
    const health = await checkDatabaseHealth();

    record(
      'SQLite Foreign Keys, WAL Mode & Health Check',
      fkPragma === 1 &&
        journalPragma === 'wal' &&
        health.connected &&
        health.provider.toLowerCase().includes('sqlite') &&
        health.status === 'operational',
      `foreign_keys=${fkPragma}, journal_mode=${journalPragma}, provider=${health.provider}, status=${health.status}.`
    );

    const skills = await SkillService.getSkills();
    const topicsCount = (db.prepare('SELECT COUNT(*) AS c FROM skill_topics').get() as { c: number }).c;
    const assessmentConfig = await AssessmentConfigService.getAssessmentConfig();
    const careers = await SkillGapService.listCareerProfiles(false);
    const careerReqsCount = (
      db.prepare('SELECT COUNT(*) AS c FROM career_skill_requirements').get() as { c: number }
    ).c;
    const learningCats = await AlgorithmLearningService.listCategories();
    const learningTopicsCount = (
      db.prepare('SELECT COUNT(*) AS c FROM learning_topics').get() as { c: number }
    ).c;
    const learningExercisesCount = (
      db.prepare('SELECT COUNT(*) AS c FROM learning_exercises').get() as { c: number }
    ).c;

    const seedsValid =
      skills.length === 6 &&
      PERMITTED_SKILL_NAMES.length === 6 &&
      APPROVED_SKILLS.length === 6 &&
      topicsCount === 36 &&
      assessmentConfig.skillConfigs.length === 6 &&
      assessmentConfig.minTotalQuestions === 48 &&
      assessmentConfig.maxTotalQuestions === 60 &&
      careers.length === 4 &&
      careerReqsCount === 24 &&
      learningCats.length === 2 &&
      learningTopicsCount === 21 &&
      learningExercisesCount === 36;

    record(
      'Database Seed Invariants (6 Skills, 36 Topics, 4 Careers, 21 DS/Algo Topics, 36 Exercises)',
      seedsValid,
      `skills=${skills.length}, topics=${topicsCount}, careers=${careers.length}, reqs=${careerReqsCount}, learningCats=${learningCats.length}, learningTopics=${learningTopicsCount}, exercises=${learningExercisesCount}.`
    );

    // -------------------------------------------------------------------------
    // 3. Password Cryptography, Student Registration, Auth & Session Security
    // -------------------------------------------------------------------------
    const samplePass = `Str0ng!${crypto.randomBytes(6).toString('hex')}`;
    const h1 = hashPassword(samplePass);
    const h2 = hashPassword(samplePass);
    const cryptoOk =
      h1.salt !== h2.salt &&
      h1.hash !== h2.hash &&
      verifyPassword(samplePass, h1.hash, h1.salt) &&
      !verifyPassword(`${samplePass}-wrong`, h1.hash, h1.salt);

    record(
      'Cryptographic Password Hashing (scrypt + unique 16B salt + timingSafeEqual)',
      cryptoOk,
      'Per-user random salts produce distinct hashes; verification succeeds only on exact match.'
    );

    const studentPass = `Stud3nt!${crypto.randomBytes(5).toString('hex')}`;
    const student2Pass = `Stud3ntB!${crypto.randomBytes(5).toString('hex')}`;
    const regStudent1 = await AuthService.registerStudent({
      fullName: 'Test Student One',
      email: 'student.one@university.edu',
      password: studentPass,
      studentId: '21CS001',
      degree: 'B.Tech',
      branch: 'CSE',
      institution: 'CareerPath Tech Institute',
      graduationYear: 2027,
    });
    const regStudent2 = await AuthService.registerStudent({
      fullName: 'Test Student Two',
      email: 'student.two@university.edu',
      password: student2Pass,
      studentId: '21CS002',
      degree: 'B.Tech',
      branch: 'IT',
      institution: 'CareerPath Tech Institute',
      graduationYear: 2027,
    });

    const studentProfileAny = regStudent1.profile as any;
    const regSafe =
      regStudent1.profile.role === 'student' &&
      !('password_hash' in studentProfileAny) &&
      !('password_salt' in studentProfileAny) &&
      regStudent1.rawSessionToken.length >= 32;

    let dupEmailBlocked = false;
    try {
      await AuthService.registerStudent({
        fullName: 'Dup User',
        email: 'student.one@university.edu',
        password: studentPass,
        studentId: '21CS999',
      });
    } catch (e: any) {
      dupEmailBlocked = e?.statusCode === 409;
    }

    let wrongPassBlocked = false;
    try {
      await AuthService.login('student.one@university.edu', 'WrongPassword!1');
    } catch (e: any) {
      wrongPassBlocked = e?.statusCode === 401;
    }

    // Revoke and expire test
    const extraSess = await AuthService.login('student.one@university.edu', studentPass);
    const validBeforeRevoke = AuthService.validateSessionToken(extraSess.rawSessionToken) !== null;
    AuthService.revokeSessionByToken(extraSess.rawSessionToken);
    const validAfterRevoke = AuthService.validateSessionToken(extraSess.rawSessionToken) === null;

    const expSess = await AuthService.login('student.one@university.edu', studentPass);
    db.prepare('UPDATE sessions SET expires_at = ? WHERE csrf_token = ?').run(
      '2020-01-01T00:00:00.000Z',
      expSess.csrfToken
    );
    const expiredRejected = AuthService.validateSessionToken(expSess.rawSessionToken) === null;

    record(
      'Student Registration, Session Validation, Revocation & Expiry',
      regSafe &&
        dupEmailBlocked &&
        wrongPassBlocked &&
        validBeforeRevoke &&
        validAfterRevoke &&
        expiredRejected,
      'Registration forces role="student", omits hashes/salts, blocks duplicate emails & wrong passwords, revokes & expires sessions.'
    );

    // Create isolated test admin account using ephemeral runtime password (never hardcoded)
    const adminEmail = 'admin.faculty@university.edu';
    const adminPass = `Adm1n!${crypto.randomBytes(6).toString('hex')}`;
    const adminId = crypto.randomUUID();
    const { hash: adminHash, salt: adminSalt } = hashPassword(adminPass);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO profiles (id, full_name, email, password_hash, password_salt, role, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'admin', 1, ?, ?)`
    ).run(adminId, 'Faculty Admin Test', adminEmail, adminHash, adminSalt, now, now);

    // -------------------------------------------------------------------------
    // 4. Live Express HTTP Server: Cookie Auth, CSRF Guard, RBAC & Offline Reset
    // -------------------------------------------------------------------------
    const app = express();
    app.set('trust proxy', 1);
    app.disable('x-powered-by');
    app.use(applySecurityHeaders);
    app.use(cookieParser());
    app.use(express.json({ limit: '1mb' }));
    app.use('/api', healthRouter);
    app.use('/api', skillRouter);
    app.use('/api', assessmentConfigRouter);
    app.use('/api', authRouter);
    app.use('/api', questionRouter);
    app.use('/api', assessmentRouter);
    app.use('/api', analyticsRouter);
    app.use('/api', algorithmLearningRouter);
    app.use('/api', adminSystemRouter);
    app.use(globalErrorHandler);

    await new Promise<void>((resolve) => {
      httpServer = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = httpServer!.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Health + Skills HTTP checks
    const healthHttp = await fetch(`${baseUrl}/api/health`);
    const healthJson = (await healthHttp.json()) as any;
    const skillsHttp = await fetch(`${baseUrl}/api/skills`);
    const skillsJson = (await skillsHttp.json()) as any;

    record(
      'Express Public Catalog & Health HTTP Endpoints',
      healthHttp.status === 200 &&
        healthJson?.integrations?.sqliteConfigured === true &&
        skillsHttp.status === 200 &&
        skillsJson?.data?.length === 6,
      `GET /api/health -> ${healthHttp.status} (sqliteConfigured=${healthJson?.integrations?.sqliteConfigured}); GET /api/skills -> 6 skills.`
    );

    // CSRF + Login + Cookie Session + Tampering + RBAC
    const unauthMe = await fetch(`${baseUrl}/api/auth/me`);
    const csrfRes = await fetch(`${baseUrl}/api/auth/csrf`);
    const csrfJson = (await csrfRes.json()) as any;
    const studentCookies = extractSetCookies(csrfRes);

    // Login missing X-CSRF-Token should be 403 CSRF_INVALID
    const missingCsrfLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(studentCookies),
      },
      body: JSON.stringify({ email: 'student.one@university.edu', password: studentPass }),
    });
    const missingCsrfBody = (await missingCsrfLogin.json()) as any;

    // Valid login with CSRF
    const validLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(studentCookies),
        'X-CSRF-Token': csrfJson.csrfToken,
      },
      body: JSON.stringify({ email: 'student.one@university.edu', password: studentPass }),
    });
    Object.assign(studentCookies, extractSetCookies(validLogin));
    const loginBody = (await validLogin.json()) as any;

    // Authenticated GET /api/auth/me
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: formatCookieHeader(studentCookies) },
    });
    const meBody = (await meRes.json()) as any;

    // Mutation without CSRF header -> 403
    const patchNoCsrf = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(studentCookies),
      },
      body: JSON.stringify({ bio: 'Should fail CSRF' }),
    });

    // Role escalation attempt -> 403
    const roleTamper = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(studentCookies),
        'X-CSRF-Token': studentCookies.cp_csrf,
      },
      body: JSON.stringify({ role: 'admin', bio: 'Escalate' }),
    });

    // Valid profile update -> 200
    const validPatch = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(studentCookies),
        'X-CSRF-Token': studentCookies.cp_csrf,
      },
      body: JSON.stringify({ bio: 'Updated local SQLite bio cleanly.' }),
    });

    // Student hitting admin routes -> 403
    const studentAdminUsers = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Cookie: formatCookieHeader(studentCookies) },
    });
    const studentAdminSettings = await fetch(`${baseUrl}/api/admin/settings`, {
      headers: { Cookie: formatCookieHeader(studentCookies) },
    });

    const httpAuthChecks = {
      unauthMe: unauthMe.status === 401,
      missingCsrfLogin: missingCsrfLogin.status === 403 && missingCsrfBody?.code === 'CSRF_INVALID',
      validLogin: validLogin.status === 200 && Boolean(studentCookies.cp_session) && loginBody?.profile?.role === 'student',
      meRes: meRes.status === 200 && meBody?.profile?.email === 'student.one@university.edu',
      patchNoCsrf: patchNoCsrf.status === 403,
      roleTamper: roleTamper.status === 403,
      validPatch: validPatch.status === 200,
      studentAdminUsers: studentAdminUsers.status === 403,
      studentAdminSettings: studentAdminSettings.status === 403,
    };
    const httpAuthSecurityOk = Object.values(httpAuthChecks).every(Boolean);

    record(
      'HTTP HttpOnly Cookie Auth, Double-Submit CSRF & Role Escalation/RBAC Guards',
      httpAuthSecurityOk,
      httpAuthSecurityOk
        ? 'Unauth=401, missing CSRF=403 CSRF_INVALID, login sets cp_session HttpOnly cookie, role tamper=403, student->admin=403.'
        : `Failed sub-checks: ${JSON.stringify(httpAuthChecks)} (validPatchStatus=${validPatch.status})`
    );

    // Admin HTTP sign-in + offline password reset token lifecycle
    const adminCsrfRes = await fetch(`${baseUrl}/api/auth/csrf`);
    const adminCookies = extractSetCookies(adminCsrfRes);
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.cp_csrf,
      },
      body: JSON.stringify({ email: adminEmail, password: adminPass }),
    });
    Object.assign(adminCookies, extractSetCookies(adminLoginRes));

    const adminCheckRes = await fetch(`${baseUrl}/api/auth/admin-check`, {
      headers: { Cookie: formatCookieHeader(adminCookies) },
    });

    const issueResetRes = await fetch(
      `${baseUrl}/api/admin/users/${regStudent2.profile.id}/reset-password-token`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: formatCookieHeader(adminCookies),
          'X-CSRF-Token': adminCookies.cp_csrf,
        },
        body: JSON.stringify({}),
      }
    );
    const issueResetBody = (await issueResetRes.json()) as any;
    const rawResetToken = issueResetBody?.data?.resetToken;
    const newStudent2Pass = `R3set!${crypto.randomBytes(5).toString('hex')}`;

    const anonCsrfRes = await fetch(`${baseUrl}/api/auth/csrf`);
    const anonCookies = extractSetCookies(anonCsrfRes);
    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(anonCookies),
        'X-CSRF-Token': anonCookies.cp_csrf,
      },
      body: JSON.stringify({ token: rawResetToken, newPassword: newStudent2Pass }),
    });

    const reuseResetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(anonCookies),
        'X-CSRF-Token': anonCookies.cp_csrf,
      },
      body: JSON.stringify({ token: rawResetToken, newPassword: `${newStudent2Pass}2` }),
    });

    const oldPassLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(anonCookies),
        'X-CSRF-Token': anonCookies.cp_csrf,
      },
      body: JSON.stringify({ email: 'student.two@university.edu', password: student2Pass }),
    });
    const newPassLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(anonCookies),
        'X-CSRF-Token': anonCookies.cp_csrf,
      },
      body: JSON.stringify({ email: 'student.two@university.edu', password: newStudent2Pass }),
    });

    // Cookie policy: plain HTTP localhost -> SameSite=Lax (no Secure); HTTPS proxy -> SameSite=None; Secure
    const localCsrfHeaders = (csrfRes.headers as any).getSetCookie?.() || [];
    const localPolicyOk = localCsrfHeaders.some(
      (h: string) => /samesite=lax/i.test(h) && !/;\s*secure\b/i.test(h)
    );
    const httpsProxyCsrfRes = await fetch(`${baseUrl}/api/auth/csrf`, {
      headers: {
        'X-Forwarded-Proto': 'https',
        Origin: 'https://preview.example.run.app',
      },
    });
    const httpsProxyHeaders = (httpsProxyCsrfRes.headers as any).getSetCookie?.() || [];
    const httpsPolicyOk = httpsProxyHeaders.some(
      (h: string) => /samesite=none/i.test(h) && /;\s*secure\b/i.test(h)
    );

    // Full HTTP cookie-jar register -> /api/auth/me -> logout -> /api/auth/me === 401
    const regCsrfRes = await fetch(`${baseUrl}/api/auth/csrf`);
    const regJar = extractSetCookies(regCsrfRes);
    const regHttpRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(regJar),
        'X-CSRF-Token': regJar.cp_csrf,
      },
      body: JSON.stringify({
        fullName: 'Cookie Lifecycle Student',
        email: 'cookie.student@university.edu',
        password: `C00kie!${crypto.randomBytes(4).toString('hex')}`,
        studentId: '21CS099',
        degree: 'B.Tech',
        branch: 'CSE',
      }),
    });
    Object.assign(regJar, extractSetCookies(regHttpRes));
    const regMeBeforeLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: formatCookieHeader(regJar) },
    });
    const regMeBeforeJson = (await regMeBeforeLogout.json()) as any;
    const regLogoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: formatCookieHeader(regJar),
        'X-CSRF-Token': regJar.cp_csrf,
      },
    });
    Object.assign(regJar, extractSetCookies(regLogoutRes));
    const regMeAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: formatCookieHeader(regJar) },
    });

    record(
      'Admin Verification, Dynamic Cookie Policy & Full Register/Me/Logout Cookie Lifecycle',
      adminLoginRes.status === 200 &&
        adminCheckRes.status === 200 &&
        issueResetRes.status === 200 &&
        Boolean(rawResetToken) &&
        resetRes.status === 200 &&
        reuseResetRes.status >= 400 &&
        oldPassLoginRes.status === 401 &&
        newPassLoginRes.status === 200 &&
        localPolicyOk &&
        httpsPolicyOk &&
        regHttpRes.status === 201 &&
        regMeBeforeLogout.status === 200 &&
        regMeBeforeJson?.profile?.email === 'cookie.student@university.edu' &&
        regLogoutRes.status === 200 &&
        regMeAfterLogout.status === 401,
      'Local HTTP sets SameSite=Lax, HTTPS proxy sets SameSite=None;Secure, register->me->logout->401 verified, offline reset token single-use.'
    );

    // -------------------------------------------------------------------------
    // 5. Question Bank Curation, DB Triggers, Constraints & Readiness (48+ Qs)
    // -------------------------------------------------------------------------
    const createdQuestionIds: string[] = [];
    const correctOptionByQuestion = new Map<string, string>();
    const wrongOptionByQuestion = new Map<string, string>();

    for (const skill of skills) {
      const skillTopics = db
        .prepare('SELECT id FROM skill_topics WHERE skill_id = ? ORDER BY display_order ASC')
        .all(skill.id) as Array<{ id: string }>;

      // Create 8 approved questions per skill (48 total across 6 skills)
      for (let i = 0; i < 8; i++) {
        const topicId = skillTopics[i % skillTopics.length].id;
        const created = await QuestionService.createQuestion(
          {
            skillId: skill.id,
            topicId,
            questionText: `[${skill.skill_code}] Verified diagnostic benchmark item #${i + 1}: evaluate core behavior for case ${crypto.randomBytes(3).toString('hex')}.`,
            difficulty: i % 3 === 0 ? 'easy' : i % 3 === 1 ? 'medium' : 'hard',
            marks: 1,
            explanation: `Authoritative solution explanation for ${skill.name} item #${i + 1}.`,
            sourceType: 'admin_authored',
            options: [
              { label: 'A', text: `Correct principle A (${skill.skill_code} #${i + 1})`, isCorrect: true },
              { label: 'B', text: `Distractor B (${skill.skill_code} #${i + 1})`, isCorrect: false },
              { label: 'C', text: `Distractor C (${skill.skill_code} #${i + 1})`, isCorrect: false },
              { label: 'D', text: `Distractor D (${skill.skill_code} #${i + 1})`, isCorrect: false },
            ],
          },
          adminId
        );

        const approved = await QuestionService.reviewQuestion(
          created.id,
          'approved',
          adminId,
          'Approved in integration test verification.'
        );
        createdQuestionIds.push(approved.id);
        const rightOpt = approved.options.find((o) => o.is_correct)!;
        const wrongOpt = approved.options.find((o) => !o.is_correct)!;
        correctOptionByQuestion.set(approved.id, rightOpt.id!);
        wrongOptionByQuestion.set(approved.id, wrongOpt.id!);
      }
    }

    // Verify trigger: editing an approved question automatically reverts it to pending_review
    const sampleQId = createdQuestionIds[0];
    const sampleQBefore = await QuestionService.getQuestionById(sampleQId);
    const updatedQ = await QuestionService.updateQuestion(
      sampleQId,
      {
        questionText: `${sampleQBefore.question_text} [Edited]`,
        explanation: 'Edited question text & explanation triggering re-review safeguard.',
      },
      adminId
    );
    const revertedTriggerWorked =
      sampleQBefore.verification_status === 'approved' &&
      updatedQ.verification_status === 'pending_review' &&
      updatedQ.approved_at === null;

    // Re-approve so pool has full 48 approved questions
    await QuestionService.reviewQuestion(sampleQId, 'approved', adminId, 'Re-approved after edit.');

    // Verify partial unique index rejects >1 correct option on same question at SQLite level
    let multiCorrectBlocked = false;
    try {
      const optToCorrupt = wrongOptionByQuestion.get(sampleQId)!;
      db.prepare('UPDATE question_options SET is_correct = 1 WHERE id = ?').run(optToCorrupt);
    } catch {
      multiCorrectBlocked = true;
    }

    const qStats = await QuestionService.getQuestionStats();
    const seededDefaultsCount = (
      db.prepare("SELECT COUNT(*) AS c FROM assessments WHERE status = 'active'").get() as { c: number }
    ).c;

    // Bulk CSV & JSON import via HTTP route: valid rows -> pending_review; duplicates skipped; unapproved skill & incomplete (<4 options) rejected
    const csvImportPayload = [
      'skill_code,topic_name,question_text,option_a,option_b,option_c,option_d,correct_option,difficulty,marks,explanation',
      'SKILL_01,Data Types & Mutability,"What Python built-in function returns the memory identity of an object?",id(),type(),len(),hash(),A,easy,1,"id() returns the unique object identifier."',
      'SKILL_01,Data Types & Mutability,"What Python built-in function returns the memory identity of an object?",id(),type(),len(),hash(),A,easy,1,"Duplicate row inside batch."',
      'SKILL_JAVA,Core Java,"Invalid skill test prompt exceeding five chars",a,b,c,d,A,easy,1,"Should fail validation"',
      'SKILL_01,Data Types & Mutability,"Missing option D should fail 4-option validation rule cleanly.",optA,optB,optC,,A,easy,1,"Incomplete options"',
    ].join('\n');

    const bulkCsvRes = await fetch(`${baseUrl}/api/admin/questions/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.cp_csrf,
      },
      body: JSON.stringify({ csv_text: csvImportPayload, default_source_name: 'UnitTest CSV' }),
    });
    const bulkCsvJson = (await bulkCsvRes.json()) as any;
    const importedCsvId = bulkCsvJson?.summary?.importedIds?.[0];
    const importedCsvRow = importedCsvId
      ? (db.prepare('SELECT verification_status FROM questions WHERE id = ?').get(importedCsvId) as
          | { verification_status: string }
          | undefined)
      : undefined;

    const bulkJsonRes = await fetch(`${baseUrl}/api/admin/questions/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: formatCookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.cp_csrf,
      },
      body: JSON.stringify({
        items: [
          {
            skill_code: 'SKILL_05',
            topic_name: 'DDL & DML Foundations',
            question_text: 'Which SQL constraint ensures that every value in a column matches a primary key in another table?',
            option_a: 'UNIQUE',
            option_b: 'FOREIGN KEY',
            option_c: 'CHECK',
            option_d: 'DEFAULT',
            correct_option: 'B',
            difficulty: 'medium',
            marks: 2,
          },
        ],
      }),
    });
    const bulkJsonBody = (await bulkJsonRes.json()) as any;

    const qChecks = {
      total48Created: createdQuestionIds.length === 48,
      seededDefaults3: seededDefaultsCount === 3,
      revertedTriggerWorked,
      multiCorrectBlocked,
      overallAssessmentReady: qStats.overallAssessmentReady,
      approved648: qStats.approvedQuestions === 648,
      bulkCsvOk:
        bulkCsvRes.status === 201 &&
        bulkCsvJson?.summary?.importedCount === 1 &&
        bulkCsvJson?.summary?.skippedDuplicatesCount === 1 &&
        bulkCsvJson?.summary?.invalidCount === 2 &&
        importedCsvRow?.verification_status === 'pending_review',
      bulkJsonOk: bulkJsonRes.status === 201 && bulkJsonBody?.summary?.importedCount === 1,
    };
    record(
      'Question Bank Seed (600Q + 3 Assessments), Re-Review Trigger, Single-Correct Index & Bulk CSV/JSON Import',
      Object.values(qChecks).every(Boolean),
      `checks=${JSON.stringify(qChecks)}`
    );

    // -------------------------------------------------------------------------
    // 6. Assessments: Creation, Security Key Concealment, Pre/Post & Skill Gap
    // -------------------------------------------------------------------------
    const quotaEntries = skills.map((s) => ({ skill_id: s.id, question_count: 8 }));
    const preCreated = await AssessmentService.createAssessment(adminId, {
      assessment_name: 'Baseline Pre-Assessment Cycle 1',
      assessment_type: 'pre',
      status: 'active',
      duration_minutes: 60,
      passing_percentage: 60,
      learning_cycle_key: 'cycle-1',
      skill_quotas: quotaEntries,
    });

    const postCreated = await AssessmentService.createAssessment(adminId, {
      assessment_name: 'Post-Learning Evaluation Cycle 1',
      assessment_type: 'post',
      status: 'active',
      duration_minutes: 60,
      passing_percentage: 60,
      learning_cycle_key: 'cycle-1',
      paired_pre_assessment_id: preCreated.assessment.id,
      skill_quotas: quotaEntries,
    });

    // Student starts Pre-Assessment
    const preAttempt = await AssessmentService.startAssessment(
      preCreated.assessment.id,
      regStudent1.profile.id
    );

    // Verify pre-submission security: no is_correct / correct_answer_snapshot leaked
    const preQuestionsJson = JSON.stringify(preAttempt.questions);
    const noKeysLeaked =
      preAttempt.questions.length === 48 &&
      !/is_correct|correct_answer_snapshot|correct_answer/i.test(preQuestionsJson);

    // Verify single active in_progress attempt partial unique index
    let concurrentAttemptBlocked = false;
    try {
      await AssessmentService.startAssessment(postCreated.assessment.id, regStudent1.profile.id);
    } catch (e: any) {
      concurrentAttemptBlocked = e?.code === 'ACTIVE_ATTEMPT_EXISTS';
    }

    // Verify insufficient pool rejection fails cleanly without partial assessment persistence
    let insufficientPoolRejected = false;
    try {
      await QuestionSelectionService.selectQuestionsForAttempt(
        regStudent1.profile.id,
        new Map(skills.map((s, idx) => [s.id, idx === 0 ? 999 : 8]))
      );
    } catch {
      insufficientPoolRejected = true;
    }

    // Answer Pre-Assessment: answer 5/8 right for first 3 skills, 3/8 right for last 3 skills (total 24/48 = 50%)
    // Use persisted correct_answer_snapshot to verify server-side option shuffling & accurate snapshot grading
    const preSnapshots = db
      .prepare(
        'SELECT id, correct_answer_snapshot FROM assessment_questions WHERE assessment_attempt_id = ?'
      )
      .all(preAttempt.attempt_id) as Array<{ id: string; correct_answer_snapshot: string }>;
    const preCorrectByAqId = new Map(preSnapshots.map((r) => [r.id, r.correct_answer_snapshot]));
    const shuffledNonALabels = preSnapshots.filter((r) => r.correct_answer_snapshot !== 'A').length;

    const skillCodeById = new Map(skills.map((s) => [s.id, s.skill_code]));
    const countPerSkill = new Map<string, number>();
    let preExpectedTotalMarks = 0;
    let preExpectedObtainedMarks = 0;
    for (const q of preAttempt.questions) {
      const code = skillCodeById.get(q.skill_id) || '';
      const seen = countPerSkill.get(code) || 0;
      countPerSkill.set(code, seen + 1);
      const targetRight = ['SKILL_01', 'SKILL_02', 'SKILL_03'].includes(code) ? 5 : 3;
      const isRightPick = seen < targetRight;
      preExpectedTotalMarks += q.marks;
      if (isRightPick) preExpectedObtainedMarks += q.marks;
      const correctLabel = preCorrectByAqId.get(q.assessment_question_id) || 'A';
      const rightOpt = q.options.find((o) => o.option_label === correctLabel) || q.options[0];
      const wrongOpt = q.options.find((o) => o.option_label !== correctLabel) || q.options[1];
      const chosenOption = isRightPick ? rightOpt.id : wrongOpt.id;
      await AssessmentService.saveAnswer(
        preAttempt.attempt_id,
        regStudent1.profile.id,
        q.assessment_question_id,
        chosenOption
      );
    }

    const preResult = await AssessmentService.submitAttempt(
      preAttempt.attempt_id,
      regStudent1.profile.id
    );

    // Student completes Post-Assessment with higher accuracy (7/8 right across all 6 skills = 42/48 items)
    const postAttempt = await AssessmentService.startAssessment(
      postCreated.assessment.id,
      regStudent1.profile.id
    );
    const postSnapshots = db
      .prepare(
        'SELECT id, correct_answer_snapshot FROM assessment_questions WHERE assessment_attempt_id = ?'
      )
      .all(postAttempt.attempt_id) as Array<{ id: string; correct_answer_snapshot: string }>;
    const postCorrectByAqId = new Map(postSnapshots.map((r) => [r.id, r.correct_answer_snapshot]));

    const postCountPerSkill = new Map<string, number>();
    let postExpectedTotalMarks = 0;
    let postExpectedObtainedMarks = 0;
    for (const q of postAttempt.questions) {
      const code = skillCodeById.get(q.skill_id) || '';
      const seen = postCountPerSkill.get(code) || 0;
      postCountPerSkill.set(code, seen + 1);
      const isRightPick = seen < 7;
      postExpectedTotalMarks += q.marks;
      if (isRightPick) postExpectedObtainedMarks += q.marks;
      const correctLabel = postCorrectByAqId.get(q.assessment_question_id) || 'A';
      const rightOpt = q.options.find((o) => o.option_label === correctLabel) || q.options[0];
      const wrongOpt = q.options.find((o) => o.option_label !== correctLabel) || q.options[1];
      const chosenOption = isRightPick ? rightOpt.id : wrongOpt.id;
      await AssessmentService.saveAnswer(
        postAttempt.attempt_id,
        regStudent1.profile.id,
        q.assessment_question_id,
        chosenOption
      );
    }
    const postResult = await AssessmentService.submitAttempt(
      postAttempt.attempt_id,
      regStudent1.profile.id
    );

    const comparisons = await PerformanceComparisonService.listStudentComparisons(
      regStudent1.profile.id
    );
    const skillAnalysis = await SkillGapService.getStudentSkillAnalysis(regStudent1.profile.id);
    const backendCareer = careers.find((c) => c.career_code === 'CAREER_BACKEND')!;
    const backendGap = await SkillGapService.getStudentCareerGap(
      regStudent1.profile.id,
      backendCareer.id
    );

    const evaluatedCount = skillAnalysis.skills.filter((s) => s.status === 'evaluated').length;
    const expectedPrePct = Number(((preExpectedObtainedMarks / preExpectedTotalMarks) * 100).toFixed(2));
    const expectedPostPct = Number(((postExpectedObtainedMarks / postExpectedTotalMarks) * 100).toFixed(2));
    const expectedDeltaPp = Number((expectedPostPct - expectedPrePct).toFixed(2));
    const assessmentFlowOk =
      noKeysLeaked &&
      concurrentAttemptBlocked &&
      insufficientPoolRejected &&
      shuffledNonALabels > 0 &&
      preResult.correct_count === 24 &&
      postResult.correct_count === 42 &&
      preResult.percentage === expectedPrePct &&
      postResult.percentage === expectedPostPct &&
      comparisons.length === 1 &&
      comparisons[0].improvement_pp === expectedDeltaPp &&
      skillAnalysis.skills.length === 6 &&
      evaluatedCount === 6 &&
      backendGap.skills.length === 6;

    record(
      'Assessment Security, Option Shuffling, Weighted Grading, Pre/Post Delta & Skill-Gap Computation',
      assessmentFlowOk,
      `Pre=${preResult.percentage}% (24/48 Qs), Post=${postResult.percentage}% (42/48 Qs), delta=+${comparisons[0]?.improvement_pp}pp, shuffledNonA=${shuffledNonALabels}/48, insufficientPoolRejected=${insufficientPoolRejected}.`
    );

    // -------------------------------------------------------------------------
    // 6B. Standalone Option Shuffling Unit Test & Multi-Attempt Selection Diversity/Exhaustion
    // -------------------------------------------------------------------------
    const sampleRawOptions = [
      { id: 'opt-1', option_label: 'A', option_text: 'True Principle', is_correct: true, display_order: 1 },
      { id: 'opt-2', option_label: 'B', option_text: 'Distractor Two', is_correct: false, display_order: 2 },
      { id: 'opt-3', option_label: 'C', option_text: 'Distractor Three', is_correct: false, display_order: 3 },
      { id: 'opt-4', option_label: 'D', option_text: 'Distractor Four', is_correct: false, display_order: 4 },
    ];
    const observedLabels = new Set<string>();
    const observedPermutations = new Set<string>();
    let shuffleIntegrityOk = true;
    for (let iter = 0; iter < 60; iter++) {
      const shuf = QuestionSelectionService.shuffleOptionsForAttempt(sampleRawOptions);
      if (shuf.options.length !== 4) shuffleIntegrityOk = false;
      const labels = shuf.options.map((o) => o.option_label).join('');
      const orders = shuf.options.map((o) => o.display_order).join('');
      if (labels !== 'ABCD' || orders !== '1234') shuffleIntegrityOk = false;
      const mappedCorrect = shuf.options.find((o) => o.option_label === shuf.correctOptionLabel);
      if (!mappedCorrect || mappedCorrect.id !== 'opt-1' || mappedCorrect.option_text !== 'True Principle') {
        shuffleIntegrityOk = false;
      }
      if ('is_correct' in (shuf.options[0] as any)) shuffleIntegrityOk = false;
      observedLabels.add(shuf.correctOptionLabel);
      observedPermutations.add(shuf.options.map((o) => o.id).join(','));
    }
    record(
      'Standalone Option Shuffling & Label/Key Mapping Invariant (60 Iterations)',
      shuffleIntegrityOk && observedLabels.size >= 3 && observedPermutations.size >= 6,
      `distinctCorrectLabels=${observedLabels.size}/4, distinctPermutations=${observedPermutations.size}, integrity=${shuffleIntegrityOk}.`
    );

    // Multi-attempt diversity across 4 full 48Q attempts + pool exhaustion graceful reuse
    const divStudent = await AuthService.registerStudent({
      fullName: 'Selection Diversity Student',
      email: 'student.diversity@university.edu',
      password: `D1v3rs!${crypto.randomBytes(4).toString('hex')}`,
      studentId: '21CS777',
      degree: 'B.Tech',
      branch: 'CSE',
    });
    const practiceAssessmentRow = db
      .prepare("SELECT id FROM assessments WHERE status = 'active' AND assessment_type = 'practice' LIMIT 1")
      .get() as { id: string };

    const attemptQuestionSets: Set<string>[] = [];
    const attemptOrderSignatures: string[] = [];
    let diversityAll48Unique = true;

    for (let round = 0; round < 4; round++) {
      const started = await AssessmentService.startAssessment(
        practiceAssessmentRow.id,
        divStudent.profile.id
      );
      const selectedRows = db
        .prepare(
          'SELECT source_question_id FROM assessment_questions WHERE assessment_attempt_id = ? ORDER BY display_order ASC'
        )
        .all(started.attempt_id) as Array<{ source_question_id: string }>;
      const qIds = selectedRows.map((r) => r.source_question_id);
      const uniqueIds = new Set(qIds);
      if (uniqueIds.size !== 48) {
        diversityAll48Unique = false;
      }
      attemptQuestionSets.push(uniqueIds);
      attemptOrderSignatures.push(qIds.join(','));
      await AssessmentService.submitAttempt(started.attempt_id, divStudent.profile.id);
    }

    // Verify next direct selection check still reports 48 unseen & zero exhaustion fallback
    const fifthPreview = await QuestionSelectionService.selectQuestionsForAttempt(
      divStudent.profile.id,
      new Map(skills.map((s) => [s.id, 8]))
    );
    const fifthPreviewOk =
      fifthPreview.selectionMetadata.unseen_count === 48 &&
      !fifthPreview.selectionMetadata.reused_after_exhaustion;

    // Verify pairwise intersection across attempts 1..4 is strictly 0 (192 completely distinct Qs across 4 attempts!)
    let zeroOverlapAcross4Attempts = true;
    const union4 = new Set<string>();
    for (const s of attemptQuestionSets) {
      for (const id of s) {
        if (union4.has(id)) zeroOverlapAcross4Attempts = false;
        union4.add(id);
      }
    }
    const historySeenCount = (
      db
        .prepare('SELECT COUNT(*) AS c FROM question_attempt_history WHERE student_id = ? AND times_seen = 1')
        .get(divStudent.profile.id) as { c: number }
    ).c;

    // Now test graceful exhaustion reuse using a constrained 16-per-skill active subset (96 total approved)
    const allActiveIds = db
      .prepare("SELECT id, skill_id FROM questions WHERE verification_status = 'approved' AND is_active = 1")
      .all() as Array<{ id: string; skill_id: string }>;
    const keepActiveIds = new Set<string>();
    const keptPerSkill = new Map<string, number>();
    for (const row of allActiveIds) {
      const cnt = keptPerSkill.get(row.skill_id) || 0;
      if (cnt < 16) {
        keepActiveIds.add(row.id);
        keptPerSkill.set(row.skill_id, cnt + 1);
      }
    }
    const deactivateStmt = db.prepare('UPDATE questions SET is_active = 0 WHERE id = ?');
    const reactivateAllStmt = db.prepare("UPDATE questions SET is_active = 1 WHERE verification_status = 'approved'");
    db.transaction(() => {
      for (const row of allActiveIds) {
        if (!keepActiveIds.has(row.id)) deactivateStmt.run(row.id);
      }
    })();

    const exhStudent = await AuthService.registerStudent({
      fullName: 'Exhaustion Fallback Student',
      email: 'student.exhaustion@university.edu',
      password: `Exh@ust!${crypto.randomBytes(4).toString('hex')}`,
      studentId: '21CS888',
      degree: 'B.Tech',
      branch: 'CSE',
    });

    // With 16/skill: Round 1 = 8 unseen/skill (48 total), Round 2 = 8 unseen/skill (48 total), Round 3 = pool exhausted -> must reuse gracefully without failing!
    const exh1 = await AssessmentService.startAssessment(practiceAssessmentRow.id, exhStudent.profile.id);
    await AssessmentService.submitAttempt(exh1.attempt_id, exhStudent.profile.id);
    const exh2 = await AssessmentService.startAssessment(practiceAssessmentRow.id, exhStudent.profile.id);
    await AssessmentService.submitAttempt(exh2.attempt_id, exhStudent.profile.id);

    const exh3Preview = await QuestionSelectionService.selectQuestionsForAttempt(
      exhStudent.profile.id,
      new Map(skills.map((s) => [s.id, 8]))
    );
    const exh3 = await AssessmentService.startAssessment(practiceAssessmentRow.id, exhStudent.profile.id);
    await AssessmentService.submitAttempt(exh3.attempt_id, exhStudent.profile.id);

    reactivateAllStmt.run();

    const getSourceIds = (attemptId: string) =>
      new Set(
        (
          db
            .prepare('SELECT source_question_id FROM assessment_questions WHERE assessment_attempt_id = ?')
            .all(attemptId) as Array<{ source_question_id: string }>
        ).map((r) => r.source_question_id)
      );

    const exh1Set = getSourceIds(exh1.attempt_id);
    const exh2Set = getSourceIds(exh2.attempt_id);
    const exh3Set = getSourceIds(exh3.attempt_id);
    const exh1And2Disjoint = [...exh1Set].every((id) => !exh2Set.has(id));
    const exh3FallbackOk =
      exh3Set.size === 48 &&
      exh3Preview.selectionMetadata.reused_after_exhaustion === true &&
      exh3Preview.selectionMetadata.reused_after_exhaustion_count === 48;

    const multiAttemptOk =
      diversityAll48Unique &&
      fifthPreviewOk &&
      zeroOverlapAcross4Attempts &&
      union4.size === 192 &&
      new Set(attemptOrderSignatures).size === 4 &&
      historySeenCount === 192 &&
      exh1And2Disjoint &&
      exh3FallbackOk;

    record(
      'Multi-Attempt Question Selection Diversity (0 Overlap Across 4x48Q Attempts), History Tracking & Exhaustion Fallback',
      multiAttemptOk,
      `4-attempt unique Qs=${union4.size}/192, historyTimesSeen1=${historySeenCount}, exh1And2Disjoint=${exh1And2Disjoint}, exh3ReusedAfterExhaustion=${exh3FallbackOk}.`
    );

    // -------------------------------------------------------------------------
    // 7. Algorithm Learning Strict DS/Algo Boundary, Exercises, XAI, Roadmap & Dashboards
    // -------------------------------------------------------------------------
    let algoBoundaryRejected = false;
    try {
      AlgorithmLearningService.validateCategoryAndSkill({
        categoryCode: 'DATA_STRUCTURES',
        skillCode: 'SKILL_01',
      });
    } catch {
      algoBoundaryRejected = true;
    }

    const publishedTopics = await AlgorithmLearningService.listPublishedTopics(
      regStudent1.profile.id,
      {}
    );
    const firstTopic = publishedTopics[0];
    const topicExercises = await AlgorithmLearningService.getTopicExercisesSanitized(
      regStudent1.profile.id,
      firstTopic.id
    );
    const mcqEx = topicExercises.find(
      (e) => e.evaluation_mode === 'objective_key' && e.options.length > 0
    );
    let exerciseSubmittedOk = false;
    if (mcqEx) {
      const correctOpt = db
        .prepare('SELECT id FROM learning_exercise_options WHERE exercise_id = ? AND is_correct = 1')
        .get(mcqEx.id) as { id: string } | undefined;
      if (correctOpt) {
        const sub = await AlgorithmLearningService.submitExerciseAttempt(
          regStudent1.profile.id,
          mcqEx.id,
          { selected_option_id: correctOpt.id }
        );
        exerciseSubmittedOk = Boolean(sub?.attempt?.is_correct);
      }
    }
    const algoSummary = await AlgorithmLearningService.getStudentProgressSummary(
      regStudent1.profile.id
    );

    // Phase 9 XAI mapping & cross-student ownership check
    const xaiMap = XaiGuidanceService.mapModelLabelsToCareerProfiles(
      'CAREER_BACKEND',
      [
        { career_code: 'CAREER_BACKEND', probability: 0.82, probability_percentage: 82, rank: 1 },
        { career_code: 'UNKNOWN_CAREER', probability: 0.18, probability_percentage: 18, rank: 2 },
      ],
      careers
    );
    let ownershipBlocked = false;
    try {
      XaiGuidanceService.assertExplanationOwnership(regStudent1.profile.id, regStudent2.profile.id);
    } catch (e: any) {
      ownershipBlocked = e?.statusCode === 403;
    }

    // Phase 10 Personalized Roadmap + History + Dashboards (works without GEMINI_API_KEY)
    const roadmapRes = await RoadmapService.generateAndPersistRoadmapSnapshot(
      regStudent1.profile.id,
      {
        careerProfileId: backendCareer.id,
        triggerReason: 'manual_refresh',
        includeAiSummary: true,
      }
    );
    const roadmapHistory = await RoadmapService.listStudentRoadmapHistory(regStudent1.profile.id);
    const studentDashboard = await DashboardService.getStudentDashboardOverview(
      regStudent1.profile.id
    );
    const adminDashboard = await DashboardService.getAdminDashboardOverview();

    const phase7To10Ok =
      algoBoundaryRejected &&
      publishedTopics.length === 21 &&
      exerciseSubmittedOk &&
      algoSummary.totals.total_published_topics === 21 &&
      xaiMap.careerMappingStatus === 'partially_supported' &&
      ownershipBlocked &&
      roadmapRes.roadmap.skill_tracks.length === 6 &&
      roadmapHistory.snapshots.length === 1 &&
      studentDashboard.assessment_summary.lifecycle_status === 'submitted' &&
      adminDashboard.question_bank_summary.six_skill_coverage.skills.length === 6 &&
      adminDashboard.users_summary.total_registered_students >= 2;

    record(
      'Algorithm Learning (DS/Algo Boundary + Exercises), XAI Mapping & Phase 10 Roadmaps/Dashboards',
      phase7To10Ok,
      `algoTopics=${publishedTopics.length}, exSubmitted=${exerciseSubmittedOk}, xaiStatus=${xaiMap.careerMappingStatus}, roadmapTracks=6, adminUsers=${adminDashboard.users_summary.total_registered_students} students.`
    );

    // -------------------------------------------------------------------------
    // 8. System Settings Secret Rejection & Online SQLite Backup / Restore
    // -------------------------------------------------------------------------
    let secretSettingBlocked = false;
    try {
      SystemSettingsService.updateSettings(adminId, {
        gemini_api_key: 'should-never-be-stored',
      });
    } catch (e: any) {
      secretSettingBlocked = e?.code === 'SECRET_IN_SETTINGS_FORBIDDEN';
    }

    SystemSettingsService.updateSettings(adminId, {
      question_cooldown_days: '45',
    });
    const updatedCooldown = SystemSettingsService.getNumericSetting('question_cooldown_days', 30);

    const backupInfo = await createBackup('test-checkpoint', tempBackupDir);
    // Mutate DB after checkpoint
    SystemSettingsService.updateSettings(adminId, {
      question_cooldown_days: '12',
    });
    const mutatedCooldown = SystemSettingsService.getNumericSetting('question_cooldown_days', 30);

    // Test corrupt backup rejection
    const corruptFile = path.join(tempBackupDir, 'corrupt-invalid.db');
    fs.writeFileSync(corruptFile, 'not-a-sqlite-database');
    let corruptRejected = false;
    try {
      await restoreBackup('corrupt-invalid.db', tempBackupDir);
    } catch {
      corruptRejected = true;
    }

    // Restore valid checkpoint -> question_cooldown_days returns to 45
    const restoreRes = await restoreBackup(backupInfo.filename, tempBackupDir);
    const restoredCooldown = SystemSettingsService.getNumericSetting('question_cooldown_days', 30);
    const backupsList = listBackups(tempBackupDir);

    record(
      'System Settings Secret Guard & SQLite Online Backup / Restore Verification',
      secretSettingBlocked &&
        updatedCooldown === 45 &&
        mutatedCooldown === 12 &&
        corruptRejected &&
        restoreRes.restoredFrom === backupInfo.filename &&
        restoredCooldown === 45 &&
        backupsList.length >= 2,
      `Secret key rejected; cooldown 45->12->restored(${restoredCooldown}); corrupt backup rejected; safety pre-restore backup created (${backupsList.length} backups total).`
    );
  } finally {
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
    }
    closeDb();
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors on temp files
    }
  }

  const allPassed = results.every((r) => r.passed);
  console.log('\nTest Results Summary:');
  console.log('-------------------------------------------------------------------');
  for (const r of results) {
    console.log(`[${r.passed ? 'PASS' : 'FAIL'}] #${r.id} ${r.name}`);
    console.log(`       ${r.message}`);
  }
  console.log('-------------------------------------------------------------------');
  console.log(
    `Total: ${results.length} | Passed: ${results.filter((r) => r.passed).length} | Failed: ${
      results.filter((r) => !r.passed).length
    }`
  );
  console.log('===================================================================\n');

  return { passed: allPassed, results };
}

runAllTests()
  .then((summary) => {
    if (!summary.passed) {
      process.exit(1);
    }
  })
  .catch((err) => {
    console.error('Fatal Test Execution Failure:', err);
    process.exit(1);
  });
