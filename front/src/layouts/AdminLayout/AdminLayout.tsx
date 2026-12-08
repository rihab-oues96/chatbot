import React from 'react';
import { NavLink } from 'react-router-dom';
import { LanguageToggle } from '../../components/Common/LanguageToggle';
import { useTranslation } from '../../hooks/useTranslation';
import type { TranslationKey } from '../../i18n/translations';
import { useAuth } from '../../hooks/useAuth';
import { ADMIN_PATHS } from '../../routes/paths';

const NAV_ITEMS: Array<{ to: string; label: TranslationKey; end?: boolean }> = [
  { to: ADMIN_PATHS.KNOWLEDGE, label: 'navKnowledge', end: true },
  { to: ADMIN_PATHS.QUESTIONS, label: 'navQuestions' },
  { to: ADMIN_PATHS.CONVERSATIONS, label: 'navConversations' },
];

const AdminLayout = ({ children }: { children: React.ReactNode }) => {
  const { t } = useTranslation();
  const { user, logout } = useAuth();

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100">
      <header className="border-b border-slate-200 bg-white px-4 py-3 shadow-sm md:px-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="truncate text-lg font-semibold text-slate-800">{t('adminBackofficeTitle')}</h1>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden truncate text-sm text-slate-500 sm:inline">{user?.email}</span>
            <LanguageToggle />
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {t('sidebarLogout')}
            </button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav
          aria-label={t('adminBackofficeTitle')}
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:w-56 md:flex-col md:overflow-y-auto md:border-b-0 md:border-e md:px-3 md:py-4"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-cyan-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              {t(item.label)}
            </NavLink>
          ))}
        </nav>
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 md:px-6">{children}</div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
