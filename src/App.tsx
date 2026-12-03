/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './constants/routes';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';

// Layouts
import { PublicLayout } from './components/layout/PublicLayout';
import { DashboardLayout } from './components/layout/DashboardLayout';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';

// Student Pages (Consolidated 6-Item Sidebar + Legacy Route Aliases)
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';
import { StudentAssessmentsPage } from './pages/student/StudentAssessmentsPage';
import { StudentProgressHubPage } from './pages/student/StudentProgressHubPage';
import { StudentCareerHubPage } from './pages/student/StudentCareerHubPage';
import { StudentAlgorithmLearningPage } from './pages/student/StudentAlgorithmLearningPage';

// Admin Pages (Consolidated 4-Item Sidebar + Legacy Route Aliases)
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage';
import { AdminAssessmentHubPage } from './pages/admin/AdminAssessmentHubPage';
import { AdminLearningAiHubPage } from './pages/admin/AdminLearningAiHubPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route
            path={ROUTES.HOME}
            element={
              <PublicLayout>
                <LandingPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.LOGIN}
            element={
              <PublicOnlyRoute>
                <PublicLayout>
                  <LoginPage />
                </PublicLayout>
              </PublicOnlyRoute>
            }
          />
          <Route
            path={ROUTES.REGISTER}
            element={
              <PublicOnlyRoute>
                <PublicLayout>
                  <RegisterPage />
                </PublicLayout>
              </PublicOnlyRoute>
            }
          />
          <Route
            path={ROUTES.FORGOT_PASSWORD}
            element={
              <PublicOnlyRoute>
                <PublicLayout>
                  <ForgotPasswordPage />
                </PublicLayout>
              </PublicOnlyRoute>
            }
          />

          {/* Protected Student Routes (Accessible to authenticated students and admins) */}
          <Route
            path={ROUTES.STUDENT_DASHBOARD}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentDashboardPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_PROFILE}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentProfilePage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_ASSESSMENTS}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentAssessmentsPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_PROGRESS}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentProgressHubPage defaultTab="performance" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_PERFORMANCE}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentProgressHubPage defaultTab="performance" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_SKILL_ANALYSIS}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentProgressHubPage defaultTab="skills" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_ASSESSMENT_HISTORY}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentProgressHubPage defaultTab="history" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_CAREER_HUB}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentCareerHubPage defaultTab="recommendations" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_CAREER_RECOMMENDATIONS}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentCareerHubPage defaultTab="recommendations" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_LEARNING_ROADMAP}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentCareerHubPage defaultTab="roadmap" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_ALGORITHM_LEARNING}
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <DashboardLayout role="student">
                  <StudentAlgorithmLearningPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Protected Admin Routes (Strictly accessible ONLY to verified administrators) */}
          <Route
            path={ROUTES.ADMIN_DASHBOARD}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminDashboardPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_STUDENTS}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminStudentsPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_ASSESSMENT_HUB}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminAssessmentHubPage defaultTab="questions" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_QUESTION_BANK}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminAssessmentHubPage defaultTab="questions" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_QUESTION_GENERATION}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminAssessmentHubPage defaultTab="review" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_ASSESSMENT_MANAGEMENT}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminAssessmentHubPage defaultTab="assessments" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_SKILLS}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminAssessmentHubPage defaultTab="skills" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_LEARNING_AI_HUB}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminLearningAiHubPage defaultTab="ml" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_ML_MANAGEMENT}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminLearningAiHubPage defaultTab="ml" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_ALGORITHM_LEARNING}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminLearningAiHubPage defaultTab="cms" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_ANALYTICS}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminLearningAiHubPage defaultTab="analytics" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_SETTINGS}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin">
                  <AdminLearningAiHubPage defaultTab="system" />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Catch-all redirect to public landing */}
          <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
