// Takes the screenshots for docs/MinaAtef13.md from the production site with a headless Edge or Chrome.
//
//   node scripts/capture-tasks-screenshots.mjs                 # all pages (uses the demo login from the README)
//   node scripts/capture-tasks-screenshots.mjs --public-only   # only the pages that need no login
//
// Needs no packages: it talks to the browser over the DevTools protocol. It creates one demo task.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://service-hub-cs425-one.vercel.app';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'screenshots', 'MinaAtef13');
const publicOnly = process.argv.includes('--public-only');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browserPath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!browserPath) throw new Error('Edge or Chrome was not found.');

const profile = mkdtempSync(join(tmpdir(), 'servicehub-shots-'));
const browser = spawn(browserPath, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });

let socket;
let nextId = 0;
const pending = new Map();
function send(method, params = {}, sessionId) {
  const id = ++nextId;
  socket.send(JSON.stringify({ id, method, params, sessionId }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject, method }));
}

async function connect() {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n');
  socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('cannot connect to the browser')); });
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
    else call.resolve(message.result);
  };
}

/** A separate browser window with its own cookies and localStorage, so each one is a different user. */
async function openWindow(width = 1200, height = 760) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cmd = (method, params) => send(method, params, sessionId);
  await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1.5, mobile: false });

  const run = async (expression) => {
    const { result, exceptionDetails } = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const waitFor = async (expression, what, ms = 30000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) if (await run(expression).catch(() => false)) return;
    throw new Error(`timed out waiting for: ${what}`);
  };
  const open = async (path) => {
    await cmd('Page.navigate', { url: SITE + path });
    await waitFor(`location.pathname === ${JSON.stringify(path)} && document.readyState === 'complete' && !!document.querySelector('h1')`, path);
    await sleep(700); // hydration
  };
  const fill = (selector, value) => run(`(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  const submit = () => run(`document.querySelector('form').requestSubmit()`);
  const png = async (fullPage = false) => {
    const clip = fullPage
      ? { x: 0, y: 0, width, height: Math.min(await run('document.documentElement.scrollHeight'), 1400), scale: 1 }
      : undefined;
    return (await cmd('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: fullPage })).data;
  };
  return { cmd, run, waitFor, open, fill, submit, png };
}

function save(name, base64) {
  writeFileSync(join(OUT, name), Buffer.from(base64, 'base64'));
  console.log(`saved ${name}`);
}

/** Puts two window captures next to each other with a caption above each. */
async function sideBySide(name, shots) {
  const page = await openWindow(1500, 780);
  const cells = shots.map(([label, data]) => `<figure><figcaption>${label}</figcaption><img src="data:image/png;base64,${data}"></figure>`).join('');
  await page.run(`document.body.innerHTML = ${JSON.stringify(`<style>body{margin:0;padding:16px;display:flex;gap:16px;background:#d7dce2;font:600 15px system-ui}
    figure{margin:0;flex:1}figcaption{padding:0 0 8px}img{width:100%;border:1px solid #8a94a0;border-radius:6px}</style>${cells}`)}`);
  await page.waitFor('[...document.images].every((i) => i.complete && i.naturalWidth)', 'the combined image');
  save(name, await page.png(true));
}

async function login(page, email) {
  await page.open('/login');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', 'password');
  await page.submit();
  await page.waitFor(`!!localStorage.getItem('servicehub_token')`, 'the login');
  await sleep(300);
}

try {
  mkdirSync(OUT, { recursive: true });
  await connect();
  const mina = await openWindow();

  await mina.open('/tasks');
  save('tasks-overview-ssg.png', await mina.png(true));
  await mina.open('/tasks/stats');
  save('tasks-stats-isr.png', await mina.png(true));

  if (!publicOnly) {
    await login(mina, 'mina@servicehub.dev');
    save('login.png', await mina.png(true));

    const [left, right] = [await openWindow(900, 900), await openWindow(900, 900)];
    await login(left, 'mina@servicehub.dev');
    await login(right, 'teammate@servicehub.dev');
    for (const page of [left, right]) {
      await page.open('/tasks/live');
      // Render's free plan may need about a minute to wake up.
      await page.waitFor(`document.body.innerText.includes('Socket: connected')`, 'the WebSocket connection', 90000);
    }
    const title = `Prepare the demo ${new Date().toTimeString().slice(0, 5)}`;
    const shown = `document.body.innerText.includes(${JSON.stringify(title)})`;
    await left.fill('input[placeholder="Task title"]', title);
    await left.submit();
    await left.waitFor(shown, 'the new task in window 1');
    await right.waitFor(shown, 'the new task in window 2 (pushed over the WebSocket)');
    await sleep(500);
    await sideBySide('tasks-live-two-windows.png', [
      ['Window 1: mina@servicehub.dev creates the task', await left.png()],
      ['Window 2: teammate@servicehub.dev receives it over the WebSocket, without a reload', await right.png()],
    ]);

    await mina.open('/tasks/live');
    await mina.fill('input[placeholder="Task title"]', 'Task for a project that does not exist');
    await mina.fill('input[placeholder="Project id (optional)"]', '000000000000000000000000');
    await mina.submit();
    await mina.waitFor(`document.body.innerText.includes('does not exist')`, 'the project validation error');
    save('tasks-project-validation-error.png', await mina.png());

    await mina.open('/tasks/board');
    save('tasks-board-ssr.png', await mina.png(true));
  }
  console.log(`\nDone. The images are in ${OUT}`);
} catch (error) {
  console.error(`\nFAILED: ${error.message}`);
  process.exitCode = 1;
} finally {
  await Promise.race([send('Browser.close').catch(() => {}), sleep(2000)]).catch(() => {});
  socket?.close();
  browser.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* a leftover temp profile is harmless */ }
}
