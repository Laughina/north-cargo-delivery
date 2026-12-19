import type { ResolvedCargo, ResolvedLine } from './cargo';
import { readFlights } from './flight-rows';
import { dateChangedText, reconfirmText } from './messages';
import { assembleQuote, toPublicOrder, type PublicOrderSource } from './present';
import { getSqlite } from './sqlite';
import type { ConfirmResult, PublicOrderDTO } from './types';
import { formatWhen } from './format';

export type ConfirmCargoInput = {
  directionId: number;
  customerName: string;
  customerContact: string;
  expectedFlightId: number;
  expectedTotalKopecks?: number;
  cargo: ResolvedCargo;
  now?: Date;
};

type OrderRow = {
  id: number;
  publicNumber: string;
  directionId: number;
  flightId: number | null;
  customerName: string;
  customerContact: string;
  status: string;
  goodsKopecks: number;
  deliveryKopecks: number;
  totalKopecks: number;
  weightGrams: number;
  volumeCm3: number;
  isSeedHold: number;
  createdAt: string;
  cancelledAt: string | null;
  directionName: string;
  center: string;
  departsAt: string | null;
};

type LineRow = {
  kind: string;
  productId: number | null;
  name: string;
  quantity: number;
  unitWeightGrams: number;
  unitVolumeCm3: number;
  unitPriceKopecks: number;
  piecesPerUnit: number | null;
  pieceOne: string | null;
  pieceFew: string | null;
  pieceMany: string | null;
  saleOne: string;
  saleFew: string;
  saleMany: string;
};

/**
 * Резерв места на рейсе.
 *
 * Две заявки могут подтверждаться одновременно, когда свободного места
 * хватает только на одну. Проверка «сначала прочитали остаток, потом записали»
 * в таком случае сохраняет обе.
 *
 * Подтверждение идёт одной немедленной транзакцией SQLite (BEGIN IMMEDIATE):
 * вторая ждёт, пока первая не запишет результат. Занятый вес и объём
 * увеличивает условный UPDATE — он проходит, только если оба остатка
 * всё ещё достаточны. Если строка не обновилась, заявку не создаём
 * и просим подтвердить другую дату.
 *
 * Отмена устроена так же: статус меняется с «подтверждена» только один раз,
 * и только тогда место возвращается. Повторная отмена остаток не увеличивает.
 */
export function confirmCargo(input: ConfirmCargoInput): ConfirmResult {
  const now = input.now ?? new Date();
  const db = getSqlite();

  const txn = db.transaction(() => {
    const direction = db.prepare('SELECT id FROM Direction WHERE id = ?').get(input.directionId) as { id: number } | undefined;
    if (!direction) {
      return {
        result: 'unavailable' as const,
        message: 'Направление не найдено.',
        quote: assembleQuote(input.cargo, [], now),
      };
    }

    const flights = readFlights(db, input.directionId);
    const quote = assembleQuote(input.cargo, flights, now);
    if (!quote.flight) {
      return {
        result: 'unavailable' as const,
        message: quote.explanation,
        quote,
      };
    }

    if (quote.flight.id !== input.expectedFlightId) {
      return { result: 'reconfirm' as const, message: dateChangedText(quote.flight.whenLabel), quote };
    }
    if (input.expectedTotalKopecks !== undefined && quote.totalKopecks !== input.expectedTotalKopecks) {
      return { result: 'reconfirm' as const, message: 'Стоимость изменилась. Проверьте сумму и подтвердите заявку ещё раз.', quote };
    }

    const reserved = db
      .prepare(
        `UPDATE Flight
         SET reservedGrams = reservedGrams + @weight,
             reservedCm3 = reservedCm3 + @volume
         WHERE id = @id
           AND (capacityGrams - reservedGrams) >= @weight
           AND (capacityCm3 - reservedCm3) >= @volume`,
      )
      .run({
        id: quote.flight.id,
        weight: input.cargo.weightGrams,
        volume: input.cargo.volumeCm3,
      });

    if (reserved.changes !== 1) {
      const fresh = readFlights(db, input.directionId);
      const again = assembleQuote(input.cargo, fresh, now);
      const shownWhen = quote.flight.whenLabel;
      if (!again.flight) {
        return {
          result: 'unavailable' as const,
          message: reconfirmText(shownWhen, null),
          quote: again,
        };
      }
      return {
        result: 'reconfirm' as const,
        message: reconfirmText(shownWhen, again.flight.whenLabel),
        quote: again,
      };
    }

    const bumped = db.prepare(`UPDATE Counter SET value = value + 1 WHERE id = 'order'`).run();
    if (bumped.changes !== 1) {
      throw new Error('Счётчик заявок не найден. Запустите npm run setup.');
    }
    const counter = db.prepare(`SELECT value FROM Counter WHERE id = 'order'`).get() as { value: number };
    const publicNumber = `SG-${String(counter.value).padStart(5, '0')}`;
    const createdAt = now.toISOString();

    const inserted = db
      .prepare(
        `INSERT INTO "Order" (
           publicNumber, directionId, flightId, customerName, customerContact, status,
           goodsKopecks, deliveryKopecks, totalKopecks, weightGrams, volumeCm3,
           isSeedHold, createdAt
         ) VALUES (
           @publicNumber, @directionId, @flightId, @customerName, @customerContact, 'confirmed',
           @goodsKopecks, @deliveryKopecks, @totalKopecks, @weightGrams, @volumeCm3,
           0, @createdAt
         )`,
      )
      .run({
        publicNumber,
        directionId: input.directionId,
        flightId: quote.flight.id,
        customerName: input.customerName,
        customerContact: input.customerContact,
        goodsKopecks: input.cargo.goodsKopecks,
        deliveryKopecks: input.cargo.delivery.kopecks,
        totalKopecks: input.cargo.totalKopecks,
        weightGrams: input.cargo.weightGrams,
        volumeCm3: input.cargo.volumeCm3,
        createdAt,
      });

    const orderId = Number(inserted.lastInsertRowid);
    insertLines(db, orderId, input.cargo.lines);
    return { result: 'confirmed' as const, order: readPublicOrder(db, orderId) };
  });

  return txn.immediate();
}

function insertLines(db: ReturnType<typeof getSqlite>, orderId: number, lines: ResolvedLine[]): void {
  const insert = db.prepare(
    `INSERT INTO OrderLine (
       orderId, kind, productId, name, quantity,
       unitWeightGrams, unitVolumeCm3, unitPriceKopecks,
       piecesPerUnit, pieceOne, pieceFew, pieceMany,
       saleOne, saleFew, saleMany
     ) VALUES (
       @orderId, @kind, @productId, @name, @quantity,
       @unitWeightGrams, @unitVolumeCm3, @unitPriceKopecks,
       @piecesPerUnit, @pieceOne, @pieceFew, @pieceMany,
       @saleOne, @saleFew, @saleMany
     )`,
  );
  for (const line of lines) {
    insert.run({
      orderId,
      kind: line.kind,
      productId: line.productId,
      name: line.name,
      quantity: line.quantity,
      unitWeightGrams: line.unitWeightGrams,
      unitVolumeCm3: line.unitVolumeCm3,
      unitPriceKopecks: line.unitPriceKopecks,
      piecesPerUnit: line.piecesPerUnit,
      pieceOne: line.pieceOne,
      pieceFew: line.pieceFew,
      pieceMany: line.pieceMany,
      saleOne: line.saleOne,
      saleFew: line.saleFew,
      saleMany: line.saleMany,
    });
  }
}

export type CancelResult =
  | { result: 'cancelled'; flightId: number }
  | { result: 'locked'; flightId: number }
  | { result: 'already'; flightId: number }
  | { result: 'missing' };

export function cancelOrder(orderId: number, now = new Date()): CancelResult {
  const db = getSqlite();
  const txn = db.transaction(() => {
    const order = db
      .prepare('SELECT id, status, stage, flightId, weightGrams, volumeCm3 FROM "Order" WHERE id = ?')
      .get(orderId) as
      | { id: number; status: string; stage: string; flightId: number | null; weightGrams: number; volumeCm3: number }
      | undefined;
    if (!order || order.flightId === null) return { result: 'missing' as const };

    if (order.stage !== 'confirmed') return { result: 'locked' as const, flightId: order.flightId };
    const changed = db
      .prepare(
        `UPDATE "Order"
         SET status = 'cancelled', cancelledAt = @at
         WHERE id = @id AND status = 'confirmed'`,
      )
      .run({ id: orderId, at: now.toISOString() });

    if (changed.changes !== 1) {
      return { result: 'already' as const, flightId: order.flightId };
    }

    const freed = db
      .prepare(
        `UPDATE Flight
         SET reservedGrams = reservedGrams - @weight,
             reservedCm3 = reservedCm3 - @volume
         WHERE id = @flightId
           AND reservedGrams >= @weight
           AND reservedCm3 >= @volume`,
      )
      .run({
        flightId: order.flightId,
        weight: order.weightGrams,
        volume: order.volumeCm3,
      });
    if (freed.changes !== 1) {
      throw new Error('Не удалось вернуть место на рейс.');
    }
    return { result: 'cancelled' as const, flightId: order.flightId };
  });
  return txn.immediate();
}

export type TransferResult =
  | { result: 'moved'; fromFlightId: number; toFlightId: number }
  | { result: 'rejected'; message: string; flightId: number | null };

export function transferOrder(orderId: number, targetFlightId: number, now = new Date()): TransferResult {
  const db = getSqlite();
  const txn = db.transaction(() => {
    const order = db
      .prepare(
        `SELECT id, status, stage, flightId, directionId, weightGrams, volumeCm3
         FROM "Order" WHERE id = ?`,
      )
      .get(orderId) as
      | { id: number; status: string; stage: string; flightId: number | null; directionId: number; weightGrams: number; volumeCm3: number }
      | undefined;
    if (!order || order.flightId === null) {
      return { result: 'rejected' as const, message: 'Заявка не найдена.', flightId: null };
    }
    if (order.status !== 'confirmed' || order.stage !== 'confirmed') {
      return { result: 'rejected' as const, message: 'Переносить можно только подтверждённую заявку.', flightId: order.flightId };
    }
    if (order.flightId === targetFlightId) {
      return { result: 'rejected' as const, message: 'Заявка уже стоит на этом рейсе.', flightId: order.flightId };
    }

    const target = readFlights(db, order.directionId).find((flight) => flight.id === targetFlightId) ?? null;
    const direct = target ?? null;
    if (!direct) {
      const other = db.prepare('SELECT directionId, departsAt FROM Flight WHERE id = ?').get(targetFlightId) as
        | { directionId: number; departsAt: string }
        | undefined;
      if (!other) {
        return { result: 'rejected' as const, message: 'Рейс не найден.', flightId: order.flightId };
      }
      if (other.directionId !== order.directionId) {
        return {
          result: 'rejected' as const,
          message: 'Перенос возможен только на рейс того же направления.',
          flightId: order.flightId,
        };
      }
    }
    const flight = direct ?? null;
    if (!flight) {
      return { result: 'rejected' as const, message: 'Рейс не найден.', flightId: order.flightId };
    }
    if (flight.departsAt.getTime() <= now.getTime()) {
      return { result: 'rejected' as const, message: 'На прошедший рейс переносить нельзя.', flightId: order.flightId };
    }

    const taken = db
      .prepare(
        `UPDATE Flight
         SET reservedGrams = reservedGrams + @weight,
             reservedCm3 = reservedCm3 + @volume
         WHERE id = @id
           AND (capacityGrams - reservedGrams) >= @weight
           AND (capacityCm3 - reservedCm3) >= @volume`,
      )
      .run({ id: flight.id, weight: order.weightGrams, volume: order.volumeCm3 });
    if (taken.changes !== 1) {
      return {
        result: 'rejected' as const,
        message: `На рейсе ${formatWhen(flight.departsAt)} не хватает веса или объёма. Заявка осталась на прежнем месте.`,
        flightId: order.flightId,
      };
    }

    const released = db
      .prepare(
        `UPDATE Flight
         SET reservedGrams = reservedGrams - @weight,
             reservedCm3 = reservedCm3 - @volume
         WHERE id = @id
           AND reservedGrams >= @weight
           AND reservedCm3 >= @volume`,
      )
      .run({ id: order.flightId, weight: order.weightGrams, volume: order.volumeCm3 });
    if (released.changes !== 1) {
      throw new Error('Не удалось снять бронь со старого рейса.');
    }

    db.prepare('UPDATE "Order" SET flightId = ? WHERE id = ?').run(flight.id, order.id);
    return { result: 'moved' as const, fromFlightId: order.flightId, toFlightId: flight.id };
  });
  return txn.immediate();
}

function lineToResolved(row: LineRow): ResolvedLine {
  return {
    kind: row.kind === 'custom' ? 'custom' : 'product',
    productId: row.productId,
    name: row.name,
    quantity: row.quantity,
    unitWeightGrams: row.unitWeightGrams,
    unitVolumeCm3: row.unitVolumeCm3,
    unitPriceKopecks: row.unitPriceKopecks,
    piecesPerUnit: row.piecesPerUnit,
    pieceOne: row.pieceOne,
    pieceFew: row.pieceFew,
    pieceMany: row.pieceMany,
    saleOne: row.saleOne,
    saleFew: row.saleFew,
    saleMany: row.saleMany,
    totalWeightGrams: row.quantity * row.unitWeightGrams,
    totalVolumeCm3: row.quantity * row.unitVolumeCm3,
    totalGoodsKopecks: row.quantity * row.unitPriceKopecks,
  };
}

function readOrderRow(db: ReturnType<typeof getSqlite>, orderId: number): OrderRow | undefined {
  return db
    .prepare(
      `SELECT "Order".id AS id,
              "Order".publicNumber AS publicNumber,
              "Order".directionId AS directionId,
              "Order".flightId AS flightId,
              "Order".customerName AS customerName,
              "Order".customerContact AS customerContact,
              CASE WHEN "Order".status = 'cancelled' THEN 'cancelled' ELSE "Order".stage END AS status,
              "Order".goodsKopecks AS goodsKopecks,
              "Order".deliveryKopecks AS deliveryKopecks,
              "Order".totalKopecks AS totalKopecks,
              "Order".weightGrams AS weightGrams,
              "Order".volumeCm3 AS volumeCm3,
              "Order".isSeedHold AS isSeedHold,
              "Order".createdAt AS createdAt,
              "Order".cancelledAt AS cancelledAt,
              Direction.name AS directionName,
              Direction.center AS center,
              Flight.departsAt AS departsAt
       FROM "Order"
       JOIN Direction ON Direction.id = "Order".directionId
       LEFT JOIN Flight ON Flight.id = "Order".flightId
       WHERE "Order".id = ?`,
    )
    .get(orderId) as OrderRow | undefined;
}

function readLines(db: ReturnType<typeof getSqlite>, orderId: number): ResolvedLine[] {
  const rows = db
    .prepare(
      `SELECT kind, productId, name, quantity, unitWeightGrams, unitVolumeCm3, unitPriceKopecks,
              piecesPerUnit, pieceOne, pieceFew, pieceMany, saleOne, saleFew, saleMany
       FROM OrderLine WHERE orderId = ? ORDER BY id ASC`,
    )
    .all(orderId) as LineRow[];
  return rows.map(lineToResolved);
}

export function readPublicOrder(db: ReturnType<typeof getSqlite>, orderId: number): PublicOrderDTO {
  const row = readOrderRow(db, orderId);
  if (!row) throw new Error('Заявка не найдена сразу после записи.');
  return toPublicOrder(orderSource(row, readLines(db, orderId)));
}

export function orderSource(row: OrderRow, lines: ResolvedLine[]): PublicOrderSource {
  return {
    publicNumber: row.publicNumber,
    status: row.status,
    directionName: row.directionName,
    center: row.center,
    departsAt: row.departsAt ? new Date(row.departsAt) : null,
    weightGrams: row.weightGrams,
    volumeCm3: row.volumeCm3,
    goodsKopecks: row.goodsKopecks,
    deliveryKopecks: row.deliveryKopecks,
    totalKopecks: row.totalKopecks,
    createdAt: new Date(row.createdAt),
    lines,
  };
}

export type { OrderRow, LineRow };
