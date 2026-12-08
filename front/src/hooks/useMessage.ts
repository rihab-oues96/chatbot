import { useCallback, useState } from 'react';
import * as messageService from '../services/messageService';
import type { Message, MessageFeedback } from '../types';
import { useNotification } from './useNotification';
import { useTranslation } from './useTranslation';

const messagesCache = new Map<string, Message[]>();
const messagesRequestCache = new Map<string, Promise<Message[]>>();

export const useMessage = () => {
  const { showSuccess, showError } = useNotification();
  const { t } = useTranslation();
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isFetchingMessages, setIsFetchingMessages] = useState(false);
  const [isPreparingReply, setIsPreparingReply] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMessages = useCallback(async (chatId: string, forceRefresh = false) => {
    setActiveChatId(chatId);

    if (!forceRefresh) {
      const cachedMessages = messagesCache.get(chatId);
      
      if (cachedMessages) {
        setMessages(cachedMessages);
        return;
      }

      const inFlightRequest = messagesRequestCache.get(chatId);
      if (inFlightRequest) {
        const sharedMessages = await inFlightRequest;
        setMessages(sharedMessages);
        return;
      }
    }

    setIsFetchingMessages(true);
    setError(null);

    try {
      const request = messageService.messageService.getChatMessages(chatId);
      messagesRequestCache.set(chatId, request);
      const result = await request;
      messagesCache.set(chatId, result);
      setMessages(result);
    } catch (messageError) {
      const message = messageError instanceof Error ? messageError.message : t('errFetchMessages');
      setError(message);
      showError(message);
    } finally {
      messagesRequestCache.delete(chatId);
      setIsFetchingMessages(false);
    }
  }, [showError, t]);

  const sendMessage = useCallback(async (chatId: string, content: string, attachment?: File) => {
    setIsPreparingReply(true);
    setError(null);

    const optimisticContent = content.trim() || (attachment ? `Uploaded file: ${attachment.name}` : content);

    const optimisticUserMessage: Message = {
      id: `temp-${Date.now()}`,
      chatId,
      userId: '',
      content: optimisticContent,
      role: 'user',
      attachment: attachment
        ? {
            originalName: attachment.name,
            mimeType: attachment.type || 'application/octet-stream',
            size: attachment.size,
            path: '',
            url: '',
          }
        : undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    setMessages((prevMessages) => [...prevMessages, optimisticUserMessage]);

    try {
      const result = await messageService.messageService.sendMessage(chatId, content, attachment);
      setActiveChatId(chatId);
      setMessages((prevMessages) => {
        const nextMessages = [
          ...prevMessages.filter((message) => message.id !== optimisticUserMessage.id),
          result.userMessage,
          result.assistantMessage,
        ];
        messagesCache.set(chatId, nextMessages);
        return nextMessages;
      });
      if (attachment) {
        showSuccess(t('notifUploadSuccess'));
      }

      window.dispatchEvent(new CustomEvent('chat-updated', { detail: { chatId } }));
    } catch (messageError) {
      const message = messageError instanceof Error ? messageError.message : t('errSendMessage');
      setMessages((prevMessages) => {
        const nextMessages = prevMessages.filter((existingMessage) => existingMessage.id !== optimisticUserMessage.id);
        messagesCache.set(chatId, nextMessages);
        return nextMessages;
      });
      setError(message);
      showError(message);
      throw messageError;
    } finally {
      setIsPreparingReply(false);
    }
  }, [showSuccess, showError, t]);

  const deleteMessage = useCallback(async (messageId: string) => {
    try {
      await messageService.messageService.deleteMessage(messageId);
      setMessages((prevMessages) => {
        const nextMessages = prevMessages.filter((message) => message.id !== messageId);
        if (activeChatId) {
          messagesCache.set(activeChatId, nextMessages);
        }
        return nextMessages;
      });
      showSuccess(t('notifMessageDeleted'));
    } catch (messageError) {
      const message = messageError instanceof Error ? messageError.message : t('errDeleteMessage');
      setError(message);
      showError(message);
      throw messageError;
    }
  }, [activeChatId, showSuccess, showError, t]);

  // Optimistic: the thumb flips immediately and reverts if the request fails.
  const setFeedback = useCallback(async (messageId: string, value: MessageFeedback | null) => {
    const apply = (next: MessageFeedback | undefined) => {
      setMessages((prevMessages) => {
        const nextMessages = prevMessages.map((message) =>
          message.id === messageId ? { ...message, feedback: next } : message,
        );
        if (activeChatId) {
          messagesCache.set(activeChatId, nextMessages);
        }
        return nextMessages;
      });
    };

    const previous = messages.find((message) => message.id === messageId)?.feedback;
    apply(value ?? undefined);

    try {
      await messageService.messageService.setFeedback(messageId, value);
    } catch (feedbackError) {
      apply(previous);
      showError(feedbackError instanceof Error ? feedbackError.message : t('errFeedback'));
    }
  }, [activeChatId, messages, showError, t]);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  return {
    messages,
    loading: isFetchingMessages || isPreparingReply,
    isFetchingMessages,
    isPreparingReply,
    error,
    fetchMessages,
    sendMessage,
    deleteMessage,
    setFeedback,
    clearMessages,
  };
};
