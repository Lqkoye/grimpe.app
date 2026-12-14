// Bouton retour d'Android (natif.js) : ferme ce qui est ouvert, puis revient en arrière, puis à l'accueil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDemo } from './helpers.mjs';

test('bouton retour', async () => {
  const app = await openDemo();
  const { page } = app;
  try {
    await page.evaluate(() => { document.querySelector('#ov')?.remove(); go({name:'settings'}); });
    await page.waitForFunction(() => V.name === 'settings', null, {timeout:3000});
    await page.evaluate(() => openSheet('<p>Fenêtre de test</p>'));
    await page.evaluate(() => nativeBack());
    assert.equal(await page.evaluate(() => !!document.querySelector('#ov')), false, 'la fenêtre se ferme d’abord');
    assert.equal(await page.evaluate(() => V.name), 'settings', 'on reste sur la page');
    await page.evaluate(() => nativeBack());
    await page.waitForFunction(() => V.name === 'home', null, {timeout:3000}); // après la transition d'écran
    await page.evaluate(() => go({name:'guide', back:{name:'settings'}}));
    await page.waitForFunction(() => V.name === 'guide', null, {timeout:3000});
    await page.evaluate(() => nativeBack());
    await page.waitForFunction(() => V.name === 'settings', null, {timeout:3000}); // retour à l'écran précédent
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});

test('export CSV', async () => {
  const app = await openDemo();
  try {
    const csv = await app.page.evaluate(() => sessionsCsv());
    assert.ok(csv.startsWith('\uFEFF' + 'Date;Heure;'), 'marque UTF-8 puis en-tête');
    const lines = csv.trim().split('\r\n');
    assert.equal(lines.length, 4, 'une ligne par séance terminée de la démo');
  } finally { await app.close(); }
});
