import { messageModel } from '../models/Message';
import { ChatGPTAPI } from '../services/aiService';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_MESSAGES } from '../config/constants';
import { MessageAttachment } from '../types';
import { ingestionService } from './ingestionService';
import fs from 'fs/promises';
import { vectorStoreService } from './vectorStoreService';
import { chatModel } from '../models/Chat';

const aiApi = new ChatGPTAPI();
const DEFAULT_CHAT_TITLE = 'New Chat';
const VECTOR_DIMENSION_MISMATCH_PATTERN = /Vector dimension\s+\d+\s+does not match the dimension of the index\s+\d+/i;

const isReadableFileName = (name: string) => {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return false;
  }

  const nameWithoutExtension = trimmedName.replace(/\.[^/.]+$/, '');
  if (!/[\p{L}\p{N}]/u.test(nameWithoutExtension)) {
    return false;
  }

  const mojibakeCharCount = (nameWithoutExtension.match(/[\u00D8\u00D9\u00C2\u00C3\uFFFD]/g) || []).length;
  const mojibakeRatio = mojibakeCharCount / Math.max(nameWithoutExtension.length, 1);
  if (mojibakeCharCount >= 2 && mojibakeRatio > 0.25) {
    return false;
  }

  return true;
};

const buildTitleFromFirstMessage = (content: string, attachment?: MessageAttachment): string => {
  const normalizedContent = content.replace(/\s+/g, ' ').trim();

  if (normalizedContent) {
    return normalizedContent.length > 60
      ? `${normalizedContent.slice(0, 57).trimEnd()}...`
      : normalizedContent;
  }

  if (attachment?.originalName) {
    const nameWithoutExtension = attachment.originalName.replace(/\.[^/.]+$/, '').trim();
    const fallback = nameWithoutExtension || attachment.originalName;
    return `File: ${fallback}`.slice(0, 60).trimEnd();
  }

  return DEFAULT_CHAT_TITLE;
};

const isDefaultChatTitle = (title: string): boolean => {
  const normalized = title.trim().toLowerCase();
  return normalized === '' || normalized === 'new chat' || normalized === 'new conversation' || normalized === 'untitled';
};

export const messageService = {
  sendMessage: async (chatId: string, userId: string, content: string, attachment?: MessageAttachment) => {
    const previousMessages = await messageModel.findByChatId(chatId);
    const nextMessageIndex = previousMessages.length + 1;

    const normalizedAttachment = attachment
      ? {
          ...attachment,
          originalName: isReadableFileName(attachment.originalName)
            ? attachment.originalName
            : `file-${nextMessageIndex}`,
        }
      : undefined;

    const promptContent = content || (normalizedAttachment ? `User uploaded file: ${normalizedAttachment.originalName}` : '');

    const userMessageData = normalizedAttachment
      ? {
          chatId,
          userId,
          content: promptContent,
          role: 'user' as const,
          attachment: normalizedAttachment,
        }
      : {
          chatId,
          userId,
          content: promptContent,
          role: 'user' as const,
        };

    // Save user message
    const userMessage = await messageModel.create(userMessageData);

    const currentChat = await chatModel.findById(chatId);
    if (currentChat && currentChat.userId === userId && isDefaultChatTitle(currentChat.title)) {
      const userMessageCount = previousMessages.filter((message) => message.role === 'user').length + 1;
      if (userMessageCount === 1) {
        const firstMessageTitle = buildTitleFromFirstMessage(promptContent, normalizedAttachment);
        if (firstMessageTitle && firstMessageTitle !== currentChat.title) {
          await chatModel.update(chatId, { title: firstMessageTitle });
        }
      }
    }

    let ingestedFile;
    if (normalizedAttachment) {
      try {
        ingestedFile = await ingestionService.queueFile({
          chatId,
          userId,
          messageId: userMessage.id,
          attachment: normalizedAttachment,
        });
      } catch (error) {
        try {
          await fs.unlink(normalizedAttachment.path);
        } catch {
          // Ignore cleanup failures; the original error is more important.
        }
        await messageModel.delete(userMessage.id);
        throw error;
      }
    }

    if (normalizedAttachment && ingestedFile) {
      if (!vectorStoreService.isEnabled()) {
        const status = vectorStoreService.getStatus();
        const reason = status.disabledReason || 'Vector store is disabled for this session';
        const failedRecord = await ingestionService.markFailed(ingestedFile.id, reason);
        if (failedRecord) {
          ingestedFile = failedRecord;
        }
        console.warn(`[Message Service] Skipping vector indexing for file ${ingestedFile.id}: ${reason}`);
      } else {
        try {
          const processingRecord = await ingestionService.markProcessing(ingestedFile.id);
          if (processingRecord) {
            ingestedFile = processingRecord;
          }

          const extractedText = await vectorStoreService.extractText(
            normalizedAttachment.path,
            normalizedAttachment.mimeType
          );

          console.log('EXTRACTED TEXT PREVIEW:', extractedText.slice(0, 300));

          const result = await vectorStoreService.indexDocument({
            chatId,
            messageId: userMessage.id,
            fileId: ingestedFile.id,
            userId,
            originalName: normalizedAttachment.originalName,
            text: extractedText,
          });

          const indexedRecord = await ingestionService.markIndexed(ingestedFile.id, {
            vectorStoreId: result.vectorStoreId,
            chunkCount: result.chunkCount,
          });
          if (indexedRecord) {
            ingestedFile = indexedRecord;
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to index uploaded file';
          const failedRecord = await ingestionService.markFailed(ingestedFile.id, message);
          if (failedRecord) {
            ingestedFile = failedRecord;
          }
          console.error(`[Message Service] Failed to index file ${ingestedFile.id}: ${message}`);
        }
      }
    }

    // Get AI response
    let aiResponse = '';
    let contextChunks: string[] = [];

    try {
      contextChunks = await vectorStoreService.queryRelevantChunks({
        chatId,
        query: promptContent,
      });

      console.log(
        `[Message Service] Retrieval Debug chatId=${chatId} queryPreview=${JSON.stringify(
          promptContent.slice(0, 120)
        )} chunkCount=${contextChunks.length}`
      );

      if (contextChunks.length > 0) {
        console.log(
          `[Message Service] Retrieval Debug firstChunkPreview=${JSON.stringify(
            contextChunks[0].slice(0, 200)
          )}`
        );
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('[Message Service] Retrieval Error:', errorMessage);
      console.error('[Message Service] Full Retrieval Error:', error);

      if (VECTOR_DIMENSION_MISMATCH_PATTERN.test(errorMessage)) {
        vectorStoreService.disableForSession(`Validation failed: ${errorMessage}`);
      }
    }

    try {
      aiResponse = await aiApi.chat(promptContent, contextChunks);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('[Message Service] AI Response Error:', errorMessage);
      console.error('[Message Service] Full Error:', error);

      aiResponse = 'Sorry, I encountered an error. Please try again.';
    }

    // Save assistant message
    const assistantMessage = await messageModel.create({
      chatId,
      userId,
      content: aiResponse,
      role: 'assistant',
    });

    return { userMessage, assistantMessage, ingestedFile };
  },

  getChatMessages: async (chatId: string) => {
    return await messageModel.findByChatId(chatId);
  },

  deleteMessage: async (messageId: string) => {
    const message = await messageModel.findById(messageId);
    if (!message) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.MESSAGE_NOT_FOUND);
    }

    if (message.attachment) {
      const ingestedFile = await ingestionService.deleteByMessageId(messageId, message.attachment.path);
      if (ingestedFile) {
        await vectorStoreService.deleteByFileId({
          chatId: ingestedFile.chatId,
          fileId: ingestedFile.id,
          chunkCount: ingestedFile.chunkCount,
        });
      }
    }

    const success = await messageModel.delete(messageId);
    if (!success) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.MESSAGE_NOT_FOUND);
    }
    return { success: true };
  },
};
