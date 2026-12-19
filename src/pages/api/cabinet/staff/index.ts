import type { APIRoute } from 'astro';
import { json } from '../../../../lib/http';
import { createStaff, readInput } from '../../../../lib/staff';

export const POST: APIRoute = async ({ locals, request }) => {
  const actor = locals.user;
  if (actor?.role !== 'admin') return json({ error: 'Недостаточно прав' }, 403);
  const result = await createStaff(await readInput(request));
  return json(result, result.error ? 400 : 200);
};
