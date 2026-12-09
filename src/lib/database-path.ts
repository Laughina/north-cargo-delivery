import fs from 'node:fs';
import path from 'node:path';

/**
 * Prisma ищет файл SQLite относительно папки prisma/.
 * Тот же разбор здесь, чтобы встроенный SQLite открывал ровно эту базу.
 */
export function databaseFilePath(): string {
  const raw = (process.env.DATABASE_URL ?? '').trim() || 'file:../data/sever.db';
  if (!raw.startsWith('file:')) {
    throw new Error('DATABASE_URL должен начинаться с file:');
  }
  const spec = raw.slice('file:'.length);
  if (path.win32.isAbsolute(spec) || path.posix.isAbsolute(spec)) {
    return spec;
  }
  return path.resolve(process.cwd(), 'prisma', spec);
}

export function ensureDatabaseDirectory(): string {
  const file = databaseFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
}
