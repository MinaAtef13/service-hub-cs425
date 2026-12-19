// Starts the "dev" script of every app in apps/* at the same time.
// New services are picked up automatically, so nobody needs to edit the root package.json.
// Run one app only:  npm run dev -w @service-hub/<name>
import concurrently from 'concurrently';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const apps = readdirSync('apps', { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(`apps/${d.name}/package.json`))
  .map((d) => ({ dir: d.name, pkg: JSON.parse(readFileSync(`apps/${d.name}/package.json`, 'utf8')) }))
  .filter(({ pkg }) => pkg.scripts?.dev);

const only = process.argv.slice(2);
const selected = only.length ? apps.filter((a) => only.includes(a.dir)) : apps;

concurrently(
  selected.map(({ dir, pkg }) => ({ command: `npm run dev -w ${pkg.name}`, name: dir })),
  { prefixColors: ['blue', 'green', 'magenta', 'cyan', 'yellow', 'red', 'gray'] },
).result.catch(() => process.exit(1));
