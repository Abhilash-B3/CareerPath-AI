import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkillSelector } from '../../components/assessment/SkillSelector';
import { APPROVED_SKILLS } from '../../constants/skills';
import { ApprovedSkillId } from '../../types';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Target, Loader2, AlertCircle, Info, CheckCircle2, ArrowRight } from 'lucide-react';

const GAP_BADGE: Record<string, { label: string; style: string }> = {
  meets_or_exceeds: {
    label: 'Meets or Exceeds Target',
    style: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  small_gap: {
    label: 'Small Gap (<= 10)',
    style: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  moderate_gap: {
    label: 'Moderate Gap (10–25)',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  large_gap: {
    label: 'Large Gap (> 25)',
    style: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  insufficient_evidence: {
    label: 'Insufficient Evidence',
    style: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  missing_requirement: {
    label: 'Missing Target Config',
    style: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export const StudentSkillAnalysisPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [selectedSkill, setSelectedSkill] = useState<ApprovedSkillId | 'all'>('all');
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [careers, setCareers] = useState<any[]>([]);
  const [selectedCareerId, setSelectedCareerId] = useState<string>('');
  const [careerGap, setCareerGap] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSkillData = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const [skillRes, careerRes] = await Promise.all([
        api.getStudentSkillAnalysis(),
        api.getStudentCareerProfiles(),
      ]);
      if (skillRes.success) setAnalysis(skillRes.data);
      if (careerRes.success) {
        const list = careerRes.data || [];
        setCareers(list);
        if (list.length > 0) {
          setSelectedCareerId((prev) => (list.some((c: any) => c.id === prev) ? prev : list[0].id));
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load skill-gap analysis.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadSkillData();
  }, [loadSkillData]);

  useEffect(() => {
    if (!isAuthenticated || !selectedCareerId) return;
    api
      .getStudentCareerGap(selectedCareerId)
      .then((res) => {
        if (res.success) setCareerGap(res.data);
      })
      .catch(() => setCareerGap(null));
  }, [isAuthenticated, selectedCareerId]);

  const approvedMap = new Map(APPROVED_SKILLS.map((s) => [s.code, s]));

  const mergedSkills = (analysis?.skills || []).filter((s: any) => {
    if (selectedSkill === 'all') return true;
    const mapped = approvedMap.get(s.skill_code);
    return mapped?.id === selectedSkill;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Skill-Gap Analysis & Proficiency Evidence"
        description="Evaluates your current 0–100 proficiency across the 6 approved skills against configurable reference career targets."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Skill-Gap Analysis' },
        ]}
      />

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter & Reference Career Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SkillSelector
          selectedSkillId={selectedSkill}
          onSelectSkill={setSelectedSkill}
          allowAll={true}
        />

        {careers.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 shrink-0">Reference Career Target:</span>
            <select
              value={selectedCareerId}
              onChange={(e) => setSelectedCareerId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {careers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.career_title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <Card padding="lg">
          <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            <span>Computing 6-skill proficiency & evidence metrics...</span>
          </div>
        </Card>
      ) : (
        <>
          {/* Weighting Policy & Guidance Disclaimer */}
          {analysis && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Info className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  Evidence Policy ({analysis.completed_attempts_count} completed assessment
                  {analysis.completed_attempts_count === 1 ? '' : 's'})
                </span>
              </div>
              <p className="leading-relaxed">{analysis.weighting_policy.description}</p>
              <p className="text-[11px] text-slate-500 italic">{analysis.disclaimer}</p>
            </div>
          )}

          {/* Strengths & Areas for Improvement Summary */}
          {analysis && analysis.completed_attempts_count > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card padding="md">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 mb-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Observed Strengths (&gt;= 75%)</span>
                </div>
                {analysis.strengths.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.strengths.map((name: string) => (
                      <span
                        key={name}
                        className="text-xs font-medium px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No skill has reached &gt;= 75% weighted proficiency yet.
                  </p>
                )}
              </Card>

              <Card padding="md">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">
                  <Target className="w-4 h-4" />
                  <span>Priority Improvement Domains (&lt; 60%)</span>
                </div>
                {analysis.improvement_areas.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.improvement_areas.map((name: string) => (
                      <span
                        key={name}
                        className="text-xs font-medium px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    All evaluated domains meet or exceed the 60% institutional threshold.
                  </p>
                )}
              </Card>
            </div>
          )}

          {/* Six-Skill Proficiency & Gap Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {mergedSkills.map((skill: any) => {
              const meta = approvedMap.get(skill.skill_code);
              const gapInfo = careerGap?.skills?.find((g: any) => g.skill_id === skill.skill_id);
              const badge = GAP_BADGE[gapInfo?.gap_status || 'insufficient_evidence'];

              return (
                <Card key={skill.skill_id} padding="md" className="flex flex-col justify-between">
                  <div>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          {skill.skill_code}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${badge.style}`}>
                          {badge.label}
                        </span>
                      </div>
                      <CardTitle className="text-base mt-1">{skill.skill_name}</CardTitle>
                      <CardDescription>{meta?.domain || 'Core Domain'}</CardDescription>
                    </CardHeader>

                    <div className="space-y-2 py-2 text-xs">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Current Proficiency:</span>
                        <span className="font-mono font-bold text-slate-900">
                          {skill.current_proficiency !== null
                            ? `${skill.current_proficiency.toFixed(2)} / 100`
                            : 'Not enough assessment data'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600">
                        <span>Target Proficiency:</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {gapInfo?.target_proficiency !== null && gapInfo?.target_proficiency !== undefined
                            ? `${gapInfo.target_proficiency.toFixed(2)} / 100`
                            : 'Not configured'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600">
                        <span>Skill Gap (max(0, Target − Current)):</span>
                        <span className="font-mono font-bold text-indigo-700">
                          {gapInfo?.gap !== null && gapInfo?.gap !== undefined
                            ? `${gapInfo.gap.toFixed(2)} pts`
                            : '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600">
                        <span>Evidence Attempts:</span>
                        <span className="font-mono text-slate-800">
                          {skill.evidence_attempts_count} ({skill.evidence_questions_answered} Qs answered)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-2">
                    <p>{skill.evidence_note}</p>
                    {(skill.skill_code === 'SKILL_03' || skill.skill_code === 'SKILL_04') && (
                      <Link
                        to={`${ROUTES.STUDENT_ALGORITHM_LEARNING}?category=${
                          skill.skill_code === 'SKILL_03' ? 'DATA_STRUCTURES' : 'ALGORITHMS'
                        }`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        <span>Study {skill.skill_name} Topics</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {analysis && analysis.completed_attempts_count === 0 && (
            <EmptyState
              icon={Target}
              title="Diagnostic Assessment Evidence Required"
              description="Complete at least one 48–60 question assessment so your proficiency across all 6 domains can be calculated from real backend scores."
              actionLabel="Go to Assessments"
              onAction={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
            />
          )}
        </>
      )}
    </div>
  );
};
