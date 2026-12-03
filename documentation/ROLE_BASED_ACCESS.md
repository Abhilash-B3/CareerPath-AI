# CareerPath AI — Role-Based Access Control (RBAC)
## Phase 3: Access Control Models and Security Guarantees

This document outlines the role-based access control architecture implemented in CareerPath AI.

---

### 1. The Two Permitted Roles

CareerPath AI strictly implements two roles:

1. **`student`**: An enrolled engineering student undertaking assessments, analyzing skill gaps, viewing personalized learning roadmaps, and managing their academic profile.
2. **`admin`**: A faculty member or institutional system administrator overseeing question curation, AI question generation verification, assessment schedules, student cohort directories, and system settings.

No additional roles (such as "teacher", "guest", or "evaluator") are introduced in order to maintain architectural discipline and align with the approved major project scope.

---

### 2. Role Assignment Principles

1. **Public Signup Exclusivity**:
   Every registration through `/register` (`POST /api/auth/register`) is assigned `role = 'student'`. The UI does not provide any option or radio button for selecting the `admin` role.
2. **Database & Service-Level Enforcement**:
   Even if an attacker invokes the API directly with `"role": "admin"`, both:
   - The backend `AuthService.registerStudent()` method discards foreign role claims and hardcodes `'student'` in the `INSERT INTO profiles` SQLite statement, and
   - The `profiles.role` column carries a SQLite `CHECK (role IN ('student', 'admin'))` constraint.
3. **Immutability of Role on Profile Updates**:
   When a student calls `PATCH /api/auth/profile` to update their full name or graduation year, the backend explicitly verifies that `"role"` is not in the request body (returning HTTP 403 `ROLE_MODIFICATION_FORBIDDEN` if present) and only updates whitelisted non-privileged columns.

---

### 3. Verification Enforcement Layers

```
Layer 1: Frontend Route Guards
├── ProtectedRoute: Checks if user is authenticated; redirects unauthenticated visitors to /login.
└── Role Guard: Checks if user's role is in allowedRoles; redirects students attempting /admin/* to /student/dashboard.

Layer 2: Backend HTTP Middleware & CSRF Guard
├── requireAuth: Validates HttpOnly cp_session cookie against hashed sessions in SQLite and enforces double-submit X-CSRF-Token on mutations (401/403 if missing/invalid).
└── requireAdmin: Verifies active SQLite profile role === 'admin' (403 if student).

Layer 3: Server-Only SQLite Persistence & Query Scoping
├── Profiles, sessions, and password_reset_tokens are accessed strictly by Express backend services (never directly from browsers).
├── SELECT/UPDATE queries scope student resources strictly to req.profile.id and never project password_hash or password_salt.
└── Pre-submission assessment answers & question keys are never returned in student payloads.
```

---

### 4. Direct URL Navigation Protection

If a student attempts to navigate directly to an administrative URL (e.g., `https://domain.com/admin/question-bank`):

1. The client-side `ProtectedRoute` identifies `role === 'student'` and redirects the browser to `/student/dashboard` with an `unauthorizedNotice` state flag.
2. The student dashboard displays a clear warning banner: *"Administrative Access Restricted: Your account is registered as a student. Administrative console routes require verified faculty credentials."*
3. Even if the client-side guard was bypassed via browser developer tools, any API request made by that student to `/api/admin/*` or `/api/auth/admin-check` returns HTTP 403 FORBIDDEN.
