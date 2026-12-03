export const ROUTES = {
  // Public
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',

  // Student (Consolidated 6-Item Workspace + Legacy Route Aliases)
  STUDENT_DASHBOARD: '/student/dashboard',
  STUDENT_PROFILE: '/student/profile',
  STUDENT_ASSESSMENTS: '/student/assessments',
  STUDENT_PROGRESS: '/student/progress',
  STUDENT_ASSESSMENT_HISTORY: '/student/assessments/history',
  STUDENT_SKILL_ANALYSIS: '/student/skill-analysis',
  STUDENT_PERFORMANCE: '/student/performance',
  STUDENT_CAREER_HUB: '/student/career',
  STUDENT_CAREER_RECOMMENDATIONS: '/student/career-recommendations',
  STUDENT_LEARNING_ROADMAP: '/student/learning-roadmap',
  STUDENT_ALGORITHM_LEARNING: '/student/algorithm-learning',

  // Admin (Consolidated 4-Item Workspace + Legacy Route Aliases)
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_STUDENTS: '/admin/students',
  ADMIN_ASSESSMENT_HUB: '/admin/assessments-questions',
  ADMIN_LEARNING_AI_HUB: '/admin/learning-ai',
  ADMIN_SKILLS: '/admin/skills',
  ADMIN_QUESTION_BANK: '/admin/question-bank',
  ADMIN_QUESTION_GENERATION: '/admin/question-generation',
  ADMIN_ASSESSMENT_MANAGEMENT: '/admin/assessment-management',
  ADMIN_ANALYTICS: '/admin/analytics',
  ADMIN_ALGORITHM_LEARNING: '/admin/algorithm-learning',
  ADMIN_ML_MANAGEMENT: '/admin/ml-management',
  ADMIN_SETTINGS: '/admin/settings',
} as const;

export interface NavItem {
  label: string;
  path: string;
  description?: string;
  matchPaths?: string[];
}

export const STUDENT_NAV_ITEMS: NavItem[] = [
  {
    label: 'Home',
    path: ROUTES.STUDENT_DASHBOARD,
    description: 'Overview & next actions',
  },
  {
    label: 'Assessments',
    path: ROUTES.STUDENT_ASSESSMENTS,
    description: 'Timed 6-skill diagnostics',
  },
  {
    label: 'My Progress',
    path: ROUTES.STUDENT_PROGRESS,
    description: 'Pre/Post performance, 6-skill gaps & history',
    matchPaths: [
      ROUTES.STUDENT_PROGRESS,
      ROUTES.STUDENT_PERFORMANCE,
      ROUTES.STUDENT_SKILL_ANALYSIS,
      ROUTES.STUDENT_ASSESSMENT_HISTORY,
    ],
  },
  {
    label: 'Learn',
    path: ROUTES.STUDENT_ALGORITHM_LEARNING,
    description: 'Data Structures & Algorithms',
  },
  {
    label: 'Career & Roadmap',
    path: ROUTES.STUDENT_CAREER_HUB,
    description: 'ML predictions, XAI & study roadmap',
    matchPaths: [
      ROUTES.STUDENT_CAREER_HUB,
      ROUTES.STUDENT_CAREER_RECOMMENDATIONS,
      ROUTES.STUDENT_LEARNING_ROADMAP,
    ],
  },
  {
    label: 'Profile',
    path: ROUTES.STUDENT_PROFILE,
    description: 'Academic & account settings',
  },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    label: 'Overview',
    path: ROUTES.ADMIN_DASHBOARD,
    description: 'Platform administration metrics',
  },
  {
    label: 'Students',
    path: ROUTES.ADMIN_STUDENTS,
    description: 'Student roster & recovery tokens',
  },
  {
    label: 'Assessments & Questions',
    path: ROUTES.ADMIN_ASSESSMENT_HUB,
    description: 'Question bank, bulk import, AI review & test builder',
    matchPaths: [
      ROUTES.ADMIN_ASSESSMENT_HUB,
      ROUTES.ADMIN_QUESTION_BANK,
      ROUTES.ADMIN_QUESTION_GENERATION,
      ROUTES.ADMIN_ASSESSMENT_MANAGEMENT,
      ROUTES.ADMIN_SKILLS,
    ],
  },
  {
    label: 'Learning & AI',
    path: ROUTES.ADMIN_LEARNING_AI_HUB,
    description: 'ML & XAI, DSA CMS, analytics & SQLite backups',
    matchPaths: [
      ROUTES.ADMIN_LEARNING_AI_HUB,
      ROUTES.ADMIN_ML_MANAGEMENT,
      ROUTES.ADMIN_ALGORITHM_LEARNING,
      ROUTES.ADMIN_ANALYTICS,
      ROUTES.ADMIN_SETTINGS,
    ],
  },
];
