import { prisma } from '../../db/prisma.js';
import type { Prisma } from '@prisma/client';
import type { ListAuditLogsQuery } from './audit.schema.js';

interface LogActionInput {
  userId?: number | null;
  module: string;
  action: string;
  recordId: string;
  description: string;
  oldValue?: Prisma.InputJsonValue | null;
  newValue?: Prisma.InputJsonValue | null;
  ipAddress?: string | null;
}

export async function logAction(input: LogActionInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: input.userId ?? null,
      module: input.module,
      action: input.action,
      recordId: input.recordId,
      description: input.description,
      oldValue: input.oldValue ?? undefined,
      newValue: input.newValue ?? undefined,
      ipAddress: input.ipAddress ?? null,
    },
  });
}

export async function listAuditLogs(filters: ListAuditLogsQuery) {
  const where: Prisma.AuditLogWhereInput = {
    module: filters.module,
    userId: filters.userId,
    createdAt: {
      gte: filters.from,
      lte: filters.to,
    },
  };

  const [total, items] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { id: true, fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
    }),
  ]);

  return { total, page: filters.page, pageSize: filters.pageSize, items };
}
