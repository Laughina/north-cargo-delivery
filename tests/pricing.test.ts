import { describe, expect, it } from 'vitest';
import { quoteDelivery } from '../src/lib/pricing';
import { formatKg, formatM3, formatMoney, parseYakutskLocal, yakutskParts } from '../src/lib/format';
import { parseKgToGrams, parseM3ToCm3 } from '../src/lib/parse';
import { limitingFactor } from '../src/lib/assign';

describe('тариф и единицы', () => {
  it('для 40 кг и 0,20 м³ берёт объём: доставка 5 000 ₽', () => {
    const delivery = quoteDelivery(40_000, 200_000);
    expect(delivery.byWeightKopecks).toBe(400_000);
    expect(delivery.byVolumeKopecks).toBe(500_000);
    expect(delivery.kopecks).toBe(500_000);
    expect(delivery.basis).toBe('volume');
    expect(formatMoney(408_000)).toBe('4 080 ₽');
    expect(formatMoney(delivery.kopecks)).toBe('5 000 ₽');
    expect(formatMoney(408_000 + delivery.kopecks)).toBe('9 080 ₽');
  });

  it('берёт вес, когда он дороже, и отмечает равные суммы', () => {
    expect(quoteDelivery(10_000, 10_000).basis).toBe('weight');
    const full = quoteDelivery(4_000_000, 16_000_000);
    expect(full.basis).toBe('equal');
    expect(full.kopecks).toBe(40_000_000);
  });

  it('показывает килограммы и кубометры так, как в сценарии', () => {
    expect(formatKg(40_000)).toBe('40 кг');
    expect(formatKg(3_960_000)).toBe('3 960 кг');
    expect(formatKg(4_000_000)).toBe('4 000 кг');
    expect(formatKg(750)).toBe('0,75 кг');
    expect(formatM3(200_000)).toBe('0,20 м³');
    expect(formatM3(150_000)).toBe('0,15 м³');
    expect(formatM3(15_850_000)).toBe('15,85 м³');
    expect(formatM3(15_800_000)).toBe('15,80 м³');
    expect(formatM3(5_000)).toBe('0,005 м³');
    expect(formatM3(16_000_000)).toBe('16 м³');
    expect(formatM3(100_000)).toBe('0,10 м³');
  });

  it('принимает запятую и не принимает лишнюю точность', () => {
    expect(parseKgToGrams('13')).toBe(13_000);
    expect(parseKgToGrams('0,75')).toBe(750);
    expect(parseM3ToCm3('0,10')).toBe(100_000);
    expect(parseM3ToCm3('0.005')).toBe(5_000);
    expect(parseM3ToCm3('15,85')).toBe(15_850_000);
    expect(parseKgToGrams('0')).toBeNull();
    expect(parseM3ToCm3('-1')).toBeNull();
    expect(parseM3ToCm3('0,0000001')).toBeNull();
  });

  it('считает дату как якутскую, а не как пояс браузера', () => {
    const date = parseYakutskLocal('2026-12-17T10:00');
    expect(date?.toISOString()).toBe('2026-12-17T01:00:00.000Z');
    expect(date && yakutskParts(date).hour).toBe(10);
    expect(parseYakutskLocal('2026-02-31T10:00')).toBeNull();
  });

  it('на учебном ближнем рейсе узкое место — объём', () => {
    expect(
      limitingFactor({
        id: 1,
        directionId: 1,
        departsAt: new Date(),
        capacityGrams: 4_000_000,
        capacityCm3: 16_000_000,
        reservedGrams: 3_900_000,
        reservedCm3: 15_850_000,
      }),
    ).toBe('volume');
  });
});
