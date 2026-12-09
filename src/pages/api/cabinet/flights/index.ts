import type { APIRoute } from 'astro';
import { listCabinetFlights } from '../../../../lib/cabinet';
import { createFlight } from '../../../../lib/flights';
import { parseYakutskLocal } from '../../../../lib/format';
import { errorResponse, json, redirect303, setFlash, wantsJson } from '../../../../lib/http';

export const GET: APIRoute = async () => {
  try {
    return json({ flights: listCabinetFlights() });
  } catch (error) {
    return errorResponse(error);
  }
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const asJson = wantsJson(request);
  let directionId = 0;
  let whenRaw = '';
  if (asJson && (request.headers.get('content-type') ?? '').includes('application/json')) {
    const body = (await request.json().catch(() => null)) as { directionId?: unknown; departsAt?: unknown } | null;
    directionId = Number(body?.directionId);
    whenRaw = typeof body?.departsAt === 'string' ? body.departsAt : '';
  } else {
    const form = await request.formData();
    directionId = Number(form.get('directionId'));
    whenRaw = String(form.get('departsAt') ?? '');
  }
  const when = parseYakutskLocal(whenRaw);
  if (!Number.isInteger(directionId) || directionId <= 0 || !when) {
    const message = 'Выберите направление и укажите дату отправления.';
    if (asJson) return json({ error: message }, 400);
    setFlash(cookies, message);
    return redirect303('/cabinet');
  }
  const result = createFlight(directionId, when);
  if (!result.ok) {
    if (asJson) return json({ error: result.error }, 400);
    setFlash(cookies, result.error);
    return redirect303('/cabinet');
  }
  if (asJson) return json({ ok: true, id: result.id, message: 'Рейс создан. Вместимость — 4 000 кг и 16 м³.' });
  setFlash(cookies, 'Рейс создан. Вместимость — 4 000 кг и 16 м³.');
  return redirect303(`/cabinet/flights/${result.id}`);
};
