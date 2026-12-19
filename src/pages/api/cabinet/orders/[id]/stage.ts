import type { APIRoute } from 'astro';
import { json } from '../../../../../lib/http';
import { getSqlite } from '../../../../../lib/sqlite';

export const POST: APIRoute = async ({ params, request, locals }) => {
  if (!locals.user) return json({error:'Нужен вход'},401);
  const id = Number(params.id);
  const body = await request.json().catch(() => null);
  const stage = body?.stage;
  if (!Number.isSafeInteger(id) || (stage !== 'transit' && stage !== 'delivered')) {
    return json({error:'Проверьте номер и статус заявки'},400);
  }
  const changed = getSqlite().prepare(
    `UPDATE "Order" SET stage = ? WHERE id = ? AND stage = ? AND status = 'confirmed' AND isSeedHold = 0`
  ).run(stage, id, stage === 'transit' ? 'confirmed' : 'transit');
  if (!changed.changes) return json({error:'Перезагрузите страницу и проверьте текущий статус.'},409);
  return json({message:stage === 'transit' ? 'Груз отправлен' : 'Доставка завершена'});
};
