import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    globalSetup: './tests/global-setup.ts',
    env: {
      DATABASE_URL: 'file:../data/test.db',
    },
    testTimeout: 60_000,
    hookTimeout: 60_000,
    exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
    server: {
      deps: {
        external: ['better-sqlite3', '@prisma/client'],
      },
    },
  },
});
