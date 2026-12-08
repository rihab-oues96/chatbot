import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChatList } from "./ChatList";
import { useModal } from "../../hooks/useModal";
import { useAuth } from "../../hooks/useAuth";
import { useTranslation } from '../../hooks/useTranslation';
import type { Chat } from "../../types";
import { ADMIN_APP_URL } from "../../config/appTarget";

interface SidebarProps {
  onSelectChat: (chatId: string) => void;
  onCreateChat: () => void;
  onLogout: () => void;
  selectedChatId: string | null;
  chats: Chat[];
  onUpdateChat: (chatId: string, title: string) => Promise<void>;
  onDeleteChat: (chatId: string) => Promise<void>;
  loading: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onSelectChat,
  onCreateChat,
  onLogout,
  selectedChatId,
  chats,
  onUpdateChat,
  onDeleteChat,
  loading,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { openModal } = useModal();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProfileMenuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileMenuOpen]);

  const handleOpenProfile = () => {
    setIsProfileMenuOpen(false);
    openModal({
      slug: 'user-profile',
      data: {},
    });
  };

  const avatarInitial = user?.username?.charAt(0).toUpperCase() || 'U';

  return (
    <aside className="hidden h-screen w-72 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
      <button className="border-b border-slate-200 px-5 py-5 text-left transition">
        <h2 className=" text-xl font-bold text-slate-800">
          <span className="cursor-pointer" onClick={() => navigate("/")}>
            ChatBot
          </span>
        </h2>
      </button>

      <button
        className="mx-4 mt-4 rounded-xl bg-cyan-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-700 cursor-pointer"
        onClick={onCreateChat}
      >
        {t('sidebarNewChat')}
      </button>

      <ChatList
        onSelectChat={onSelectChat}
        selectedChatId={selectedChatId}
        chats={chats}
        onUpdateChat={onUpdateChat}
        onDeleteChat={onDeleteChat}
        loading={loading}
      />

      <div ref={profileMenuRef} className="relative mx-4 mt-auto mb-4">
        {isProfileMenuOpen && (
          <div className="absolute bottom-full left-0 mb-2 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
            <button
              onClick={handleOpenProfile}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-slate-100"
            >
              {user?.profileImage ? (
                <img src={user.profileImage} alt="User avatar" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-100 text-sm font-semibold text-cyan-700">
                  {avatarInitial}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">{user?.username || t('commonUser')}</p>
              </div>
            </button>
            {user?.role === 'admin' && (
              <button
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  window.location.assign(ADMIN_APP_URL);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                {t('sidebarAdmin')}
              </button>
            )}
            <div className="my-1 border-t border-slate-200" />
            <button
              onClick={() => {
                setIsProfileMenuOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
              {t('sidebarLogout')}
            </button>
          </div>
        )}

        <button
          onClick={() => setIsProfileMenuOpen((prev) => !prev)}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 flex items-center gap-3"
        >
          {user?.profileImage ? (
            <img src={user.profileImage} alt="User avatar" className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-100 text-sm font-semibold text-cyan-700">
              {avatarInitial}
            </div>
          )}
          <div className="min-w-0 flex-1 text-left">
            <p className="truncate">{user?.username || t('commonUser')}</p>
          </div>
        </button>
      </div>
    </aside>
  );
};
