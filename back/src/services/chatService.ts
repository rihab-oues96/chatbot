import { chatModel } from '../models/Chat';
import { messageModel } from '../models/Message';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_MESSAGES } from '../config/constants';
import { ingestionService } from './ingestionService';
import { vectorStoreService } from './vectorStoreService';

export const chatService = {
  createChat: async (userId: string, title: string) => {
    return await chatModel.create(userId, title);
  },

  getUserChats: async (userId: string) => {
    return await chatModel.findByUserId(userId);
  },

  getChat: async (chatId: string) => {
    const chat = await chatModel.findById(chatId);
    if (!chat) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.CHAT_NOT_FOUND);
    }
    return chat;
  },

  updateChat: async (chatId: string, updates: { title?: string }) => {
    const chat = await chatModel.update(chatId, updates);
    if (!chat) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.CHAT_NOT_FOUND);
    }
    return chat;
  },

  deleteChat: async (chatId: string) => {
    const chat = await chatModel.findById(chatId);
    if (!chat) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.CHAT_NOT_FOUND);
    }

    const files = await ingestionService.deleteByChatId(chatId);
    for (const file of files) {
      await vectorStoreService.deleteByFileId({
        chatId: file.chatId,
        fileId: file.id,
        chunkCount: file.chunkCount,
      });
    }
    await messageModel.deleteByChatId(chatId);
    await chatModel.delete(chatId);
    return { success: true };
  },
};
