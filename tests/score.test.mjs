// Le moteur de points, de score /100 et d'objectif donne toujours les mêmes résultats que la référence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { openDemo } from './helpers.mjs';

const REF = new URL('./score-reference.json', import.meta.url);

test('moteur de points et de score inchangé', async () => {
  const app = await openDemo();
  try {
    const got = await app.page.evaluate(await readFile(new URL('./score-cases.js', import.meta.url), 'utf8'));
    if (process.env.UPDATE_REFERENCE){ await writeFile(REF, JSON.stringify(got, null, 1) + '\n'); return; }
    const want = JSON.parse(await readFile(REF, 'utf8'));
    for (const k of Object.keys(want)) assert.deepEqual(got[k], want[k], `écart dans « ${k} »`);
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});
