import { KOPECKS_PER_GRAM, VOLUME_KOPECKS_DENOMINATOR, VOLUME_KOPECKS_NUMERATOR } from './constants';

export type DeliveryBasis = 'weight' | 'volume' | 'equal';

export type DeliveryQuote = {
  byWeightKopecks: number;
  byVolumeKopecks: number;
  kopecks: number;
  basis: DeliveryBasis;
};

/**
 * Доставка — большая из двух сумм.
 * По весу: 100 ₽/кг. По объёму: 25 000 ₽/м³.
 * Если суммы равны, основание помечаем как equal: платить всё равно эту сумму.
 */
export function quoteDelivery(weightGrams: number, volumeCm3: number): DeliveryQuote {
  const byWeightKopecks = weightGrams * KOPECKS_PER_GRAM;
  // Округление половины вверх. Для учебных чисел деление точное, без остатка.
  const byVolumeKopecks = Math.round((volumeCm3 * VOLUME_KOPECKS_NUMERATOR) / VOLUME_KOPECKS_DENOMINATOR);
  let basis: DeliveryBasis = 'equal';
  if (byWeightKopecks > byVolumeKopecks) basis = 'weight';
  if (byVolumeKopecks > byWeightKopecks) basis = 'volume';
  return {
    byWeightKopecks,
    byVolumeKopecks,
    kopecks: Math.max(byWeightKopecks, byVolumeKopecks),
    basis,
  };
}
