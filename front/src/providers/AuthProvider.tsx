import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AuthContext } from '../context/authContext';
import * as authService from '../services/authService';
import type { User } from '../types';
import { useNotification } from '../hooks/useNotification';
import { useTranslation } from '../hooks/useTranslation';
import { IS_ADMIN_APP } from '../config/appTarget';

const getInitialUser = (): User | null => {
  const rawUser = localStorage.getItem('user');
  if (!rawUser) {
    return null;
  }

  try {
    return JSON.parse(rawUser) as User;
  } catch {
    localStorage.removeItem('user');
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const { showSuccess, showError } = useNotification();
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null>(getInitialUser);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The stored user can be stale (for example after being granted the admin
  // role), so refresh it from the server whenever a session is restored.
  useEffect(() => {
    if (!localStorage.getItem('token')) {
      return;
    }

    let cancelled = false;

    authService.authService
      .getProfile()
      .then((profile: User) => {
        if (!cancelled) {
          setUser(profile);
          localStorage.setItem('user', JSON.stringify(profile));
        }
      })
      .catch(() => {
        // Keep the cached user; protected requests will surface auth problems.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);

    try {
      const result = IS_ADMIN_APP
        ? await authService.authService.adminLogin(email, password)
        : await authService.authService.login(email, password);
      setUser(result.user);
      setToken(result.token);
      localStorage.setItem('token', result.token);
      localStorage.setItem('user', JSON.stringify(result.user));
      showSuccess(t('notifLoginSuccess'));
      return result;
    } catch (authError) {
      const message = authError instanceof Error ? authError.message : t('errLoginFailed');
      setError(message);
      showError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, [showSuccess, showError, t]);

  const signup = useCallback(async (email: string, username: string, password: string) => {
    setLoading(true);
    setError(null);

    try {
      const result = await authService.authService.signup(email, username, password);
      setUser(result.user);
      setToken(result.token);
      localStorage.setItem('token', result.token);
      localStorage.setItem('user', JSON.stringify(result.user));
      showSuccess(t('notifSignupSuccess'));
      return result;
    } catch (authError) {
      const message = authError instanceof Error ? authError.message : t('errSignupFailed');
      setError(message);
      showError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, [showSuccess, showError, t]);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    setError(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }, []);

  const updateUser = useCallback((nextUser: User | null) => {
    setUser(nextUser);

    if (nextUser) {
      localStorage.setItem('user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('user');
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      error,
      isAuthenticated: Boolean(token),
      signup,
      login,
      logout,
      clearError,
      updateUser,
    }),
    [user, token, loading, error, signup, login, logout, clearError, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
