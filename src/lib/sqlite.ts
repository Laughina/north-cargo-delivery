import Database from 'better-sqlite3';
import { databaseFilePath, ensureDatabaseDirectory } from './database-path';
import { loadEnvFile } from './load-env';

let db: Database.Database | null = null;
let openedPath: string | null = null;

/**
 * Одно соединение на процесс.
 * WAL позволяет читать базу, пока идёт запись.
 * busy_timeout заставляет второе соединение подождать, а не упасть с «database is locked».
 */
export function getSqlite(): Database.Database {
  loadEnvFile();
  const file = ensureDatabaseDirectory();
  if (db && openedPath === file) return db;
  if (db) db.close();
  const next = new Database(file);
  next.pragma('journal_mode = WAL');
  next.pragma('foreign_keys = ON');
  next.pragma('busy_timeout = 8000');
  db = next;
  openedPath = file;
  return next;
}

export function closeSqlite(): void {
  db?.close();
  db = null;
  openedPath = null;
}

export function sqlitePath(): string {
  return databaseFilePath();
}
