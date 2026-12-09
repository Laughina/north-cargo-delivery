import type { APIRoute } from 'astro';
import { logout, SESSION_COOKIE } from '../../../lib/auth';
import { json, redirect303, wantsJson } from '../../../lib/http';

export const POST: APIRoute = async ({ request, cookies }) => {
  await logout(cookies.get(SESSION_COOKIE)?.value);
  cookies.delete(SESSION_COOKIE, { path: '/' });
  if (wantsJson(request)) return json({ ok: true });
  return redirect303('/');
};
