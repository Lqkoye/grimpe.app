/* Écran · Avis, version, dessin de l’écran, barre du bas, clavier et hauteur visible. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
// Noter Nobbo (v201, demande de l'utilisateur) : la fenêtre officielle d'Apple « Vous aimez Nobbo ? » après une belle séance (appli
// iPhone : score d'au moins 75 ou un badge gagné, 3 séances terminées au moins, pas plus d'une demande tous les 60 jours de notre côté ;
// iOS en affiche 3 par an au plus et décide seul), et Réglages → À propos → « Noter Nobbo » (page d'avis de l'App Store) quand on veut.
// nobo.review = date de la dernière demande ou du dernier passage par « Noter Nobbo » (téléphone).
const APP_STORE_ID = '6828094133', REVIEW_URL = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`, REVIEW_GAP = 60*864e5;
const reviewPlugin = () => { const C = window.Capacitor; return IS_NATIVE && C && C.Plugins && C.Plugins.NobboWidget; };
const rateShow = () => /iPhone|iPad|iPod/.test(navigator.userAgent); // App Store seulement : pas encore de fiche Play Store
const reviewLast = () => { try { return +localStorage.getItem('nobo.review') || 0; } catch(e){ return 0; } };
const reviewMark = () => { try { localStorage.setItem('nobo.review', String(Date.now())); } catch(e){} };
function reviewMaybe(s){
  const P = reviewPlugin(); if (!P || !P.review || Date.now() - reviewLast() < REVIEW_GAP) return false;
  const me = s.parts.find(p => p.pid === S.me && !p.relay && !p.friend); if (!me) return false;
  if (S.sessions.filter(x => x.done).length < 3) return false;
  return partScore(s, me) >= 75 || (me.hl || []).some(h => /^Badge /.test(h.t || ''));
}
function reviewAsk(){
  const P = reviewPlugin(); if (!P || !P.review || V.name !== 'recap' || $('#ov')) return;
  reviewMark(); P.review().catch(() => {});
}
async function appVersion(){
  if (IS_NATIVE){
    try {
      const C = window.Capacitor, P = C && C.Plugins && C.Plugins.NobboWidget;
      const v = P && P.version ? await P.version() : null;
      if (v && v.version) return `version ${v.version} · build ${v.build}`;
    } catch(e){}
    const b = await siteVersion();
    return b ? 'build ' + b : '';
  }
  const n = await siteVersion();
  return n ? 'version ' + n : '';
}
// Réglages : place prise par Nobbo sur ce téléphone (et une alerte avant d'être plein)
async function storeUse(){
  const est = await NoboStore.estimate(), mo = b => (b/1048576).toLocaleString('fr-FR', {maximumFractionDigits:1}) + ' Mo';
  if (NoboStore.lsFull()) return '⚠️ Le petit stockage du téléphone est plein : tes données sont gardées dans le grand, tout va bien.';
  if (est && est.quota && est.usage/est.quota > 0.8) return `⚠️ Le téléphone manque de place (${mo(est.usage)} utilisés par Nobbo) : libère de l'espace pour ne rien perdre.`;
  return est && est.usage ? `Nobbo prend ${mo(est.usage)} sur ce téléphone.` : '';
}
function render(){
  const t0 = performance.now(); setTimeout(() => retMark('dessin ' + V.name, t0), 0);
  // Sans compte : la page de connexion, quoi qu'on demande
  if (needLogin() && V.name !== 'login'){ closeSheet(); V = {name:'login'}; }
  if (V.name === 'session' && !cur()) V = {name:'home'};
  document.body.dataset.view = V.name;
  $('#app').innerHTML = VIEWS[V.name]();
  if (V.name === 'session') updateSession(false);
  // Fin de séance : le score se compte une fois (l'anneau se dessine en CSS, .scorering.reveal) ; un nouveau rendu ne le rejoue pas
  if (V.name === 'recap' && !V.scored){ const n = $('.scorering.reveal .score-n'); if (n){ V.scored = true; n.textContent = '0'; n._v = 0; setTimeout(() => animNum(n, +n.dataset.v), 500); } }
  // Séance à plusieurs : les grimpeurs restent collés sous l'en-tête quand on descend vers les blocs
  if (V.name === 'session'){ const tb = $('#app > .tabs'), top = $('#app .top'); if (tb) tb.style.top = (top ? top.offsetHeight : 0) + 'px'; }
  clearInterval(CLOCK); CLOCK = null;
  if (V.name === 'session' && $('#sclock')){ tickClock(); CLOCK = setInterval(tickClock, 1000); }
  if (V.name === 'login') loginBind(false);
  if (V.name === 'setup') $('#stitle').addEventListener('input', e => V.title = e.target.value);
  if (V.name === 'guide') bindVocabSearch();
  // Fil avancé : murs des séances dessinés en approchant de l'écran, partout où une séance est affichée (accueil, bilans…)
  if (feedAdvanced()) feedCardsFill();
  if (V.name === 'guide' && V.onboard) secuWatch();
  if (V.name === 'chat') chatAfterRender();
  if (V.name === 'planEdit') planEditBind();
  if (V.name === 'defiEdit') defiEditBind();
  if (V.name === 'profile' || V.name === 'friend') fillJump();
  syncViewing();
  if (V.name === 'home' || V.name === 'session') tourSoon();
  if (V.name === 'settings'){ settingsFilter(); findableLoad(); }
  if (V.name === 'settings') $('#impfile').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); });
  if (V.name === 'settings') appVersion().then(v => { const e = $('#appver'); if (e && v) e.textContent = ' · ' + v; });
  if (V.name === 'settings') storeUse().then(t => { const e = $('#storeuse'); if (e && t) e.textContent = ' ' + t; });
  refreshNav();
}
// Profil : un bouton par section présente (titres marqués data-j), dans l'ordre de la page ; la barre reste sous l'en-tête
function fillJump(){
  const bar = $('#jumpbar'); if (!bar) return;
  const hs = [...document.querySelectorAll('#app h2[data-j]')];
  if (hs.length < 3){ bar.remove(); return; }
  const top = $('#app .top'); bar.style.top = (top ? top.offsetHeight : 0) + 'px';
  bar.innerHTML = hs.map(h => `<button data-a="jump" data-v="${h.id}">${esc(h.dataset.j)}</button>`).join('');
}
// Barre de navigation flottante sur les pages principales
// force : recréée même si rien n'a changé (taille de l'écran, lancement). Sinon, une barre identique est gardée telle quelle (v192) :
// la première visite d'un onglet redessine la page quand ses données arrivent, ce qui recréait la barre en plein glissement de la bulle
// (elle sautait à l'arrivée : la « saccade » du premier changement d'onglet).
function refreshNav(force){
  const showNav = NAV_VIEWS.includes(V.name) && !V.onboard, html = showNav ? navBar() : '';
  let nav = $('#nav');
  if (force !== true && nav && nav.dataset.sig === html && document.body.classList.contains('hasnav') === showNav) return;
  if (nav) nav.remove();
  // Recréée quand elle change : iOS recalcule ainsi sa position avec la vraie hauteur d'écran
  nav = document.createElement('div'); nav.id = 'nav'; nav.dataset.sig = html; document.body.appendChild(nav);
  nav.innerHTML = html;
  document.body.classList.toggle('hasnav', showNav);
  const bub = nav.querySelector('.navbub'), to = showNav ? navIndex() : -1;
  // La bulle prend la place et la largeur réelles de l'onglet (les colonnes n'ont pas toutes la même largeur)
  const btns = bub ? [...nav.querySelectorAll('.nav > button')] : [];
  const place = i => { const b = btns[i]; if (b){ bub.style.setProperty('--x', b.offsetLeft + 'px'); bub.style.setProperty('--w', b.offsetWidth + 'px'); } };
  // Position de départ posée sans transition (v193) : lire la place des onglets calcule la bulle à sa position par défaut (tout à
  // gauche) avant qu'on lui donne la sienne, et sans ça elle glissait depuis la gauche à chaque changement d'onglet
  if (bub && to >= 0){ bub.style.transition = 'none'; place(NAV_I != null ? NAV_I : to); void bub.offsetWidth; bub.style.transition = ''; }
  if (bub && to >= 0 && NAV_I != null && NAV_I !== to) requestAnimationFrame(() => requestAnimationFrame(() => { place(to); bub.classList.add('go'); }));
  if (to >= 0) NAV_I = to;
}
// iOS (appli installée) corrige la taille de l'écran et la zone de sécurité juste après le lancement :
// on replace la barre à chaque changement, puis par sécurité un peu après le démarrage
['resize', 'orientationchange', 'pageshow'].forEach(e => addEventListener(e, () => requestAnimationFrame(() => refreshNav(true))));
if (window.visualViewport) visualViewport.addEventListener('resize', () => requestAnimationFrame(() => refreshNav(true)));
// Micro-défilement invisible : oblige iOS à recalculer la zone d'affichage (sinon la barre reste trop haute au lancement)
// Au lancement, iOS (appli installée) calcule d'abord la zone d'affichage sans la barre d'état : la barre du bas
// est alors trop haute. Changer de page la remet en place : on fait donc pareil, en redessinant la page en cours.
const VP = {}; // diagnostic affiché dans Réglages
// Écart entre l'écran réel et la zone annoncée par iOS (appli installée, en portrait) ; 0 dès qu'iOS se corrige
function navOffset(){
  // Désactivée : avec la barre d'état opaque, la zone annoncée par iOS est la bonne dès le lancement
  document.documentElement.style.setProperty('--navfix', '0px');
}
navOffset();
['resize', 'orientationchange', 'pageshow', 'touchstart'].forEach(e => addEventListener(e, navOffset, {passive:true}));
if (window.visualViewport) visualViewport.addEventListener('resize', navOffset);
for (let ms = 250; ms <= 15000; ms += 750) setTimeout(navOffset, ms);
const vpNow = () => `${innerHeight}/${screen.height}${window.visualViewport ? '/' + Math.round(visualViewport.height) : ''}`;
VP.boot = vpNow();
// Si iOS a décalé le document (clavier, retour dans l'appli), on le remet en place
function kickViewport(){
  if (scrollY || document.documentElement.scrollTop) scrollTo(0, 0);
  refreshNav(true); navOffset();
}
// Clavier refermé : iOS laisse parfois le document remonté, ce qui décalait la barre du bas et les fenêtres
const typingNow = () => document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
addEventListener('focusout', () => setTimeout(() => { if (!typingNow()) kickViewport(); }, 80));
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (!typingNow() && scrollY) scrollTo(0, 0); });
addEventListener('scroll', () => { if (!typingNow() && scrollY) scrollTo(0, 0); }, {passive:true});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(kickViewport, 50); });
// Zone vraiment visible (sans le clavier) : la conversation s'y cale, le champ juste au-dessus du clavier
let VV_FULL = 0; // hauteur visible sans clavier (iOS ne réduit pas toujours innerHeight quand le clavier s'ouvre)
function syncVV(){
  const v = window.visualViewport, h = v ? v.height : innerHeight, r = document.documentElement.style;
  if (!typingNow() || h > VV_FULL) VV_FULL = h;
  r.setProperty('--vvh', Math.round(h) + 'px'); r.setProperty('--vvt', Math.round(v ? v.offsetTop : 0) + 'px');
  document.body.classList.toggle('kb', typingNow() && (VV_FULL - h > 120 || innerHeight - h > 120));
  if (V.name === 'chat' && CHAT_STICK){ chatBottom(); requestAnimationFrame(chatBottom); }
}
syncVV();
['resize', 'orientationchange', 'focusin', 'focusout'].forEach(e => addEventListener(e, () => setTimeout(syncVV, e.startsWith('focus') ? 60 : 0)));
if (window.visualViewport){ visualViewport.addEventListener('resize', syncVV); visualViewport.addEventListener('scroll', syncVV); }
[300, 1000, 2600, 3600].forEach(ms => setTimeout(kickViewport, ms));
