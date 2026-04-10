import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../../hooks/useChat';
import { useMessage } from '../../hooks/useMessage';
import { useTranslation } from '../../hooks/useTranslation';
import { chatService } from '../../services/chatService';

const isDefaultTitle = (title: string) => {
  const normalized = title.trim().toLowerCase();
  return normalized === '' || normalized === 'new chat' || normalized === 'new conversation' || normalized === 'untitled';
};

const buildTitleFromFirstMessage = (content: string, attachment?: File) => {
  const normalizedContent = content.replace(/\s+/g, ' ').trim();

  if (normalizedContent) {
    return normalizedContent.length > 60
      ? `${normalizedContent.slice(0, 57).trimEnd()}...`
      : normalizedContent;
  }

  if (attachment?.name) {
    const nameWithoutExtension = attachment.name.replace(/\.[^/.]+$/, '').trim();
    const fallback = nameWithoutExtension || attachment.name;
    return `File: ${fallback}`.slice(0, 60).trimEnd();
  }

  return 'New Chat';
};

const ChatPage: React.FC = () => {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { createChat } = useChat();
  const { sendMessage } = useMessage();

  const handleStartConversation = async () => {
    if (!input.trim() && !attachment) return;

    setIsSubmitting(true);
    try {
      const initialContent = input.trim();
      const initialAttachment = attachment ?? undefined;

      // Create a new chat
      const newChat = await createChat();
      if (!newChat) return;

      // Send the first message
      await sendMessage(newChat.id, initialContent, initialAttachment);

      try {
        const chat = await chatService.getChat(newChat.id);
        if (chat && isDefaultTitle(chat.title)) {
          const firstMessageTitle = buildTitleFromFirstMessage(initialContent, initialAttachment);
          if (firstMessageTitle && !isDefaultTitle(firstMessageTitle)) {
            await chatService.updateChat(newChat.id, firstMessageTitle);
            window.dispatchEvent(new CustomEvent('chat-updated', { detail: { chatId: newChat.id } }));
          }
        }
      } catch {
        // Keep conversation flow uninterrupted if fallback rename fails.
      }

      setInput('');
      setAttachment(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Navigate to the new chat
      navigate(`/chat/${newChat.id}`);
    } catch {
      // Failure notifications are handled in request hooks.
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleStartConversation();
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) {
      setAttachment(null);
      return;
    }

    const hasAllowedType = selectedFile.type === 'application/pdf' || selectedFile.type === 'text/csv';
    const hasAllowedExtension = selectedFile.name.toLowerCase().endsWith('.pdf') || selectedFile.name.toLowerCase().endsWith('.csv');

    if (!hasAllowedType && !hasAllowedExtension) {
      setAttachment(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    setAttachment(selectedFile);
  };

  return (
    <div className="flex h-full flex-1 flex-col items-center justify-center gap-6 px-6 py-8">
      <div className="w-full max-w-2xl text-center">
        <h1 className="mb-2 text-4xl font-bold text-slate-900">{t('startWelcome')}</h1>
        <p className="text-lg text-slate-600">{t('startHint')}</p>
      </div>

      <div className="w-full max-w-2xl space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,application/pdf,text/csv,.pdf"
          className="hidden"
          onChange={handleFileChange}
          disabled={isSubmitting}
        />

        <div className="relative">
          <textarea
            className="min-h-24 w-full resize-none rounded-lg border border-slate-300 bg-white pb-3 pl-14 pr-4 pt-3 text-base text-slate-900 placeholder-slate-400 shadow-sm transition focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            placeholder={t('startPlaceholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSubmitting}
          />

          <button
            type="button"
            aria-label={t('chatInputAttachLabel')}
            className="absolute left-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition hover:border-cyan-500 hover:text-cyan-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSubmitting}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {attachment && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="max-w-55 truncate font-medium">{attachment.name}</span>
                <button
                  type="button"
                  className="text-cyan-700 hover:text-cyan-800"
                  onClick={() => {
                    setAttachment(null);
                    if (fileInputRef.current) {
                      fileInputRef.current.value = '';
                    }
                  }}
                >
                  {t('commonRemove')}
                </button>
              </div>
            )}
          </div>

          <button
            className="rounded-lg bg-cyan-600 px-6 py-2 font-semibold text-white transition hover:bg-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleStartConversation}
            disabled={isSubmitting || (!input.trim() && !attachment)}
          >
            {isSubmitting ? t('startButtonBusy') : t('startButtonIdle')}
          </button>
        </div>
      </div>

      <p className="text-sm text-slate-500">{t('startFooterHint')}</p>
    </div>
  );
};

export default ChatPage;
