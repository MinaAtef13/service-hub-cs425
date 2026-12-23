// Adds the sample data to the databases of the services: npm run seed
// Safe to run again: every record has a fixed key and is only added when it is missing.
// It reads .env, so it writes to the databases that are named there. Build the services first (npm run build).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

for (const service of ['auth', 'shop', 'social', 'notifications']) {
  const file = `apps/${service}/dist/seed-cli.js`;
  if (!existsSync(file)) {
    console.error(`${file} is missing. Run "npm run build" first.`);
    process.exit(1);
  }
  const { status } = spawnSync(process.execPath, ['--env-file-if-exists=.env', file], { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}
console.log('The sample data is ready.');
