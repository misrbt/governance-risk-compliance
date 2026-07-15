import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import type { CreateBranchInput, UpdateBranchInput } from './branches.schema.js';

export function listBranches() {
  return prisma.branch.findMany({ orderBy: { branchName: 'asc' } });
}

export async function createBranch(input: CreateBranchInput, actorId: number, ipAddress: string | null) {
  const branch = await prisma.branch.create({
    data: { branchName: input.branchName, branchCode: input.branchCode, address: input.address },
  });

  await logAction({
    userId: actorId,
    module: 'branches',
    action: 'CREATE',
    recordId: String(branch.id),
    description: `Created branch ${branch.branchName}`,
    newValue: branch,
    ipAddress,
  });

  return branch;
}

export async function updateBranch(
  id: number,
  input: UpdateBranchInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.branch.findUniqueOrThrow({ where: { id } });

  const branch = await prisma.branch.update({
    where: { id },
    data: {
      branchName: input.branchName,
      branchCode: input.branchCode,
      address: input.address,
      status: input.status,
    },
  });

  await logAction({
    userId: actorId,
    module: 'branches',
    action: 'UPDATE',
    recordId: String(branch.id),
    description: `Updated branch ${branch.branchName}`,
    oldValue: existing,
    newValue: branch,
    ipAddress,
  });

  return branch;
}
