import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';

import { Loader } from '../../components/Common/Loader';
import { useAuth } from '../../hooks/useAuth.ts';
import { APP_PATHS } from '../../routes/paths';

interface AdminGuardProps {
	children: React.ReactNode;
}

// Convenience only: the API checks the admin role at login and on every request.
export const AdminGuard: React.FC<AdminGuardProps> = ({ children }) => {
	const { isAuthenticated, loading, user, logout } = useAuth();
	const lostAdminRole = isAuthenticated && user?.role !== 'admin';

	// A session on the admin site is only ever valid for an admin account.
	useEffect(() => {
		if (lostAdminRole) {
			logout();
		}
	}, [lostAdminRole, logout]);

	if (loading) {
		return <Loader />;
	}

	if (!isAuthenticated || lostAdminRole) {
		return <Navigate to={APP_PATHS.LOGIN} replace />;
	}

	return <>{children}</>;
};
