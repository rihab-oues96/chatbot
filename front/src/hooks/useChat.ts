import { useCallback, useState } from 'react';
import * as chatService from '../services/chatService';
import type { Chat } from '../types';
import { useNotification } from './useNotification';
import { useTranslation } from './useTranslation';

let cachedChats: Chat[] | null = null;
let chatsRequest: Promise<Chat[]> | null = null;

export const useChat = () => {
  const { showSuccess, showError } = useNotification();
  const { t } = useTranslation();
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChat, setCurrentChat] = useState<Chat | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchChats = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh && cachedChats) {
      setChats(cachedChats);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (!forceRefresh && chatsRequest) {
        const sharedResult = await chatsRequest;
        setChats(sharedResult);
        return;
      }

      chatsRequest = chatService.chatService.getUserChats();
      const result = await chatsRequest;
      cachedChats = result;
      setChats(result);
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : t('errFetchChats');
      setError(message);
      showError(message);
    } finally {
      chatsRequest = null;
      setLoading(false);
    }
  }, [showError, t]);

  const createChat = useCallback(async (title?: string) => {
    setLoading(true);
    setError(null);

    try {
      const result = await chatService.chatService.createChat(title);
      setChats((prevChats) => [...prevChats, result]);
      cachedChats = cachedChats ? [...cachedChats, result] : [result];
      setCurrentChat(result);
      showSuccess(t('notifChatCreated'));
      return result;
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : t('errCreateChat');
      setError(message);
      showError(message);
      throw chatError;
    } finally {
      setLoading(false);
    }
  }, [showSuccess, showError, t]);

  const updateChat = useCallback(async (chatId: string, title: string) => {
    setError(null);

    try {
      const result = await chatService.chatService.updateChat(chatId, title);
      setChats((prevChats) => prevChats.map((chat) => (chat.id === result.id ? result : chat)));
      cachedChats = cachedChats?.map((chat) => (chat.id === result.id ? result : chat)) ?? null;
      setCurrentChat((prevCurrentChat) =>
        prevCurrentChat?.id === result.id ? result : prevCurrentChat,
      );
      showSuccess(t('notifChatUpdated'));
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : t('errUpdateChat');
      setError(message);
      showError(message);
      throw chatError;
    }
  }, [showSuccess, showError, t]);

  const deleteChat = useCallback(async (chatId: string) => {
    setLoading(true);
    setError(null);

    try {
      await chatService.chatService.deleteChat(chatId);
      setChats((prevChats) => prevChats.filter((chat) => chat.id !== chatId));
      cachedChats = cachedChats?.filter((chat) => chat.id !== chatId) ?? null;
      setCurrentChat((prevCurrentChat) => (prevCurrentChat?.id === chatId ? null : prevCurrentChat));
      showSuccess(t('notifChatDeleted'));
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : t('errDeleteChat');
      setError(message);
      showError(message);
      throw chatError;
    } finally {
      setLoading(false);
    }
  }, [showSuccess, showError, t]);

  return {
    chats,
    currentChat,
    loading,
    error,
    fetchChats,
    createChat,
    setCurrentChat,
    updateChat,
    deleteChat,
  };
};
