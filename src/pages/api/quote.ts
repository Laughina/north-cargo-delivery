import type { APIRoute } from 'astro';
import { buildQuote } from '../../lib/quote';
import { errorResponse, json } from '../../lib/http';
import { parseQuoteRequest } from '../../lib/validate';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const quote = await buildQuote(parseQuoteRequest(body));
    return json(quote);
  } catch (error) {
    return errorResponse(error);
  }
};
