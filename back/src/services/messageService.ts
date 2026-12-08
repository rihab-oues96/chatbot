import { messageModel } from '../models/Message';
import { ChatGPTAPI } from '../services/aiService';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_MESSAGES } from '../config/constants';
import { MessageAttachment, MessageFeedback, MessageSource, UserRole } from '../types';
import { settingsService } from './settingsService';
import { ingestedFileModel } from '../models/IngestedFile';
import { KNOWLEDGE_BASE_NAMESPACE } from '../config/attachments';
import { ingestionService } from './ingestionService';
import fs from 'fs/promises';
import { vectorStoreService, RetrievalMatch } from './vectorStoreService';
import { chatModel } from '../models/Chat';

const aiApi = new ChatGPTAPI();
const DEFAULT_CHAT_TITLE = 'New Chat';
const ATTACHMENT_ONLY_PLACEHOLDER = 'Attachment uploaded';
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
    const settings = await settingsService.get();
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

    const promptContent = content || (normalizedAttachment ? ATTACHMENT_ONLY_PLACEHOLDER : '');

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
            chunkSize: settings.chunkSize,
            chunkOverlap: settings.chunkOverlap,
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
    let matches: RetrievalMatch[] = [];
    let failed = false;
    let promptTokens: number | undefined;
    let completionTokens: number | undefined;
    const startedAt = Date.now();

    try {
      matches = await vectorStoreService.queryMatches({
        chatId,
        query: promptContent,
        topK: settings.topK,
      });

      console.log(
        `[Message Service] Retrieval Debug chatId=${chatId} queryPreview=${JSON.stringify(
          promptContent.slice(0, 120)
        )} chunkCount=${matches.length}`
      );

      if (matches.length > 0) {
        console.log(
          `[Message Service] Retrieval Debug firstChunkPreview=${JSON.stringify(
            matches[0].text.slice(0, 200)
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

    const noContext = matches.length === 0;

    if (noContext && settings.fallbackMessage) {
      // Nothing to ground an answer on: reply with the configured message
      // instead of spending a model call.
      aiResponse = settings.fallbackMessage;
    } else {
      try {
        const result = await aiApi.chat(
          promptContent,
          matches.map((match) => match.text),
          {
            systemPrompt: settings.systemPrompt,
            temperature: settings.temperature,
            model: settings.chatModel || undefined,
          }
        );
        aiResponse = result.text;
        promptTokens = result.promptTokens;
        completionTokens = result.completionTokens;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error('[Message Service] AI Response Error:', errorMessage);
        console.error('[Message Service] Full Error:', error);

        failed = true;
        aiResponse = 'Sorry, I encountered an error. Please try again.';
      }
    }

    // One citation per file, in order of relevance.
    const sources: MessageSource[] = [];
    if (!failed) {
      for (const match of matches) {
        if (match.fileId && !sources.some((source) => source.fileId === match.fileId)) {
          sources.push({
            fileId: match.fileId,
            fileName: match.fileName || 'Document',
            scope: match.scope,
          });
        }
      }
    }

    // Save assistant message
    const assistantMessage = await messageModel.create({
      chatId,
      userId,
      content: aiResponse,
      role: 'assistant',
      ...(sources.length ? { sources } : {}),
      meta: {
        question: promptContent.slice(0, 2000),
        chunkCount: matches.length,
        topScore: matches[0]?.score,
        responseTimeMs: Date.now() - startedAt,
        promptTokens,
        completionTokens,
        failed,
        noContext,
      },
    });

    return { userMessage, assistantMessage, ingestedFile };
  },

  // Throws 429 when the user has used up today's allowance. Admins are exempt.
  assertWithinDailyLimits: async (userId: string, role: UserRole, hasAttachment: boolean) => {
    if (role === 'admin') {
      return;
    }

    const settings = await settingsService.get();
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    if (settings.dailyMessageLimit > 0) {
      const sent = await messageModel.countUserMessagesSince(userId, startOfDay);
      if (sent >= settings.dailyMessageLimit) {
        throw new AppError(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          `You have reached today's limit of ${settings.dailyMessageLimit} messages. Please try again tomorrow.`
        );
      }
    }

    if (hasAttachment && settings.dailyUploadLimit > 0) {
      const uploaded = await ingestedFileModel.countUploadsSince(userId, startOfDay, KNOWLEDGE_BASE_NAMESPACE);
      if (uploaded >= settings.dailyUploadLimit) {
        throw new AppError(
          HTTP_STATUS.TOO_MANY_REQUESTS,
          `You have reached today's limit of ${settings.dailyUploadLimit} file uploads. Please try again tomorrow.`
        );
      }
    }
  },

  setFeedback: async (messageId: string, userId: string, feedback: MessageFeedback | null) => {
    const message = await messageModel.findById(messageId).catch(() => undefined);
    if (!message || message.userId !== userId || message.role !== 'assistant') {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.MESSAGE_NOT_FOUND);
    }

    const updated = await messageModel.setFeedback(messageId, feedback);
    if (!updated) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.MESSAGE_NOT_FOUND);
    }
    return updated;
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
