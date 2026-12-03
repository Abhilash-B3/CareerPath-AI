import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { GraduationCap, Shield, Mail, Lock, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();

  const [role, setRole] = useState<'student' | 'admin'>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Read state messages passed from redirects or password reset
  const redirectNotice = (location.state as any)?.message;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Please provide both institutional email and account password.');
      return;
    }

    setLoading(true);

    try {
      const { error: signInError, profile } = await signIn(cleanEmail, password);

      if (signInError) {
        if (signInError.message.toLowerCase().includes('invalid')) {
          setError('Invalid credentials. Check your email and password or recover your password.');
        } else {
          setError(signInError.message || 'Authentication failed. Please verify your credentials.');
        }
        setLoading(false);
        return;
      }

      // Check destination path from navigation state
      const fromPath = (location.state as any)?.from?.pathname;

      const actualRole = profile?.role || 'student';

      if (actualRole === 'admin') {
        const target = fromPath && fromPath.startsWith('/admin') ? fromPath : ROUTES.ADMIN_DASHBOARD;
        navigate(target, { replace: true });
      } else {
        // Student user
        if (role === 'admin') {
          setNotice('Account verified as Student. Directing to Student Portal...');
        }
        const target = fromPath && !fromPath.startsWith('/admin') ? fromPath : ROUTES.STUDENT_DASHBOARD;
        navigate(target, { replace: true });
      }
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during authentication.');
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
          <CardTitle className="text-xl">Sign In to CareerPath AI</CardTitle>
          <CardDescription>
            Authenticate with your registered credentials to access your academic workspace.
          </CardDescription>
        </CardHeader>

        {/* Role Segmented Selector */}
        <div className="p-1 bg-slate-100 rounded-lg flex items-center mb-6">
          <button
            type="button"
            onClick={() => {
              setRole('student');
              setError(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-md transition-all ${
              role === 'student'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Student Portal</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('admin');
              setError(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-md transition-all ${
              role === 'admin'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Administrator</span>
          </button>
        </div>

        {redirectNotice && !error && (
          <div className="mb-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg flex items-start gap-2.5 text-xs text-indigo-800">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600" />
            <span>{redirectNotice}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={role === 'student' ? 'Student Email' : 'Administrator Email'}
            type="email"
            required
            placeholder={role === 'student' ? 'student@university.edu' : 'admin@institution.edu'}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail className="w-4 h-4" />}
          />

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Password
              </label>
              <Link
                to={ROUTES.FORGOT_PASSWORD}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              type="password"
              required
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            className="w-full mt-2"
            isLoading={loading}
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            {role === 'student' ? 'Enter Student Workspace' : 'Enter Admin Console'}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
          <span>Don&apos;t have a registered profile yet? </span>
          <Link to={ROUTES.REGISTER} className="text-indigo-600 font-semibold hover:underline">
            Register Student Account
          </Link>
        </div>
      </Card>
    </div>
  );
};
