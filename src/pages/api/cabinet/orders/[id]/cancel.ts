import type { APIRoute } from 'astro';
import { cancelOrder } from '../../../../../lib/reserve';
import { redirect303, setFlash } from '../../../../../lib/http';

export const POST: APIRoute = async ({ params, cookies }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) {
    setFlash(cookies, 'Заявка не найдена.');
    return redirect303('/cabinet');
  }
  const result = cancelOrder(id);
  if (result.result === 'missing') {
    setFlash(cookies, 'Заявка не найдена.');
    return redirect303('/cabinet');
  }
  setFlash(
    cookies,
    result.result === 'already'
      ? 'Заявка уже была отменена. Свободное место повторно не увеличилось.'
      : 'Заявка отменена. Вес и объём вернулись на рейс.',
  );
  return redirect303(`/cabinet/flights/${result.flightId}`);
};
