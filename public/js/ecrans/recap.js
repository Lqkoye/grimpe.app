/* Écran · Analyse et récapitulatif de séance. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Analyse de séance : timeline, pic de forme, rythme, comparaison ---------- */
const fmtDur = ms => { const m = Math.max(0, Math.round(ms/60000)); return m >= 60 ? `${Math.floor(m/60)} h ${String(m%60).padStart(2, '0')}` : `${m} min`; };
// Déroulé d'une séance : actions datées, durée, blocs et pic de forme (aussi utilisé par l'image « Courbe »)
function sessionShape(s, p){
  const ev = p.events.filter(e => e.t).slice().sort((a,b) => a.t - b.t);
  if (!ev.length) return null;
  const t0 = s.date, t1 = Math.max(sessEnd(s) || 0, ev[ev.length - 1].t, t0 + 60000), D = t1 - t0;
  const blocs = ev.filter(e => e.k === 'bloc');
  // Pic de forme : la fenêtre de temps où les blocs rapportent le plus de points (le renfo ne compte pas)
  const Wn = D >= 40*60000 ? 20*60000 : Math.max(5*60000, D/2);
  let peak = null;
  if (blocs.length >= 3 && D >= 15*60000){
    blocs.forEach(e => {
      const a = Math.min(e.t, t1 - Wn), pts = blocs.filter(x => x.t >= a && x.t <= a + Wn).reduce((s2, x) => s2 + x.p, 0);
      if (!peak || pts > peak.pts) peak = {a, b:a + Wn, pts, n:blocs.filter(x => x.t >= a && x.t <= a + Wn).length};
    });
  }
  return {ev, t0, t1, D, blocs, peak};
}
// other : séance d'un ami (titre à la 3e personne, pas de comparaison avec mes séances)
function sessionAnalysis(s, p, other){
  const sh = sessionShape(s, p); if (!sh) return '';
  const {ev, t0, D, blocs, peak} = sh, graded = hasGrades(p); // séance cotée : frise sans prises de couleur
  // Coup de fatigue : les derniers blocs nettement plus faciles que ceux du pic
  let tired = null;
  if (peak && blocs.length >= 6 && D >= 45*60000){
    const inPeak = blocs.filter(e => e.t >= peak.a && e.t <= peak.b), last = blocs.slice(-3);
    const avg = L => L.reduce((s2, e) => s2 + e.lv, 0)/L.length;
    if (inPeak.length && last[0].t > peak.b && avg(inPeak) - avg(last) >= 1.5) tired = last[0].t;
  }

  // Graphique
  const VW = 320, VH = 176, L = 22, R = 34, T = 14, B = 26, PW = VW - L - R, PH = VH - T - B;
  const X = t => L + (t - t0)/D*PW;
  const rowY = lv => T + (6 - lv)/6*(PH - 16);           // niveaux : noir en haut, jaune en bas
  const baseY = T + PH;                                  // ligne du renfo
  // Courbe : les actions cumulées (blocs, essais ratés, renfo ; plus de points affichés, v190)
  let cum = 0; const maxPts = Math.max(1, ev.length);
  const curve = [[X(t0), baseY], ...ev.map(e => { cum += 1; return [X(e.t), baseY - cum/maxPts*PH]; })];
  const line = curve.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const step = D > 150*60000 ? 60 : D > 70*60000 ? 30 : D > 30*60000 ? 15 : D > 12*60000 ? 5 : 2;
  const ticks = []; for (let m = 0; m*60000 <= D; m += step) ticks.push(m);
  const svg = `<svg class="tl" viewBox="0 0 ${VW} ${VH}">
    <defs><linearGradient id="tlg${p.pid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--acc)" stop-opacity=".13"/><stop offset="1" style="stop-color:var(--acc)" stop-opacity="0"/></linearGradient></defs>
    ${LEVELS.map((Lv, lv) => `<line x1="${L}" x2="${L + PW}" y1="${rowY(lv)}" y2="${rowY(lv)}" class="tl-grid"/>${graded ? '' : `<image href="${holdPath(lv)}" x="1" y="${rowY(lv)-7}" width="14" height="14"/>`}`).join('')}
    <line x1="${L}" x2="${L + PW}" y1="${baseY}" y2="${baseY}" class="tl-axis"/>
    ${peak ? `<rect x="${X(peak.a)}" y="${T - 8}" width="${Math.max(4, X(peak.b) - X(peak.a))}" height="${PH + 8}" rx="6" class="tl-peak"/>
      <text x="${(X(peak.a) + X(peak.b))/2}" y="${T - 1}" text-anchor="middle" class="tl-peakt">pic de forme</text>` : ''}
    ${tired ? `<line x1="${X(tired)}" x2="${X(tired)}" y1="${T}" y2="${baseY}" class="tl-tired"/><text x="${X(tired) - 3}" y="${T + 10}" text-anchor="end" class="tl-tiredt">fatigue</text>` : ''}
    <path d="${line}L${X(ev[ev.length - 1].t).toFixed(1)} ${baseY}Z" fill="url(#tlg${p.pid})"/>
    <path d="${line}" class="tl-line"/>
    <text x="${VW - 2}" y="${T + 3}" text-anchor="end" class="tl-lbl">${fmt(maxPts)}</text>
    <text x="${VW - 2}" y="${T + 13}" text-anchor="end" class="tl-lbl">actions</text>
    ${ev.filter(e => e.k === 'fail').map(e => `<circle cx="${X(e.t)}" cy="${rowY(e.lv)}" r="3.6" fill="none" style="stroke:${graded ? gradeTint(e.lv) : LEVELS[e.lv].c}" stroke-width="1.6" opacity=".75"/>`).join('')}
    ${ev.filter(e => e.k !== 'bloc' && e.k !== 'fail').map(e => `<rect x="${X(e.t) - 3}" y="${baseY - 3}" width="6" height="6" transform="rotate(45 ${X(e.t)} ${baseY})" fill="${RENFO}"/>`).join('')}
    ${blocs.map(e => `${e.fl ? `<circle cx="${X(e.t)}" cy="${rowY(e.lv)}" r="8.5" fill="none" stroke="#FFC800" stroke-width="2"/>` : ''}
      <circle cx="${X(e.t)}" cy="${rowY(e.lv)}" r="5.5" style="fill:${graded ? gradeTint(e.lv) : LEVELS[e.lv].c}" stroke="${e.lv >= 5 ? '#fff' : 'rgba(0,0,0,.25)'}" stroke-width="${e.lv >= 5 ? 1.2 : 1}"/>`).join('')}
    ${ticks.map(m => `<text x="${X(t0 + m*60000)}" y="${VH - 8}" text-anchor="middle" class="tl-lbl">${m >= 60 ? `${Math.floor(m/60)}h${m%60 ? String(m%60).padStart(2, '0') : ''}` : `${m}′`}</text>`).join('')}
  </svg>`;

  // Rythme
  const gaps = [];
  for (let i = 1; i < ev.length; i++) gaps.push(ev[i].t - ev[i - 1].t);
  const bGaps = [];
  for (let i = 1; i < blocs.length; i++) bGaps.push(blocs[i].t - blocs[i - 1].t);
  const tiles = [
    [(sym("⚡")), blocs.length ? `${(blocs.length/(D/3600000)).toFixed(1).replace('.', ',')}` : '–', 'blocs / heure'],
    [(sym("⏳")), bGaps.length ? fmtDur(bGaps.reduce((a, g) => a + g, 0)/bGaps.length) : '–', 'entre 2 blocs'],
    [(sym("☕")), gaps.length ? fmtDur(Math.max(...gaps)) : '–', 'plus longue pause'],
    ...(ev.some(e => e.k === 'fail') ? [[(sym("🎯")), `${Math.round(blocs.length/(blocs.length + ev.filter(e => e.k === 'fail').length)*100)} %`, `réussite (${blocs.length}/${blocs.length + ev.filter(e => e.k === 'fail').length} essais)`]] : []),
    [(sym("🔥")), peak ? `${plural(peak.n, 'bloc')}` : '–', peak ? `pic : ${Math.round((peak.a - t0)/60000)}′ → ${Math.round((peak.b - t0)/60000)}′` : 'pic de forme'],
  ];

  // Comparaison avec les séances précédentes du grimpeur
  // Classement : toutes les séances d'avant ; moyennes : la moyenne « de forme » (6 dernières, sans la plus petite si elle est sous 1 200 pts, comme l'objectif)
  const pastAll = partsOf(p.pid, x => x.id !== s.id && x.date < s.date && !x.recup), past = pastAll.map(x => x.p);
  const form = formKeep(pastAll.slice().sort((a, b) => b.d - a.d).slice(0, GOAL_WIN).map(x => ({p:x.p, s:x.s, t:total(x.p)}))).filter(x => !x.out);
  let cmp = '';
  // Ami avec son compte (v199, demande de l'utilisateur) : mon téléphone ne connaît que les séances faites avec moi (11 au lieu de 14 chez
  // lui) : son classement et sa moyenne seraient faux. Ils sont sur son téléphone, comme ses badges (highlights ne les calcule jamais pour un ami)
  const fr = !other && !!p.friend;
  if (other) cmp = '';
  else if (fr) cmp = `<div class="cmp"><div>${sym('🏅')} Son classement et ses badges sont sur son téléphone.</div></div>`;
  else if (s.recup) cmp = `<div class="cmp"><div>${noboIcon('coffee')} Séance récup : elle ne compte pas dans ta moyenne.</div></div>`;
  else if (past.length){
    // Score (v190) : comparé à la moyenne de forme et classé parmi toutes les séances d'avant
    const t = partScore(s, p), avgPts = form.reduce((a, q) => a + partScore(q.s, q.p), 0)/form.length;
    const avgBl = form.reduce((a, q) => a + blocsOf(q.p).length, 0)/form.length;
    const all = [...pastAll.map(x => partScore(x.s, x.p)), t].sort((a,b) => b - a), rank = all.indexOf(t) + 1;
    const pct = v => { const d = Math.round(v*100); return `<b class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲ +' : '▼ '}${d} %</b>`; };
    cmp = `<div class="cmp">
      <div>Score <b>${t}/100</b> pour une moyenne de ${Math.round(avgPts)} <small>(${t >= avgPts ? '+' : ''}${Math.round(t - avgPts)})</small></div>
      <div>${pct(avgBl ? blocs.length/avgBl - 1 : 0)} de blocs par rapport à ta moyenne <small>(${avgBl.toFixed(1).replace('.', ',')})</small></div>
      <div>${sym("🏅")} ${rank === 1 ? '<b class="up">Ta meilleure séance</b>' : `<b>${rank}e meilleure séance</b>`} sur ${all.length}</div>
    </div>`;
  } else cmp = `<div class="cmp"><div>${sym("📊")} Première séance : la comparaison avec ta moyenne arrive dès la prochaine !</div></div>`;

  return `<div class="ana">
    <h4>${sym("📈")} ${other || fr ? 'Sa' : 'Ta'} séance minute par minute</h4>
    ${svg}
    <div class="tl-leg"><span><i class="dot" style="--c:var(--acc)"></i>actions cumulées</span><span><i class="lg-d"></i>renfo</span><span><i class="lg-f"></i>flash</span>${ev.some(e => e.k === 'fail') ? '<span><i class="lg-x"></i>raté</span>' : ''}</div>
    <div class="anatiles">${tiles.map(([i, v, l]) => `<div><span>${i}</span><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    ${cmp}
  </div>`;
}
function styleChips(p){
  const n = {}; blocsOf(p).forEach(e => { if (e.st) n[e.st] = (n[e.st] || 0) + 1; });
  const ax = new Set(blocsOf(p).filter(e => e.ax).map(e => e.st));
  return ALL_STYLES.filter(([id]) => n[id]).map(([id, name]) => `<span class="chip ${ax.has(id) ? 'antichip' : ''}">${name} ×${n[id]}${ax.has(id) ? ' · +10 %' : ''}</span>`).join('');
}
function renfoChips(p){
  const out = [], E = p.events;
  // Tractions et dips, par réglage : « Tractions 20 mm · 3 doigts ×6 », « Tractions +10 kg ×5 », « Dips ×12 »
  const reps = new Map();
  E.filter(e => e.k === 'edge' || e.k === 'dip' || (e.k === 'pull' && e.kg)).forEach(e => { const k = e.k + '|' + (e.mm || '') + '|' + (e.fg || '') + '|' + (e.kg || ''); const x = reps.get(k) || {e, n:0}; x.n += e.n || 0; reps.set(k, x); });
  [...reps.values()].sort((a, b) => (a.e.k === 'dip') - (b.e.k === 'dip') || (b.e.mm || 0) - (a.e.mm || 0)).forEach(({e, n}) => { const t = rfText(e).replace(/^barre · /, '');
    out.push(e.k === 'dip' ? `${sym('arrow-up')} Dips${e.kg ? ' ' + fmtKg(e.kg) : ''} ×${n}` : `${sym(e.k === 'edge' ? '🪨' : '💪')} Tractions ${t} ×${n}`); });
  // Suspensions lestées ou à 3 / 2 doigts : leur meilleur temps, par réglage
  const hx = new Map();
  E.filter(e => (e.k === 'hang' || e.k === 'bar') && !rfPlain(e)).forEach(e => { const k = rfText(e); hx.set(k, Math.max(hx.get(k) || 0, e.sec)); });
  hx.forEach((sec, t) => out.push(`${sym('⏱️')} ${t.replace(/^barre/, 'Barre')} · ${fmtSec(sec)} max`));
  const hang = bestHangs(E);
  Object.keys(hang).sort((a,b) => b - a).forEach(mm => out.push(`${sym("⏱️")} ${mm} mm · ${fmtSec(hang[mm])} max`));
  const bar = Math.max(0, ...E.filter(e => e.k === 'bar' && rfPlain(e)).map(e => e.sec));
  if (bar) out.push(`${sym("✋")} Barre · ${fmtSec(bar)} max`);
  const cx = {};
  E.filter(e => e.k === 'cx').forEach(e => { const c = cx[e.xid] || (cx[e.xid] = {e, n:0, sec:0}); c.n += e.n || 0; c.sec += e.sec || 0; });
  Object.values(cx).forEach(c => out.push(`${sym(c.e.emoji)} ${esc(c.e.name)} ${c.n ? '×' + c.n : '· ' + fmtSec(Math.round(c.sec*10)/10)}`));
  return out.map(t => `<span class="chip">${t}</span>`).join('');
}

// Récap de la dernière séance d'un grimpeur : son prochain objectif automatique, avec l'écart
// Première séance d'un débutant : niveau max qu'elle vient de fixer (voir calibrate ; l'objectif interne n'est plus affiché)
function calibHTML(part){
  const c = part.calib; if (!c || !LEVELS[c.max]) return '';
  if (part.guest || part.friend) return `<div class="calib"><b>${sym("🧗")} Premiers réglages de ${esc(part.name)}</b><p>D'après cette séance : niveau max ${dot(c.max)} <b>${LEVELS[c.max].name}</b>.</p></div>`;
  return `<div class="calib"><b>${sym("🧗")} Tes premiers réglages</b><p>D'après cette séance : niveau max ${dot(c.max)} <b>${LEVELS[c.max].name}</b>. Il évoluera avec tes séances, et tu peux le changer dans ton profil.</p></div>`;
}
// Plus affiché depuis v190 (objectif de points caché) : gardé pour le jour où un objectif de score reviendrait
// eslint-disable-next-line no-unused-vars
function nextGoalBtn(s, part){
  const p = S.profiles.find(x => x.id === part.pid);
  if (!p || p.autoGoal === false || !s.done || S.sessions.some(x => x.done && x.date > s.date && x.parts.some(q => q.pid === p.id))) return '';
  const g = smartGoal(p.id); if (!g) return '';
  const d = g - part.goal;
  return `<button class="recap-next" data-a="goalInfo" data-pid="${p.id}" data-sid="${s.id}">${sym('🎯')} Prochain objectif : <b>${fmt(g)} pts</b>${d ? ` <small>${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}</small>` : ''}${ui('right')}</button>`;
}
// Récap à plusieurs : moi d'abord, puis les autres du plus de points au moins (sans ceux partis en relais) ; le grimpeur affiché
// (V.rw = son index dans s.parts), moi par défaut. Une barre de prénoms comme les onglets du fil : on ne voit que ses moments forts à lui
const recapOrder = s => s.parts.filter(p => !p.relay).sort((a, b) => (b.pid === S.me) - (a.pid === S.me) || total(b) - total(a));
const recapWho = (s, i) => { const o = recapOrder(s); return o.find(p => s.parts.indexOf(p) === i) || o[0]; };
// Anneau des couleurs avec le score sur 100 au centre (v190) : récap, séance d'un ami, carte de partage
// Roue du score (v193, demande de l'utilisateur) : comme l'anneau de la séance, mais d'une seule couleur, remplie selon le score sur 100
function scoreRing(s, p, cls = ''){
  const sc = partScore(s, p), len = sc/100*CIRC;
  const segs = sc ? `<circle class="seg scorearc" cx="60" cy="60" r="52" style="stroke-dasharray:${len} ${CIRC}"/>` : '';
  return `<div class="ringw scorering ${cls}"><svg class="ring" viewBox="0 0 120 120" role="img" aria-label="Score de séance ${sc} sur 100"><circle class="rbg" cx="60" cy="60" r="52"/>${segs}</svg>
    <div class="rin"><div class="score-n" data-v="${sc}">${sc}</div><div class="score-of">/100</div></div></div>`;
}
function recapView(){
  const s = S.sessions.find(x => x.id === V.id);
  if (!s) return homeView();
  const mins = sessMin(s);
  // Un ami parti en relais (il a continué sur son téléphone) n'a pas fini ici : pas de stats tronquées, une ligne simple en bas
  const fin = s.parts.filter(p => !p.relay), gone = s.parts.filter(p => p.relay);
  const solo = fin.length===1 ? fin[0] : null;
  const allBlocs = fin.flatMap(blocsOf), flashes = allBlocs.filter(e=>e.fl).length;
  const order = recapOrder(s), who = solo || recapWho(s, V.rw);
  const whoBar = solo || !who ? '' : `<div class="hometabs rcwho" role="tablist" aria-label="Grimpeur" style="grid-template-columns:repeat(${order.length},minmax(0,1fr))">${order.map(p =>
    `<button class="${p === who ? 'on' : ''}" data-a="rcWho" data-i="${s.parts.indexOf(p)}" role="tab" aria-selected="${p === who}">${esc(p.name)}</button>`).join('')}</div>`;
  const hs = who ? (who.hl || []).filter(hlShown).map(h => ({...h, p:who})) : [];
  // Séance qu'on vient de finir : chaque moment fort apparaît avec son son (voir finishSession) ; un nouveau rendu
  // pendant la révélation ne la rejoue pas (délai compté depuis la fin de séance, V.hlT0)
  const reveal = V.fresh && V.hlT0 && Date.now() - V.hlT0 < HL_T0 + hs.length*HL_DT + 1000;
  const hlDelay = i => { const d = HL_T0 + i*HL_DT - (Date.now() - V.hlT0); return d > 0 ? `;animation-delay:${d}ms` : ';animation:none'; };
  const hl = (h, i) => `<div class="hl" style="--hc:${h.lv!=null?LEVELS[h.lv].c:'var(--gold)'}${reveal ? hlDelay(i) : ''}"><span class="hi">${highlightSymbol(h)}</span><span class="ht"><b>${esc(h.t)}</b><small>${esc(h.s||'')}</small></span></div>`;
  // Moments forts : tous d'un coup pendant la révélation (sous le score), sinon les 3 premiers et le reste à déplier
  const hlSec = !hs.length ? '' : reveal ? `<section class="recap-highlights reveal"><h2>Moments forts</h2>${hs.map(hl).join('')}</section>`
    : `<section class="recap-highlights"><h2>Moments forts</h2>${hs.slice(0,3).map(hl).join('')}${hs.length>3?`<details class="recap-more"><summary>Voir les ${hs.length-3} autres moments</summary>${hs.slice(3).map((h, i) => hl(h, i + 3)).join('')}</details>`:''}</section>`;
  return `<header class="top recap-top"><button class="icon" data-a="home" aria-label="Retour à l’accueil">${ui('left')}</button><div class="ttl">Récapitulatif</div>${muteBtn()}</header>
  <main class="pad"><section class="gobi-recap"><img src="${GOBI.celebrate}" alt="Gobi célèbre ta séance" width="145" height="145"><h1>${solo ? 'Bien joué !' : 'Bien joué, l’équipe !'}</h1>
    ${(sp => sp ? `${scoreRing(s, sp, V.fresh && !V.scored ? 'reveal' : '')}<div class="recap-word">${scoreWord(partScore(s, sp))}${solo ? '' : ` · ${esc(sp.name)}`}</div>${solo ? calibHTML(solo) : ''}` : '')(solo || who)}
    <p class="recap-date">${esc(s.title)}<br>${new Date(s.date).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})}${sGym(s) ? ` · ${esc(sGym(s))}` : ''}</p></section>
    ${whoBar}${hlSec}
    ${solo || (who && who.pid === S.me) ? gobiTipsHTML(s) : ''}
    ${solo?`<section class="recap-notes"><h2>Mon ressenti</h2>${noteHTML(s,s.parts.indexOf(solo))}</section>`:''}
    ${duoRecap(s)}
    <div class="recap-overview"><div><b>${allBlocs.length}</b><small>blocs réussis</small></div><div><b>${flashes}</b><small>flash${flashes>1?'s':''}</small></div><div><b>${mins}</b><small>minutes</small></div></div>
    ${captionRow(s)}${privacyRow(s)}${recupRow(s)}
    <div class="privrow gymrow"><span class="ri">${sym('🏔️')}</span><b>Salle<small>${sGym(s) ? esc(sGym(s)) : 'Non précisée'}</small></b><button class="btn ghost" data-a="gymEdit" data-sid="${s.id}">Changer</button></div>${kudosLine(s)}
    <details class="recap-details" ${solo?'':'open'}><summary>Détail et progression${solo || !who ? '' : ` · ${esc(who.name)}`}</summary>
    ${(who ? [who] : []).map(p=>{
      const sc=partScore(s, p), win=false, b=blocsOf(p), best=b.length?Math.max(...b.map(e=>e.lv)):-1, fl=b.filter(e=>e.fl).length;
      const chips=(hasGrades(p) ? gradeTally(p).map(([g,n])=>`<span class="chip">${esc(g)} ×${n}</span>`) : LEVELS.map((L,lv)=>{const n=blocCount(p,lv);return n?`<span class="chip">${dot(lv)}${L.name} ×${n}</span>`:''})).join('')+(fl?`<span class="chip">${fl} flash${fl>1?'s':''}</span>`:'')+styleChips(p)+renfoChips(p);
      return `<div class="rc ${win?'win':''}"><div class="rch"><span class="tapwho" ${whoTap(p.friend)}>${avatar(p,42)}</span><div><b class="tapwho" ${whoTap(p.friend)}>${esc(p.name)}</b><small>Score ${sc}/100 · ${scoreWord(sc)}</small></div><div class="rpts">${sc}<small>/100</small></div></div>
        ${calibHTML(p)}<div class="rstats"><div class="st"><b>${b.length}</b><small>blocs</small></div><div class="st"><b>${pullsOf(p)}</b><small>tractions</small></div><div class="st"><b>${count(p,'push')}</b><small>pompes</small></div></div>
        ${chips?`<div class="chips">${chips}</div>`:''}${(st => st ? `<div class="invline ${st.k}"><p class="hint">${sym(INV_ICON[st.k])} ${st.t}</p><div class="invbtns">${invButtons(s, p, s.parts.indexOf(p), st)}</div></div>` : '')(invState(s, p))}${p.events.some(e=>e.k==='fail')?`<p class="hint">${p.events.filter(e=>e.k==='fail').length} essais ratés enregistrés</p>`:''}
        ${best>=0?`<p class="hint">Meilleur bloc : ${dot(best)} ${LEVELS[best].name}${best>p.max?' · au-dessus du niveau max':''}</p>`:''}${sessionAnalysis(s,p)}
        ${solo?'':`<div class="ana"><h4>Ressenti</h4>${noteHTML(s,s.parts.indexOf(p))}</div>`}</div>`;
    }).join('')}${gone.map(relayCard(s)).join('')}</details>
    ${V.fresh&&needsBackup()?`<div class="bkcard" id="bkcard"><b>Garde une copie de tes séances.</b><p>Une sauvegarde pour retrouver ta progression.</p><button class="btn blue big" data-a="exportData">Sauvegarder mes données</button></div>`:''}
    ${!IS_DEMO && NoboSync.user() && S.me && !s.private && s.parts.some(p => p.pid === S.me) ? commentsHTML(NoboSocial.uid(), s.id) : ''}
    <button class="btn big sharebtn recap-share" data-a="share" data-id="${s.id}">${ui('share')} Partager ma séance</button>
    <button class="recap-home" data-a="home">Retour à l’accueil</button><button class="btn dark recap-edit" data-a="editSession" data-id="${s.id}">Modifier la séance</button><button class="linkbtn" data-a="delSession" data-id="${s.id}">Supprimer cette séance</button>
  </main>`;
}
// Ami parti en relais : il a continué sa séance sur son téléphone, ses stats de fin sont chez lui
const relayCard = s => p => { const st = invState(s, p);
  return `<div class="rc relayc"><div class="rch"><span class="tapwho" ${whoTap(p.friend)}>${avatar(p,42)}</span><div><b class="tapwho" ${whoTap(p.friend)}>${esc(p.name)}</b><small>A continué sa séance sur son téléphone : ses stats sont chez lui</small></div></div>
    ${st ? `<div class="invline ${st.k}"><p class="hint">${sym(INV_ICON[st.k])} ${st.t}</p><div class="invbtns">${invButtons(s, p, s.parts.indexOf(p), st)}</div></div>` : ''}</div>`; };
