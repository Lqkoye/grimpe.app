/* Écran · Table des écrans, défilement, tirer pour rafraîchir, navigation entre écrans et transitions. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
// bugsView est dans fiches.js, chargé après : on l'appelle au moment d'afficher
const VIEWS = {bugs:() => bugsView(), sante:() => healthView(), chat:chatView, messages:() => messagesView(), home:homeView, setup:setupView, session:sessionView, recap:recapView, profile:profileView,
  profiles:profilesView, pstats:pstatsView, fstats:() => fstatsView(), guide:guideView, settings:settingsView, bilan:() => bilanView(), alltime:() => bilanView('all'), friend:friendView, fsession:fsessionView, notifs:notifsView, friends:friendsView,
  agenda:() => agendaView(), plan:() => planView(), planEdit:() => planEditView(),
  defis:() => defisView(), defi:() => defiView(), defiEdit:() => defiEditView(), commu:() => commuView(), gym:() => gymView(), search:() => searchView(), login:() => loginView()};
// La page défile dans #app (le document, lui, ne bouge jamais : voir gobi.css « Coquille d'appli »)
const appY = () => ($('#app') || {}).scrollTop || 0;
// Bandeau du haut immobile (v195, demande de l'utilisateur) : quand on tire la page vers le bas tout en haut (rebond d'iOS, tirer pour
// rafraîchir), le défilement passe sous zéro ; le bandeau est décalé d'autant vers le haut, il ne bouge donc pas, seul le contenu descend
function topHold(){
  const a = $('#app'), t = a && a.querySelector(':scope > header.top'); if (!t) return;
  const y = a.scrollTop; t.style.transform = y < 0 ? `translateY(${y}px)` : '';
}
document.addEventListener('scroll', e => { if (e.target && e.target.id === 'app') topHold(); }, {capture:true, passive:true});
// Le rebond natif est coupé (gobi.css / forme.css, overscroll-behavior none : il emportait le bandeau, et dans l'appli iPhone toute la
// page) ; à la place, tout en haut, tirer vers le bas fait descendre le contenu sous le bandeau, qui revient au lâcher
const PULL = {y0:null, x0:0, on:false};
const pullEls = () => [...$('#app').children].filter(e => !e.matches('header.top'));
addEventListener('touchstart', e => {
  const a = $('#app'), t = e.touches && e.touches[0];
  PULL.y0 = a && t && e.touches.length === 1 && V.name !== 'chat' && !$('#ov') && a.scrollTop <= 0 ? t.clientY : null;
  PULL.x0 = t ? t.clientX : 0;
}, {passive:true});
addEventListener('touchmove', e => {
  if (PULL.y0 == null) return;
  const t = e.touches[0], dy = t.clientY - PULL.y0, dx = Math.abs(t.clientX - PULL.x0);
  if ($('#app').scrollTop > 0 || dy <= 0 || dx > dy || SW){ if (PULL.on) pullBack(); if (dy < -6 || dx > 14 || SW) PULL.y0 = null; return; }
  PULL.on = true; const y = Math.min(110, dy * .45);
  pullEls().forEach(el => { el.style.transition = 'none'; el.style.transform = `translateY(${y}px)`; });
}, {passive:true});
function pullBack(){
  PULL.on = false; const els = pullEls();
  els.forEach(el => { el.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; });
  setTimeout(() => els.forEach(el => { if (!el.style.transform) el.style.transition = ''; }), 300);
}
addEventListener('touchend', () => { PULL.y0 = null; if (PULL.on) pullBack(); }, {passive:true});
addEventListener('touchcancel', () => { PULL.y0 = null; if (PULL.on) pullBack(); }, {passive:true});
function scrollApp(y, smooth){ const a = $('#app'); if (a) a.scrollTo({top:y, behavior:smooth ? 'smooth' : 'auto'}); }
// Conversation : elle arrive en glissant depuis la droite et l'ancienne page part un peu à gauche ; au retour, l'inverse.
// Le profil ouvert depuis la conversation glisse aussi vers l'avant, son retour vers l'arrière (animation du navigateur, sinon direct).
// Pages qui glissent (conversation, messages) : vers l'avant en y entrant, vers l'arrière en revenant
/* Transitions entre écrans (css/mouvement.css) :
   fwd / back : on entre dans un écran (la page arrive de droite) ou on en ressort (elle repart à droite) ;
   up / down : la séance et sa préparation montent depuis le bas, et redescendent en sortant ;
   fade : un écran sans lien direct avec le précédent (fondu léger) ; entre deux onglets de la barre du bas, rien ici (swAnim). */
const ROOT_VIEWS = ['home', 'commu', 'friends', 'profiles'];
const UP_VIEWS = ['setup', 'session'];
const SLIDE_VIEWS = ['chat', 'messages'];
function slideDir(v){
  if (V.name === v.name) return '';
  const was = ROOT_VIEWS.includes(V.name), to = ROOT_VIEWS.includes(v.name);
  if (UP_VIEWS.includes(v.name) && !UP_VIEWS.includes(V.name)) return 'up';
  if (UP_VIEWS.includes(V.name) && !UP_VIEWS.includes(v.name)) return v.name === 'recap' ? 'fade' : 'down';
  if (v === V.back || (V.back && V.back.name === v.name)) return 'back';
  if (v.back && (v.back === V || v.back.name === V.name)) return 'fwd';
  if (SLIDE_VIEWS.includes(v.name)) return 'fwd';
  if (SLIDE_VIEWS.includes(V.name)) return 'back';
  if (was && to) return ''; // onglets de la barre du bas : leur propre glissé
  if (was && !to) return 'fwd';
  if (!was && to) return 'back';
  return 'fade';
}
// Contenu du nouvel écran qui arrive en cascade (une seule fois par changement d'écran, pas à chaque redessin)
// (Web Animations sur « translate » et « opacity » : ne gêne pas les animations CSS propres à chaque élément)
function enterCascade(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const els = [...document.querySelectorAll('#app main > *')].slice(0, 12), h = innerHeight;
  els.forEach((el, i) => { if (!el.animate || el.getBoundingClientRect().top > h) return;
    el.animate([{opacity:0, translate:'0 14px'}, {opacity:1, translate:'0 0'}], {duration:420, delay:60 + i*35, easing:'cubic-bezier(.2,.85,.25,1)', fill:'backwards'}); });
}
// La page s'affiche au début de l'animation : si on change encore de page avant, seule la dernière demandée s'affiche
let GO_N = 0;
function go(v){
  const n = ++GO_N;
  // Entre deux onglets de la barre du bas (v195) : le contenu glisse du côté de l'onglet, le bandeau reste en place
  const i0 = navIndex();
  const show = () => { if (n !== GO_N) return; const changed = V.name !== v.name; V = v; BUGLOG.trail.push(v.name); BUGLOG.trail.splice(0, BUGLOG.trail.length - 8); render(); scrollApp(0); if (changed) enterCascade();
    const i1 = navIndex(); if (i0 >= 0 && i1 >= 0 && i0 !== i1 && Date.now() - SW_BACK_AT > 400) swAnim(i1 > i0 ? 'swtab-n' : 'swtab-p', 300); };
  // Retour par un glisser depuis le bord : la page est déjà partie avec le doigt, pas d'animation en plus
  const dir = Date.now() - SW_BACK_AT < 400 ? '' : slideDir(v), h = document.documentElement;
  if (!dir || !document.startViewTransition || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
  h.dataset.slide = dir;
  const t = document.startViewTransition(show);
  t.ready.catch(() => {});
  t.finished.catch(() => {}).then(() => { if (h.dataset.slide === dir) delete h.dataset.slide; });
}
