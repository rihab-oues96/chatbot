import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Sidebar } from '../../components/Sidebar/Sidebar';
import { Header } from '../../components/Common/Header';
import { useAuth } from '../../hooks/useAuth';
import { useChat } from '../../hooks/useChat';
import { useTranslation } from '../../hooks/useTranslation';

const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { logout } = useAuth();
  const { t } = useTranslation();
  const { chats, fetchChats, deleteChat, createChat, updateChat, loading } = useChat();
  const currentConversationTitle = id
    ? chats.find((chat) => chat.id === id)?.title || t('fallbackConversation')
    : t('fallbackChat');

  useEffect(() => {
    void fetchChats(true);
  }, [fetchChats]);

  useEffect(() => {
    const handleChatUpdated = () => {
      void fetchChats(true);
    };

    window.addEventListener('chat-updated', handleChatUpdated);
    return () => {
      window.removeEventListener('chat-updated', handleChatUpdated);
    };
  }, [fetchChats]);

  const handleCreateChat = async () => {
    const newChat = await createChat();
    if (newChat) {
      navigate(`/chat/${newChat.id}`);
    }
  };

  const handleSelectChat = (chatId: string) => {
    navigate(`/chat/${chatId}`);
  };

  const handleUpdateChat = async (chatId: string, title: string) => {
    await updateChat(chatId, title);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      <Sidebar
        onSelectChat={handleSelectChat}
        onCreateChat={handleCreateChat}
        onLogout={logout}
        selectedChatId={id || null}
        chats={chats}
        onUpdateChat={handleUpdateChat}
        onDeleteChat={deleteChat}
        loading={loading}
      />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Header title={currentConversationTitle} />
        <div className="flex min-h-0 flex-1 overflow-hidden">{children}</div>
      </main>
    </div>
  );
};

export default MainLayout;
