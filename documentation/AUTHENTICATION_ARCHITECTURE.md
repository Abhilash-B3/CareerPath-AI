# CareerPath AI — Authentication Architecture
## Local Cookie & CSRF Session Security

### 1. Security Model

CareerPath AI uses server-authoritative local authentication backed by SQLite (`users`, `profiles`, `sessions`, `password_reset_tokens`, and `audit_logs`):

1. **Password Storage (`server/utils/cryptoAuth.ts`)**: Passwords are hashed using Node.js `crypto.scryptSync(password, salt, 64)` with per-user 16-byte random cryptographic salts and verified via constant-time `crypto.timingSafeEqual`. Password hashes and salts are never returned by API routes.
2. **Server-Side Sessions (`sessions`)**: Login and registration generate a 32-byte cryptographically random token stored as a SHA-256 hash in SQLite with expiration (`SESSION_TTL_HOURS`) and revocation (`revoked_at`).
3. **HttpOnly Session Cookie (`cp_session`)**: Sent via `HttpOnly; SameSite=Lax; Path=/` (plus `Secure` when served over HTTPS). JavaScript in the browser cannot read or forge session cookies.
4. **CSRF Double-Submit Protection**: All state-changing API mutations (`POST`, `PUT`, `PATCH`, `DELETE`) require the `X-CSRF-Token` header matching the `cp_csrf` cookie (fetched via `GET /api/auth/csrf` and bound to an HMAC signature with `SESSION_SECRET`).
5. **Mandatory Student Default**: `POST /api/auth/register` always creates accounts with `role = 'student'` and ignores any client-supplied role field. `PATCH /api/auth/profile` explicitly rejects role changes (`403 ROLE_ESCALATION_BLOCKED`).

---

### 2. Offline Password Recovery & Management

- **Authenticated Password Change**: `POST /api/auth/change-password` verifies the current password and updates the hash, invalidating other active sessions.
- **Admin-Assisted Offline Recovery**: Administrators issue a 30-minute single-use recovery token via `POST /api/admin/users/:id/reset-password-token` (or the **Student Roster** page). Users complete recovery offline on `/forgot-password` via `POST /api/auth/reset-password`.

---

### 3. Role Access Boundaries

| Role | Permitted Routes | Server Guard |
| :--- | :--- | :--- |
| **Public** | `/`, `/login`, `/register`, `/forgot-password` | Public `/api/health`, `/api/skills`, `/api/assessment-config`, `/api/auth/csrf` |
| **Student** | `/student/*` | `requireAuth` + `requireStudent` (ownership checks enforced on attempts, XAI, roadmaps) |
| **Administrator** | `/admin/*` | `requireAuth` + `requireAdmin` |
