import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { GraduationCap, Mail, ArrowLeft, CheckCircle2, Lock, AlertCircle, KeyRound } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const location = useLocation();
  const { requestPasswordReset, resetPasswordWithToken } = useAuth();

  const [mode, setMode] = useState<'request' | 'complete'>(
    location.search.includes('token=') || location.search.includes('recovery=true')
      ? 'complete'
      : 'request'
  );
  const [email, setEmail] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please provide a valid institutional email address.');
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await requestPasswordReset(cleanEmail);
      if (resetError) {
        setError(resetError.message || 'Failed to log password recovery request.');
        return;
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!recoveryToken.trim()) {
      setError('Please enter the one-time recovery token issued by your administrator.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Your new password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please verify both entries.');
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await resetPasswordWithToken(recoveryToken.trim(), newPassword);
      if (updateError) {
        setError(updateError.message || 'Failed to reset password.');
        return;
      }
      setResetSuccess(true);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4 sm:px-6">
      <Card padding="lg" className="shadow-sm">
        <div className="flex justify-center mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-xs">
            <GraduationCap className="w-6 h-6" />
          </div>
        </div>

        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            {mode === 'complete' ? 'Reset Account Password' : 'Local Password Recovery'}
          </CardTitle>
          <CardDescription>
            {mode === 'complete'
              ? 'Enter the one-time recovery token issued by your administrator along with your new password.'
              : 'Request an audited local password recovery or apply an administrator-issued recovery token.'}
          </CardDescription>
        </CardHeader>

        {!resetSuccess && (
          <div className="p-1 bg-slate-100 rounded-lg flex items-center mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('request');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all ${
                mode === 'request'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1. Request Recovery
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('complete');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all ${
                mode === 'complete'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2. Apply Recovery Token
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {resetSuccess ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">Password Updated Successfully</h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Your new local password is active and prior sessions have been revoked.
            </p>
            <div className="pt-3">
              <Link to={ROUTES.LOGIN}>
                <Button variant="primary" size="md">
                  Sign In with New Password
                </Button>
              </Link>
            </div>
          </div>
        ) : mode === 'complete' ? (
          <form onSubmit={handleSetNewPassword} className="space-y-4">
            <Input
              label="Administrator Recovery Token"
              type="text"
              required
              placeholder="Paste one-time recovery token"
              value={recoveryToken}
              onChange={(e) => setRecoveryToken(e.target.value)}
              leftIcon={<KeyRound className="w-4 h-4" />}
              helperText="Issued from Admin -> Student Directory (valid for 30 minutes)."
            />

            <Input
              label="New Account Password"
              type="password"
              required
              placeholder="Minimum 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              helperText="Choose a strong password with at least 8 characters."
            />

            <Input
              label="Confirm New Password"
              type="password"
              required
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
            />

            <Button type="submit" variant="primary" size="md" className="w-full" isLoading={loading}>
              Reset Password Locally
            </Button>

            <div className="pt-2 text-center">
              <Link
                to={ROUTES.LOGIN}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </form>
        ) : submitted ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">Recovery Request Recorded</h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              If an active local account matches <strong>{email}</strong>, the request has been recorded. Ask your administrator to issue a one-time recovery token, then switch to the <strong>Apply Recovery Token</strong> tab.
            </p>
            <div className="pt-3 flex items-center justify-center gap-2">
              <Button variant="primary" size="sm" onClick={() => setMode('complete')}>
                Enter Recovery Token
              </Button>
              <Link to={ROUTES.LOGIN}>
                <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                  Return to Sign In
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <Input
              label="Institutional Email"
              type="email"
              required
              placeholder="student@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" />}
              helperText="Logs an offline recovery request for administrator verification."
            />

            <Button type="submit" variant="primary" size="md" className="w-full" isLoading={loading}>
              Log Recovery Request
            </Button>

            <div className="pt-4 text-center">
              <Link
                to={ROUTES.LOGIN}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
};
