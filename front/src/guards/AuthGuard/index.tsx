import React from 'react';
import { Navigate } from 'react-router-dom';

import { Loader } from '../../components/Common/Loader';
import { useAuth } from '../../hooks/useAuth.ts';
import { APP_PATHS } from '../../routes/paths';

interface AuthGuardProps {
	children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
	const { isAuthenticated, loading } = useAuth();

	if (loading) {
		return <Loader />;
	}

	if (!isAuthenticated) {
		return <Navigate to={APP_PATHS.LOGIN} replace />;
	}

	return <>{children}</>;
};
