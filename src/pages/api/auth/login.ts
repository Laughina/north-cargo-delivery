import type { APIRoute } from 'astro';
import { login, SESSION_COOKIE, sessionCookieOptions } from '../../../lib/auth';
import { json, redirect303, setFlash } from '../../../lib/http';

export const POST: APIRoute = async ({ request, cookies }) => {
  const contentType = request.headers.get('content-type') ?? '';
  const asJson = contentType.includes('application/json');
  let loginName = '';
  let password = '';
  if (asJson) {
    const body = (await request.json().catch(() => null)) as { login?: unknown; password?: unknown } | null;
    loginName = typeof body?.login === 'string' ? body.login : '';
    password = typeof body?.password === 'string' ? body.password : '';
  } else {
    const form = await request.formData();
    loginName = String(form.get('login') ?? '');
    password = String(form.get('password') ?? '');
  }

  const session = await login(loginName, password);
  if (!session) {
    if (asJson) return json({ error: 'Неверный логин или пароль.' }, 401);
    setFlash(cookies, 'Неверный логин или пароль.');
    return redirect303('/cabinet/login');
  }

  cookies.set(SESSION_COOKIE, session.sessionId, sessionCookieOptions());
  if (asJson) return json({ name: session.name });
  return redirect303('/cabinet');
};
