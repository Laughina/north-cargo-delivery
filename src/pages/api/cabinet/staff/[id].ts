import type { APIRoute } from 'astro';
import { json } from '../../../../lib/http';
import { changeStaff, readInput } from '../../../../lib/staff';

export const PATCH: APIRoute = async ({ locals, request, params }) => {
  const actor = locals.user;
  if (actor?.role !== 'admin') return json({ error: 'Недостаточно прав' }, 403);
  const input = await readInput(request);
  const result = await changeStaff(actor.id, Number(params.id), input.role);
  return json(result, result.error ? 400 : 200);
};

export const DELETE: APIRoute = async ({ locals, params }) => {
  const actor = locals.user;
  if (actor?.role !== 'admin') return json({ error: 'Недостаточно прав' }, 403);
  const result = await changeStaff(actor.id, Number(params.id), undefined, true);
  return json(result, result.error ? 400 : 200);
};
