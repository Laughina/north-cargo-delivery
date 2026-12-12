import { resolveCargo, type ProductRecord } from './cargo';
import { UserFacingError } from './errors';
import { readFlights } from './flight-rows';
import { prisma } from './prisma';
import { assembleQuote } from './present';
import { confirmCargo } from './reserve';
import { getSqlite } from './sqlite';
import type { ConfirmResult, QuoteDTO } from './types';
import type { ConfirmRequest, QuoteRequest } from './validate';

export async function loadProducts(): Promise<ProductRecord[]> {
  const rows = await prisma.product.findMany({ orderBy: { sortOrder: 'asc' } });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    active: row.active,
    saleOne: row.saleOne,
    saleFew: row.saleFew,
    saleMany: row.saleMany,
    piecesPerUnit: row.piecesPerUnit,
    pieceOne: row.pieceOne,
    pieceFew: row.pieceFew,
    pieceMany: row.pieceMany,
    weightGrams: row.weightGrams,
    volumeCm3: row.volumeCm3,
    priceKopecks: row.priceKopecks,
  }));
}

export async function buildQuote(request: QuoteRequest, now = new Date()): Promise<QuoteDTO> {
  const products = await loadProducts();
  const cargo = resolveCargo(request.lines, products);
  const direction = await prisma.direction.findUnique({ where: { id: request.directionId } });
  if (!direction) throw new UserFacingError('Направление не найдено.');
  const flights = readFlights(getSqlite(), request.directionId);
  return assembleQuote(cargo, flights, now);
}

export async function confirmRequest(request: ConfirmRequest, now = new Date()): Promise<ConfirmResult> {
  const products = await loadProducts();
  const cargo = resolveCargo(request.lines, products);
  return confirmCargo({
    directionId: request.directionId,
    customerName: request.customerName,
    customerContact: request.customerContact,
    expectedFlightId: request.expectedFlightId,
    expectedTotalKopecks: request.expectedTotalKopecks,
    cargo,
    now,
  });
}
