# CareerPath AI — Administrator Provisioning Guide

### 1. Security Principle: Zero Hardcoded Credentials

CareerPath AI **contains zero hardcoded administrator accounts, preset passwords, or bypass logins**. Public self-registration (`/register`) exclusively provisions `student` accounts. Administrators must be provisioned out-of-band via the server CLI tool.

### 2. Provisioning via Local CLI (`npm run admin:bootstrap`)

**Option A — Create or promote directly via CLI flags**:
```bash
npm run admin:bootstrap -- --email faculty.lead@university.edu --name "Faculty Administrator" --password "ChooseAStrongPassword123!"
```

**Option B — Interactive terminal prompt**:
```bash
npm run admin:bootstrap -- --interactive
```

**Option C — Promote an already-registered student email**:
```bash
npm run admin:bootstrap -- --email existing.faculty@university.edu
```

### 3. Verify Administrator Access

Sign in via the **Administrator** tab on `/login`. You will be routed to `/admin/dashboard` with access to Student Directory, 6-Skill Configuration, Question Bank, AI Question Generation Review, Assessment Management, Algorithm Learning CMS, Cohort Analytics, ML Model Registry, and Local SQLite System Settings.
