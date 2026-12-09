import { spawn } from 'node:child_process';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { freeCm3, freeGrams } from '../src/lib/assign';
import { resolveCargo } from '../src/lib/cargo';
import { readFlight } from '../src/lib/flight-rows';
import { createFlight } from '../src/lib/flights';
import { yakutskMorning } from '../src/lib/format';
import { wipeOperationalData } from '../src/lib/maintenance';
import { prisma } from '../src/lib/prisma';
import { getSqlite } from '../src/lib/sqlite';
import { seedReference } from '../prisma/seed-reference';

type WorkerResult = { ok: boolean; result?: string; number?: string | null; message?: string };

function raceOnce(payload: unknown, startAt: number): Promise<WorkerResult> {
  const cli = path.join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const worker = path.join(process.cwd(), 'tests', 'race-worker.ts');
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, worker], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: 'file:../data/test.db',
        RACE_PAYLOAD: JSON.stringify(payload),
        RACE_START: String(startAt),
      },
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (chunk) => {
      out += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      err += String(chunk);
    });
    child.on('close', (code) => {
      if (!out) {
        reject(new Error(err || `процесс завершился с кодом ${code}`));
        return;
      }
      resolve(JSON.parse(out) as WorkerResult);
    });
  });
}

describe('две заявки на последнее место', () => {
  beforeAll(async () => {
    await seedReference();
    wipeOperationalData();
    const direction = await prisma.direction.findUniqueOrThrow({ where: { slug: 'allaikhovsky' } });
    const flight = createFlight(direction.id, yakutskMorning(30));
    if (!flight.ok) throw new Error(flight.error);
    // Свободно ровно 100 кг и 0,30 м³ — места хватит только одной заявке 40 кг / 0,20 м³.
    getSqlite()
      .prepare('UPDATE Flight SET reservedGrams = 3900000, reservedCm3 = 15700000 WHERE id = ?')
      .run(flight.id);

    const cargo = resolveCargo(
      [{ type: 'custom', name: 'Последнее место', quantity: 1, weightKg: '40', volumeM3: '0,20' }],
      [],
    );
    const startAt = Date.now() + 6000;
    const base = {
      directionId: direction.id,
      expectedFlightId: flight.id,
      cargo,
    };
    const [first, second] = await Promise.all([
      raceOnce({ ...base, customerName: 'Заявка А', customerContact: 'a@example.test' }, startAt),
      raceOnce({ ...base, customerName: 'Заявка Б', customerContact: 'b@example.test' }, startAt),
    ]);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    const wins = [first, second].filter((item) => item.result === 'confirmed');
    expect(wins).toHaveLength(1);
    const orders = getSqlite().prepare(`SELECT COUNT(*) AS n FROM "Order" WHERE status = 'confirmed'`).get() as { n: number };
    expect(orders.n).toBe(1);
    const left = readFlight(getSqlite(), flight.id)!;
    expect(freeGrams(left)).toBe(60_000);
    expect(freeCm3(left)).toBe(100_000);
  });

  it('оставляет 60 кг и 0,10 м³', () => {
    const flight = getSqlite().prepare('SELECT id FROM Flight').get() as { id: number };
    const left = readFlight(getSqlite(), flight.id)!;
    expect(freeGrams(left)).toBe(60_000);
    expect(freeCm3(left)).toBe(100_000);
  });
});
