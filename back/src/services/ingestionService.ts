import fs from 'fs/promises';
import { ingestedFileModel } from '../models/IngestedFile';
import { MessageAttachment } from '../types';

const removeStoredFile = async (filePath: string): Promise<void> => {
  try {
    await fs.unlink(filePath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      throw error;
    }
  }
};

export const ingestionService = {
  queueFile: async (params: {
    chatId: string;
    userId: string;
    messageId: string;
    attachment: MessageAttachment;
  }) => {
    return await ingestedFileModel.create({
      chatId: params.chatId,
      userId: params.userId,
      messageId: params.messageId,
      originalName: params.attachment.originalName,
      mimeType: params.attachment.mimeType,
      size: params.attachment.size,
      storagePath: params.attachment.path,
      storageUrl: params.attachment.url,
      status: 'queued',
    });
  },

  markProcessing: async (id: string) => {
    return await ingestedFileModel.updateStatus(id, { status: 'processing' });
  },

  markIndexed: async (id: string, updates: { vectorStoreId?: string; chunkCount?: number } = {}) => {
    return await ingestedFileModel.updateStatus(id, {
      status: 'indexed',
      vectorStoreId: updates.vectorStoreId,
      chunkCount: updates.chunkCount,
      errorMessage: undefined,
    });
  },

  markFailed: async (id: string, errorMessage: string) => {
    return await ingestedFileModel.updateStatus(id, {
      status: 'failed',
      errorMessage,
    });
  },

  getQueuedFiles: async () => {
    return await ingestedFileModel.findQueued();
  },

  deleteByMessageId: async (messageId: string, fallbackPath?: string) => {
    const file = await ingestedFileModel.findByMessageId(messageId);
    if (file) {
      await removeStoredFile(file.storagePath);
      await ingestedFileModel.deleteOne(file.id);
      return file;
    }

    if (fallbackPath) {
      await removeStoredFile(fallbackPath);
    }

    return undefined;
  },

  deleteByChatId: async (chatId: string) => {
    const files = await ingestedFileModel.findByChatId(chatId);
    for (const file of files) {
      await removeStoredFile(file.storagePath);
      await ingestedFileModel.deleteOne(file.id);
    }

    return files;
  },
};