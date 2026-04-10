import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { NotificationContext, type NotificationContextValue, type NotificationState } from '../context/notificationContext';
import { Toast } from '../components/Common/Toast';

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const [notification, setNotification] = useState<NotificationState | null>(null);

  const clearNotification = useCallback(() => {
    setNotification(null);
  }, []);

  const showSuccess = useCallback((message: string) => {
    setNotification({ type: 'success', message });
  }, []);

  const showError = useCallback((message: string) => {
    setNotification({ type: 'error', message });
  }, []);

  useEffect(() => {
    if (!notification) {
      return;
    }

    const timer = window.setTimeout(() => {
      clearNotification();
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [notification, clearNotification]);

  const value = useMemo<NotificationContextValue>(
    () => ({
      notification,
      showSuccess,
      showError,
      clearNotification,
    }),
    [notification, showSuccess, showError, clearNotification],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {notification && <Toast notification={notification} onClose={clearNotification} />}
    </NotificationContext.Provider>
  );
};