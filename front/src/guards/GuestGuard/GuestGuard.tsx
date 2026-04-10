import React from 'react';
import { Navigate } from 'react-router-dom';

import { Loader } from '../../components/Common/Loader';
import { useAuth } from '../../hooks/useAuth.ts';
import { APP_PATHS } from '../../routes/paths';

interface GuestGuardProps {
  children: React.ReactNode;
}

export const GuestGuard: React.FC<GuestGuardProps> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <Loader />;
  }

  if (isAuthenticated) {
    return <Navigate to={APP_PATHS.ROOT} replace />;
  }

  return <>{children}</>;
};
