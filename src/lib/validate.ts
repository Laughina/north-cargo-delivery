import type { CustomLineInput, LineInput, ProductLineInput } from './cargo';
import { UserFacingError } from './errors';

export type QuoteRequest = {
  directionId: number;
  lines: LineInput[];
};

export type ConfirmRequest = QuoteRequest & {
  customerName: string;
  customerContact: string;
  expectedFlightId: number;
  expectedTotalKopecks?: number;
};

function asRecord(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new UserFacingError('Некорректный запрос.');
  }
  return body as Record<string, unknown>;
}

function asPositiveInt(value: unknown, message: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new UserFacingError(message);
  }
  return value;
}

function parseLine(value: unknown): LineInput {
  const row = asRecord(value);
  const quantity = asPositiveInt(row.quantity, 'Количество должно быть целым числом больше нуля.');
  if (row.type === 'product') {
    const line: ProductLineInput = {
      type: 'product',
      productId: asPositiveInt(row.productId, 'Не выбран товар.'),
      quantity,
    };
    return line;
  }
  if (row.type === 'custom') {
    const line: CustomLineInput = {
      type: 'custom',
      name: typeof row.name === 'string' ? row.name : '',
      quantity,
      weightKg: typeof row.weightKg === 'string' ? row.weightKg : '',
      volumeM3: typeof row.volumeM3 === 'string' ? row.volumeM3 : '',
    };
    return line;
  }
  throw new UserFacingError('Неизвестный тип строки заявки.');
}

export function parseQuoteRequest(body: unknown): QuoteRequest {
  const raw = asRecord(body);
  const directionId = asPositiveInt(raw.directionId, 'Выберите направление.');
  if (!Array.isArray(raw.lines) || raw.lines.length === 0) {
    throw new UserFacingError('Добавьте хотя бы одну позицию.');
  }
  if (raw.lines.length > 30) {
    throw new UserFacingError('В одной заявке не больше 30 строк.');
  }
  return { directionId, lines: raw.lines.map(parseLine) };
}

export function parseConfirmRequest(body: unknown): ConfirmRequest {
  const quote = parseQuoteRequest(body);
  const raw = asRecord(body);
  const customerName = typeof raw.customerName === 'string' ? raw.customerName.trim().replace(/\s+/g, ' ') : '';
  const customerContact = typeof raw.customerContact === 'string' ? raw.customerContact.trim().replace(/\s+/g, ' ') : '';
  if (customerName.length < 2 || customerName.length > 120) {
    throw new UserFacingError('Укажите имя: от 2 до 120 символов.');
  }
  if (customerContact.length < 5 || customerContact.length > 120) {
    throw new UserFacingError('Укажите телефон или другой контакт: от 5 до 120 символов.');
  }
  const expectedFlightId = asPositiveInt(raw.expectedFlightId, 'Сначала дождитесь даты рейса.');
  const expectedTotalKopecks = raw.expectedTotalKopecks;
  if (expectedTotalKopecks !== undefined &&
      (typeof expectedTotalKopecks !== 'number' || !Number.isSafeInteger(expectedTotalKopecks) || expectedTotalKopecks < 0)) {
    throw new UserFacingError('Проверьте итоговую сумму.');
  }
  return { ...quote, customerName, customerContact, expectedFlightId, expectedTotalKopecks };
}
