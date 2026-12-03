export type UserRole = 'student' | 'admin';

export interface LocalUser {
  id: string;
  email: string;
  created_at: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active?: boolean;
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

export interface StudentRegistrationData {
  fullName: string;
  email: string;
  password: string;
  studentId: string;
  degree: string;
  branch: string;
  graduationYear: string | number;
  institution?: string;
  agreeTerms: boolean;
}

export interface AuthContextType {
  user: LocalUser | null;
  profile: UserProfile | null;
  role: UserRole | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null; profile?: UserProfile }>;
  signUp: (data: StudentRegistrationData) => Promise<{ error: Error | null; user: LocalUser | null; needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ error: Error | null }>;
  resetPasswordWithToken: (token: string, newPassword: string) => Promise<{ error: Error | null }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ error: Error | null }>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error: Error | null; profile?: UserProfile }>;
  refreshProfile: () => Promise<void>;
}
