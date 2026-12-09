import { YAKUTSK_OFFSET_MS } from './constants';

const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

/** Группировка разрядов обычным пробелом, чтобы сервер и браузер рисовали одно и то же. */
export function groupInt(value: number): string {
  const sign = value < 0 ? '-' : '';
  const digits = String(Math.abs(Math.trunc(value)));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function quantityLabel(quantity: number, one: string, few: string, many: string): string {
  return `${groupInt(quantity)} ${plural(quantity, one, few, many)}`;
}

export function formatMoney(kopecks: number): string {
  const negative = kopecks < 0;
  const abs = Math.abs(kopecks);
  const rub = Math.floor(abs / 100);
  const kop = abs % 100;
  const body = groupInt(rub);
  if (kop === 0) return `${negative ? '-' : ''}${body} ₽`;
  return `${negative ? '-' : ''}${body},${String(kop).padStart(2, '0')} ₽`;
}

export function formatKg(grams: number): string {
  const negative = grams < 0;
  const abs = Math.trunc(Math.abs(grams));
  const whole = Math.floor(abs / 1000);
  const frac = abs % 1000;
  let body = groupInt(whole);
  if (frac !== 0) {
    body += ',' + String(frac).padStart(3, '0').replace(/0+$/, '');
  }
  return `${negative ? '-' : ''}${body} кг`;
}

/** До 6 знаков после запятой, хвостовые нули убираем, но у дробного числа оставляем хотя бы два. */
export function formatM3(cm3: number): string {
  const negative = cm3 < 0;
  const abs = Math.trunc(Math.abs(cm3));
  const whole = Math.floor(abs / 1_000_000);
  const frac = abs % 1_000_000;
  let body = groupInt(whole);
  if (frac !== 0) {
    const padded = String(frac).padStart(6, '0');
    let fracText = padded.replace(/0+$/, '');
    if (fracText.length < 2) fracText = padded.slice(0, 2);
    body += ',' + fracText;
  }
  return `${negative ? '-' : ''}${body} м³`;
}

export type YakutskParts = {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
};

/** Якутск живёт в UTC+9 круглый год, без перевода стрелок. */
export function yakutskParts(date: Date): YakutskParts {
  const shifted = new Date(date.getTime() + YAKUTSK_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export function formatWhen(date: Date): string {
  const p = yakutskParts(date);
  const hh = String(p.hour).padStart(2, '0');
  const mm = String(p.minute).padStart(2, '0');
  return `${p.day} ${MONTHS[p.month]} ${p.year}, ${hh}:${mm}`;
}

export function formatWhenLong(date: Date): string {
  const p = yakutskParts(date);
  return `${WEEKDAYS[p.weekday]}, ${formatWhen(date)}`;
}

/** Поле «дата и время» диспетчер заполняет как якутское, а не как пояс своего браузера. */
export function parseYakutskLocal(input: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(input.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? '0');
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }
  const utc = new Date(Date.UTC(year, month - 1, day, hour - 9, minute, second));
  const back = yakutskParts(utc);
  if (back.year !== year || back.month !== month - 1 || back.day !== day || back.hour !== hour || back.minute !== minute) {
    return null;
  }
  return utc;
}

/** Дата через несколько суток, 10:00 по Якутску. От неё seed строит учебные рейсы. */
export function yakutskMorning(daysFromToday: number, now = new Date(), hour = 10, minute = 0): Date {
  const today = yakutskParts(now);
  return new Date(Date.UTC(today.year, today.month, today.day + daysFromToday, hour - 9, minute, 0));
}

export function formatPercent(used: number, capacity: number): string {
  if (capacity <= 0) return '0%';
  const rounded = Math.round((used / capacity) * 1000) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',');
  return `${text}%`;
}
