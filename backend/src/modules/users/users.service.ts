import { prisma } from '../../db/prisma.js';
import { hashPassword } from '../../utils/password.js';
import { logAction } from '../audit/audit.service.js';
import type { CreateUserInput, UpdateUserInput, UpdateStatusInput } from './users.schema.js';

const BRANCH_PERSONNEL_ROLE = 'Users';

export class UserServiceError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function assertBranchRequirement(roleId: number, branchId: number | null): Promise<void> {
  const role = await prisma.role.findUniqueOrThrow({ where: { id: roleId } });
  if (role.name === BRANCH_PERSONNEL_ROLE && !branchId) {
    throw new UserServiceError('Branch is required for the Users role', 400);
  }
}

const userSelect = {
  id: true,
  fullName: true,
  email: true,
  position: { select: { id: true, name: true } },
  status: true,
  department: { select: { id: true, name: true } },
  branch: { select: { id: true, branchName: true } },
  role: { select: { id: true, name: true } },
  createdAt: true,
} as const;

export function listUsers() {
  return prisma.user.findMany({ select: userSelect, orderBy: { fullName: 'asc' } });
}

export function getUser(id: number) {
  return prisma.user.findUniqueOrThrow({ where: { id }, select: userSelect });
}

export async function createUser(input: CreateUserInput, actorId: number, ipAddress: string | null) {
  await assertBranchRequirement(input.roleId, input.branchId ?? null);

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      positionId: input.positionId,
      departmentId: input.departmentId,
      branchId: input.branchId ?? null,
      roleId: input.roleId,
    },
    select: userSelect,
  });

  await logAction({
    userId: actorId,
    module: 'users',
    action: 'CREATE',
    recordId: String(user.id),
    description: `Created user ${user.email}`,
    newValue: user,
    ipAddress,
  });

  return user;
}

export async function updateUser(
  id: number,
  input: UpdateUserInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.user.findUniqueOrThrow({ where: { id }, select: userSelect });

  const nextRoleId = input.roleId ?? existing.role.id;
  const nextBranchId = input.branchId !== undefined ? input.branchId : (existing.branch?.id ?? null);
  await assertBranchRequirement(nextRoleId, nextBranchId);

  const passwordHash = input.password ? await hashPassword(input.password) : undefined;

  const user = await prisma.user.update({
    where: { id },
    data: {
      fullName: input.fullName,
      email: input.email,
      positionId: input.positionId,
      departmentId: input.departmentId,
      branchId: input.branchId === undefined ? undefined : input.branchId,
      roleId: input.roleId,
      passwordHash,
    },
    select: userSelect,
  });

  await logAction({
    userId: actorId,
    module: 'users',
    action: 'UPDATE',
    recordId: String(user.id),
    description: `Updated user ${user.email}`,
    oldValue: existing,
    newValue: user,
    ipAddress,
  });

  return user;
}

export async function updateUserStatus(
  id: number,
  input: UpdateStatusInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.user.findUniqueOrThrow({ where: { id }, select: userSelect });

  const user = await prisma.user.update({
    where: { id },
    data: { status: input.status },
    select: userSelect,
  });

  await logAction({
    userId: actorId,
    module: 'users',
    action: 'STATUS_CHANGE',
    recordId: String(user.id),
    description: `Changed status of ${user.email} to ${input.status}`,
    oldValue: { status: existing.status },
    newValue: { status: user.status },
    ipAddress,
  });

  return user;
}
