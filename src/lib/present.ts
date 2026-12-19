import { explainAssignment, freeCm3, freeGrams, limitingFactor, type FlightSnapshot, type SkipReason } from './assign';
import type { ResolvedCargo, ResolvedLine } from './cargo';
import { formatWhen, formatWhenLong, quantityLabel } from './format';
import { assignmentText, tariffText } from './messages';
import { quoteDelivery } from './pricing';
import type { FlightBrief, PublicOrderDTO, QuoteDTO, QuoteLineDTO, SkippedBrief } from './types';

export type FlightView = FlightSnapshot & {
  directionName: string;
  center: string;
};

export function pieceLabel(line: Pick<ResolvedLine, 'quantity' | 'piecesPerUnit' | 'pieceOne' | 'pieceFew' | 'pieceMany'>): string | null {
  if (!line.piecesPerUnit || line.piecesPerUnit <= 1 || !line.pieceOne || !line.pieceFew || !line.pieceMany) {
    return null;
  }
  return quantityLabel(line.quantity * line.piecesPerUnit, line.pieceOne, line.pieceFew, line.pieceMany);
}

export function toQuoteLine(line: ResolvedLine): QuoteLineDTO {
  return {
    name: line.name,
    quantityLabel: quantityLabel(line.quantity, line.saleOne, line.saleFew, line.saleMany),
    pieceLabel: pieceLabel(line),
    goodsKopecks: line.totalGoodsKopecks,
    weightGrams: line.totalWeightGrams,
    volumeCm3: line.totalVolumeCm3,
  };
}

export function toFlightBrief(flight: FlightView): FlightBrief {
  return {
    id: flight.id,
    directionId: flight.directionId,
    directionName: flight.directionName,
    center: flight.center,
    departsAt: flight.departsAt.toISOString(),
    whenLabel: formatWhen(flight.departsAt),
    whenLong: formatWhenLong(flight.departsAt),
    freeGrams: freeGrams(flight),
    freeCm3: freeCm3(flight),
    capacityGrams: flight.capacityGrams,
    capacityCm3: flight.capacityCm3,
  };
}

function reasonText(reason: SkipReason): string {
  if (reason === 'volume') return 'не проходит по объёму';
  if (reason === 'weight') return 'не проходит по весу';
  return 'не проходит ни по весу, ни по объёму';
}

/** Сводка, которую витрина показывает до подтверждения. Считается только на сервере. */
export function assembleQuote(cargo: ResolvedCargo, flights: FlightView[], now: Date): QuoteDTO {
  const assignment = explainAssignment(flights, cargo.weightGrams, cargo.volumeCm3, now);
  const byId = new Map(flights.map((flight) => [flight.id, flight]));
  const skipped: SkippedBrief[] = assignment.skipped.flatMap((skip) => {
    const flight = byId.get(skip.flight.id);
    if (!flight) return [];
    return [{ flight: toFlightBrief(flight), reason: skip.reason, reasonText: reasonText(skip.reason) }];
  });
  const chosen = assignment.chosen ? byId.get(assignment.chosen.id) ?? null : null;

  return {
    weightGrams: cargo.weightGrams,
    volumeCm3: cargo.volumeCm3,
    goodsKopecks: cargo.goodsKopecks,
    deliveryByWeightKopecks: cargo.delivery.byWeightKopecks,
    deliveryByVolumeKopecks: cargo.delivery.byVolumeKopecks,
    deliveryKopecks: cargo.delivery.kopecks,
    totalKopecks: cargo.totalKopecks,
    deliveryBasis: cargo.delivery.basis,
    tariffText: tariffText(cargo.weightGrams, cargo.volumeCm3, cargo.delivery),
    explanation: assignmentText(
      skipped.map((skip) => ({
        whenLabel: skip.flight.whenLabel,
        reason: skip.reason,
        freeGrams: skip.flight.freeGrams,
        freeCm3: skip.flight.freeCm3,
      })),
      chosen ? formatWhen(chosen.departsAt) : null,
      cargo.weightGrams,
      cargo.volumeCm3,
    ),
    lines: cargo.lines.map(toQuoteLine),
    flight: chosen ? toFlightBrief(chosen) : null,
    skipped,
  };
}

export type PublicOrderSource = {
  publicNumber: string;
  status: string;
  directionName: string;
  center: string;
  departsAt: Date | null;
  weightGrams: number;
  volumeCm3: number;
  goodsKopecks: number;
  deliveryKopecks: number;
  totalKopecks: number;
  createdAt: Date;
  lines: ResolvedLine[];
};

export function statusLabel(status: string): string {
  if (status === 'transit') return 'В пути';
  if (status === 'delivered') return 'Доставлен';
  if (status === 'confirmed') return 'Подтверждена';
  if (status === 'cancelled') return 'Отменена';
  return status;
}

/** Публичная карточка заявки. Имени и телефона здесь нет — их видит только диспетчер. */
export function toPublicOrder(order: PublicOrderSource): PublicOrderDTO {
  const delivery = quoteDelivery(order.weightGrams, order.volumeCm3);
  return {
    publicNumber: order.publicNumber,
    status: order.status === 'transit' || order.status === 'delivered' || order.status === 'cancelled' ? order.status : 'confirmed',
    statusLabel: statusLabel(order.status),
    directionName: order.directionName,
    center: order.center,
    departsAt: order.departsAt ? order.departsAt.toISOString() : null,
    whenLabel: order.departsAt ? formatWhenLong(order.departsAt) : null,
    weightGrams: order.weightGrams,
    volumeCm3: order.volumeCm3,
    goodsKopecks: order.goodsKopecks,
    deliveryKopecks: order.deliveryKopecks,
    totalKopecks: order.totalKopecks,
    tariffText: tariffText(order.weightGrams, order.volumeCm3, delivery),
    lines: order.lines.map(toQuoteLine),
    createdAt: order.createdAt.toISOString(),
  };
}

export { limitingFactor };
