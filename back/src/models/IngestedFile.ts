import { Schema, model } from 'mongoose';
import { IngestedFile, IngestionStatus, KnowledgeSourceType } from '../types';

interface IngestedFileDocument {
  _id: { toString(): string };
  chatId: string;
  userId: string;
  messageId?: string;
  originalName: string;
  mimeType: string;
  size: number;
  storagePath: string;
  storageUrl: string;
  status: IngestionStatus;
  vectorStoreId?: string;
  chunkCount?: number;
  errorMessage?: string;
  enabled?: boolean;
  category?: string;
  sourceType?: KnowledgeSourceType;
  sourceUrl?: string;
  version?: number;
  createdAt: Date;
  updatedAt: Date;
}

const ingestedFileSchema = new Schema<IngestedFileDocument>(
  {
    chatId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    messageId: { type: String, index: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true },
    storagePath: { type: String, required: true, trim: true },
    storageUrl: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['queued', 'processing', 'indexed', 'failed'],
      required: true,
      default: 'queued',
      index: true,
    },
    vectorStoreId: { type: String, trim: true },
    chunkCount: { type: Number },
    errorMessage: { type: String, trim: true },
    enabled: { type: Boolean, default: true },
    category: { type: String, trim: true },
    sourceType: { type: String, enum: ['file', 'url', 'text'], default: 'file' },
    sourceUrl: { type: String, trim: true },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const IngestedFileCollection = model<IngestedFileDocument>('IngestedFile', ingestedFileSchema);

const toIngestedFile = (doc: IngestedFileDocument): IngestedFile => ({
  id: doc._id.toString(),
  chatId: doc.chatId,
  userId: doc.userId,
  messageId: doc.messageId,
  originalName: doc.originalName,
  mimeType: doc.mimeType,
  size: doc.size,
  storagePath: doc.storagePath,
  storageUrl: doc.storageUrl ?? '',
  status: doc.status,
  vectorStoreId: doc.vectorStoreId,
  chunkCount: doc.chunkCount,
  errorMessage: doc.errorMessage,
  enabled: doc.enabled ?? true,
  category: doc.category || undefined,
  sourceType: doc.sourceType ?? 'file',
  sourceUrl: doc.sourceUrl || undefined,
  version: doc.version ?? 1,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const ingestedFileModel = {
  create: async (
    data: Omit<IngestedFile, 'id' | 'status' | 'enabled' | 'sourceType' | 'version' | 'createdAt' | 'updatedAt'>
      & Partial<Pick<IngestedFile, 'status' | 'enabled' | 'sourceType' | 'version'>>
  ): Promise<IngestedFile> => {
    const created = await IngestedFileCollection.create({
      ...data,
      status: data.status ?? 'queued',
    });
    return toIngestedFile(created as unknown as IngestedFileDocument);
  },

  findById: async (id: string): Promise<IngestedFile | undefined> => {
    const file = await IngestedFileCollection.findById(id).exec();
    return file ? toIngestedFile(file as unknown as IngestedFileDocument) : undefined;
  },

  findByChatId: async (chatId: string): Promise<IngestedFile[]> => {
    const files = await IngestedFileCollection.find({ chatId }).sort({ createdAt: -1 }).exec();
    return files.map((file) => toIngestedFile(file as unknown as IngestedFileDocument));
  },

  findByMessageId: async (messageId: string): Promise<IngestedFile | undefined> => {
    const file = await IngestedFileCollection.findOne({ messageId }).exec();
    return file ? toIngestedFile(file as unknown as IngestedFileDocument) : undefined;
  },

  findQueued: async (): Promise<IngestedFile[]> => {
    const files = await IngestedFileCollection.find({ status: 'queued' }).sort({ createdAt: 1 }).exec();
    return files.map((file) => toIngestedFile(file as unknown as IngestedFileDocument));
  },

  updateStatus: async (
    id: string,
    updates: Partial<Pick<IngestedFile, 'status' | 'vectorStoreId' | 'chunkCount' | 'errorMessage'>>
  ): Promise<IngestedFile | null> => {
    const updated = await IngestedFileCollection.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true,
    }).exec();

    return updated ? toIngestedFile(updated as unknown as IngestedFileDocument) : null;
  },

  update: async (
    id: string,
    updates: Partial<Omit<IngestedFile, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<IngestedFile | null> => {
    const updated = await IngestedFileCollection.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true,
    }).exec();

    return updated ? toIngestedFile(updated as unknown as IngestedFileDocument) : null;
  },

  findDisabledIds: async (chatId: string): Promise<string[]> => {
    const docs = await IngestedFileCollection.find({ chatId, enabled: false }).select('_id').exec();
    return docs.map((doc) => doc._id.toString());
  },

  countUploadsSince: async (userId: string, since: Date, excludeChatId: string): Promise<number> => {
    return await IngestedFileCollection.countDocuments({
      userId,
      chatId: { $ne: excludeChatId },
      createdAt: { $gte: since },
    }).exec();
  },

  // Marks every queued/processing file of a chat (or the knowledge base) as failed.
  failPending: async (chatId: string, errorMessage: string): Promise<number> => {
    const result = await IngestedFileCollection.updateMany(
      { chatId, status: { $in: ['queued', 'processing'] } },
      { status: 'failed', errorMessage }
    ).exec();
    return result.modifiedCount;
  },

  deleteOne: async (id: string): Promise<boolean> => {
    const result = await IngestedFileCollection.deleteOne({ _id: id }).exec();
    return result.deletedCount > 0;
  },

  deleteByMessageId: async (messageId: string): Promise<void> => {
    await IngestedFileCollection.deleteMany({ messageId }).exec();
  },

  deleteByChatId: async (chatId: string): Promise<void> => {
    await IngestedFileCollection.deleteMany({ chatId }).exec();
  },
};