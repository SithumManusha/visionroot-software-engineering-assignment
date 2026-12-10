import { defineConfig } from 'vitest/config';

// Test settings. These are throwaway values for a local/CI test database only – not real secrets.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://srms:srms@localhost:5432/srms_test?schema=public';

process.env.DATABASE_URL = TEST_DATABASE_URL;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Integration tests share one database, so run files one after another.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: 'test-only-secret-not-used-anywhere-else-123456',
      JWT_EXPIRES_IN: '1h',
      BCRYPT_SALT_ROUNDS: '4',
      UPLOAD_DIR: 'tmp-test-uploads',
      MAX_UPLOAD_MB: '1',
    },
  },
});
