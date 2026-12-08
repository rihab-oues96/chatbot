import React, { useEffect } from "react";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { useMessage } from "../../hooks/useMessage.ts";
import { useTranslation } from '../../hooks/useTranslation';
import { chatService } from '../../services/chatService';

interface ChatWindowProps {
  chatId: string | null;
}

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

const ChatPageSkeleton: React.FC = () => {
  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-slate-100 p-4 md:p-5">
      <div className="h-10 w-[58%] animate-pulse rounded-xl bg-slate-200" />
      <div className="ml-auto h-11 w-[44%] animate-pulse rounded-xl bg-slate-200" />
      <div className="h-9 w-[62%] animate-pulse rounded-xl bg-slate-200" />
      <div className="ml-auto h-12 w-[38%] animate-pulse rounded-xl bg-slate-200" />
    </div>
  );
};

export const ChatWindow: React.FC<ChatWindowProps> = ({ chatId }) => {
  const { t } = useTranslation();
  const {
    messages,
    isFetchingMessages,
    isPreparingReply,
    fetchMessages,
    sendMessage,
    setFeedback,
  } = useMessage();
  const renamedChatsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId);
    }
  }, [chatId, fetchMessages]);

  const handleSendMessage = async (content: string, attachment?: File) => {
    if (chatId) {
      await sendMessage(chatId, content, attachment);

      if (renamedChatsRef.current.has(chatId)) {
        return;
      }

      try {
        const chat = await chatService.getChat(chatId);
        if (!chat || !isDefaultTitle(chat.title)) {
          return;
        }

        const firstMessageTitle = buildTitleFromFirstMessage(content, attachment);
        if (!firstMessageTitle || isDefaultTitle(firstMessageTitle)) {
          return;
        }

        await chatService.updateChat(chatId, firstMessageTitle);
        renamedChatsRef.current.add(chatId);
        window.dispatchEvent(new CustomEvent('chat-updated', { detail: { chatId } }));
      } catch {
        // Ignore fallback rename failures and keep chat flow uninterrupted.
      }
    }
  };

  if (!chatId) {
    return (
      <div className="flex h-full flex-1 items-center justify-center bg-linear-to-br from-slate-800 via-sky-900 to-cyan-800 p-6">
        <div className="text-center text-white">
          <h2 className="text-3xl font-bold">{t('chatWelcome')}</h2>
          <p className="mt-3 text-base text-white/85">
            {t('chatWelcomeHint')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden">
      {isFetchingMessages ? (
        <ChatPageSkeleton />
      ) : (
        <MessageList messages={messages} isPreparingReply={isPreparingReply} onFeedback={setFeedback} />
      )}
      <MessageInput
        onSendMessage={handleSendMessage}
        loading={isPreparingReply || isFetchingMessages}
      />
    </div>
  );
};
