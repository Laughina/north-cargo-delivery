import { randomBytes } from 'node:crypto';
import { SESSION_MS } from './constants';
import { DUMMY_PASSWORD_HASH, verifyPassword } from './password';
import { prisma } from './prisma';

export const SESSION_COOKIE = 'sg_session';

export function sessionCookieOptions(maxAgeSeconds = SESSION_MS / 1000) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: maxAgeSeconds,
  };
}

export async function login(loginName: string, password: string): Promise<{ sessionId: string; name: string } | null> {
  const user = await prisma.user.findUnique({ where: { login: loginName.trim().toLowerCase() } });
  const hash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const matches = verifyPassword(password, hash);
  if (!user || !matches) return null;

  const sessionId = randomBytes(32).toString('hex');
  await prisma.session.create({
    data: {
      id: sessionId,
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_MS),
    },
  });
  return { sessionId, name: user.name };
}

export async function readSession(sessionId: string | undefined) {
  if (!sessionId) return null;
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return session.user;
}

export async function logout(sessionId: string | undefined): Promise<void> {
  if (!sessionId) return;
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
}
