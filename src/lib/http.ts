import { UserFacingError } from './errors';

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export function redirect303(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location } });
}

type CookieJar = {
  set: (name: string, value: string, options?: Record<string, unknown>) => void;
};

export function setFlash(cookies: CookieJar, message: string): void {
  cookies.set('sg_flash', message, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 30,
  });
}

export function wantsJson(request: Request): boolean {
  const type = request.headers.get('content-type') ?? '';
  const accept = request.headers.get('accept') ?? '';
  return type.includes('application/json') || accept.includes('application/json');
}

export function errorResponse(error: unknown): Response {
  if (error instanceof UserFacingError) return json({ error: error.message }, 400);
  console.error(error);
  return json({ error: 'Сервер не смог выполнить операцию. Попробуйте ещё раз.' }, 500);
}
