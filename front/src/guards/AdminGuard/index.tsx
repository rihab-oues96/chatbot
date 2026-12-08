import React from 'react';
import { Navigate } from 'react-router-dom';

import { Loader } from '../../components/Common/Loader';
import { useAuth } from '../../hooks/useAuth.ts';
import { APP_PATHS } from '../../routes/paths';

interface AdminGuardProps {
	children: React.ReactNode;
}

// Convenience only: the API enforces the admin role on every request.
export const AdminGuard: React.FC<AdminGuardProps> = ({ children }) => {
	const { isAuthenticated, loading, user } = useAuth();

	if (loading) {
		return <Loader />;
	}

	if (!isAuthenticated) {
		return <Navigate to={APP_PATHS.LOGIN} replace />;
	}

	if (user?.role !== 'admin') {
		return <Navigate to={APP_PATHS.ROOT} replace />;
	}

	return <>{children}</>;
};
