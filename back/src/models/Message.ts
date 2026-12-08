import { Schema, model } from 'mongoose';
import { Message, MessageFeedback, MessageMeta, MessageSource } from '../types';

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

const sourceSchema = new Schema(
  {
    fileId: { type: String, required: true },
    fileName: { type: String, required: true },
    scope: { type: String, enum: ['knowledge', 'chat'], required: true },
  },
  { _id: false }
);

const metaSchema = new Schema(
  {
    question: { type: String },
    chunkCount: { type: Number },
    topScore: { type: Number },
    responseTimeMs: { type: Number },
    promptTokens: { type: Number },
    completionTokens: { type: Number },
    failed: { type: Boolean },
    noContext: { type: Boolean },
    reviewed: { type: Boolean },
  },
  { _id: false }
);

export interface MessageDocument {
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
  feedback?: MessageFeedback;
  sources?: MessageSource[];
  meta?: MessageMeta;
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
    feedback: { type: String, enum: ['up', 'down'] },
    sources: { type: [sourceSchema], default: undefined },
    meta: { type: metaSchema, required: false },
  },
  { timestamps: true }
);

messageSchema.index({ createdAt: -1 });

export const MessageCollection = model<MessageDocument>('Message', messageSchema);

export const toMessage = (doc: MessageDocument): Message => ({
  id: doc._id.toString(),
  chatId: doc.chatId,
  userId: doc.userId,
  content: doc.content,
  role: doc.role,
  attachment: doc.attachment,
  feedback: doc.feedback,
  sources: doc.sources?.length
    ? doc.sources.map((source) => ({ fileId: source.fileId, fileName: source.fileName, scope: source.scope }))
    : undefined,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const messageModel = {
  create: async (
    data: Omit<Message, 'id' | 'createdAt' | 'updatedAt'> & { meta?: MessageMeta }
  ): Promise<Message> => {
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

  setFeedback: async (id: string, feedback: MessageFeedback | null): Promise<Message | null> => {
    const update = feedback ? { $set: { feedback } } : { $unset: { feedback: 1 } };
    const updated = await MessageCollection.findByIdAndUpdate(id, update, { returnDocument: 'after' }).exec();
    return updated ? toMessage(updated as unknown as MessageDocument) : null;
  },

  countUserMessagesSince: async (userId: string, since: Date): Promise<number> => {
    return await MessageCollection.countDocuments({ userId, role: 'user', createdAt: { $gte: since } }).exec();
  },

  delete: async (id: string): Promise<boolean> => {
    const result = await MessageCollection.deleteOne({ _id: id }).exec();
    return result.deletedCount > 0;
  },

  deleteByChatId: async (chatId: string): Promise<void> => {
    await MessageCollection.deleteMany({ chatId }).exec();
  },
};
