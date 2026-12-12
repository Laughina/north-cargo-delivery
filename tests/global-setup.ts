import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const databaseUrl = 'file:../data/test.db';

export default function setup(): void {
  const root = process.cwd();
  for (const name of ['test.db', 'test.db-journal', 'test.db-wal', 'test.db-shm']) {
    fs.rmSync(path.join(root, 'data', name), { force: true });
  }
  fs.writeFileSync(path.join(root, 'data', 'test.db'), '');
  execSync('npx prisma migrate deploy', {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });
}
