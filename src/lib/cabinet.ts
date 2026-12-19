import { freeCm3, freeGrams, limitingFactor, limitingFactorText } from './assign';
import type { ResolvedLine } from './cargo';
import { formatPercent, formatWhenLong } from './format';
import { readFlight, readFlights } from './flight-rows';
import { orderSource, type LineRow, type OrderRow } from './reserve';
import { toPublicOrder } from './present';
import { getSqlite } from './sqlite';
import type { CabinetOrderDTO } from './types';

export type CabinetFlight = {
  id: number;
  directionId: number;
  directionName: string;
  center: string;
  departsAt: string;
  whenLabel: string;
  upcoming: boolean;
  capacityGrams: number;
  capacityCm3: number;
  reservedGrams: number;
  reservedCm3: number;
  freeGrams: number;
  freeCm3: number;
  weightPercent: string;
  volumePercent: string;
  weightBar: number;
  volumeBar: number;
  limitingText: string;
  orderCount: number;
};

export type CabinetFlightDetail = CabinetFlight & {
  orders: CabinetOrderDTO[];
  transferTargets: { id: number; label: string; fitsWeight: number; fitsVolume: number }[];
};

function bar(used: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Math.max(0, Math.min(100, (used / capacity) * 100));
}

function toCabinetFlight(flight: ReturnType<typeof readFlights>[number], orderCount: number, now: Date): CabinetFlight {
  return {
    id: flight.id,
    directionId: flight.directionId,
    directionName: flight.directionName,
    center: flight.center,
    departsAt: flight.departsAt.toISOString(),
    whenLabel: formatWhenLong(flight.departsAt),
    upcoming: flight.departsAt.getTime() > now.getTime(),
    capacityGrams: flight.capacityGrams,
    capacityCm3: flight.capacityCm3,
    reservedGrams: flight.reservedGrams,
    reservedCm3: flight.reservedCm3,
    freeGrams: freeGrams(flight),
    freeCm3: freeCm3(flight),
    weightPercent: formatPercent(flight.reservedGrams, flight.capacityGrams),
    volumePercent: formatPercent(flight.reservedCm3, flight.capacityCm3),
    weightBar: bar(flight.reservedGrams, flight.capacityGrams),
    volumeBar: bar(flight.reservedCm3, flight.capacityCm3),
    limitingText: limitingFactorText(limitingFactor(flight)),
    orderCount,
  };
}

export function listCabinetFlights(now = new Date()): CabinetFlight[] {
  const db = getSqlite();
  const directions = db.prepare('SELECT id FROM Direction ORDER BY sortOrder ASC, id ASC').all() as { id: number }[];
  const counts = db.prepare('SELECT flightId, COUNT(*) AS count FROM "Order" GROUP BY flightId').all() as {
    flightId: number;
    count: number;
  }[];
  const countByFlight = new Map(counts.map((row) => [row.flightId, row.count]));
  const flights = directions.flatMap((direction) => readFlights(db, direction.id));
  return flights
    .map((flight) => toCabinetFlight(flight, countByFlight.get(flight.id) ?? 0, now))
    .sort((a, b) => a.departsAt.localeCompare(b.departsAt));
}

export function getCabinetFlight(flightId: number, now = new Date()): CabinetFlightDetail | null {
  const db = getSqlite();
  const flight = readFlight(db, flightId);
  if (!flight) return null;
  const orders = db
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
       WHERE "Order".flightId = ?
       ORDER BY CASE "Order".status WHEN 'confirmed' THEN 0 ELSE 1 END, "Order".id ASC`,
    )
    .all(flightId) as OrderRow[];

  const lineStmt = db.prepare(
    `SELECT kind, productId, name, quantity, unitWeightGrams, unitVolumeCm3, unitPriceKopecks,
            piecesPerUnit, pieceOne, pieceFew, pieceMany, saleOne, saleFew, saleMany
     FROM OrderLine WHERE orderId = ? ORDER BY id ASC`,
  );

  const cabinetOrders: CabinetOrderDTO[] = orders.map((row) => {
    const lines = (lineStmt.all(row.id) as LineRow[]).map(toResolved);
    const pub = toPublicOrder(orderSource(row, lines));
    return {
      ...pub,
      id: row.id,
      customerName: row.customerName,
      customerContact: row.customerContact,
      isSeedHold: row.isSeedHold === 1,
      flightId: row.flightId,
    };
  });

  const siblings = readFlights(db, flight.directionId).filter(
    (candidate) => candidate.id !== flight.id && candidate.departsAt.getTime() > now.getTime(),
  );

  return {
    ...toCabinetFlight(flight, cabinetOrders.length, now),
    orders: cabinetOrders,
    transferTargets: siblings.map((candidate) => ({
      id: candidate.id,
      label: formatWhenLong(candidate.departsAt),
      fitsWeight: freeGrams(candidate),
      fitsVolume: freeCm3(candidate),
    })),
  };
}

function toResolved(row: LineRow): ResolvedLine {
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

export function targetFits(freeWeight: number, freeVolume: number, weight: number, volume: number): boolean {
  return freeWeight >= weight && freeVolume >= volume;
}
