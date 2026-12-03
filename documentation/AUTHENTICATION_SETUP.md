# CareerPath AI — Authentication & Environment Setup Guide

CareerPath AI authenticates users locally against `./data/careerpath.db` using `HttpOnly` session cookies and CSRF tokens—requiring no cloud authentication provider.

### 1. Configure `.env`

```bash
DATABASE_PATH="./data/careerpath.db"
BACKUP_DIR="./data/backups"
SESSION_SECRET="" # Optional 32+ char hex secret (auto-generated when empty)
SESSION_TTL_HOURS=168
PORT=3000
APP_URL="http://localhost:3000"
```

### 2. Initialize Schema & Bootstrap Administrator

```bash
npm run db:init
npm run admin:bootstrap -- --email faculty.lead@university.edu --name "Faculty Lead" --password "StrongPassword123!"
```

### 3. Password Recovery (100% Offline)

1. A student submits a recovery request on `/forgot-password` (`POST /api/auth/forgot-password`), logged in `audit_logs`.
2. An administrator opens `/admin/students`, clicks **Reset Token** next to the student, and shares the one-time 30-minute token securely out-of-band.
3. The student opens the **Enter Reset Token** tab on `/forgot-password` to set a new password (`POST /api/auth/reset-password`).
4. Signed-in users can also rotate their password anytime in **Student Profile** (`POST /api/auth/change-password`).
