import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChatWindow } from '../../components/Chat/ChatWindow';
import { useChat } from '../../hooks/useChat';

const ChatDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { chats } = useChat();

  useEffect(() => {
    if (id && !id.includes('undefined')) {
      // Verify the chat exists, if not navigate to /chat
      const chatExists = chats.some((chat) => chat.id === id);
      if (chats.length > 0 && !chatExists) {
        navigate('/chat');
      }
    }
  }, [id, chats, navigate]);

  return <ChatWindow chatId={id || null} />;
};

export default ChatDetailsPage;