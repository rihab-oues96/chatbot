import bcrypt from 'bcryptjs';
import { userModel } from '../models/User';
import { AuthPayload } from '../types';
import { generateToken } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_MESSAGES } from '../config/constants';

const verifyCredentials = async (payload: AuthPayload) => {
  const user = await userModel.findByEmail(payload.email);
  if (!user) {
    throw new AppError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.INVALID_CREDENTIALS);
  }

  const isValidPassword = await bcrypt.compare(payload.password, user.password);
  if (!isValidPassword) {
    throw new AppError(HTTP_STATUS.UNAUTHORIZED, ERROR_MESSAGES.INVALID_CREDENTIALS);
  }

  if (user.status === 'blocked') {
    throw new AppError(HTTP_STATUS.FORBIDDEN, ERROR_MESSAGES.ACCOUNT_BLOCKED);
  }

  return user;
};

export const authService = {
  signup: async (payload: AuthPayload & { username: string }) => {
    const existingUser = await userModel.findByEmail(payload.email);
    if (existingUser) {
      throw new AppError(HTTP_STATUS.CONFLICT, ERROR_MESSAGES.USER_EXISTS);
    }

    const hashedPassword = await bcrypt.hash(payload.password, 10);
    const user = await userModel.create({
      email: payload.email,
      username: payload.username,
      password: hashedPassword,
    });

    const token = generateToken(user.id, user.email);
    return { user: { id: user.id, email: user.email, username: user.username, role: user.role, profileImage: user.profileImage }, token };
  },

  login: async (payload: AuthPayload) => {
    const user = await verifyCredentials(payload);
    const token = generateToken(user.id, user.email);
    return { user: { id: user.id, email: user.email, username: user.username, role: user.role, profileImage: user.profileImage }, token };
  },

  // Login for the admin site. The role is checked here, before any token is
  // issued, so a non-admin never gets a session on the admin site at all.
  adminLogin: async (payload: AuthPayload) => {
    const user = await verifyCredentials(payload);
    if (user.role !== 'admin') {
      throw new AppError(HTTP_STATUS.FORBIDDEN, ERROR_MESSAGES.ADMIN_ONLY);
    }

    const token = generateToken(user.id, user.email, 'admin');
    return { user: { id: user.id, email: user.email, username: user.username, role: user.role, profileImage: user.profileImage }, token };
  },

  getProfile: async (userId: string) => {
    const user = await userModel.findById(userId);
    if (!user) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.USER_NOT_FOUND);
    }
    return { id: user.id, email: user.email, username: user.username, role: user.role, profileImage: user.profileImage };
  },

  updateProfile: async (userId: string, payload: { email?: string; username?: string; profileImage?: string }) => {
    const user = await userModel.findById(userId);
    if (!user) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.USER_NOT_FOUND);
    }

    // Check if email is being updated and if it's already in use by another user
    if (payload.email && payload.email !== user.email) {
      const existingUser = await userModel.findByEmail(payload.email);
      if (existingUser) {
        throw new AppError(HTTP_STATUS.CONFLICT, 'Email already in use');
      }
    }

    const updates: Partial<typeof user> = {};
    if (payload.email) updates.email = payload.email;
    if (payload.username) updates.username = payload.username;
    if (payload.profileImage !== undefined) updates.profileImage = payload.profileImage;

    const updated = await userModel.update(userId, updates);
    if (!updated) {
      throw new AppError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Failed to update profile');
    }

    return { id: updated.id, email: updated.email, username: updated.username, role: updated.role, profileImage: updated.profileImage };
  },
};
