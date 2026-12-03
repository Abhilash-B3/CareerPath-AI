/**
 * Backend Authentication & Authorization Types
 * CareerPath AI — Local SQLite Authentication Architecture
 */

import { Request } from 'express';

export type UserRole = 'student' | 'admin';

export interface SafeUser {
  id: string;
  email: string;
  created_at: string;
}

export interface SafeUserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  last_login_at?: string | null;
  student_number: string | null;
  degree: string | null;
  branch: string | null;
  institution: string | null;
  graduation_year: number | null;
  bio?: string | null;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  student_number?: string | null;
  degree?: string | null;
  branch?: string | null;
  institution?: string | null;
  graduation_year?: number | null;
  bio?: string | null;
}

export interface RegisterStudentPayload {
  fullName: string;
  email: string;
  password: string;
  studentId?: string;
  degree?: string;
  branch?: string;
  institution?: string;
  graduationYear?: number | string;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
  profile?: SafeUserProfile;
  sessionId?: string;
  csrfToken?: string;
  authSource?: 'cookie' | 'bearer';
  token?: string;
}
