import { describe, expect, it } from 'vitest';
import { explainAssignment, freeCm3, freeGrams } from '../src/lib/assign';
import { assignmentText } from '../src/lib/messages';
import { formatWhen } from '../src/lib/format';
import { resolveCargo } from '../src/lib/cargo';
import type { ProductRecord } from '../src/lib/cargo';

const sunny: ProductRecord = {
  id: 1,
  name: 'Масло подсолнечное Sunny Gold',
  active: true,
  saleOne: 'ящик',
  saleFew: 'ящика',
  saleMany: 'ящиков',
  piecesPerUnit: 12,
  pieceOne: 'бутылка',
  pieceFew: 'бутылки',
  pieceMany: 'бутылок',
  weightGrams: 12_000,
  volumeCm3: 40_000,
  priceKopecks: 180_000,
};

const eggs: ProductRecord = {
  id: 2,
  name: 'Яйца куриные',
  active: true,
  saleOne: 'десяток',
  saleFew: 'десятка',
  saleMany: 'десятков',
  piecesPerUnit: 10,
  pieceOne: 'яйцо',
  pieceFew: 'яйца',
  pieceMany: 'яиц',
  weightGrams: 750,
  volumeCm3: 5_000,
  priceKopecks: 12_000,
};

describe('подбор рейса из сценария защиты', () => {
  const now = new Date('2026-12-09T00:00:00.000Z');
  const first = new Date('2026-12-17T01:00:00.000Z');
  const second = new Date('2026-12-24T01:00:00.000Z');

  const cargo = resolveCargo(
    [
      { type: 'product', productId: 1, quantity: 2 },
      { type: 'product', productId: 2, quantity: 4 },
      { type: 'custom', name: 'Запчасти', quantity: 1, weightKg: '13', volumeM3: '0,10' },
    ],
    [sunny, eggs],
  );

  const flights = [
    {
      id: 1,
      directionId: 1,
      departsAt: first,
      capacityGrams: 4_000_000,
      capacityCm3: 16_000_000,
      reservedGrams: 3_900_000,
      reservedCm3: 15_850_000,
    },
    {
      id: 2,
      directionId: 1,
      departsAt: second,
      capacityGrams: 4_000_000,
      capacityCm3: 16_000_000,
      reservedGrams: 0,
      reservedCm3: 0,
    },
  ];

  it('собирает 40 кг, 0,20 м³ и товары на 4 080 ₽, четыре десятка — 40 яиц', () => {
    expect(cargo.weightGrams).toBe(40_000);
    expect(cargo.volumeCm3).toBe(200_000);
    expect(cargo.goodsKopecks).toBe(408_000);
    expect(cargo.delivery.kopecks).toBe(500_000);
    expect(cargo.totalKopecks).toBe(908_000);
    const eggLine = cargo.lines[1];
    expect(eggLine && eggLine.quantity * (eggLine.piecesPerUnit ?? 0)).toBe(40);
  });

  it('пропускает ближний рейс по объёму и берёт рейс через неделю', () => {
    const assignment = explainAssignment(flights, cargo.weightGrams, cargo.volumeCm3, now);
    expect(freeGrams(flights[0]!)).toBe(100_000);
    expect(freeCm3(flights[0]!)).toBe(150_000);
    expect(assignment.skipped).toHaveLength(1);
    expect(assignment.skipped[0]?.reason).toBe('volume');
    expect(assignment.chosen?.id).toBe(2);

    const text = assignmentText(
      assignment.skipped.map((skip) => ({
        whenLabel: formatWhen(skip.flight.departsAt),
        reason: skip.reason,
        freeGrams: freeGrams(skip.flight),
        freeCm3: freeCm3(skip.flight),
      })),
      assignment.chosen ? formatWhen(assignment.chosen.departsAt) : null,
      cargo.weightGrams,
      cargo.volumeCm3,
    );
    expect(text).toContain('0,15 м³');
    expect(text).toContain('0,20 м³');
    expect(text).toContain('100 кг');
    expect(text).toContain('24 декабря 2026');
  });
});
