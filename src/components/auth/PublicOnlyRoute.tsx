import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../constants/routes';

interface PublicOnlyRouteProps {
  children: React.ReactNode;
}

export const PublicOnlyRoute: React.FC<PublicOnlyRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, role } = useAuth();
  const location = useLocation();

  if (isLoading || (isAuthenticated && !role)) {
    return null; // Silent while checking session and role on public entry
  }

  if (isAuthenticated) {
    const fromPath = (location.state as any)?.from?.pathname;
    let destination: string = role === 'admin' ? ROUTES.ADMIN_DASHBOARD : ROUTES.STUDENT_DASHBOARD;
    if (typeof fromPath === 'string' && fromPath.startsWith('/')) {
      if (role === 'admin' && fromPath.startsWith('/admin')) {
        destination = fromPath;
      } else if (role === 'student' && fromPath.startsWith('/student')) {
        destination = fromPath;
      }
    }
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
};
