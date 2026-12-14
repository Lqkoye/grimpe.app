/* Nobbo · Points, records, statistiques, objectifs, invités, montée de niveau, projets. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Records & moments forts ---------- */
// Participations passées d'un grimpeur (séances terminées, hors séance en cours)
// Seules les séances antérieures comptent : une séance modifiée après coup n'est pas comparée aux suivantes
const pastParts = (pid, exceptId) => {
  const ref = S.sessions.find(s => s.id === exceptId), before = ref ? ref.date : Infinity;
  return S.sessions.filter(s => s.done && s.id !== exceptId && s.date < before).flatMap(s => s.parts.filter(p => p.pid === pid));
};
const blocsOf = p => p.events.filter(e => e.k === 'bloc');
function pastStats(pid, exceptId){
  const past = pastParts(pid, exceptId), best = f => past.reduce((m,p) => Math.max(m, f(p)), 0);
  // Record de points : comparé aux séances du même barème uniquement
  const ref = S.sessions.find(s => s.id === exceptId), old = ref ? isOldScale(ref) : false;
  const same = S.sessions.filter(s => s.done && s.id !== exceptId && (!ref || s.date < ref.date) && isOldScale(s) === old).flatMap(s => s.parts.filter(p => p.pid === pid));
  return {
    n: past.length,
    // pts : sans séance comparable (même barème), pas de record de points
    pts: same.length ? same.reduce((m, p) => Math.max(m, total(p)), 0) : Infinity, blocs: best(p => blocsOf(p).length), pull: best(pullsOf), push: best(p => count(p,'push')),
    lv: new Set(past.flatMap(p => blocsOf(p).map(e => e.lv))),
    fl: new Set(past.flatMap(p => blocsOf(p).filter(e => e.fl).map(e => e.lv))),
    hang: bestHangs(past.flatMap(p => p.events)),
    bar: Math.max(0, ...past.flatMap(p => p.events.filter(e => e.k === 'bar' && rfPlain(e)).map(e => e.sec))), dip: best(p => count(p, 'dip')),
  };
}
// Meilleur temps de suspension par taille de réglette : {14: 3.2, 20: 12.5…}
function bestHangs(events){
  const b = {};
  // Main entière et sans lest seulement : un temps à 2 doigts ou lesté ne se compare pas (v196)
  events.forEach(e => { if (e.k === 'hang' && rfPlain(e)) b[e.mm] = Math.max(b[e.mm] || 0, e.sec); });
  return b;
}
const lvName = lv => LEVELS[lv].name.toLowerCase();

/* ---------- Stats de profil, flamme, badges ---------- */
// Participations d'un grimpeur aux séances terminées : [{p (participation), d (date)}]
const partsOf = (pid, pred = () => true) => S.sessions.filter(s => s.done && pred(s)).flatMap(s => s.parts.filter(p => p.pid === pid).map(p => ({p, d:s.date, s})));
// Semaine (lundi → dimanche) d'une date, en numéro continu
const weekIdx = ts => { const d = new Date(ts), day = (d.getDay() + 6) % 7; return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - day)/864e5 + 3)/7); };
// Flamme : semaines consécutives avec au moins une séance. Elle reste allumée tant que la semaine en cours n'est pas finie
function streakInfo(weeks, now = Date.now()){
  let w = weekIdx(now); const thisWeek = weeks.has(w);
  if (!thisWeek) w--;
  let n = 0; while (weeks.has(w)){ n++; w--; }
  return {n, thisWeek};
}
function profileStats(list){
  const st = {n:list.length, pts:0, sc:0, scAvg:0, blocs:0, pulls:0, push:0, dips:0, fl:0, hangSec:0, minHang:Infinity, bestPts:0, bestBlocs:0, bestPull:0, bestFl:0,
    bestColors:0, above:0, crushed:0, goals:0, sty:{}, styF:{}, styLv:{}, anti:0, lv:LEVELS.map(() => 0), flv:LEVELS.map(() => 0), fv:LEVELS.map(() => 0), hang:{}, bar:0, weeks:new Set(), bestStreak:0,
    aboveLv:new Set(), maxNow:-1};
  let lastD = -Infinity;
  list.forEach(({p, d, s}) => {
    const t = total(p), b = blocsOf(p), pulls = pullsOf(p);
    st.pts += t; st.sc += partScore(s, p); st.blocs += b.length; st.pulls += pulls; st.push += count(p, 'push'); st.dips += count(p, 'dip'); st.weeks.add(weekIdx(d));
    const fl = b.filter(e => e.fl).length; st.fl += fl;
    st.bestPts = Math.max(st.bestPts, t); st.bestBlocs = Math.max(st.bestBlocs, b.length); st.bestFl = Math.max(st.bestFl, fl);
    st.bestPull = Math.max(st.bestPull, pulls);
    st.bestColors = Math.max(st.bestColors, new Set(b.map(e => e.lv)).size);
    if (b.some(e => e.lv > p.max)) st.above++;
    b.forEach(e => { if (e.lv > p.max) st.aboveLv.add(e.lv); });
    if (d >= lastD){ lastD = d; st.maxNow = p.max; }
    if (t >= 2*p.goal) st.crushed++;
    if (t >= p.goal) st.goals++;
    b.forEach(e => {
      st.lv[e.lv]++; if (e.fl) st.flv[e.lv]++; if (e.ax) st.anti++;
      if (e.st){ st.sty[e.st] = (st.sty[e.st] || 0) + 1; st.styLv[e.st] = Math.max(st.styLv[e.st] ?? -1, e.lv); }
    });
    p.events.forEach(e => { if (e.k === 'fail'){ st.fv[e.lv]++; if (e.st) st.styF[e.st] = (st.styF[e.st] || 0) + 1; } });
    p.events.forEach(e => { if (e.k === 'bar' && rfPlain(e)) st.bar = Math.max(st.bar, e.sec); });
    p.events.filter(e => e.k === 'hang').forEach(e => { st.hangSec += e.sec; st.minHang = Math.min(st.minHang, e.mm); st.hang[e.mm] = Math.max(st.hang[e.mm] || 0, e.sec); });
  });
  let run = 0, prev = null;
  [...st.weeks].sort((a,b) => a - b).forEach(w => { run = prev != null && w === prev + 1 ? run + 1 : 1; st.bestStreak = Math.max(st.bestStreak, run); prev = w; });
  st.scAvg = st.n ? Math.round(st.sc/st.n) : 0;
  return st;
}
// Badges par famille : 7 paliers aux couleurs des blocs (jaune → noir). v(stats) = progression, g = paliers, d(g) = description,
// s(stats) = résumé affiché. low : plus c'est petit, mieux c'est (réglette) ; bin : réussi ou pas (pas de barre de progression)
const lc = k => LEVELS[k].name.toLowerCase();
const BADGE_FAMS = [
  {id:'seances', i:'📅', n:'Séances', v:st => st.n, g:[1, 5, 15, 30, 60, 100, 200], d:g => plural(g, 'séance'), s:st => `${st.n} au total`},
  {id:'flamme', i:'🔥', n:'Flamme', v:st => st.bestStreak, g:[2, 4, 8, 12, 20, 30, 52], d:g => `${g} semaines d'affilée`, s:st => `record : ${plural(st.bestStreak, 'semaine')}`},
  {id:'couleurs', i:'🎨', n:'Couleurs', bin:true, v:st => st.lv.reduce((m, n, lv) => n ? lv + 1 : m, 0), g:[1, 2, 3, 4, 5, 6, 7], d:g => `Un bloc ${lc(g - 1)}`,
    s:st => { const m = st.lv.reduce((x, n, lv) => n ? lv : x, -1); return m < 0 ? 'aucun bloc' : `plus dur : ${lc(m)}`; }},
  {id:'blocs', i:'🧱', n:'Blocs', v:st => st.blocs, g:[10, 50, 150, 300, 600, 1000, 2000], d:g => `${fmt(g)} blocs`, s:st => `${fmt(st.blocs)} au total`},
  {id:'flashs', i:'⚡', n:'Flashs', v:st => st.fl, g:[1, 10, 30, 75, 150, 300, 600], d:g => plural(g, 'flash'), s:st => `${fmt(st.fl)} au total`},
  {id:'objectifs', i:'🎯', n:'Objectifs', v:st => st.goals, g:[1, 5, 15, 30, 60, 100, 200], d:g => `Atteint ${g} fois`, s:st => `atteint ${st.goals} fois`},
  // Un badge par couleur réussie au-dessus de son niveau max (violet → bloc rouge : badge rouge), sans les paliers d'en dessous.
  // Le suivant proposé : la couleur juste au-dessus ; les couleurs déjà sous le max, jamais réussies au-dessus, ne sont plus montrées.
  {id:'audessus', i:'🚀', n:'Au-dessus du max', bin:true, v:st => Math.max(-1, ...st.aboveLv), g:[0, 1, 2, 3, 4, 5, 6], d:g => `Un bloc ${lc(g)} au-dessus de ton max`,
    s:st => st.aboveLv.size ? `plus haut : ${lc(Math.max(...st.aboveLv))}` : 'pas encore', ok:(st, g) => st.aboveLv.has(g),
    next:st => Math.max(st.maxNow, ...st.aboveLv) + 1, hide:(st, g) => g <= st.maxNow && !st.aboveLv.has(g)},
  {id:'polyvalent', i:'✨', n:'Polyvalent', v:st => Object.keys(st.sty).length, g:[2, 3, 4, 5, 6, 7, 9], d:g => g === 9 ? 'Les 9 styles' : `${g} styles différents`,
    s:st => `${plural(Object.keys(st.sty).length, 'style')} noté${Object.keys(st.sty).length > 1 ? 's' : ''}`},
  {id:'antistyles', i:'🧠', n:'Antistyles', v:st => st.anti, g:[1, 10, 25, 50, 100, 200, 400], d:g => g > 1 ? `${g} blocs` : '1 bloc', s:st => `${plural(st.anti, 'bloc')} au total`},
  {id:'points', i:'🏆', n:'Points', v:st => st.pts, g:[5000, 20000, 50000, 100000, 250000, 500000, 1000000], d:g => `${fmt(g)} pts`, s:st => `${fmt(st.pts)} au total`},
  {id:'tractions', i:'💪', n:'Tractions', v:st => st.pulls, g:[10, 50, 150, 300, 600, 1000, 2000], d:g => `${fmt(g)} tractions`, s:st => `${fmt(st.pulls)} au total`},
  {id:'pompes', i:'🤸', n:'Pompes', v:st => st.push, g:[10, 50, 150, 300, 600, 1000, 2000], d:g => `${fmt(g)} pompes`, s:st => `${fmt(st.push)} au total`},
  {id:'poutre', i:'⏱️', n:'Poutre', v:st => Math.floor(st.hangSec), g:[60, 300, 900, 1800, 3600, 7200, 14400], d:g => g < 3600 ? `${g/60} min` : `${g/3600} h`,
    s:st => `${Math.floor(st.hangSec/60)} min au total`},
  {id:'reglette', i:'🪨', n:'Réglette', low:true, v:st => st.minHang, g:[20, 18, 16, 14, 12, 10, 8], d:g => `Tenir ${g} mm`,
    s:st => st.minHang < Infinity ? `plus petite : ${st.minHang} mm` : 'pas encore de suspension'},
  {id:'barre', i:'✋', n:'Barre', v:st => st.bar, g:[15, 30, 45, 60, 90, 120, 180], d:g => g < 60 ? `${g} s d'affilée` : g % 60 ? `1 min 30 d'affilée` : `${g/60} min d'affilée`,
    s:st => st.bar ? `record : ${fmtSec(st.bar)}` : 'pas encore de suspension'},
// v190 : points cachés, les familles Points et Objectifs ne s'affichent plus (leurs paliers restent calculables)
].filter(f => !['points', 'objectifs'].includes(f.id));
// Un badge par palier (familles × 7)
const BADGES = BADGE_FAMS.flatMap(f => f.g.map((g, k) => ({f, k, g, i:f.i, n:`${f.n} ${lc(k)}`, d:f.d(g), ok:st => f.ok ? f.ok(st, g) : f.low ? f.v(st) <= g : f.v(st) >= g})));
// Illustrations des badges : une image par famille et par couleur, assets/badges/<famille>/<couleur>.webp.
// Pour retoucher une seule couleur, il suffit de remplacer son fichier. Image absente : l'icône de la famille reste.
const BADGE_ART = ['seances', 'flashs', 'flamme', 'objectifs', 'points', 'tractions', 'pompes', 'poutre', 'barre',
  'couleurs', 'blocs', 'audessus', 'polyvalent', 'antistyles', 'reglette'];
const badgeArt = (f, k) => BADGE_ART.includes(f.id) ? `assets/badges/${f.id}/${LEVELS[k].id}.webp` : null;
const badgeIco = (f, k) => { const src = badgeArt(f, k);
  return src ? `<span class="bm-ico art"><img src="${src}" width="54" height="54" alt="" draggable="false" data-i="${f.i}"></span>` : `<span class="bm-ico">${sym(f.i)}</span>`; };
document.addEventListener('error', e => { const t = e.target, s = t && t.parentNode;
  if (t.tagName === 'IMG' && s && s.classList && s.classList.contains('art')){ s.classList.remove('art'); s.innerHTML = sym(t.dataset.i); } }, true);
// Moment fort « Badge vert : Flashs » : l'illustration de ce badge, s'il en a une
function badgeArtOf(h){
  const m = /^Badge (\S+) : (.+)$/.exec(h.t || ''); if (!m) return null;
  const f = BADGE_FAMS.find(x => x.n === m[2]), k = LEVELS.findIndex(L => L.name.toLowerCase() === m[1]);
  return f && k >= 0 ? badgeArt(f, k) : null;
}
// Plus haut palier gagné dans une famille
const badgeTop = (f, st) => BADGES.filter(b => b.f === f && b.ok(st)).pop() || null;
// Par défaut : les badges gagnés + le suivant (terne) dans chaque famille ; « Tout voir » montre aussi les paliers d'après
let BADGES_ALL = false;
try { BADGES_ALL = localStorage.getItem('nobo.badgesAll') === '1'; } catch(e){}
function badgesHTML(st){
  const got = BADGES.filter(b => b.ok(st)).length;
  const fams = BADGE_FAMS.map(f => {
    const v = f.v(st), tiers = BADGES.filter(b => b.f === f), next = f.next ? tiers[f.next(st)] : tiers.find(b => !b.ok(st));
    const shown = (BADGES_ALL ? tiers : tiers.filter(b => b.ok(st) || b === next)).filter(b => !f.hide || !f.hide(st, b.g));
    return `<div class="bfam"><div class="bfam-h">${sym(f.i)}<b>${f.n}</b><small>${f.s(st)}</small></div>
      <div class="bmeds">${shown.map(b => { const ok = b.ok(st), L = LEVELS[b.k];
        const bar = !ok && b === next && !f.low && !f.bin ? `<div class="bprog"><i style="width:${Math.min(100, v/b.g*100)}%"></i></div>` : '';
        return `<div class="bmed ${ok ? 'ok' : ''}" style="--c:${L.c};--ink:${L.ink}">${badgeIco(f, b.k)}<b>${L.name}</b><small>${b.d}</small>${bar}</div>`; }).join('')}</div></div>`;
  }).join('');
  return `<div class="bhead"><h2 id="j-badges" data-j="Badges">${sym('🏅')} Badges · ${got}/${BADGES.length}</h2><span class="ball">Tout voir<button class="tgl ${BADGES_ALL ? 'on' : ''}" role="switch" aria-checked="${BADGES_ALL}" aria-label="Voir tous les badges" data-a="badgesAll"></button></span></div>
  <div class="bfams">${fams}</div>`;
}

function highlights(part, sid){
  const P = pastStats(part.pid, sid), H = [], blocs = blocsOf(part);
  const lvs = [...new Set(blocs.map(e => e.lv))].sort((a,b) => b - a);
  const flv = [...new Set(blocs.filter(e => e.fl).map(e => e.lv))].sort((a,b) => b - a);
  part.events.filter(e => e.k === 'bloc' && e.prj).forEach(e => { const pr = S.projects.find(x => x.id === e.prj); if (!pr) return; const inf = projInfo(pr);
    H.push({i:'📒', t:`Projet réussi : ${pr.name} !`, s:`Après ${plural(inf.tries, 'essai')} sur ${plural(inf.sessions, 'séance')}`, lv:pr.lv}); });
  if (!P.n) H.push({i:'🎉', t:'Première séance !', s:"Le début d'une longue série"});
  // Séance cotée : on parle en cotations (« Premier bloc en 7A »), sans couleur de prise
  const gr = hasGrades(part), topG = (lv, fl) => { const g = blocs.filter(e => e.lv === lv && e.g && (!fl || e.fl)).map(e => e.g).sort((a, b) => fiAny(b) - fiAny(a))[0]; return g || lvName(lv); };
  const lvW = (lv, fl) => gr ? `en ${topG(lv, fl)}` : lvName(lv), lvK = lv => gr ? undefined : lv;
  lvs.forEach(lv => { if (lv >= part.max && !P.lv.has(lv)) H.push({i:lv > part.max ? '🔥' : '⭐', t:`Premier bloc ${lvW(lv)} !`, s:lv > part.max ? 'Au-dessus de ton niveau max' : 'À ton niveau max', lv:lvK(lv)}); });
  flv.forEach(lv => { if (lv >= part.max && !P.fl.has(lv)) H.push({i:'⚡', t:`Premier flash ${lvW(lv, true)} !`, s:'Du premier coup, respect', lv:lvK(lv)}); });
  if (P.n){
    const rec = (v, old, i, what, unit) => { if (v > old) H.push({i, t:`Record ${what} !`, s:`${fmt(v)} ${unit}${old ? ` · avant : ${fmt(old)}` : ''}`}); };
    // Meilleur score (v190, à la place du record de points)
    const sc = partScore(S.sessions.find(x => x.id === sid), part), bestSc = Math.max(0, ...partsOf(part.pid, x => x.id !== sid).map(x => partScore(x.s, x.p)));
    if (sc > bestSc) H.push({i:'🏆', t:'Meilleur score !', s:`${sc}/100${bestSc ? ` · avant : ${bestSc}` : ''}`});
    rec(blocs.length, P.blocs, '🧗', 'de blocs', blocs.length > 1 ? 'blocs' : 'bloc');
    rec(pullsOf(part), P.pull, '💪', 'de tractions', 'tractions');
    rec(count(part,'push'), P.push, '🤸', 'de pompes', 'pompes');
    // Dips (v196) : record seulement s'il y en avait déjà (pas de « record » pour les premiers)
    if (P.dip) rec(count(part,'dip'), P.dip, '💪', 'de dips', 'dips');
    // Suspensions : plus petite réglette jamais tenue, puis record de temps sur la plus petite possible
    const H2 = bestHangs(part.events), mms = Object.keys(H2).map(Number).sort((a,b) => a - b);
    const pastMin = Math.min(...Object.keys(P.hang).map(Number));
    if (mms.length && mms[0] < pastMin) H.push({i:'🪨', t:`Plus petite réglette : ${mms[0]} mm !`, s:`Tenue ${fmtSec(H2[mms[0]])}`});
    const mmRec = mms.find(mm => P.hang[mm] && H2[mm] > P.hang[mm]);
    if (mmRec) H.push({i:'⏱️', t:`Record de suspension ${mmRec} mm !`, s:`${fmtSec(H2[mmRec])} · avant : ${fmtSec(P.hang[mmRec])}`});
    const bar = Math.max(0, ...part.events.filter(e => e.k === 'bar' && rfPlain(e)).map(e => e.sec));
    if (P.bar && bar > P.bar) H.push({i:'✋', t:'Record de suspension à la barre !', s:`${fmtSec(bar)} · avant : ${fmtSec(P.bar)}`});
  }
  // Flamme et badges : on compare le grimpeur avant et après cette séance
  const s = S.sessions.find(x => x.id === sid), date = s ? s.date : Date.now();
  const beforeL = partsOf(part.pid, x => x.id !== sid && x.date < date), afterL = [...beforeL, {p:part, d:date}];
  const before = profileStats(beforeL), after = profileStats(afterL);
  const wk = weekIdx(date), streak = streakInfo(after.weeks, date).n;
  if (!before.weeks.has(wk) && streak >= 2) H.push({i:'🔥', t:`${streak} semaines d'affilée !`, s:'Ta flamme brûle toujours plus fort'});
  const pers = LEVELS.map((_, lv) => lv).filter(lv => lv >= part.max - 1 && blocCount(part, lv) && failsBeforeSuccess(part, lv) >= 3).pop();
  if (pers != null) H.push({i:'🧠', t:`Persévérance : ${gr ? topG(pers) : lvName(pers)} après ${failsBeforeSuccess(part, pers)} essais ratés`, s:"Tu n'as rien lâché", lv:lvK(pers)});
  // Badges gagnés pendant cette séance : le plus haut palier de chaque famille (le 1er de « Séances » doublonne « Première séance »)
  BADGE_FAMS.forEach(f => {
    const won = BADGES.filter(b => b.f === f && !b.ok(before) && b.ok(after) && !(f.id === 'seances' && b.k === 0)).pop();
    if (won) H.push({i:won.i, t:`Badge ${lc(won.k)} : ${f.n}`, s:won.d, lv:won.k});
  });
  return H;
}

/* ---------- Objectif intelligent ---------- */
// Moyenne « de forme » des 6 dernières séances + 10 %, arrondie à la centaine (dès 3 séances). La plus petite est écartée
// seulement si elle est sous 1 200 pts (et dès 4 séances) : une vraie séance ratée ne fait pas chuter l'objectif,
// mais une séance correcte compte, pour que la moyenne reflète le niveau de chacun.
// Les séances marquées « récup » (s.recup) ne comptent pas. La même moyenne sert aux comparaisons du récap.
// Les séances sont recomptées comme si on les refaisait aujourd'hui : barème actuel et niveau max actuel
// (renfo inchangé). Ainsi l'objectif suit tout de suite une montée de niveau ou un changement de barème.
const GOAL_WIN = 6, GOAL_MIN_N = 3, GOAL_LOW = 1200;
// list : séances {t, …} les plus récentes d'abord ; out = écartée (la plus petite, si elle est sous GOAL_LOW)
function formKeep(list){
  const low = list.length >= 4 ? list.reduce((m, x) => x.t < m.t ? x : m) : null;
  return list.map(x => ({...x, out:!!low && x === low && x.t < GOAL_LOW}));
}
const totalNow = (part, max) => part.events.reduce((a, e) => a + (e.k === 'bloc' ? ptsFor(e.lv, max, e.fl, e.ax) : e.p || 0), 0);
function smartGoalInfo(pid, max, before = Infinity){
  const all = partsOf(pid, x => x.date < before && !x.recup).sort((a, b) => b.d - a.d).slice(0, GOAL_WIN).map(x => ({d:x.d, t:totalNow(x.p, max)}));
  if (all.length < GOAL_MIN_N) return {list:all, goal:null};
  const list = formKeep(all), used = list.filter(x => !x.out), avg = used.reduce((a, x) => a + x.t, 0)/used.length;
  return {list, used:used.length, avg:Math.round(avg), goal:Math.max(300, Math.round(avg*1.1/100)*100)};
}
// Objectif qu'aurait eu un grimpeur à une date donnée. Avant le 5 octobre 2026 : ancienne règle (séances de l'ancien barème, telles quelles)
function goalAt(prof, date){
  if (prof.autoGoal === false) return prof.goal;
  if (date >= SCALE_CUT) return smartGoalInfo(prof.id, prof.max, date).goal || prof.goal;
  const last = partsOf(prof.id, x => x.date < date && isOldScale(x) && !x.recup).sort((a, b) => b.d - a.d).slice(0, 5).map(x => total(x.p));
  return last.length < 3 ? prof.goal : Math.max(300, Math.round(last.reduce((a, v) => a + v, 0)/last.length*1.1/100)*100);
}
function smartGoal(pid){
  const p = S.profiles.find(x => x.id === pid);
  return p ? smartGoalInfo(pid, p.max).goal : null;
}
const goalOf = p => (p.autoGoal !== false && smartGoal(p.id)) || p.goal;

/* ---------- Séance à plusieurs : les horaires de chacun ---------- */
// Un ami ou un invité arrivé en retard, ou parti avant, a ses propres horaires (envoyés avec sa partie : sa durée et ses stats
// ne prennent pas celles de la séance). Début : quand il a été ajouté (p.from) ; s'il ne grimpe que bien plus tard (premier
// bloc > 20 min après), 10 min avant ce bloc (l'échauffement). Fin : son départ (p.to : relais sur son téléphone), sinon la fin
// de la séance ; s'il avait arrêté bien avant (dernière action > 30 min avant), 10 min après elle.
function partSpan(s, p){
  const ts = p.events.map(e => e.t).filter(Boolean);
  let date = Math.max(s.date, p.from || 0), end = p.to || s.end || Date.now();
  if (ts.length){
    const first = Math.min(...ts), last = Math.max(...ts);
    if (first - date > 20*60e3) date = first - 10*60e3;
    if (!p.to && end - last > 30*60e3) end = last + 10*60e3;
  }
  return {date, end:Math.max(end, date + 60e3)};
}

/* ---------- Invités ---------- */
// Grimpeurs sans compte notés sur mon téléphone : S.guests [{id, name, av, color, max, goal, newbie?, friend?, notIds?}].
// Leur partie dans une séance porte pid = guest = id de l'invité : ils ont leur propre historique (objectif automatique,
// moments forts, première séance de débutant), à part du mien. Une fois inscrits et amis, on leur envoie leurs séances
// (envoi classique, à accepter) et ils deviennent cet ami dans mes séances (friend = son compte).
const guests = () => (S.guests || []).filter(g => !(S.tomb || {})[g.id]);
const activeGuests = () => guests().filter(g => !g.friend);
const guestGoal = g => g.newbie ? GOAL_BASE : (smartGoalInfo(g.id, g.max).goal || g.goal || GOAL_BASE);
const guestSessions = gid => S.sessions.filter(s => s.done && s.parts.some(p => p.guest === gid && p.events.length));
const guestPart = g => ({pid:g.id, guest:g.id, name:g.name, emoji:'', av:g.av || 'gobi', color:g.color, max:g.max, goal:guestGoal(g), gv:4, events:[]});
// Ami qui a sûrement été cet invité : même prénom (sans accents ni majuscules), sauf si on a déjà dit « ce n'est pas lui »
const firstWord = s => norm(String(s || '')).trim().split(/\s+/)[0] || '';
const guestMatch = g => NoboSync.user() ? NoboSocial.friends().find(a => firstWord(a.name) === firstWord(g.name) && !(g.notIds || []).includes(a.id)) || null : null;

// Fiche « comment est calculé mon objectif » (depuis la séance, le profil ou le récap)
function goalInfoSheet(pid, sid){
  const p = S.profiles.find(x => x.id === pid); if (!p) return;
  const s = sid && S.sessions.find(x => x.id === sid), part = s && s.parts.find(x => x.pid === pid);
  // Séance en cours : l'objectif fixé au départ. Sinon (profil, récap) : le prochain objectif
  const live = part && !s.done, info = smartGoalInfo(p.id, p.max, live ? s.date : Infinity), auto = p.autoGoal !== false;
  const goal = live ? part.goal : goalOf(p);
  let body;
  if (!auto) body = `<p>C'est ton <b>objectif manuel</b>, réglé dans ton profil. Avec l'objectif automatique, il suivrait ta forme du moment.</p>`;
  else if (!info.goal){
    const left = GOAL_MIN_N - info.list.length;
    body = `<p>C'est ton objectif de départ. Dans <b>${plural(left, 'séance')}</b>, il deviendra automatique et suivra ta forme : la moyenne de tes meilleures séances récentes, plus 10 %.</p>`;
  } else {
    const maxT = Math.max(...info.list.map(x => x.t), goal);
    const nOut = info.list.length - info.used;
    body = `<p>Il suit ta forme : c'est la <b>moyenne de tes ${info.list.length} dernières séances</b>, plus 10 %, arrondie à la centaine.${nOut ? ` La plus petite est écartée car elle est sous ${fmt(GOAL_LOW)} pts : une séance ratée ne fait pas chuter ton objectif.` : info.list.length >= 4 ? ` Ta plus petite séance dépasse ${fmt(GOAL_LOW)} pts : elle compte aussi.` : ''}</p>
    <div class="gcalc">${info.list.map(x => `<div class="gc-row ${x.out ? 'out' : ''}"><span>${new Date(x.d).toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'})}</span><i><b style="width:${x.t/maxT*100}%"></b></i><em>${fmt(x.t)}</em></div>`).join('')}
      <div class="gc-sum"><span>Moyenne</span><em>${fmt(info.avg)} pts</em></div>
      <div class="gc-sum"><span>+ 10 %, arrondi</span><em>${fmt(info.goal)} pts</em></div></div>
    ${live && info.goal !== goal ? `<p class="hint">L'objectif de cette séance a été fixé à son début, avec ton niveau et tes réglages d'alors.</p>` : ''}
    <p class="hint">Les séances sont recomptées avec le barème d'aujourd'hui et ton niveau ${lvName(p.max)} : si tu montes de niveau, l'objectif s'ajuste tout de suite. Les séances marquées « Séance récup » ne comptent pas.</p>`;
  }
  openSheet(`<div class="cfm gsheet"><div class="gs-ico">${sym("🎯")}</div><h2>${live || !s ? 'Objectif' : 'Prochain objectif'} : ${fmt(goal)} pts</h2>${body}</div>
    <button class="btn big" data-a="closeSheet">Compris</button>
    <button class="linkbtn" data-a="openGuide" data-v="points">Comment marchent les points ?</button>`);
}

/* ---------- Montée de niveau ---------- */
// Proposée après au moins 3 blocs de la couleur au-dessus, sur au moins 2 séances différentes (au niveau actuel)
function levelUpCheck(p){
  const up = p.max + 1; if (up > 6) return null;
  const list = partsOf(p.id, s => s.date >= (p.levelAt || 0)).filter(x => x.p.max === p.max);
  const withUp = list.filter(x => blocCount(x.p, up));
  const n = withUp.reduce((a, x) => a + blocCount(x.p, up), 0);
  if (n < 3 || withUp.length < 2) return null;
  if (p.skipLv === up && partsOf(p.id).length < (p.skipN || 0) + 3) return null; // « pas encore » : on repropose 3 séances plus tard
  return {pid:p.id, up, n, sessions:withUp.length};
}
// Débutant (« jamais grimpé ») : sa première séance fixe son niveau max et son objectif.
// Max = la plus haute couleur réussie au moins 2 fois (sinon la plus haute réussie), jamais sous le bleu pour un débutant
// sportif (prof.sporty : « tu fais du sport qui muscle ? », les verts sont trop faciles pour lui) ; la séance est recomptée à ce niveau,
// puis objectif = ses points + 10 %, arrondi à la centaine (comme l'objectif automatique). Sans bloc réussi : on attend la suivante.
function calibrate(prof, part){
  const lvs = blocsOf(part).map(e => e.lv); if (!lvs.length) return;
  const twice = lvs.filter(lv => lvs.filter(x => x === lv).length >= 2);
  const max = Math.max(twice.length ? Math.max(...twice) : Math.max(...lvs), prof.sporty ? 2 : 0);
  part.events.forEach(e => { if (e.k === 'bloc') e.p = ptsFor(e.lv, max, e.fl, e.ax); });
  const goal = Math.max(300, Math.round(total(part)*1.1/100)*100);
  part.max = max; part.calib = {max, goal};
  prof.max = max; prof.goal = goal; delete prof.newbie; delete prof.sporty;
}
let LVQ = [];
function nextLevelUp(){
  const it = LVQ.shift(); if (!it) return;
  const p = S.profiles.find(x => x.id === it.pid); if (!p) return nextLevelUp();
  const L = LEVELS[it.up];
  sfx.record(); vibrate([30, 40, 30]);
  openSheet(`<div class="lvup">
    <div class="lvup-badge" style="--c:${L.c}">${sym("⬆️")}</div>
    <h2>${esc(p.name)}, prêt à passer ${lvName(it.up)} ?</h2>
    <p>Tu as réussi <b>${it.n} blocs ${lvName(it.up)}s</b> sur ${it.sessions} séances différentes. Il est temps de viser plus haut !</p>
    <p class="hint">Ton niveau max passe à ${lvName(it.up)} : ton score de séance se calcule désormais par rapport à cette couleur. Tes anciennes séances ne changent pas.</p>
    <div class="row"><button class="btn dark" data-a="lvNo" data-id="${p.id}" data-up="${it.up}">Pas encore</button><button class="btn" data-a="lvYes" data-id="${p.id}" data-up="${it.up}">Je monte ! ${sym("🚀")}</button></div>
  </div>`);
}

/* ---------- Carnet de projets ---------- */
const projEvents = id => S.sessions.flatMap(s => s.parts.flatMap(p => p.events.filter(e => e.prj === id).map(e => ({e, sid:s.id}))));
function projInfo(pr){
  const ev = projEvents(pr.id), win = ev.find(x => x.e.k === 'bloc');
  return {tries:ev.length, sessions:new Set(ev.map(x => x.sid)).size, done:!!win, doneAt:win && win.e.t};
}
// Photo réduite (800 px max, JPEG) pour tenir dans la mémoire du téléphone
function readPhoto(file, max = 800, q = .7){
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max/Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}
// Photo de profil : recadrée en carré au centre
function squarePhoto(file, size = 320, q = .8){
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height), c = document.createElement('canvas');
      c.width = c.height = Math.min(size, s);
      c.getContext('2d').drawImage(img, (img.width - s)/2, (img.height - s)/2, s, s, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}
// Envoi de ma photo de profil au compte (au démarrage, au retour du réseau, après connexion).
// Photo choisie sans compte : elle est rattachée au compte dès qu'on se connecte.
let AVPH_BUSY = false;
async function uploadAvPhoto(){
  const me = meP(), u = NoboSync.user();
  if (IS_DEMO || AVPH_BUSY || !me || !u || !isPh(me.av)) return;
  let key = me.av;
  if (avPhOwner(key) !== u.id){
    if (!AVPH[key]) return;
    const nk = `ph:${u.id}:${key.split(':')[2]}`;
    AVPH[nk] = AVPH[key]; delete AVPH[key]; key = nk; AVPH_UP = nk;
    S.profiles = S.profiles.map(x => x.id === me.id ? {...x, av:nk} : x); saveAvPh(); save();
  }
  if (AVPH_UP !== key || !AVPH[key]) return;
  AVPH_BUSY = true;
  try {
    await NoboSync.file('POST', 'a/' + u.id, AVPH[key], true);
    AVPH_UP = null; saveAvPh(); save(); // le compte peut maintenant pointer vers la photo
  } catch(e){}
  AVPH_BUSY = false;
}
function deleteAvPhoto(){
  AVPH_UP = null; saveAvPh();
  const u = NoboSync.user();
  if (!IS_DEMO && u){ NoboSync.file('DELETE', 'a/' + u.id).catch(() => {}); NoboSync.rest('DELETE', `account_photos?user_id=eq.${u.id}`).catch(() => {}); }
}
// Photos des projets : gardées à part du gros bloc synchronisé (sur le téléphone, et dans le compte : seau de photos,
// p/<compte>/<projet> ; avant : table project_photos).
// Le projet garde seulement x.ph (date de la photo) ; un autre appareil la télécharge à l'affichage.
const PRJ_K = IS_DEMO ? 'nobo.demo.prjphotos' : 'nobo.prjphotos', PRJ_UP_K = PRJ_K + '.envoi';
const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch(e){ return d; } };
// Photos dans le grand stockage (déménagées du petit au premier lancement) ; la liste d'envoi, petite, reste dans le petit
const PRJ_BOX = NoboStore.box('photos:' + PRJ_K, PRJ_K, b => { PRJ_PH = b.data; if (Object.keys(PRJ_PH).length && APP_UP && !$('#ov') && V.name !== 'session') render(); });
let PRJ_PH = PRJ_BOX.data, PRJ_UP = readJSON(PRJ_UP_K, []);
const PRJ_WAIT = {};
function savePrjPhotos(){
  PRJ_BOX.data = PRJ_PH; PRJ_BOX.save();
  try { localStorage.setItem(PRJ_UP_K, JSON.stringify(PRJ_UP)); } catch(e){}
}
function setPrjPhoto(x, data){
  PRJ_PH[x.id] = data; x.ph = Date.now(); delete x.photo;
  if (!PRJ_UP.includes(x.id)) PRJ_UP.push(x.id);
  savePrjPhotos(); uploadPrjPhotos();
}
function delPrjPhoto(id){
  delete PRJ_PH[id]; PRJ_UP = PRJ_UP.filter(x => x !== id); savePrjPhotos();
  const u = NoboSync.user();
  if (!IS_DEMO && u){ NoboSync.file('DELETE', `p/${u.id}/${id}`).catch(() => {}); NoboSync.rest('DELETE', `project_photos?project_id=eq.${encodeURIComponent(id)}`).catch(() => {}); }
}
// Photo d'un projet : sur ce téléphone, sinon téléchargée depuis le compte (la page se redessine à l'arrivée)
function prjPhoto(x){
  if (!x) return null;
  if (x.photo) return x.photo;
  if (!x.ph) return null;
  if (PRJ_PH[x.id]) return PRJ_PH[x.id];
  // Grand stockage pas encore lu : la photo y est peut-être (la page se redessine à son arrivée)
  if (!PRJ_BOX.ready) return null;
  if (!IS_DEMO && NoboSync.user() && !PRJ_WAIT[x.id]){
    PRJ_WAIT[x.id] = true;
    NoboSync.file('GET', `p/${NoboSync.user().id}/${x.id}`).then(d => d || NoboSync.rest('GET', `project_photos?select=data&project_id=eq.${encodeURIComponent(x.id)}`).then(r => r[0] && r[0].data)).then(d => {
      if (d){ PRJ_PH[x.id] = d; savePrjPhotos(); if (!$('#ov') && V.name !== 'session') render(); }
    }).catch(() => {}).finally(() => setTimeout(() => { delete PRJ_WAIT[x.id]; }, 60000));
  }
  return null;
}
let uploadingPrj = false;
async function uploadPrjPhotos(){
  if (IS_DEMO || !NoboSync.user() || uploadingPrj || !PRJ_UP.length) return;
  uploadingPrj = true;
  try {
    for (const id of PRJ_UP.slice()){
      if (PRJ_PH[id] && /^[A-Za-z0-9_-]{1,80}$/.test(id)) await NoboSync.file('POST', `p/${NoboSync.user().id}/${id}`, PRJ_PH[id], true);
      PRJ_UP = PRJ_UP.filter(x => x !== id); savePrjPhotos();
    }
  } catch(e){} finally { uploadingPrj = false; }
}
// Une fois par compte : mes photos encore dans les anciennes tables (profil, projets) passent dans le seau de photos, puis sont
// retirées des tables (46_photos_fichiers.sql). Les photos de messages, elles, s'effacent avec leurs messages au bout de 60 jours.
let MOVING_PH = false;
async function movePhotosToFiles(){
  const u = NoboSync.user(), k = 'nobo.files46.' + (u && u.id);
  if (IS_DEMO || !u || MOVING_PH) return;
  try { if (localStorage.getItem(k)) return; } catch(e){ return; }
  MOVING_PH = true;
  try {
    for (const r of await NoboSync.rest('GET', `account_photos?select=user_id&user_id=eq.${u.id}`)){
      const mine = (meP() || {}).av, d = (isPh(mine) && AVPH[mine]) || ((await NoboSync.rest('GET', `account_photos?select=data&user_id=eq.${r.user_id}`))[0] || {}).data;
      if (d) await NoboSync.file('POST', 'a/' + u.id, d, true);
      await NoboSync.rest('DELETE', `account_photos?user_id=eq.${u.id}`);
    }
    for (const r of await NoboSync.rest('GET', 'project_photos?select=project_id')){
      const id = r.project_id;
      // Identifiant inattendu (jamais vu) : la photo reste dans l'ancienne table plutôt que d'être perdue
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) continue;
      const d = PRJ_PH[id] || ((await NoboSync.rest('GET', `project_photos?select=data&project_id=eq.${encodeURIComponent(id)}`))[0] || {}).data;
      if (d) await NoboSync.file('POST', `p/${u.id}/${id}`, d, true);
      await NoboSync.rest('DELETE', `project_photos?project_id=eq.${encodeURIComponent(id)}`);
    }
    try { localStorage.setItem(k, '1'); } catch(e){}
  } catch(e){} finally { MOVING_PH = false; }
}
// Une fois : les photos rangées dans les projets (ancienne version) passent à part
function movePrjPhotos(){
  let moved = false;
  S.projects.forEach(x => { if (x.photo && /^data:image\//.test(x.photo)){ setPrjPhoto(x, x.photo); moved = true; } else if (x.photo === null) delete x.photo; });
  return moved;
}
let draftPrj = null;
function prjSheet(){
  const x = draftPrj;
  openSheet(`
    <h2>${x.id ? 'Modifier le projet' : ("Nouveau projet " + sym("📒"))}</h2>
    <label class="prjphoto">${x.photo ? `<img src="${x.photo}" alt="Photo du bloc">` : ("<span>" + sym("📷") + "<small>Prendre ou choisir une photo du bloc</small></span>")}<input type="file" id="prjfile" accept="image/*" hidden></label>
    <label class="lbl" for="prjname">Nom</label>
    <input id="prjname" class="inp" value="${esc(x.name)}" placeholder="Ex : Le dévers du fond" maxlength="40" autocomplete="off">
    <label class="lbl">Couleur</label>
    <div class="levels">${LEVELS.map((L, lv) => `<button class="${L.id} ${lv === x.lv ? 'on' : ''}" style="--c:${L.c}" data-a="prjLv" data-v="${lv}" aria-label="${L.name}" aria-pressed="${lv === x.lv}">${hold(lv,'picker')}<span>${L.name}</span></button>`).join('')}</div>
    <label class="lbl" for="prjnotes">Notes / beta</label>
    <textarea id="prjnotes" class="inp prjnotes" rows="3" maxlength="600" placeholder="Prises clés, méthode, où tu bloques…">${esc(x.notes || '')}</textarea>
    <div class="row">${x.id ? `<button class="btn dark" data-a="prjDelete" aria-label="Supprimer le projet" style="flex:0 0 auto">${sym('🗑️')}</button>` : ''}<button class="btn" data-a="prjSave" id="prjsave" ${x.name.trim() ? '' : 'disabled'}>Enregistrer</button></div>`);
  $('#prjname').addEventListener('input', e => { draftPrj.name = e.target.value; $('#prjsave').disabled = !draftPrj.name.trim(); });
  $('#prjnotes').addEventListener('input', e => { draftPrj.notes = e.target.value; });
  $('#prjfile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { draftPrj.photo = await readPhoto(f); refreshSheet(prjSheet); sfx.select(); } catch(err){ toast('❌ Impossible de lire cette photo'); }
  });
}
function prjView(id){
  const pr = S.projects.find(x => x.id === id); if (!pr) return;
  const inf = projInfo(pr), inSession = V.name === 'session';
  openSheet(`<div class="prjv">
    ${prjPhoto(pr) ? `<img class="prjimg" src="${prjPhoto(pr)}" alt="Photo du bloc">` : ''}
    <h2>${dot(pr.lv)} ${esc(pr.name)}</h2>
    <div class="ptags prjtags">
      ${inf.done ? `<span>${sym('circle-check')} Réussi le ${new Date(inf.doneAt).toLocaleDateString('fr-FR', {day:'numeric', month:'long'})}</span>` : ("<span>" + sym("⏳") + " En cours</span>")}
      <span>${sym("🔁")} ${plural(inf.tries, 'essai')}</span><span>${sym("📅")} ${plural(inf.sessions, 'séance')}</span>
    </div>
    ${pr.notes ? `<p class="prjnotes-v">${esc(pr.notes)}</p>` : ''}
    ${inSession && !inf.done ? `<div class="row"><button class="btn dark" data-a="prjFail" data-id="${id}">✗ Essai raté</button><button class="btn" data-a="prjWin" data-id="${id}">${sym('circle-check')} Réussi !</button></div>` : ''}
    <div class="row" style="margin-top:12px"><button class="btn dark" data-a="prjEdit" data-id="${id}">${sym("✏️")} Modifier</button></div>
  </div>`);
}
// Puces des projets en cours, dans la séance
function prjChips(part){
  const L = S.projects.filter(x => x.pid === part.pid && !projInfo(x).done);
  return `<div class="prjchips"><span class="pcl">${sym("📒")} Projets</span>
    ${L.map(x => `<button class="prjchip" data-a="prjOpen" data-id="${x.id}">${prjPhoto(x) ? `<img src="${prjPhoto(x)}" alt="">` : dot(x.lv)}<span>${esc(x.name)}</span><em>${projInfo(x).tries}</em></button>`).join('')}
    <button class="prjchip add" data-a="prjNew" data-pid="${part.pid}">＋ Projet</button></div>`;
}
function projectsHTML(p){
  const prs = S.projects.filter(x => x.pid === p.id).map(x => ({x, inf:projInfo(x)}))
    .sort((a, b) => (a.inf.done - b.inf.done) || (b.inf.doneAt || b.x.created) - (a.inf.doneAt || a.x.created));
  return `<h2 id="j-projets" data-j="Projets">${sym("📒")} Carnet de projets</h2>
    ${prs.length ? prs.map(({x, inf}) => `<button class="pcard2 prjcard ${inf.done ? 'done' : ''}" data-a="prjOpen" data-id="${x.id}">
      ${prjPhoto(x) ? `<img src="${prjPhoto(x)}" alt="">` : `<span class="prjph" style="--c:${LEVELS[x.lv].c}">${sym("📒")}</span>`}
      <span class="pc-t"><b>${esc(x.name)}</b><small>${dot(x.lv)} ${LEVELS[x.lv].name} · ${plural(inf.tries, 'essai')} · ${inf.done ? (sym('circle-check') + " réussi") : (sym("⏳") + " en cours")}</small></span><i class="chev">›</i></button>`).join('')
      : '<div class="empty" style="padding:20px">Un bloc te résiste ? Ajoute-le ici avec une photo et suis tes essais séance après séance.</div>'}
    <button class="pickc add" style="width:100%;margin-top:4px" data-a="prjNew" data-pid="${p.id}">+ Nouveau projet</button>`;
}

/* ---------- Stats du profil : pyramide, styles, taux par couleur, calendrier, évolution ---------- */
// Blocs réussis par style (ceux notés avec la roue), antistyles signalés
function stylesCard(p, list){
  const n = {}; list.forEach(({p:q}) => blocsOf(q).forEach(e => { if (e.st) n[e.st] = (n[e.st] || 0) + 1; }));
  const anti = p.anti || [], max = Math.max(1, ...Object.values(n));
  if (!Object.keys(n).length) return '';
  return `<h2 id="j-styles" data-j="Styles">${sym("🧱")} Styles</h2>
    <div class="pcard pyr">${ALL_STYLES.filter(([id]) => n[id] || anti.includes(id)).map(([id, name]) => `<div class="pyrow"><span>${name}${anti.includes(id) ? ' <em class="antitag">antistyle</em>' : ''}</span>
      <div class="pyb"><i style="width:${(n[id] || 0)/max*100}%;background:var(--acc)"></i></div><b>${n[id] || 0}</b></div>`).join('')}
    <p class="hint" style="margin-top:8px">Appuie longuement sur une couleur pendant la séance pour noter le style du bloc.</p></div>`;
}
// Par salle : séances, score moyen, meilleure couleur (les cotations changent d'une salle à l'autre)
function gymsCard(list){
  const by = {};
  list.forEach(({p, s}) => { const g = s && s.gym; if (!g) return;
    const o = by[g] = by[g] || {n:0, pts:0, lv:-1, name:sGym(s)}; o.n++; o.pts += partScore(s, p); blocsOf(p).forEach(e => { o.lv = Math.max(o.lv, e.lv); }); });
  const ids = Object.keys(by).sort((a, b) => by[b].n - by[a].n); if (!ids.length) return '';
  return `<h2 id="j-salles" data-j="Salles">${sym('🏔️')} Salles</h2><div class="pcard gymst">${ids.map(id => `<div><span><b>${esc(by[id].name || 'Salle')}</b><small>${plural(by[id].n, 'séance')} · score moyen ${Math.round(by[id].pts/by[id].n)}</small></span>${by[id].lv >= 0 ? `<em>max ${dot(by[id].lv)}</em>` : ''}</div>`).join('')}</div>`;
}
function profileStatsHTML(p, list, st){
  if (!st.n) return '';
  const maxLv = Math.max(1, ...st.lv);
  const pyr = `<h2 id="j-niveaux" data-j="Niveaux">${sym("🔺")} Pyramide des niveaux</h2>
    <div class="pcard pyr">${[6, 5, 4, 3, 2, 1, 0].map(lv => `<div class="pyrow"><span>${LEVELS[lv].name}</span>
      <div class="pyb"><i style="width:${st.lv[lv]/maxLv*100}%;background:${LEVELS[lv].c}" class="${lv === 6 ? 'noir' : ''}"></i></div><b>${st.lv[lv]}</b></div>`).join('')}</div>`;
  // Taux de flash et de réussite par couleur, sur la même base (tous les essais : réussis + ratés) :
  // le flash ne peut donc jamais dépasser la réussite
  const rows = LEVELS.map((L, lv) => ({L, lv, ok:st.lv[lv], fl:st.flv[lv], ko:st.fv[lv]})).filter(r => r.ok || r.ko);
  const anyFail = rows.some(r => r.ko);
  const rates = rows.length ? `<h2 id="j-flash" data-j="Flash et réussite">${sym("⚡")} Flash et réussite par couleur</h2>
    <div class="pcard rates"><div class="rth"><span></span><span>réussis</span><span>flash</span>${anyFail ? '<span>réussite</span>' : ''}</div>
    ${rows.map(r => `<div class="rtr"><span>${dot(r.lv)} ${r.L.name}</span><b>${r.ok}</b><b>${Math.round(r.fl/(r.ok + r.ko)*100)} %</b>${anyFail ? `<b>${Math.round(r.ok/(r.ok + r.ko)*100)} %</b>` : ''}</div>`).join('')}
    ${anyFail ? '' : '<p class="hint">Note aussi tes essais ratés (✗) pour voir ton taux de réussite.</p>'}</div>` : '';
  // Calendrier : 16 semaines (lundi → dimanche). Sur mon profil, les 2 dernières colonnes sont à venir :
  // mes séances prévues (je viens ou peut-être) y apparaissent dans la couleur de l'appli, touchables
  const own = p === meP() && typeof planOn === 'function' && planOn(), FW = own ? 2 : 0;
  const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
  const byDay = {}, nByDay = {}; list.forEach(({p:q, d, s:qs}) => { const k = dayKey(d); byDay[k] = Math.max(byDay[k] || 0, partScore(qs, q)); nByDay[k] = (nByDay[k] || 0) + 1; });
  const maxDay = Math.max(1, ...Object.values(byDay));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const start = new Date(today); start.setDate(today.getDate() - (today.getDay() + 6) % 7 - (15 - FW)*7);
  const planned = {};
  if (own) upcomingPlans().filter(x => !x.cancelled && ['yes', 'maybe'].includes(NoboSocial.myPlanStatus(x.id))).forEach(x => { planned[dayKey(Date.parse(x.starts_at))] = planned[dayKey(Date.parse(x.starts_at))] || x; });
  let cells = '', months = '', lastM = -1, nDays = 0, nPlan = 0;
  for (let w = 0; w < 16; w++){
    const wd = new Date(start); wd.setDate(start.getDate() + w*7);
    months += `<span>${wd.getMonth() !== lastM ? wd.toLocaleDateString('fr-FR', {month:'short'}).replace('.', '') : ''}</span>`; lastM = wd.getMonth();
    for (let d = 0; d < 7; d++){
      const day = new Date(start); day.setDate(start.getDate() + w*7 + d);
      const v = byDay[dayKey(day)] || 0; if (v) nDays++;
      const fut = day > today, pl = !v && day >= today && planned[dayKey(day)]; if (pl) nPlan++;
      cells += pl ? `<i style="grid-column:${w + 1};grid-row:${d + 1}" class="plan" data-a="openPlan" data-id="${pl.id}" title="${esc(planTitle(pl))} · ${planWhen(pl)}"></i>`
        : `<i style="grid-column:${w + 1};grid-row:${d + 1};${v ? `background:rgba(255,200,0,${(.35 + .65*v/maxDay).toFixed(2)})` : ''}" class="${fut ? 'fut' : ''}" title="${day.toLocaleDateString('fr-FR')}"${v
          ? ` data-a="calDay" data-t="${esc(`${day.toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'})} · score ${v}/100${nByDay[dayKey(day)] > 1 ? ` · ${nByDay[dayKey(day)]} séances` : ''}`)}"` : ''}></i>`;
    }
  }
  // Légende : plus la case est vive, plus le score du jour est haut (meilleure séance du jour) ; toucher une case = son score
  const cal = `<h2 id="j-cal" data-j="Calendrier">${sym("📅")} Calendrier</h2>
    <div class="pcard"><div class="calm">${months}</div><div class="cal">${cells}</div>
    <div class="tl-leg cal-leg"><span class="cgrad">moins${[.35, .57, .78, 1].map(a => `<i class="cdot" style="background:rgba(255,200,0,${a})"></i>`).join('')}meilleur score</span>${own ? '<span><i class="cdot plan"></i>prévu</span>' : ''}</div>
    <p class="hint" style="margin-top:4px">${plural(nDays, 'jour')} de grimpe sur les ${16 - FW} dernières semaines${nPlan ? ` · ${nPlan} séance${nPlan > 1 ? 's' : ''} prévue${nPlan > 1 ? 's' : ''}` : ''}${nDays ? '<br>Touche un jour pour voir son score.' : ''}</p></div>`;
  // Évolution : meilleur bloc de chaque séance + niveau max (pointillés)
  const lastS = list.slice(-20);
  let evo = '';
  if (lastS.length >= 2){
    const VW = 320, VH = 140, L0 = 22, R0 = 8, T = 10, B = 22, PW = VW - L0 - R0, PH = VH - T - B;
    const X = i => L0 + (lastS.length === 1 ? PW/2 : i/(lastS.length - 1)*PW), Y = lv => T + (6 - lv)/6*PH;
    const best = lastS.map(({p:q}) => { const b = blocsOf(q); return b.length ? Math.max(...b.map(e => e.lv)) : null; });
    const pts = best.map((b, i) => b == null ? null : [X(i), Y(b), b]).filter(Boolean);
    const maxLine = lastS.map(({p:q}, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(q.max).toFixed(1)}`).join('');
    evo = `<h2 id="j-evo" data-j="Évolution">${sym("📈")} Évolution du niveau</h2>
      <div class="pcard"><svg class="chart" viewBox="0 0 ${VW} ${VH}">
        ${LEVELS.map((Lv, lv) => `<line x1="${L0}" x2="${VW - R0}" y1="${Y(lv)}" y2="${Y(lv)}" class="tl-grid"/><image href="${holdPath(lv)}" x="0" y="${Y(lv)-7}" width="14" height="14"/>`).join('')}
        <path d="${maxLine}" class="evo-max"/>
        <path d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}" class="evo-line"/>
        ${pts.map(([x, y, b]) => `<circle cx="${x}" cy="${y}" r="5" fill="${LEVELS[b].c}" stroke="${b >= 5 ? '#fff' : 'rgba(0,0,0,.25)'}" stroke-width="1.2"/>`).join('')}
        <text x="${L0}" y="${VH - 4}" class="tl-lbl">${new Date(lastS[0].d).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}</text>
        <text x="${VW - R0}" y="${VH - 4}" text-anchor="end" class="tl-lbl">${new Date(lastS[lastS.length - 1].d).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}</text>
      </svg>
      <div class="tl-leg"><span><i class="dot" style="--c:var(--acc)"></i>meilleur bloc de la séance</span><span><i class="lg-max"></i>niveau max</span></div></div>`;
  }
  return pyr + stylesCard(p, list) + gymsCard(list) + rates + cal + evo;
}
