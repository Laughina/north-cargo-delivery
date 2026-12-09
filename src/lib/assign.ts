export type FlightSnapshot = {
  id: number;
  directionId: number;
  departsAt: Date;
  capacityGrams: number;
  capacityCm3: number;
  reservedGrams: number;
  reservedCm3: number;
};

export type SkipReason = 'weight' | 'volume' | 'both';

export type SkippedFlight = {
  flight: FlightSnapshot;
  reason: SkipReason;
};

export function freeGrams(flight: FlightSnapshot): number {
  return flight.capacityGrams - flight.reservedGrams;
}

export function freeCm3(flight: FlightSnapshot): number {
  return flight.capacityCm3 - flight.reservedCm3;
}

export function fits(flight: FlightSnapshot, weightGrams: number, volumeCm3: number): boolean {
  return freeGrams(flight) >= weightGrams && freeCm3(flight) >= volumeCm3;
}

export function skipReason(flight: FlightSnapshot, weightGrams: number, volumeCm3: number): SkipReason | null {
  const weightOk = freeGrams(flight) >= weightGrams;
  const volumeOk = freeCm3(flight) >= volumeCm3;
  if (weightOk && volumeOk) return null;
  if (!weightOk && !volumeOk) return 'both';
  if (!weightOk) return 'weight';
  return 'volume';
}

/**
 * Ближайший будущий рейс, на который весь груз входит и по весу, и по объёму.
 * Более ранние рейсы, куда груз не вошёл, возвращаются вместе с причиной.
 */
export function explainAssignment(
  flights: FlightSnapshot[],
  weightGrams: number,
  volumeCm3: number,
  now: Date,
): { chosen: FlightSnapshot | null; skipped: SkippedFlight[] } {
  const upcoming = flights
    .filter((flight) => flight.departsAt.getTime() > now.getTime())
    .sort((a, b) => a.departsAt.getTime() - b.departsAt.getTime());

  const skipped: SkippedFlight[] = [];
  for (const flight of upcoming) {
    const reason = skipReason(flight, weightGrams, volumeCm3);
    if (!reason) return { chosen: flight, skipped };
    skipped.push({ flight, reason });
  }
  return { chosen: null, skipped };
}

export type LimitingFactor = 'empty' | 'even' | 'weight' | 'volume';

/** Что заполнится раньше. Диспетчер видит это на карточке рейса. */
export function limitingFactor(flight: FlightSnapshot): LimitingFactor {
  if (flight.reservedGrams === 0 && flight.reservedCm3 === 0) return 'empty';
  const weightShare = flight.reservedGrams / flight.capacityGrams;
  const volumeShare = flight.reservedCm3 / flight.capacityCm3;
  if (Math.abs(weightShare - volumeShare) < 0.002) return 'even';
  return weightShare > volumeShare ? 'weight' : 'volume';
}

export function limitingFactorText(factor: LimitingFactor): string {
  switch (factor) {
    case 'empty':
      return 'Рейс свободен: можно занять весь отсек.';
    case 'even':
      return 'Вес и объём заполняются примерно одинаково.';
    case 'weight':
      return 'Ограничение: вес. Килограммы кончатся раньше объёма.';
    case 'volume':
      return 'Ограничение: объём. Кубометры кончатся раньше веса.';
  }
}
