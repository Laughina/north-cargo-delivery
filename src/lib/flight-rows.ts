import type Database from 'better-sqlite3';
import type { FlightView } from './present';

type FlightRow = {
  id: number;
  directionId: number;
  departsAt: string;
  capacityGrams: number;
  capacityCm3: number;
  reservedGrams: number;
  reservedCm3: number;
  directionName: string;
  center: string;
};

export function readFlights(db: Database.Database, directionId: number): FlightView[] {
  const rows = db
    .prepare(
      `SELECT Flight.id AS id,
              Flight.directionId AS directionId,
              Flight.departsAt AS departsAt,
              Flight.capacityGrams AS capacityGrams,
              Flight.capacityCm3 AS capacityCm3,
              Flight.reservedGrams AS reservedGrams,
              Flight.reservedCm3 AS reservedCm3,
              Direction.name AS directionName,
              Direction.center AS center
       FROM Flight
       JOIN Direction ON Direction.id = Flight.directionId
       WHERE Flight.directionId = ?
       ORDER BY Flight.departsAt ASC`,
    )
    .all(directionId) as FlightRow[];

  return rows.map((row) => ({
    id: row.id,
    directionId: row.directionId,
    departsAt: new Date(row.departsAt),
    capacityGrams: row.capacityGrams,
    capacityCm3: row.capacityCm3,
    reservedGrams: row.reservedGrams,
    reservedCm3: row.reservedCm3,
    directionName: row.directionName,
    center: row.center,
  }));
}

export function readFlight(db: Database.Database, flightId: number): FlightView | null {
  const row = db
    .prepare(
      `SELECT Flight.id AS id,
              Flight.directionId AS directionId,
              Flight.departsAt AS departsAt,
              Flight.capacityGrams AS capacityGrams,
              Flight.capacityCm3 AS capacityCm3,
              Flight.reservedGrams AS reservedGrams,
              Flight.reservedCm3 AS reservedCm3,
              Direction.name AS directionName,
              Direction.center AS center
       FROM Flight
       JOIN Direction ON Direction.id = Flight.directionId
       WHERE Flight.id = ?`,
    )
    .get(flightId) as FlightRow | undefined;
  if (!row) return null;
  return {
    id: row.id,
    directionId: row.directionId,
    departsAt: new Date(row.departsAt),
    capacityGrams: row.capacityGrams,
    capacityCm3: row.capacityCm3,
    reservedGrams: row.reservedGrams,
    reservedCm3: row.reservedCm3,
    directionName: row.directionName,
    center: row.center,
  };
}
