/**
 * Перевод десятичной строки в целые мелкие единицы.
 * «0,10» при scale 6 (м³ → см³) даёт 100 000. Двоичная дробь здесь не участвует.
 */
export function parseDecimalToMinor(input: string, scale: number): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const [whole, frac = ''] = normalized.split('.');
  if (frac.length > scale) return null;
  const minor = Number(whole) * 10 ** scale + Number(frac.padEnd(scale, '0'));
  if (!Number.isSafeInteger(minor) || minor <= 0) return null;
  return minor;
}

export function parseKgToGrams(input: string): number | null {
  return parseDecimalToMinor(input, 3);
}

export function parseM3ToCm3(input: string): number | null {
  return parseDecimalToMinor(input, 6);
}
