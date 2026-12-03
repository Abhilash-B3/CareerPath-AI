import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { Menu, X, GraduationCap } from 'lucide-react';
import { Button } from '../ui/Button';

export interface PublicLayoutProps {
  children: React.ReactNode;
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { label: 'Platform Overview', href: '/#overview' },
    { label: 'Six Core Skills', href: '/#skills' },
    { label: 'Assessment Methodology', href: '/#workflow' },
    { label: 'Career Prediction', href: '/#career-ai' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar strictly complying with 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-8 h-16">
            {/* Zone 1: Brand Wordmark (Single text element) */}
            <Link
              to={ROUTES.HOME}
              className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 group"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs group-hover:bg-indigo-700 transition-colors">
                <GraduationCap className="w-5 h-5" />
              </div>
              <span>CareerPath AI</span>
            </Link>

            {/* Zone 2: 4-5 single-line clean navigation links */}
            <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-600 uppercase tracking-wider">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="hover:text-indigo-600 transition-colors whitespace-nowrap shrink-0 hover:underline underline-offset-4 decoration-indigo-400"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            {/* Zone 3: Primary Action & Quick Access */}
            <div className="hidden md:flex items-center gap-3 shrink-0">
              <Link to={ROUTES.LOGIN}>
                <Button variant="ghost" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link to={ROUTES.REGISTER}>
                <Button variant="primary" size="sm">
                  Student Registration
                </Button>
              </Link>
            </div>

            {/* Mobile Menu Trigger */}
            <div className="flex md:hidden items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-6 space-y-3">
            <nav className="flex flex-col space-y-2 text-sm font-medium text-slate-700">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2 py-1.5 rounded hover:bg-slate-100 hover:text-indigo-600 transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <Link to={ROUTES.LOGIN} onClick={() => setMobileMenuOpen(false)}>
                <Button variant="outline" size="sm" className="w-full">
                  Sign In
                </Button>
              </Link>
              <Link to={ROUTES.REGISTER} onClick={() => setMobileMenuOpen(false)}>
                <Button variant="primary" size="sm" className="w-full">
                  Student Registration
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1">{children}</main>

      {/* Formal Academic Technology Platform Footer */}
      <footer className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            <div className="space-y-3 md:col-span-1">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <div className="w-7 h-7 rounded-md bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <span>CareerPath AI</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Intelligent Career Guidance & Skill-Gap Analysis Platform. Standardized academic technical assessments across 6 core computer science domains.
              </p>
              <p className="text-xs text-slate-400">
                Final Year BTech Major Project
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                Approved 6 Skills
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li>1. Python Programming</li>
                <li>2. Object-Oriented Programming (OOPs)</li>
                <li>3. Data Structures</li>
                <li>4. Algorithms Analysis</li>
                <li>5. SQL & Relational Databases</li>
                <li>6. Web Development Engineering</li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                Platform Workspaces
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li>
                  <Link to={ROUTES.STUDENT_DASHBOARD} className="hover:text-indigo-600">
                    Student Workspace Shell
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.STUDENT_ASSESSMENTS} className="hover:text-indigo-600">
                    Skill Assessments
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.ADMIN_DASHBOARD} className="hover:text-indigo-600">
                    Administrator Workspace Shell
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.ADMIN_QUESTION_BANK} className="hover:text-indigo-600">
                    Question-Bank Repository
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                Architecture & Standards
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-500">
                <li>Assessment Scope: 48–60 Questions</li>
                <li>Database: Local SQLite (WAL Mode)</li>
                <li>Machine Learning: Local Python FastAPI Service</li>
                <li>AI Question Engine: Server-side Gemini API</li>
                <li>WCAG AA Accessible Design</li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
            <p>© 2026 CareerPath AI. All rights reserved. Academic Demonstration Platform.</p>
            <div className="flex items-center gap-4">
              <span>Phase 1: Foundation & UI Architecture</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-400">v1.0.0-alpha</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
