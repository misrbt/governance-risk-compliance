import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import type { UpdateRolePermissionsInput } from './roles.schema.js';

export function listRoles() {
  return prisma.role.findMany({
    include: { rolePermissions: { include: { permission: true } } },
    orderBy: { name: 'asc' },
  });
}

export function listPermissions() {
  return prisma.permission.findMany({ orderBy: { key: 'asc' } });
}

export async function updateRolePermissions(
  roleId: number,
  input: UpdateRolePermissionsInput,
  actorId: number,
  ipAddress: string | null
) {
  const role = await prisma.role.findUniqueOrThrow({
    where: { id: roleId },
    include: { rolePermissions: { include: { permission: true } } },
  });
  const oldKeys = role.rolePermissions.map((rp) => rp.permission.key);

  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { roleId } }),
    prisma.rolePermission.createMany({
      data: input.permissionIds.map((permissionId) => ({ roleId, permissionId })),
    }),
  ]);

  const updated = await prisma.role.findUniqueOrThrow({
    where: { id: roleId },
    include: { rolePermissions: { include: { permission: true } } },
  });
  const newKeys = updated.rolePermissions.map((rp) => rp.permission.key);

  await logAction({
    userId: actorId,
    module: 'roles',
    action: 'UPDATE_PERMISSIONS',
    recordId: String(roleId),
    description: `Updated permissions for role ${role.name}`,
    oldValue: { permissions: oldKeys },
    newValue: { permissions: newKeys },
    ipAddress,
  });

  return updated;
}
