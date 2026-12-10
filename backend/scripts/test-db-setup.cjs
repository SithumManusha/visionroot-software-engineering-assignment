// Applies Prisma migrations to the TEST database (works on Windows, macOS and Linux).
const { execSync } = require('node:child_process');

const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://srms:srms@localhost:5432/srms_test?schema=public';

execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } });
