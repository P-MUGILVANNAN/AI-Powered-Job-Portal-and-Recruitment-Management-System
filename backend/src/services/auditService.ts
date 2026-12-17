import { Request } from 'express';
import { AuditLog } from '../models';

interface AuditInput {
  req?: Request;
  actorId?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  status?: 'success' | 'failure';
}

export const logAudit = async (input: AuditInput): Promise<void> => {
  try {
    await AuditLog.create({
      actorId: input.actorId || input.req?.user?.id,
      actorRole: input.actorRole || input.req?.user?.role,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      details: input.details,
      ipAddress: input.req?.ip,
      userAgent: input.req?.headers['user-agent'],
      status: input.status || 'success',
    });
  } catch {
    // Audit logging should not break primary business flow
  }
};
