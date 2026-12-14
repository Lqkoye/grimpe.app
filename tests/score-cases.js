// Cas de référence du moteur de points et de score, évalués dans la page de l'appli (mode démo).
// Le même fichier sert à créer score-reference.json (npm run test:reference) et à le vérifier (npm test).
// Si un changement de règle est voulu, régénérer la référence et relire la différence avant de la valider.
(() => {
  const t0 = Date.UTC(2026, 10, 3, 18, 0); // séance du 3 novembre 2026, après le changement de barème du 5 octobre
  const ev = (k, lv, min, extra = {}) => ({k, lv, t:t0 + min*60000, p:0, ...extra});
  // Quelques séances types, chacune pour un grimpeur au niveau max violet (3) sauf indication
  const parts = {
    vide: {max:3, events:[]},
    debutant_vert: {max:1, events:[ev('bloc', 0, 2), ev('bloc', 0, 6), ev('bloc', 1, 10), ev('fail', 1, 14), ev('bloc', 1, 18, {fl:true}), ev('bloc', 0, 25)]},
    seance_normale: {max:3, events:[0, 1, 1, 2, 2, 3, 2, 3, 3, 1].map((lv, i) => ev(i % 4 === 3 ? 'fail' : 'bloc', lv, 4*i + 3, i === 1 ? {fl:true} : {}))},
    perseverance: {max:3, events:[ev('fail', 3, 5), ev('fail', 3, 9), ev('fail', 3, 13), ev('bloc', 3, 17), ev('fail', 4, 22), ev('bloc', 4, 30)]},
    rythme_lent: {max:3, events:[ev('bloc', 2, 0), ev('bloc', 3, 25), ev('bloc', 2, 50), ev('bloc', 3, 75)]},
    renfo_seul: {max:3, events:[{k:'pull', n:8, p:80, t:t0}, {k:'push', n:15, p:30, t:t0 + 60000}, {k:'bar', sec:40, p:80, t:t0 + 120000}]},
    au_dessus: {max:2, events:[ev('bloc', 3, 3, {fl:true}), ev('bloc', 4, 9), ev('fail', 5, 15), ev('bloc', 2, 20), ev('bloc', 2, 24, {ax:true})]},
  };
  const session = {id:'ref', date:t0, done:true, parts:[]};
  const out = {blocPts:{}, ptsFor:{}, blocPtsOld:{}, scores:{}, scoreParts:{}};
  for (let max = 0; max < 7; max++) for (let lv = 0; lv < 7; lv++){
    out.blocPts[`${lv}/${max}`] = blocPts(lv, max);
    out.blocPtsOld[`${lv}/${max}`] = blocPtsOld(lv, max);
    out.ptsFor[`${lv}/${max}`] = [ptsFor(lv, max, false, false), ptsFor(lv, max, true, false), ptsFor(lv, max, false, true), ptsFor(lv, max, true, true)];
  }
  for (const [k, p] of Object.entries(parts)){
    out.scores[k] = partScore(session, p);
    const sp = scoreParts(p); out.scoreParts[k] = Object.fromEntries(Object.entries(sp).map(([a, v]) => [a, Math.round(v*1e6)/1e6]));
  }
  out.constantes = {PTS, LV_K, FLASH, ANTI, GOAL_BASE, SCORE_K, LEVELS:LEVELS.map(L => L.id), STYLES:STYLES.map(s => s[0]), BADGES:BADGES.length};
  out.demo = {objectifCamille:smartGoal('demo-camille'), scoresDemo:S.sessions.filter(s => s.done).map(s => partScore(s, s.parts[0]))};
  return out;
})()
