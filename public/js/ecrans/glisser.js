/* Écran · Gestes : glisser entre onglets et retour depuis le bord. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Glisser (v194, demande de l'utilisateur) ----------
   1. Dans une page à onglets (Fil : Amis / Moi / Défis, Communauté, page d'une salle, récap à plusieurs) : le doigt vers la gauche
      = l'onglet de droite, vers la droite = celui de gauche ; le contenu suit le doigt, le nouvel onglet arrive du bon côté.
   2. Depuis le bord gauche de l'écran, vers la droite : retour à la page d'avant (le bouton « Retour » de l'en-tête), la page suit le
      doigt. Seulement si la page a un bouton de retour ; sinon le bord sert aux onglets.
   Évènements pointeur (comme le glisser pour répondre des messages) : #app est en touch-action pan-y (gobi.css), le navigateur garde
   le défilement vertical et nous laisse l'horizontal. Pas dans une fenêtre, ni sur un champ, ni sur ce qui défile de côté. */
const SW_EDGE = 28;
let SW = null, SW_EAT = 0, SW_BACK_AT = 0;
const swBackBtn = () => $('#app header.top > button.icon:first-child[aria-label^="Retour"]');
function swTabs(){
  const t = $('#app .hometabs'); if (!t) return null;
  const bs = [...t.querySelectorAll('button')], i = bs.findIndex(b => b.classList.contains('on'));
  return i < 0 ? null : {bs, i};
}
// Ce qui défile déjà de côté (bandeau « en ce moment », raccourcis…) garde son geste
function swHScroll(el){
  for (; el && el.id !== 'app' && el !== document.body; el = el.parentElement)
    if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  return false;
}
const swContent = () => [...$('#app').children].filter(e => !e.matches('header.top'));
const swCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function swPaint(g){
  if (g.edge){ const a = $('#app'); a.style.transition = 'none'; a.style.transform = `translateX(${Math.max(0, g.dx)}px)`; return; }
  // Pas d'onglet de ce côté : le contenu résiste
  // v195 : plus de fondu (demande de l'utilisateur), le contenu suit le doigt
  const has = g.tabs.bs[g.tabs.i + (g.dx < 0 ? 1 : -1)], x = has ? g.dx : g.dx * .15;
  swContent().forEach(e => { e.style.transition = 'none'; e.style.transform = `translateX(${x}px)`; });
}
function swReset(els, smooth){
  els.forEach(e => { e.style.transition = smooth ? 'transform .2s ease, opacity .2s ease' : 'none'; e.style.transform = ''; e.style.opacity = ''; });
  if (smooth) setTimeout(() => els.forEach(e => { e.style.transition = ''; }), 220);
}
function swAnim(cls, ms){ if (swCalm()) return; const a = $('#app'); a.classList.add(cls); setTimeout(() => a.classList.remove(cls), ms); }
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || !e.isPrimary || SW || $('#ov') || $('.mfocus') || V.name === 'session') return;
  if (!e.target.closest('#app') || e.target.closest('input, textarea, select, [contenteditable], .grab')) return;
  const edge = e.clientX <= SW_EDGE && !!swBackBtn(), tabs = edge ? null : swTabs();
  if (!edge && (!tabs || swHScroll(e.target))) return;
  SW = {x0:e.clientX, y0:e.clientY, pid:e.pointerId, edge, tabs, mode:null, dx:0, v:0, lx:e.clientX, lt:e.timeStamp};
}, true);
addEventListener('pointermove', e => {
  const g = SW; if (!g || e.pointerId !== g.pid) return;
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (!g.mode){
    if (Math.hypot(dx, dy) < 10) return;
    if (Math.abs(dx) > Math.abs(dy) * 1.3 && (!g.edge || dx > 0) && !MSG_G.mode){ g.mode = 'h'; if (g.edge) $('#app').classList.add('swdrag'); }
    else { SW = null; return; }
  }
  const dt = Math.max(1, e.timeStamp - g.lt); g.v = g.v * .6 + (e.clientX - g.lx) / dt * .4; g.lx = e.clientX; g.lt = e.timeStamp;
  g.dx = dx; swPaint(g);
}, true);
function swEnd(e){
  const g = SW; if (!g || e.pointerId !== g.pid) return;
  SW = null; if (g.mode !== 'h') return;
  SW_EAT = Date.now() + 400;
  const W = innerWidth, far = Math.abs(g.dx) > W * (g.edge ? .33 : .25), flick = Math.abs(g.dx) > 40 && Math.abs(g.v) > .45 && Math.sign(g.v) === Math.sign(g.dx);
  const ok = e.type === 'pointerup' && (far || flick);
  if (g.edge){
    const a = $('#app'), b = swBackBtn();
    if (!ok || !b){ a.style.transition = 'transform .2s ease'; a.style.transform = ''; setTimeout(() => { a.style.transition = ''; a.classList.remove('swdrag'); }, 220); return; }
    a.style.transition = 'transform .16s ease-out'; a.style.transform = `translateX(${W}px)`;
    setTimeout(() => { a.style.transition = 'none'; a.style.transform = ''; a.classList.remove('swdrag'); SW_BACK_AT = Date.now(); b.click(); swAnim('swin', 280); setTimeout(() => { a.style.transition = ''; }, 30); }, 160);
    return;
  }
  const dir = g.dx < 0 ? 1 : -1, t = g.tabs.bs[g.tabs.i + dir];
  if (!ok || !t){ swReset(swContent(), true); return; }
  const els = swContent(); els.forEach(e => { e.style.transition = 'transform .14s ease-in'; e.style.transform = `translateX(${dir > 0 ? -W : W}px)`; });
  setTimeout(() => { swReset(els, false); t.click(); swAnim(dir > 0 ? 'swtab-n' : 'swtab-p', 300); }, 140);
}
addEventListener('pointerup', swEnd, true);
addEventListener('pointercancel', swEnd, true);
// Pendant le glissé, la page ne défile pas ; avant même de choisir, un geste plutôt horizontal n'est pas pris par le navigateur
document.addEventListener('touchmove', e => {
  const g = SW, t = e.touches && e.touches[0]; if (!g || !t) return;
  if (g.mode === 'h' || (!g.mode && Math.abs(t.clientX - g.x0) > Math.abs(t.clientY - g.y0) * 1.3 && (!g.edge || t.clientX > g.x0))) e.preventDefault();
}, {passive:false});
// Le toucher qui termine un glissé ne déclenche rien (un vrai toucher seulement : le retour simulé, lui, passe)
document.addEventListener('click', e => { if (e.isTrusted && Date.now() < SW_EAT){ e.preventDefault(); e.stopPropagation(); SW_EAT = 0; } }, true);
// Version installée (Réglages → À propos)
// Version : celle du cache hors ligne ; dans l'appli native (pas de service worker), lue dans sw.js livré avec l'appli
// v201 (demande de l'utilisateur) : dans l'appli iPhone, la vraie version et le vrai build de l'appli installée (« version 1.0.1 ·
// build 200 », module NobboWidget.version) ; une appli plus ancienne sans cette fonction : « build NNN » (le build = la version du site)
const siteVersion = () => (window.caches ? caches.keys() : Promise.resolve([])).then(ks => ks.find(x => /^nobo-v\d+/.test(x)) || fetch('sw.js').then(r => r.text()).then(t => (t.match(/nobo-v\d+/) || [''])[0]))
  .then(k => k ? k.match(/^nobo-v(\d+)/)[1] : '').catch(() => '');
