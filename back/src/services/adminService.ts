import mongoose from 'mongoose';
import { UserCollection } from '../models/User';
import { ChatCollection } from '../models/Chat';
import { MessageCollection } from '../models/Message';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_MESSAGES } from '../config/constants';

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const countBy = async (
  collection: { aggregate: (pipeline: any[]) => { exec: () => Promise<any[]> } },
  match: Record<string, unknown>,
  field: string
): Promise<Map<string, number>> => {
  const rows = await collection.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]).exec();
  return new Map(rows.map((row) => [String(row._id), row.count as number]));
};

const emailsByUserId = async (userIds: string[]): Promise<Map<string, string>> => {
  const validIds = Array.from(new Set(userIds)).filter((id) => mongoose.isValidObjectId(id));
  if (!validIds.length) {
    return new Map();
  }
  const users = await UserCollection.find({ _id: { $in: validIds } }).select('email').exec();
  return new Map(users.map((user) => [user._id.toString(), user.email]));
};

export const adminService = {
  // ---- Conversations -----------------------------------------------------

  listChats: async (params: { search?: string; userId?: string; page: number; limit: number }) => {
    const filter: Record<string, unknown> = {};
    if (params.search?.trim()) {
      filter.title = new RegExp(escapeRegex(params.search.trim()), 'i');
    }
    if (params.userId) {
      filter.userId = params.userId;
    }

    const [docs, total] = await Promise.all([
      ChatCollection.find(filter)
        .sort({ updatedAt: -1 })
        .skip((params.page - 1) * params.limit)
        .limit(params.limit)
        .lean()
        .exec(),
      ChatCollection.countDocuments(filter).exec(),
    ]);

    const chatIds = docs.map((doc) => String(doc._id));
    const [emails, messageCounts] = await Promise.all([
      emailsByUserId(docs.map((doc) => doc.userId)),
      countBy(MessageCollection, { chatId: { $in: chatIds } }, 'chatId'),
    ]);

    return {
      items: docs.map((doc) => ({
        id: String(doc._id),
        title: doc.title,
        userId: doc.userId,
        userEmail: emails.get(doc.userId) ?? '',
        messageCount: messageCounts.get(String(doc._id)) ?? 0,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      })),
      total,
    };
  },

  getChatTranscript: async (chatId: string) => {
    const chat = mongoose.isValidObjectId(chatId) ? await ChatCollection.findById(chatId).lean().exec() : null;
    if (!chat) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.CHAT_NOT_FOUND);
    }

    const [messages, emails] = await Promise.all([
      MessageCollection.find({ chatId }).sort({ createdAt: 1 }).lean().exec(),
      emailsByUserId([chat.userId]),
    ]);

    return {
      chat: {
        id: String(chat._id),
        title: chat.title,
        userId: chat.userId,
        userEmail: emails.get(chat.userId) ?? '',
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt,
      },
      messages: messages.map((message) => ({
        id: String(message._id),
        role: message.role,
        content: message.content,
        attachmentName: message.attachment?.originalName,
        feedback: message.feedback,
        sources: message.sources ?? [],
        meta: message.meta,
        createdAt: message.createdAt,
      })),
    };
  },

  // ---- Questions the system could not answer -----------------------------

  // Answers the assistant gave without finding anything in the knowledge base.
  listQuestions: async (params: { page: number; limit: number }) => {
    const filter: Record<string, unknown> = {
      role: 'assistant',
      'meta.noContext': true,
      'meta.reviewed': { $ne: true },
    };

    const [docs, total] = await Promise.all([
      MessageCollection.find(filter)
        .sort({ createdAt: -1 })
        .skip((params.page - 1) * params.limit)
        .limit(params.limit)
        .lean()
        .exec(),
      MessageCollection.countDocuments(filter).exec(),
    ]);

    const emails = await emailsByUserId(docs.map((doc) => doc.userId));

    return {
      items: docs.map((doc) => ({
        id: String(doc._id),
        chatId: doc.chatId,
        userEmail: emails.get(doc.userId) ?? '',
        question: doc.meta?.question ?? '',
        answer: doc.content,
        feedback: doc.feedback,
        chunkCount: doc.meta?.chunkCount ?? 0,
        sources: doc.sources ?? [],
        createdAt: doc.createdAt,
      })),
      total,
    };
  },

  markQuestionReviewed: async (messageId: string) => {
    const updated = mongoose.isValidObjectId(messageId)
      ? await MessageCollection.findOneAndUpdate(
          { _id: messageId, role: 'assistant' },
          { $set: { 'meta.reviewed': true } },
          { timestamps: false }
        ).exec()
      : null;

    if (!updated) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.MESSAGE_NOT_FOUND);
    }
  },
};
