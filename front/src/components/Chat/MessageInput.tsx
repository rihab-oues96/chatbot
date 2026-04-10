import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';

interface MessageInputProps {
  onSendMessage: (message: string, attachment?: File) => void;
  loading: boolean;
}

export const MessageInput: React.FC<MessageInputProps> = ({ onSendMessage, loading }) => {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasInput = Boolean(message.trim() || attachment);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!loading) {
      const frame = requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });

      return () => cancelAnimationFrame(frame);
    }
  }, [loading]);

  const handleSend = () => {
    if (message.trim() || attachment) {
      onSendMessage(message.trim(), attachment ?? undefined);
      setMessage('');
      setAttachment(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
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
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-slate-200 bg-white p-4 md:p-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,application/pdf,text/csv,.pdf"
        className="hidden"
        onChange={handleFileChange}
        disabled={loading}
      />
      {attachment && (
        <div className="mb-2 w-fit max-w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <div className="max-w-85 truncate font-medium">{attachment.name}</div>
          <button
            type="button"
            onClick={() => {
              setAttachment(null);
              if (fileInputRef.current) {
                fileInputRef.current.value = '';
              }
            }}
            className="mt-1 text-cyan-700 hover:text-cyan-800"
          >
            {t('commonRemove')}
          </button>
        </div>
      )}
      <div className="relative">
        <textarea
          ref={textareaRef}
          autoFocus
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('chatInputPlaceholder')}
          disabled={loading}
          rows={3}
          className="min-h-15 w-full resize-none rounded-xl border border-slate-300 bg-white px-12 py-3.75 text-sm leading-5 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 disabled:cursor-not-allowed"
        />
        <button
          type="button"
          aria-label={t('chatInputAttachLabel')}
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          className="absolute left-2 top-1/4 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition hover:border-cyan-500 hover:text-cyan-600 disabled:cursor-not-allowed cursor-pointer"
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
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
        </button>
        <button
          onClick={handleSend}
          disabled={loading || !hasInput}
          className={`absolute right-4 top-1/3 -translate-y-1/2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition cursor-pointer ${
            !hasInput
              ? 'bg-slate-300 disabled:cursor-not-allowed'
              : 'bg-cyan-600 hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-600'
          }`}
        >
          {t('commonSend')}
        </button>
      </div>
    </div>
  );
};
