import type { APIRoute } from 'astro';
import { listCabinetFlights } from '../../../../lib/cabinet';
import { createFlight } from '../../../../lib/flights';
import { parseYakutskLocal } from '../../../../lib/format';
import { errorResponse, json, redirect303, setFlash } from '../../../../lib/http';

export const GET: APIRoute = async () => {
  try {
    return json({ flights: listCabinetFlights() });
  } catch (error) {
    return errorResponse(error);
  }
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const directionId = Number(form.get('directionId'));
  const when = parseYakutskLocal(String(form.get('departsAt') ?? ''));
  if (!Number.isInteger(directionId) || directionId <= 0 || !when) {
    setFlash(cookies, 'Выберите направление и укажите дату отправления.');
    return redirect303('/cabinet');
  }
  const result = createFlight(directionId, when);
  if (!result.ok) {
    setFlash(cookies, result.error);
    return redirect303('/cabinet');
  }
  setFlash(cookies, 'Рейс создан. Вместимость — 4 000 кг и 16 м³.');
  return redirect303(`/cabinet/flights/${result.id}`);
};
