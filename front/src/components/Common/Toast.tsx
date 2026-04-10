import React from 'react';
import type { NotificationState } from '../../context/notificationContext';

interface ToastProps {
  notification: NotificationState;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ notification, onClose }) => {
  const isSuccess = notification.type === 'success';

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-full max-w-sm justify-end px-2 sm:px-0">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto flex w-full items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur-sm transition ${
          isSuccess
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-rose-200 bg-rose-50 text-rose-900'
        }`}
      >
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            isSuccess ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
          }`}
        >
          {isSuccess ? '✓' : '!'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold capitalize">{notification.type}</p>
          <p className="mt-0.5 text-sm leading-5">{notification.message}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`rounded-md px-2 py-1 text-sm font-medium transition ${
            isSuccess ? 'text-emerald-700 hover:bg-emerald-100' : 'text-rose-700 hover:bg-rose-100'
          }`}
          aria-label="Close notification"
        >
          ×
        </button>
      </div>
    </div>
  );
};