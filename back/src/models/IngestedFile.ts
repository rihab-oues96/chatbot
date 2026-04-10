import { Schema, model } from 'mongoose';
import { IngestedFile, IngestionStatus } from '../types';

interface IngestedFileDocument {
  _id: { toString(): string };
  chatId: string;
  userId: string;
  messageId: string;
  originalName: string;
  mimeType: string;
  size: number;
  storagePath: string;
  storageUrl: string;
  status: IngestionStatus;
  vectorStoreId?: string;
  chunkCount?: number;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ingestedFileSchema = new Schema<IngestedFileDocument>(
  {
    chatId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    messageId: { type: String, required: true, index: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true },
    storagePath: { type: String, required: true, trim: true },
    storageUrl: { type: String, required: true, trim: true },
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
  },
  { timestamps: true }
);

const IngestedFileCollection = model<IngestedFileDocument>('IngestedFile', ingestedFileSchema);

const toIngestedFile = (doc: IngestedFileDocument): IngestedFile => ({
  id: doc._id.toString(),
  chatId: doc.chatId,
  userId: doc.userId,
  messageId: doc.messageId,
  originalName: doc.originalName,
  mimeType: doc.mimeType,
  size: doc.size,
  storagePath: doc.storagePath,
  storageUrl: doc.storageUrl,
  status: doc.status,
  vectorStoreId: doc.vectorStoreId,
  chunkCount: doc.chunkCount,
  errorMessage: doc.errorMessage,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const ingestedFileModel = {
  create: async (data: Omit<IngestedFile, 'id' | 'status' | 'createdAt' | 'updatedAt'> & { status?: IngestionStatus }): Promise<IngestedFile> => {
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
      new: true,
      runValidators: true,
    }).exec();

    return updated ? toIngestedFile(updated as unknown as IngestedFileDocument) : null;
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