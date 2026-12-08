import { Schema, model } from 'mongoose';
import { AuditLogEntry } from '../types';

interface AuditLogDocument {
  _id: { toString(): string };
  actorId: string;
  actorEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    actorId: { type: String, required: true, index: true },
    actorEmail: { type: String, required: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String },
    targetId: { type: String },
    details: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });

const AuditLogCollection = model<AuditLogDocument>('AuditLog', auditLogSchema);

const toEntry = (doc: AuditLogDocument): AuditLogEntry => ({
  id: doc._id.toString(),
  actorId: doc.actorId,
  actorEmail: doc.actorEmail,
  action: doc.action,
  targetType: doc.targetType,
  targetId: doc.targetId,
  details: doc.details,
  createdAt: doc.createdAt,
});

export const auditLogModel = {
  create: async (entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<void> => {
    await AuditLogCollection.create(entry);
  },

  list: async (skip: number, limit: number): Promise<{ items: AuditLogEntry[]; total: number }> => {
    const [docs, total] = await Promise.all([
      AuditLogCollection.find().sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      AuditLogCollection.estimatedDocumentCount().exec(),
    ]);
    return { items: docs.map((doc) => toEntry(doc as unknown as AuditLogDocument)), total };
  },
};
