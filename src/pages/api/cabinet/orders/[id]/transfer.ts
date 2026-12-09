import type { APIRoute } from 'astro';
import { redirect303, setFlash } from '../../../../../lib/http';
import { transferOrder } from '../../../../../lib/reserve';

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const id = Number(params.id);
  const form = await request.formData();
  const flightId = Number(form.get('flightId'));
  if (!Number.isInteger(id) || !Number.isInteger(flightId)) {
    setFlash(cookies, 'Не выбран рейс для переноса.');
    return redirect303('/cabinet');
  }
  const result = transferOrder(id, flightId);
  if (result.result === 'moved') {
    setFlash(cookies, 'Заявка перенесена. Оба лимита проверены, место на старом рейсе освободилось.');
    return redirect303(`/cabinet/flights/${result.toFlightId}`);
  }
  setFlash(cookies, result.message);
  return redirect303(result.flightId ? `/cabinet/flights/${result.flightId}` : '/cabinet');
};
