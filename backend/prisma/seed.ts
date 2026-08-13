import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/utils/password.js';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL as string);
const prisma = new PrismaClient({ adapter });

const PERMISSION_KEYS = [
  'policies.view',
  'policies.create',
  'policies.edit',
  'policies.upload_document',
  'policies.publish',
  'policies.delete',
  'policies.acknowledge',
  'findings.create',
  'findings.edit_own',
  'findings.view.audit',
  'findings.view.compliance',
  'findings.submit_response',
  'findings.verify',
  'findings.reject',
  'reports.view',
  'reports.export',
  'users.manage',
  'branches.manage',
  'audit_trail.view',
  'system.admin',
] as const;

const ROLE_PERMISSIONS: Record<string, readonly string[]> = {
  Admin: PERMISSION_KEYS,
  Audit: [
    'policies.view',
    'policies.create',
    'policies.edit',
    'policies.upload_document',
    'policies.publish',
    'policies.delete',
    'findings.create',
    'findings.edit_own',
    'findings.view.audit',
    'findings.verify',
    'findings.reject',
    'reports.view',
    'reports.export',
  ],
  Compliance: [
    'policies.view',
    'policies.create',
    'policies.edit',
    'policies.upload_document',
    'policies.publish',
    'policies.delete',
    'findings.create',
    'findings.edit_own',
    'findings.view.audit',
    'findings.view.compliance',
    'findings.verify',
    'findings.reject',
    'reports.view',
    'reports.export',
  ],
  Users: ['policies.view', 'policies.acknowledge', 'findings.submit_response'],
};

async function main(): Promise<void> {
  const department = await prisma.department.upsert({
    where: { name: 'System Administration' },
    update: {},
    create: { name: 'System Administration' },
  });

  for (const key of PERMISSION_KEYS) {
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });
  }

  for (const roleName of Object.keys(ROLE_PERMISSIONS)) {
    await prisma.role.upsert({ where: { name: roleName }, update: {}, create: { name: roleName } });
  }

  for (const [roleName, keys] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
    for (const key of keys) {
      const permission = await prisma.permission.findUniqueOrThrow({ where: { key } });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'Admin' } });
  const adminPosition = await prisma.position.upsert({
    where: { name: 'System Administrator' },
    update: {},
    create: { name: 'System Administrator' },
  });
  const passwordHash = await hashPassword('Admin@12345');
  await prisma.user.upsert({
    where: { email: 'admin@grc.local' },
    update: {},
    create: {
      fullName: 'System Administrator',
      email: 'admin@grc.local',
      passwordHash,
      positionId: adminPosition.id,
      departmentId: department.id,
      roleId: adminRole.id,
    },
  });

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
