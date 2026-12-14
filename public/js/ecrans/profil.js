/* Écran · Profil et stats. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
// Profil d'un autre grimpeur du téléphone : jusqu'à la carte de grimpeur, puis « Ses stats » (page à part, en volets)
// Mon profil (v195, demande de l'utilisateur) : le haut (photo, prénom, max) fait partie du bandeau, avec trois onglets dessous :
// Profil (antistyle, flamme, chiffres) · Mes bilans · Mes progrès (V.ptab) ; la roue crantée des Réglages et le stylo en haut à droite,
// la carte de grimpeur en icône en haut à gauche. On glisse d'un onglet à l'autre comme sur le fil (pages.js, « Glisser »).
const PTABS = [['p', 'Profil'], ['bilan', 'Mes bilans'], ['prog', 'Mes progrès']];
function profileView(){
  const p = S.profiles.find(x => x.id === V.id);
  if (!p) return homeView();
  const parts = profileParts(p);
  if (p.id === S.me && meP()){
    const tab = PTABS.some(t => t[0] === V.ptab) ? V.ptab : 'p';
    const tabs = `<div class="hometabs" role="tablist" aria-label="Mon profil">${PTABS.map(([k, l]) => `<button role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-a="pTab" data-v="${k}">${l}</button>`).join('')}</div>`;
    const top = `<header class="top maintop phead withtabs"><span class="mt-l"><button class="icon" data-a="openCard" aria-label="Ma carte de grimpeur">${ui('idcard')}</button></span><span class="mt-c"></span>
      <span class="mt-r"><button class="icon" data-a="nav" data-v="settings" aria-label="Réglages">${ui('cog')}</button><button class="icon" data-a="editProfile" data-id="${p.id}" aria-label="Modifier mon profil">${sym('✎')}</button></span>
      ${parts.hero}${tabs}</header>`;
    // Mes bilans : la page des bilans, sans son en-tête (semaine · mois · année gardés dans V.per)
    if (tab === 'bilan') return top + bilanView().replace(/^\s*<header[\s\S]*?<\/header>\s*<main class="pad">/, '<main class="pad pbilan">');
    if (tab === 'prog') return top + `<main class="pad pstatspage">${weekCard()}${foldSections(parts.more, V.folds || [])}</main>`;
    return top + `<main class="pad">${parts.body}</main>`;
  }
  return parts.head + `
    <button class="btn big bilanbtn statsbtn" data-a="openStats" data-id="${p.id}">${sym("📈")} Ses stats <small>progression, records, niveaux, badges, séances…</small></button>
  </main>`;
}
// Mes stats : toutes les sections du profil, chacune dans un volet fermé ; ceux qu'on ouvre restent ouverts (V.folds)
function pstatsView(){
  const p = S.profiles.find(x => x.id === V.id);
  if (!p) return homeView();
  if (V.top) return `<header class="top"><button class="icon" data-a="back" aria-label="Retour au profil">${ui('left')}</button><div class="ttl">Mes progrès</div><span class="icon ghost"></span></header>
  <main class="pad pstatspage">${weekCard()}${foldSections(profileParts(p).more, V.folds || [])}</main>`;
  return `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">${p.id === S.me ? 'Mes stats' : 'Stats de ' + esc(p.name)}</div><span class="icon ghost"></span></header>
  <main class="pad pstatspage">${foldSections(profileParts(p).more, V.folds || [])}</main>`;
}
// Chaque <h2> et ce qui le suit, jusqu'au <h2> suivant, devient un volet <details> (titre = le <h2>). Les badges ont leur titre dans
// un bandeau (<div class="bhead"><h2>…</h2> Tout voir</div>) : le bandeau reste entier, dans le volet, sans son titre
function foldSections(html, open){
  return html.replace(/<div class="bhead">(<h2[^>]*>[\s\S]*?<\/h2>)/g, '$1<div class="bhead">').split(/(?=<h2[\s>])/).map((chunk, i) => { const m = chunk.match(/^<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*)$/);
    return m ? `<details class="fold" data-f="${i}" ${open.includes(i) ? 'open' : ''}><summary>${m[1]}<i>${ui('right')}</i></summary><div class="fold-in">${m[2]}</div></details>` : chunk; }).join('');
}
function profileParts(p){
  const list = partsOf(p.id).sort((a,b) => a.d - b.d), st = profileStats(list), f = streakInfo(st.weeks);
  const curW = weekIdx(Date.now());
  // 10 dernières semaines, de la plus ancienne à l'actuelle
  const weeks = Array.from({length:10}, (_, k) => curW - 9 + k);
  // Graphique : 10 dernières séances, barres empilées par couleur (comme l'anneau)
  const last = list.slice(-10), nextGoal = goalOf(p), goalOfPart = q => q.goal || p.goal;
  // v190 : hauteur = score de la séance sur 100, couleurs en proportion des actions (comme l'anneau) ; plus d'objectif de points
  const avgSc = list.length ? Math.round(list.reduce((a, x) => a + partScore(x.s, x.p), 0)/list.length) : 0, bestSc = Math.max(0, ...list.map(x => partScore(x.s, x.p)));
  const maxV = 100; void nextGoal; void goalOfPart;
  const CW = 320, CH = 150, gap = 8, bw = last.length ? Math.min(34, (CW - gap*(last.length - 1))/last.length) : 0;
  const x0 = (CW - (bw*last.length + gap*Math.max(0, last.length - 1)))/2;
  const bars = last.map(({p:q, d, s:qs}, k) => {
    const {by, n} = ringParts(q), sc = partScore(qs, q);
    let yy = CH; const x = x0 + k*(bw + gap);
    const rects = SEGS.slice().reverse().map(g => {
      const h = (by[g.id] || 0)/Math.max(1, n)*sc/maxV*CH; if (!h) return '';
      yy -= h; return `<rect x="${x}" y="${yy}" width="${bw}" height="${h}" fill="${g.c}" ${g.fail ? 'opacity=".4"' : ''} ${g.outline ? 'stroke="rgba(255,255,255,.5)" stroke-width="1"' : ''}/>`;
    }).join('') + `<text x="${x + bw/2}" y="${yy - 4}" text-anchor="middle" class="barsc">${sc}</text>`;
    return rects + `<text x="${x + bw/2}" y="${CH + 14}" text-anchor="middle">${new Date(d).getDate()}/${new Date(d).getMonth() + 1}</text>`;
  }).join('');
  const GOUT = 8;
  const hangMms = Object.keys(st.hang).map(Number).sort((a,b) => b - a);
  // Plus longue séance (une séance de plus de 8 h a sûrement été terminée en retard : ignorée)
  const longMin = Math.max(0, ...list.map(({s}) => s && s.end ? Math.round(sessMs(s)/60000) : 0).filter(m => m <= 480));
  const longest = longMin ? (longMin >= 60 ? `${Math.floor(longMin/60)} h ${String(longMin%60).padStart(2, '0')}` : `${longMin} min`) : '';
  // v195 : le haut (photo, prénom, max) et le corps (antistyle, flamme, chiffres) servent aussi au profil en onglets (profileView)
  const hero = `
    <div class="phero">
      ${avatar(p, 96)}
      <h1>${esc(p.name)}${p.id === S.me && NoboSync.user() ? certBadge(NoboSocial.uid(), 24) : ''}</h1>
      <div class="ptags"><span>${dot(p.max)} Max ${lvName(p.max)}</span></div>
    </div>
`;
  const body = `
    ${p.id === S.me && !p.anti ? `<button class="anticard" data-a="editProfile" data-id="${p.id}">${sym("🧱")}<span><b>Quel est ton antistyle ?</b><small>Dalle, dévers, dyna… Ils sont mis en avant dans tes bilans.</small></span>${ui('right')}</button>` : ''}
    <div class="flamecard ${f.n ? (f.thisWeek ? 'on' : 'warm') : ''}">
      <div class="fl-top">
        <span class="fl-ico">${sym("🔥")}</span>
        <div><b>${f.n} semaine${f.n > 1 ? 's' : ''}</b><small>${f.n ? "d'affilée" : 'pas encore de flamme'}</small></div>
        <div class="fl-best"><small>Record</small><b>${st.bestStreak}</b></div>
      </div>
      <div class="fl-weeks">${weeks.map(w => `<i class="${st.weeks.has(w) ? 'on' : ''} ${w === curW ? 'now' : ''}"></i>`).join('')}</div>
      <p${!f.thisWeek && f.n ? ' class="one"' : ''}>${f.thisWeek ? (sym('circle-check') + " Cette semaine, c'est fait&nbsp;! Reviens la semaine prochaine.") : f.n ? 'Grimpe cette semaine pour garder ta flamme&nbsp;!' : 'Grimpe chaque semaine pour allumer ta flamme.'}</p>
    </div>

    <div class="pstats">
      <div class="st"><b>${st.n}</b><small>séance${st.n > 1 ? 's' : ''}</small></div>
      <div class="st"><b>${avgSc}</b><small>score moyen</small></div>
      <div class="st"><b>${st.blocs}</b><small>blocs</small></div>
      <div class="st"><b>${st.fl}</b><small>flashs ${sym("⚡")}</small></div>
    </div>

`;
  const head = `
  <header class="top">${p.id === S.me && meP() ? '<span class="icon ghost"></span>' : `<button class="icon" data-a="nav" data-v="${meP() ? 'friends' : 'profiles'}" aria-label="Retour">${ui('left')}</button>`}<div class="ttl">${esc(p.name)}</div><button class="icon" data-a="editProfile" data-id="${p.id}" aria-label="Modifier">${sym("✎")}</button></header>
  <main class="pad">${hero}${body}
    <button class="btn big bilanbtn" data-a="openBilan" data-id="${p.id}">${sym("📊")} Mes bilans <small>semaine · mois · année</small></button>
    ${p === meP() ? `<button class="btn big dark bilanbtn" data-a="openCard">${sym("🏆")} Ma carte de grimpeur <small>à partager en story</small></button>` : ''}`;
  const more = `
    ${last.length ? `<h2 id="j-prog" data-j="Progression">${sym('📊')} Progression</h2>
    <div class="pcard"><svg class="chart" viewBox="-${GOUT + 2} -6 ${CW + GOUT + 48} ${CH + 22}">
      ${bars}
    </svg></div>` : ''}

    ${profileStatsHTML(p, list, st)}

    ${st.n ? `<h2 id="j-records" data-j="Records">${sym('🏆')} Records</h2>
    <div class="pcard recs">
      <div><span>${sym("🏆")} Meilleure séance</span><b>${bestSc}/100</b></div>
      <div><span>${sym("🧗")} Plus de blocs en une séance</span><b>${st.bestBlocs}</b></div>
      <div><span>${sym("💪")} Plus de tractions en une séance</span><b>${st.bestPull}</b></div>
      ${longest ? `<div><span>${sym("⏱️")} Plus longue séance</span><b>${longest}</b></div>` : ''}
      ${hangMms.map(mm => `<div><span>${sym("⏱️")} Suspension ${mm} mm</span><b>${fmtSec(st.hang[mm])}</b></div>`).join('')}
      ${st.bar ? `<div><span>${sym("✋")} Suspension à la barre</span><b>${fmtSec(st.bar)}</b></div>` : ''}
    </div>` : ''}

    ${projectsHTML(p)}

    ${badgesHTML(st)}

    <h2 id="j-seances" data-j="Séances">${sym('🧗')} Séances</h2>
    ${st.n ? pageList(S.sessions.filter(s => s.done && s.parts.some(q => q.pid === p.id)).sort((a,b) => b.date - a.date), 'seances', histItem) : `<div class="empty">Pas encore de séance. Allez grimper !</div>`}`;
  return {head, more, hero, body};
}
