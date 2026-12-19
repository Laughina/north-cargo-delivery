import type { APIRoute } from 'astro';
import { cancelOrder } from '../../../../../lib/reserve';
import { json, redirect303, setFlash, wantsJson } from '../../../../../lib/http';

function cancelMessage(result: 'cancelled' | 'already'): string {
  return result === 'already'
    ? 'Заявка уже была отменена. Свободное место повторно не увеличилось.'
    : 'Заявка отменена. Вес и объём вернулись на рейс.';
}

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const id = Number(params.id);
  const asJson = wantsJson(request);
  if (!Number.isInteger(id)) {
    if (asJson) return json({ error: 'Заявка не найдена.' }, 404);
    setFlash(cookies, 'Заявка не найдена.');
    return redirect303('/cabinet');
  }
  const result = cancelOrder(id);
  if (result.result === 'missing') {
    if (asJson) return json({ error: 'Заявка не найдена.' }, 404);
    setFlash(cookies, 'Заявка не найдена.');
    return redirect303('/cabinet');
  }
  if (result.result === 'locked') return json({error: 'Отправленный груз нельзя отменить.'},409);
  const message = cancelMessage(result.result);
  if (asJson) return json({ result: result.result, message, flightId: result.flightId });
  setFlash(cookies, message);
  return redirect303(`/cabinet/flights/${result.flightId}`);
};
