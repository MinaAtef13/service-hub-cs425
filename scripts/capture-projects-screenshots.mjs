// Takes the screenshots for docs/houssenii.md from the production site with a headless Edge or Chrome.
//
//   node scripts/capture-projects-screenshots.mjs                 # all pages (uses the demo login from the README)
//   node scripts/capture-projects-screenshots.mjs --public-only   # only the pages that need no login
//
// Needs no packages (see screenshot-browser.mjs). It creates one demo project (once) and one comment.
import { capture, login, openWindow, save, sideBySide, sleep } from './screenshot-browser.mjs';

const OWNER = 'houssenii@servicehub.dev';
const TEAMMATE = 'teammate@servicehub.dev';
const PROJECT = 'Campus events website';

await capture('houssenii', async () => {
  const page = await openWindow();
  await page.open('/projects');
  save('projects-overview.png', await page.png(true));

  if (!process.argv.includes('--public-only')) {
    const [left, right] = [await openWindow(900, 900), await openWindow(900, 900)];
    await login(left, OWNER);
    await login(right, TEAMMATE);

    const option = `[...document.querySelectorAll('select option')].find((o) => o.textContent === ${JSON.stringify(PROJECT)})`;
    const select = (w) => w.run(`(() => {
      const list = document.querySelector('select');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(list, ${option}.value);
      list.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);

    await left.open('/projects/live');
    await left.waitFor(`!!document.querySelector('form')`, 'the logged-in page');
    await sleep(3000); // the project list
    if (!(await left.run(`!!${option}`))) {
      await left.fill('input[aria-label="Project name"]', PROJECT);
      await left.fill('input[aria-label="Member email"]', TEAMMATE);
      await left.submit();
      await left.waitFor(`!!${option}`, 'the new project');
    }
    await right.open('/projects/live');
    await right.waitFor(`!!${option}`, 'the project in window 2');
    await select(left);
    await select(right);
    await sleep(4000); // both event streams are open

    const comment = `The home page is ready for review (${new Date().toTimeString().slice(0, 5)})`;
    const shown = `document.body.innerText.includes(${JSON.stringify(comment)})`;
    await right.fill('input[aria-label="Comment"]', comment);
    await right.run(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Post comment').click()`);
    await right.waitFor(shown, 'the comment in window 2');
    await left.waitFor(shown, 'the comment in window 1 (pushed over SSE)');
    await sleep(500);
    save('projects-live.png', await left.png(true));
    await sideBySide('comments-live-two-windows.png', [
      [`Window 1: ${OWNER} receives the comment over SSE, without a reload`, await left.png()],
      [`Window 2: ${TEAMMATE} posts the comment`, await right.png()],
    ]);

    await left.open('/projects/board');
    await left.waitFor(`document.body.innerText.includes(${JSON.stringify(PROJECT)})`, 'the project on the board', 5000);
    save('projects-board.png', await left.png(true));

    await left.open('/tasks/board');
    await left.waitFor(`document.body.innerText.includes(${JSON.stringify(`${TEAMMATE} commented on ${PROJECT}`)})`, "the owner's notification", 5000);
    save('comment-notification.png', await left.png(true));
  }

  // ISR: a visit after 60 seconds still gets the old page and starts the regeneration, so reload until the new project is counted.
  let counted = false;
  for (let i = 0; i < 12 && !counted; i++) {
    if (i) await sleep(8000);
    await page.open('/projects/stats');
    counted = await page.run(`Number(document.querySelector('.big')?.textContent) > 0`);
  }
  if (!counted) throw new Error('the statistics page shows no projects');
  save('projects-stats.png', await page.png(true));
});
