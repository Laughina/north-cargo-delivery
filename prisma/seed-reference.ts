import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/password';
import { directions, products } from '../src/lib/reference-data';

export const DISPATCHER_LOGIN = 'admin';
export const DISPATCHER_PASSWORD = 'admin123';
export const DISPATCHER_NAME = 'Ирина Соколова';

/** Направления, товары и учётка диспетчера. Пароль при каждом запуске возвращается к учебному. */
export async function seedReference(): Promise<void> {
  for (const direction of directions) {
    await prisma.direction.upsert({
      where: { slug: direction.slug },
      update: direction,
      create: direction,
    });
  }
  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }
  await configureDemoAdmin();
  await prisma.counter.upsert({
    where: { id: 'order' },
    update: {},
    create: { id: 'order', value: 10000 },
  });
}

/** Перенос учебной учётной записи без сброса рейсов и заявок. */
export async function configureDemoAdmin() {
  const passwordHash = hashPassword(DISPATCHER_PASSWORD);
  await prisma.$transaction(async (tx) => {
    const legacy = await tx.user.findUnique({ where: { login: 'dispatcher' } });
    const admin = await tx.user.findUnique({ where: { login: DISPATCHER_LOGIN } });
    if (legacy && admin) throw new Error('В базе уже есть и admin, и dispatcher. Проверьте аккаунты.');
    const user = legacy ?? admin;
    if (user) {
      await tx.user.update({
        where: { id: user.id },
        data: { role: 'admin', login: DISPATCHER_LOGIN, passwordHash, sessions: { deleteMany: {} } },
      });
    } else {
      await tx.user.create({ data: { role: 'admin', login: DISPATCHER_LOGIN, passwordHash, name: DISPATCHER_NAME } });
    }
  });
}
