import { Schema, model } from 'mongoose';
import { Chat } from '../types';

interface ChatDocument {
  _id: { toString(): string };
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

const chatSchema = new Schema<ChatDocument>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const ChatCollection = model<ChatDocument>('Chat', chatSchema);

const toChat = (doc: ChatDocument): Chat => ({
  id: doc._id.toString(),
  userId: doc.userId,
  title: doc.title,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const chatModel = {
  create: async (userId: string, title: string): Promise<Chat> => {
    const created = await ChatCollection.create({ userId, title });
    return toChat(created as unknown as ChatDocument);
  },

  findById: async (id: string): Promise<Chat | undefined> => {
    const chat = await ChatCollection.findById(id).exec();
    return chat ? toChat(chat as unknown as ChatDocument) : undefined;
  },

  findByUserId: async (userId: string): Promise<Chat[]> => {
    const chats = await ChatCollection.find({ userId }).sort({ updatedAt: -1 }).exec();
    return chats.map((chat) => toChat(chat as unknown as ChatDocument));
  },

  update: async (id: string, updates: Partial<Chat>): Promise<Chat | null> => {
    const updated = await ChatCollection.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true,
    }).exec();

    return updated ? toChat(updated as unknown as ChatDocument) : null;
  },

  delete: async (id: string): Promise<boolean> => {
    const result = await ChatCollection.deleteOne({ _id: id }).exec();
    return result.deletedCount > 0;
  },
};
