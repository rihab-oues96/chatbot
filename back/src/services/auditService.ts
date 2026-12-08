import { Request } from 'express';
import { auditLogModel } from '../models/AuditLog';

export const auditService = {
  // Never lets a logging failure break the admin action it describes.
  log: async (
    req: Request,
    action: string,
    target: { type?: string; id?: string; details?: string } = {}
  ): Promise<void> => {
    try {
      await auditLogModel.create({
        actorId: req.user?.id ?? 'unknown',
        actorEmail: req.user?.email ?? 'unknown',
        action,
        targetType: target.type,
        targetId: target.id,
        details: target.details?.slice(0, 500),
      });
    } catch (error) {
      console.error(`[Audit] Failed to record "${action}":`, error instanceof Error ? error.message : error);
    }
  },

  list: async (page: number, limit: number) => {
    return await auditLogModel.list((page - 1) * limit, limit);
  },
};
