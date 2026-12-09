import { FLIGHT_CAPACITY_CM3, FLIGHT_CAPACITY_GRAMS } from './constants';
import { UserFacingError } from './errors';
import { parseKgToGrams, parseM3ToCm3 } from './parse';
import { quoteDelivery, type DeliveryQuote } from './pricing';

export type ProductRecord = {
  id: number;
  name: string;
  active: boolean;
  saleOne: string;
  saleFew: string;
  saleMany: string;
  piecesPerUnit: number;
  pieceOne: string | null;
  pieceFew: string | null;
  pieceMany: string | null;
  weightGrams: number;
  volumeCm3: number;
  priceKopecks: number;
};

export type ProductLineInput = {
  type: 'product';
  productId: number;
  quantity: number;
};

export type CustomLineInput = {
  type: 'custom';
  name: string;
  quantity: number;
  weightKg: string;
  volumeM3: string;
};

export type LineInput = ProductLineInput | CustomLineInput;

export type ResolvedLine = {
  kind: 'product' | 'custom';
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
  totalWeightGrams: number;
  totalVolumeCm3: number;
  totalGoodsKopecks: number;
};

export type ResolvedCargo = {
  lines: ResolvedLine[];
  weightGrams: number;
  volumeCm3: number;
  goodsKopecks: number;
  delivery: DeliveryQuote;
  totalKopecks: number;
};

function multiply(quantity: number, unit: number, label: string): number {
  const total = quantity * unit;
  if (!Number.isSafeInteger(total)) {
    throw new UserFacingError(`Слишком большое значение: ${label}.`);
  }
  return total;
}

/**
 * Цены и габариты товаров берутся из каталога, а не из браузера.
 * Свой груз не имеет цены товара: у него считается только доставка.
 */
export function resolveCargo(lines: LineInput[], products: ProductRecord[]): ResolvedCargo {
  if (lines.length === 0) {
    throw new UserFacingError('Добавьте хотя бы одну позицию.');
  }

  const byId = new Map(products.map((product) => [product.id, product]));
  const resolved: ResolvedLine[] = [];

  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 1000) {
      throw new UserFacingError('Количество должно быть целым числом от 1 до 1000.');
    }

    if (line.type === 'product') {
      const product = byId.get(line.productId);
      if (!product || !product.active) {
        throw new UserFacingError('В заявке есть товар, которого нет на витрине.');
      }
      resolved.push({
        kind: 'product',
        productId: product.id,
        name: product.name,
        quantity: line.quantity,
        unitWeightGrams: product.weightGrams,
        unitVolumeCm3: product.volumeCm3,
        unitPriceKopecks: product.priceKopecks,
        piecesPerUnit: product.piecesPerUnit,
        pieceOne: product.pieceOne,
        pieceFew: product.pieceFew,
        pieceMany: product.pieceMany,
        saleOne: product.saleOne,
        saleFew: product.saleFew,
        saleMany: product.saleMany,
        totalWeightGrams: multiply(line.quantity, product.weightGrams, product.name),
        totalVolumeCm3: multiply(line.quantity, product.volumeCm3, product.name),
        totalGoodsKopecks: multiply(line.quantity, product.priceKopecks, product.name),
      });
      continue;
    }

    const name = line.name.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 200) {
      throw new UserFacingError('Название своего груза — от 2 до 200 символов.');
    }
    const unitWeightGrams = parseKgToGrams(line.weightKg);
    const unitVolumeCm3 = parseM3ToCm3(line.volumeM3);
    if (unitWeightGrams === null) {
      throw new UserFacingError('Укажите вес одной упаковки в килограммах, например 13 или 0,75.');
    }
    if (unitVolumeCm3 === null) {
      throw new UserFacingError('Укажите объём одной упаковки в кубометрах, например 0,10.');
    }
    resolved.push({
      kind: 'custom',
      productId: null,
      name,
      quantity: line.quantity,
      unitWeightGrams,
      unitVolumeCm3,
      unitPriceKopecks: 0,
      piecesPerUnit: null,
      pieceOne: null,
      pieceFew: null,
      pieceMany: null,
      saleOne: 'упаковка',
      saleFew: 'упаковки',
      saleMany: 'упаковок',
      totalWeightGrams: multiply(line.quantity, unitWeightGrams, name),
      totalVolumeCm3: multiply(line.quantity, unitVolumeCm3, name),
      totalGoodsKopecks: 0,
    });
  }

  const weightGrams = resolved.reduce((sum, line) => sum + line.totalWeightGrams, 0);
  const volumeCm3 = resolved.reduce((sum, line) => sum + line.totalVolumeCm3, 0);
  const goodsKopecks = resolved.reduce((sum, line) => sum + line.totalGoodsKopecks, 0);

  if (weightGrams > FLIGHT_CAPACITY_GRAMS || volumeCm3 > FLIGHT_CAPACITY_CM3) {
    throw new UserFacingError(
      'Груз больше одного рейса (4 000 кг и 16 м³). Заявка уходит целиком, поэтому уменьшите состав.',
    );
  }

  const delivery = quoteDelivery(weightGrams, volumeCm3);
  return {
    lines: resolved,
    weightGrams,
    volumeCm3,
    goodsKopecks,
    delivery,
    totalKopecks: goodsKopecks + delivery.kopecks,
  };
}
