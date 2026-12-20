// Takes the screenshots for docs/MinaAtef13.md from the production site with a headless Edge or Chrome.
//
//   node scripts/capture-tasks-screenshots.mjs                 # all pages (uses the demo login from the README)
//   node scripts/capture-tasks-screenshots.mjs --public-only   # only the pages that need no login
//
// Needs no packages (see screenshot-browser.mjs). It creates one demo task.
import { capture, login, openWindow, save, sideBySide, sleep } from './screenshot-browser.mjs';

const publicOnly = process.argv.includes('--public-only');

await capture('MinaAtef13', async () => {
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
});
