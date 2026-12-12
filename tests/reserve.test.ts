import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { freeCm3, freeGrams } from '../src/lib/assign';
import { resolveCargo } from '../src/lib/cargo';
import { readFlight } from '../src/lib/flight-rows';
import { createFlight } from '../src/lib/flights';
import { yakutskMorning } from '../src/lib/format';
import { wipeOperationalData } from '../src/lib/maintenance';
import { verifyPassword } from '../src/lib/password';
import { prisma } from '../src/lib/prisma';
import { loadProducts } from '../src/lib/quote';
import { cancelOrder, confirmCargo, transferOrder } from '../src/lib/reserve';
import { getSqlite } from '../src/lib/sqlite';
import { toPublicOrder } from '../src/lib/present';
import { seedReference, DISPATCHER_PASSWORD } from '../prisma/seed-reference';

async function directionId(slug: string): Promise<number> {
  const direction = await prisma.direction.findUniqueOrThrow({ where: { slug } });
  return direction.id;
}

describe('резерв, отмена и перенос', () => {
  beforeAll(async () => {
    await seedReference();
  });

  beforeEach(() => {
    wipeOperationalData();
  });

  it('проходит сценарий: второй рейс, затем отмена без повторного возврата места', async () => {
    const id = await directionId('bulunsky');
    const first = createFlight(id, yakutskMorning(7));
    const second = createFlight(id, yakutskMorning(14));
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    getSqlite()
      .prepare('UPDATE Flight SET reservedGrams = 3900000, reservedCm3 = 15850000 WHERE id = ?')
      .run(first.id);

    const products = await loadProducts();
    const cargo = resolveCargo(
      [
        { type: 'product', productId: products.find((item) => item.name.includes('Sunny'))!.id, quantity: 2 },
        { type: 'product', productId: products.find((item) => item.name.includes('Яйца'))!.id, quantity: 4 },
        { type: 'custom', name: 'Запчасти', quantity: 1, weightKg: '13', volumeM3: '0,10' },
      ],
      products,
    );

    const refused = confirmCargo({
      directionId: id,
      customerName: 'Анна Егорова',
      customerContact: '+7 914 000-11-22',
      expectedFlightId: first.id,
      cargo,
    });
    expect(refused.result).toBe('reconfirm');
    if (refused.result !== 'reconfirm') return;
    expect(refused.quote.flight?.id).toBe(second.id);
    expect(getSqlite().prepare('SELECT COUNT(*) AS n FROM "Order"').get()).toEqual({ n: 0 });

    const changed = confirmCargo({
      directionId: id,
      customerName: 'Анна Егорова',
      customerContact: '+7 914 000-11-22',
      expectedFlightId: second.id,
      expectedTotalKopecks: cargo.totalKopecks - 100,
      cargo,
    });
    expect(changed.result).toBe('reconfirm');
    expect(getSqlite().prepare('SELECT COUNT(*) AS n FROM "Order"').get()).toEqual({ n: 0 });
    expect(readFlight(getSqlite(), second.id)?.reservedGrams).toBe(0);

    const saved = confirmCargo({
      directionId: id,
      expectedTotalKopecks: cargo.totalKopecks,
      customerName: 'Анна Егорова',
      customerContact: '+7 914 000-11-22',
      expectedFlightId: second.id,
      cargo,
    });
    expect(saved.result).toBe('confirmed');
    if (saved.result !== 'confirmed') return;
    expect(saved.order.publicNumber).toBe('SG-10001');
    expect(saved.order.totalKopecks).toBe(908_000);
    expect(JSON.stringify(saved.order)).not.toContain('+7 914 000-11-22');

    const after = readFlight(getSqlite(), second.id)!;
    expect(freeGrams(after)).toBe(3_960_000);
    expect(freeCm3(after)).toBe(15_800_000);

    const orderRow = getSqlite().prepare('SELECT id FROM "Order" WHERE publicNumber = ?').get('SG-10001') as { id: number };
    expect(cancelOrder(orderRow.id).result).toBe('cancelled');
    const freed = readFlight(getSqlite(), second.id)!;
    expect(freeGrams(freed)).toBe(4_000_000);
    expect(freeCm3(freed)).toBe(16_000_000);

    expect(cancelOrder(orderRow.id).result).toBe('already');
    const again = readFlight(getSqlite(), second.id)!;
    expect(freeGrams(again)).toBe(4_000_000);
    expect(freeCm3(again)).toBe(16_000_000);
  });

  it('переносит заявку только если на новом рейсе хватает и веса, и объёма', async () => {
    const id = await directionId('ust-yansky');
    const from = createFlight(id, yakutskMorning(7));
    const to = createFlight(id, yakutskMorning(14));
    const tight = createFlight(id, yakutskMorning(21));
    expect(from.ok && to.ok && tight.ok).toBe(true);
    if (!from.ok || !to.ok || !tight.ok) return;

    const cargo = resolveCargo(
      [{ type: 'custom', name: 'Мука сверх каталога', quantity: 1, weightKg: '100', volumeM3: '1' }],
      [],
    );
    const saved = confirmCargo({
      directionId: id,
      customerName: 'Пётр',
      customerContact: 'petr@example.test',
      expectedFlightId: from.id,
      cargo,
    });
    expect(saved.result).toBe('confirmed');
    const orderId = (getSqlite().prepare('SELECT id FROM "Order"').get() as { id: number }).id;

    expect(transferOrder(orderId, to.id).result).toBe('moved');
    expect(freeGrams(readFlight(getSqlite(), from.id)!)).toBe(4_000_000);
    expect(freeCm3(readFlight(getSqlite(), to.id)!)).toBe(15_000_000);

    getSqlite()
      .prepare('UPDATE Flight SET reservedGrams = 3950000, reservedCm3 = 0 WHERE id = ?')
      .run(tight.id);
    const rejected = transferOrder(orderId, tight.id);
    expect(rejected.result).toBe('rejected');
    expect(freeGrams(readFlight(getSqlite(), to.id)!)).toBe(3_900_000);
    expect((getSqlite().prepare('SELECT flightId FROM "Order" WHERE id = ?').get(orderId) as { flightId: number }).flightId).toBe(to.id);
  });

  it('не ставит два рейса одного направления ближе семи суток', async () => {
    const id = await directionId('abyysky');
    expect(createFlight(id, yakutskMorning(7)).ok).toBe(true);
    const tooSoon = createFlight(id, yakutskMorning(10));
    expect(tooSoon.ok).toBe(false);
    expect(createFlight(id, yakutskMorning(14)).ok).toBe(true);
  });

  it('не даёт записать остаток больше вместимости', async () => {
    const id = await directionId('nizhnekolymsky');
    const flight = createFlight(id, yakutskMorning(7));
    expect(flight.ok).toBe(true);
    if (!flight.ok) return;
    expect(() => {
      getSqlite().prepare('UPDATE Flight SET reservedCm3 = reservedCm3 + 1 WHERE id = ? AND reservedCm3 = capacityCm3').run(flight.id);
      getSqlite().prepare('UPDATE Flight SET reservedGrams = capacityGrams + 1 WHERE id = ?').run(flight.id);
    }).toThrow(/CHECK/i);
    expect(freeGrams(readFlight(getSqlite(), flight.id)!)).toBe(4_000_000);
  });

  it('публичная карточка не содержит контакт, пароль сверяется по хешу', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { login: 'dispatcher' } });
    expect(verifyPassword(DISPATCHER_PASSWORD, user.passwordHash)).toBe(true);
    expect(verifyPassword('не-тот', user.passwordHash)).toBe(false);
    const view = toPublicOrder({
      publicNumber: 'SG-1',
      status: 'confirmed',
      directionName: 'Булунский улус',
      center: 'Тикси',
      departsAt: new Date('2026-12-24T01:00:00.000Z'),
      weightGrams: 1000,
      volumeCm3: 1000,
      goodsKopecks: 0,
      deliveryKopecks: 2500,
      totalKopecks: 2500,
      createdAt: new Date(),
      lines: [],
    });
    expect(view).not.toHaveProperty('customerContact');
    expect(JSON.stringify(view)).not.toContain('секрет');
  });
});
