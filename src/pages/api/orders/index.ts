import type { APIRoute } from 'astro';
import { errorResponse, json } from '../../../lib/http';
import { confirmRequest } from '../../../lib/quote';
import { parseConfirmRequest } from '../../../lib/validate';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const result = await confirmRequest(parseConfirmRequest(body));
    return json(result);
  } catch (error) {
    return errorResponse(error);
  }
};
