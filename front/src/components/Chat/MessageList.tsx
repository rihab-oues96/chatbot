import React from 'react';
import type { Message } from '../../types';

const API_BASE_URL = import.meta.env.VITE_API_URL as string;

const toAttachmentUrl = (url: string) => {
  if (!url) {
    return '';
  }

  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  const normalizedApiBase = API_BASE_URL.replace(/\/?api\/?$/, '');
  return `${normalizedApiBase}${url}`;
};

const formatFileSize = (size?: number) => {
  if (!size || size <= 0) {
    return '';
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const getFileExtension = (name: string) => {
  const extension = name.split('.').pop();
  if (!extension || extension === name) {
    return 'FILE';
  }

  return extension.toUpperCase();
};

const isReadableFileName = (name: string) => {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return false;
  }

  const nameWithoutExtension = trimmedName.replace(/\.[^/.]+$/, '');
  if (!/[\p{L}\p{N}]/u.test(nameWithoutExtension)) {
    return false;
  }

  const mojibakeCharCount = (nameWithoutExtension.match(/[\u00D8\u00D9\u00C2\u00C3\uFFFD]/g) || []).length;
  const mojibakeRatio = mojibakeCharCount / Math.max(nameWithoutExtension.length, 1);
  if (mojibakeCharCount >= 2 && mojibakeRatio > 0.25) {
    return false;
  }

  return true;
};

interface MessageListProps {
  messages: Message[];
  isPreparingReply: boolean;
}

export const MessageList: React.FC<MessageListProps> = ({ messages, isPreparingReply }) => {
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-slate-100 p-4 md:p-6">
      {messages.length === 0 && !isPreparingReply && (
        <div className="flex h-full items-center justify-center text-sm text-slate-500">
          <p>No messages yet. Start the conversation!</p>
        </div>
      )}

      {messages.map((message, index) => {
        const isUser = message.role === 'user';
        const userBubbleClass = 'rounded-br-md bg-cyan-600 text-white';
        const assistantBubbleClass = 'rounded-bl-md border border-slate-200 bg-white text-slate-800';
        const attachmentDisplayName = message.attachment
          ? isReadableFileName(message.attachment.originalName)
            ? message.attachment.originalName
            : `file-${index + 1}`
          : '';
        const attachmentSize = message.attachment ? formatFileSize(message.attachment.size) : '';
        const attachmentExtension = message.attachment ? getFileExtension(attachmentDisplayName) : '';

        return (
          <div key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                isUser
                  ? userBubbleClass
                  : assistantBubbleClass
              }`}
            >
              <p className="whitespace-pre-wrap wrap-break-word">{message.content}</p>
              {message.attachment && (
                <a
                  href={toAttachmentUrl(message.attachment.url)}
                  target="_blank"
                  rel="noreferrer"
                  className={`mt-2 flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs transition ${
                    isUser
                      ? 'border-slate-400 bg-white/80 text-slate-700 hover:bg-white/85'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      isUser ? 'bg-white/20 border border-slate-400' : 'bg-cyan-100 text-cyan-700'
                    }`}
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21.44 11.05l-8.49 8.49a6 6 0 0 1-8.49-8.49l8.49-8.48a4 4 0 0 1 5.66 5.65l-8.49 8.49a2 2 0 0 1-2.83-2.83l7.78-7.78" />
                    </svg>
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{attachmentDisplayName}</span>
                    <span className={`mt-0.5 block text-[11px] ${isUser ? 'text-stone-700' : 'text-slate-500'}`}>
                      {attachmentSize || 'Attachment'}
                    </span>
                  </span>

                  <span
                    className={`inline-flex shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      isUser ? 'bg-white/20 text-stone-700 border border-slate-400' : 'bg-white text-slate-600'
                    }`}
                  >
                    {attachmentExtension}
                  </span>
                </a>
              )}
              <span className={`mt-2 block text-[11px] ${isUser ? 'text-white/75' : 'text-slate-500'}`}>
                {new Date(message.createdAt).toLocaleTimeString()}
              </span>
            </div>
          </div>
        );
      })}

      {isPreparingReply && (
        <div className="flex justify-start">
          <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3">
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:120ms]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:240ms]" />
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
};
