import { prisma } from '../src/lib/prisma';
import { configureDemoAdmin } from './seed-reference';

try {
  await configureDemoAdmin();
  console.log('Учебный вход диспетчера обновлён. Войдите заново.');
} finally {
  await prisma.$disconnect();
}
