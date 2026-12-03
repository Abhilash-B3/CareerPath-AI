import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  UserProfile,
  StudentRegistrationData,
  AuthContextType,
  LocalUser,
} from '../types/auth';
import { apiRequest, ensureCsrfToken, setCachedCsrfToken } from '../services/api';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<LocalUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const restoreSession = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
      });

      if (res.ok) {
        const result = await res.json();
        if (result.csrfToken) {
          setCachedCsrfToken(result.csrfToken);
        }
        if (result.success && result.profile) {
          setUser(
            result.user || {
              id: result.profile.id,
              email: result.profile.email,
              created_at: result.profile.created_at,
            }
          );
          setProfile(result.profile);
          return result.profile;
        }
      }

      setUser(null);
      setProfile(null);
      return null;
    } catch (err) {
      console.error('[CareerPath AI] Session check error:', err);
      setUser(null);
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        setIsLoading(true);
        await ensureCsrfToken().catch(() => '');
        if (!mounted) return;
        await restoreSession();
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    init();

    const handleAuthInvalid = () => {
      void restoreSession();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('careerpath:auth-invalid', handleAuthInvalid);
    }

    return () => {
      mounted = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('careerpath:auth-invalid', handleAuthInvalid);
      }
    };
  }, [restoreSession]);

  const refreshProfile = useCallback(async () => {
    await restoreSession();
  }, [restoreSession]);

  const signUp = useCallback(
    async (data: StudentRegistrationData) => {
      try {
        const gradYear =
          typeof data.graduationYear === 'string'
            ? parseInt(data.graduationYear, 10)
            : data.graduationYear;

        const result = await apiRequest<{
          success: boolean;
          user: LocalUser;
          profile: UserProfile;
          csrfToken?: string;
        }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName: data.fullName.trim(),
            email: data.email.trim().toLowerCase(),
            password: data.password,
            studentId: data.studentId.trim(),
            degree: data.degree,
            branch: data.branch,
            institution: data.institution?.trim() || 'Engineering Institute',
            graduationYear: Number.isNaN(gradYear) ? undefined : gradYear,
          }),
          fallbackError: 'Registration failed',
        });

        const verifiedProfile = await restoreSession();
        if (!verifiedProfile) {
          throw new Error(
            'Account was created, but browser session cookies were not retained. Please enable cookies for this site and sign in.'
          );
        }

        return {
          error: null,
          user: result.user,
          needsEmailConfirmation: false,
        };
      } catch (err: any) {
        return {
          error: new Error(err?.message || 'Registration failed.'),
          user: null,
          needsEmailConfirmation: false,
        };
      }
    },
    [restoreSession]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const result = await apiRequest<{
          success: boolean;
          user: LocalUser;
          profile: UserProfile;
          csrfToken?: string;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password,
          }),
          fallbackError: 'Authentication failed',
        });

        const verifiedProfile = await restoreSession();
        if (!verifiedProfile) {
          throw new Error(
            'Credentials were accepted, but your browser blocked or dropped the session cookie. Please allow cookies for this origin and retry.'
          );
        }

        return { error: null, profile: verifiedProfile || result.profile };
      } catch (err: any) {
        return { error: new Error(err?.message || 'Invalid email or password.'), profile: undefined };
      }
    },
    [restoreSession]
  );

  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({}),
        fallbackError: 'Logout failed',
      }).catch(() => undefined);
    } finally {
      setCachedCsrfToken('');
      setUser(null);
      setProfile(null);
      setIsLoading(false);
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
        fallbackError: 'Failed to submit password recovery request',
      });
      return { error: null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to submit password recovery request.') };
    }
  }, []);

  const resetPasswordWithToken = useCallback(async (token: string, newPassword: string) => {
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: token.trim(), newPassword }),
        fallbackError: 'Failed to reset password',
      });
      return { error: null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to reset password.') };
    }
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
        fallbackError: 'Failed to update password',
      });
      return { error: null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to update password.') };
    }
  }, []);

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    try {
      const result = await apiRequest<{ success: boolean; profile: UserProfile }>(
        '/api/auth/profile',
        {
          method: 'PATCH',
          body: JSON.stringify(updates),
          fallbackError: 'Failed to update profile',
        }
      );
      setProfile(result.profile);
      return { error: null, profile: result.profile };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to update profile.') };
    }
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      profile,
      role: profile?.role || null,
      isLoading,
      isAuthenticated: Boolean(user && profile),
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      resetPasswordWithToken,
      changePassword,
      updateProfile,
      refreshProfile,
    }),
    [
      user,
      profile,
      isLoading,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      resetPasswordWithToken,
      changePassword,
      updateProfile,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
};
