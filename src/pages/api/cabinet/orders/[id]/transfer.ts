import type { APIRoute } from 'astro';
import { json, redirect303, setFlash, wantsJson } from '../../../../../lib/http';
import { transferOrder } from '../../../../../lib/reserve';

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const id = Number(params.id);
  const asJson = wantsJson(request);
  let flightId = 0;
  if (asJson && (request.headers.get('content-type') ?? '').includes('application/json')) {
    const body = (await request.json().catch(() => null)) as { flightId?: unknown } | null;
    flightId = Number(body?.flightId);
  } else {
    const form = await request.formData();
    flightId = Number(form.get('flightId'));
  }
  if (!Number.isInteger(id) || !Number.isInteger(flightId)) {
    const message = 'Не выбран рейс для переноса.';
    if (asJson) return json({ error: message }, 400);
    setFlash(cookies, message);
    return redirect303('/cabinet');
  }
  const result = transferOrder(id, flightId);
  if (result.result === 'moved') {
    const message = 'Заявка перенесена. Оба лимита проверены, место на старом рейсе освободилось.';
    if (asJson) return json({ result: 'moved', message, flightId: result.toFlightId });
    setFlash(cookies, message);
    return redirect303(`/cabinet/flights/${result.toFlightId}`);
  }
  if (asJson) return json({ result: 'rejected', message: result.message, flightId: result.flightId }, 409);
  setFlash(cookies, result.message);
  return redirect303(result.flightId ? `/cabinet/flights/${result.flightId}` : '/cabinet');
};
