import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/password';
import { directions, products } from '../src/lib/reference-data';

export const DISPATCHER_LOGIN = 'dispatcher';
export const DISPATCHER_PASSWORD = 'sever2026';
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
  const passwordHash = hashPassword(DISPATCHER_PASSWORD);
  await prisma.user.upsert({
    where: { login: DISPATCHER_LOGIN },
    update: { passwordHash, name: DISPATCHER_NAME },
    create: { login: DISPATCHER_LOGIN, passwordHash, name: DISPATCHER_NAME },
  });
  await prisma.counter.upsert({
    where: { id: 'order' },
    update: {},
    create: { id: 'order', value: 10000 },
  });
}
