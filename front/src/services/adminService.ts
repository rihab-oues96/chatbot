import apiClient from './api';
import type { AdminChat, AdminQuestion, AdminTranscript, KnowledgeFile, Paged } from '../types';

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

export const adminService = {
  // Knowledge base
  listFiles: async (): Promise<KnowledgeFile[]> => (await apiClient.get('/admin/files')).data.data,

  uploadFiles: async (files: File[], category?: string): Promise<KnowledgeFile[]> => {
    const payload = new FormData();
    if (category) {
      payload.append('category', category);
    }
    files.forEach((file) => payload.append('files', file));
    return (await apiClient.post('/admin/files', payload, multipart)).data.data;
  },

  addTextSource: async (title: string, content: string, category?: string): Promise<KnowledgeFile> =>
    (await apiClient.post('/admin/sources/text', { title, content, category })).data.data,

  addUrlSource: async (url: string, category?: string): Promise<KnowledgeFile> =>
    (await apiClient.post('/admin/sources/url', { url, category })).data.data,

  updateFile: async (fileId: string, patch: { enabled?: boolean; category?: string }): Promise<KnowledgeFile> =>
    (await apiClient.patch(`/admin/files/${fileId}`, patch)).data.data,

  replaceFile: async (fileId: string, file: File): Promise<KnowledgeFile> => {
    const payload = new FormData();
    payload.append('file', file);
    return (await apiClient.post(`/admin/files/${fileId}/replace`, payload, multipart)).data.data;
  },

  getFileText: async (
    fileId: string,
  ): Promise<{ text: string; totalChars: number; truncated: boolean; unavailable?: boolean }> =>
    (await apiClient.get(`/admin/files/${fileId}/text`)).data.data,

  reprocessFile: async (fileId: string): Promise<KnowledgeFile> =>
    (await apiClient.post(`/admin/files/${fileId}/reprocess`)).data.data,

  deleteFile: async (fileId: string): Promise<void> => {
    await apiClient.delete(`/admin/files/${fileId}`);
  },

  // Questions the system could not answer
  listQuestions: async (page: number): Promise<Paged<AdminQuestion>> =>
    (await apiClient.get('/admin/questions', { params: { page } })).data.data,

  markQuestionReviewed: async (messageId: string): Promise<void> => {
    await apiClient.post(`/admin/questions/${messageId}/reviewed`);
  },

  // Conversations
  listChats: async (search: string, page: number): Promise<Paged<AdminChat>> =>
    (await apiClient.get('/admin/chats', { params: { search: search || undefined, page } })).data.data,

  getTranscript: async (chatId: string): Promise<AdminTranscript> =>
    (await apiClient.get(`/admin/chats/${chatId}`)).data.data,
};
