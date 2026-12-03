import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { GraduationCap, ArrowRight, CheckCircle2, AlertCircle, Mail, Sparkles } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    studentId: '',
    institution: '',
    degree: 'B.Tech',
    branch: 'Computer Science and Engineering',
    graduationYear: '2027',
    password: '',
    agreeTerms: false,
  });

  const [submitted, setSubmitted] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.fullName || formData.fullName.trim().length < 2) {
      setError('Please provide your full legal name (minimum 2 characters).');
      return;
    }

    if (!formData.email || !formData.email.includes('@')) {
      setError('Please provide a valid institutional email address.');
      return;
    }

    if (!formData.studentId || formData.studentId.trim().length < 2) {
      setError('Please provide your university roll / student identification number.');
      return;
    }

    if (!formData.password || formData.password.length < 8) {
      setError('Account password must be at least 8 characters long.');
      return;
    }

    if (!formData.agreeTerms) {
      setError('You must agree to the academic assessment honor code to proceed.');
      return;
    }

    setLoading(true);

    try {
      const { error: signUpError, needsEmailConfirmation } = await signUp({
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password,
        studentId: formData.studentId,
        degree: formData.degree,
        branch: formData.branch,
        institution: formData.institution || 'Engineering Institute',
        graduationYear: formData.graduationYear,
        agreeTerms: formData.agreeTerms,
      });

      if (signUpError) {
        if (signUpError.message.includes('User already registered') || signUpError.message.includes('already exists')) {
          setError('An account with this email address already exists. Please sign in or use password recovery.');
        } else {
          setError(signUpError.message || 'Registration failed. Please check your details and try again.');
        }
        setLoading(false);
        return;
      }

      setNeedsConfirmation(needsEmailConfirmation);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during account creation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-12 px-4 sm:px-6">
      <Card padding="lg" className="shadow-sm">
        <div className="flex justify-center mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-xs">
            <GraduationCap className="w-6 h-6" />
          </div>
        </div>

        <CardHeader className="text-center">
          <CardTitle className="text-xl">Student Registration</CardTitle>
          <CardDescription>
            Register your engineering student profile to establish diagnostic baselines across the 6 core skills.
          </CardDescription>
        </CardHeader>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            {needsConfirmation ? (
              <>
                <h3 className="text-lg font-bold text-slate-900">
                  Verification Email Dispatched
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  We sent a confirmation link to <strong>{formData.email}</strong>. Please check your inbox and confirm your email to activate your account.
                </p>
                <div className="pt-2">
                  <Link to={ROUTES.LOGIN}>
                    <Button variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                      Proceed to Sign In
                    </Button>
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-lg font-bold text-slate-900">
                  Student Account Activated
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  Your student profile for <strong>{formData.fullName}</strong> ({formData.branch}) is established. You can now access your assessments and diagnostic workspace.
                </p>
                <div className="pt-2">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => navigate(ROUTES.STUDENT_DASHBOARD)}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Enter Student Workspace
                  </Button>
                </div>
              </>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Legal Name"
                required
                placeholder="e.g. Alex Morgan"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              />

              <Input
                label="University Roll / Student ID"
                required
                placeholder="e.g. 21IT045"
                value={formData.studentId}
                onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
              />
            </div>

            <Input
              label="Institutional Email"
              type="email"
              required
              placeholder="alex.m@engineering.edu"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />

            <Input
              label="College / University Name (Optional)"
              placeholder="e.g. National Institute of Technology"
              value={formData.institution}
              onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="Degree"
                value={formData.degree}
                onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                options={[
                  { value: 'B.Tech', label: 'B.Tech' },
                  { value: 'B.E.', label: 'B.E.' },
                  { value: 'M.Tech', label: 'M.Tech' },
                  { value: 'MCA', label: 'MCA' },
                ]}
              />

              <Select
                label="Branch"
                value={formData.branch}
                onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                options={[
                  { value: 'Computer Science and Engineering', label: 'CSE' },
                  { value: 'Information Technology', label: 'IT' },
                  { value: 'Electronics and Communication', label: 'ECE' },
                  { value: 'Artificial Intelligence & Data Science', label: 'AI & DS' },
                ]}
              />

              <Select
                label="Graduation Year"
                value={formData.graduationYear}
                onChange={(e) => setFormData({ ...formData, graduationYear: e.target.value })}
                options={[
                  { value: '2025', label: '2025' },
                  { value: '2026', label: '2026' },
                  { value: '2027', label: '2027' },
                  { value: '2028', label: '2028' },
                  { value: '2029', label: '2029' },
                  { value: '2030', label: '2030' },
                ]}
              />
            </div>

            <Input
              label="Account Password"
              type="password"
              required
              placeholder="Minimum 8 characters"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              helperText="Must be at least 8 characters long."
            />

            <div className="pt-2 flex items-start gap-2.5">
              <input
                id="terms"
                type="checkbox"
                checked={formData.agreeTerms}
                onChange={(e) => setFormData({ ...formData, agreeTerms: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <label htmlFor="terms" className="text-xs text-slate-600 leading-normal">
                I agree to the academic assessment honor code and understand all diagnostic evaluations are restricted strictly to the 6 core engineering domains.
              </label>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full mt-2"
              isLoading={loading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Complete Student Registration
            </Button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
          <span>Already registered? </span>
          <Link to={ROUTES.LOGIN} className="text-indigo-600 font-semibold hover:underline">
            Sign In to Portal
          </Link>
        </div>
      </Card>
    </div>
  );
};
