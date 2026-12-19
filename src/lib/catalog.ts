import type { ResolvedLine } from './cargo';
import { products as referenceProducts } from './reference-data';
import { readFlights } from './flight-rows';
import { toFlightBrief, toPublicOrder, type PublicOrderSource } from './present';
import { prisma } from './prisma';
import { getSqlite } from './sqlite';
import type { DirectionDTO, ProductDTO, PublicOrderDTO } from './types';

export type { DirectionDTO, ProductDTO };

// В ранее созданных базах сохранились пути к старым иллюстрациям.
export function productPhoto(slug: string, url: string) {
  if (url !== `/products/${slug}.svg`) return url;
  return referenceProducts.find((item) => item.slug === slug)?.imageUrl ?? url;
}

export async function listCatalog(): Promise<{ directions: DirectionDTO[]; products: ProductDTO[] }> {
  const [directions, products] = await Promise.all([
    prisma.direction.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.product.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }),
  ]);
  const db = getSqlite();
  return {
    directions: directions.map((direction) => ({
      id: direction.id,
      slug: direction.slug,
      name: direction.name,
      center: direction.center,
      summary: direction.summary,
      flights: readFlights(db, direction.id)
        .filter((flight) => flight.departsAt.getTime() > Date.now())
        .map(toFlightBrief),
    })),
    products: products.map((product) => ({
      id: product.id,
      slug: product.slug,
      name: product.name,
      summary: product.summary,
      imageUrl: productPhoto(product.slug, product.imageUrl),
      saleOne: product.saleOne,
      saleFew: product.saleFew,
      saleMany: product.saleMany,
      piecesPerUnit: product.piecesPerUnit,
      pieceOne: product.pieceOne,
      pieceFew: product.pieceFew,
      pieceMany: product.pieceMany,
      weightGrams: product.weightGrams,
      volumeCm3: product.volumeCm3,
      priceKopecks: product.priceKopecks,
    })),
  };
}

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

/** Статус по номеру. Контакт заказчика в выборку не входит. */
export async function getPublicOrderByNumber(publicNumber: string): Promise<PublicOrderDTO | null> {
  const order = await prisma.order.findUnique({
    where: { publicNumber: publicNumber.trim().toUpperCase() },
    select: {
      publicNumber: true,
      status: true, stage: true,
      weightGrams: true,
      volumeCm3: true,
      goodsKopecks: true,
      deliveryKopecks: true,
      totalKopecks: true,
      createdAt: true,
      direction: { select: { name: true, center: true } },
      flight: { select: { departsAt: true } },
      lines: {
        select: {
          kind: true,
          productId: true,
          name: true,
          quantity: true,
          unitWeightGrams: true,
          unitVolumeCm3: true,
          unitPriceKopecks: true,
          piecesPerUnit: true,
          pieceOne: true,
          pieceFew: true,
          pieceMany: true,
          saleOne: true,
          saleFew: true,
          saleMany: true,
        },
      },
    },
  });
  if (!order) return null;
  const source: PublicOrderSource = {
    publicNumber: order.publicNumber,
    status: order.status === 'cancelled' ? 'cancelled' : order.stage,
    directionName: order.direction.name,
    center: order.direction.center,
    departsAt: order.flight?.departsAt ?? null,
    weightGrams: order.weightGrams,
    volumeCm3: order.volumeCm3,
    goodsKopecks: order.goodsKopecks,
    deliveryKopecks: order.deliveryKopecks,
    totalKopecks: order.totalKopecks,
    createdAt: order.createdAt,
    lines: order.lines.map(lineToResolved),
  };
  return toPublicOrder(source);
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
