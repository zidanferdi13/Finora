import type { PrismaClient } from '../../common/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';

export interface AuditEntry {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | undefined;
  /** Must never contain passwords, tokens, or other secrets. */
  metadata?: Prisma.InputJsonValue;
}

export async function writeAudit(prisma: PrismaClient, e: AuditEntry): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: e.userId,
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId ?? null,
      ipAddress: e.ipAddress ?? null,
      ...(e.metadata !== undefined ? { metadata: e.metadata } : {}),
    },
  });
}
