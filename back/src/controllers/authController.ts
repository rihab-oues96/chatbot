import { Request, Response } from 'express';
import { authService } from '../services/authService';
import { asyncHandler } from '../middleware/errorHandler';
import { HTTP_STATUS, SUCCESS_MESSAGES } from '../config/constants';

export const authController = {
  signup: asyncHandler(async (req: Request, res: Response) => {
    const { email, username, password } = req.body;
    const result = await authService.signup({ email, username, password });
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: SUCCESS_MESSAGES.SIGNUP_SUCCESS,
      data: result,
    });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: SUCCESS_MESSAGES.LOGIN_SUCCESS,
      data: result,
    });
  }),

  adminLogin: asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const result = await authService.adminLogin({ email, password });
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: SUCCESS_MESSAGES.LOGIN_SUCCESS,
      data: result,
    });
  }),

  getProfile: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const user = await authService.getProfile(userId);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      data: user,
    });
  }),

  updateProfile: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { email, username, profileImage } = req.body;
    const result = await authService.updateProfile(userId, { email, username, profileImage });
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Profile updated successfully',
      data: result,
    });
  }),
};
