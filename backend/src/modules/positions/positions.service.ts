import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import type { CreatePositionInput, UpdatePositionInput } from './positions.schema.js';

export function listPositions() {
  return prisma.position.findMany({ orderBy: { name: 'asc' } });
}

export async function createPosition(
  input: CreatePositionInput,
  actorId: number,
  ipAddress: string | null
) {
  const position = await prisma.position.create({ data: { name: input.name } });

  await logAction({
    userId: actorId,
    module: 'positions',
    action: 'CREATE',
    recordId: String(position.id),
    description: `Created position ${position.name}`,
    newValue: position,
    ipAddress,
  });

  return position;
}

export async function updatePosition(
  id: number,
  input: UpdatePositionInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.position.findUniqueOrThrow({ where: { id } });

  const position = await prisma.position.update({
    where: { id },
    data: { name: input.name, status: input.status },
  });

  await logAction({
    userId: actorId,
    module: 'positions',
    action: 'UPDATE',
    recordId: String(position.id),
    description: `Updated position ${position.name}`,
    oldValue: existing,
    newValue: position,
    ipAddress,
  });

  return position;
}
