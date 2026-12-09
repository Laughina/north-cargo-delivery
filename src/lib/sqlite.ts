import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { databaseFilePath, ensureDatabaseDirectory } from './database-path';
import { loadEnvFile } from './load-env';

export type SqlChanges = {
  changes: number;
  lastInsertRowid: number;
};

export type SqlStatement = {
  get(...args: unknown[]): unknown;
  all(...args: unknown[]): unknown[];
  run(...args: unknown[]): SqlChanges;
};

export type SqlDatabase = {
  prepare(sql: string): SqlStatement;
  exec(sql: string): void;
  transaction<T>(fn: () => T): { immediate: () => T };
  close(): void;
};

let db: SqlDatabase | null = null;
let openedPath: string | null = null;

function wrap(statement: StatementSync): SqlStatement {
  statement.setAllowBareNamedParameters(true);
  return {
    get(...args) {
      return statement.get(...(args as Parameters<StatementSync['get']>));
    },
    all(...args) {
      return statement.all(...(args as Parameters<StatementSync['all']>)) as unknown[];
    },
    run(...args) {
      const info = statement.run(...(args as Parameters<StatementSync['run']>));
      return {
        changes: Number(info.changes),
        lastInsertRowid: Number(info.lastInsertRowid),
      };
    },
  };
}

/**
 * Встроенный SQLite Node.js, без отдельной сборки под Windows.
 * WAL позволяет читать базу во время записи.
 * busy_timeout заставляет второе соединение подождать, а не упасть с «database is locked».
 */
export function getSqlite(): SqlDatabase {
  loadEnvFile();
  const file = ensureDatabaseDirectory();
  if (db && openedPath === file) return db;
  if (db) db.close();

  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA journal_mode = WAL');
  raw.exec('PRAGMA foreign_keys = ON');
  raw.exec('PRAGMA busy_timeout = 8000');

  const next: SqlDatabase = {
    prepare(sql) {
      return wrap(raw.prepare(sql));
    },
    exec(sql) {
      raw.exec(sql);
    },
    transaction(fn) {
      return {
        immediate() {
          raw.exec('BEGIN IMMEDIATE');
          try {
            const result = fn();
            raw.exec('COMMIT');
            return result;
          } catch (error) {
            try {
              raw.exec('ROLLBACK');
            } catch {
              // Транзакция уже закрыта самой ошибкой SQLite.
            }
            throw error;
          }
        },
      };
    },
    close() {
      raw.close();
    },
  };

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
