import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, STUDENT_NAV_ITEMS, ADMIN_NAV_ITEMS, NavItem } from '../../constants/routes';
import {
  GraduationCap,
  Shield,
  LayoutDashboard,
  FileCheck,
  History,
  Target,
  BarChart3,
  Sparkles,
  Map,
  Code2,
  User,
  Users,
  Layers,
  Database,
  Bot,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  ExternalLink,
  Cpu,
} from 'lucide-react';

export interface DashboardLayoutProps {
  children: React.ReactNode;
  role: 'student' | 'admin';
}

const iconMap: Record<string, React.ReactNode> = {
  // Student (6 consolidated nav items)
  [ROUTES.STUDENT_DASHBOARD]: <LayoutDashboard className="w-4 h-4" />,
  [ROUTES.STUDENT_ASSESSMENTS]: <FileCheck className="w-4 h-4" />,
  [ROUTES.STUDENT_PROGRESS]: <BarChart3 className="w-4 h-4" />,
  [ROUTES.STUDENT_ASSESSMENT_HISTORY]: <History className="w-4 h-4" />,
  [ROUTES.STUDENT_SKILL_ANALYSIS]: <Target className="w-4 h-4" />,
  [ROUTES.STUDENT_PERFORMANCE]: <BarChart3 className="w-4 h-4" />,
  [ROUTES.STUDENT_CAREER_HUB]: <Sparkles className="w-4 h-4" />,
  [ROUTES.STUDENT_CAREER_RECOMMENDATIONS]: <Sparkles className="w-4 h-4" />,
  [ROUTES.STUDENT_LEARNING_ROADMAP]: <Map className="w-4 h-4" />,
  [ROUTES.STUDENT_ALGORITHM_LEARNING]: <Code2 className="w-4 h-4" />,
  [ROUTES.STUDENT_PROFILE]: <User className="w-4 h-4" />,

  // Admin (4 consolidated nav items)
  [ROUTES.ADMIN_DASHBOARD]: <LayoutDashboard className="w-4 h-4" />,
  [ROUTES.ADMIN_STUDENTS]: <Users className="w-4 h-4" />,
  [ROUTES.ADMIN_ASSESSMENT_HUB]: <Database className="w-4 h-4" />,
  [ROUTES.ADMIN_LEARNING_AI_HUB]: <Cpu className="w-4 h-4" />,
  [ROUTES.ADMIN_SKILLS]: <Layers className="w-4 h-4" />,
  [ROUTES.ADMIN_QUESTION_BANK]: <Database className="w-4 h-4" />,
  [ROUTES.ADMIN_QUESTION_GENERATION]: <Bot className="w-4 h-4" />,
  [ROUTES.ADMIN_ASSESSMENT_MANAGEMENT]: <Sliders className="w-4 h-4" />,
  [ROUTES.ADMIN_ANALYTICS]: <BarChart3 className="w-4 h-4" />,
  [ROUTES.ADMIN_ALGORITHM_LEARNING]: <Code2 className="w-4 h-4" />,
  [ROUTES.ADMIN_ML_MANAGEMENT]: <Cpu className="w-4 h-4" />,
  [ROUTES.ADMIN_SETTINGS]: <Shield className="w-4 h-4" />,
};

import { useAuth } from '../../context/AuthContext';

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children, role }) => {
  const { profile, user, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate(ROUTES.LOGIN);
  };

  const navItems = role === 'student' ? STUDENT_NAV_ITEMS : ADMIN_NAV_ITEMS;
  const isActualAdmin = profile?.role === 'admin';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 font-sans">
      {/* Mobile Drawer Backdrop */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Desktop & Mobile Responsive Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-screen z-50 md:z-30 bg-white border-r border-slate-200 flex flex-col transition-all duration-200 ease-in-out ${
          collapsed ? 'w-20' : 'w-64'
        } ${
          mobileDrawerOpen
            ? 'translate-x-0 w-64'
            : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Sidebar Header Brand Lockup */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
          <Link
            to={ROUTES.HOME}
            className={`flex items-center gap-2.5 overflow-hidden transition-all ${
              collapsed ? 'justify-center w-full' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
              <GraduationCap className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="flex flex-col truncate">
                <span className="font-bold text-sm text-slate-900 tracking-tight leading-none">
                  CareerPath AI
                </span>
                <span className="text-[10px] text-slate-500 font-medium tracking-wide uppercase mt-1">
                  {role === 'student' ? 'Student Workspace' : 'Administration'}
                </span>
              </div>
            )}
          </Link>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="md:hidden p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Switcher Link (Visible only for verified administrators) */}
        {!collapsed && isActualAdmin && (
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Admin Switcher:</span>
            <Link
              to={role === 'student' ? ROUTES.ADMIN_DASHBOARD : ROUTES.STUDENT_DASHBOARD}
              className="text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
            >
              <span>{role === 'student' ? 'To Admin' : 'To Student'}</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item: NavItem) => {
            const isActive = item.matchPaths
              ? item.matchPaths.includes(location.pathname)
              : location.pathname === item.path;
            const icon = iconMap[item.path] || <LayoutDashboard className="w-4 h-4" />;

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileDrawerOpen(false)}
                title={collapsed ? item.label : undefined}
                className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                } ${collapsed ? 'justify-center px-2' : ''}`}
              >
                <span
                  className={`shrink-0 ${
                    isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                >
                  {icon}
                </span>
                {!collapsed && (
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer with Collapse Toggle and User Info */}
        <div className="p-3 border-t border-slate-200 bg-white">
          {!collapsed && (
            <div className="mb-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold shrink-0">
                {profile?.role === 'admin' ? 'AD' : 'ST'}
              </div>
              <div className="truncate flex-1">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {profile?.full_name || user?.email?.split('@')[0] || (role === 'student' ? 'Engineering Student' : 'System Administrator')}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {profile?.email || user?.email || (profile?.role === 'admin' ? 'Faculty Admin' : 'Student Verified')}
                </p>
              </div>
            </div>
          )}

          {/* Desktop Collapse Trigger */}
          <div className="hidden md:flex items-center justify-between gap-1 pt-1">
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors w-full flex items-center justify-center gap-1.5 text-xs text-slate-500"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span className="text-[11px] font-medium">Collapse menu</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Platform Academic Phase Tag */}
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">CareerPath AI</span>
              <span className="text-slate-300">/</span>
              <span className="text-slate-600">
                {role === 'student' ? 'Student Portal' : 'Faculty Administration'}
              </span>
              <span className="text-slate-300">/</span>
              <span className="text-indigo-600 font-medium">Authenticated Portal</span>
            </div>
          </div>

          {/* Top Bar Actions */}
          <div className="flex items-center gap-3">
            <Link
              to={ROUTES.HOME}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors hidden sm:inline-block"
            >
              Public Home
            </Link>
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Content Container with consistent maximum width and generous padding */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
