import React, { useState } from 'react';
import type { Chat } from '../../types';
import { useModal } from '../../hooks/useModal';
import { useTranslation } from '../../hooks/useTranslation';

interface ChatListProps {
  onSelectChat: (chatId: string) => void;
  selectedChatId: string | null;
  chats: Chat[];
  onUpdateChat: (chatId: string, title: string) => Promise<void>;
  onDeleteChat: (chatId: string) => Promise<void>;
  loading: boolean;
}

export const ChatList: React.FC<ChatListProps> = ({
  onSelectChat,
  selectedChatId,
  chats,
  onUpdateChat,
  onDeleteChat,
  loading,
}) => {
  const { t } = useTranslation();
  const { openModal } = useModal();
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [savingChatId, setSavingChatId] = useState<string | null>(null);

  const handleDelete = (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    openModal({
      slug: 'delete-chat',
      data: {
        title: t('chatDeleteTitle'),
        description: t('chatDeleteDescription'),
        confirmLabel: t('chatDeleteConfirm'),
        cancelLabel: t('chatDeleteCancel'),
        onConfirm: async () => {
          await onDeleteChat(chatId);
        },
      },
    });
  };

  const handleEditClick = (chat: Chat, e: React.MouseEvent) => {
    e.stopPropagation();
    startEditing(chat);
  };

  const startEditing = (chat: Chat) => {
    setEditingChatId(chat.id);
    setDraftTitle(chat.title);
  };

  const cancelEditing = () => {
    setEditingChatId(null);
    setDraftTitle('');
  };

  const submitEdit = async (chat: Chat) => {
    const trimmedTitle = draftTitle.trim();

    if (!trimmedTitle || trimmedTitle === chat.title) {
      cancelEditing();
      return;
    }

    try {
      setSavingChatId(chat.id);
      await onUpdateChat(chat.id, trimmedTitle);
      cancelEditing();
    } catch (error) {
      console.error('Failed to update chat title:', error);
    } finally {
      setSavingChatId(null);
    }
  };

  return (
    <div className="mt-4 flex-1 overflow-y-auto px-2 pb-4">
      <h3 className="px-3 pb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">{t('chatListTitle')}</h3>
      <div className="flex flex-col gap-2">
        {loading && chats.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-slate-400">{t('chatListLoading')}</p>
        ) : chats.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-slate-400">{t('chatListEmpty')}</p>
        ) : (
          chats.map((chat) => {
            const isActive = selectedChatId === chat.id;
            const isEditing = editingChatId === chat.id;
            const isSaving = savingChatId === chat.id;

            return (
              <div
                key={chat.id}
                role="button"
                tabIndex={0}
                className={`group flex w-full items-center gap-0.5 rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                  isActive
                    ? 'border-cyan-700 bg-cyan-600 text-white shadow-sm'
                    : 'border-transparent bg-slate-100 text-slate-700 hover:border-slate-200 hover:bg-slate-200'
                }`}
                onClick={() => onSelectChat(chat.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectChat(chat.id);
                  }
                }}
              >
                {isEditing ? (
                  <input
                    value={draftTitle}
                    onChange={(event) => setDraftTitle(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onBlur={() => void submitEdit(chat)}
                    onKeyDown={(event) => {
                      event.stopPropagation();
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void submitEdit(chat);
                      }
                      if (event.key === 'Escape') {
                        event.preventDefault();
                        cancelEditing();
                      }
                    }}
                    disabled={isSaving}
                    autoFocus
                    className={`min-w-0 flex-1 bg-transparent px-0 py-0 text-sm font-medium text-inherit outline-none ${
                      isActive
                        ? 'placeholder:text-white/70'
                        : 'placeholder:text-slate-500'
                    }`}
                  />
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{chat.title}</span>
                )}
                <button
                  type="button"
                  className={`rounded p-1 transition cursor-pointer ${
                    isActive
                      ? 'text-white/85 opacity-0 group-hover:opacity-100 hover:text-white'
                      : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-cyan-600'
                  }`}
                  onClick={(e) => handleEditClick(chat, e)}
                  title={t('chatListEditTitle')}
                  disabled={isEditing || isSaving}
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
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`rounded px-1 text-xl leading-none transition cursor-pointer ${
                    isActive
                      ? 'text-white/85 opacity-0 group-hover:opacity-100 hover:text-rose-200'
                      : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-rose-500'
                  }`}
                  onClick={(e) => void handleDelete(chat.id, e)}
                  title={t('chatListDeleteTitle')}
                  disabled={isEditing || isSaving}
                >
                  ×
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
