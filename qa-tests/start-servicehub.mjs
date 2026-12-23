/**
 * Starts ServiceHub (branch qa/missing-features) on localhost for testing. Ctrl+C stops it.
 *
 *   node start-servicehub.mjs [path to another service-hub-cs425 folder] [--build] [--all]
 *
 * --build builds the application first. It is needed once, and again after the code changes.
 * Starts only the services that the tests use. --all starts every service of the application.
 * Needs: MongoDB on 127.0.0.1:27017, and `npm ci` done once in the application folder.
 * A plain `npm run build` is not enough: the website keeps the address of the API from the moment it is built.
 * Every database is named cs442_<service>, so no other data is touched. Emails are not sent.
 * The settings below are test values for this computer only. They replace the application's own .env file.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const all = process.argv.includes('--all');
const app = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || process.env.SERVICEHUB_DIR || path.join(import.meta.dirname, '..'));
const PORTS = {
  auth: 3001, tasks: 3002, notifications: 3003, projects: 3011, comments: 3012, chat: 3013, presence: 3014,
  documents: 3015, activity: 3016, meetings: 3017, webhooks: 3018, polls: 3019, votes: 3020, timelogs: 3021,
  reports: 3022, shop: 3023, social: 3024,
};
const USED = ['auth', 'gateway', 'notifications', 'projects', 'chat', 'presence', 'documents', 'activity', 'shop', 'social'];
const env = {
  ...process.env,
  JWT_SECRET: randomBytes(32).toString('hex'), JWT_TTL_SECONDS: '3600', DEMO_LOGIN: 'true', SMTP_URL: '',
  CAPTCHA_TEST_ANSWER: process.env.CAPTCHA_TEST_ANSWER || 'cs442-captcha-test',
  GATEWAY_PORT: '3000', WEB_URL: 'http://localhost:3004', NEXT_PUBLIC_GATEWAY_URL: 'http://localhost:3000/api',
};
for (const [name, port] of Object.entries(PORTS)) {
  const key = name.toUpperCase();
  env[`${key}_PORT`] = String(port);
  env[`${key}_URL`] = `http://localhost:${port}`;
  env[`${key}_DATABASE_URL`] = `mongodb://127.0.0.1:27017/cs442_${name}`;
}
if (process.argv.includes('--build')) {
  const { status } = spawnSync('npm run build', { cwd: app, env, shell: true, stdio: 'inherit' });
  if (status !== 0) process.exit(1);
}
const chunks = path.join(app, 'apps', 'web', '.next', 'static', 'chunks');
const built = existsSync(path.join(app, 'apps', 'gateway', 'dist', 'main.js')) && existsSync(chunks)
  && readdirSync(chunks, { recursive: true }).some((f) => f.endsWith('.js') && readFileSync(path.join(chunks, f), 'utf8').includes(env.NEXT_PUBLIC_GATEWAY_URL));
if (!built) {
  console.error(`The application in ${app} is not built for this computer. Run "npm ci" there once, then start this script with --build.`);
  process.exit(1);
}
const logs = path.join(tmpdir(), 'servicehub-cs442-logs');
mkdirSync(logs, { recursive: true });

const children = [];
function run(name, cwd, args, extra = {}) {
  const child = spawn(process.execPath, args, { cwd, env: { ...env, ...extra } });
  const log = createWriteStream(path.join(logs, `${name}.log`));
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  child.on('exit', (code) => { if (!stopping) { console.error(`${name} stopped (code ${code}). See ${logs}`); stop(1); } });
  children.push(child);
}
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  setTimeout(() => process.exit(code), 500);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

for (const name of all ? readdirSync(path.join(app, 'apps')) : USED) {
  if (existsSync(path.join(app, 'apps', name, 'dist', 'main.js'))) run(name, path.join(app, 'apps', name), ['dist/main']);
}
// A second auth service with a 4 second session, used only by the session-timeout security test.
run('auth-short-session', path.join(app, 'apps', 'auth'), ['dist/main'], { AUTH_PORT: '3101', JWT_TTL_SECONDS: '4' });
run('web', path.join(app, 'apps', 'web'), [path.join(app, 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', '3004']);

async function waitFor(url, seconds = 240) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  console.error(`${url} did not start. See ${logs}`);
  stop(1);
}
await Promise.all([
  ...Object.keys(PORTS).filter((n) => n !== 'auth' && (all || USED.includes(n))).map((n) => waitFor(`http://localhost:3000/api/${n}/public/health`)),
  waitFor('http://localhost:3000/api/auth/captcha'), waitFor('http://localhost:3004'),
]);
console.log(`READY  website http://localhost:3004  API http://localhost:3000/api  logs ${logs}`);
