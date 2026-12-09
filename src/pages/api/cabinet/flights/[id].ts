import type { APIRoute } from 'astro';
import { getCabinetFlight } from '../../../../lib/cabinet';
import { json } from '../../../../lib/http';

export const GET: APIRoute = async ({ params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return json({ error: 'Рейс не найден.' }, 404);
  const flight = getCabinetFlight(id);
  if (!flight) return json({ error: 'Рейс не найден.' }, 404);
  return json(flight);
};
