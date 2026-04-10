import apiClient from './api';
 
export const chatService = {
  createChat: async (title: string = 'New Chat') => {
    const response = await apiClient.post('/chats', { title });
    return response.data.data;
  },

  getUserChats: async () => {
    const response = await apiClient.get('/chats');
    return response.data.data;
  },

  getChat: async (chatId: string) => {
    const response = await apiClient.get(`/chats/${chatId}`);
    return response.data.data;
  },

  updateChat: async (chatId: string, title: string) => {
    const response = await apiClient.put(`/chats/${chatId}`, { title });
    return response.data.data;
  },

  deleteChat: async (chatId: string) => {
    const response = await apiClient.delete(`/chats/${chatId}`);
    return response.data.success;
  },
};
