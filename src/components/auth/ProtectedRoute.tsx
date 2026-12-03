import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../constants/routes';
import { UserRole } from '../../types/auth';
import { GraduationCap, ShieldAlert } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { isAuthenticated, isLoading, role } = useAuth();
  const location = useLocation();

  // 1. Initializing state or waiting for profile/role resolution
  if (isLoading || (isAuthenticated && !role)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center animate-pulse shadow-md">
            <GraduationCap className="w-7 h-7" />
          </div>
          <div className="text-center">
            <h3 className="text-sm font-semibold text-slate-800">CareerPath AI</h3>
            <p className="text-xs text-slate-500 mt-0.5">Verifying academic credentials...</p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated — redirect to login preserving the attempted route for post-login return
  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  // 3. Role authorization check — verify user role against allowedRoles
  if (allowedRoles && allowedRoles.length > 0) {
    if (!role || !allowedRoles.includes(role)) {
      // If student tries to open an admin route, redirect to student dashboard
      if (role === 'student' && allowedRoles.includes('admin')) {
        return <Navigate to={ROUTES.STUDENT_DASHBOARD} state={{ unauthorizedNotice: true }} replace />;
      }

      // Default safe redirect based on verified role
      const redirectTarget = role === 'admin' ? ROUTES.ADMIN_DASHBOARD : ROUTES.STUDENT_DASHBOARD;
      return <Navigate to={redirectTarget} replace />;
    }
  }

  return <>{children}</>;
};
