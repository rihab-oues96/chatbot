import apiClient from './api';
 
export const messageService = {
  sendMessage: async (chatId: string, content: string, attachment?: File) => {
    if (attachment) {
      const payload = new FormData();
      payload.append('chatId', chatId);
      payload.append('content', content);
      payload.append('attachment', attachment);

      const response = await apiClient.post('/messages', payload, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data.data;
    }

    const response = await apiClient.post('/messages', {
      chatId,
      content,
    });
    return response.data.data;
  },

  getChatMessages: async (chatId: string) => {
    const response = await apiClient.get(`/messages/${chatId}`);
    return response.data.data;
  },

  setFeedback: async (messageId: string, value: 'up' | 'down' | null) => {
    const response = await apiClient.put(`/messages/${messageId}/feedback`, { value });
    return response.data.data;
  },

  deleteMessage: async (messageId: string) => {
    const response = await apiClient.delete(`/messages/${messageId}`);
    return response.data.success;
  },
};
