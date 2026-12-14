// Systèmes de cotation (cotations.js) : listes complètes, correspondances, points cohérents avec les couleurs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDemo } from './helpers.mjs';

test('cotations', async () => {
  const app = await openDemo();
  try {
    const r = await app.page.evaluate(() => ({
      font: COTATIONS.font.grades, v: COTATIONS.v.grades,
      // Aux écarts entiers, les points d'une cotation = ceux d'une couleur (2 crans Font = 1 couleur)
      sameAsColors: [-6, -4, -2, 0, 2, 4, 6].map(d => [gradePts('font', FONT_GRADES[13 + d], '6A', false, false), blocPts(3 + d/2, 3)]),
      flash: gradePts('font', '6A', '6A', true, false), between: gradePts('font', '6A+', '6A', false, false),
      bands: ['3', '4B', '5A', '5C', '6B', '7A', '7C', '9A'].map(g => gradeLv('font', g)),
      vEq: ['V0', 'V3', 'V6', 'V10', 'V17'].map(g => gradeNear('font', gradeFi('v', g))),
      defaults: [0, 3, 6].map(lv => [defaultGmax('font', lv), defaultGmax('v', lv)]),
      window: gradeWindow('font', '6A', false),
    }));
    assert.equal(r.font[0], '3'); assert.equal(r.font.at(-1), '9A'); assert.equal(r.font.length, 32);
    assert.ok(r.font.includes('4A+') && r.font.includes('8C+'));
    assert.equal(r.v[0], 'VB'); assert.equal(r.v.at(-1), 'V17'); assert.equal(r.v.length, 19);
    r.sameAsColors.forEach(([g, c]) => assert.equal(g, c));
    assert.equal(r.flash, 450); assert.equal(r.between, 450);
    assert.deepEqual(r.bands, [0, 1, 2, 3, 4, 5, 6, 6]);
    assert.deepEqual(r.vEq, ['4B+', '6A', '7A', '7C+', '9A']); // V3 = 6A/6A+ : la plus proche par le bas
    assert.deepEqual(r.defaults, [['4A', 'VB'], ['6A', 'V3'], ['7C+', 'V10']]);
    assert.deepEqual(r.window, ['5A', '5A+', '5B', '5B+', '5C', '5C+', '6A', '6A+', '6B', '6B+', '6C']);
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});

test('séance cotée : choix, points, changement de max', async () => {
  const app = await openDemo();
  const { page } = app;
  try {
    await page.evaluate(() => { document.querySelector('#ov')?.remove(); const s = cur(); s.done = true; s.end = Date.now(); S.activeId = null;
      go({name:'setup', sel:[S.profiles[0].id], title:''}); });
    await page.click('[data-a=sysPick][data-v=font]');
    await page.click('[data-a=start]');
    await page.click('[data-a=bloc][data-g="6B"]');
    const before = await page.evaluate(() => ({sys:cur().sys, gmax:cur().parts[0].gmax, ev:cur().parts[0].events.map(e => [e.g, e.lv, e.p])}));
    assert.deepEqual(before, {sys:'font', gmax:'6A', ev:[['6B', 4, 600]]});
    await page.evaluate(() => { gmaxSheet(); });
    await page.click('[data-a=gmaxPick][data-g="6B"]');
    const after = await page.evaluate(() => ({ev:cur().parts[0].events.map(e => e.p), max:cur().parts[0].max, prof:S.profiles[0].gmax}));
    assert.deepEqual(after, {ev:[300], max:4, prof:{font:'6B'}});
    // Recalcul au démarrage (rescalePoints) : la cotation est gardée
    await page.evaluate(() => rescalePoints());
    assert.equal(await page.evaluate(() => cur().parts[0].events[0].p), 300);
    assert.deepEqual(app.errors, []);
  } finally { await app.close(); }
});
