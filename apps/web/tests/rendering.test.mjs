import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const read = (file) => readFile(new URL(`../app/${file}`, import.meta.url), 'utf8');
const exists = async (file) => read(file).then(() => true, () => false);

// Every member area under app/<area>/ that exists must use all four rendering methods.
test('each member area declares SSG, CSR, SSR and ISR pages', async () => {
  const entries = await readdir(new URL('../app/', import.meta.url), { withFileTypes: true });
  const areas = [];
  for (const e of entries) if (e.isDirectory() && (await exists(`${e.name}/live/page.tsx`))) areas.push(e.name);
  assert.ok(areas.includes('tasks'));
  for (const area of areas) {
    assert.match(await read(`${area}/page.tsx`), /force-static/, `${area}: SSG page`);
    assert.match(await read(`${area}/live/page.tsx`), /'use client'/, `${area}: CSR page`);
    assert.match(await read(`${area}/board/page.tsx`), /force-dynamic/, `${area}: SSR page`);
    assert.match(await read(`${area}/stats/page.tsx`), /revalidate\s*=/, `${area}: ISR page`);
  }
});
