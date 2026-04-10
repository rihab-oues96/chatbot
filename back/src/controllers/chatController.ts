import { Request, Response } from 'express';
import { chatService } from '../services/chatService';
import { asyncHandler } from '../middleware/errorHandler';
import { HTTP_STATUS, SUCCESS_MESSAGES } from '../config/constants';

export const chatController = {
  createChat: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { title } = req.body;
    const chat = await chatService.createChat(userId, title || 'New Chat');
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: SUCCESS_MESSAGES.CHAT_CREATED,
      data: chat,
    });
  }),

  getUserChats: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const chats = await chatService.getUserChats(userId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: chats,
    });
  }),

  getChat: asyncHandler(async (req: Request, res: Response) => {
    const { chatId } = req.params;
    const chat = await chatService.getChat(chatId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: chat,
    });
  }),

  updateChat: asyncHandler(async (req: Request, res: Response) => {
    const { chatId } = req.params;
    const { title } = req.body;
    const chat = await chatService.updateChat(chatId, { title });
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: chat,
    });
  }),

  deleteChat: asyncHandler(async (req: Request, res: Response) => {
    const { chatId } = req.params;
    const result = await chatService.deleteChat(chatId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Chat deleted successfully',
      data: result,
    });
  }),
};
