/* Nobbo · Constantes, stockage, utilitaires, démarrage, sons, effets. Chargé dans l'ordre par index.html. */
'use strict';
// Dernières erreurs et pages visitées : jointes aux signalements de bug
const BUGLOG = {errors:[], trail:[]};
addEventListener('error', e => { BUGLOG.errors.push(`${e.message} @${String(e.filename || '').split('/').pop()}:${e.lineno}`); BUGLOG.errors.splice(0, BUGLOG.errors.length - 5); });
addEventListener('unhandledrejection', e => { BUGLOG.errors.push('promesse : ' + String(e.reason && e.reason.message || e.reason)); BUGLOG.errors.splice(0, BUGLOG.errors.length - 5); });
// Retour dans l'appli : quand arrive le premier toucher, combien de temps prend la première action, le son,
// et le plus long moment où la page ne répondait pas (10 s suivies). Joint aux signalements, affiché aux admins dans Réglages.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const r = BUGLOG.ret = {t:performance.now(), tap:null, act:null, acts:[], audio:null, block:0, blockAt:0, slow:[]};
  let last = r.t; const iv = setInterval(() => { const n = performance.now(), b = Math.round(n - last - 50); if (b > r.block){ r.block = b; r.blockAt = Math.round(last - r.t); } last = n; }, 50);
  setTimeout(() => clearInterval(iv), 10000);
});
addEventListener('pointerdown', () => { const r = BUGLOG.ret; if (r && r.tap == null) r.tap = Math.round(performance.now() - r.t); }, true);
// Étape lente (plus de 80 ms) dans les 10 s qui suivent le retour : notée avec son nom (son, dessin, amis, enregistrement)
function retMark(k, t0){
  const r = BUGLOG.ret, n = performance.now(), d = Math.round(n - t0);
  if (r && d > 80 && n - r.t < 10000 && r.slow.length < 8) r.slow.push(`${k} ${d} ms à ${(Math.round((t0 - r.t)/100)/10).toLocaleString('fr-FR')} s`);
}
const retDiag = () => { const r = BUGLOG.ret, ms = v => v == null ? '–' : v + ' ms';
  return `1er toucher après ${ms(r.tap)} · actions ${(r.acts || []).length ? r.acts.join(' / ') + ' ms' : '–'} · son ${ms(r.audio)} · plus long blocage ${ms(r.block)}${r.block ? ' à ' + (Math.round((r.blockAt || 0)/100)/10).toLocaleString('fr-FR') + ' s' : ''}${(r.slow || []).length ? ' · lent : ' + r.slow.join(', ') : ''}`; };
// Vrai une fois tous les scripts chargés (fin de main.js). Un rappel qui arrive plus tôt (photos lues dans le grand stockage, écran de
// lancement fermé tout seul) ne doit pas appeler de nom défini dans un fichier pas encore chargé (erreurs CLOCK, kickViewport du 24 oct.)
let APP_UP = false;
/* ---------- Constantes ---------- */
const LEVELS = [
  {id:'jaune',  name:'Jaune',  c:'#FFD43B', ink:'#3d3000'},
  {id:'vert',   name:'Vert',   c:'#40C057', ink:'#fff'},
  {id:'bleu',   name:'Bleu',   c:'#339AF0', ink:'#fff'},
  {id:'violet', name:'Violet', c:'#9775FA', ink:'#fff'},
  {id:'rouge',  name:'Rouge',  c:'#FA5252', ink:'#fff'},
  {id:'blanc',  name:'Blanc',  c:'#F1F3F5', ink:'#222'},
  {id:'noir',   name:'Noir',   c:'#25262B', ink:'#fff'},
];
// Les points du renfo sont retenus sur chaque action au moment de la saisie : changer ce barème ne touche pas aux séances
// passées (pompes : 1 pt jusqu'au 22 octobre 2026, 2 pts depuis). Les blocs, eux, sont recalculés (rescalePoints).
const PTS = {pull:10, push:2, bar:2, dip:6}; // bar : points par seconde de suspension à la barre
// Points d'un bloc selon l'écart avec le niveau max du grimpeur
// Barème du 5 octobre 2026 : 300 pts à ton niveau, divisé par deux à chaque couleur en dessous ; objectif de base 1 500
// Petits niveaux (max jaune, vert, bleu) : leurs blocs s'enchaînent vite, ils rapportent moins (22 octobre 2026 : un
// débutant au max vert faisait 2 175 pts avec 6 verts et un jaune ; ramené vers 1 600). Violet et plus : inchangé.
const LV_K = [.65, .75, .9, 1, 1, 1, 1];
function blocPts(lv, max){
  const d = lv - max, k = LV_K[max] || 1;
  if (d > 0) return Math.round(k*(600 + 300*(d - 1))); // au-dessus du max 🔥 : 600, 900, 1200…
  if (d === 0) return Math.round(k*300);               // niveau max ⭐
  if (d === -1) return Math.round(k*150);
  if (d === -2) return Math.round(k*75);
  return Math.round(k*40);
}
const GOAL_BASE = 1500; // objectif par défaut : une séance normale
// Objectif publié par un ami sur son compte (colonne goal), sinon l'objectif par défaut (ami pas encore en v113)
const friendGoal = a => { const g = Math.round(Number(a && a.goal)); return g >= 100 && g <= 100000 ? g : GOAL_BASE; };
const FLASH = 1.5; // bonus bloc réussi du premier coup ⚡
// Styles de bloc, choisis sur la roue (appui long sur une couleur). Un bloc dans un de ses antistyles rapporte 10 % de plus
// Rangés par famille autour de la roue : inclinaison du mur, mouvement, prises
const STYLES = [['dalle', 'Dalle'], ['devers', 'Dévers'], ['dyna', 'Dyna'], ['coordo', 'Coordo'], ['talons', 'Talons'],
  ['reglettes', 'Réglettes'], ['plats', 'Plats'], ['pinces', 'Pinces'], ['bidoigts', 'Bi-doigts']];
// Styles retirés de la roue (6 octobre 2026) : encore affichés sur les blocs déjà notés
const OLD_STYLES = {toit:'Toit', compression:'Compression'};
const ALL_STYLES = [...STYLES, ...Object.entries(OLD_STYLES)];
const ANTI = 1.1, ANTI_MAX = 2;
const styleName = id => (STYLES.find(x => x[0] === id) || [id, OLD_STYLES[id] || id])[1];
// Antistyles d'une partie de séance : mon profil, ou la carte de visite de l'ami noté sur ce téléphone
const partAnti = part => { const prof = S.profiles.find(p => p.id === part.pid); if (prof) return prof.anti || [];
  const a = part.friend && typeof NoboSocial !== 'undefined' && NoboSocial.account(part.friend); return (a && a.anti) || []; };
// anti : le bloc est dans un antistyle du grimpeur (retenu sur le bloc lui-même : e.ax)
const ptsFor = (lv, max, flash, anti) => Math.round(blocPts(lv, max)*(flash ? FLASH : 1)*(anti ? ANTI : 1));
// Séances d'avant le 5 octobre 2026 : elles gardent l'ancien barème (500 à son niveau), avec lequel elles ont été jouées
const SCALE_CUT = new Date(2026, 9, 5).getTime();
const isOldScale = s => !!s && s.date < SCALE_CUT;
function blocPtsOld(lv, max){
  const d = lv - max;
  if (d > 0) return 800 + 400*(d - 1);
  if (d === 0) return 500;
  if (d === -1) return 200;
  if (d === -2) return 60;
  return 20;
}
// Points d'un bloc selon le barème de la séance
const ptsIn = (s, lv, max, flash, anti) => { const b = isOldScale(s) ? blocPtsOld(lv, max) : blocPts(lv, max); return Math.round(b*(flash ? FLASH : 1)*(anti ? ANTI : 1)); };
// Remet les blocs déjà enregistrés au barème actuel. Sans effet si tout est à jour : relancé au démarrage
// et à chaque réception de données d'un autre appareil (une séance notée avec l'ancien barème y est corrigée).
function rescalePoints(){
  let changed = false;
  // Objectifs des profils au barème actuel (repère gv = 3). La version gv 2 avait multiplié par 1,5 des objectifs
  // déjà à 1 500 : on repart de l'objectif d'origine. Entre 1 000 et 1 500 → 1 500 (la base), sinon ×1,5.
  S.profiles.forEach(p => {
    if ((p.gv || 0) >= 3) return;
    const orig = p.gv === 2 ? Math.round((p.goal || 1500)/1.5/100)*100 : (p.goal || 1000); // 2 300 → 1 500
    p.goal = orig >= 1000 && orig <= 1500 ? GOAL_BASE : Math.max(300, Math.round(orig*1.5/100)*100);
    p.gv = 3; changed = true;
  });
  const ratio = new Map();
  S.sessions.forEach(s => s.parts.forEach(p => {
    let before = 0, after = 0, moved = false;
    p.events.forEach(e => {
      before += e.p || 0;
      if (e.k === 'bloc'){ const np = eventPts(s, p, e); if (np !== e.p){ e.p = np; moved = true; } }
      after += e.p || 0;
    });
    if (moved){ changed = true; if (before > 0) ratio.set(p, after/before); }
    // Première séance d'un débutant : l'objectif qu'elle a fixé suit le nouveau total (celui du profil aussi, s'il n'a pas été changé)
    if (moved && p.calib){
      const goal = Math.max(300, Math.round(after*1.1/100)*100);
      const prof = p.guest ? (S.guests || []).find(g => g.id === p.guest) : S.profiles.find(x => x.id === p.pid);
      if (prof && prof.goal === p.calib.goal) prof.goal = goal;
      p.calib.goal = goal;
    }
  }));
  // Objectif de chaque séance recalculé avec son barème : objectif automatique avec les séances d'avant
  // du même barème (dès 3), sinon l'objectif du profil (repère gv = 4)
  S.sessions.slice().sort((a, b) => a.date - b.date).forEach(s => s.parts.forEach(p => {
    if ((p.gv || 0) >= 4) return;
    const prof = S.profiles.find(x => x.id === p.pid);
    if (prof) p.goal = goalAt(prof, s.date);
    else if (ratio.has(p) && p.goal) p.goal = Math.max(300, Math.round(p.goal*ratio.get(p)/100)*100); // profil supprimé
    p.gv = 4; changed = true;
  }));
  if (!changed) return false;
  // Moments forts recalculés dans l'ordre (records de points, objectifs, badges) ; ceux des projets sont gardés tels quels
  recomputeHL();
  return true;
}
// Après un changement de règles (badges par famille, 6 octobre 2026), les moments forts des séances déjà
// enregistrées sont recalculés une fois (sinon les anciens noms de badges restent dans l'historique et les bilans)
const HL_V = 2;
function migrateHL(){ if (S.hlv === HL_V) return false; recomputeHL(); S.hlv = HL_V; return true; }
function recomputeHL(){
  S.sessions.filter(s => s.done).sort((a, b) => a.date - b.date).forEach(s => s.parts.forEach(p => {
    p.hl = p.friend ? [] : [...(p.hl || []).filter(h => h.i === '📒'), ...highlights(p, s.id).filter(h => h.i !== '📒')];
  }));
}
const RENFO = '#2BD9C5'; // couleur du renforcement dans l'anneau
// Réglettes (mm) : points par traction et par seconde de suspension, ~+20 % par cran
const EDGES = [24,22,20,18,16,14,12,10,8];
const EDGE_PULL = {24:15, 22:18, 20:22, 18:27, 16:33, 14:40, 12:50, 10:65, 8:85};
const EDGE_HANG = {24:5, 22:6, 20:8, 18:10, 16:13, 14:17, 12:22, 10:30, 8:40};
// Renfo réglable (v196) : tractions et suspensions à la barre ou à la réglette, à 3 ou 2 doigts (réglette), lestées ; dips lestés.
// Sur l'action : fg (3 ou 2 doigts, réglette seulement), kg (lest, absent = sans). Points (internes) : ×1,4 à 3 doigts, ×2 à 2 doigts,
// +4 % par kilo. Les records de temps ne comparent que les suspensions à main entière sans lest (rfPlain).
const RF_KG = [0, 5, 10, 15, 20, 25, 30], RF_FG = [[0, 'Main'], [3, '3 doigts'], [2, '2 doigts']], FG_K = {3:1.4, 2:2};
const rfK = e => (FG_K[e.fg] || 1)*(1 + (e.kg || 0)/25);
const rfPlain = e => !e.fg && !e.kg;
const fmtKg = kg => '+' + String(Math.round(kg*10)/10).replace('.', ',') + ' kg';
// Réglage d'un grimpeur : sur sa partie de la séance, et retenu dans son profil pour la prochaine fois. g : 'bar' ou 'edge' ; dkg : lest des dips
const RF_DEF = {g:'bar', fg:0, kg:0, dkg:0};
const EX_ICON_LABELS = {'🧘':'Mobilité','🏋️':'Musculation','🦵':'Jambes','🦾':'Force','🔥':'Intensité','🪢':'Corde','🧱':'Mur','🎯':'Précision','⏱️':'Chronomètre','🪨':'Réglette','🤾':'Coordination','🐍':'Souplesse','🦍':'Tractions','🚴':'Vélo','🏃':'Course','⚡':'Explosivité'};
const EX_EMOJIS = ['🧘','🏋️','🦵','🦾','🔥','🪢','🧱','🎯','⏱️','🪨','🤾','🐍','🦍','🚴','🏃','⚡'];
const fmtSec = s => s.toLocaleString('fr-FR', {maximumFractionDigits:1}) + ' s';
// Segments de l'anneau : du bloc le plus dur au plus facile, puis le renfo
// Parts de l'anneau (v190) : par couleur, le réussi puis le raté (même couleur, pâle), puis le renfo
const SEGS = [...LEVELS.map((L,lv) => ({id:String(lv), lv, c:L.c, outline:L.id === 'noir'})).reverse().flatMap(g => [g, {id:'f' + g.lv, lv:g.lv, c:g.c, fail:true}]), {id:'r', c:RENFO}];
// Fonds d'avatar pastel, chacun associé à une couleur vive (cartes de partage, où le texte blanc doit rester lisible)
const AV_PAIRS = [['#CDE6C0','#58CC02'],['#C3E2F6','#1CB0F6'],['#FFD9BF','#FF9600'],['#DCD0F5','#CE82FF'],['#F8C9C0','#FF4B4B'],['#FBEAAE','#FFC800'],
  ['#BEEAE6','#2BD9C5'],['#F8CCDD','#FF86D0'],['#C8F0DF','#2BB673'],['#CDD6F8','#315BE8'],['#EBD7F0','#B05CC8'],['#EBDFCC','#C08A3E']];
const AVCOLORS = AV_PAIRS.map(([p]) => p);
// Anciens profils : leur couleur vive s'affiche en pastel.
// Une couleur venue d'un ami (compte, séance reçue) n'entre dans un style que si c'est bien « #rrggbb »
const safeColor = (c, d) => /^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : d;
const avBg = c => (AV_PAIRS.find(([, v]) => v === c) || [safeColor(c, '#BEEAE6')])[0];
const avVivid = c => (AV_PAIRS.find(([p]) => p === c) || [, safeColor(c, '#2BD9C5')])[1];
const CIRC = 2*Math.PI*52, MCIRC = 2*Math.PI*19;
const HL_T0 = 400, HL_DT = 550; // rythme de révélation des moments forts (ms)

/* ---------- Stockage ---------- */
const IS_DEMO = !!window.NOBO_DEMO;
// Appli native (Capacitor, App Store) : les mêmes fichiers que le site, avec quelques différences (liens des pages
// statiques, notifications, barre d'état, clavier). NATIVE = plugins natifs installés (StatusBar, Keyboard).
const IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const NATIVE = IS_NATIVE && window.Capacitor.Plugins || {};
// Classe .native sur la page : réglages d'affichage propres à l'appli (gobi.css)
if (IS_NATIVE) document.documentElement.classList.add('native');
// Appli native : aucun zoom (ni double toucher ni pincement), comme une vraie appli ; la vue web d'iOS respecte user-scalable
if (IS_NATIVE){ const vp = document.querySelector('meta[name=viewport]'); if (vp) vp.content += ', maximum-scale=1, user-scalable=no'; }
// Pages statiques (aide, confidentialité) : sans .html sur le site (Cloudflare redirige), avec .html dans l'appli
const pageUrl = p => IS_NATIVE ? p.replace(/^([a-z-]+)/, '$1.html') : p;
const KEY = IS_DEMO ? 'grimpe.gobi.preview.v1' : 'grimpe.v1';
let S = load();
// Grand stockage (nobo-store.js) : il garde aussi les données ; s'il a plus récent (petit stockage plein ou effacé), main.js le
// reprend (stateReady). La copie faite avant la palette Gobi (octobre 2026) quitte le petit stockage pour une archive du grand.
NoboStore.reconcile(KEY, S);
NoboStore.archive(KEY + '.backup-before-gobi-v2', 'archive:' + KEY + '.backup-before-gobi-v2');
NoboStore.persist();
setTimeout(() => applyTheme());
function load(){
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.profiles){ s.exercises = s.exercises || []; s.projects = s.projects || []; return s; } } catch(e){}
  return window.NOBO_DEMO ? JSON.parse(JSON.stringify(window.NOBO_DEMO)) : {profiles:[], sessions:[], exercises:[], projects:[], activeId:null, muted:false};
}
// Fond d'écran (essai) : S.wall = une des images de assets/backgrounds, ou rien (apparence d'origine) ;
// S.wallK = intensité (voile de la couleur du thème par-dessus l'image). Tout le style est sous :root[data-wall].
const WALLS = ['jaune', 'vert', 'bleu', 'violet', 'rouge', 'blanc', 'noir'];
const WALL_K = {discret:'85%', moyen:'70%', vif:'52%'};
function applyTheme(){
  const t = S.theme || 'auto', dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const r = document.documentElement, w = WALLS.includes(S.wall) ? S.wall : '';
  r.dataset.theme = dark ? 'dark' : 'light';
  // Bleu nuit (v193) : le sombre avec l'ancienne teinte marine ; reste un thème « sombre » (le script d'index.html ne change pas)
  const blue = dark && S.darkTone === 'blue';
  if (blue) r.dataset.tone = 'blue'; else delete r.dataset.tone;
  // Appli native : heure et batterie en clair sur fond sombre, en foncé sur fond clair
  if (NATIVE.StatusBar) NATIVE.StatusBar.setStyle({style:dark ? 'DARK' : 'LIGHT'}).catch(() => {});
  // Couleurs Lilas : seulement des couleurs (lilas.css), par-dessus le thème clair ou sombre
  const lilas = S.brand === 'lilas';
  if (lilas) r.dataset.brand = 'lilas'; else delete r.dataset.brand;
  // Verre : imitation du verre liquide d'iOS sur ce qui flotte (verre.css) ; actif par défaut, S.glass = false le coupe
  if (S.glass !== false) r.dataset.glass = '1'; else delete r.dataset.glass;
  document.querySelector('meta[name=theme-color]').content = lilas ? (dark ? '#251C31' : '#EBE4F5') : blue ? '#0E1724' : dark ? '#000000' : '#F8F9F6';
  if (w){
    r.dataset.wall = w;
    r.style.setProperty('--wall', `url("${new URL('assets/backgrounds/' + w + '.webp', location.href).href}")`);
    r.style.setProperty('--wallk', WALL_K[S.wallK] || WALL_K.moyen);
  } else { delete r.dataset.wall; r.style.removeProperty('--wall'); r.style.removeProperty('--wallk'); }
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());
// Suppression : on garde une trace pour que la synchro ne la fasse pas revenir depuis un autre téléphone
function tomb(id){ (S.tomb = S.tomb || {})[id] = Date.now(); }
const untomb = id => { if (S.tomb) delete S.tomb[id]; };
// Suppression avec « Annuler » (au lieu de « Supprimer ? ») : l'effet est immédiat sur le téléphone et une bulle propose
// d'annuler pendant 5 s. Tant qu'elle est là, rien ne part en ligne (synchro et partage attendent : hold dans main.js),
// donc annuler ne laisse aucune trace. commit() part quand la bulle se ferme sans annulation (suppression d'un message
// ou d'un commentaire sur le serveur). Une nouvelle suppression valide la précédente ; quitter l'appli aussi.
let UNDO = null;
function undoable(msg, undo, commit){
  if (UNDO) UNDO.done();
  const u = {fired:false};
  u.done = () => { if (u.fired) return; u.fired = true; clearTimeout(u.t); if (UNDO === u){ UNDO = null; undoBar(null); }
    if (commit) Promise.resolve().then(commit).catch(e => { if (typeof NoboErrors !== 'undefined') NoboErrors.report(e, 'annuler'); }); };
  u.cancel = () => { if (u.fired) return; u.fired = true; clearTimeout(u.t); UNDO = null; undoBar(null); undo(); };
  u.t = setTimeout(u.done, 5000);
  UNDO = u; undoBar(msg);
}
function undoBar(msg){
  let b = document.getElementById('undobar');
  if (!b){ b = document.createElement('div'); b.id = 'undobar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  if (!msg){ b.classList.remove('show'); return; }
  b.innerHTML = `<span>${iconText(msg)}</span><button data-a="undoLast">Annuler</button><i></i>`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && UNDO) UNDO.done(); });
// Salles d'escalade : S.gyms [{id, name}], la séance garde s.gym (id). L'id vient du nom : deux téléphones
// du même compte qui créent « Climb Up » obtiennent la même salle.
const gyms = () => (S.gyms || []).filter(g => !(S.tomb || {})[g.id]);
const gymName = id => ((S.gyms || []).find(g => g.id === id) || {}).name || '';
// Salle d'une séance : son nom actuel, sinon celui gardé dans la séance (salle retirée depuis)
const sGym = s => s && s.gym ? gymName(s.gym) || s.gymN || '' : '';
function setGym(s, id){ if (id){ s.gym = id; s.gymN = gymName(id); } else { delete s.gym; delete s.gymN; } }
function addGym(name){
  name = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 40); if (!name) return null;
  const same = gyms().find(g => g.name.toLowerCase() === name.toLowerCase()); if (same) return same.id;
  let id = 'g-' + name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  if (id === 'g-' || (S.tomb || {})[id]) id = 'g-' + uid(); // salle supprimée puis recréée : nouvel id
  (S.gyms = S.gyms || []).push({id, name});
  return id;
}
// Un téléphone = un grimpeur : son profil (S.me), créé au premier lancement. Plus de profils « grimpeurs » ou « enfants ».
// Un autre profil (ancien profil local, ou doublon après connexion sur un nouveau téléphone) est fondu dans le mien :
// ses séances sans moi deviennent les miennes, ses parties dans mes séances sont effacées, puis le profil est supprimé.
function soloProfile(){
  if (IS_DEMO) return false;
  let changed = false;
  // Antistyles : 2 au plus, et seulement des styles encore sur la roue (6 octobre 2026)
  S.profiles.forEach(p => { if (!p.anti) return; const a = p.anti.filter(id => STYLES.some(x => x[0] === id)).slice(0, ANTI_MAX); if (a.length !== p.anti.length){ p.anti = a; changed = true; } });
  if (S.me && !S.profiles.some(p => p.id === S.me)){ delete S.me; changed = true; }
  if (!S.me && S.profiles.length === 1){ S.me = S.profiles[0].id; changed = true; }
  if (!S.me) return changed; // plusieurs profils sans « moi » : on demande (pickMeSheet)
  const me = S.profiles.find(p => p.id === S.me), others = new Set(S.profiles.filter(p => p.id !== S.me).map(p => p.id));
  if (!others.size) return changed;
  S.sessions.forEach(s => {
    if (!s.parts.some(q => others.has(q.pid))) return;
    let mine = s.parts.some(q => q.pid === S.me);
    s.parts = s.parts.flatMap(q => {
      if (!others.has(q.pid)) return [q];
      if (mine) return [];
      mine = true; return [{...q, pid:me.id, name:me.name, emoji:me.emoji, av:me.av, color:me.color}];
    });
  });
  S.sessions = S.sessions.filter(s => s.parts.some(q => q.pid === S.me) || (tomb(s.id), false));
  if (S.activeId && !S.sessions.some(s => s.id === S.activeId)) S.activeId = null;
  S.projects.forEach(x => { if (others.has(x.pid)) x.pid = S.me; });
  others.forEach(tomb);
  S.profiles = [me];
  return true;
}
function publicAv(p){
  const av = p.av || 'gobi', u = NoboSync.user();
  if (!isPh(av)) return av;
  return u && avPhOwner(av) === u.id && AVPH_UP !== av ? av : p.avDraw || 'gobi';
}
// Écrit dans les deux stockages (nobo-store.js), puis prévient la synchro
function save(){ const t = performance.now(); if (!IS_DEMO){ spSoon(); NoboSync.changed(); NoboSocial.publishSoon(); syncLive(); nudgeSoon(); defiSoon(); widgetSoon(); actvSoon(); healthSoon(); walletSoon(); } NoboStore.saveState(S); retMark('enregistrement', t); }

// Dernier toucher (rythme des relectures : moins souvent quand personne ne touche l'écran)
let LAST_TOUCH = Date.now();
addEventListener('pointerdown', () => { LAST_TOUCH = Date.now(); }, {capture:true, passive:true});
/* ---------- Utilitaires ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2,9) + Date.now().toString(36);
const fmt = n => n.toLocaleString('fr-FR');
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const total = part => part.events.reduce((a,e) => a + e.p, 0);
/* ---------- Score de séance /100 et anneau des couleurs (v190, demande de l'utilisateur) ----------
   Les points ne s'affichent plus : ils restent en coulisse (badges, historique, défis). Le score dit l'effort à ton niveau, sans
   objectif : une séance pleine d'essais ratés à ton niveau et peu de repos est une bonne séance, même avec peu de blocs réussis.
   Anneau : chaque bloc réussi = une part de sa couleur, chaque essai raté = une part pâle de sa couleur ; le renfo = une petite part
   grise (un exercice = 1/5 de bloc, jamais plus de 15 % de l'anneau dès qu'on a grimpé : demande de l'utilisateur, il prenait trop de
   place) ; séance de renfo seul = anneau tout gris. L'anneau est toujours plein, en proportion. */
const RING_RENFO = .2, RING_RENFO_MAX = .15;
function ringParts(part){
  const by = {}; let c = 0, r = 0;
  (part.events || []).forEach(e => { if (e.k === 'bloc' || e.k === 'fail'){ const id = e.k === 'bloc' ? String(e.lv) : 'f' + e.lv; by[id] = (by[id] || 0) + 1; c++; } else r++; });
  const wr = c ? Math.min(r*RING_RENFO, c*RING_RENFO_MAX/(1 - RING_RENFO_MAX)) : r;
  if (wr) by.r = wr;
  return {by, n:c + wr};
}
// Poids d'une couleur par rapport à mon niveau max : 1 à mon niveau, 0,55 une couleur en dessous, 0,3 deux, 0,15 au-delà ; 1,4 au-dessus
const SCORE_W = (lv, max) => lv > max ? 1.4 : [1, .55, .3][max - lv] || .15;
// Score sur 100 (v193, revu avec l'utilisateur : valoriser au mieux l'effort, sans surnoter) =
//  45 % volume + 20 % rythme + 25 % difficulté + 10 % persévérance, puis une courbe douce (^0,9) qui remonte un peu le milieu.
//  volume : effort = blocs (flash ×1,3 ; réussi après un raté à sa couleur ou plus bas +30 %) + essais ratés (×0,7), pondérés par la
//           couleur (SCORE_W), + renfo (0,4 par exercice, 6 au plus) ; 1 − e^(−effort/16)
//  rythme : écart médian entre deux essais (jusqu'à 5 min = plein, 15 min et plus = 35 %) et essais par heure de grimpe active
//           (chaque écart compte 8 min au plus : une vraie pause ne coûte rien) ; à plein dès 12 essais
//  difficulté : essais à mon niveau (1) ou au-dessus (1,3), une couleur en dessous (0,5), plus bas 0 ; plein à 60 % en moyenne, dès 8 essais
//  persévérance : part d'essais ratés (20 à 60 % = plein, aucun = 55 %, que des ratés = 75 %), +15 % pour un bloc réussi après un raté
//           à sa couleur ou plus bas ; à plein dès 10 essais
// Un essai = un bloc réussi ou raté. Tout se calcule depuis les actions : les anciennes séances et celles des amis ont aussi leur score.
const SCORE_K = {vol:.45, rythme:.2, diff:.25, pers:.1, curve:.9};
function scoreParts(part){
  const max = part.max == null ? 2 : part.max, ev = part.events || [];
  const climb = ev.filter(e => e.k === 'bloc' || e.k === 'fail'), n = climb.length;
  let E = Math.min(6, (ev.length - n)*.4), dsum = 0, fails = 0;
  climb.forEach(e => {
    const w = SCORE_W(e.lv, max);
    if (e.k === 'fail'){ E += .7*w; fails++; } else E += w*(e.fl ? 1.3 : 1);
    dsum += e.lv > max ? 1.3 : e.lv === max ? 1 : e.lv === max - 1 ? .5 : 0;
  });
  // Les actions restent dans l'ordre où elles ont été notées (séries, rafales) : tri par heure
  const ts = climb.filter(e => Number.isFinite(e.t)).sort((a, b) => a.t - b.t);
  // Bloc réussi après un raté à sa couleur ou plus bas : le travail payé compte 30 % de plus (volume) et un bonus de persévérance
  let minFail = Infinity, back = false;
  ts.forEach(e => { if (e.k === 'fail') minFail = Math.min(minFail, e.lv); else if (e.lv >= minFail){ back = true; E += .3*SCORE_W(e.lv, max); } });
  let ry = 0;
  if (ts.length >= 2){
    const gaps = ts.slice(1).map((e, i) => (e.t - ts[i].t)/60000).sort((a, b) => a - b), med = gaps[gaps.length >> 1];
    const q = med <= 5 ? 1 : med >= 15 ? .35 : 1 - (med - 5)/10*.65;
    const active = gaps.reduce((a, g) => a + Math.min(g, 8), 0) + 3, dens = Math.min(1, ts.length/(active/60)/14);
    ry = (.5*q + .5*dens)*Math.min(1, n/12);
  } else if (n) ry = .3*Math.min(1, n/12);
  const f = n ? fails/n : 0;
  let pers = !n ? 0 : f === 0 ? .55 : f < .2 ? .55 + f/.2*.45 : f <= .6 ? 1 : 1 - (f - .6)/.4*.25;
  if (back) pers = Math.min(1, pers + .15);
  return {vol:1 - Math.exp(-E/16), ry, diff:n ? Math.min(1, dsum/n/.6)*Math.min(1, n/8) : 0, pers:pers*Math.min(1, n/10), E};
}
// Gardé en mémoire par partie (les listes et moyennes le redemandent souvent) ; recalculé si les actions ou le niveau changent
const SCORE_CACHE = new WeakMap();
function partScore(s, part){
  const ev = part && part.events || []; if (!ev.length) return 0;
  const k = ev.length + '|' + ev.reduce((a, e) => a + (e.lv || 0)*7 + (e.k === 'fail' ? 3 : e.k === 'bloc' ? 1 : 5) + (e.fl ? 11 : 0) + (e.t || 0)%9973, 0) + '|' + part.max;
  const c = SCORE_CACHE.get(part); if (c && c.k === k) return c.v;
  const p = scoreParts(part), raw = SCORE_K.vol*p.vol + SCORE_K.rythme*p.ry + SCORE_K.diff*p.diff + SCORE_K.pers*p.pers;
  const v = raw > 0 ? Math.max(1, Math.min(100, Math.round(100*Math.pow(raw, SCORE_K.curve)))) : 0;
  SCORE_CACHE.set(part, {k, v}); return v;
}
// Mot qui accompagne le score
// Moments forts encore affichés : ceux des points et de l'objectif (enregistrés sur les anciennes séances) ne le sont plus
const hlShown = h => !/^Objectif|^Record de points|: (Points|Objectifs)$/.test(h && h.t || '');
const scoreWord = n => n >= 90 ? 'Séance énorme' : n >= 75 ? 'Grosse séance' : n >= 55 ? 'Belle séance' : n >= 35 ? 'Séance tranquille' : 'Séance légère';
const count = (part, k) => part.events.filter(e => e.k === k).reduce((a,e) => a + (e.n||1), 0);
// Toutes les tractions : classiques et à la réglette (récap, séance d'un ami, direct, records, profil)
const pullsOf = part => count(part, 'pull') + count(part, 'edge');
const blocCount = (part, lv) => part.events.filter(e => e.k === 'bloc' && e.lv === lv).length;
const blocCountG = (part, g) => part.events.filter(e => e.k === 'bloc' && e.g === g).length;
const failCount = (part, lv) => part.events.filter(e => e.k === 'fail' && e.lv === lv).length;
// Essais ratés sur une couleur avant sa dernière réussite
const failsBeforeSuccess = (part, lv) => { const ev = part.events.filter(e => e.lv === lv && (e.k === 'fail' || e.k === 'bloc')), i = ev.map(e => e.k).lastIndexOf('bloc'); return ev.slice(0, i).filter(e => e.k === 'fail').length; };
const cur = () => S.sessions.find(s => s.id === S.activeId);
// Vibrations : navigator.vibrate sur Android. L'iPhone l'ignore : dans l'appli native, retour haptique d'Apple à la place
// (motif de 5 temps et plus = célébration, motif court = toucher appuyé, durée seule = léger, moyen ou fort selon sa longueur)
const vibrate = p => { try {
  if (NATIVE.Haptics){
    const H = NATIVE.Haptics, many = Array.isArray(p) ? p.length : 0;
    (many >= 5 ? H.notification({type:'SUCCESS'}) : H.impact({style:many || p >= 40 ? 'HEAVY' : p >= 20 ? 'MEDIUM' : 'LIGHT'})).catch(() => {});
    return;
  }
  navigator.vibrate && navigator.vibrate(p);
} catch(e){} };
const dayTitle = d => 'Séance du ' + new Date(d).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'});
// Avatar d'un profil, d'une participation à une séance (pid) ou d'un compte ami (avatar)
function avOf(p){
  const prof = p.pid ? S.profiles.find(x => x.id === p.pid) : null, src = prof || p; // séance : avatar actuel du profil
  return {key:src.av || p.av || p.avatar || 'gobi', lv:src.max != null ? src.max : 3, bg:avBg(src.color || p.color || '#BEEAE6')};
}
// Photo de profil : l'avatar vaut « ph:<compte ou local>:<version> ». La photo est gardée sur le téléphone
// et dans le compte (seau de photos, a/<compte> ; avant : table account_photos) ; les amis la téléchargent au besoin. Format strict : l'avatar d'un ami arrive du serveur.
const isPh = k => /^ph:(local|[0-9a-f-]{36}):[0-9a-z]{1,12}$/.test(k || '');
const AVPH_K = IS_DEMO ? 'nobo.demo.avph' : 'nobo.avph', AVPH_UP_K = AVPH_K + '.envoi';
let AVPH = {}, AVPH_UP = null; // photos connues {clé: data} ; clé de ma photo pas encore envoyée
const AVPH_WAIT = {}, AVPH_FAIL = {};
// Les photos vivent dans le grand stockage (déménagées du petit au premier lancement) ; la page se redessine à leur arrivée
const AVPH_BOX = NoboStore.box('photos:' + AVPH_K, AVPH_K, b => { AVPH = b.data; if (Object.keys(AVPH).length && APP_UP && !$('#ov') && V.name !== 'session') render(); });
AVPH = AVPH_BOX.data;
try { AVPH_UP = localStorage.getItem(AVPH_UP_K); } catch(e){}
function saveAvPh(){
  // 40 photos au plus sur le téléphone (les plus anciennes partent, jamais la mienne)
  const mine = (S.profiles.find(x => x.id === S.me) || {}).av, keys = Object.keys(AVPH).filter(k => k !== mine && k !== AVPH_UP);
  keys.slice(0, Math.max(0, Object.keys(AVPH).length - 40)).forEach(k => delete AVPH[k]);
  AVPH_BOX.data = AVPH; AVPH_BOX.save();
  try { if (AVPH_UP) localStorage.setItem(AVPH_UP_K, AVPH_UP); else localStorage.removeItem(AVPH_UP_K); } catch(e){}
}
const avPhOwner = k => k.split(':')[1];
const avPhCanFetch = k => !IS_DEMO && avPhOwner(k) !== 'local' && !!NoboSync.user();
// Photo d'une clé : tout de suite si on l'a, sinon téléchargée (les images affichées se mettent à jour à l'arrivée)
function avPhoto(key){
  if (AVPH[key]) return Promise.resolve(AVPH[key]);
  // Grand stockage pas encore lu : on attend (sinon on retéléchargerait une photo qu'on a déjà)
  if (!AVPH_BOX.ready) return AVPH_BOX.loaded.then(() => avPhoto(key));
  if (!avPhCanFetch(key)) return Promise.resolve(null);
  if (AVPH_WAIT[key]) return AVPH_WAIT[key];
  const owner = avPhOwner(key);
  AVPH_WAIT[key] = NoboSync.file('GET', 'a/' + owner).then(d => d || NoboSync.rest('GET', `account_photos?select=data&user_id=eq.${owner}`).then(r => r && r[0] && r[0].data)).then(d => {
    if (!d || !/^data:image\//.test(d)) throw new Error('pas de photo');
    Object.keys(AVPH).filter(k => avPhOwner(k) === owner).forEach(k => delete AVPH[k]); // une seule photo par compte
    AVPH[key] = d; saveAvPh(); return d;
  }).catch(() => { AVPH_FAIL[key] = 1; setTimeout(() => { delete AVPH_WAIT[key]; delete AVPH_FAIL[key]; }, 120000); return null; }) // réessai dans 2 min
    .then(d => {
      document.querySelectorAll('img[data-avph]').forEach(img => { if (img.dataset.avph === key) img.src = d || avatarSrc('gobi', +img.dataset.lv); });
      return d;
    });
  return AVPH_WAIT[key];
}
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function avatar(p, size){
  const a = avOf(p);
  if (isPh(a.key)){
    const d = AVPH[a.key]; if (!d) avPhoto(a.key);
    const src = d || (avPhCanFetch(a.key) && !AVPH_FAIL[a.key] ? BLANK : avatarSrc('gobi', a.lv));
    return `<span class="av avi avph" style="--bg-av:${a.bg};width:${size}px;height:${size}px"><img src="${src}" data-avph="${a.key}" data-lv="${a.lv}" alt="" draggable="false"></span>`;
  }
  return `<span class="av avi" style="--bg-av:${a.bg};width:${size}px;height:${size}px"><img src="${avatarSrc(a.key, a.lv)}" alt="" draggable="false"></span>`;
}
// Pour les images partagées (canvas)
async function drawAvatar(c, p, x, y, s, round){
  const a = avOf(p), img = new Image();
  img.src = isPh(a.key) ? await avPhoto(a.key) || avatarSrc('gobi', a.lv) : avatarSrc(a.key, a.lv);
  await imgReady(img);
  c.save(); if (round){ c.beginPath(); c.arc(x + s/2, y + s/2, s/2, 0, Math.PI*2); } else rr(c, x, y, s, s, s*.3);
  c.clip();
  c.fillStyle = a.bg; c.fillRect(x, y, s, s);
  if (img.naturalWidth) c.drawImage(img, x, y, s, s);
  c.restore();
}
const dot = lv => hold(lv);

// Gobi : assets locaux, utilisés aussi hors ligne.
const GOBI = {welcome:'assets/gobi/welcome.webp', celebrate:'assets/gobi/celebrate.webp', icon:'assets/gobi/app-icon-512.png?v=gobi-clindoeil-20261008'};
const LOGO = `<img src="${GOBI.icon}" alt="" width="36" height="36">`;
// Attend qu'une image soit prête, sans jamais bloquer (decode() peut ne jamais finir quand la page est en arrière-plan)
const imgReady = (img, ms = 1500) => img.complete && img.naturalWidth ? Promise.resolve()
  : Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, ms))]);
const APP_ICON = new Image(); APP_ICON.src = GOBI.icon;

/* ---------- Écran de lancement ---------- */
(function splash(){
  const sp = document.getElementById('splash'); if (!sp) return;
  const end = () => { if (sp.isConnected){ sp.remove(); if (APP_UP) setTimeout(kickViewport, 30); } };
  sp.addEventListener('click', end);
  // Le chrono du logo démarre quand sa police est prête (jamais plus de 0,8 s d'attente)
  const ready = document.fonts ? Promise.race([document.fonts.load('650 70px Fredoka'), new Promise(r => setTimeout(r, 800))]) : Promise.resolve();
  ready.then(() => setTimeout(() => { sp.style.opacity = '0'; setTimeout(end, 260); }, 550));
  setTimeout(end, 2200);
})();
/* ---------- Sons (synthétisés, pas de fichiers) ---------- */
let AC;
// iOS : se mélange à la musique au lieu d'être coupé par elle
try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch(e){}
function ac(){
  if (!AC || AC.state === 'closed'){
    const t = performance.now(); AC = new (window.AudioContext || window.webkitAudioContext)();
    if (BUGLOG.ret && BUGLOG.ret.audio == null) BUGLOG.ret.audio = Math.round(performance.now() - t);
    retMark('son', t);
  }
  // iOS met le son en « interrupted » (écran verrouillé, notif, appel, musique) : on relance à chaque fois
  if (AC.state !== 'running') AC.resume().catch(() => {});
  return AC;
}
// Réveille le son dès qu'on touche l'écran, avant même que l'action ne joue sa note. Toujours arrêté 2 s après un toucher :
// iOS l'a coupé pour de bon, il sera recréé au son suivant (rare : c'est la recréation qui peut bloquer l'appli)
addEventListener('pointerdown', () => {
  if (!AC || AC.state === 'running') return;
  const c = AC; c.resume().catch(() => {});
  setTimeout(() => { if (AC === c && c.state !== 'running' && c.state !== 'closed' && document.visibilityState === 'visible'){ c.close().catch(() => {}); AC = null; } }, 2000);
}, true);
// En quittant l'appli, le son est mis en pause (pas détruit) : sur iPhone, recréer le moteur au retour bloquait l'appli plusieurs
// secondes, juste après la première action. Au retour, il est relancé au premier toucher (ci-dessus).
document.addEventListener('visibilitychange', () => {
  if (AC && document.visibilityState === 'hidden' && AC.state === 'running') AC.suspend().catch(() => {});
});
let DET = 1;
// Un son ne doit jamais retarder ni casser l'action qui le joue : au retour dans l'appli, iOS peut mettre du temps
// à rendre le son (ou le refuser) ; le moteur est alors recréé juste après l'affichage, et toute erreur est ignorée
function tone(f, start, dur, type='sine', vol=.2, slide){
  if (S.muted) return;
  const d = DET, play = () => playTone(f*d, start, dur, type, vol, slide && slide*d);
  if (!AC || AC.state === 'closed') requestAnimationFrame(() => setTimeout(play, 0)); else play();
}
function playTone(f, start, dur, type, vol, slide){
  try {
    const c = ac(), t = c.currentTime + start;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + .05);
  } catch(e){}
}
const N = {C5:523.25,D5:587.33,E5:659.25,F5:698.46,G5:783.99,A5:880,B5:987.77,C6:1046.5,D6:1174.66,E6:1318.5,F6:1396.91,G6:1568,A6:1760,C7:2093,G4:392,A4:440,C4:261.63,E4:329.63};
const pick = a => a[Math.floor(Math.random()*a.length)];
// Blocs à la suite : chaque bloc joue la note suivante de la gamme (on repart du bas après 4 min sans bloc)
const COMBO = {n:0, at:0}, GAMME = [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6];
// Accords pour varier les arpèges (do, fa, sol, la mineur)
const ACC = [[N.C5, N.E5, N.G5, N.C6], [N.F5, N.A5, N.C6, N.F6], [N.G4, N.B5/2, N.D5, N.G5], [N.A4, N.C5, N.E5, N.A5]];
const sfx = {
  tap(){ tone(1200,0,.04,'sine',.06); },
  push(){ tone(620,0,.09,'sine',.22,980); },
  pull(){ tone(440,0,.1,'triangle',.25,700); tone(880,.07,.14,'sine',.14); },
  // Bloc : note suivante de la gamme, avec un motif tiré au hasard ; plus la couleur est dure, plus ça brille
  bloc(lv = 0){
    if (Date.now() - COMBO.at > 240e3) COMBO.n = 0;
    const f = GAMME[COMBO.n % GAMME.length]; COMBO.n++; COMBO.at = Date.now();
    pick([
      () => { tone(f,0,.26,'triangle',.22); tone(f*1.5,.07,.36,'triangle',.18); },
      () => { tone(f,0,.32,'triangle',.24); tone(f*2,.05,.3,'sine',.07); },
      () => { tone(f,0,.18,'triangle',.2); tone(f*1.26,.05,.2,'triangle',.17); tone(f*1.5,.1,.34,'triangle',.17); },
      () => { tone(f*1.5,0,.14,'triangle',.16); tone(f,.06,.36,'triangle',.22); },
    ])();
    if (lv >= 3) tone(f*4,.1,.3,'sine',.035 + (lv - 3)*.012);
  },
  // Bloc à son max (et fin de chrono) : arpège sur un accord tiré au hasard
  max(){
    const a = pick(ACC), up = Math.random() < .7;
    (up ? a : [...a].reverse()).forEach((f,i) => tone(f,i*.07,.35,'triangle',.2));
    tone(a[2]*2,.3,.5,'sine',.1); tone(a[3]*2,.36,.5,'sine',.07);
  },
  // Projet (au-dessus de son max) : deux fanfares qui alternent au hasard
  project(){
    if (Math.random() < .5){ [N.G4,N.C5,N.E5,N.G5,N.C6,N.E6].forEach((f,i) => tone(f,i*.06,.4,'square',.07)); [N.C6,N.E6,N.G6].forEach(f => tone(f,.4,.8,'triangle',.12)); }
    else { tone(N.C5,0,.45,'triangle',.18,N.C6); [N.F5,N.A5,N.C6,N.F6].forEach((f,i) => tone(f,.3+i*.05,.5,'square',.06)); [N.C6,N.F6,N.A6].forEach(f => tone(f,.55,.8,'triangle',.11)); }
  },
  // La grande fanfare : réservée aux vraies victoires (objectif, fin de séance, niveau, projet bouclé, bilan)
  goal(){
    [[N.C5,0],[N.E5,.12],[N.G5,.24]].forEach(([f,t]) => { tone(f,t,.22,'square',.08); tone(f,t,.22,'triangle',.15); });
    const end = pick([[N.C5,N.E5,N.G5,N.C6], [N.F5,N.A5,N.C6,N.F6], [N.G5,N.B5,N.D6,N.G6]]);
    end.forEach(f => { tone(f,.4,1.1,'triangle',.13); tone(f*2,.4,.9,'sine',.03); });
    pick([[N.C7,N.G6,N.E6], [N.E6,N.G6,N.C7], [N.G6,N.E6,N.G6]]).forEach((f,i) => tone(f,.6+i*.08,.3,'sine',.05));
  },
  // C'est fait (envoyé, enregistré, activé) : petit « ta-da » court
  ok(){ const [a, b] = pick([[N.A5, N.D6], [N.G5, N.C6], [N.E6, N.A6]]); tone(a,0,.1,'triangle',.16); tone(b,.08,.26,'triangle',.18); tone(b*2,.08,.2,'sine',.04); },
  // Un ami (demande acceptée, invitation acceptée, groupe, séance reçue) : deux notes chaudes puis un accord
  friend(){ const a = pick(ACC); tone(a[1],0,.18,'sine',.16); tone(a[2],.12,.18,'sine',.16); [a[0]*2, a[1]*2, a[2]*2].forEach(f => tone(f,.26,.7,'triangle',.08)); },
  // Message reçu : petite bulle qui monte
  msg(){ const f = pick([620, 700, 780]); tone(f,0,.09,'sine',.18,f*1.6); tone(f*2,.09,.16,'sine',.08); },
  // Bravo, commentaire, invitation… : « plink » en deux notes
  notif(){ const [a, b] = pick([[N.C7, N.G6], [N.G6, N.C7], [N.E6, N.A6]]); tone(a,0,.12,'sine',.12); tone(b,.1,.22,'sine',.12); },
  undo(){ tone(420,0,.16,'sine',.18,210); },
  fail(){ tone(300,0,.12,'triangle',.14,240); tone(240,.08,.14,'triangle',.1,200); },
  count(go){ go ? (tone(N.C6,0,.35,'square',.08), tone(N.C6,0,.4,'triangle',.2), tone(N.G6,.02,.4,'sine',.08)) : tone(N.G5,0,.14,'triangle',.18); },
  tick(){ tone(1500,0,.03,'sine',.07); },
  restEnd(){ [0,.18,.36].forEach((t,i) => { tone(i < 2 ? N.C6 : N.G6, t, .22, 'triangle', .22); tone(i < 2 ? N.C7 : N.G6*2, t, .18, 'sine', .05); }); },
  record(){ [N.G5,N.C6,N.E6,N.G6,N.C7].forEach((f,i) => tone(f,i*.05,.3,'sine',.09)); },
  // Note montante pour chaque moment fort révélé dans le récap
  hl(i){ const f = [N.C5,N.D5,N.E5,N.G5,N.A5,N.C6,N.E6,N.G6][Math.min(i,7)]; tone(f,0,.3,'triangle',.18); tone(f*2,.04,.35,'sine',.06); },
  zap(){ tone(2400,0,.14,'sawtooth',.04,500); tone(1800,.03,.1,'square',.03,900); },
  select(){ tone(N.G5,0,.08,'sine',.12); tone(N.C6,.05,.12,'sine',.1); },
  // Messagerie : bulle soulevée (appui long), seuil de « glisser pour répondre », réaction (une note par émoji, jamais la même suite)
  lift(){ const f = pick([N.C5, N.D5, N.E5]); tone(f,0,.08,'sine',.1,f*1.5); },
  snap(){ tone(pick([1700, 1850, 2000]),0,.035,'sine',.08); },
  react(i = 0){ const f = [N.C6,N.D6,N.E6,N.G6,N.A6,N.C7][i % 6]; tone(f,0,.12,'sine',.12); tone(f*pick([1.5, 1.25, 2]),.06,.2,'sine',.06); },
  start(){ COMBO.n = 0; [N.C5,N.G5,N.C6].forEach((f,i) => tone(f,i*.09,.25,'triangle',.18)); },
};
Object.keys(sfx).forEach(k => { const fn = sfx[k]; sfx[k] = (...a) => { DET = 2 ** ((Math.random() - .5)*.05); return fn(...a); }; });

/* ---------- Effets visuels ---------- */
const cv = $('#fx'), cx = cv.getContext('2d');
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let parts = [], fxRun = false;
function sizeFx(){ const d = devicePixelRatio || 1; cv.width = innerWidth*d; cv.height = innerHeight*d; cx.setTransform(d,0,0,d,0,0); }
sizeFx(); addEventListener('resize', sizeFx);
function confetti({x = innerWidth/2, y = innerHeight*.3, n = 140, power = 1, colors} = {}){
  if (reducedMotion()) return;
  const cols = colors || ['#58CC02','#1CB0F6','#FFC800','#FF4B4B','#CE82FF','#FF9600','#fff'];
  for (let i = 0; i < n; i++){
    const a = Math.random()*Math.PI*2, v = (4 + Math.random()*10)*power;
    parts.push({x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v - 6*power, s:5 + Math.random()*6,
      r:Math.random()*6, vr:(Math.random()-.5)*.4, c:cols[i % cols.length], life:0, max:90 + Math.random()*60});
  }
  if (!fxRun){ fxRun = true; requestAnimationFrame(fxLoop); }
}
function fxLoop(){
  cx.clearRect(0,0,innerWidth,innerHeight);
  parts = parts.filter(p => p.life < p.max && p.y < innerHeight + 30);
  for (const p of parts){
    p.life++; p.vy += .32; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    cx.save(); cx.globalAlpha = Math.max(0, 1 - p.life/p.max); cx.translate(p.x,p.y); cx.rotate(p.r);
    cx.fillStyle = p.c; cx.fillRect(-p.s/2, -p.s/4, p.s, p.s/2); cx.restore();
  }
  if (parts.length) requestAnimationFrame(fxLoop); else { fxRun = false; cx.clearRect(0,0,innerWidth,innerHeight); }
}
function floatPts(el, txt){
  if (reducedMotion()) return;
  const r = el.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'float'; f.innerHTML = iconText(txt);
  f.style.left = (r.left + r.width/2) + 'px'; f.style.top = (r.top - 4) + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 950);
}
// Bulles en file d'attente : plusieurs annonces d'affilée s'enchaînent au lieu de s'écraser
// Bulle : toast(texte). Avec une action, toast(texte, action) : la bulle a une flèche, reste plus longtemps,
// et un toucher mène au bon endroit (conversation, séance commentée, notifications…)
const toastQ = []; let toastBusy = false, toastTimer = null;
// Listes longues (séances, fil) : 20 d'abord, puis « Voir plus » (20 de plus à chaque fois). Le nombre affiché est gardé dans
// V.more (par liste) : il tient le temps de la page et repart à 20 en la quittant.
const PAGE_N = 20;
const pageN = key => (V.more || {})[key] || PAGE_N;
const moreBtn = (key, total) => total > pageN(key) ? `<button class="feedmore" data-a="showMore" data-k="${key}">Voir plus <small>(${total - pageN(key)} de plus)</small></button>` : '';
const pageList = (list, key, item) => list.slice(0, pageN(key)).map(item).join('') + moreBtn(key, list.length);
// Pauses d'une séance (s.pauses = [{a, b}], b absent = pause en cours) : leur temps est retiré de la durée
const pausedMs = (s, from = s.date, to = s.end || Date.now()) => (s.pauses || []).reduce((t, p) => t + Math.max(0, Math.min(p.b || Date.now(), to) - Math.max(p.a, from)), 0);
// Séance oubliée (terminée plus d'une heure après sa dernière action, parfois des jours plus tard) : elle s'arrête 10 min après
// cette action. Vaut aussi pour les anciennes séances et celles des amis : toute durée passe par sessEnd / sessMs.
// Sans action datée (vieilles séances), la fin enregistrée reste.
const IDLE_MAX = 3600e3, IDLE_TAIL = 10*60e3;
const lastActT = s => { const ts = (s.parts || []).flatMap(p => (p.events || []).map(e => e.t || 0)).filter(Boolean); return ts.length ? Math.max(s.date, ...ts) : null; };
const sessEnd = s => { if (!s.end) return s.end; const l = lastActT(s); return l && s.end - l > IDLE_MAX ? l + IDLE_TAIL : s.end; };
const sessMs = s => { const e = sessEnd(s) || s.date; return Math.max(0, e - s.date - pausedMs(s, s.date, e)); };
const sessMin = s => s.end ? Math.max(1, Math.round(sessMs(s)/60000)) : 0;
const openPause = s => s && (s.pauses || []).find(p => !p.b);
function toast(msg, act){ toastQ.push({msg, act}); if (!toastBusy) nextToast(); }
function hideToast(){
  const t = $('#toast'); clearTimeout(toastTimer); t.onclick = null;
  t.classList.remove('show'); setTimeout(nextToast, 350);
}
function nextToast(){
  const t = $('#toast'), q = toastQ.shift();
  if (!q){ toastBusy = false; return; }
  toastBusy = true;
  t.innerHTML = iconText(q.msg) + (q.act ? `<span class="tgo">${ui('right')}</span>` : '');
  t.classList.toggle('tap', !!q.act); t.classList.add('show');
  t.onclick = q.act ? () => { sfx.tap(); hideToast(); closeSheet(); q.act(); } : null;
  toastTimer = setTimeout(hideToast, q.act ? 4000 : 2300);
}
function animNum(el, to){
  const from = el._v ?? to, t0 = performance.now(), d = 500;
  cancelAnimationFrame(el._r); el._v = to;
  if (reducedMotion()){ el.textContent = fmt(to); return; }
  const step = now => {
    const k = Math.min(1, (now - t0)/d), e = 1 - Math.pow(1-k, 3);
    el.textContent = fmt(Math.round(from + (to - from)*e));
    if (k < 1) el._r = requestAnimationFrame(step);
  };
  el._r = requestAnimationFrame(step);
}
function restartAnim(el, cls){ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

