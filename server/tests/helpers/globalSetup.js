const { execSync } = require('child_process');

/** Creates the test schema and applies all migrations once per test run. */
module.exports = async () => {
  require('./testEnv');
  execSync('npx prisma migrate deploy', { stdio: 'pipe', env: process.env });
};
