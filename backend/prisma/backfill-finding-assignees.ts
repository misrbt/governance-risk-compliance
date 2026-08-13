import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL as string);
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const findings = await prisma.finding.findMany({
    select: { id: true, personnelId: true, status: true },
  });

  console.log(`Found ${findings.length} findings to backfill.`);

  for (const finding of findings) {
    const personnel = await prisma.user.findUniqueOrThrow({
      where: { id: finding.personnelId },
      select: { fullName: true },
    });

    const assignee = await prisma.findingAssignee.upsert({
      where: { findingId_userId: { findingId: finding.id, userId: finding.personnelId } },
      update: { status: finding.status },
      create: { findingId: finding.id, userId: finding.personnelId, status: finding.status },
    });

    await prisma.finding.update({
      where: { id: finding.id },
      data: {
        targetType: 'USER',
        targetRefId: finding.personnelId,
        targetLabel: personnel.fullName,
      },
    });

    await prisma.findingResponse.updateMany({
      where: { findingId: finding.id },
      data: { assigneeId: assignee.id },
    });

    console.log(`  Finding ${finding.id} -> assignee ${assignee.id} (${personnel.fullName})`);
  }

  const remaining = await prisma.finding.count({ where: { targetType: null } });
  console.log(`Backfill complete. Findings still missing targetType: ${remaining}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
