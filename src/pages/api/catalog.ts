import type { APIRoute } from 'astro';
import { listCatalog } from '../../lib/catalog';
import { errorResponse, json } from '../../lib/http';

export const GET: APIRoute = async () => {
  try {
    return json(await listCatalog());
  } catch (error) {
    return errorResponse(error);
  }
};
