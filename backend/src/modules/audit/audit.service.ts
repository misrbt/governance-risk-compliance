import { prisma } from '../../db/prisma.js';
import type { Prisma } from '@prisma/client';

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
