/* Nobbo · Actions des boutons (objet A) : séance, exercices, projets, bilans, profil, salles. Suite dans actions-amis.js. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Actions ---------- */
function finishSession(s){
  const edited = !!s.editing; // modification d'une séance déjà terminée
  // Séance partagée (direct.js) : invité, je termine avant les autres (l'organisateur l'apprend, la séance redevient la mienne)
  if (s.sp) spLeft(s);
  toastQ.length = 0; // les bulles de la séance ne débordent pas sur le récap
  stopRest();
  // Terminée pendant une pause : elle finit au début de la pause (le temps passé ensuite n'en fait pas partie)
  const op = openPause(s); if (op){ s.end = s.end || op.a; s.pauses = s.pauses.filter(p => p !== op); }
  if (s.pauses && !s.pauses.length) delete s.pauses;
  // Séance oubliée (plus d'une heure sans action) : elle se termine 10 min après la dernière action
  const last = lastActT(s) || s.date, idle = !s.end && Date.now() - last > IDLE_MAX;
  s.done = true; s.end = s.end || (idle ? last + IDLE_TAIL : Date.now()); delete s.editing; delete s.idleAsk; S.activeId = null;
  // Première séance d'un débutant (moi ou un invité) : son niveau et son objectif sont fixés maintenant, avant les moments forts
  if (!edited) s.parts.forEach(p => { const prof = !p.friend && (p.guest ? guests().find(g => g.id === p.guest) : S.profiles.find(x => x.id === p.pid)); if (prof && prof.newbie) calibrate(prof, p); });
  s.parts.forEach(p => p.hl = p.friend ? [] : highlights(p, s.id)); // figés : comparés aux séances d'avant
  if (!edited) duoSnapshot(s);
  // Organisateur d'une séance partagée : la fin est publiée (chacun termine, ou continue seul)
  if (!edited) spEnd(s);
  save(); sendFriendParts();
  if (!edited) defiSessionEnd();
  // Séance modifiée après coup : on enregistre et on revient au récap, sans animation ni fanfare
  if (edited){ sfx.select(); go({name:'recap', id:s.id}); toast('✅ Séance modifiée'); return; }
  go({name:'recap', id:s.id, fresh:true, hlT0:Date.now()});
  if (idle) toast('⏱️ Séance terminée 10 min après ta dernière action');
  // Moments forts révélés un par un : ceux du grimpeur affiché au récap (moi), pas ceux de tout le monde
  const nHl = ((recapWho(s) || {}).hl || []).length;
  LVQ = s.parts.map(q => { const prof = S.profiles.find(x => x.id === q.pid); return prof && levelUpCheck(prof); }).filter(Boolean);
  if (LVQ.length) setTimeout(nextLevelUp, nHl ? HL_T0 + nHl*HL_DT + 1600 : 1600);
  // Belle séance (appli iPhone) : la demande de note d'Apple, après les moments forts et jamais par-dessus un passage de niveau (pages.js)
  if (!LVQ.length && reviewMaybe(s)) setTimeout(reviewAsk, nHl ? HL_T0 + nHl*HL_DT + 2500 : 3000);
  if (!nHl){ s.parts.some(p => !p.relay && total(p) >= p.goal) ? (sfx.goal(), confetti({n:200})) : sfx.max(); return; }
  // Révélation des moments forts un par un, puis feu d'artifice
  // Chaque moment fort, avec son son, reste visible à l'écran pendant qu'il apparaît
  for (let i = 0; i < nHl; i++) setTimeout(() => {
    sfx.hl(i); vibrate(15);
    const el = V.name === 'recap' && document.querySelectorAll('.recap-highlights.reveal .hl')[i];
    if (el) el.scrollIntoView({block:'nearest', behavior:'smooth'});
  }, HL_T0 + i*HL_DT);
  setTimeout(() => { sfx.goal(); confetti({n:200}); }, HL_T0 + nHl*HL_DT);
}
/* Série (appui long sur Flash ou Essai raté) : le mode reste actif et chaque couleur touchée est placée plus tôt dans le temps
   (écart fixe : maintenant, puis −2 min, −4 min… ; « auto » : réparties entre la dernière action et maintenant). Jamais avant la
   dernière action notée avant la série (ni avant le début de la séance) : si l'écart choisi ne tient pas, il se resserre pour que
   tous tiennent, régulièrement espacés. Fin : Réussi, le même mode retouché, un autre mode, ou SERIES_IDLE sans toucher. */
let SERIES = null, SERIES_IDLE = 30000;
// Fin de série : l'écart s'arrête, le mode (Flash ou Essai raté) reste actif comme après un toucher court
function seriesEnd(){ if (!SERIES) return; clearTimeout(SERIES.timer); SERIES = null; if (V.name === 'session') updateFlash(); }
function seriesStart(k, step){
  seriesEnd();
  const s = cur(), part = s.parts[V.tab || 0], last = part.events.reduce((m, e) => Math.max(m, e.t || 0), 0);
  V.fail = k === 'fail'; V.flash = k === 'flash';
  SERIES = {k, step, sid:s.id, tab:V.tab || 0, evs:[], base:Math.max(s.date, last || s.date), timer:null};
  seriesIdle(); updateFlash();
}
function seriesIdle(){ clearTimeout(SERIES.timer); SERIES.timer = setTimeout(seriesEnd, SERIES_IDLE); }
// Heures des essais de la série, recalculées à chaque toucher
function seriesPlace(){
  const now = Date.now(), start = cur().date, n = SERIES.evs.length;
  if (SERIES.step === 'auto') SERIES.evs.forEach((e, i) => { e.t = Math.round(SERIES.base + (now - SERIES.base)*(i + 1)/n); });
  else {
    // Le plus ancien tombe au moins un demi-écart après la dernière action
    const t0 = SERIES.t0 || (SERIES.t0 = now), gap = Math.min(SERIES.step*60000, Math.max(0, t0 - Math.max(start, SERIES.base))/(n - 0.5));
    SERIES.evs.forEach((e, i) => { e.t = Math.round(t0 - i*gap); });
  }
}
/* Actions rapprochées : deux blocs (ou deux flashs, ou deux essais ratés) notés à moins de 10 s d'écart sont espacés après coup de
   S.autoGap secondes (60 par défaut, 0 = jamais ; Réglages → Séances). Le dernier reste à l'heure du toucher, les précédents reculent,
   sans passer avant la dernière action notée avant la rafale ni avant le début de la séance (l'écart se resserre s'il ne tient pas). */
let BURST = null;
const BURST_MS = 10000;
const autoGap = () => S.autoGap == null ? 60 : S.autoGap;
const gapLabel = sec => !sec ? 'jamais' : sec < 60 ? sec + ' s' : Math.floor(sec/60) + ' min' + (sec % 60 ? ' ' + (sec % 60) + ' s' : '');
const burstKey = e => e.k === 'fail' ? 'fail' : e.k === 'bloc' ? (e.fl ? 'flash' : 'bloc') : null;
// Renvoie vrai si l'action a rejoint une rafale (les heures ont été recalculées)
function burstAdd(ev){
  const s = cur(), tab = V.tab || 0, part = s.parts[tab], k = burstKey(ev), gap = autoGap()*1000;
  if (!k || !gap || s.editing){ BURST = null; return false; }
  if (!(BURST && BURST.sid === s.id && BURST.tab === tab && BURST.k === k && ev.t - BURST.at < BURST_MS)){
    const before = part.events.reduce((m, e) => e === ev ? m : Math.max(m, e.t || 0), 0);
    BURST = {sid:s.id, tab, k, evs:[ev], base:Math.max(s.date, before), at:ev.t};
    return false;
  }
  // Une action annulée entre-temps sort de la rafale
  BURST.evs = BURST.evs.filter(e => part.events.includes(e)); BURST.evs.push(ev); BURST.at = ev.t;
  const n = BURST.evs.length, now = ev.t, g = Math.min(gap, Math.max(0, now - BURST.base)/(n - 0.5));
  BURST.evs.forEach((e, i) => { e.t = Math.round(now - (n - 1 - i)*g); });
  return true;
}
// Bloc ajouté d'un toucher (sans style) ou depuis la roue (avec son style, et +10 % si c'est un antistyle)
function addBloc(lv, el, st, g){
  const part = cur().parts[V.tab || 0], fl = !!V.flash;
  const ax = !!(st && partAnti(part).includes(st));
  if (SERIES && (SERIES.sid !== cur().id || SERIES.tab !== (V.tab || 0))) seriesEnd();
  const inSeries = SERIES && ((SERIES.k === 'fail' && V.fail) || (SERIES.k === 'flash' && fl));
  let ev;
  // Essai raté : compté, sans points. Essai raté et Flash restent actifs (plusieurs d'affilée) jusqu'à Réussi, un autre mode
  // ou un changement de page (v177 ; avant, ils ne valaient que pour le bloc suivant)
  const s0 = cur(), gr = g && isGraded(s0) && gradeFi(sysOf(s0), g) != null ? g : null; // séance cotée : la cotation du bloc
  if (gr) lv = gradeLv(sysOf(s0), gr);
  if (V.fail) ev = addEvent({k:'fail', lv, p:0, ...(gr ? {g:gr} : {}), ...(st ? {st} : {})}, el);
  else {
    if (fl) sfx.zap();
    ev = addEvent({k:'bloc', lv, p:gr ? gradePts(sysOf(s0), gr, part.gmax, fl, ax) : ptsIn(cur(), lv, part.max, fl, ax), ...(gr ? {g:gr} : {}), ...(fl ? {fl:true} : {}), ...(st ? {st} : {}), ...(ax ? {ax:true} : {})}, el);
    if (ax) toast(`💪 Antistyle ${styleName(st).toLowerCase()} : +10 %`);
  }
  if (inSeries){ BURST = null; SERIES.evs.push(ev); seriesPlace(); save(); seriesIdle(); updateSession(false); }
  else if (burstAdd(ev)){
    save(); updateSession(false);
    // La première fois : on explique (et où le régler)
    if (!S.gapHint){ S.gapHint = true; save(); toast(`⏱️ Notés coup sur coup : espacés de ${gapLabel(autoGap())} (Réglages → Séances)`); }
  }
}
// J'aime sur un message (onlyLike : le double toucher ne retire jamais un j'aime)
let MSG_TAP = null;
async function likeMessage(id, onlyLike){
  if (onlyLike && NoboSocial.liked('m', id)){ popHeart(id); return; }
  try { const on = await NoboSocial.toggleLike('m', id); refreshThread(); if (on){ sfx.select(); vibrate(15); popHeart(id); } else sfx.tap(); }
  catch(e){ toast('📡 Pas de réseau, réessaie'); }
}
// Deux touchers sur un message : ❤️ (avec le grand cœur) ; s'il a déjà mon ❤️, il est retiré ; un autre émoji de moi devient ❤️
async function doubleTapMsg(id){
  const had = NoboSocial.myMsgReaction(id) === 'heart';
  if (had){ sfx.tap(); vibrate(10); } else { heartBurst(id); sfx.react(0); vibrate(15); }
  const sent = NoboSocial.reactMsg(id, had ? null : 'heart');
  refreshThread(); if (!had) popHeart(id);
  try { await sent; } catch(e){ refreshThread(); toast('📡 Pas de réseau, réessaie'); }
}
function popHeart(id){ const h = document.querySelector(`.msg[data-id="${id}"] .mlike`); if (h) restartAnim(h, 'pop'); }
// Compteur d'un bouton de bloc : par couleur, ou par cotation dans une séance cotée
const cntEl = (ev, fail) => ev.g && isGraded(cur()) ? $('#' + (fail ? 'fcntg' : 'cntg') + COTATIONS[sysOf(cur())].grades.indexOf(ev.g)) : $('#' + (fail ? 'fcnt' : 'cnt') + ev.lv);
function addEvent(ev, btn){
  const s = cur(), part = s.parts[V.tab || 0];
  // Une action pendant la pause : la séance reprend toute seule
  if (openPause(s) && !s.sp){ openPause(s).b = Date.now(); toast('▶️ Séance reprise'); }
  const added = {...ev, t:Date.now()}; part.events.push(added); save();
  // Plus de points affichés (v190) : un bloc, un flash, un essai raté ou du renfo
  floatPts(btn, ev.k === 'fail' ? '✗' : ev.k === 'bloc' ? (ev.fl ? '+1 ⚡' : '+1') : '💪');
  // Moments forts en direct (pas pendant une modification : ils seront recalculés à l'enregistrement)
  const P = pastStats(part.pid, s.id);
  const firstLv = !s.editing && !part.friend && ev.k === 'bloc' && ev.lv >= part.max && !P.lv.has(ev.lv) && blocCount(part, ev.lv) === 1;
  if (s.editing) P.n = 0;
  if (firstLv) toast(ev.g ? `${ev.lv > part.max ? '🔥' : '⭐'} Premier bloc de ce niveau (${ev.g}), ${part.name} !` : `${ev.lv > part.max ? '🔥' : '⭐'} Premier ${lvName(ev.lv)} de ta vie, ${part.name} !`);
  // v190 : plus de record de points ni d'objectif atteint en séance (points cachés) ; le score est révélé au récap
  if (ev.k === 'bloc'){
    const r = btn.getBoundingClientRect(), pos = {x:r.left + r.width/2, y:r.top + r.height/2};
    if (ev.lv > part.max){ sfx.project(); vibrate([30,40,60]); confetti({...pos, n:90, power:.9}); if (!firstLv) toast('🔥 Projet validé !'); }
    // Confettis seulement pour les vrais moments (v193, design) : un bloc à son niveau a son son et sa vibration, pas de pluie
    else if (ev.lv === part.max){ sfx.max(); vibrate(40); }
    else { sfx.bloc(ev.lv); vibrate(20); }
  } else if (ev.sec != null){
    sfx.max(); vibrate(30); // fin de chrono
  } else if (ev.k === 'fail'){
    sfx.fail(); vibrate(15); restartAnim(btn, 'hit');
    const f = cntEl(ev, true); if (f){ f.hidden = false; restartAnim(f, 'bump'); }
  } else {
    ev.k === 'push' ? sfx.push() : sfx.pull(); vibrate(10);
  }
  if (ev.k === 'hang' && rfPlain(ev) && !s.editing){
    const old = Math.max(P.hang[ev.mm] || 0, ...part.events.slice(0, -1).filter(e => e.k === 'hang' && rfPlain(e) && e.mm === ev.mm).map(e => e.sec));
    if (P.hang[ev.mm] && ev.sec > old){ toast(`⏱️ Record sur ${ev.mm} mm : ${fmtSec(ev.sec)} !`); setTimeout(sfx.record, 450); }
  }
  if (ev.k === 'bar' && rfPlain(ev) && !s.editing){
    const old = Math.max(P.bar || 0, ...part.events.slice(0, -1).filter(e => e.k === 'bar' && rfPlain(e)).map(e => e.sec));
    if (P.bar && ev.sec > old){ toast(`✋ Record à la barre : ${fmtSec(ev.sec)} !`); setTimeout(sfx.record, 450); }
  }
  updateSession();
  if (ev.k === 'bloc'){ restartAnim(btn, 'hit'); const c = cntEl(ev, false); if (c) restartAnim(c, 'bump'); }
  return added;
}

const A = {
  resetDemo(){ if (!IS_DEMO) return; confirmSheet('Recommencer l’aperçu ?', 'Les données fictives reviendront à leur état de départ.', 'Recommencer', '', () => { localStorage.removeItem(KEY); location.reload(); }); },
  home(){ sfx.tap(); go({name:'home'}); },
  badgesAll(){
    sfx.tap(); BADGES_ALL = !BADGES_ALL;
    try { localStorage.setItem('nobo.badgesAll', BADGES_ALL ? '1' : '0'); } catch(e){}
    const y = appY(); render(); scrollApp(y);
  },
  mute(el){
    S.muted = !S.muted; save(); if (!S.muted) sfx.select();
    if (!el.classList.contains('tgl')) return render();
    // interrupteur des réglages : on anime le bouton au lieu de redessiner la page
    el.classList.toggle('on', !S.muted); el.setAttribute('aria-checked', String(!S.muted));
    el.closest('.srow').querySelector('.ri').innerHTML = S.muted ? sym("🔇") : sym("🔊");
  },
  setWall(el){ S.wall = el.dataset.v || null; if (!S.wall) delete S.wall; save(); applyTheme(); sfx.select(); const y = appY(); render(); scrollApp(y); },
  setWallK(el){ S.wallK = el.dataset.v; save(); applyTheme(); sfx.tap(); const y = appY(); render(); scrollApp(y); },
  // Réglages → Séances : écart des actions rapprochées (0 = jamais, 60, 120, 180, ou personnalisé)
  setGap(el){ S.autoGap = +el.dataset.v; save(); sfx.select(); const y = appY(); render(); scrollApp(y); },
  gapCustom(){ sfx.tap(); gapSheet(); },
  gapSave(){
    const m = Math.round(+($('#gapm') || {}).value || 0), sec = Math.round(+($('#gaps') || {}).value || 0), v = m*60 + sec;
    if (!(v >= 5 && v <= 1800) || m < 0 || sec < 0 || sec > 59){ toast('Entre 5 s et 30 min'); return; }
    S.autoGap = v; save(); closeSheet(); sfx.select(); toast(`⏱️ Actions rapprochées espacées de ${gapLabel(v)}`); const y = appY(); render(); scrollApp(y);
  },
  // Bleu nuit = thème sombre + S.darkTone 'blue' (v193)
  setTheme(el){ const v = el.dataset.v; S.theme = v === 'blue' ? 'dark' : v; S.darkTone = v === 'blue' ? 'blue' : ''; save(); applyTheme(); sfx.select(); render(); },
  setBrand(el){ S.brand = el.dataset.v || undefined; save(); applyTheme(); sfx.select(); render(); },
  glass(){ S.glass = S.glass === false ? undefined : false; save(); applyTheme(); sfx.select(); render(); },
  // Apple Santé (notifs.js) : la fenêtre d'autorisation de Santé ne s'affiche qu'une fois ; ensuite on explique où l'autoriser
  async healthToggle(){
    const N = santeNative(); if (!N) return; sfx.tap();
    const h = healthPrefs(), y = appY();
    if (h.on){ healthKeep({...h, on:false}); toast('Plus rien n’est envoyé à Santé (les séances déjà dedans y restent)'); render(); scrollApp(y); return; }
    let r; try { r = await N.ask(); } catch(e){ r = {on:false}; }
    if (!r || !r.on){ toast(r && r.why === 'indispo' ? 'Santé n’est pas disponible sur cet appareil' : 'Autorise Nobbo dans l’app Santé : ton profil → Apps → Nobbo'); return; }
    healthKeep({...h, on:true, since:Date.now()}); sfx.ok(); toast('❤️ Tes prochaines séances iront dans Santé'); render(); scrollApp(y);
  },
  // Depuis la carte de l'accueil : activer, et les séances passées avec (c'est ce que la carte propose)
  async healthCardOn(){
    await A.healthToggle(); if (!healthOn()) return;
    const n = await healthSync(true); if (n) toast(`❤️ ${plural(n, 'séance')} ajoutée${n > 1 ? 's' : ''} à Santé`); render();
  },
  healthCardHide(){ sfx.tap(); try { localStorage.setItem('nobo.health.card', '1'); } catch(e){} render(); },
  async healthPast(el){
    if (el.disabled) return; el.disabled = true; sfx.tap();
    const n = await healthSync(true), y = appY();
    toast(n ? `❤️ ${plural(n, 'séance')} ajoutée${n > 1 ? 's' : ''} à Santé` : 'Rien n’a pu être ajouté, réessaie'); render(); scrollApp(y);
  },
  new(){
    sfx.tap();
    if (!meP()){ toast('Crée d’abord ton profil pour enregistrer tes grimpes'); openNewProfile(true); return; }
    go({name:'setup', title:dayTitle(Date.now()), sel:[meP().id]});
  },
  resume(){ sfx.tap(); go({name:'session', tab:0}); },
  toggleSel(el){
    const id = el.dataset.id, i = V.sel.indexOf(id);
    i >= 0 ? V.sel.splice(i,1) : V.sel.push(id);
    i >= 0 ? sfx.tap() : sfx.select(); render();
  },
  start(){
    if (!meP()){ openNewProfile(true); return; }
    if (!V.sel.includes(meP().id)) V.sel.unshift(meP().id); // on ne grimpe pas sans son profil
    if (V.gym) S.lastGym = V.gym;
    const s = {id:uid(), title:(V.title || '').trim() || dayTitle(Date.now()), date:Date.now(), done:false, ...(V.gym ? {gym:V.gym, gymN:gymName(V.gym)} : {}), ...(V.plan ? {plan:V.plan} : {}),
      parts:V.sel.map(id => {
        if (id.startsWith('f:')){ // ami : sa partie sera envoyée dans son compte à la fin
          const a = NoboSocial.account(id.slice(2)); if (!a) return null;
          return {pid:id, friend:a.id, name:a.name, emoji:'', av:a.avatar || 'gobi', color:a.color, max:a.max != null ? a.max : 3, goal:friendGoal(a), gv:4, events:[]};
        }
        const g = guests().find(x => x.id === id); if (g) return guestPart(g);
        const p = S.profiles.find(x => x.id === id); if (!p) return null;
        return {pid:p.id, name:p.name, emoji:p.emoji, av:p.av || 'gobi', color:p.color, max:p.max, goal:goalOf(p), gv:4, events:[]}; }).filter(Boolean)};
    // Cotation choisie (cotations.js) : chaque grimpeur part de sa cotation max dans ce système, sa bande de couleur sert aux stats
    if (V.sys && V.sys !== 'couleurs'){
      s.sys = V.sys;
      s.parts.forEach(p => { const prof = S.profiles.find(x => x.id === p.pid); setPartGmax(s, p, prof ? profGmax(prof, s.sys) : defaultGmax(s.sys, p.max)); });
    }
    S.sessions.push(s); S.activeId = s.id; save(); sendFriendParts(); // invitations aux amis
    sfx.start(); go({name:'session', tab:0});
  },
  tab(el){ sfx.tap(); V.tab = +el.dataset.i; V.mm = null; V.feedAll = false; render(); },
  regular(){ seriesEnd(); V.flash = false; V.fail = false; sfx.tap(); updateFlash(); },
  // Flash et Essai raté restent actifs : les retoucher ne les coupe pas (habitude de les toucher avant chaque bloc), Réussi les coupe
  flash(){ seriesEnd(); V.flash = true; V.fail = false; sfx.zap(); vibrate(10); updateFlash(); },
  fail(){ seriesEnd(); V.fail = true; V.flash = false; sfx.tap(); vibrate(10); updateFlash(); },
  // Série choisie dans la fenêtre de l'appui long (fiches.js, seriesSheet)
  seriesPick(el){ closeSheet(); sfx.select(); vibrate(10); seriesStart(el.dataset.k, el.dataset.v === 'auto' ? 'auto' : +el.dataset.v); },
  bloc(el){ addBloc(+el.dataset.lv, el, null, el.dataset.g); },
  wheelPick(el){ const W = WHEEL; closeWheel(); if (W) addBloc(W.lv, W.btn, el.dataset.st, W.g); },
  allGrades(){ sfx.tap(); V.allG = !V.allG; const y = appY(); render(); scrollApp(y); },
  gmaxOpen(){ sfx.tap(); gmaxSheet(); },
  gmaxPick(el){
    const s = cur(), part = s.parts[V.tab || 0], g = el.dataset.g; if (!part) return;
    setPartGmax(s, part, g);
    const prof = S.profiles.find(x => x.id === part.pid);
    if (prof){ prof.gmax = {...(prof.gmax || {}), [sysOf(s)]:g}; } // retenue pour les prochaines séances dans ce système
    save(); closeSheet(); sfx.select(); render();
  },
  wheelClose(){ closeWheel(); },
  pAnti(el){
    const id = el.dataset.v, a = draft.anti || [];
    if (!a.includes(id) && a.length >= ANTI_MAX){ toast(`${ANTI_MAX} antistyles au plus`); return; }
    draft.anti = a.includes(id) ? a.filter(x => x !== id) : [...a, id]; sfx.tap(); refreshProfileSheet();
  },
  push(el){ const n = +el.dataset.n; addEvent({k:'push', n, p:n*PTS.push}, el); },
  mode(el){
    V.mode = el.dataset.m; V.flash = false; V.fail = false;
    V.mode === 'renfo' ? sfx.select() : sfx.tap();
    // Page entièrement redessinée : en haut tout de suite (un défilement animé laissait l'iPhone afficher un grand vide le temps de peindre)
    render(); scrollApp(0);
  },
  edge(el){
    V.mm = +el.dataset.mm; sfx.tap();
    const prof = S.profiles.find(p => p.id === cur().parts[V.tab || 0].pid);
    if (prof){ prof.mm = V.mm; save(); } // retenue pour la prochaine fois
    document.querySelectorAll('.edge').forEach(b => b.classList.toggle('on', b === el));
  },
  // Renfo réglable (v196) : tractions et suspension avec le réglage du grimpeur (barre ou réglette, taille, doigts, lest)
  rfPull(el){ const n = +el.dataset.n, m = rfMove(cur().parts[V.tab || 0], 'pull'); addEvent({...m, n, p:Math.round(n*(m.k === 'edge' ? EDGE_PULL[m.mm] : PTS.pull)*rfK(m))}, el); },
  rfHang(el){
    const m = rfMove(cur().parts[V.tab || 0], 'hang'), pps = (m.k === 'hang' ? EDGE_HANG[m.mm] : PTS.bar)*rfK(m);
    openChrono({label:`${sym(m.k === 'bar' ? '✋' : '⏱️')} Suspension · ${esc(rfText(m))}`, pps, btn:el, make:sec => ({...m, sec, p:Math.round(sec*pps)})});
  },
  dip(el){ const n = +el.dataset.n, kg = rfOf(cur().parts[V.tab || 0]).dkg, m = {k:'dip', ...(kg > 0 ? {kg} : {})}; addEvent({...m, n, p:Math.round(n*PTS.dip*rfK(m))}, el); },
  // Un réglage touché : sur la partie du grimpeur, et retenu dans son profil s'il est sur ce téléphone
  rfSet(el){ rfPut(el.dataset.k, el.dataset.k === 'g' ? (el.dataset.v === 'edge' ? 'edge' : 'bar') : +el.dataset.v); },
  rfKg(el){ sfx.tap(); rfKgSheet(el.dataset.k === 'dkg' ? 'dkg' : 'kg'); },
  rfKgSave(el){ const v = Math.round(parseFloat(String(($('#rfkg') || {}).value || '').replace(',', '.'))*2)/2;
    if (!(v >= 0 && v <= 150)){ toast('Entre 0 et 150 kg'); return; } closeSheet(); rfPut(el.dataset.k, v); },
  cxRep(el){
    const x = S.exercises.find(x => x.id === el.dataset.id), n = +el.dataset.n;
    addEvent({k:'cx', xid:x.id, name:x.name, emoji:x.emoji, n, p:n*x.pts}, el);
  },
  cxChrono(el){
    const x = S.exercises.find(x => x.id === el.dataset.id);
    openChrono({label:`${sym(x.emoji)} ${esc(x.name)}`, pps:x.pts, btn:el, make:sec => ({k:'cx', xid:x.id, name:x.name, emoji:x.emoji, sec, p:Math.round(sec*x.pts)})});
  },
  chStop(){ stopChrono(); },
  chCancel(){ sfx.undo(); closeChrono(); },
  newEx(){ sfx.tap(); draftEx = {id:null, name:'', emoji:'🧘', unit:'rep', pts:5}; exSheet(); },
  editEx(el){ sfx.tap(); draftEx = {...S.exercises.find(x => x.id === el.dataset.id)}; exSheet(); },
  xEmoji(el){ draftEx.emoji = el.dataset.v; sfx.tap(); refreshSheet(exSheet); },
  xUnit(el){ draftEx.unit = el.dataset.v; sfx.select(); refreshSheet(exSheet); },
  xSave(){
    const x = {...draftEx, name:draftEx.name.trim()};
    if (!x.name) return;
    if (x.id) S.exercises = S.exercises.map(e => e.id === x.id ? x : e);
    else { x.id = uid(); S.exercises.push(x); }
    save(); closeSheet(); sfx.select(); render();
  },
  xDelete(){
    const x = draftEx;
    const at = S.exercises.findIndex(e => e.id === x.id); if (at < 0) return;
    S.exercises.splice(at, 1); tomb(x.id); save(); closeSheet(); sfx.undo(); render();
    undoable(`🗑️ « ${x.name} » supprimé`, () => { untomb(x.id); S.exercises.splice(Math.min(at, S.exercises.length), 0, x); save(); render(); });
  },
  // Réglages : rappel de flamme (samedi) et bilan du dimanche, gardés dans S.nudge (synchronisé) et publiés pour le serveur
  nudgeAt(el){ const p = nudgePrefs(); S.nudge = {...p, recapAt:el.dataset.v === 'lun' ? 'lun' : 'dim'}; save(); nudgeSoon(500); sfx.tap(); render(); },
  notifPrefs(){ sfx.tap(); notifSheet(); },
  notifCat(el){
    const k = el.dataset.v, off = notifOff();
    S.notifOff = off.includes(k) ? off.filter(x => x !== k) : [...off, k]; save(); notifSync(); sfx.tap();
    refreshSheet(notifSheet);
  },
  nudgeToggle(el){ const k = el.dataset.v, p = nudgePrefs(); S.nudge = {...p, [k]:p[k] === false}; save(); nudgeSoon(500); sfx.tap(); render(); },
  // « Ton année d'escalade » (carte de décembre) et conseil de récupération
  yearOpen(el){ sfx.tap(); S.yearSeen = {...(S.yearSeen || {}), [el.dataset.y]:true}; save(); openWrapped(meP().id, 'year', +el.dataset.v); render(); },
  yearHide(el){ sfx.tap(); S.yearSeen = {...(S.yearSeen || {}), [el.dataset.y]:true}; save(); render(); },
  loadHide(){ sfx.tap(); try { localStorage.setItem('nobo.load', new Date().toDateString()); } catch(e){} render(); },
  // Visite guidée (fiches.js)
  tourNext(){ sfx.tap(); if (!TOUR) return; if (TOUR.i < TOUR.steps.length - 1){ TOUR.i++; tourShow(); } else { sfx.ok(); tourEnd(); } },
  tourSkip(){ sfx.tap(); tourEnd(); },
  tourAgain(){ sfx.tap(); S.tour = {}; TOUR_AGAIN = true; save(); go({name:'home'}); },
  // Bulle « Annuler » d'une suppression (undoable, base.js)
  undoLast(){ if (UNDO){ sfx.tap(); UNDO.cancel(); } },
  undo(){ const part = cur().parts[V.tab || 0]; if (!part.events.length) return; part.events.pop(); save(); sfx.undo(); vibrate(15); updateSession(); },
  finish(){
    sfx.tap();
    const s = cur(), empty = s.parts.every(p => !p.events.length);
    // Invité d'une séance partagée : je ne termine que pour moi (rien noté = je la quitte)
    if (s.sp){
      confirmSheet(empty ? 'Quitter la séance ?' : 'Terminer ta séance ?', empty ? `Tu n’as rien noté. La séance de ${esc(s.from || 'ton ami')} continue pour les autres.` : 'Elle s’arrête pour toi et passe au récapitulatif. Elle continue pour les autres.',
        empty ? 'Quitter' : 'Terminer', empty ? 'red' : 'gold', () => empty ? spQuit(s) : finishSession(s));
      return;
    }
    if (empty){
      confirmSheet('Séance vide', s.editing ? 'Toutes les actions ont été supprimées. On supprime la séance ?' : "Rien n'a été ajouté. On abandonne cette séance ?",
        s.editing ? 'Supprimer' : 'Abandonner', 'red', () => {
        spDrop(s.id); S.sessions = S.sessions.filter(x => x.id !== s.id); tomb(s.id); S.activeId = null; save(); go({name:'home'});
      });
      return;
    }
    if (s.editing) return finishSession(s); // pas de confirmation pour enregistrer une modification
    if (finFriends(s).length){ FIN_STAY = []; return finishSheet(s); }
    confirmSheet('Terminer la séance ?', 'Bravo pour la grimpe ! On passe au récapitulatif.', 'Terminer', 'gold', () => finishSession(s));
  },
  finStay(el){ const i = +el.dataset.i; FIN_STAY = el.dataset.v === '1' ? [...new Set([...FIN_STAY, i])] : FIN_STAY.filter(x => x !== i); sfx.tap(); refreshSheet(() => finishSheet(cur())); },
  // Ceux qui continuent : leur partie s'arrête à mon départ et leur est envoyée tout de suite, en relais (sendFriendParts)
  finishGo(){
    const s = cur(); if (!s) return;
    const now = Date.now(); FIN_STAY.forEach(i => { const p = s.parts[i]; if (p && p.friend){ p.relay = true; p.to = now; } }); FIN_STAY = [];
    closeSheet(); finishSession(s);
  },
  // Pause : le chrono s'arrête, le temps ne compte pas dans la durée ; les amis voient « en pause »
  pauseToggle(){
    const s = cur(); if (!s || s.editing || s.sp) return;
    const p = openPause(s);
    if (p){ p.b = Date.now(); sfx.select(); toast('▶️ Séance reprise'); }
    else { stopRest(); (s.pauses = s.pauses || []).push({a:Date.now()}); sfx.tap(); toast('⏸️ Séance en pause : le temps ne compte plus'); }
    save(); const y = appY(); render(); scrollApp(y);
  },
  pauseEnd(){ closeSheet(); const s = cur(); if (s) finishSession(s); },
  idleStay(){ closeSheet(); sfx.tap(); },
  pauseResume(){ closeSheet(); A.pauseToggle(); },
  // Séance en cours abandonnée : retirée tout de suite, bulle « Annuler » ; à sa fermeture, invitations aux amis retirées
  // Abandonner : un toucher de travers est vite arrivé, d'où la confirmation (puis la bulle « Annuler » quand même)
  abandon(){
    const s = cur(); if (!s || s.editing || s.sp) return; sfx.tap();
    confirmSheet('Abandonner la séance ?', 'Elle ne sera pas enregistrée' + (s.parts.some(p => p.friend) ? ', ni envoyée à tes amis.' : '.'), 'Abandonner', 'red', () => A.abandonNow());
  },
  abandonNow(){
    const s = cur(); if (!s || s.editing || s.sp) return;
    seriesEnd(); BURST = null; stopRest();
    S.sessions = S.sessions.filter(x => x !== s); tomb(s.id); S.activeId = null; save(); sfx.undo(); go({name:'home'});
    undoable('🗑️ Séance abandonnée', () => { untomb(s.id); S.sessions.push(s); S.sessions.sort((a, b) => a.date - b.date); S.activeId = s.id; save(); go({name:'session', tab:0}); },
      async () => { spDrop(s.id); for (const p of s.parts) if (p.friend) await NoboSocial.cancelInvite(s.id, p.friend).catch(() => {}); });
  },
  editSession(el){
    const id = el.dataset.id;
    if (S.activeId && S.activeId !== id){ sfx.undo(); toast("Termine d'abord la séance en cours"); return; }
    const s = S.sessions.find(x => x.id === id);
    s.done = false; s.editing = true; S.activeId = id; save();
    sfx.select(); go({name:'session', tab:0});
  },
  evMenu(el){
    const part = cur().parts[V.tab || 0], i = +el.dataset.i, e = part.events[i];
    if (!e) return;
    part.events.splice(i, 1); save(); sfx.undo(); vibrate(15); updateSession();
    undoable('🗑️ Action supprimée', () => { part.events.splice(Math.min(i, part.events.length), 0, e); save(); sfx.tap(); if (V.name === 'session') updateSession(); });
  },
  setFeedMode(el){ S.feedMode = el.dataset.v === 'avance' ? 'avance' : 'reduit'; save(); sfx.tap(); const y = appY(); render(); scrollApp(y); },
  showMore(el){ sfx.tap(); const k = el.dataset.k, y = appY(); V.more = {...(V.more || {}), [k]:pageN(k) + PAGE_N}; render(); scrollApp(y); },
  feedAll(){ sfx.tap(); V.feedAll = !V.feedAll; renderFeed(spRoPart(cur()) || cur().parts[V.tab || 0]); },
  openRecap(el){ sfx.tap(); go({name:'recap', id:el.dataset.id}); if (el.dataset.c) setTimeout(() => { const c = $('#comments'); if (c) c.scrollIntoView({block:'start'}); }, 50); },
  delSession(el){
    const s = S.sessions.find(x => x.id === el.dataset.id); if (!s) return;
    S.sessions = S.sessions.filter(x => x !== s); tomb(s.id); save(); sfx.undo(); go({name:'home'});
    undoable('🗑️ Séance supprimée', () => { untomb(s.id); S.sessions.push(s); S.sessions.sort((a, b) => a.date - b.date); save(); go({name:'recap', id:s.id}); });
  },
  closeSheet(){ sfx.tap(); closeSheet(); },
  share(el){
    sfx.select();
    const prev = SH || {};
    SH = {sid:el.dataset.id, i:0, fmt:prev.fmt || 'story', theme:prev.theme || 'nuit', vis:prev.vis || 'ring'};
    shareSheet(); buildShare();
  },
  shWho(el){ sfx.tap(); SH.i = +el.dataset.i; SH.url = null; refreshShare(); },
  shFmt(el){ sfx.tap(); SH.fmt = el.dataset.v; SH.url = null; refreshShare(); },
  shVis(el){ sfx.tap(); SH.vis = el.dataset.v; refreshShare(); },
  shTheme(el){ sfx.tap(); SH.theme = el.dataset.v; refreshShare(); },
  shGo(){ shareGo(); },
  // Carte de grimpeur
  openCard(){ if (!meP()) return; sfx.select(); CARD = {}; cardSheet(); buildCard(); },
  cardPick(el){
    const p = meP(), id = el.dataset.v; if (!p || !CARD) return;
    let ids = cardBadges(p, profileStats(partsOf(p.id))).map(b => b.f.id);
    if (ids.includes(id)) ids = ids.filter(x => x !== id);
    else if (ids.length >= CARD_MAX){ sfx.undo(); toast(`${CARD_MAX} badges au maximum : retires-en un d'abord`); return; }
    else ids.push(id);
    sfx.tap(); p.card = ids; save(); refreshSheet(cardSheet); buildCard();
  },
  cardGo(){ cardGo(); },
  cardSave(){ cardSave(); },
  // Montée de niveau
  lvYes(el){
    const p = S.profiles.find(x => x.id === el.dataset.id), up = +el.dataset.up;
    p.max = up; p.levelAt = Date.now(); p.levels = [...(p.levels || []), {lv:up, d:Date.now()}]; delete p.skipLv;
    save(); closeSheet(); sfx.goal(); vibrate([40, 60, 40, 60, 120]);
    confetti({n:220, colors:[LEVELS[up].c, '#FFC800', '#fff']}); toast(`⬆️ ${p.name} passe ${lvName(up)} !`);
    if (V.name !== 'session') render();
    setTimeout(nextLevelUp, 1400);
  },
  lvNo(el){
    const p = S.profiles.find(x => x.id === el.dataset.id);
    p.skipLv = +el.dataset.up; p.skipN = partsOf(p.id).length; save();
    closeSheet(); sfx.tap(); setTimeout(nextLevelUp, 300);
  },
  // Objectif automatique (fiche profil)
  // Carnet de projets
  prjNew(el){
    sfx.tap();
    const prof = S.profiles.find(x => x.id === el.dataset.pid);
    draftPrj = {id:null, pid:el.dataset.pid, lv:Math.min(6, (prof ? prof.max : 3) + 1), name:'', photo:null, notes:''};
    prjSheet();
  },
  prjOpen(el){ sfx.tap(); prjView(el.dataset.id); },
  prjEdit(el){ sfx.tap(); const pr = S.projects.find(x => x.id === el.dataset.id); draftPrj = {...pr, photo:prjPhoto(pr)}; prjSheet(); },
  prjLv(el){ draftPrj.lv = +el.dataset.v; sfx.select(); refreshSheet(prjSheet); },
  prjSave(){
    const {photo, ...x} = {...draftPrj, name:draftPrj.name.trim()};
    if (!x.name) return;
    if (!x.id){ x.id = uid(); x.created = Date.now(); }
    if (photo && photo !== PRJ_PH[x.id]) setPrjPhoto(x, photo); // photo nouvelle ou changée
    if (draftPrj.id) S.projects = S.projects.map(p => p.id === x.id ? x : p);
    else S.projects.push(x);
    save(); closeSheet(); sfx.select(); toast(x.created && !draftPrj.id ? '📒 Projet ajouté au carnet' : '📒 Projet enregistré');
    render();
  },
  prjDelete(){
    const x = draftPrj;
    const at = S.projects.findIndex(p => p.id === x.id); if (at < 0) return;
    S.projects.splice(at, 1); tomb(x.id); save(); closeSheet(); sfx.undo(); render();
    // La photo du projet n'est effacée qu'à la fermeture de la bulle
    undoable(`🗑️ « ${x.name} » supprimé`, () => { untomb(x.id); S.projects.splice(Math.min(at, S.projects.length), 0, x); save(); render(); }, () => delPrjPhoto(x.id));
  },
  prjFail(el){
    const pr = S.projects.find(x => x.id === el.dataset.id); closeSheet();
    addEvent({k:'fail', lv:pr.lv, p:0, prj:pr.id}, $(`[data-a=prjOpen][data-id="${pr.id}"]`) || el);
    render();
  },
  prjWin(el){
    const pr = S.projects.find(x => x.id === el.dataset.id), part = cur().parts[V.tab || 0], chip = $(`[data-a=prjOpen][data-id="${pr.id}"]`);
    closeSheet();
    addEvent({k:'bloc', lv:pr.lv, p:ptsIn(cur(), pr.lv, part.max, false), prj:pr.id}, chip || el);
    setTimeout(() => { sfx.goal(); confetti({n:200}); setTimeout(() => confetti({x:innerWidth*.2, n:80}), 250); setTimeout(() => confetti({x:innerWidth*.8, n:80}), 400); }, 350);
    toast(`📒 Projet réussi : ${pr.name} !`);
    render();
  },
  // Onglets de mon profil (v195) : Profil · Mes bilans · Mes progrès
  pTab(el){ sfx.tap(); V.ptab = el.dataset.v; if (V.ptab === 'bilan'){ V.per = V.per || 'week'; V.off = V.off || 0; } render(); scrollApp(0); },
  openBilan(el){ sfx.tap(); go({name:'bilan', id:el.dataset.id, per:'week', off:0}); },
  openAllTime(){ sfx.tap(); go({name:'alltime', id:S.me}); },
  bPer(el){ sfx.tap(); V.per = el.dataset.v; V.off = 0; render(); },
  bNav(el){ sfx.tap(); V.off = Math.max(0, (V.off || 0) + +el.dataset.d); render(); },
  wrOpen(el){ sfx.start(); openWrapped(el.dataset.id, V.per || 'week', V.off || 0); },
  wrClose(){ sfx.tap(); closeWrapped(); },
  wrNext(){ if (WR && !WR.slides[WR.i].last) showSlide(WR.i + 1); },
  wrPrev(){ if (WR) showSlide(WR.i - 1); },
  wrReplay(){ if (WR) showSlide(0); },
  wrShare(el){ wrShare(el.dataset.f); },
  restMenu(){ sfx.tap(); restSheet(); },
  noteMenu(){ sfx.tap(); noteSheet(); },
  mood(el){
    const box = el.closest('.note'), s = S.sessions.find(x => x.id === box.dataset.sid), p = s.parts[+box.dataset.i], m = +el.dataset.m;
    p.note = {...(p.note || {}), mood:p.note && p.note.mood === m ? 0 : m}; save();
    box.querySelectorAll('.moods button').forEach(b => { const selected=+b.dataset.m === p.note.mood; b.classList.toggle('on',selected); b.setAttribute('aria-pressed',String(selected)); });
    p.note.mood ? sfx.select() : sfx.tap();
    const pill = $('[data-a=noteMenu]'); if (pill) pill.innerHTML = (p.note.mood ? moodFace(p.note.mood, true) : ui('note')) + ' Ressenti';
  },
  restStart(el){ closeSheet(); sfx.select(); startRest(+el.dataset.s); },
  restAdd(){ if (!REST) return; sfx.tap(); REST.end += 30000; REST.dur += 30000; REST.last = null; restTick(); },
  restStop(){ sfx.undo(); stopRest(); },
  exportData(){ exportData(); },
  exportCsv(){ sfx.tap(); exportCsv(); },
  importData(){ $('#impfile').click(); },
  confirmOk(){ closeSheet(); confirmSheet.cb && confirmSheet.cb(); },
  newProfile(){ openNewProfile(false); },
  openProfile(el){ sfx.tap(); closeSheet(); go({name:'profile', id:el.dataset.id}); },
  nav(el){ sfx.tap(); const v = el.dataset.v; go(v === 'friends' ? {name:'friends'} : v === 'progress' ? (meP() ? {name:'profile', id:meP().id, ptab:'prog'} : {name:'profiles'}) : v === 'guide' ? {name:'guide', tab:(V.name === 'guide' && V.tab) || 'secu'} : v === 'profiles' && meP() ? {name:'profile', id:meP().id} : {name:v}); },
  openGuide(el){ sfx.tap(); if ($('#ov')) closeSheet(); go({name:'guide', tab:el.dataset.v}); },
  gTab(el){
    // Premier lancement : pas de vocabulaire tant que les règles de sécurité n'ont pas été lues jusqu'en bas
    if (V.onboard && !V.secuRead && el.dataset.v !== 'secu'){ sfx.undo(); toast("🛡️ Lis d'abord les règles de sécurité jusqu'en bas"); return; }
    sfx.tap(); V.tab = el.dataset.v; render(); scrollApp(0);
  },
  onboardNext(){
    if ((V.tab || 'secu') === 'secu'){ if (!V.secuRead) return; sfx.select(); V.tab = 'vocab'; render(); scrollApp(0); return; }
    S.onboarded = true; save(); sfx.start(); go({name:'home'}); askProfile();
  },
  editProfile(el){ sfx.tap(); draft = {...S.profiles.find(p => p.id === el.dataset.id)}; draft.av = draft.av || 'gobi'; profileSheet(); },
  pAv(el){
    const [d, redraw] = avEdit(), [k, v] = el.dataset.v.split(':'), a = AvatarKit.parse(d.av);
    if (k === 'char' && v !== a.char){
      if (a.char === 'humain') d._hair = a.hair; // coiffure d'humain gardée pour le retour
      a.char = v; a.hair = v === 'humain' ? d._hair || 'short' : '';
    }
    else if (k === 'hair' || k === 'acc') a[k] = v;
    else a[k] = +v; // skin, hcol
    // Une peau qui se confondrait avec les cheveux les fait passer au brun
    d.av = AvatarKit.key(AvatarKit.fitHair(a)); k === 'acc' ? sfx.select() : sfx.tap(); redraw();
  },
  sysPick(el){ sfx.tap(); V.sys = el.dataset.v; S.lastSys = V.sys; save(); const y = appY(); render(); scrollApp(y); },
  gymPick(el){ sfx.tap(); V.gym = V.gym === el.dataset.id ? null : el.dataset.id; render(); },
  gymQuick(el){ sfx.select(); V.gym = addGym(el.dataset.v); save(); render(); },
  setLiveTheme(el){ S.liveTheme = el.dataset.v; save(); sfx.tap(); actvSoon(0); const y = appY(); render(); scrollApp(y); },
  // Cartes de salle (notifs.js)
  gcardsOpen(){ sfx.tap(); gcardsSheet(); },
  gcardAdd(){ sfx.tap(); GCARD_DRAFT = {name:gcardNameGuess(), code:'', fmt:'', mode:null}; gcardEditSheet(); },
  gcardMode(el){ sfx.tap(); const nm = $('#cardname'); if (nm) GCARD_DRAFT.name = nm.value; gcardScanStop(); Object.assign(GCARD_DRAFT, {mode:el.dataset.v || null, msg:''}); gcardEditSheet(); },
  gcardTyped(){
    const code = (($('#cardcode') || {}).value || '').replace(/\s+/g, '').slice(0, 60);
    if (!code){ sfx.undo(); toast('Tape le numéro de ta carte'); return; }
    const nm = $('#cardname'); if (nm) GCARD_DRAFT.name = nm.value;
    Object.assign(GCARD_DRAFT, {code, fmt:'CODE128', typed:code, mode:null}); sfx.select(); gcardEditSheet();
  },
  gcardFmt(el){ sfx.tap(); const nm = $('#cardname'); if (nm) GCARD_DRAFT.name = nm.value; GCARD_DRAFT.fmt = el.dataset.v; gcardEditSheet(); },
  gcardRedo(){ sfx.tap(); const nm = $('#cardname'); if (nm) GCARD_DRAFT.name = nm.value; Object.assign(GCARD_DRAFT, {code:'', fmt:'', mode:null}); gcardEditSheet(); },
  gcardSave(){
    const name = (($('#cardname') || {}).value || '').trim().slice(0, 40) || 'Ma salle', d = GCARD_DRAFT;
    if (!d || !d.code) return;
    (S.cards = S.cards || []).push({id:'card' + uid(), name, code:d.code, fmt:d.fmt || 'CODE128'}); save(); sfx.ok();
    GCARD_DRAFT = null; gcardsSheet(); toast('✅ Carte enregistrée'); if (V.name !== 'session') render();
  },
  gcardDel(el){
    const c = gymCards().find(x => x.id === el.dataset.id); if (!c) return;
    const at = S.cards.indexOf(c); tomb(c.id); S.cards = S.cards.filter(x => x !== c); save(); sfx.undo(); gcardsSheet(); render();
    undoable('🗑️ Carte retirée', () => { untomb(c.id); S.cards.splice(Math.min(at, S.cards.length), 0, c); save(); render(); if ($('.cardlist')) gcardsSheet(); }, () => arriveSync());
  },
  // Apple Cartes : pass signé par la fonction « pass », ouvert par le module natif (fenêtre « Ajouter » d'iOS)
  async gcardWallet(el){
    const c = gymCards().find(x => x.id === el.dataset.id), N = gcardNative(); if (!c || !N) return;
    el.disabled = true; sfx.tap();
    try { const r = await NoboSync.call('pass', {id:c.id, name:c.name, code:c.code, fmt:walletFmt(c.fmt), who:(meP() || {}).name || '', plan:gcardPlanPass(c)}); await N.addPass({pass:r.pass});
      // Ajoutée : Nobbo la tiendra à jour (formule, prénom) sans rien demander
      if (!c.wallet){ c.wallet = true; save(); }
      try { const sent = JSON.parse(localStorage.getItem('nobo.wallet') || '{}'); sent[c.id] = gcardWalletSig(c); localStorage.setItem('nobo.wallet', JSON.stringify(sent)); } catch(e2){} }
    catch(e){ toast(e.offline ? '📡 Pas de réseau, réessaie' : e.status === 422 ? 'Apple Cartes n’affiche pas ce type de code-barres : garde ta carte dans Nobbo' : e.status === 503 ? 'Apple Cartes arrive bientôt dans Nobbo' : '⚠️ Carte non ajoutée à Apple Cartes'); if (!e.offline && e.status !== 422 && e.status !== 503) NoboErrors.report(e, 'pass Apple Cartes'); }
    el.disabled = false;
  },
  // En arrivant à la salle (notifs.js) : position, salles de ce nom autour de moi, puis choix
  async arriveSetup(el){
    const c = gymCards().find(x => x.id === el.dataset.id), N = gcardNative(); if (!c || !N || !N.geo) return;
    el.disabled = true; sfx.tap();
    try {
      const g = await N.geo();
      if (!g.on){ toast('📍 Autorise la position : Réglages de l’iPhone → Nobbo → Position'); return; }
      const had = arriveOf(c.id), near = (a, b) => Math.abs(a.lat - b.lat) < 5e-4 && Math.abs(a.lng - b.lng) < 5e-4;
      let list = [];
      if (g.lat != null){ try { list = (await N.places({q:c.name, lat:g.lat, lng:g.lng})).list || []; } catch(e){} }
      const nm = normName(c.name);
      list = list.map(p => ({...p, on:had.length ? had.some(h => near(h, p)) : (normName(p.n) + ' ').startsWith(nm + ' ') && p.d < 30000}));
      had.filter(h => !list.some(p => near(h, p))).forEach(h => list.push({n:h.n, a:h.a || '', lat:h.lat, lng:h.lng, d:null, on:true}));
      ARRIVE_DRAFT = {card:c, list, here:g.lat != null ? {lat:g.lat, lng:g.lng} : null};
      if (!g.lat) toast('📍 Position introuvable pour l’instant : réessaie dehors');
      arriveSheet();
    } catch(e){ toast('⚠️ Position indisponible'); NoboErrors.report(e, 'arrivée salle'); }
    finally { el.disabled = false; }
  },
  arriveHere(){
    const d = ARRIVE_DRAFT; if (!d || !d.here) return;
    arriveRead(); sfx.select(); d.list.unshift({n:d.card.name, a:'Ma position', lat:d.here.lat, lng:d.here.lng, d:null, on:true}); d.here = null; arriveSheet();
  },
  async arriveSave(){
    const d = ARRIVE_DRAFT; if (!d) return;
    arriveRead();
    const mine = d.list.filter(p => p.on).map(p => ({c:d.card.id, n:p.n, a:p.a || '', lat:p.lat, lng:p.lng}));
    const others = arrivePrefs().spots.filter(s => s.c !== d.card.id);
    if (others.length + mine.length > ARRIVE_MAX){ sfx.undo(); toast(`Pas plus de ${ARRIVE_MAX} salles en tout`); return; }
    arriveKeep({spots:[...others, ...mine]}); ARRIVE_DRAFT = null;
    const r = await arriveSync(); sfx.ok(); gcardsSheet();
    toast(!mine.length ? 'Plus de notification pour cette carte' : r && r.notif === false ? '🔕 Autorise les notifications de Nobbo dans les Réglages de l’iPhone' : `📍 Nobbo te préviendra en arrivant (${mine.length} salle${mine.length > 1 ? 's' : ''})`);
  },
  async arriveOff(){
    const d = ARRIVE_DRAFT; if (!d) return;
    arriveKeep({spots:arrivePrefs().spots.filter(s => s.c !== d.card.id)}); ARRIVE_DRAFT = null;
    await arriveSync(); sfx.undo(); gcardsSheet(); toast('Plus de notification pour cette carte');
  },
  // Accueil : la carte de la salle de ma séance (en cours ou la dernière), sinon la seule, sinon la liste
  gcardHome(){
    const a = cur(), last = S.sessions.filter(s => s.done && s.gym).sort((x, y) => y.date - x.date)[0], L = gymCards();
    const c = (a && a.gym && gymCardFor(a.gym)) || (last && gymCardFor(last.gym)) || (L.length === 1 ? L[0] : null);
    sfx.tap(); if (c) gcardShowSheet(c); else gcardsSheet();
  },
  // Formule de la carte (notifs.js) : abonnement ou carnet ; la fenêtre garde ses valeurs entre deux redessins (gcardPlanRead)
  gcardPlan(el){
    const c = gymCards().find(x => x.id === el.dataset.id); if (!c) return; sfx.tap();
    const p = c.plan || {};
    GCARD_PLAN = {id:c.id, k:p.k || '', end:p.end || '', n:p.n || 10, from:p.from || dayStart(Date.now()), adj:p.adj || 0};
    gcardPlanSheet();
  },
  gcardPlanKind(el){ gcardPlanRead(); sfx.tap(); GCARD_PLAN.k = el.dataset.v; refreshSheet(gcardPlanSheet); },
  gcardPlanAdj(el){
    gcardPlanRead(); sfx.tap(); const d = GCARD_PLAN, c = gymCards().find(x => x.id === d.id); if (!c) return;
    const used = gcardUsed({...c, plan:{k:'carnet', n:d.n, from:d.from, adj:0}});
    d.adj = Math.max(used - d.n, Math.min(used, d.adj + (+el.dataset.v))); refreshSheet(gcardPlanSheet);
  },
  gcardPlanSave(){
    gcardPlanRead(); const d = GCARD_PLAN, c = d && gymCards().find(x => x.id === d.id); if (!c) return;
    if (d.k === 'abo' && !/^\d{4}-\d{2}-\d{2}$/.test(d.end || '')){ sfx.undo(); toast('Choisis la date de fin de ton abonnement'); return; }
    if (d.k === 'abo') c.plan = {k:'abo', end:d.end};
    else if (d.k === 'carnet'){
      // Correction ramenée entre « rien d'utilisé » et « carnet vide »
      const used = gcardUsed({...c, plan:{k:'carnet', n:d.n, from:d.from, adj:0}});
      c.plan = {k:'carnet', n:d.n, from:d.from, adj:Math.max(used - d.n, Math.min(used, d.adj))};
    } else delete c.plan;
    GCARD_PLAN = null; save(); sfx.ok(); toast('✅ Formule enregistrée'); gcardShowSheet(c); if (V.name === 'home') render();
  },
  // « Non merci » de l'encart « Ajoute ta carte de salle » (Fil) : plus jamais reproposé (Réglages → Carte de la salle reste là)
  gcardAskNo(){ sfx.tap(); S.gcardNo = true; save(); const y = appY(); render(); scrollApp(y); toast('Tu pourras l’ajouter plus tard dans Réglages'); },
  gcardAlertHide(el){ sfx.tap(); try { localStorage.setItem('nobo.cardalert', el.dataset.v); } catch(e){} const y = appY(); render(); scrollApp(y); },
  gcardShow(el){ const c = gymCards().find(x => x.id === el.dataset.id); if (c){ sfx.tap(); gcardShowSheet(c); } },
  gcardOpen(el){ const s = cur(), c = gymCardFor(el.dataset.g !== undefined ? el.dataset.g : s && s.gym); if (c){ sfx.tap(); gcardShowSheet(c); } },
  gymEdit(el){ sfx.tap(); gymSheet(el.dataset.sid ? {sid:el.dataset.sid} : V.name === 'setup' ? {setup:true} : {}); },
  // Choix d'une salle : pour une séance terminée (récap) ou celle qu'on prépare
  gymSet(el){
    const id = el.dataset.id || null, s = GYM_CTX && GYM_CTX.sid && S.sessions.find(x => x.id === GYM_CTX.sid);
    if (s){ setGym(s, id); save(); }
    else if (GYM_CTX && GYM_CTX.setup) V.gym = id;
    else if (GYM_CTX && GYM_CTX.plan && V.f) V.f.gym = gymName(id);
    sfx.select(); closeSheet(); render();
  },
  gymAddGo(){
    const id = addGym($('#gymname').value); if (!id) return;
    save(); sfx.select();
    if (GYM_CTX && (GYM_CTX.sid || GYM_CTX.setup || GYM_CTX.plan)) return A.gymSet({dataset:{id}});
    gymSheet(GYM_CTX || {}); if (V.name === 'settings') render();
  },
  gymDel(el){
    const g = gyms().find(x => x.id === el.dataset.id); if (!g) return;
    const n = S.sessions.filter(s => s.gym === g.id).length, ctx = GYM_CTX || {};
    const at = (S.gyms || []).findIndex(x => x.id === g.id), wasV = V.gym === g.id;
    tomb(g.id); S.gyms = (S.gyms || []).filter(x => x.id !== g.id);
    if (wasV) V.gym = null;
    save(); sfx.undo(); render(); gymSheet(ctx);
    undoable(`🗑️ « ${g.name} » retirée${n ? ` (${n > 1 ? `tes ${n} séances là-bas gardent` : 'ta séance là-bas garde'} ce nom)` : ''}`, () => {
      untomb(g.id); (S.gyms = S.gyms || []).splice(Math.max(0, Math.min(at, S.gyms.length)), 0, g); if (wasV) V.gym = g.id;
      save(); render(); if ($('#ov')) gymSheet(ctx);
    });
  },
  // Calendrier du profil : toucher un jour grimpé affiche sa date et ses points dans une bulle (retoucher ou 3 s = fermée)
  calDay(el){
    const cal = el.parentElement, same = el.classList.contains('on');
    cal.querySelectorAll('.calpop').forEach(x => x.remove()); cal.querySelectorAll('i.on').forEach(x => x.classList.remove('on'));
    clearTimeout(cal._t); if (same) return;
    sfx.tap(); el.classList.add('on');
    const pop = document.createElement('div'); pop.className = 'calpop'; pop.textContent = el.dataset.t; cal.appendChild(pop);
    const x = el.offsetLeft + el.offsetWidth/2;
    pop.style.left = Math.max(0, Math.min(cal.clientWidth - pop.offsetWidth, x - pop.offsetWidth/2)) + 'px';
    pop.style.top = (el.offsetTop - pop.offsetHeight - 6) + 'px';
    cal._t = setTimeout(() => { pop.remove(); el.classList.remove('on'); }, 3000);
  },
  pPhoto(){ sfx.tap(); $('#pphoto').click(); nsfwModel().catch(() => {}); },
  pPhotoOff(){ draft.av = draft.avDraw || 'gobi'; sfx.undo(); refreshProfileSheet(); },
  pColor(el){ const [d, redraw] = avEdit(); d.color = el.dataset.v; sfx.tap(); redraw(); },
  pMax(el){ draft.max = +el.dataset.v; sfx.select(); refreshProfileSheet(); },
  // « Tu as déjà grimpé ? » : un débutant part au niveau vert (bleu s'il fait un sport qui muscle : pSport / gSport), sa première séance fixe ensuite son niveau et son objectif (calibrate)
  pXp(el){ draft.newbie = el.dataset.v === '0'; if (draft.newbie) draft.max = draft.sporty ? 2 : 1; sfx.select(); profileSheet(true); },
  pSport(el){ draft.sporty = el.dataset.v === '1'; draft.max = draft.sporty ? 2 : 1; sfx.select(); refreshProfileSheet(); },
  pNewbieOff(){ draft.newbie = false; delete draft.sporty; sfx.tap(); refreshProfileSheet(); },
  // Invités (grimpeurs sans compte) : création depuis « Nouvelle séance » ou pendant la séance
  guestNew(){ openNewGuest('setup'); },
  guestNewLive(){ openNewGuest('session'); },
  gXp(el){ draftG.newbie = el.dataset.v === '0'; if (draftG.newbie) draftG.max = draftG.sporty ? 2 : 1; sfx.select(); refreshSheet(guestSheet); },
  gSport(el){ draftG.sporty = el.dataset.v === '1'; draftG.max = draftG.sporty ? 2 : 1; sfx.select(); refreshSheet(guestSheet); },
  gMax(el){ draftG.max = +el.dataset.v; sfx.select(); refreshSheet(guestSheet); },
  gSave(){
    const d = draftG; if (!d || !d.name.trim() || d.newbie === undefined) return;
    // Un débutant part au niveau vert (bleu s'il est sportif) ; sa première séance fixe ensuite son niveau et son objectif (calibrate)
    const g = {id:'g' + uid(), name:d.name.trim().slice(0, 20), av:d.av, color:d.color, max:d.newbie ? (d.sporty ? 2 : 1) : d.max, goal:GOAL_BASE, ...(d.newbie ? {newbie:true} : {}), ...(d.newbie && d.sporty ? {sporty:true} : {})};
    (S.guests = S.guests || []).push(g);
    const s = d.ctx === 'session' ? cur() : null;
    if (s && !s.done){ s.parts.push({...guestPart(g), from:Date.now()}); V.tab = s.parts.length - 1; }
    else if (V.name === 'setup' && !V.sel.includes(g.id)) V.sel.push(g.id);
    save(); closeSheet(); sfx.select(); render(); toast(`${g.name} grimpe avec toi`);
  },
  guestAdd(el){
    const s = cur(), g = guests().find(x => x.id === el.dataset.id); if (!s || !g || s.parts.some(q => q.guest === g.id)) return;
    s.parts.push({...guestPart(g), from:Date.now()}); V.tab = s.parts.length - 1; save(); closeSheet(); sfx.select(); render();
  },
  guestSend(el){ sfx.tap(); guestSendSheet(el.dataset.id); },
  async guestSendGo(el){
    const g = guests().find(x => x.id === el.dataset.g), a = NoboSocial.account(el.dataset.f); if (!g || !a) return;
    el.disabled = true;
    let n;
    try { n = await guestSend(g.id, a.id); } catch(e){ el.disabled = false; sfx.undo(); toast('📡 Pas de réseau, réessaie'); return; }
    if (n === false){ el.disabled = false; return; }
    closeSheet(); sfx.ok();
    toast(n ? `📤 ${n > 1 ? n + ' séances envoyées' : 'Séance envoyée'} à ${a.name}` : `${g.name} est maintenant ${a.name} dans tes séances`);
    render();
  },
  guestNotHim(el){
    const g = guests().find(x => x.id === el.dataset.g); if (!g) return;
    g.notIds = [...(g.notIds || []), el.dataset.f]; save(); sfx.tap(); render();
  },
  guestDel(el){
    const g = guests().find(x => x.id === el.dataset.id); if (!g) return;
    const at = (S.guests || []).findIndex(x => x.id === g.id);
    tomb(g.id); S.guests = (S.guests || []).filter(x => x.id !== g.id); save(); closeSheet(); sfx.undo(); render();
    undoable(`🗑️ ${g.name} retiré des invités`, () => { untomb(g.id); (S.guests = S.guests || []).splice(Math.max(0, Math.min(at, S.guests.length)), 0, g); save(); render(); });
  },
  pSave(){
    const {thenSetup, _hair, ...p} = draft; p.name = p.name.trim();
    if (!p.name) return;
    if (!p.newbie) delete p.newbie;
    if (!p.newbie || !p.sporty) delete p.sporty;
    const old = p.id && S.profiles.find(x => x.id === p.id);
    if (old && old.max !== p.max){ p.levelAt = Date.now(); p.levels = [...(old.levels || []), {lv:p.max, d:Date.now()}]; }
    // Photo de profil : envoyée au compte (ou retirée) ; l'avatar du compte la suit une fois envoyée
    if (isPh(p.av) && (!old || old.av !== p.av)){ AVPH_UP = p.av; saveAvPh(); setTimeout(uploadAvPhoto, 300); }
    if (old && isPh(old.av) && !isPh(p.av)) deleteAvPhoto();
    if (p.id){ S.profiles = S.profiles.map(x => x.id === p.id ? p : x); }
    else { p.id = uid(); S.profiles.push(p); if (!meP()) S.me = p.id; } // le premier profil est le mien
    save(); closeSheet(); sfx.select();
    if (thenSetup) go({name:'setup', title:dayTitle(Date.now()), sel:[p.id]});
    else { if (V.name === 'setup' && !V.sel.includes(p.id)) V.sel.push(p.id); render(); }
  },
};
