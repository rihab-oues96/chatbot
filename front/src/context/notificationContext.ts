import { createContext } from 'react';

export type NotificationType = 'success' | 'error';

export interface NotificationState {
  type: NotificationType;
  message: string;
}

export interface NotificationContextValue {
  notification: NotificationState | null;
  showSuccess: (message: string) => void;
  showError: (message: string) => void;
  clearNotification: () => void;
}

export const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);