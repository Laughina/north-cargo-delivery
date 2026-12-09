import { FLIGHT_CAPACITY_CM3, FLIGHT_CAPACITY_GRAMS, WEEK_MS } from './constants';
import { formatWhen } from './format';
import { getSqlite } from './sqlite';

export type CreateFlightResult = { ok: true; id: number } | { ok: false; error: string };

/** Новый рейс направления. Ближе семи суток к уже назначенному сервер его не ставит. */
export function createFlight(directionId: number, departsAt: Date, now = new Date()): CreateFlightResult {
  if (Number.isNaN(departsAt.getTime())) {
    return { ok: false, error: 'Укажите дату и время отправления.' };
  }
  if (departsAt.getTime() <= now.getTime()) {
    return { ok: false, error: 'Дата отправления должна быть в будущем.' };
  }

  const db = getSqlite();
  const txn = db.transaction(() => {
    const direction = db.prepare('SELECT id, name FROM Direction WHERE id = ?').get(directionId) as
      | { id: number; name: string }
      | undefined;
    if (!direction) return { ok: false as const, error: 'Направление не найдено.' };

    const existing = db.prepare('SELECT departsAt FROM Flight WHERE directionId = ?').all(directionId) as { departsAt: string }[];
    for (const flight of existing) {
      const diff = Math.abs(new Date(flight.departsAt).getTime() - departsAt.getTime());
      if (diff < WEEK_MS) {
        return {
          ok: false as const,
          error: `По направлению «${direction.name}» рейс уже есть на ${formatWhen(new Date(flight.departsAt))} по Якутску. Следующий можно поставить не раньше чем через 7 суток.`,
        };
      }
    }

    const inserted = db
      .prepare(
        `INSERT INTO Flight (directionId, departsAt, capacityGrams, capacityCm3, reservedGrams, reservedCm3, createdAt)
         VALUES (@directionId, @departsAt, @capacityGrams, @capacityCm3, 0, 0, @createdAt)`,
      )
      .run({
        directionId,
        departsAt: departsAt.toISOString(),
        capacityGrams: FLIGHT_CAPACITY_GRAMS,
        capacityCm3: FLIGHT_CAPACITY_CM3,
        createdAt: now.toISOString(),
      });
    return { ok: true as const, id: Number(inserted.lastInsertRowid) };
  });

  return txn.immediate();
}
