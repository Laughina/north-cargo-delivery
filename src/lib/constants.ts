/** Вместимость одного рейса: 4 000 кг и учебный отсек 5 × 2 × 1,6 м = 16 м³. */
export const FLIGHT_CAPACITY_GRAMS = 4_000_000;
export const FLIGHT_CAPACITY_CM3 = 16_000_000;

/** 100 ₽ за кг = 10 копеек за грамм. Делится нацело. */
export const KOPECKS_PER_GRAM = 10;

/**
 * 25 000 ₽ за м³.
 * 2 500 000 копеек / 1 000 000 см³ = 5/2 копейки на см³.
 * Тариф подобран из вместимости: 4 000 кг / 16 м³ = 250 кг на м³, 250 × 100 ₽ = 25 000 ₽.
 */
export const VOLUME_KOPECKS_NUMERATOR = 5;
export const VOLUME_KOPECKS_DENOMINATOR = 2;

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export const YAKUTSK_OFFSET_MS = 9 * 60 * 60 * 1000;
