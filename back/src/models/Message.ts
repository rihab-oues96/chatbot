import { Schema, model } from 'mongoose';
import { Message } from '../types';

const attachmentSchema = new Schema(
  {
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true },
    path: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
  },
  { _id: false }
);

interface MessageDocument {
  _id: { toString(): string };
  chatId: string;
  userId: string;
  content: string;
  role: 'user' | 'assistant';
  attachment?: {
    originalName: string;
    mimeType: string;
    size: number;
    path: string;
    url: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<MessageDocument>(
  {
    chatId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    content: { type: String, required: true, trim: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    attachment: { type: attachmentSchema, required: false },
  },
  { timestamps: true }
);

const MessageCollection = model<MessageDocument>('Message', messageSchema);

const toMessage = (doc: MessageDocument): Message => ({
  id: doc._id.toString(),
  chatId: doc.chatId,
  userId: doc.userId,
  content: doc.content,
  role: doc.role,
  attachment: doc.attachment,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const messageModel = {
  create: async (data: Omit<Message, 'id' | 'createdAt' | 'updatedAt'>): Promise<Message> => {
    const { attachment, ...rest } = data;
    const normalizedData = attachment && Object.values(attachment).every((value) => value !== undefined && value !== null && value !== '')
      ? { ...rest, attachment }
      : rest;

    const created = await MessageCollection.create(normalizedData);
    return toMessage(created as unknown as MessageDocument);
  },

  findById: async (id: string): Promise<Message | undefined> => {
    const message = await MessageCollection.findById(id).exec();
    return message ? toMessage(message as unknown as MessageDocument) : undefined;
  },

  findByChatId: async (chatId: string): Promise<Message[]> => {
    const messages = await MessageCollection.find({ chatId }).sort({ createdAt: 1 }).exec();
    return messages.map((message) => toMessage(message as unknown as MessageDocument));
  },

  delete: async (id: string): Promise<boolean> => {
    const result = await MessageCollection.deleteOne({ _id: id }).exec();
    return result.deletedCount > 0;
  },

  deleteByChatId: async (chatId: string): Promise<void> => {
    await MessageCollection.deleteMany({ chatId }).exec();
  },
};
