import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import type { CreateDepartmentInput, UpdateDepartmentInput } from './departments.schema.js';

export function listDepartments() {
  return prisma.department.findMany({ orderBy: { name: 'asc' } });
}

export async function createDepartment(
  input: CreateDepartmentInput,
  actorId: number,
  ipAddress: string | null
) {
  const department = await prisma.department.create({ data: { name: input.name } });

  await logAction({
    userId: actorId,
    module: 'departments',
    action: 'CREATE',
    recordId: String(department.id),
    description: `Created department ${department.name}`,
    newValue: department,
    ipAddress,
  });

  return department;
}

export async function updateDepartment(
  id: number,
  input: UpdateDepartmentInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.department.findUniqueOrThrow({ where: { id } });

  const department = await prisma.department.update({
    where: { id },
    data: { name: input.name, status: input.status },
  });

  await logAction({
    userId: actorId,
    module: 'departments',
    action: 'UPDATE',
    recordId: String(department.id),
    description: `Updated department ${department.name}`,
    oldValue: existing,
    newValue: department,
    ipAddress,
  });

  return department;
}
