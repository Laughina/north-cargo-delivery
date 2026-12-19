import { prisma } from './prisma';
import { hashPassword } from './password';

const validLogin = /^[a-z0-9][a-z0-9._-]{2,39}$/;

const select = { id: true, name: true, login: true, role: true } as const;

export async function createStaff(input: Record<string, unknown>) {
  const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : '';
  const login = typeof input.login === 'string' ? input.login.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const { role = 'dispatcher' } = input;
  if (role !== 'admin' && role !== 'dispatcher') return { error: 'Неизвестная роль' };
  if (name.length < 2 || name.length > 80) return { error: 'Укажите имя от 2 до 80 символов' };
  if (!validLogin.test(login) || login === 'dispatcher' || login === 'admin') return { error: 'Проверьте логин сотрудника' };
  if (password.length < 8 || password.length > 72 || !password.trim()) return { error: 'Пароль должен содержать от 8 до 72 символов' };
  try {
    const user = await prisma.user.create({
      data: { name, login, passwordHash: hashPassword(password), role },
      select,
    });
    return { user };
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2002') return { error: 'Такой логин уже занят' };
    throw error;
  }
}

export async function changeStaff(actorId: number, id: number, role: unknown, remove = false) {
  if (!Number.isSafeInteger(id) || id < 1) return { error: 'Некорректный сотрудник' };
  if (id === actorId) return { error: 'Нельзя изменить собственный доступ' };
  if (!remove && role !== 'admin' && role !== 'dispatcher') return { error: 'Неизвестная роль' };
  const where = { id, login: { not: 'admin' } };
  const result = remove
    ? await prisma.user.deleteMany({ where: { ...where, role: 'dispatcher' } })
    : await prisma.user.updateMany({ where, data: { role: role as string } });
  if (!result.count) return { error: 'Проверьте роль сотрудника и обновите список' };
  return { ok: true };
}

export async function readInput(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return {};
  const data = await request.json().catch(() => null);
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}
