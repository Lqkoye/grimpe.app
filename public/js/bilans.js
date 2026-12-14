/* Nobbo · Bilans (semaine, mois, année), story à partager, « Ton année d’escalade », charge d’entraînement. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Bilans : semaine, mois, année ---------- */
const PERIODS = {week:'Semaine', month:'Mois', year:'Année'};
// Bornes [a, b[ d'une période, décalée de « off » périodes dans le passé
function periodRange(per, off){
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (per === 'week'){ d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 7*off); const b = new Date(d); b.setDate(d.getDate() + 7); return [d, b]; }
  if (per === 'month'){ const a = new Date(d.getFullYear(), d.getMonth() - off, 1); return [a, new Date(a.getFullYear(), a.getMonth() + 1, 1)]; }
  const a = new Date(d.getFullYear() - off, 0, 1); return [a, new Date(a.getFullYear() + 1, 0, 1)];
}
function periodLabel(per, [a, b]){
  if (per === 'week'){ const e = new Date(b - 864e5), f = x => x.toLocaleDateString('fr-FR', {day:'numeric', month:'short'}); return `${f(a)} → ${f(e)}`; }
  if (per === 'month'){ const s = a.toLocaleDateString('fr-FR', {month:'long', year:'numeric'}); return s[0].toUpperCase() + s.slice(1); }
  return String(a.getFullYear());
}
function periodData(pid, [a, b]){
  const sessions = S.sessions.filter(s => s.done && s.date >= a && s.date < b && s.parts.some(p => p.pid === pid));
  const list = sessions.map(s => ({p:s.parts.find(p => p.pid === pid), d:s.date, s}));
  const st = profileStats(list);
  st.dur = sessions.reduce((t, s) => t + sessMs(s), 0);
  st.list = list;
  return st;
}
const pctBadgeOf = (v, old) => {
  if (!old) return v ? '<em class="up">nouveau</em>' : '';
  const d = Math.round((v/old - 1)*100);
  return `<em class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲ +' : '▼ '}${d} %</em>`;
};
// Styles de la période : blocs par style (comparés à la période précédente), réussite si des essais ratés sont notés,
// et la progression dans ses antistyles
function stylesBilan(p, st, prev, pctBadge = pctBadgeOf){
  const ids = ALL_STYLES.filter(([id]) => st.sty[id] || st.styF[id]);
  if (!ids.length) return '';
  const anti = p.anti || [], max = Math.max(1, ...Object.values(st.sty));
  const rows = ids.map(([id, name]) => { const ok = st.sty[id] || 0, ko = st.styF[id] || 0;
    return `<div class="styrow"><span>${name}${anti.includes(id) ? ' <em class="antitag">anti</em>' : ''}${ko ? `<small>${Math.round(ok/(ok + ko)*100)} % de réussite</small>` : ''}</span>
      <div class="pyb"><i style="width:${ok/max*100}%;background:var(--acc)"></i></div><b>${ok}</b>${pctBadge(ok, prev.sty[id] || 0)}</div>`; }).join('');
  const ax = anti.map(id => ({id, n:st.sty[id] || 0, old:prev.sty[id] || 0, lv:st.styLv[id] ?? -1})).filter(a => a.n || a.old);
  const antiCard = ax.length ? `<div class="pcard anticmp"><b>${sym('💪')} Tes antistyles</b>${ax.map(a => `<div><span>${styleName(a.id)}</span>
      <small>${a.n ? `${plural(a.n, 'bloc')}${a.lv >= 0 ? ` · max ${dot(a.lv)}` : ''}` : 'aucun bloc'}</small>${pctBadge(a.n, a.old)}</div>`).join('')}
      <p class="hint">${st.anti > (prev.anti || 0) ? 'Tu bosses tes points faibles, continue !' : 'Travailler tes antistyles, c’est ce qui fait progresser.'}</p></div>` : '';
  return `<h2>${sym('🧱')} Styles</h2><div class="pcard stys">${rows}</div>${antiCard}`;
}
// perArg 'all' : « Mes stats depuis le début » (Réglages → Mes données), de ma première séance à aujourd'hui, sans onglets ni comparaison
function bilanView(perArg){
  const all = perArg === 'all';
  const p = S.profiles.find(x => x.id === V.id); if (!p) return homeView();
  const per = all ? 'all' : V.per || 'week', off = all ? 0 : V.off || 0;
  const first = all ? partsOf(p.id).reduce((m, x) => Math.min(m, x.d), Date.now()) : 0;
  const R = all ? [new Date(new Date(first).setHours(0, 0, 0, 0)), new Date(Date.now() + 864e5)] : periodRange(per, off), st = periodData(p.id, R);
  // Période en cours : on compare à la même date de la période précédente (sinon un début de mois paraît toujours mauvais)
  let PR = all ? [R[0], R[0]] : periodRange(per, off + 1);
  if (!all && off === 0) PR = [PR[0], new Date(PR[0].getTime() + (Date.now() - R[0].getTime()))];
  const prev = periodData(p.id, PR), pctBadge = all ? () => '' : pctBadgeOf;
  const prevName = {week:'à la semaine d\'avant', month:'au mois d\'avant', year:'à l\'année d\'avant'}[per];

  // Graphique : points par jour (semaine, mois) ou par mois (année, depuis le début)
  const [a] = R; let buckets = [];
  const nM = all ? (new Date().getFullYear() - a.getFullYear())*12 + new Date().getMonth() - a.getMonth() + 1 : 0;
  // Moins de 3 mois : par semaine (6 au moins, jusqu'à celle-ci), sinon par mois
  if (all && nM < 3){ const w0 = periodRange('week', 0)[0], mon = new Date(a); mon.setDate(a.getDate() - (a.getDay() + 6) % 7);
    const n = Math.max(6, Math.round((w0 - mon)/(7*864e5)) + 1);
    buckets = Array.from({length:n}, (_, i) => { const f = new Date(w0); f.setDate(w0.getDate() - 7*(n - 1 - i)); const t = new Date(f); t.setDate(f.getDate() + 7);
      return {l:n <= 8 || (n - 1 - i) % 2 === 0 ? `${f.getDate()}/${f.getMonth() + 1}` : '', from:f, to:t}; }); }
  else if (all){ const n = nM;
    buckets =Array.from({length:n}, (_, i) => { const f = new Date(a.getFullYear(), a.getMonth() + i, 1);
      return {l:n <= 12 ? 'JFMAMJJASOND'[f.getMonth()] : !f.getMonth() || !i ? `${f.getMonth() ? 'JFMAMJJASOND'[f.getMonth()] : ''}’${String(f.getFullYear()).slice(2)}` : '', from:f, to:new Date(f.getFullYear(), f.getMonth() + 1, 1)}; }); }
  else if (per === 'year') buckets = Array.from({length:12}, (_, m) => ({l:'JFMAMJJASOND'[m], from:new Date(a.getFullYear(), m, 1), to:new Date(a.getFullYear(), m + 1, 1)}));
  else {
    const n = per === 'week' ? 7 : new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate();
    buckets = Array.from({length:n}, (_, i) => { const f = new Date(a); f.setDate(a.getDate() + i); const t = new Date(f); t.setDate(f.getDate() + 1);
      return {l:per === 'week' ? 'LMMJVSD'[i] : (i % 5 === 0 || i === n - 1 ? String(i + 1) : ''), from:f, to:t}; });
  }
  buckets.forEach(k => { k.v = st.list.filter(x => x.d >= k.from && x.d < k.to).reduce((t, x) => t + total(x.p), 0); k.now = Date.now() >= k.from && Date.now() < k.to; });
  const maxB = Math.max(1, ...buckets.map(k => k.v)), VW = 320, VH = 120, gap = per === 'month' ? 2 : 6, bw = (VW - gap*(buckets.length - 1))/buckets.length;
  const chart = `<svg class="chart" viewBox="0 -4 ${VW} ${VH + 16}">${buckets.map((k, i) => { const h = k.v/maxB*VH, x = i*(bw + gap);
    return `<rect x="${x}" y="${VH - Math.max(h, 2)}" width="${bw}" height="${Math.max(h, 2)}" rx="${Math.min(4, bw/3)}" class="bbar${k.v ? ' on' : ''}"/>
      ${k.l ? `<text x="${x + bw/2}" y="${VH + 12}" text-anchor="middle" class="tl-lbl">${k.l}</text>` : ''}`; }).join('')}</svg>`;

  // Moments forts de la période : projets, badges, records, premiers blocs, flamme, montées de niveau
  const moments = [];
  st.list.forEach(({p:q, d}) => (q.hl || []).filter(h => hlShown(h) && !/^Première séance/.test(h.t)).forEach(h => moments.push({...h, d})));
  (p.levels || []).filter(l => l.d >= R[0] && l.d < R[1]).forEach(l => moments.push({i:(sym("⬆️")), t:`Passage au niveau ${lvName(l.lv)}`, s:'Montée de niveau', lv:l.lv, d:l.d}));
  const rank = h => /^Projet/.test(h.t) ? 0 : h.i === (sym("⬆️")) ? 1 : /^Badge/.test(h.t) ? 2 : /^Record/.test(h.t) ? 3 : 4;
  moments.sort((x, y) => rank(x) - rank(y) || y.d - x.d);
  const bestS = st.list.reduce((m, x) => !m || total(x.p) > total(m.p) ? x : m, null);
  const favLv = st.blocs ? st.lv.indexOf(Math.max(...st.lv)) : -1;
  const bestLv = st.blocs ? st.lv.reduce((m, n, lv) => n ? lv : m, -1) : -1;
  const hours = st.dur/3600000;
  const favSty = Object.keys(st.sty).sort((x, y) => st.sty[y] - st.sty[x])[0];

  return `
  ${all ? `<header class="top"><button class="icon" data-a="nav" data-v="settings" aria-label="Retour aux réglages">${ui('left')}</button><div class="ttl">Depuis le début</div><span class="icon ghost"></span></header>
  <main class="pad">
    <div class="bnav alltime"><div><b>Depuis le ${new Date(first).toLocaleDateString('fr-FR', {day:'numeric', month:'long', year:'numeric'})}</b><small>ta première séance, il y a ${plural(Math.max(1, Math.round((Date.now() - first)/864e5)), 'jour')}</small></div></div>`
  : `<header class="top"><button class="icon" data-a="openProfile" data-id="${p.id}" aria-label="Retour au profil">${ui('left')}</button><div class="ttl">Bilans · ${esc(p.name)}</div><span class="icon ghost"></span></header>
  <main class="pad">
    <div class="seg2 bper">${Object.entries(PERIODS).map(([k, l]) => `<button class="${k === per ? 'on' : ''}" data-a="bPer" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="bnav"><button class="icon" data-a="bNav" data-d="1" aria-label="Période précédente">${ui('left')}</button>
      <div><b>${periodLabel(per, R)}</b><small>${off === 0 ? {week:'cette semaine', month:'ce mois-ci', year:'cette année'}[per] : '&nbsp;'}</small></div>
      <button class="icon" data-a="bNav" data-d="-1" ${off === 0 ? 'disabled' : ''} aria-label="Période suivante">${ui('right')}</button></div>
    ${st.n ? `<button class="btn big wrbtn" data-a="wrOpen" data-id="${p.id}">${sym("▶")} Revivre mon bilan <small>en story, à partager</small></button>` : ''}`}
    ${!st.n ? (per === 'week' ? weekEmptyHTML(p, R, off) : `<div class="empty">Pas de séance sur cette période${off === 0 ? '… pour l\'instant !' : '.'}</div>`) : `
    <div class="bhero">
      <div><b>${st.scAvg}</b><small>score moyen</small>${pctBadge(st.scAvg, prev.scAvg)}</div>
      <div><b>${st.n}</b><small>séance${st.n > 1 ? 's' : ''}</small>${pctBadge(st.n, prev.n)}</div>
      <div><b>${st.blocs}</b><small>blocs</small>${pctBadge(st.blocs, prev.blocs)}</div>
    </div>
    ${all ? '' : `<p class="hint" style="text-align:center;margin-top:6px">Comparé ${prevName}${off === 0 ? ', à la même date' : ''}</p>`}
    <div class="pcard" style="margin-top:12px">${chart}</div>
    <div class="anatiles btiles">
      <div><span>${sym("⏱️")}</span><b>${hours >= 1 ? `${Math.floor(hours)} h ${String(Math.round(st.dur/60000)%60).padStart(2, '0')}` : `${Math.round(st.dur/60000)} min`}</b><small>de grimpe</small></div>
      <div><span>${sym("⚡")}</span><b>${st.fl}</b><small>flash${st.fl > 1 ? 's' : ''}</small></div>
      ${st.pulls ? `<div><span>${sym("💪")}</span><b>${st.pulls}</b><small>tractions</small></div>` : ''}
      ${st.push ? `<div><span>${sym("🤸")}</span><b>${st.push}</b><small>pompes</small></div>` : ''}
      ${bestLv >= 0 ? `<div><span>${dot(bestLv)}</span><b>${LEVELS[bestLv].name}</b><small>meilleur bloc</small></div>` : ''}
      ${favLv >= 0 ? `<div><span>${sym("❤️")}</span><b>${LEVELS[favLv].name}</b><small>couleur la plus grimpée</small></div>` : ''}
      ${favSty ? `<div><span>${sym("🧱")}</span><b>${styleName(favSty)}</b><small>style le plus grimpé</small></div>` : ''}
      ${per === 'year' || all ? `<div><span>${sym("📅")}</span><b>${new Set(st.list.map(x => new Date(x.d).toDateString())).size}</b><small>jours de grimpe</small></div><div><span>${sym("🔥")}</span><b>${st.bestStreak}</b><small>semaines d'affilée max</small></div>` : ''}
    </div>
    ${bestS ? `<h2>${sym("🏆")} Meilleure séance</h2>${histItem(bestS.s)}` : ''}
    ${st.blocs ? `<h2>${sym("🎨")} Blocs par couleur</h2><div class="pcard pyr">${[6, 5, 4, 3, 2, 1, 0].filter(lv => st.lv[lv]).map(lv => `<div class="pyrow"><span>${LEVELS[lv].name}</span>
      <div class="pyb"><i style="width:${st.lv[lv]/Math.max(...st.lv)*100}%;background:${LEVELS[lv].c}" class="${lv === 6 ? 'noir' : ''}"></i></div><b>${st.lv[lv]}</b></div>`).join('')}</div>` : ''}
    ${stylesBilan(p, st, prev, pctBadge)}
    ${gymsCard(st.list)}
    ${moments.length ? `<h2>${sym("✨")} Moments forts</h2>${moments.slice(0, 8).map(h => `<div class="hl" style="--hc:${h.lv != null ? LEVELS[h.lv].c : 'var(--gold)'};animation:none">
      <span class="hi">${highlightSymbol(h)}</span><span class="ht"><b>${esc(h.t)}</b><small>${new Date(h.d).toLocaleDateString('fr-FR', all ? {day:'numeric', month:'short', year:'numeric'} : {weekday:'short', day:'numeric', month:'short'})}${h.s ? ' · ' + esc(h.s) : ''}</small></span></div>`).join('')}` : ''}
    `}
  </main>`;
}
// Semaine sans séance : le calendrier de la semaine (aujourd'hui entouré, jours sans grimpe), plutôt qu'une page vide
function weekEmptyHTML(p, R, off){
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const days = Array.from({length:7}, (_, i) => { const d = new Date(R[0]); d.setDate(R[0].getDate() + i); return d; });
  const cells = days.map((d, i) => `<div class="wcal-d ${d.getTime() === now.getTime() ? 'now' : d < now ? 'past' : 'next'}"><small>${'LMMJVSD'[i]}</small><b>${d.getDate()}</b><i></i></div>`).join('');
  const f = streakInfo(profileStats(partsOf(p.id)).weeks), left = days.filter(d => d >= now).length;
  const sub = off ? '' : f.n ? `Ta flamme : ${plural(f.n, 'semaine')} d'affilée. Grimpe d'ici dimanche pour la garder.` : `Encore ${plural(left, 'jour')} pour allumer ta flamme cette semaine.`;
  return `<div class="pcard wcal"><div class="wcal-days" role="img" aria-label="Aucune séance cette semaine">${cells}</div>
    <p class="wcal-t"><b>${off ? 'Pas de séance cette semaine-là.' : 'Pas encore grimpé cette semaine.'}</b>${sub ? `<small>${sub}</small>` : ''}</p>
    ${!off && p === meP() && !cur() ? `<button class="btn big" data-a="new">${ui('plus')} Commencer une séance</button>` : ''}</div>`;
}
// Résumé « cette semaine » en haut de l'accueil

function weekCard(){
  const who = S.profiles.filter(p => partsOf(p.id).length);
  if (!who.length) return '';
  const R = periodRange('week', 0);
  return who.map(p => {
    const st = periodData(p.id, R);
    const bestLv = st.lv.reduce((best, n, lv) => n > 0 ? lv : best, -1);
    return `<button class="week-overview" data-a="openBilan" data-id="${p.id}" aria-label="Voir le bilan de ${esc(p.name)}">
      <span class="week-label">Cette semaine ${ui('right')}</span>
      ${who.length > 1 ? `<span class="week-person">${avatar(p,24)} ${esc(p.name)}</span>` : ''}
      <span class="week-metrics"><span><span><b>${st.n}</b><small>séance${st.n > 1 ? 's' : ''}</small></span></span>
      <span>${bestLv >= 0 ? `<span role="img" aria-label="Meilleur bloc cette semaine : ${LEVELS[bestLv].name}" title="Meilleur bloc cette semaine : ${LEVELS[bestLv].name}">${hold(bestLv, 'bloc')}</span>` : ''}<span><b>${st.blocs}</b><small>bloc${st.blocs > 1 ? 's' : ''}</small></span></span></span>
      ${!st.n ? '<span class="week-empty">La semaine commence quand tu veux.</span>' : ''}
    </button>`;
  }).join('');
}
/* ---------- Bilan « Wrapped » : story plein écran + image à partager ---------- */
const deMois = m => /^[aeiouéèh]/i.test(m) ? "d'" + m : 'de ' + m;
function periodNames(per, R){
  const a = R[0];
  if (per === 'week') return {title:'Ta semaine<br>en grimpe', mine:'Ma semaine de grimpe', when:'cette semaine'};
  if (per === 'month'){ const m = a.toLocaleDateString('fr-FR', {month:'long'}); return {title:`Ton mois ${deMois(m)}<br>en grimpe`, mine:`Mon mois ${deMois(m)}`, when:`en ${m}`}; }
  const y = a.getFullYear(); return {title:`Ton année ${y}<br>en grimpe`, mine:`Mon année ${y}`, when:`en ${y}`};
}
// Points par jour (semaine, mois) ou par mois (année)
function periodBuckets(per, R, st){
  const [a] = R; let b;
  if (per === 'year') b = Array.from({length:12}, (_, m) => ({l:'JFMAMJJASOND'[m], from:new Date(a.getFullYear(), m, 1), to:new Date(a.getFullYear(), m + 1, 1)}));
  else { const n = per === 'week' ? 7 : new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate();
    b = Array.from({length:n}, (_, i) => { const f = new Date(a); f.setDate(a.getDate() + i); const t = new Date(f); t.setDate(f.getDate() + 1); return {l:per === 'week' ? 'LMMJVSD'[i] : '', from:f, to:t}; }); }
  b.forEach(k => k.v = st.list.filter(x => x.d >= k.from && x.d < k.to).reduce((t, x) => t + total(x.p), 0));
  return b;
}
function wrappedData(p, per, off){
  const R = periodRange(per, off), st = periodData(p.id, R);
  let PR = periodRange(per, off + 1);
  if (off === 0) PR = [PR[0], new Date(PR[0].getTime() + (Date.now() - R[0].getTime()))];
  const prev = periodData(p.id, PR);
  const moments = [];
  st.list.forEach(({p:q, d}) => (q.hl || []).filter(h => hlShown(h) && !/^Première séance/.test(h.t)).forEach(h => moments.push({...h, d})));
  (p.levels || []).filter(l => l.d >= R[0] && l.d < R[1]).forEach(l => moments.push({i:'⬆️', t:`Passage au niveau ${lvName(l.lv)}`, lv:l.lv, d:l.d}));
  const rank = h => /^Projet/.test(h.t) ? 0 : h.i === '⬆️' ? 1 : /^Badge/.test(h.t) ? 2 : /^Record/.test(h.t) ? 3 : 4;
  moments.sort((x, y) => rank(x) - rank(y) || y.d - x.d);
  const seenT = new Set(); // un même moment fort (même titre) n'apparaît qu'une fois
  const uniq = moments.filter(m => !seenT.has(m.t) && seenT.add(m.t)); moments.length = 0; moments.push(...uniq);
  // Bloc le plus dur, et s'il était au-dessus du niveau du moment
  let hard = null;
  st.list.forEach(({p:q}) => blocsOf(q).forEach(e => { if (!hard || e.lv > hard.lv) hard = {lv:e.lv, above:e.lv > q.max}; }));
  const fails = st.list.reduce((a, x) => a + x.p.events.filter(e => e.k === 'fail').length, 0);
  const hangs = bestHangs(st.list.flatMap(x => x.p.events)), minMm = Math.min(...Object.keys(hangs).map(Number));
  const fav = st.blocs ? st.lv.indexOf(Math.max(...st.lv)) : -1;
  const days = new Set(st.list.map(x => new Date(x.d).toDateString())).size;
  return {p, per, off, R, st, prev, moments, hard, fails, hangs, minMm, fav, days, names:periodNames(per, R), year:per === 'year' ? yearData(p, st) : null};
}
// « Ton année d'escalade » : ce qui n'a de sens que sur une année (mois le plus grimpé, avec qui, où, la meilleure séance)
function yearData(p, st){
  const months = Array(12).fill(0); st.list.forEach(x => months[new Date(x.d).getMonth()]++);
  const mates = {};
  st.list.forEach(({s}) => {
    const names = new Set([...s.parts.filter(q => q.pid !== p.id).map(q => q.name),
      ...(s.duo || []).map(id => (NoboSocial.person(id) || {}).name)].filter(n => n && typeof n === 'string'));
    names.forEach(n => mates[n] = (mates[n] || 0) + 1);
  });
  const gymsN = {}; st.list.forEach(({s}) => { const g = sGym(s); if (g) gymsN[g] = (gymsN[g] || 0) + 1; });
  const gym = Object.entries(gymsN).sort((a, b) => b[1] - a[1])[0] || null;
  const best = st.list.reduce((m, x) => !m || partScore(x.s, x.p) > partScore(m.s, m.p) ? x : m, null);
  return {months, mBest:months.indexOf(Math.max(...months)), crew:Object.entries(mates).sort((a, b) => b[1] - a[1]).slice(0, 3),
    gym, nGyms:Object.keys(gymsN).length, best};
}
const PREV_TXT = {week:"à la semaine d'avant", month:"au mois d'avant", year:"à l'année d'avant"};
const cmpTxt = (v, old, per) => {
  if (!old) return v ? 'Un départ en trombe' : '';
  const d = Math.round((v/old - 1)*100);
  return `${d >= 0 ? '▲ +' : '▼ '}${d} % par rapport ${PREV_TXT[per]}`;
};

/* --- Les slides --- */
function wrappedSlides(W){
  const {st, prev, names, hard, fav} = W, S_ = [];
  const hrs = st.dur/3600000, durTxt = hrs >= 1 ? `${Math.floor(hrs)} h ${String(Math.round(st.dur/60000)%60).padStart(2, '0')}` : `${Math.round(st.dur/60000)} min`;
  S_.push({cls:'dark', html:`<p class="wr-brand" aria-hidden="true">nobbo</p><div class="wr-av">${avatar(W.p, 112)}</div><p class="wr-k">${esc(W.p.name)}</p><h1 class="wr-h">${names.title}</h1><p class="wr-s">${periodLabel(W.per, W.R)}</p>`});
  S_.push({cls:'yellow', html:`<p class="wr-k">${names.when[0].toUpperCase() + names.when.slice(1)}, tu as grimpé</p><b class="wr-big" data-count="${st.n}">0</b><p class="wr-u">fois</p>
    <p class="wr-s">soit <b>${durTxt}</b> sur les tapis${W.per !== 'week' ? `<br>et <b>${plural(W.days, 'jour')}</b> différents` : ''}</p>`});
  S_.push({cls:'dark glow', html:`<p class="wr-k">Ton score moyen</p><b class="wr-big" data-count="${st.scAvg}">0</b><p class="wr-u">sur 100</p>
    <p class="wr-s">${cmpTxt(st.scAvg, prev.scAvg, W.per)}</p>`});
  if (W.year){
    const Y = W.year, mName = new Date(2026, Y.mBest, 1).toLocaleDateString('fr-FR', {month:'long'}), mx = Math.max(1, ...Y.months);
    S_.push({cls:'dark', html:`<p class="wr-k">Ton mois le plus grimpé</p><b class="wr-big wr-word">${mName}</b><p class="wr-u">${plural(Y.months[Y.mBest], 'séance')}</p>
      <div class="wr-months" aria-hidden="true">${Y.months.map((n, m) => `<i class="${m === Y.mBest ? 'on' : ''}" style="height:${Math.max(4, n/mx*100)}%;animation-delay:${.3 + m*.05}s"><span>${'JFMAMJJASOND'[m]}</span></i>`).join('')}</div>`});
    if (Y.crew.length) S_.push({cls:'yellow', html:`<p class="wr-k">Tes partenaires de grimpe ${sym('🤝')}</p><div class="wr-list wr-crew">
      ${Y.crew.map(([n, k], i) => `<div style="animation-delay:${.3 + i*.2}s"><b>${esc(n)}</b><span>${plural(k, 'séance')} ensemble</span></div>`).join('')}</div>`});
    if (Y.gym) S_.push({cls:'dark glow', html:`<p class="wr-k">Ton terrain de jeu ${sym('🏔️')}</p><b class="wr-big wr-word">${esc(Y.gym[0])}</b>
      <p class="wr-u">${plural(Y.gym[1], 'séance')}</p>${Y.nGyms > 1 ? `<p class="wr-s">et ${plural(Y.nGyms - 1, 'autre salle')} visitée${Y.nGyms > 2 ? 's' : ''}</p>` : ''}`});
    if (Y.best) S_.push({cls:'yellow', html:`<p class="wr-k">Ta meilleure séance ${sym('🏆')}</p><b class="wr-big" data-count="${partScore(Y.best.s, Y.best.p)}">0</b><p class="wr-u">sur 100</p>
      <p class="wr-s">${esc(Y.best.s.title || 'Séance')}<br>${new Date(Y.best.d).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'})}</p>`});
  }
  if (st.blocs) S_.push({cls:'dark', html:`<p class="wr-k">Blocs réussis</p><b class="wr-big" data-count="${st.blocs}">0</b>
    <div class="wr-chips">${[0, 1, 2, 3, 4, 5, 6].filter(lv => st.lv[lv]).map((lv, i) => `<span aria-label="${st.lv[lv]} blocs ${LEVELS[lv].name.toLowerCase()}" style="animation-delay:${.35 + i*.12}s">${hold(lv,'hero')}<b>×${st.lv[lv]}</b></span>`).join('')}</div>
    ${fav >= 0 ? `<p class="wr-s">Ta couleur préférée : <b>${LEVELS[fav].name.toLowerCase()}</b> ${sym("❤️")}</p>` : ''}`});
  if (hard) S_.push({cls:'color', bg:LEVELS[hard.lv].c, ink:LEVELS[hard.lv].ink, html:`<p class="wr-k">Ton bloc le plus dur</p>
    <div class="wr-hold">${hold(hard.lv,'hero')}<span>${LEVELS[hard.lv].name}</span></div><p class="wr-s">${hard.above ? (sym("🔥") + " Au-dessus de ton niveau. Respect.") : hard.lv >= W.p.max ? (sym("⭐") + " À ton niveau max") : 'Bien joué !'}</p>`});
  if (st.fl || W.fails) S_.push({cls:'yellow', html:`${st.fl ? `<p class="wr-k">Du premier coup</p><b class="wr-big" data-count="${st.fl}">0</b><p class="wr-u">flash${st.fl > 1 ? 's' : ''} ${sym("⚡")}</p>` : ''}
    ${W.fails ? `<p class="wr-s">Et ${plural(W.fails, 'essai')} raté${W.fails > 1 ? 's' : ''} : <b>${Math.round(st.blocs/(st.blocs + W.fails)*100)} %</b> de réussite</p>` : ''}`});
  if (st.pulls || st.push || st.dips || isFinite(W.minMm) || st.bar) S_.push({cls:'dark', html:`<p class="wr-k">Côté renfo ${sym("💪")}</p><div class="wr-list">
    ${st.pulls ? `<div><b data-count="${st.pulls}">0</b><span>tractions</span></div>` : ''}
    ${st.push ? `<div><b data-count="${st.push}">0</b><span>pompes</span></div>` : ''}
    ${st.dips ? `<div><b data-count="${st.dips}">0</b><span>dips</span></div>` : ''}
    ${isFinite(W.minMm) ? `<div><b>${fmtSec(W.hangs[W.minMm])}</b><span>sur la ${W.minMm} mm</span></div>` : ''}
    ${st.bar ? `<div><b>${fmtSec(st.bar)}</b><span>à la barre</span></div>` : ''}</div>`});
  if (W.moments.length) S_.push({cls:'dark glow', html:`<p class="wr-k">Tes moments forts</p><div class="wr-moments">
    ${W.moments.slice(0, 4).map((h, i) => `<div style="animation-delay:${.3 + i*.25}s"><span>${highlightSymbol(h)}</span><b>${esc(h.t)}</b></div>`).join('')}</div>`});
  if (W.per !== 'week' && st.bestStreak >= 2) S_.push({cls:'yellow', html:`<p class="wr-k">Ta plus belle série</p><b class="wr-big">${sym("🔥")} ${st.bestStreak}</b><p class="wr-u">semaines d'affilée</p>`});
  S_.push({cls:'dark final', last:true, html:`<p class="wr-k">${W.names.mine}</p><div class="wr-card"><img id="wrImg" alt="Ton bilan"></div>
    <div class="wr-share"><button class="btn" data-a="wrShare" data-f="story" disabled>${sym("📤")} Story</button><button class="btn dark" data-a="wrShare" data-f="sq" disabled>${sym("⬛")} Carré</button></div>
    <button class="wr-replay" data-a="wrReplay">↺ Revoir</button>`});
  return S_;
}

/* --- Lecteur de story --- */
let WR = null;
const WR_DUR = 4200;
function openWrapped(pid, per, off){
  const p = S.profiles.find(x => x.id === pid); if (!p) return;
  const W = wrappedData(p, per, off);
  if (!W.st.n){ toast('Pas encore de séance sur cette période'); return; }
  closeWrapped();
  WR = {W, slides:wrappedSlides(W), i:0, files:{}};
  const o = document.createElement('div'); o.className = 'wrap'; o.id = 'wrap';
  o.classList.add('wr-open');
  o.innerHTML = `<div class="wr-bg" id="wrBg"></div><div class="wr-bars">${WR.slides.map(() => '<i><b></b></i>').join('')}</div>
    <button class="wr-x" data-a="wrClose" aria-label="Fermer">✕</button>
    <div class="wr-tap l" data-a="wrPrev"></div><div class="wr-tap r" data-a="wrNext"></div>
    <div class="wr-stage" id="wrStage"></div>`;
  document.body.appendChild(o);
  wrHold(o);
  showSlide(0);
  buildWrappedFiles(); // les images sont prêtes avant la dernière slide
}
function showSlide(i){
  if (!WR) return;
  clearTimeout(WR.timer);
  WR.i = Math.max(0, Math.min(WR.slides.length - 1, i));
  const sl = WR.slides[WR.i], o = $('#wrap'), st = $('#wrStage');
  o.className = 'wrap ' + sl.cls;
  $('#wrBg').style.background = sl.bg || '';
  o.style.color = sl.ink || '';
  st.innerHTML = `<div class="wr-in">${sl.html}</div>`;
  o.querySelectorAll('.wr-bars i').forEach((bar, k) => { bar.className = k < WR.i ? 'done' : k === WR.i ? 'cur' : ''; bar.style.setProperty('--d', WR_DUR + 'ms'); });
  if (sl.last) o.querySelector('.wr-bars i.cur').className = 'done';
  st.querySelectorAll('[data-count]').forEach(el => { el._v = 0; setTimeout(() => animNum(el, +el.dataset.count), 250); });
  sfx.hl(WR.i); vibrate(10);
  if (sl.last){ setTimeout(() => confetti({n:160}), 300); sfx.goal(); fillWrappedFinal(); }
  else { WR.left = WR_DUR; WR.t0 = Date.now(); WR.timer = setTimeout(() => showSlide(WR.i + 1), WR_DUR); }
}
// Appui long sur une slide : elle se met en pause (barre figée, boutons masqués) jusqu'à ce qu'on lâche ; lâcher ne la fait
// pas avancer. Un toucher court avance ou recule comme avant.
function wrHold(o){
  let hold = null, paused = false, eat = false;
  const resume = () => {
    clearTimeout(hold); hold = null;
    if (!paused || !WR) return;
    paused = false; eat = true; o.classList.remove('wr-paused');
    if (!WR.slides[WR.i].last){ WR.t0 = Date.now(); WR.timer = setTimeout(() => showSlide(WR.i + 1), Math.max(0, WR.left)); }
  };
  o.addEventListener('pointerdown', e => {
    if (!WR || e.target.closest('button, a')) return;
    eat = false;
    hold = setTimeout(() => {
      hold = null; if (!WR || WR.slides[WR.i].last) return;
      clearTimeout(WR.timer); WR.left -= Date.now() - WR.t0; paused = true; o.classList.add('wr-paused');
    }, 220);
  });
  ['pointerup', 'pointercancel'].forEach(t => o.addEventListener(t, resume));
  // Après une pause, le « clic » du doigt levé ne doit pas passer à la slide suivante
  o.addEventListener('click', e => { if (eat){ eat = false; e.stopPropagation(); e.preventDefault(); } }, true);
  o.addEventListener('contextmenu', e => e.preventDefault());
}
function closeWrapped(){ if (!WR) return; clearTimeout(WR.timer); WR = null; const o = $('#wrap'); if (o) o.remove(); }
async function buildWrappedFiles(){
  const cur_ = WR; if (!cur_) return;
  for (const f of ['story', 'sq']){
    const cv = await drawBilanCard(cur_.W, f);
    if (WR !== cur_) return;
    cur_.files[f + 'Url'] = cv.toDataURL('image/png');
    await new Promise(res => cv.toBlob(b => {
      const W = cur_.W, name = `nobo-bilan-${W.per}-${W.R[0].toISOString().slice(0, 10)}-${W.p.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
      cur_.files[f] = new File([b], name, {type:'image/png'}); res();
    }, 'image/png'));
    fillWrappedFinal();
  }
}
function fillWrappedFinal(){
  if (!WR || !WR.slides[WR.i].last) return;
  const img = $('#wrImg'); if (img && WR.files.storyUrl && !img.src) img.src = WR.files.storyUrl;
  document.querySelectorAll('[data-a=wrShare]').forEach(b => b.disabled = !WR.files[b.dataset.f]);
}
async function wrShare(f){
  const file = WR && WR.files[f]; if (!file) return;
  try { if (navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file]}); sfx.select(); return; } }
  catch(e){ if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  sfx.select(); toast('📸 Image enregistrée');
}

/* --- Image du bilan (1080×1920 ou 1080×1080) --- */
async function drawBilanCard(W, fmt){
  await cardFonts();
  const {p, st, prev} = W, sq = fmt === 'sq', Wd = 1080, H = sq ? 1080 : 1920, P = 80, T = CARD_THEMES.nuit;
  const cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const c = cv.getContext('2d'); c.textBaseline = 'middle';
  T.paint(c, Wd, H, avVivid(p.color));
  const g = c.createRadialGradient(Wd/2, sq ? 380 : 700, 0, Wd/2, sq ? 380 : 700, 700); g.addColorStop(0, 'rgba(112,144,255,.22)'); g.addColorStop(1, 'rgba(112,144,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, Wd, H);
  let y = sq ? 64 : 96;
  drawLogo(c, P, y, 64);
  c.textAlign = 'left'; c.fillStyle = T.brand; c.font = WF(60); c.fillText('nobbo', P + 82, y + 30);
  c.textAlign = 'right'; c.fillStyle = T.muted; c.font = CF(800, 32); c.fillText(fitText(c, periodLabel(W.per, W.R), 520), Wd - P, y + 34);
  // Titre
  y += sq ? 120 : 170;
  await drawAvatar(c, p, P, y - 50, 100);
  c.textAlign = 'left'; c.fillStyle = T.text; c.font = CF(900, 58); c.fillText(fitText(c, W.names.mine, Wd - P*2 - 130), P + 130, y - 18);
  c.fillStyle = T.muted; c.font = CF(800, 34); c.fillText(fitText(c, p.name, Wd - P*2 - 130), P + 130, y + 36);
  // Gros chiffre : score moyen (v190)
  y += sq ? 150 : 250;
  c.textAlign = 'center'; c.fillStyle = T.brand; c.font = CF(900, sq ? 150 : 210); c.fillText(String(st.scAvg), Wd/2, y);
  c.fillStyle = T.text; c.font = CF(800, sq ? 38 : 46); c.fillText('score moyen sur 100', Wd/2, y + (sq ? 95 : 130));
  const ct = cmpTxt(st.scAvg, prev.scAvg, W.per);
  if (ct){ c.fillStyle = /▼/.test(ct) ? '#F08C96' : '#55C9AC'; c.font = CF(800, sq ? 28 : 34); c.fillText(ct, Wd/2, y + (sq ? 145 : 195)); }
  // Tuiles
  y += sq ? 200 : 290;
  const hrs = st.dur/3600000, dur = hrs >= 1 ? `${Math.floor(hrs)}h${String(Math.round(st.dur/60000)%60).padStart(2, '0')}` : `${Math.round(st.dur/60000)} min`;
  const tiles = [[String(st.n), st.n > 1 ? 'séances' : 'séance'], [String(st.blocs), st.blocs > 1 ? 'blocs' : 'bloc'], [String(st.fl), 'flashs'], [dur, 'de grimpe']];
  const cols = 4, gap = 20, tw = (Wd - P*2 - gap*(cols - 1))/cols, th = sq ? 150 : 170;
  tiles.forEach(([v, l], i) => {
    const x = P + i*(tw + gap);
    c.fillStyle = T.tile; rr(c, x, y, tw, th, 26); c.fill();
    c.textAlign = 'center'; c.fillStyle = T.text; c.font = CF(900, v.length > 4 ? 50 : 62); c.fillText(v, x + tw/2, y + th*.42);
    c.fillStyle = T.muted; c.font = CF(800, 28); c.fillText(l, x + tw/2, y + th*.78);
  });
  y += th + (sq ? 40 : 60);
  // Pastilles de couleur
  const lvs = [0, 1, 2, 3, 4, 5, 6].filter(lv => st.lv[lv]);
  if (lvs.length){
    const S_ = sq ? 88 : 104, gx = 16, rowW = lvs.length*S_ + (lvs.length - 1)*gx; let x = (Wd - rowW)/2;
    lvs.forEach(lv => {
      drawHold(c, lv, x, y - 8, S_);
      c.fillStyle = T.text; c.textAlign = 'center'; c.font = CF(900, sq ? 28 : 32); c.fillText('×' + st.lv[lv], x + S_/2, y + S_ + 13);
      x += S_ + gx;
    });
    y += S_ + 50;
  }
  if (!sq){
    // Barres : points par jour / par mois
    const B = periodBuckets(W.per, W.R, st), maxB = Math.max(1, ...B.map(k => k.v)), ch = 170, bg = W.per === 'month' ? 6 : 14;
    const bw = (Wd - P*2 - bg*(B.length - 1))/B.length;
    B.forEach((k, i) => { const h = Math.max(6, k.v/maxB*ch), x = P + i*(bw + bg);
      c.fillStyle = k.v ? '#7090FF' : T.tile; rr(c, x, y + ch - h, bw, h, Math.min(10, bw/3)); c.fill();
      if (k.l){ c.fillStyle = T.muted; c.textAlign = 'center'; c.font = CF(800, 26); c.fillText(k.l, x + bw/2, y + ch + 30); } });
    y += ch + 80;
    // Moments forts
    const mom = W.moments.slice(0, 3), momArt = await Promise.all(mom.map(h => badgeArtOf(h) ? loadImg(badgeArtOf(h)) : null));
    mom.forEach((h, i) => {
      if (y + 76 > H - 110) return;
      c.fillStyle = T.tile; rr(c, P, y, Wd - P*2, 76, 24); c.fill();
      c.textAlign = 'left'; c.fillStyle = T.text; c.font = CF(800, 34);
      if (momArt[i]) c.drawImage(momArt[i], P + 14, y + 10, 56, 56); else drawSymbol(c, h.i, P + 24, y + 24, 28, T.text);
      c.fillText(fitText(c, h.t, Wd - P*2 - 96), P + 72, y + 40);
      y += 90;
    });
  }
  c.textAlign = 'center'; c.fillStyle = T.muted; c.font = CF(800, sq ? 26 : 30);
  c.fillText('app.nobo-app.workers.dev', Wd/2, H - (sq ? 40 : 70));
  return cv;
}

/* ---------- « Ton année d'escalade » : carte de l'accueil en décembre (et jusqu'au 15 janvier pour l'année d'avant) ---------- */
function yearCard(now = new Date()){
  const me = meP(); if (!me) return '';
  const m = now.getMonth(), y = m === 11 ? now.getFullYear() : m === 0 && now.getDate() <= 15 ? now.getFullYear() - 1 : null;
  if (y == null || (S.yearSeen || {})[y]) return '';
  const off = new Date().getFullYear() - y, st = periodData(me.id, periodRange('year', off));
  if (st.n < 3) return '';
  return `<div class="yearcard"><button class="yc-go" data-a="yearOpen" data-v="${off}" data-y="${y}">${sym('🎉')}<span><b>Ton année ${y} en grimpe</b><small>${plural(st.n, 'séance')}, score moyen ${st.scAvg} : revis-la en story</small></span>${ui('right')}</button>
    <button class="icon" data-a="yearHide" data-y="${y}" aria-label="Masquer">✕</button></div>`;
}

/* ---------- Charge d'entraînement : conseil de récupération ----------
   Beaucoup de séances rapprochées (aujourd'hui et les 3 jours d'avant), ou une semaine bien au-dessus de l'habitude (moyenne des
   4 semaines d'avant, s'il y a assez d'historique) : un conseil sur l'accueil et à la préparation. Les séances récup comptent légères. */
function loadInfo(pid, now = Date.now()){
  const D = 864e5, list = partsOf(pid), d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  const recent = list.filter(x => x.d >= d0.getTime() - 3*D && x.d <= now && !x.s.recup);
  const big = recent.filter(x => total(x.p) >= 0.9*(x.p.goal || GOAL_BASE)).length;
  if (recent.length >= 4 || (recent.length >= 3 && big >= 2))
    return {lvl:2, n:recent.length, t:`${recent.length} séances en 4 jours`, s:'Tes doigts et tes épaules ont besoin de récupérer : un jour off, ou une séance tranquille (marque-la « récup » dans le récap).'};
  const week = list.filter(x => now - x.d < 7*D && x.d <= now), old = list.filter(x => now - x.d >= 7*D && now - x.d < 35*D);
  const wk = week.reduce((a, x) => a + total(x.p), 0), habit = old.reduce((a, x) => a + total(x.p), 0)/4;
  const weeksOld = new Set(old.map(x => Math.floor((now - x.d)/(7*D)))).size;
  if (week.length >= 3 && weeksOld >= 3 && habit > 0 && wk > 1.5*habit){
    const pct = Math.round((wk/habit - 1)*100);
    return {lvl:1, pct, t:`Grosse semaine : +${pct} % d’effort`, s:'C’est bien plus que ton habitude. Écoute tes doigts et tes épaules, et garde une séance plus calme.'};
  }
  return null;
}
/* ---------- Les conseils de Gobi (récap) ----------
   Calculés sur le téléphone, sans IA : la séance et les 10 dernières jusqu'à elle. Par priorité (2 au plus) : récupérer,
   s'échauffer, les blocs qui ont résisté, monter d'une couleur, le style qui coince, le pic de forme, le niveau de la séance. */
const lvPl = lv => lvName(lv) + 's';
function gobiTips(s, p){
  const T = [], blocs = blocsOf(p).slice().sort((a, b) => (a.t || 0) - (b.t || 0)), max = p.max;
  const hist = partsOf(p.pid, x => x.date <= s.date).sort((a, b) => b.d - a.d).slice(0, 10), st = profileStats(hist);
  // Récupérer : séance récente et grosse charge ces 4 derniers jours
  const L = Date.now() - s.date < 2*864e5 && loadInfo(p.pid, sessEnd(s) || s.date);
  if (L && L.lvl === 2) T.push({i:'🧘', t:'Pense à récupérer', s:`${L.t} : un jour off ou une séance tranquille, tes doigts et tes épaules progressent pendant le repos.`});
  // Échauffement : le niveau max attaqué dès les 3 premiers blocs
  if (blocs.length >= 5 && max >= 2 && blocs.slice(0, 3).some(e => e.lv >= max))
    T.push({i:'🔥', t:'Échauffe-toi avant les durs', s:`Tu as pris un bloc ${lvName(Math.max(...blocs.slice(0, 3).map(e => e.lv)))} dès le début : 10 min de blocs faciles avant protègent tes doigts.`});
  // Blocs qui ont résisté : 3 essais ratés ou plus à une couleur haute, sans la réussir aujourd'hui
  const res = LEVELS.map((_, lv) => lv).filter(lv => lv >= max - 1 && !blocCount(p, lv) && p.events.filter(e => e.k === 'fail' && e.lv === lv).length >= 3).pop();
  if (res != null) T.push({i:'🔁', t:`Les ${lvPl(res)} t'ont résisté`, s:`${p.events.filter(e => e.k === 'fail' && e.lv === res).length} essais ratés aujourd'hui. Reviens dessus au début de ta prochaine séance, quand tu es frais.`});
  // Monter d'une couleur : la couleur max flashée la moitié du temps (au moins 6 réussies) et peu tentée au-dessus
  const up = max + 1;
  if (hist.length >= 3 && up < LEVELS.length && st.lv[max] >= 6 && st.flv[max]/st.lv[max] >= .5 && st.lv[up] + st.fv[up] < 3)
    T.push({i:'🚀', t:`Attaque les ${lvPl(up)}`, s:`Tu flashes ${Math.round(st.flv[max]/st.lv[max]*100)} % de tes ${lvPl(max)} ces dernières séances : glisse 2 ou 3 essais sur des ${lvPl(up)} dans la prochaine.`});
  // Style qui coince : au moins 3 essais ratés et moins de 40 % réussis sur les dernières séances
  const weak = STYLES.map(([k, n]) => ({n, ok:st.sty[k] || 0, ko:st.styF[k] || 0})).filter(x => x.ko >= 3 && x.ok/(x.ok + x.ko) < .4).sort((a, b) => b.ko - a.ko)[0];
  if (weak) T.push({i:'🧠', t:`Point faible : ${weak.n.toLowerCase()}`, s:`${weak.ok} réussi${weak.ok > 1 ? 's' : ''} pour ${weak.ko} essais ratés ces dernières séances. Commence la prochaine par un ou deux blocs de ce style, faciles.`});
  // Pic de forme : arrivé après au moins 15 min, sur une séance de 45 min ou plus
  const sh = sessionShape(s, p), pm = sh && sh.peak ? Math.round((sh.peak.a - sh.t0)/60000) : 0;
  if (sh && sh.peak && sh.D >= 45*60000 && pm >= 15) T.push({i:'⚡', t:`Ton pic de forme : après ${pm} min`, s:'Garde tes essais les plus durs pour ce moment-là, une fois bien chaud.'});
  // Niveau de la séance : beaucoup de blocs, presque tous loin sous le max
  const hi = blocs.filter(e => e.lv >= max - 1).length;
  if (blocs.length >= 8 && max >= 2 && hi/blocs.length < .25)
    T.push({i:'📈', t:'Monte un peu le niveau', s:`${Math.round(hi/blocs.length*100)} % de tes blocs étaient ${lvPl(max - 1)} ou ${lvPl(max)} : vises-en au moins un tiers pour progresser.`});
  return T.slice(0, 2);
}
function gobiTipsHTML(s){
  const p = s.parts.find(q => q.pid === S.me && !q.relay) || (s.parts.length === 1 && !s.parts[0].friend && !s.parts[0].guest ? s.parts[0] : null);
  const T = p ? gobiTips(s, p) : [];
  return T.length ? `<section class="gobitips"><h2><img src="${GOBI.welcome}" alt="" width="34" height="34">Les conseils de Gobi</h2>
    ${T.map(x => `<div class="gtip"><span class="gt-i">${sym(x.i)}</span><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></div>`).join('')}</section>` : '';
}
function loadCard(){
  const me = meP(); if (!me || cur()) return '';
  const L = loadInfo(me.id); if (!L) return '';
  let hid = ''; try { hid = localStorage.getItem('nobo.load') || ''; } catch(e){}
  if (hid === new Date().toDateString()) return '';
  return `<div class="loadcard lvl${L.lvl}"><span class="lc-i">${sym('🧘')}</span><span class="lc-t"><b>${L.t}</b><small>${L.s}</small></span>
    <button class="icon" data-a="loadHide" aria-label="Masquer pour aujourd'hui">✕</button></div>`;
}
