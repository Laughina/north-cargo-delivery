import { getSqlite } from './sqlite';

/** Стирает рейсы и заявки, справочники не трогает. Номера заявок снова начинаются с SG-10001. */
export function wipeOperationalData(): void {
  const db = getSqlite();
  const txn = db.transaction(() => {
    db.exec('DELETE FROM OrderLine');
    db.exec('DELETE FROM "Order"');
    db.exec('DELETE FROM Flight');
    db.prepare(`UPDATE Counter SET value = 10000 WHERE id = 'order'`).run();
  });
  txn.immediate();
}
