import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL as string);
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const users = await prisma.user.findMany({ select: { id: true, position: true } });
  const distinctNames = [...new Set(users.map((u) => u.position))];

  console.log(`Found ${users.length} users across ${distinctNames.length} distinct position values.`);

  const nameToId = new Map<string, number>();
  for (const name of distinctNames) {
    const position = await prisma.position.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    nameToId.set(name, position.id);
    console.log(`  Position "${name}" -> id ${position.id}`);
  }

  for (const user of users) {
    const positionId = nameToId.get(user.position);
    if (positionId === undefined) {
      throw new Error(`No Position found for user ${user.id} with position "${user.position}"`);
    }
    await prisma.user.update({ where: { id: user.id }, data: { positionId } });
  }

  const remaining = await prisma.user.count({ where: { positionId: null } });
  console.log(`Backfill complete. Users still missing positionId: ${remaining}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
