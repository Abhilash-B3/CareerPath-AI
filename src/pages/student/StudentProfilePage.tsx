import React, { useState, useEffect } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { User, CheckCircle2, Save, GraduationCap, AlertCircle, Shield, KeyRound } from 'lucide-react';

export const StudentProfilePage: React.FC = () => {
  const { profile, updateProfile, refreshProfile, changePassword } = useAuth();

  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    studentId: '',
    institution: '',
    degree: 'B.Tech',
    branch: 'Computer Science and Engineering',
    graduationYear: '2027',
    bio: '',
  });

  // Sync state when profile loads
  useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.full_name || '',
        email: profile.email || '',
        studentId: profile.student_number || '',
        institution: profile.institution || '',
        degree: profile.degree || 'B.Tech',
        branch: profile.branch || 'Computer Science and Engineering',
        graduationYear: profile.graduation_year ? String(profile.graduation_year) : '2027',
        bio: profile.bio || '',
      });
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (!formData.fullName || formData.fullName.trim().length < 2) {
      setError('Full legal name must contain at least 2 characters.');
      return;
    }

    setLoading(true);

    try {
      const gradYear = parseInt(formData.graduationYear, 10);
      const { error: updateError } = await updateProfile({
        full_name: formData.fullName.trim(),
        student_number: formData.studentId.trim(),
        degree: formData.degree,
        branch: formData.branch,
        institution: formData.institution.trim() || undefined,
        graduation_year: isNaN(gradYear) ? undefined : gradYear,
        bio: formData.bio.trim() || undefined,
      });

      if (updateError) {
        setError(updateError.message || 'Failed to update academic profile credentials.');
        return;
      }

      setSaved(true);
      await refreshProfile();
      setTimeout(() => setSaved(false), 4000);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred while saving profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSaved(false);

    if (!currentPassword) {
      setPwError('Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwLoading(true);
    try {
      const { error: chErr } = await changePassword(currentPassword, newPassword);
      if (chErr) {
        setPwError(chErr.message || 'Failed to update password.');
        return;
      }
      setPwSaved(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setTimeout(() => setPwSaved(false), 5000);
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Student Profile & Academic Credentials"
        description="Maintain your institutional affiliation, department branch, and graduation timeline for standardized assessment reporting."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Profile' },
        ]}
      />

      {saved && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Profile credentials successfully updated and persisted in local SQLite storage.</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card padding="lg">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
                <User className="w-4 h-4" />
                <span>Personal & Contact Information</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                <Shield className="w-3 h-3" />
                Role: {profile?.role ? profile.role.toUpperCase() : 'STUDENT'}
              </span>
            </div>
            <CardTitle className="text-base mt-1">Student Identity</CardTitle>
            <CardDescription>Primary identification details</CardDescription>
          </CardHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Legal Name"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
            <Input
              label="Institutional Email"
              type="email"
              value={formData.email}
              disabled
              helperText="Unique local login identifier. Contact administrator for account email assistance."
            />
            <Input
              label="Student Registration / Roll No."
              value={formData.studentId}
              onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
              required
            />
            <Input
              label="University / Institution Name"
              value={formData.institution}
              onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
              placeholder="e.g. National Institute of Technology"
            />
          </div>
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              <GraduationCap className="w-4 h-4" />
              <span>Academic Department & Degree</span>
            </div>
            <CardTitle className="text-base mt-1">Degree Affiliation</CardTitle>
            <CardDescription>Degree curriculum and cohort timeline</CardDescription>
          </CardHeader>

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
              label="Department / Branch"
              value={formData.branch}
              onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
              options={[
                { value: 'Computer Science and Engineering', label: 'Computer Science and Engineering' },
                { value: 'Information Technology', label: 'Information Technology' },
                { value: 'Electronics and Communication', label: 'Electronics and Communication' },
                { value: 'Artificial Intelligence & Data Science', label: 'AI & Data Science' },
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

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Academic Background & Career Interests
            </label>
            <textarea
              rows={3}
              value={formData.bio}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              placeholder="Undergraduate engineering student focusing on distributed systems, Python algorithms, and web application architecture."
              className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            />
          </div>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={loading}
            leftIcon={<Save className="w-4 h-4" />}
          >
            Save Profile Credentials
          </Button>
        </div>
      </form>

      {/* Local Account Security / Change Password Card */}
      <form onSubmit={handleChangePassword} className="space-y-4">
        <Card padding="lg">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              <KeyRound className="w-4 h-4" />
              <span>Account Security</span>
            </div>
            <CardTitle className="text-base mt-1">Change Account Password</CardTitle>
            <CardDescription>
              Update your local password using salted scrypt hashing. Updating your password revokes other active sessions.
            </CardDescription>
          </CardHeader>

          {pwSaved && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Password updated successfully.</span>
            </div>
          )}

          {pwError && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{pwError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
            />
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Re-enter new password"
            />
          </div>

          <div className="flex justify-end mt-4">
            <Button type="submit" variant="outline" size="sm" isLoading={pwLoading} leftIcon={<KeyRound className="w-3.5 h-3.5" />}>
              Update Password
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
};
