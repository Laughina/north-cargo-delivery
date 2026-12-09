import type { APIRoute } from 'astro';
import { logout, SESSION_COOKIE } from '../../../lib/auth';
import { redirect303 } from '../../../lib/http';

export const POST: APIRoute = async ({ cookies }) => {
  await logout(cookies.get(SESSION_COOKIE)?.value);
  cookies.delete(SESSION_COOKIE, { path: '/' });
  return redirect303('/');
};
