import { expect, it } from 'vitest';
import { configureDemoAdmin } from '../prisma/seed-reference';
import { login, readSession } from '../src/lib/auth';
import { prisma } from '../src/lib/prisma';
import { changeStaff, createStaff } from '../src/lib/staff';

it('обновляет права активного сотрудника и закрывает доступ при удалении', async () => {
  await configureDemoAdmin();
  const owner = await prisma.user.findUniqueOrThrow({ where: { login: 'admin' } });
  expect(owner.role).toBe('admin');
  const input = { name: 'Анна', login: 'anna', password: 'test-password', role: 'dispatcher' };
  expect((await createStaff({ ...input, role: 'invalid' })).error).toBeTruthy();
  const { user } = await createStaff(input);
  expect(user).not.toHaveProperty('passwordHash');
  expect((await createStaff(input)).error).toBeTruthy();
  const id = user!.id;
  const session = await login(input.login, input.password);
  const current = () => readSession(session!.sessionId);
  expect((await current())?.role).toBe('dispatcher');
  await changeStaff(owner.id, id, 'admin');
  expect((await current())?.role).toBe('admin');
  expect((await changeStaff(id, owner.id, 'dispatcher')).error).toBeTruthy();
  expect((await changeStaff(id, id, 'dispatcher')).error).toBeTruthy();
  expect((await changeStaff(owner.id, id, undefined, true)).error).toBeTruthy();
  await changeStaff(owner.id, id, 'dispatcher');
  expect((await current())?.role).toBe('dispatcher');
  await changeStaff(owner.id, id, undefined, true);
  expect(await current()).toBeNull();
});
