/* Écran · Nouvelle séance et écran de séance (couleurs ou cotations). Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
function setupPicker(){
  const pick = (id, who, small) => `<button class="pickc ${V.sel.includes(id) ? 'on' : ''}" data-a="toggleSel" data-id="${id}">${avatar(who, 52)}<span><b>${esc(who.name)}</b><small>${small}</small></span><i class="chk">✓</i></button>`;
  const fr = NoboSync.user() ? NoboSocial.friends() : [], me = meP();
  // Mon profil est toujours de la séance
  return `<div class="pick"><div class="pickc on">${avatar(me, 52)}<span><b>${esc(me.name)}</b><small>${maxLabel(me, V.sys)}</small></span><i class="chk">✓</i></div></div>
    ${fr.length ? `<label class="lbl">Avec des amis</label><p class="hint" style="margin-top:-4px">Ils reçoivent une invitation. S'ils l'acceptent, leur séance est envoyée dans leur compte à la fin.</p>
    <div class="pick">${fr.map(a => pick('f:' + a.id, a, maxLabel(a, V.sys))).join('')}</div>` : ''}
    <label class="lbl">Avec quelqu'un sans compte</label><p class="hint" style="margin-top:-4px">Ses séances restent sur ton téléphone. Quand il aura un compte Nobbo, tu pourras toutes les lui envoyer.</p>
    <div class="pick">${activeGuests().map(g => pick(g.id, g, guestSub(g))).join('')}${guestAddBtn('guestNew')}</div>`;
}
// Invité : niveau, ou « première séance » pour un débutant
const guestSub = g => g.newbie ? 'Première séance : niveau calculé à la fin' : maxLabel(g, V.name === 'setup' ? V.sys : null);
const guestAddBtn = a => `<button class="pickc guest-add" data-a="${a}"><span class="ga-plus">${ui('plus')}</span><span><b>Ajouter un invité</b><small>Quelqu'un qui n'a pas encore de compte</small></span></button>`;
function setupView(){
  if (V.gym === undefined) V.gym = gyms().some(g => g.id === S.lastGym) ? S.lastGym : (gyms()[0] || {}).id || null; // la dernière salle
  if (V.sys === undefined) V.sys = COTATIONS[S.lastSys] ? S.lastSys : 'couleurs'; // la dernière cotation choisie
  return `
  <header class="top"><button class="icon" data-a="home" aria-label="Retour à l’accueil">${ui('left')}</button><div class="ttl">Nouvelle séance</div><span class="icon ghost"></span></header>
  <main class="pad">
    <label class="lbl" for="stitle">Nom de la séance</label>
    <input id="stitle" class="inp" value="${esc(V.title)}" maxlength="50">
    <label class="lbl">Salle</label>
    <div class="gymchips">${gyms().map(g => `<button class="gchip ${V.gym === g.id ? 'on' : ''}" data-a="gymPick" data-id="${g.id}" aria-pressed="${V.gym === g.id}">${esc(g.name)}</button>`).join('')}
      ${gyms().length ? '' : '<button class="gchip" data-a="gymQuick" data-v="Climb Up">Climb Up</button>'}<button class="gchip add" data-a="gymEdit">${ui('plus')} Autre salle</button></div>
    ${gymCardFor(V.gym) ? `<button class="cardlink" data-a="gcardOpen" data-g="${esc(V.gym || '')}">${ui('card')}<span>Ma carte ${esc(gymCardFor(V.gym).name)}</span>${ui('right')}</button>` : ''}
    <label class="lbl">Cotation</label>
    <div class="seg3 syspick" role="radiogroup" aria-label="Système de cotation">${SYS_IDS.map(k => `<button class="${(V.sys || 'couleurs') === k ? 'on' : ''}" role="radio" aria-checked="${(V.sys || 'couleurs') === k}" data-a="sysPick" data-v="${k}">${COTATIONS[k].name}</button>`).join('')}</div>
    <p class="hint syshint">${COTATIONS[V.sys || 'couleurs'].hint}</p>
    <label class="lbl">Qui grimpe aujourd'hui ?</label>
    ${setupPicker()}
    ${(L => L ? `<p class="hint loadhint">${sym('🧘')} ${L.t} : ${L.lvl === 2 ? 'vas-y doucement aujourd’hui, ou fais-en une séance récup.' : 'écoute ton corps aujourd’hui.'}</p>` : '')(meP() && loadInfo(meP().id))}
    ${planOn() && !V.plan ? `<button class="planlink" data-a="planNew">${sym('📅')}<span>Plutôt planifier pour plus tard</span>${ui('right')}</button>` : ''}
  </main>
  <div class="bar-foot"><button class="btn big" data-a="start" ${V.sel.length ? '' : 'disabled'}>Commencer la séance</button></div>`;
}


function sessionView(){
  // Séance partagée (direct.js) : un invité (s.sp) voit aussi les autres grimpeurs, en lecture seule (ro)
  const s = cur(), i = Math.min(V.tab || 0, s.parts.length - 1), ro = spRoPart(s), part = ro || s.parts[i];
  return `<header class="top session-top"><button class="icon" data-a="home" aria-label="Retour à l’accueil">${ui('left')}</button><div class="ttl">${s.editing ? 'Modifier la séance' : 'Ma séance'}<span class="session-subtitle">${esc(s.title)}</span></div><button class="text-action" data-a="finish">${s.editing ? 'Enregistrer' : 'Terminer'}</button></header>
  ${s.editing ? '<div class="editban">Modification d’une séance terminée</div>' : openPause(s) ? `<div class="pauseban"><span>${noboIcon('octagon-pause')}<b>Séance en pause</b><small>depuis ${fmtDur(Date.now() - openPause(s).a)} · ne compte pas dans la durée</small></span>${s.sp ? '' : `<button class="btn sm" data-a="pauseToggle">${noboIcon('play')} Reprendre</button>`}</div>` : ''}
  ${s.sp && spTabs(s) ? spTabs(s) : s.parts.length > 1 ? `<div class="tabs" aria-label="Grimpeur actif">${s.parts.map((q,j) => { const nbq=q.events.filter(e => e.k === 'bloc').length, done=false;
    return `<button class="tab ${j===i?'on':''}" data-a="tab" data-i="${j}" aria-pressed="${j===i}"><span class="mini ${done?'done':''}" id="mini${j}"><svg viewBox="0 0 44 44"><circle class="b" cx="22" cy="22" r="19"/><circle class="f" cx="22" cy="22" r="19" stroke-dasharray="${MCIRC}" stroke-dashoffset="${q.events.length ? 0 : MCIRC}"/></svg>${avatar(q,34)}</span><span><b>${esc(q.name)}</b><small id="tabpts${j}">${nbq} bloc${nbq > 1 ? 's' : ''}</small></span></button>`; }).join('')}</div>`
    : `<div class="climber-current">${avatar(part,28)}<b>${esc(part.name)}</b>${isGraded(s) && !ro ? `<button class="gmaxbtn" data-a="gmaxOpen">Max ${esc(part.gmax || '?')} · ${sysName(sysOf(s))}</button>` : `<small>${dot(part.max)} Niveau ${lvName(part.max)}</small>`}</div>`}
  ${s.editing || s.sp ? '' : `<div id="duo">${duoHTML(s)}</div>`}
  ${canAddPart(s) ? `<button class="addpart" data-a="addPart">${ui('plus')} Ajouter un ami</button>` : ''}
  ${s.sp ? spBanner(s, ro) : invBanner(s, part, i)}
  <div class="hero"><div class="ringw"><svg class="ring" id="ring" viewBox="0 0 120 120" aria-label="Couleurs de la séance"><circle class="rbg" cx="60" cy="60" r="52"/>
    ${SEGS.map(g => (g.outline && !isGraded(s) ? `<circle class="seg ol" id="sego${g.id}" cx="60" cy="60" r="52" stroke="#BDC7D0" style="stroke-dasharray:0 ${CIRC}"/>` : '') + `<circle class="seg${g.fail ? ' fail' : ''}" id="seg${g.id}" cx="60" cy="60" r="52" ${isGraded(s) && g.lv != null ? `style="stroke:${gradeTint(g.lv)};stroke-dasharray:0 ${CIRC}"` : `stroke="${g.c}" style="stroke-dasharray:0 ${CIRC}"`}/>`).join('')}</svg>
    <div class="rin"><div class="who">${ro ? esc(ro.name) : 'Ta séance'}</div><div class="pts" id="pts" aria-live="polite">0</div><div class="goal" id="ringsub">blocs</div><div id="donebadge"></div></div></div>
    <div class="pills">${s.editing ? '' : `<div class="clockpill ${openPause(s) ? 'paused' : ''}">${ui('clock')}<span id="sclock">0:00</span></div>`}
    ${ro ? '' : `<button class="restpill" data-a="restMenu">${ui('clock')} Repos</button>`}${s.editing || s.sp ? '' : `<button class="restpill ${openPause(s) ? 'on' : ''}" data-a="pauseToggle" aria-pressed="${!!openPause(s)}">${noboIcon(openPause(s) ? 'play' : 'octagon-pause')} ${openPause(s) ? 'Reprendre' : 'Pause'}</button>`}${ro ? '' : `<button class="restpill" data-a="noteMenu">${part.note?.mood ? moodFace(part.note.mood, true) : ui('note')} Ressenti</button>`}</div></div>
  ${ro ? spRoSection(part) : V.mode==='renfo'?renfoSection(part):blocsSection(part)}
  <div class="feedw">${ro ? '' : `<div class="endbar">${V.mode==='renfo'?`<button class="btn blue big" data-a="mode" data-m="blocs">${ui('left')} Blocs</button>`:`<button class="btn blue big" data-a="mode" data-m="renfo">${ui('strength')} Renforcement</button>`}<button class="btn big" data-a="finish">${s.editing?'Enregistrer':'Terminer la séance'}</button></div>
    <button class="undo" id="undo" data-a="undo">${ui('undo')} Annuler la dernière action</button>`}
    <h3 class="feedh"><span>${ro ? 'Ses actions' : 'Actions de la séance'}</span>${ro ? '' : '<small>touche pour supprimer</small>'}</h3><div class="feed" id="feed"></div>
    ${s.editing || s.sp ? '' : '<button class="linkbtn abandon" data-a="abandon">Abandonner la séance</button>'}</div>`;
}
function blocsSection(part){
  return `<div class="sect"><h3><span>Ajouter un bloc</span><span id="nblocs"></span></h3>
    <div class="modes" aria-label="Type de tentative"><button class="flashbtn" id="regularbtn" data-a="regular">Réussi</button><button class="flashbtn" id="flashbtn" data-a="flash">Flash</button><button class="flashbtn failbtn" id="failbtn" data-a="fail">Essai raté</button></div>
    ${prjChips(part)}${isGraded(cur()) ? gradeBlocs(part) : `<div class="blocs" id="blocs">${LEVELS.map((L,lv)=>{ const n=blocCount(part,lv);
      return `<button class="bloc ${L.id}" style="--c:${L.c}" data-a="bloc" data-lv="${lv}" aria-label="Ajouter un bloc ${L.name.toLowerCase()}">${hold(lv,'bloc')}<span class="bn">${L.name}</span>${lv===part.max?'<span class="tag">max</span>':''}<span class="bloc-counts"><span class="cnt" id="cnt${lv}" ${n?'':'hidden'}>×${n}</span><span class="fcnt" id="fcnt${lv}" hidden></span></span><span class="bloc-add" aria-hidden="true">${ui('plus')}</span></button>`;}).join('')}</div>`}</div>`;
}
// Séance cotée : une ligne par cotation autour du max du grimpeur (toutes avec « Toutes les cotations »)
function gradeBlocs(part){
  const sys = sysOf(cur()), list = gradeWindow(sys, part.gmax, V.allG), G = COTATIONS[sys].grades;
  return `<div class="blocs graded" id="blocs">${list.map(g => { const lv = gradeLv(sys, g), i = G.indexOf(g), n = blocCountG(part, g);
    return `<button class="bloc gbloc" data-a="bloc" data-lv="${lv}" data-g="${g}" aria-label="Ajouter un bloc ${g}"><span class="bn gname">${g}</span>${g===part.gmax?'<span class="tag">max</span>':''}<span class="bloc-counts"><span class="cnt" id="cntg${i}" ${n?'':'hidden'}>×${n}</span><span class="fcnt" id="fcntg${i}" hidden></span></span><span class="bloc-add" aria-hidden="true">${ui('plus')}</span></button>`; }).join('')}</div>
    <button class="linkbtn allg" data-a="allGrades">${V.allG ? 'Autour de mon max seulement' : 'Toutes les cotations'}</button>`;
}
function renfoSection(part){
  const mm = curMm(part), r = rfOf(part), edge = r.g === 'edge';
  const repBtns = (a, ns, extra = '') => `<div class="exb">${ns.map(n => `<button class="btn blue" data-a="${a}" data-n="${n}" ${extra}>+${n}</button>`).join('')}</div>`;
  // Lest : sans, +5 … +30, ou un poids tapé (« Autre », gardé en plus s'il n'est pas dans la liste)
  const kgs = k => `<div class="edges rfkgs">${[...RF_KG, ...(RF_KG.includes(r[k]) ? [] : [r[k]])].map(v => `<button class="edge ${r[k] === v ? 'on' : ''}" data-a="rfSet" data-k="${k}" data-v="${v}" aria-pressed="${r[k] === v}">${v ? `+${String(v).replace('.', ',')}<small>kg</small>` : 'Sans'}</button>`).join('')}<button class="edge" data-a="rfKg" data-k="${k}">Autre</button></div>`;
  return `<div class="sect">
    <button class="modeback" data-a="mode" data-m="blocs">← Retour aux blocs</button>
    <h3><span>${sym("💪")} Renforcement</span><span class="legend"><i class="dot" style="--c:${RENFO}"></i>dans l'anneau</span></h3>
    <div class="exc rfc">
      <div class="exh"><span>${sym("💪")} Tractions et suspensions</span><b id="cpull">0</b></div>
      <div class="seg2 rfg">${[['bar', 'Barre'], ['edge', 'Réglette']].map(([v, l]) => `<button class="${r.g === v ? 'on' : ''}" data-a="rfSet" data-k="g" data-v="${v}" aria-pressed="${r.g === v}">${l}</button>`).join('')}</div>
      ${edge ? `<p class="rfl">Taille</p><div class="edges">${EDGES.map(e => `<button class="edge ${e === mm ? 'on' : ''}" data-a="edge" data-mm="${e}">${e}<small>mm</small></button>`).join('')}</div>
      <p class="rfl">Doigts</p><div class="edges rffg">${RF_FG.map(([v, l]) => `<button class="edge ${r.fg === v ? 'on' : ''}" data-a="rfSet" data-k="fg" data-v="${v}" aria-pressed="${r.fg === v}">${l}</button>`).join('')}</div>` : ''}
      <p class="rfl">Lest</p>${kgs('kg')}
      <div class="edgerow"><div><b>Tractions</b><small id="rfsum">${esc(rfText(rfMove(part, 'pull')))}</small></div>${repBtns('rfPull',[1,3,5])}</div>
      <div class="edgerow"><div><b>Suspension</b><small id="chang">Au chrono</small></div><button class="btn chronobtn" data-a="rfHang">${sym("⏱️")} Chrono</button></div>
    </div>
    <div class="exc edgec rfc"><div class="exh"><span>${sym('arrow-up')} Dips</span><b id="cdip">0</b></div>
      <p class="rfl">Lest</p>${kgs('dkg')}${repBtns('dip',[1,3,5])}</div>
    <div class="exc edgec"><div class="exh"><span>${sym("🤸")} Pompes</span><b id="cpush">0</b></div><small>Chaque pompe compte</small>${repBtns('push',[1,5,10])}</div>
    <h3><span>Mes exercices</span></h3>
    <div class="cxs">
      ${S.exercises.map(x => `<div class="exc cx">
        <div class="exh"><span>${sym(x.emoji)} ${esc(x.name)}</span><button class="xedit" data-a="editEx" data-id="${x.id}" aria-label="Modifier">${sym("✎")}</button></div>
        <small>Par ${x.unit === 'sec' ? 'seconde' : 'répétition'}</small>
        ${x.unit === 'sec' ? `<button class="btn chronobtn wide" data-a="cxChrono" data-id="${x.id}">${sym("⏱️")} Chrono</button>` : repBtns('cxRep',[1,5,10],`data-id="${x.id}"`)}
      </div>`).join('')}
      <button class="pickc add" data-a="newEx">+ Créer un exercice</button>
    </div>
  </div>`;
}
function updateFlash(){
  if (!$('#flashbtn')) return;
  $('#regularbtn').classList.toggle('on', !V.flash && !V.fail);
  [['regularbtn', !V.flash && !V.fail], ['flashbtn', !!V.flash], ['failbtn', !!V.fail]].forEach(([id,on]) => $('#'+id).setAttribute('aria-pressed', String(on)));
  $('#flashbtn').classList.toggle('on', !!V.flash);
  $('#failbtn').classList.toggle('on', !!V.fail);
  // Série en cours (appui long) : rappel de l'écart sous le nom du mode
  const ser = k => SERIES && SERIES.k === k ? `<small class="ser">série ${SERIES.step === 'auto' ? 'auto' : SERIES.step + ' min'}</small>` : '';
  $('#flashbtn').innerHTML = `Flash${ser('flash')}`; $('#flashbtn').classList.toggle('inser', !!ser('flash'));
  $('#failbtn').innerHTML = `Essai raté${ser('fail')}`; $('#failbtn').classList.toggle('inser', !!ser('fail'));
  $('#blocs').classList.toggle('flash', !!V.flash);
  $('#blocs').classList.toggle('failing', !!V.fail);
  // Couleurs ou cotations : chaque bouton dit ce qu'il ajoute
  document.querySelectorAll('[data-a=bloc]').forEach(b => b.setAttribute('aria-label',
    `${V.fail ? 'Noter un essai raté' : V.flash ? 'Ajouter un flash' : 'Ajouter un bloc'} ${b.dataset.g || LEVELS[+b.dataset.lv].name.toLowerCase()}`));
}
function evLabel(e){
  const prj = e.prj && S.projects.find(x => x.id === e.prj);
  if (e.k === 'fail') return `${e.g ? '' : dot(e.lv) + ' '}Essai raté · ${prj ? (sym("📒") + " ") + esc(prj.name) : esc(evGrade(e))}${e.st ? ' · ' + styleName(e.st).toLowerCase() : ''}`;
  if (prj) return `${dot(e.lv)} ${sym("📒")} Projet réussi · ${esc(prj.name)}`;
  if (e.k === 'bloc') return `${e.g ? '' : dot(e.lv) + ' '}Bloc ${esc(evGrade(e))}${e.st ? ' · ' + styleName(e.st).toLowerCase() : ''}${e.fl ? (" " + sym("⚡") + " flash") : ''}${e.ax ? ' · antistyle' : ''}`;
  const more = (e.fg ? ` · ${e.fg} doigts` : '') + (e.kg ? ` · ${fmtKg(e.kg)}` : '');
  if (e.k === 'pull') return `${sym("💪")} ${e.n} traction${e.n > 1 ? 's' : ''}${more}`;
  if (e.k === 'edge') return `${sym("🪨")} ${e.n} traction${e.n > 1 ? 's' : ''} sur ${e.mm} mm${more}`;
  if (e.k === 'hang') return `${sym("⏱️")} Suspension ${e.mm} mm · ${fmtSec(e.sec)}${more}`;
  if (e.k === 'bar') return `${sym("✋")} Suspension à la barre · ${fmtSec(e.sec)}${more}`;
  if (e.k === 'dip') return `${sym('arrow-up')} ${e.n} dip${e.n > 1 ? 's' : ''}${more}`;
  if (e.k === 'cx') return `${sym(e.emoji)} ${esc(e.name)} · ${e.sec != null ? fmtSec(e.sec) : e.n + ' rép.'}`;
  return `${sym("🤸")} ${e.n} pompe${e.n > 1 ? 's' : ''}`;
}
// Réglette affichée : celle choisie à l'instant, sinon la dernière utilisée par ce grimpeur
const curMm = part => V.mm || (S.profiles.find(p => p.id === part.pid) || {}).mm || 20;
const rfOf = part => ({...RF_DEF, ...((S.profiles.find(p => p.id === part.pid) || {}).rf || {}), ...(part.rf || {})});
// Ce que donne le réglage du moment : une traction ou une suspension (sans le nombre ni le temps)
function rfMove(part, what){
  const r = rfOf(part), mm = curMm(part), edge = r.g === 'edge', kg = r.kg > 0 ? {kg:r.kg} : {}, fg = edge && FG_K[r.fg] ? {fg:r.fg} : {};
  return what === 'pull' ? (edge ? {k:'edge', mm, ...fg, ...kg} : {k:'pull', ...kg}) : (edge ? {k:'hang', mm, ...fg, ...kg} : {k:'bar', ...kg});
}
// « Réglette 20 mm · 3 doigts · +10 kg »
const rfText = e => [e.mm && (e.k === 'edge' || e.k === 'hang') ? `${e.mm} mm` : (e.k === 'pull' || e.k === 'bar') ? 'barre' : '', e.fg ? `${e.fg} doigts` : '', e.kg ? fmtKg(e.kg) : ''].filter(Boolean).join(' · ');
// Liste des actions (les plus récentes en haut) ; chacune se touche pour être supprimée. Un essai raté affiche son heure à la place des points
function renderFeed(part){
  const evs = part.events.map((e,i) => ({e, i})).reverse(), shown = V.feedAll ? evs : evs.slice(0, 6), time = e => new Date(e.t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
  // Partie d'un autre grimpeur (séance partagée, lecture seule) : rien à toucher
  $('#feed').innerHTML = shown.map(({e,i}) => part.ro ? `<div class="fi ro">${evLabel(e)}<b class="ftime">${time(e)}</b></div>` : `<button class="fi" data-a="evMenu" data-i="${i}">${evLabel(e)}<b class="ftime">${new Date(e.t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'})}</b><span class="fdel">✕</span></button>`).join('')
    + (evs.length > 6 ? `<button class="feedmore" data-a="feedAll">${V.feedAll ? 'Voir moins' : `Tout voir (${evs.length})`}</button>` : '');
}
// Met à jour la séance en place (sans re-rendu) pour garder les animations fluides
function updateSession(animate = true){
  const s = cur(), i = Math.min(V.tab || 0, s.parts.length - 1), ro = spRoPart(s), part = ro || s.parts[i];
  // Au centre : les blocs réussis (le score n'est révélé qu'à la fin, au récap) ; dessous : essais ratés et renfo
  const nb = part.events.filter(e => e.k === 'bloc').length, nf = part.events.filter(e => e.k === 'fail').length, nr = part.events.length - nb - nf;
  const pts = $('#pts');
  if (animate){ animNum(pts, nb); restartAnim(pts, 'pulse'); } else { pts._v = nb; pts.textContent = fmt(nb); }
  $('#ringsub').textContent = [nb > 1 ? 'blocs' : 'bloc', nf ? `${nf} essai${nf > 1 ? 's' : ''} raté${nf > 1 ? 's' : ''}` : '', nr ? `${nr} renfo` : ''].filter(Boolean).join(' · ');
  // Anneau des couleurs (v190) : toujours plein, en proportion (réussis, ratés en pâle, renfo en gris)
  const {by, n} = ringParts(part), done = false;
  const scale = CIRC / Math.max(1, n), nSeg = Object.keys(by).length;
  let start = 0;
  SEGS.forEach(g => {
    const len = (by[g.id] || 0)*scale, gap = nSeg > 1 && len > 3 ? 1.2 : 0;
    const dash = `${Math.max(0, len - gap)} ${CIRC}`, off = `${-start}`;
    [$('#seg'+g.id), g.outline && $('#sego'+g.id)].forEach(c => { if (c){ c.style.strokeDasharray = dash; c.style.strokeDashoffset = off; } });
    start += len;
  });
  $('#ring').classList.toggle('done', done);
  updateFlash();
  if (V.mode === 'renfo' && !ro){
    $('#cpull').textContent = pullsOf(part);
    $('#cpush').textContent = count(part, 'push');
    $('#cdip').textContent = count(part, 'dip');
    // Meilleure suspension d'aujourd'hui avec le réglage du moment (même prise, taille, doigts, lest)
    const m = rfMove(part, 'hang'), same = e => e.k === m.k && (e.mm || 0) === (m.mm || 0) && (e.fg || 0) === (m.fg || 0) && (e.kg || 0) === (m.kg || 0);
    const best = Math.max(0, ...part.events.filter(same).map(e => e.sec));
    $('#chang').textContent = best ? `Meilleure aujourd’hui : ${fmtSec(best)}` : `Au chrono · ${rfText(m)}`;
  } else {
    if (isGraded(s)) COTATIONS[sysOf(s)].grades.forEach((g, gi) => { const c = $('#cntg'+gi); if (!c) return; const n = blocCountG(part, g); c.hidden = !n; c.textContent = '×'+n;
      const f = $('#fcntg'+gi), nf = part.events.filter(e => e.k === 'fail' && e.g === g).length; f.hidden = !nf; f.textContent = '✗'+nf; });
    else LEVELS.forEach((_,lv) => { const c = $('#cnt'+lv), n = blocCount(part, lv); c.hidden = !n; c.textContent = '×'+n;
      const f = $('#fcnt'+lv), nf = failCount(part, lv); f.hidden = !nf; f.textContent = '✗'+nf; });
    $('#nblocs').textContent = nb ? nb + ' bloc' + (nb > 1 ? 's' : '') : '';
  }
  if ($('#undo')) $('#undo').disabled = !part.events.length;
  renderFeed(part);
  s.parts.forEach((q,j) => {
    const m = $('#mini'+j); if (!m) return;
    // Mini-anneau : plein dès la première action ; dessous, les blocs réussis (plus de points ni d'objectif, v190)
    const nq = q.events.filter(e => e.k === 'bloc').length;
    m.querySelector('.f').setAttribute('stroke-dashoffset', q.events.length ? 0 : MCIRC);
    $('#tabpts'+j).textContent = nq + ' bloc' + (nq > 1 ? 's' : '');
  });
}
