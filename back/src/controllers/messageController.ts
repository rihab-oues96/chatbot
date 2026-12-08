import { Request, Response } from 'express';
import fs from 'fs/promises';
import { messageService } from '../services/messageService';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { HTTP_STATUS, SUCCESS_MESSAGES } from '../config/constants';

export const messageController = {
  sendMessage: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { chatId, content } = req.body;

    if (!chatId) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'chatId is required');
    }

    const textContent = typeof content === 'string' ? content.trim() : '';
    const uploadedFile = req.file;

    if (!textContent && !uploadedFile) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'Message content or attachment is required');
    }

    try {
      await messageService.assertWithinDailyLimits(userId, req.user!.role, Boolean(uploadedFile));
    } catch (error) {
      // The upload is already on disk by the time the limit is checked.
      if (uploadedFile) {
        await fs.rm(uploadedFile.path, { force: true });
      }
      throw error;
    }

    const attachment = uploadedFile
      ? {
          originalName: uploadedFile.originalname,
          mimeType: uploadedFile.mimetype,
          size: uploadedFile.size,
          path: uploadedFile.path,
          url: `/uploads/messages/${uploadedFile.filename}`,
        }
      : undefined;

    const result = await messageService.sendMessage(chatId, userId, textContent, attachment);
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: SUCCESS_MESSAGES.MESSAGE_SENT,
      data: result,
    });
  }),

  getChatMessages: asyncHandler(async (req: Request, res: Response) => {
    const { chatId } = req.params;
    const messages = await messageService.getChatMessages(chatId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: messages,
    });
  }),

  setFeedback: asyncHandler(async (req: Request, res: Response) => {
    const { value } = req.body ?? {};
    if (value !== 'up' && value !== 'down' && value !== null) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'Feedback must be "up", "down" or null');
    }

    const message = await messageService.setFeedback(req.params.messageId, req.userId!, value);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: message,
    });
  }),

  deleteMessage: asyncHandler(async (req: Request, res: Response) => {
    const { messageId } = req.params;
    const result = await messageService.deleteMessage(messageId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Message deleted successfully',
      data: result,
    });
  }),
};
