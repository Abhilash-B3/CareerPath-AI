import React from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { APPROVED_SKILLS, ASSESSMENT_RULES } from '../../constants/skills';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import {
  ArrowRight,
  ShieldCheck,
  Target,
  Sparkles,
  BookOpen,
  Code,
  Layers,
  Binary,
  Cpu,
  Database,
  Globe,
  CheckCircle2,
  Lock,
} from 'lucide-react';

const skillIcons: Record<string, React.ReactNode> = {
  python: <Code className="w-5 h-5 text-indigo-600" />,
  oops: <Layers className="w-5 h-5 text-indigo-600" />,
  dsa: <Binary className="w-5 h-5 text-indigo-600" />,
  algorithms: <Cpu className="w-5 h-5 text-indigo-600" />,
  sql: <Database className="w-5 h-5 text-indigo-600" />,
  webdev: <Globe className="w-5 h-5 text-indigo-600" />,
};

export const LandingPage: React.FC = () => {
  return (
    <div className="space-y-20 py-8 sm:py-12">
      {/* 1. Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-4xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-800">
            <span>BTech Major Project Foundation</span>
            <span aria-hidden="true">·</span>
            <span>Standardized Technical Intelligence</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Discover your strengths.{' '}
            <span className="text-indigo-600">Identify your skill gaps.</span>{' '}
            Build your career path.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            CareerPath AI is an intelligent career guidance and skill-gap analysis platform designed for engineering students. Standardized assessments across 6 core technical domains produce explainable machine-learning recommendations and personalized roadmaps.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link to={ROUTES.REGISTER}>
              <Button size="lg" variant="primary" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Begin Student Setup
              </Button>
            </Link>
            <Link to={ROUTES.STUDENT_DASHBOARD}>
              <Button size="lg" variant="outline">
                Explore Student Dashboard
              </Button>
            </Link>
            <Link to={ROUTES.ADMIN_DASHBOARD}>
              <Button size="lg" variant="ghost">
                Admin Console
              </Button>
            </Link>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Rigorous 6-Skill Scope</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-indigo-600" />
              <span>48–60 Question Standard</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Explainable ML Recommendations</span>
            </span>
          </div>
        </div>
      </section>

      {/* 2. Strict Assessment Scope: The 6 Approved Skills */}
      <section id="skills" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="border-t border-slate-200 pt-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <div>
              <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider mb-1">
                Standardized Scope
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                The Six Core Technical Pillars
              </h2>
              <p className="mt-1 text-sm text-slate-500 max-w-xl">
                Every assessment evaluates exactly these six domains with 8 to 10 calibrated questions each (48 to 60 questions total). No irrelevant subjects or diluted topics.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-500 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shrink-0">
              Rule: 8–10 Qs × 6 Domains = 48–60 Total Qs
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {APPROVED_SKILLS.map((skill, idx) => (
              <Card key={skill.id} padding="md" className="flex flex-col justify-between hover:border-indigo-300 transition-colors">
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-100">
                      {skillIcons[skill.id]}
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                      0{idx + 1}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{skill.name}</h3>
                  <p className="text-xs font-medium text-indigo-600 mb-2">{skill.domain}</p>
                  <p className="text-xs text-slate-500 leading-relaxed mb-4">
                    {skill.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <span className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider block">
                    Core Topic Syllabus:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {skill.coreTopics.slice(0, 3).map((topic) => (
                      <span
                        key={topic}
                        className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Methodology & Workflow */}
      <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="border-t border-slate-200 pt-12">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider mb-1">
              Assessment Workflow
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              From Evaluation to Career Action
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              A structured four-step methodology engineered to measure engineering capability objectively.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <span className="font-mono text-xs font-bold text-indigo-600 block mb-2">01. Step</span>
              <h4 className="text-sm font-bold text-slate-900 mb-1.5">Pre-Assessment Benchmark</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Complete the balanced 48–60 question diagnostic across all 6 technical domains under exam conditions.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <span className="font-mono text-xs font-bold text-indigo-600 block mb-2">02. Step</span>
              <h4 className="text-sm font-bold text-slate-900 mb-1.5">Skill-Gap Analysis</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Algorithmic deficit detection compares individual topic proficiency against industry-standard benchmarks.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <span className="font-mono text-xs font-bold text-indigo-600 block mb-2">03. Step</span>
              <h4 className="text-sm font-bold text-slate-900 mb-1.5">Explainable Prediction</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Machine-learning models match candidate profiles to software roles, providing clear feature attribution.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <span className="font-mono text-xs font-bold text-indigo-600 block mb-2">04. Step</span>
              <h4 className="text-sm font-bold text-slate-900 mb-1.5">Targeted Learning</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Follow a personalized roadmap with algorithm study modules before taking a post-assessment re-test.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Explainable Career AI & Academic Rigor */}
      <section id="career-ai" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-8 sm:p-12 border border-slate-800">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span>Machine Learning Intelligence & Explainability</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Transparent, Explainable Career Recommendations
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Unlike black-box recommendation engines, CareerPath AI couples supervised machine-learning models with explicit feature-attribution rationale. Students see exactly which skills contributed to a role match and the exact deficit areas required for advancement.
            </p>
            <div className="pt-4 flex flex-wrap gap-4 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Feature Importance Breakdown</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Pre vs. Post Assessment Delta</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>External Python ML API Bridge</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Call To Action */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-12 text-center rounded-2xl bg-white border border-slate-200 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Ready to establish your baseline?
          </h2>
          <p className="text-sm text-slate-500 max-w-xl mx-auto">
            Create your student profile today to preview the 6-domain assessment architecture and prepare for diagnostic evaluations.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link to={ROUTES.REGISTER}>
              <Button size="md" variant="primary">
                Register as Student
              </Button>
            </Link>
            <Link to={ROUTES.LOGIN}>
              <Button size="md" variant="outline">
                Sign In to Portal
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
