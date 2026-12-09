import { defineMiddleware } from 'astro:middleware';
import { readSession, SESSION_COOKIE } from './lib/auth';
import { json } from './lib/http';

/**
 * Кабинет и контакты заказчиков закрыты сессией.
 * Публичная витрина и просмотр статуса по номеру эту проверку не проходят:
 * им контакты просто не отдаются.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const sessionId = context.cookies.get(SESSION_COOKIE)?.value;
  const user = await readSession(sessionId);
  if (user) {
    context.locals.user = { id: user.id, login: user.login, name: user.name };
  }

  const path = context.url.pathname;
  const cabinetPage = path.startsWith('/cabinet') && path !== '/cabinet/login';
  const cabinetApi = path.startsWith('/api/cabinet');
  if ((cabinetPage || cabinetApi) && !user) {
    const contentType = context.request.headers.get('content-type') ?? '';
    const formPost =
      contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data');
    if (cabinetApi && !formPost) {
      return json({ error: 'Нужен вход диспетчера.' }, 401);
    }
    return context.redirect('/cabinet/login');
  }

  return next();
});
