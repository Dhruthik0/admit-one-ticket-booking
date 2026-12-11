import { defineConfig } from 'vitest/config';

// Tests always run against the dedicated test database, never the dev one.
const testEnv = {
  DATABASE_URL: 'postgres://ticketing:ticketing@localhost:5544/ticketing_test',
  JWT_SECRET: 'test-secret',
};
Object.assign(process.env, testEnv);

export default defineConfig({
  test: {
    env: testEnv,
    globalSetup: './tests/globalSetup.ts',
    // Every test file shares one Postgres database, so run files one at a time.
    fileParallelism: false,
    coverage: { include: ['src/**'], exclude: ['src/server.ts', 'src/db/seed.ts', 'src/db/migrate.ts'] },
  },
});
