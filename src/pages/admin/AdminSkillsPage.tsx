import React, { useState, useEffect } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { APPROVED_SKILLS } from '../../constants/skills';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Lock, ShieldCheck } from 'lucide-react';

export const AdminSkillsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  const [stats, setStats] = useState<any | null>(null);

  useEffect(() => {
    async function loadStats() {
      if (!isAuthenticated) return;
      try {
        const res = await api.getQuestionStats();
        if (res.success && res.data) {
          setStats(res.data);
        }
      } catch (err) {
        console.error('Failed to load stats:', err);
      }
    }
    loadStats();
  }, [isAuthenticated]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Six-Skill Architecture Configuration"
        description="Mandatory system policy: CareerPath AI enforces an immutable scope of exactly six core technical skills. Adding unapproved subjects is programmatically restricted."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: '6-Skill Configuration' },
        ]}
      />

      {/* Mandatory Policy Card */}
      <div className="p-5 rounded-xl bg-slate-900 text-white border border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Strict Domain Scope Policy & Invariants</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
          The assessment engine enforces <strong>strictly and exclusively</strong> the six skills cataloged below. Languages like C, C++, Java, or secondary subjects like general aptitude, communication, operating systems, and computer networks are strictly prohibited by system specification.
        </p>
        <div className="pt-2 flex flex-wrap gap-4 text-xs font-mono text-slate-300">
          <span className="bg-slate-800 px-2.5 py-1 rounded border border-slate-700">
            Enforced Domains: 6 (Fixed)
          </span>
          <span className="bg-slate-800 px-2.5 py-1 rounded border border-slate-700">
            Per-Skill Target: 8 to 10 Questions
          </span>
          <span className="bg-slate-800 px-2.5 py-1 rounded border border-slate-700">
            Complete Test Boundary: 48 to 60 Questions
          </span>
        </div>
      </div>

      {/* Six Approved Skills Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {APPROVED_SKILLS.map((skill) => {
          const skillStat = stats?.skillReadiness?.find(
            (s: any) => s.skillCode === skill.code || s.skillName === skill.name
          );
          const approvedCount = skillStat?.approvedQuestions || 0;
          const totalCount = skillStat?.totalQuestions || 0;

          return (
            <Card key={skill.id} padding="md" className="flex flex-col justify-between">
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                      {skill.code}
                    </span>
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <Lock className="w-3 h-3 text-emerald-600" />
                      <span>Locked</span>
                    </div>
                  </div>
                  <CardTitle className="text-base mt-2">{skill.name}</CardTitle>
                  <CardDescription className="text-xs font-medium text-slate-600">
                    {skill.domain}
                  </CardDescription>
                </CardHeader>

                <p className="text-xs text-slate-500 leading-relaxed mb-4">
                  {skill.description}
                </p>

                <div className="space-y-1.5 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Min Required Quota:</span>
                    <span className="font-mono font-bold text-slate-900">{skill.minQuestions} Qs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Current Approved Pool:</span>
                    <span
                      className={`font-mono font-bold ${
                        approvedCount >= skill.minQuestions ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {approvedCount} Approved ({totalCount} Total)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Assessment Weight:</span>
                    <span className="font-mono font-bold text-indigo-600">16.67% (Balanced)</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-[11px] font-semibold text-slate-700 block mb-1 uppercase tracking-wider">
                  Approved Curriculum Topics:
                </span>
                <div className="flex flex-wrap gap-1">
                  {skill.coreTopics.map((topic) => (
                    <span
                      key={topic}
                      className="text-[10px] text-slate-600 bg-white border border-slate-200 px-1.5 py-0.5 rounded"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
