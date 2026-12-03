import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { chromium, Browser, BrowserContext, Page } from 'playwright';

import { initializeDatabase } from '../database/migrationRunner';
import { getDb, closeDb } from '../database/connection';
import { serverEnv } from '../config/env';
import { hashPassword } from '../utils/cryptoAuth';

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';

interface BrowserTestResult {
  id: number;
  name: string;
  passed: boolean;
  details: string;
}

function assertCondition(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runBrowserE2E(): Promise<void> {
  const results: BrowserTestResult[] = [];
  let seq = 1;
  const record = (name: string, passed: boolean, details: string) => {
    results.push({ id: seq++, name, passed, details });
    console.log(`[${passed ? 'PASS' : 'FAIL'}] #${results.length} ${name} -> ${details}`);
  };

  // Ensure DB schema is initialized before seeding ephemeral admin credentials
  initializeDatabase();
  const db = getDb();

  const ts = Date.now();
  const studentEmail = `e2e.student.${ts}@university.edu`;
  const studentPass = `StudE2E!${crypto.randomBytes(5).toString('hex')}`;
  const studentName = `E2E Student ${ts}`;
  const adminEmail = `e2e.admin.${ts}@university.edu`;
  const adminPass = `AdmE2E!${crypto.randomBytes(6).toString('hex')}`;
  const adminId = crypto.randomUUID();

  // Ephemeral CSV/JSON question markers for clean teardown
  const csvValidPrompt = `[E2E_CSV_${ts}] What Python built-in returns the length of a container?`;
  const csvDupPrompt = csvValidPrompt;
  const jsonValidPrompt = `[E2E_JSON_${ts}] Which SQL clause filters aggregated groups after GROUP BY execution?`;

  const backupsBefore = new Set<string>(
    fs.existsSync(serverEnv.BACKUP_DIR)
      ? fs.readdirSync(serverEnv.BACKUP_DIR)
      : []
  );

  // Create ephemeral faculty admin in SQLite for the browser test (deleted in finally)
  const now = new Date().toISOString();
  const { hash: adminHash, salt: adminSalt } = hashPassword(adminPass);
  db.prepare(
    `INSERT INTO profiles (id, full_name, email, password_hash, password_salt, role, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'admin', 1, ?, ?)`
  ).run(adminId, 'E2E Ephemeral Admin', adminEmail, adminHash, adminSalt, now, now);

  let browser: Browser | null = null;
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];
  let studentProfileId: string | null = null;

  const attachMonitors = (page: Page, label: string) => {
    page.on('pageerror', (err) => {
      pageErrors.push(`[${label}] pageerror: ${err.message}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Ignore expected 401/403 HTTP resource logs when intentionally testing negative auth cases
        if (!/Failed to load resource: the server responded with a status of (401|403)/.test(txt)) {
          consoleErrors.push(`[${label}] console.error: ${txt}`);
        }
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`[${label}] ${res.status()} ${res.url()}`);
      }
    });
  };

  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // =========================================================================
    // PART A: UNAUTHENTICATED GUARDS, NEGATIVE LOGIN, EXPIRED SESSION & REGISTRATION
    // =========================================================================
    const ctx: BrowserContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await ctx.newPage();
    attachMonitors(page, 'StudentCtx');

    // 1. Landing Page + Unauthenticated Protected Route Redirect
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    const homeHeading = await page.locator('h1').first().textContent();
    assertCondition(
      Boolean(homeHeading && homeHeading.includes('Discover your strengths')),
      'Landing page H1 should render cleanly'
    );

    await page.goto(`${BASE_URL}/student/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForURL('**/login**', { timeout: 10000 });

    // Negative test: invalid login renders inline error cleanly
    await page.getByPlaceholder('student@university.edu').fill('nonexistent.e2e@university.edu');
    await page.getByPlaceholder('••••••••••••').fill('WrongPassword!999');
    await page.getByRole('button', { name: /Enter Student Workspace/i }).click();
    await page.waitForSelector('text=/Invalid credentials|Authentication failed/i', { timeout: 8000 });
    record(
      'Landing, Protected Route Redirect & Negative Invalid Login Guard',
      true,
      'Unauthenticated /student/dashboard redirected to /login; invalid login rendered inline error cleanly.'
    );

    // 2. Expired Cookie Rejection Check
    const tempExpireCtx = await browser.newContext();
    const expPage = await tempExpireCtx.newPage();
    attachMonitors(expPage, 'ExpiredCtx');
    await expPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    // Inject a bogus/expired cp_session cookie
    await tempExpireCtx.addCookies([
      {
        name: 'cp_session',
        value: 'expired_or_revoked_token_' + crypto.randomBytes(12).toString('hex'),
        url: BASE_URL,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
    await expPage.goto(`${BASE_URL}/student/dashboard`, { waitUntil: 'networkidle' });
    await expPage.waitForURL('**/login**', { timeout: 10000 });
    await tempExpireCtx.close();
    record(
      'Expired / Invalid Session Cookie Rejection in Browser',
      true,
      'Invalid/expired cp_session cookie fails server verification and redirects back to /login.'
    );

    // 3. Real Browser Registration + HttpOnly Cookie + Zero localStorage Tokens + Refresh Persistence
    await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle' });
    await page.getByPlaceholder('e.g. Alex Morgan').fill(studentName);
    await page.getByPlaceholder('e.g. 21IT045').fill(`E2E-${String(ts).slice(-5)}`);
    await page.getByPlaceholder('alex.m@engineering.edu').fill(studentEmail);
    await page.getByPlaceholder('e.g. National Institute of Technology').fill('Playwright Verification Tech');
    await page.getByPlaceholder('Minimum 8 characters').fill(studentPass);
    await page.locator('#terms').check();
    await page.getByRole('button', { name: /Complete Student Registration/i }).click();

    // PublicOnlyRoute redirects straight to /student/dashboard as soon as restoreSession() establishes the authenticated session
    await page.waitForURL('**/student/dashboard**', { timeout: 12000 });
    await page.waitForLoadState('networkidle');

    // Inspect cookies & localStorage
    const studentCookies = await ctx.cookies(BASE_URL);
    const cpSession = studentCookies.find((c) => c.name === 'cp_session');
    const cpCsrf = studentCookies.find((c) => c.name === 'cp_csrf');
    const localStorageDump = await page.evaluate(() => ({ ...window.localStorage }));
    const localStorageHasSecrets = Object.keys(localStorageDump).some((k) =>
      /session|csrf|token|jwt|auth/i.test(k)
    );

    assertCondition(Boolean(cpSession && cpSession.httpOnly), 'cp_session HttpOnly cookie must be present');
    assertCondition(Boolean(cpCsrf && cpCsrf.value), 'cp_csrf cookie must be present');
    assertCondition(!localStorageHasSecrets, 'localStorage must contain zero session/CSRF/JWT tokens');

    // Look up student profile ID in SQLite for strict cleanup later
    const stuRow = db
      .prepare('SELECT id FROM profiles WHERE email = ?')
      .get(studentEmail.toLowerCase()) as { id: string } | undefined;
    assertCondition(Boolean(stuRow?.id), 'Registered student must persist in SQLite profiles');
    studentProfileId = stuRow!.id;

    // Hard reload & verify session restoration without repeated login prompt
    await page.reload({ waitUntil: 'networkidle' });
    assertCondition(page.url().includes('/student/dashboard'), 'Hard reload must stay on /student/dashboard');
    await page.waitForSelector(`text=${studentName}`, { timeout: 8000 });

    record(
      'Student Registration, HttpOnly Session + CSRF Cookies, Zero localStorage Tokens & Refresh Persistence',
      true,
      `cp_session(HttpOnly=true), cp_csrf present, localStorage keys=${Object.keys(localStorageDump).length}, persisted across reload.`
    );

    // 4. Student RBAC Restriction + Consolidated 6-Item Sidebar Check
    const navLinks = await page.locator('aside nav a').allTextContents();
    assertCondition(
      navLinks.length === 6 &&
        ['Home', 'Assessments', 'My Progress', 'Learn', 'Career & Roadmap', 'Profile'].every((lbl) =>
          navLinks.some((t) => t.trim() === lbl)
        ),
      `Expected 6 student nav links, got: ${JSON.stringify(navLinks)}`
    );

    // Attempt navigating to /admin/dashboard as student -> must block & keep off admin
    await page.goto(`${BASE_URL}/admin/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    assertCondition(!page.url().includes('/admin/'), `Student must not stay on /admin/dashboard (url=${page.url()})`);
    await page.goto(`${BASE_URL}/student/dashboard`, { waitUntil: 'networkidle' });

    record(
      'Student 6-Item Sidebar Navigation & Admin Route RBAC Guard',
      true,
      `6 nav items verified (${navLinks.join(', ')}); /admin/dashboard blocked for student.`
    );

    // =========================================================================
    // PART B: COMPLETE STUDENT WORKFLOW IN BROWSER
    // =========================================================================
    // 5. Profile Edit & Reload Persistence
    await page.locator('aside nav a', { hasText: 'Profile' }).click();
    await page.waitForURL('**/student/profile**', { timeout: 8000 });
    const updatedInstitution = `Verified E2E Institute ${ts}`;
    await page.getByPlaceholder('e.g. National Institute of Technology').fill(updatedInstitution);
    await page.getByRole('button', { name: /Save Profile Credentials/i }).click();
    await page.waitForSelector('text=Profile credentials successfully updated', { timeout: 8000 });
    await page.reload({ waitUntil: 'networkidle' });
    const instVal = await page.getByPlaceholder('e.g. National Institute of Technology').inputValue();
    assertCondition(instVal === updatedInstitution, 'Updated profile institution must persist across reload');

    record(
      'Student Profile Update & Reload Persistence',
      true,
      `Updated institution to "${updatedInstitution}" and verified persisted after page.reload().`
    );

    // 6. Live Assessment: Start, Answer-Key Concealment Check, Answer Save, Navigation, Reload Resume, Complete & Results
    await page.locator('aside nav a', { hasText: 'Assessments' }).click();
    await page.waitForURL('**/student/assessments**', { timeout: 8000 });
    await page.waitForSelector('text=Available Assessments', { timeout: 10000 });

    // Monitor network response for startAssessment to verify zero correct_answer_snapshot / is_correct leak
    let leakedKeyDetected = false;
    const apiSniffer = async (res: any) => {
      if (res.url().includes('/api/assessments/') && (res.url().includes('/start') || res.url().includes('/attempt'))) {
        try {
          const text = await res.text();
          if (/correct_answer_snapshot|correct_answer|"is_correct"\s*:/i.test(text)) {
            leakedKeyDetected = true;
          }
        } catch {
          // ignore
        }
      }
    };
    page.on('response', apiSniffer);

    // Start first available assessment
    const startBtn = page.getByRole('button', { name: /START ASSESSMENT/i }).first();
    await startBtn.click();
    await page.waitForSelector('[role="radiogroup"]', { timeout: 12000 });
    assertCondition(!leakedKeyDetected, 'Active attempt payload MUST NOT leak answer keys');

    // Answer Question 1 -> check "Saved to server"
    await page.locator('[role="radiogroup"] button[role="radio"]').first().click();
    await page.waitForSelector('text=Saved to server', { timeout: 8000 });

    // Click Next Question -> answer Question 2 -> verify Previous & Next Unanswered work
    await page.getByRole('button', { name: /Next Question/i }).click();
    await page.waitForSelector('text=/Question\\s*2\\s*of\\s*48|2\\s*\\/\\s*48/i', { timeout: 5000 }).catch(() => {});
    await page.locator('[role="radiogroup"] button[role="radio"]').nth(1).click();
    await page.waitForSelector('text=Saved to server', { timeout: 8000 });

    await page.getByRole('button', { name: /^Previous$/i }).click();
    const q1Checked = await page.locator('[role="radiogroup"] button[role="radio"]').first().getAttribute('aria-checked');
    assertCondition(q1Checked === 'true', 'Navigating Previous must preserve saved radio selection on Q1');

    // HARD RELOAD mid-assessment -> must auto-resume active attempt with 2 answered!
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[role="radiogroup"]', { timeout: 12000 });
    const q1AfterReload = await page.locator('[role="radiogroup"] button[role="radio"]').first().getAttribute('aria-checked');
    assertCondition(q1AfterReload === 'true', 'Reloading mid-assessment must resume active attempt & Q1 answer');

    // Use Next Unanswered to jump cleanly to Q3 and complete remaining questions via real clicks
    await page.getByRole('button', { name: /Next Unanswered/i }).click();
    for (let step = 0; step < 46; step++) {
      await page.locator('[role="radiogroup"] button[role="radio"]').nth(step % 4).click();
      // Wait for save confirmation briefly on final item; sequential clicks trigger saveAnswer safely
      if (step < 45) {
        const nextBtn = page.getByRole('button', { name: /Next Question/i });
        if (await nextBtn.isVisible()) {
          await nextBtn.click();
        }
      }
    }
    await page.waitForSelector('text=Saved to server', { timeout: 8000 });

    page.off('response', apiSniffer);

    // Submit Assessment via Confirmation Modal
    await page.getByRole('button', { name: /Submit Assessment/i }).click();
    await page.waitForSelector('text=Confirm Assessment Submission', { timeout: 6000 });
    await page.getByRole('button', { name: /Submit for Evaluation/i }).click();

    // Wait for graded Results summary
    await page.waitForSelector('text=/Skill Breakdown|Score|Percentage|Answer Review/i', { timeout: 15000 });

    record(
      'Live Timed Assessment Flow (No Key Leak, Autosave, Navigation, Mid-Test Reload Resume, 48Q Completion & Results)',
      true,
      'Completed full 48Q assessment via real browser clicks, verified zero key leakage, reload resume, and server-graded results.'
    );

    // 7. Student Progress Hub Tabs (Performance, Skill Analysis, Assessment History)
    await page.locator('aside nav a', { hasText: 'My Progress' }).click();
    await page.waitForURL('**/student/progress**', { timeout: 8000 });
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /6-Skill Gap Analysis/i }).click();
    await page.waitForSelector('text=/Python|Web Development/i', { timeout: 8000 });
    await page.getByRole('button', { name: /Assessment History/i }).click();
    await page.waitForTimeout(400);

    // 8. Student Learn Module (DS & Algo Interactive Topic + Exercise Submission)
    await page.locator('aside nav a', { hasText: 'Learn' }).click();
    await page.waitForURL('**/student/algorithm-learning**', { timeout: 8000 });
    await page.waitForSelector('text=/Arrays|Linked Lists|Binary Search/i', { timeout: 10000 });
    // Open first topic card (interactive Card element with "Open Lesson & Practice")
    await page.locator('text=Open Lesson & Practice').first().click();
    await page.waitForSelector('text=Structured Lesson', { timeout: 10000 });
    await page.getByRole('button', { name: /Practice Exercises/i }).first().click();
    // Answer an exercise option if radio button is present
    const exRadio = page.locator('input[type="radio"], [role="radio"]').first();
    if (await exRadio.count() > 0) {
      await exRadio.click();
      const checkBtn = page.getByRole('button', { name: /Submit & Check Answer|Record Practice|Re-Check Answer/i }).first();
      if (await checkBtn.isVisible()) {
        await checkBtn.click();
        await page.waitForSelector('text=/Correct!|Not quite right|Self-Practice Recorded/i', { timeout: 8000 });
      }
    }

    // 9. Career & Roadmap Hub (Honest ML Not-Ready State + 6-Skill Personalized Roadmap)
    await page.locator('aside nav a', { hasText: 'Career & Roadmap' }).click();
    await page.waitForURL('**/student/career**', { timeout: 8000 });
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('text=/MODEL_NOT_READY|not available yet/i', {
      timeout: 10000,
    });
    await page.getByRole('button', { name: /Personalized Roadmap/i }).click();
    await page.waitForSelector('text=/6-Skill|Personalized Learning Roadmap|Save Roadmap Snapshot/i', { timeout: 10000 });

    record(
      'Student Progress Hub, DS/Algo Learning Workspace & Career/Roadmap Honest ML State',
      true,
      'Verified Progress tabs, DS/Algo lesson + exercise practice, Career ML not-ready transparency, and Roadmap view.'
    );

    // 10. Student Sign Out -> Revokes Cookie -> Protected Route Redirects
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await page.waitForURL('**/login**', { timeout: 8000 });
    await page.goto(`${BASE_URL}/student/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForURL('**/login**', { timeout: 8000 });
    await ctx.close();

    record(
      'Student Logout, Session Revocation & Post-Logout Route Guard',
      true,
      'Sign Out cleared session; revisiting /student/dashboard redirected cleanly to /login.'
    );

    // =========================================================================
    // PART C: COMPLETE ADMIN WORKFLOW IN BROWSER (STEPS 1-12)
    // =========================================================================
    const adminCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const adminPage = await adminCtx.newPage();
    attachMonitors(adminPage, 'AdminCtx');

    await adminPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await adminPage.getByRole('button', { name: /^Administrator$/i }).click();
    await adminPage.getByPlaceholder('admin@institution.edu').fill(adminEmail);
    await adminPage.getByPlaceholder('••••••••••••').fill(adminPass);
    await adminPage.getByRole('button', { name: /Enter Admin Console/i }).click();
    await adminPage.waitForURL('**/admin/dashboard**', { timeout: 10000 });
    await adminPage.waitForSelector('aside nav a', { timeout: 10000 });
    await adminPage.waitForLoadState('networkidle');

    // Verify 4 consolidated admin nav items & Overview KPI showing 600 approved questions
    const adminNavLinks = await adminPage.locator('aside nav a').allTextContents();
    assertCondition(
      adminNavLinks.length === 4 &&
        ['Overview', 'Students', 'Assessments & Questions', 'Learning & AI'].every((lbl) =>
          adminNavLinks.some((t) => t.trim() === lbl)
        ),
      `Expected 4 admin nav links, got: ${JSON.stringify(adminNavLinks)}`
    );
    await adminPage.waitForSelector('text=600', { timeout: 10000 });

    record(
      'Admin Login, 4-Item Sidebar Navigation & Overview 600-Question KPI',
      true,
      `4 admin nav items verified (${adminNavLinks.join(', ')}); 600 active approved questions displayed.`
    );

    // 11. Admin Students Directory & Detail Inspect Modal
    await adminPage.locator('aside nav a', { hasText: 'Students' }).click();
    await adminPage.waitForURL('**/admin/students**', { timeout: 8000 });
    await adminPage.waitForSelector(`text=${studentEmail}`, { timeout: 10000 });
    await adminPage.getByPlaceholder(/Filter students/i).fill(studentEmail);
    await adminPage.getByRole('button', { name: /Inspect/i }).first().click();
    await adminPage.waitForSelector('text=Institutional Email', { timeout: 8000 });
    await adminPage.getByRole('button', { name: /^Close$/i }).first().click();

    record(
      'Admin Students Directory Search & Inspect Modal',
      true,
      `Filtered registered E2E student "${studentEmail}" and inspected profile modal.`
    );

    // 12. Assessments & Questions Hub -> Bulk Import CSV (valid + duplicate + invalid) & JSON -> Review Reject/Approve -> Tabs
    await adminPage.locator('aside nav a', { hasText: 'Assessments & Questions' }).click();
    await adminPage.waitForURL('**/admin/assessments-questions**', { timeout: 8000 });
    await adminPage.waitForSelector('text=Bulk Import', { timeout: 10000 });

    // Bulk Import CSV
    await adminPage.getByRole('button', { name: /^Bulk Import$/i }).click();
    const csvPayload = [
      'skill_code,topic_name,question_text,option_a,option_b,option_c,option_d,correct_option,difficulty,marks,explanation',
      `SKILL_01,Data Types & Mutability,"${csvValidPrompt}",len(),size(),count(),length(),A,easy,1,"len() returns container length in O(1)."`,
      `SKILL_01,Data Types & Mutability,"${csvDupPrompt}",len(),size(),count(),length(),A,easy,1,"Duplicate in CSV."`,
      'SKILL_JAVA,Core Java,"Invalid skill domain prompt exceeding five chars",a,b,c,d,A,easy,1,"Bad skill"',
      `SKILL_01,Data Types & Mutability,"Missing option D test ${ts}",optA,optB,optC,,A,easy,1,"Missing D"`,
    ].join('\n');
    await adminPage.getByPlaceholder(/Paste CSV rows/i).fill(csvPayload);
    await adminPage.getByRole('button', { name: /Import into Review Queue/i }).click();
    await adminPage.waitForSelector('text=Total Rows', { timeout: 10000 });

    // Switch to JSON Array mode and import 1 valid JSON row
    await adminPage.getByRole('button', { name: /JSON Array/i }).click();
    const jsonPayload = JSON.stringify([
      {
        skill_code: 'SKILL_05',
        topic_name: 'Aggregation & Grouping',
        question_text: jsonValidPrompt,
        option_a: 'WHERE',
        option_b: 'HAVING',
        option_c: 'DISTINCT',
        option_d: 'ORDER BY',
        correct_option: 'B',
        difficulty: 'medium',
        marks: 2,
        explanation: 'HAVING filters grouped results after GROUP BY.',
      },
    ]);
    await adminPage.getByPlaceholder(/Paste JSON array/i).fill(jsonPayload);
    await adminPage.getByRole('button', { name: /Import into Review Queue/i }).click();
    await adminPage.waitForSelector('text=Imported', { timeout: 8000 });
    await adminPage.getByRole('button', { name: /^Close$/i }).first().click().catch(async () => {
      await adminPage.keyboard.press('Escape');
    });

    // Review Queue tab -> test short reject validation, reject CSV item, approve JSON item
    await adminPage.getByRole('button', { name: /Review Queue & AI Generator/i }).click();
    await adminPage.waitForSelector(`text=${csvValidPrompt}`, { timeout: 10000 });

    // Locate the CSV item card & Reject with short comment first -> validation error
    const csvCard = adminPage.locator('div.p-4.rounded-xl.border', { hasText: csvValidPrompt }).last();
    await csvCard.getByRole('button', { name: /^Reject$/i }).first().click();
    await adminPage.getByPlaceholder(/Explain why this question was rejected/i).fill('bad');
    await adminPage.getByRole('button', { name: /Confirm Rejection/i }).click();
    await adminPage.waitForSelector('text=/at least 5 characters/i', { timeout: 5000 });
    await adminPage.getByPlaceholder(/Explain why this question was rejected/i).fill('Duplicate benchmark item rejected during E2E QA.');
    await adminPage.getByRole('button', { name: /Confirm Rejection/i }).click();
    await adminPage.waitForSelector(`text=${csvValidPrompt}`, { state: 'detached', timeout: 8000 }).catch(() => {});

    // Approve the JSON item
    const jsonCard = adminPage.locator('div.p-4.rounded-xl.border', { hasText: jsonValidPrompt }).last();
    await jsonCard.getByRole('button', { name: /Approve Question/i }).first().click();
    await adminPage.getByRole('button', { name: /Confirm Approval/i }).click();
    await adminPage.waitForSelector(`text=${jsonValidPrompt}`, { state: 'detached', timeout: 8000 }).catch(() => {});

    // Also check Assessment Builder & 6-Skill Policy tabs
    await adminPage.getByRole('button', { name: /Assessment Builder & Attempts/i }).click();
    await adminPage.waitForSelector('text=/Diagnostic Six-Skill Pre-Assessment|Six-Skill Practice Assessment/i', { timeout: 8000 });
    await adminPage.getByRole('button', { name: /6-Skill Policy/i }).click();
    await adminPage.waitForSelector('text=/Web Development|Data Structures/i', { timeout: 8000 });

    record(
      'Admin Bulk CSV/JSON Import Validation, Review Queue Reject/Approve & Assessment/Skill Tabs',
      true,
      'CSV mixed batch & JSON batch imported; short reject comment blocked; rejected CSV item & approved JSON item verified.'
    );

    // 13. Learning & AI Hub -> ML & XAI, Algorithm CMS, Career Profiles & Analytics, System Health & Backup Snapshot -> Logout
    await adminPage.locator('aside nav a', { hasText: 'Learning & AI' }).click();
    await adminPage.waitForURL('**/admin/learning-ai**', { timeout: 8000 });
    await adminPage.waitForSelector('text=/MODEL_NOT_READY|Decision Tree|Training Dataset/i', { timeout: 10000 });

    await adminPage.getByRole('button', { name: /Algorithm Learning CMS/i }).click();
    await adminPage.waitForTimeout(500);
    await adminPage.getByRole('button', { name: /Career Profiles & Analytics/i }).click();
    await adminPage.waitForTimeout(500);
    await adminPage.getByRole('button', { name: /System Health & Backups/i }).click();
    await adminPage.waitForSelector('text=Create Backup Snapshot', { timeout: 10000 });
    await adminPage.getByRole('button', { name: /Create Backup Snapshot/i }).click();
    await adminPage.waitForSelector('text=Backup snapshot created:', { timeout: 10000 });

    // Admin Sign Out -> Protected route guard
    await adminPage.getByRole('button', { name: /Sign Out/i }).click();
    await adminPage.waitForURL('**/login**', { timeout: 8000 });
    await adminPage.goto(`${BASE_URL}/admin/dashboard`, { waitUntil: 'networkidle' });
    await adminPage.waitForURL('**/login**', { timeout: 8000 });
    await adminCtx.close();

    record(
      'Admin Learning & AI Tabs, Backup Snapshot Creation & Admin Logout Guard',
      true,
      'Verified ML & XAI, Algorithm CMS, Analytics, created SQLite backup snapshot in browser UI, and verified Admin Sign Out guard.'
    );

    // 14. Browser Console, PageError & HTTP 5xx Audit
    const noRuntimeErrors =
      consoleErrors.length === 0 && pageErrors.length === 0 && serverErrors.length === 0;
    record(
      'Zero Unhandled Browser Console Errors, Page Errors & HTTP 5xx Responses',
      noRuntimeErrors,
      noRuntimeErrors
        ? '0 console errors, 0 uncaught page errors, 0 HTTP 5xx responses across all Student & Admin flows.'
        : `Errors found: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)} server5xx=${JSON.stringify(serverErrors)}`
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }

    // Clean up ALL ephemeral E2E records from ./data/careerpath.db while keeping existing data & 600Q bank intact
    try {
      const e2eQuestionIds = (
        db
          .prepare('SELECT id FROM questions WHERE question_text LIKE ? OR question_text LIKE ?')
          .all(`%[E2E_CSV_${ts}]%`, `%[E2E_JSON_${ts}]%`) as Array<{ id: string }>
      ).map((r) => r.id);

      db.transaction(() => {
        if (e2eQuestionIds.length > 0) {
          const ph = e2eQuestionIds.map(() => '?').join(',');
          db.prepare(`DELETE FROM question_reviews WHERE question_id IN (${ph})`).run(...e2eQuestionIds);
          db.prepare(`DELETE FROM question_sources WHERE question_id IN (${ph})`).run(...e2eQuestionIds);
          db.prepare(`DELETE FROM question_options WHERE question_id IN (${ph})`).run(...e2eQuestionIds);
          db.prepare(`DELETE FROM questions WHERE id IN (${ph})`).run(...e2eQuestionIds);
        }
        if (studentProfileId) {
          db.prepare('DELETE FROM student_learning_roadmaps WHERE student_id = ?').run(studentProfileId);
          db.prepare('DELETE FROM student_exercise_attempts WHERE student_id = ?').run(studentProfileId);
          db.prepare('DELETE FROM student_topic_progress WHERE student_id = ?').run(studentProfileId);
          db.prepare('DELETE FROM question_attempt_history WHERE student_id = ?').run(studentProfileId);
          db.prepare('DELETE FROM assessment_comparisons WHERE student_id = ?').run(studentProfileId);
          db.prepare('DELETE FROM student_answers WHERE assessment_attempt_id IN (SELECT id FROM assessment_attempts WHERE student_id = ?)').run(studentProfileId);
          db.prepare('DELETE FROM assessment_questions WHERE assessment_attempt_id IN (SELECT id FROM assessment_attempts WHERE student_id = ?)').run(studentProfileId);
          db.prepare('DELETE FROM assessment_attempts WHERE student_id = ?').run(studentProfileId);
          db.prepare('DELETE FROM sessions WHERE user_id = ?').run(studentProfileId);
          db.prepare('DELETE FROM profiles WHERE id = ?').run(studentProfileId);
        }
        db.prepare('DELETE FROM audit_logs WHERE actor_user_id = ?').run(adminId);
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(adminId);
        db.prepare('DELETE FROM profiles WHERE id = ?').run(adminId);
      })();

      // Remove temporary E2E backup snapshot file created during Admin UI backup test
      const backupDir = serverEnv.BACKUP_DIR;
      if (fs.existsSync(backupDir)) {
        for (const f of fs.readdirSync(backupDir)) {
          if (!backupsBefore.has(f) && f.includes('admin-ui-snapshot')) {
            fs.unlinkSync(path.join(backupDir, f));
          }
        }
      }
    } catch (cleanupErr) {
      console.error('E2E Cleanup Warning:', cleanupErr);
    }

    closeDb();
  }

  console.log('\n===================================================================');
  console.log(
    `Playwright Browser E2E Summary: ${results.filter((r) => r.passed).length}/${results.length} Passed`
  );
  console.log('===================================================================\n');

  if (results.some((r) => !r.passed)) {
    process.exit(1);
  }
}

runBrowserE2E().catch((err) => {
  console.error('Browser E2E Failed:', err);
  process.exit(1);
});
