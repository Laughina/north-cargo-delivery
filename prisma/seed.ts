import { prisma } from '../src/lib/prisma';
import { seedReference, DISPATCHER_LOGIN, DISPATCHER_PASSWORD, DISPATCHER_NAME } from './seed-reference';

await seedReference();
console.log('Справочники готовы.');
console.log(`Диспетчер: ${DISPATCHER_NAME}`);
console.log(`Логин: ${DISPATCHER_LOGIN}`);
console.log(`Пароль: ${DISPATCHER_PASSWORD}`);
console.log('Рейсы для защиты создаёт команда npm run seed:demo.');
await prisma.$disconnect();
