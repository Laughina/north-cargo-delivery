import type { APIRoute } from 'astro';
import { getPublicOrderByNumber } from '../../../lib/catalog';
import { errorResponse, json } from '../../../lib/http';

export const GET: APIRoute = async ({ params }) => {
  try {
    const number = params.number ?? '';
    const order = await getPublicOrderByNumber(number);
    if (!order) return json({ error: 'Заявка не найдена.' }, 404);
    return json(order);
  } catch (error) {
    return errorResponse(error);
  }
};
