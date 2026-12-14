/* Nobbo · Rappels, suppression de compte, notifications, ami par QR code. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Rappels : flamme du samedi soir, bilan du dimanche soir (41_rappels.sql) ----------
   Le téléphone publie un petit résumé (flamme, semaine en cours et précédente), lisible par le compte seul ; le serveur
   envoie les notifications à l'heure de Paris. Publié quelques secondes après un changement, seulement s'il a changé. */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nudgePrefs = () => ({flame:true, recap:true, recapAt:'dim', ...(S.nudge || {})});
function nudgeData(){
  const me = meP(); if (!me) return null;
  const list = partsOf(me.id), f = streakInfo(new Set(list.map(x => weekIdx(x.d))));
  const last = list.reduce((m, x) => Math.max(m, x.d), 0), mon = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  const W = periodRange('week', 0), cur = periodData(me.id, W), prev = periodData(me.id, periodRange('week', 1)), prev2 = periodData(me.id, periodRange('week', 2)), pr = nudgePrefs();
  // Semaine d'avant aussi (48) : le bilan du lundi matin se fait sur elle si la nouvelle semaine est déjà publiée
  return {streak:Math.min(1000, f.n), last_week:last ? ymd(mon(last)) : null, week_start:ymd(W[0]), week_n:Math.min(100, cur.n), week_pts:Math.round(cur.pts),
    week_blocs:cur.blocs, week_prev:Math.round(prev.pts), flame_on:pr.flame !== false, recap_on:pr.recap !== false,
    recap_at:pr.recapAt === 'lun' ? 'lun' : 'dim', prev_n:Math.min(100, prev.n), prev_blocs:prev.blocs, week_prev2:Math.round(prev2.pts)};
}
let nudgeTimer = null, nudgeSent = '';
try { nudgeSent = localStorage.getItem('nobo.nudge') || ''; } catch(e){}
function nudgeSoon(ms = 6000){ if (IS_DEMO) return; clearTimeout(nudgeTimer); nudgeTimer = setTimeout(nudgeSync, ms); }
async function nudgeSync(){
  if (IS_DEMO || !NoboSync.user()) return;
  // Suppression qu'on peut encore annuler : on attend la fermeture de la bulle
  if (UNDO) return nudgeSoon(2000);
  const d = nudgeData(); if (!d) return;
  const sig = NoboSync.user().id + JSON.stringify(d);
  if (sig === nudgeSent) return;
  try {
    await NoboSync.rest('POST', 'nudges?on_conflict=user_id', {...d, updated_at:new Date().toISOString()}, 'resolution=merge-duplicates,return=minimal');
    nudgeSent = sig; try { localStorage.setItem('nobo.nudge', sig); } catch(e){}
  } catch(e){}
}

/* ---------- Widgets de l'appli iPhone (ios/App/NobboWidget) ----------
   Le téléphone dépose un petit résumé (flamme, semaine, prochaine séance, séance en cours) dans le tiroir partagé avec les
   widgets, par le module natif NobboWidget (ios/App/App/NobboNatif.swift). Seulement dans l'appli iPhone, quelques secondes
   après un changement, au retour dans l'appli et en la quittant, et seulement s'il a changé. Mêmes noms que NobboData (Swift). */
function widgetData(){
  const me = meP(); if (!me) return null;
  const list = partsOf(me.id), f = streakInfo(new Set(list.map(x => weekIdx(x.d)))), W = periodRange('week', 0), wk = periodData(me.id, W);
  const p = planOn() ? nextPlan() : null, s = cur(), mine = s && s.parts.find(q => q.pid === me.id);
  const lvOf = bl => LEVELS.map((_, i) => bl.filter(e => e.lv === i).length), wb = wk.list.flatMap(x => blocsOf(x.p));
  return {name:me.name, streak:f.n, done:f.thisWeek, week:+W[0], n:wk.n, pts:Math.round(wk.pts), blocs:wb.length, lv:lvOf(wb),
    next:p ? {t:p.title || 'Séance', at:Date.parse(p.starts_at), gym:p.gym || '', with:planYes(p).filter(m => m.user_id !== NoboSocial.uid()).slice(0, 3).map(m => planWho(m.user_id).name)} : null,
    live:mine ? {pts:Math.round(total(mine)), blocs:blocsOf(mine).length, lv:lvOf(blocsOf(mine)), since:s.date} : null};
}
let widgetTimer = null, widgetSent = '';
// Module natif : rangé avec les autres dans Capacitor.Plugins (registerPlugin n'existe qu'avec @capacitor/core, absent ici)
const widgetNative = () => { const C = window.Capacitor || {}; return (C.Plugins && C.Plugins.NobboWidget) || (C.registerPlugin ? C.registerPlugin('NobboWidget') : null); };
function widgetSoon(ms = 3000){ if (!IS_NATIVE || IS_DEMO) return; clearTimeout(widgetTimer); widgetTimer = setTimeout(widgetSync, ms); }
async function widgetSync(){
  const W = IS_NATIVE && !IS_DEMO ? widgetNative() : null; if (!W) return;
  const d = widgetData(); if (!d) return;
  const json = JSON.stringify(d); if (json === widgetSent) return;
  try { await W.set({json}); widgetSent = json; }
  catch(e){ if (typeof NoboErrors !== 'undefined') NoboErrors.report(e, 'widget'); }
}
// La semaine et la séance prévue changent aussi sans rien noter : au retour dans l'appli ; en la quittant, tout de suite
document.addEventListener('visibilitychange', () => widgetSoon(document.visibilityState === 'hidden' ? 0 : 1500));

/* ---------- Activité en direct de la séance (écran verrouillé, Dynamic Island : NobboWidgetLiveActivity.swift) ----------
   Ma partie de la séance en cours : blocs par couleur (points et objectif envoyés mais plus affichés, v190), flashs, début du chrono (décalé des pauses finies, pour
   qu'il tourne tout seul), pause. Fin de séance : le résumé reste un quart d'heure ; séance abandonnée : retirée tout de suite.
   Mêmes noms que NobboLivePayload (NobboNatif.swift). */
// Séance terminée, abandonnée ou rien en cours : activité retirée tout de suite (v187 : le résumé « Séance terminée » restait 15 min
// sur l'écran verrouillé alors qu'on a le récap sous les yeux)
function actvData(){
  const s = cur();
  if (!s || s.done || s.editing) return {end:true};
  return actvPart(s) || {end:true};
}
// Couleur de l'activité sur l'écran verrouillé (Réglages → Séances, appli iPhone) : mêmes clés que pal() dans NobboWidgetLiveActivity.swift
const LIVE_THEMES = [['nuit', 'Nuit', '#16202E'], ['noir', 'Noir', '#000000'], ['clair', 'Clair', '#F8F9F6'], ['bleu', 'Bleu', '#315BE8'], ['lilas', 'Lilas', '#6B4FD8']];
const liveTheme = () => LIVE_THEMES.some(t => t[0] === S.liveTheme) ? S.liveTheme : 'nuit';
function liveRows(){
  if (!IS_NATIVE || !widgetNative()) return '';
  return `<div class="srow wallrow"><span class="ri">${ui('clock')}</span><b>Écran verrouillé<small>Couleur de la séance en cours, sur l’écran verrouillé</small></b></div>
      <div class="themes livethemes">${LIVE_THEMES.map(([k, l, c]) => `<button class="${liveTheme() === k ? 'on' : ''}" data-a="setLiveTheme" data-v="${k}" aria-pressed="${liveTheme() === k}"><i style="background:${c}"></i>${l}</button>`).join('')}</div>`;
}
function actvPart(s){
  const me = meP(), p = (me && s.parts.find(q => q.pid === me.id)) || s.parts[0]; if (!p) return null;
  const done = (s.pauses || []).filter(x => x.b).reduce((t, x) => t + Math.max(0, x.b - x.a), 0), op = openPause(s), bl = blocsOf(p);
  const lv = LEVELS.map((_, i) => bl.filter(e => e.lv === i).length), stop = s.done ? sessEnd(s) : op ? op.a : 0;
  return {id:s.id, title:s.title || 'Séance', pts:Math.round(total(p)), goal:Math.round(p.goal || 0), blocs:bl.length, flashs:bl.filter(e => e.fl).length, lv,
    start:s.date + done, paused:!!op, el:stop ? Math.round(Math.max(0, stop - s.date - pausedMs(s, s.date, stop))/1000) : 0, with:s.parts.length - 1, th:liveTheme()};
}
let actvTimer = null, actvSent = '';
function actvSoon(ms = 600){ if (!IS_NATIVE || IS_DEMO) return; clearTimeout(actvTimer); actvTimer = setTimeout(actvSync, ms); }
async function actvSync(){
  const W = IS_NATIVE && !IS_DEMO ? widgetNative() : null; if (!W || !W.live) return;
  const d = actvData(), json = JSON.stringify(d); if (json === actvSent) return;
  try { await W.live({json}); actvSent = json; }
  catch(e){ if (typeof NoboErrors !== 'undefined') NoboErrors.report(e, 'live'); }
}

/* ---------- Apple Santé (appli iPhone : module natif NobboSante, NobboNatif.swift) ----------
   Chaque séance terminée où je grimpe devient un entraînement « Escalade » en salle (début, fin = sessEnd, pauses ; ma partie).
   Réglage propre au téléphone (nobo.health : on, since = activation, sent = {id: empreinte}) : séances finies depuis l'activation,
   les anciennes sur demande ; une séance déjà envoyée puis modifiée est renvoyée (elle remplace l'ancienne), une séance supprimée
   (S.tomb, ici ou sur un autre appareil) est retirée de Santé. Rien ne part pendant la bulle « Annuler ». */
const santeNative = () => { const C = window.Capacitor || {}; return (IS_NATIVE && !IS_DEMO && C.Plugins && C.Plugins.NobboSante) || null; };
function healthPrefs(){ try { return JSON.parse(localStorage.getItem('nobo.health')) || {}; } catch(e){ return {}; } }
function healthKeep(h){ try { localStorage.setItem('nobo.health', JSON.stringify(h)); } catch(e){} }
const healthOn = () => !!santeNative() && healthPrefs().on === true;
const HEALTH_MAX = 12*3600e3;
// Ma partie d'une séance terminée, prête pour Santé (null si je n'y grimpe pas ou si elle n'est pas finie)
function healthSeance(s){
  const me = meP(); if (!me || !s.done || s.editing || !s.end) return null;
  const p = s.parts.find(q => q.pid === me.id), end = sessEnd(s); if (!p || !(end > s.date)) return null;
  // Séance sans aucune action, ou de plus de 12 h (oubliée sans action pour la ramener : vu en v185, 14 jours refusés par Santé, 4 jours au
  // plus) : rien de vrai à enregistrer comme entraînement
  if (!(p.events || []).length || end - s.date > HEALTH_MAX) return null;
  return {id:s.id, start:s.date, end, pauses:(s.pauses || []).filter(x => x.b && x.a < end).map(x => [x.a, Math.min(x.b, end)]),
    blocs:blocsOf(p).length, pts:Math.round(total(p))};
}
const healthSig = d => [d.start, d.end, d.pauses.length, d.blocs, d.pts].join('|');
// À envoyer : nouvelles depuis l'activation (toutes avec past), et celles déjà envoyées qui ont changé
function healthTodo(past){
  const h = healthPrefs(), sent = h.sent || {};
  return S.sessions.map(healthSeance).filter(d => d && (sent[d.id] ? sent[d.id] !== healthSig(d) : past || d.end >= (h.since || Infinity)));
}
let healthTimer = null, healthBusy = false;
function healthSoon(ms = 8000){ if (!healthOn()) return; clearTimeout(healthTimer); healthTimer = setTimeout(healthSync, ms); }
async function healthSync(past){
  const N = santeNative(); if (!N || healthBusy || !healthPrefs().on) return 0;
  if (UNDO){ healthSoon(); return 0; }
  healthBusy = true; let n = 0;
  const h = healthPrefs(); h.sent = h.sent || {};
  try {
    for (const id of Object.keys(h.sent).filter(id => (S.tomb || {})[id])){ await N.remove({id}); delete h.sent[id]; healthKeep(h); }
    for (const d of healthTodo(past === true)){ await N.save({json:JSON.stringify(d)}); h.sent[d.id] = healthSig(d); healthKeep(h); n++; }
  } catch(e){
    // Autorisation retirée dans Santé : le réglage repasse sur « non » (le réactiver explique où l'autoriser)
    if (/refus/.test(e && e.message)){ h.on = false; healthKeep(h); }
    else if (typeof NoboErrors !== 'undefined') NoboErrors.report(e, 'sante');
  } finally { healthBusy = false; }
  return n;
}
// Carte de l'accueil (homeCard) : une fois qu'une séance est finie dans l'appli iPhone, jusqu'à « Activer » ou la croix
function healthCard(){
  let hidden = false; try { hidden = !!localStorage.getItem('nobo.health.card'); } catch(e){}
  if (hidden || !santeNative() || healthPrefs().on || !meP() || !S.sessions.some(s => healthSeance(s))) return '';
  return `<div class="pushcard healthcard">${sym('❤️')}<span><b>Tes séances dans Santé</b><small>En entraînements « Escalade »</small></span>
    <button class="btn" data-a="healthCardOn">Activer</button><button class="icon" data-a="healthCardHide" aria-label="Plus tard">✕</button></div>`;
}
// Réglages → Séances
function healthRows(){
  if (!santeNative()) return '';
  const on = healthOn(), n = on ? healthTodo(true).length : 0;
  return `<div class="srow"><span class="ri">${sym('❤️')}</span><b>Apple Santé<small>${on ? 'Tes séances y sont enregistrées comme entraînements « Escalade »' : 'Enregistre tes séances comme entraînements « Escalade »'}</small></b><button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="Apple Santé" data-a="healthToggle"></button></div>
      ${n ? `<button class="srow" data-a="healthPast"><span class="ri"></span><b>Ajouter mes séances passées<small>${plural(n, 'séance')} pas encore dans Santé</small></b><i>›</i></button>` : ''}`;
}

/* ---------- Types de notifications (48_notifications_choix.sql) ----------
   Chacun coupe les types qu'il ne veut pas : retenus dans S.notifOff (synchronisé) et publiés dans notif_prefs, que la fonction push
   respecte sur tous ses appareils. Rappels (flamme, bilan) : réglés à part (nudges). */
const NOTIF_CATS = [['amis', 'users', 'Amis', 'Demandes d’ami, nouvel ami'], ['messages', 'chat', 'Messages', 'Messages et mentions'],
  ['bravos', '👍', 'Bravos', 'Bravos et réactions sur tes séances'], ['commentaires', '📝', 'Commentaires', 'Sur tes séances et les autres'],
  ['jaime', '❤️', 'J’aime', 'Sur tes messages et commentaires'], ['seances', '🧗', 'Séances des amis', 'Un ami a grimpé, séance reçue, invitation'],
  ['agenda', '📅', 'Séances prévues', 'Invitations, changements, rappels'], ['defis', '🏆', 'Défis', 'Invitations, dépassements, résultats'], ['salles', '📣', 'Mes salles', 'Annonces et évènements des salles suivies']];
const notifOff = () => Array.isArray(S.notifOff) ? S.notifOff.filter(k => NOTIF_CATS.some(c => c[0] === k)) : [];
function notifSheet(){
  const off = notifOff();
  openSheet(`<h2>Choisir mes notifications</h2><p class="hint">Coupe ce que tu ne veux pas recevoir. Ça vaut pour tous tes appareils.</p>
    <div class="list">${NOTIF_CATS.map(([k, ic, t, d]) => { const on = !off.includes(k);
      return `<div class="srow"><span class="ri">${ic === 'chat' ? ui('chat') : sym(ic)}</span><b>${t}<small>${d}</small></b><button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${t}" data-a="notifCat" data-v="${k}"></button></div>`; }).join('')}</div>
    <button class="btn big" data-a="closeSheet">OK</button>`);
}
let notifSent = '';
try { notifSent = localStorage.getItem('nobo.notifoff') || ''; } catch(e){}
async function notifSync(){
  if (IS_DEMO || !NoboSync.user() || !Array.isArray(S.notifOff)) return;
  const off = notifOff(), sig = NoboSync.user().id + off.join();
  if (sig === notifSent) return;
  try {
    await NoboSync.rest('POST', 'notif_prefs?on_conflict=user_id', {off, updated_at:new Date().toISOString()}, 'resolution=merge-duplicates,return=minimal');
    notifSent = sig; try { localStorage.setItem('nobo.notifoff', sig); } catch(e){}
  } catch(e){}
}

/* ---------- Suppression de compte ---------- */
// Compte ouvert avec Apple, sur l'appli iPhone : sa suppression révoque aussi l'accès Apple (exigé par Apple ; fonction serveur « apple »)
const appleAccount = () => !!appleNative() && ((NoboSync.user() || {}).prov || []).includes('apple');
function deleteAccountSheet(){
  openSheet(`<div class="cfm"><h2>Supprimer ton compte ?</h2>
    <p>Ton compte et tout ce qui est en ligne seront effacés <b>définitivement</b> : tes séances synchronisées, ta carte de visite, tes amis, les séances partagées, les bravos et les commentaires.</p></div>
    <label class="delwipe"><input type="checkbox" id="delwipe"> Effacer aussi les données de ce téléphone</label>
    <label class="lbl" for="delconfirm">Pour confirmer, tape <b>SUPPRIMER</b></label>
    <input id="delconfirm" class="inp" autocomplete="off" autocapitalize="characters" spellcheck="false">
    ${appleAccount() ? '<p class="hint">Tu t’es connecté avec Apple : Apple te demandera de confirmer, pour que Nobbo n’ait plus accès à ton identifiant Apple.</p>' : ''}
    <p class="lgerr" id="delerr"></p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn red" data-a="deleteAccountGo" id="delgo" disabled>Supprimer</button></div>`);
  $('#delconfirm').addEventListener('input', e => { $('#delgo').disabled = e.target.value.trim().toUpperCase() !== 'SUPPRIMER'; });
}

/* ---------- Notifications ---------- */
function bellBtn(){
  if (IS_DEMO || !NoboSync.user()) return '';
  const n = NoboSocial.unread();
  NoboPush.setBadge(n);
  return `<button class="icon bell" data-a="openNotifs" aria-label="Notifications${n ? ` (${n} nouvelles)` : ''}">${ui('bell')}${n ? `<b class="bell-n">${n > 9 ? '9+' : n}</b>` : ''}</button>`;
}
function pushCard(){
  let hidden = false; try { hidden = !!localStorage.getItem('nobo.push.card'); } catch(e){}
  if (IS_DEMO || !NoboSync.user() || !S.me || hidden || NoboPush.state() !== 'off') return '';
  return `<div class="pushcard">${ui('bell')}<span><b>Active les notifications</b><small>Bravos et demandes d'ami, même appli fermée</small></span>
    <button class="btn" data-a="pushOn">Activer</button><button class="icon" data-a="pushCardHide" aria-label="Plus tard">✕</button></div>`;
}
const pushText = () => ({on:"Demandes d'ami, bravos, séances de tes amis", off:'Désactivées',
  denied:'Bloquées : autorise Nobbo dans Réglages → Notifications du téléphone',
  'needs-install':"Ajoute Nobbo à l'écran d'accueil (Safari → Partager) pour les activer",
  unsupported:'Pas disponibles sur ce navigateur', unknown:''})[NoboPush.state()] || '';
function requestCards(){
  if (IS_DEMO || !NoboSync.user()) return '';
  return NoboSocial.incoming().map(a => `<div class="reqcard">${avatar(a, 44)}<span class="rq-t"><b>${esc(a.name)}</b><small>veut être ton ami</small></span>
    <button class="btn" data-a="acceptFriend" data-id="${a.id}">Accepter</button><button class="icon" data-a="declineFriend" data-id="${a.id}" aria-label="Refuser">✕</button></div>`).join('') + guestMatchCards()
    + NoboSocial.pendingInvites().map(inviteCard).join('') + NoboSocial.pendingTransfers().map(transferCard).join('');
}
const invWho = id => NoboSocial.account(id) || {name:'Un ami', color:'#BEEAE6'};
function inviteCard(i){
  return `<div class="reqcard invcard">${avatar(invWho(i.from_user), 44)}<span class="rq-t"><b>${esc(i.from_name || invWho(i.from_user).name)}</b><small>veut grimper avec toi${i.title ? ` · ${esc(i.title)}` : ''}</small></span>
    <button class="btn" data-a="acceptInvite" data-id="${i.id}">Accepter</button><button class="icon" data-a="declineInvite" data-id="${i.id}" aria-label="Refuser l’invitation">✕</button></div>`;
}
function transferCard(t){
  const n = ((t.data && t.data.sessions) || []).length;
  return `<div class="reqcard invcard">${avatar(invWho(t.from_user), 44)}<span class="rq-t"><b>${esc(t.from_name || invWho(t.from_user).name)}</b><small>t'envoie ${n > 1 ? n + ' séances' : 'une séance'} pour ton historique</small></span>
    <button class="btn" data-a="acceptTransfer" data-id="${t.id}">Ajouter</button><button class="icon" data-a="declineTransfer" data-id="${t.id}" aria-label="Refuser l’envoi">✕</button></div>`;
}
const timeAgo = t => { const m = Math.round((Date.now() - t)/60000);
  return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m/60)} h` : m < 2880 ? 'hier' : new Date(t).toLocaleDateString('fr-FR', {day:'numeric', month:'short'}); };
function notifGo(n){
  if (!n) return A.openNotifs();
  if (n.type === 'plan' || n.type === 'planAns') return A.openPlan({dataset:{id:n.plan.id}});
  if (n.type === 'defi' || n.type === 'defiAns' || n.type === 'defiEnd') return A.openDefi({dataset:{id:n.defi.id}});
  const el = {dataset:{id:n.sid, c:'1'}};
  if (n.type === 'kudos'){ delete el.dataset.c; return A.openRecap(el); }
  if (n.type === 'clike' && n.owner === NoboSocial.uid() || n.type === 'comment' && !n.reply) return A.openRecap(el);
  if (n.type === 'clike' || n.type === 'comment'){ el.dataset.o = n.owner; return A.openFSession(el); }
  return A.openNotifs();
}
// Centre de notifications rangé par jour : « Aujourd'hui », « Hier », puis « Il y a 3 jours » (avec la date)
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const daysAgo = t => Math.round((dayStart(Date.now()) - dayStart(t))/864e5);
const notifWhen = t => daysAgo(t) < 1 ? timeAgo(t) : new Date(t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
function notifDays(list, item){
  const groups = [];
  list.forEach(n => { const d = Math.max(0, daysAgo(n.at)), g = groups[groups.length - 1]; if (g && g.d === d) g.list.push(n); else groups.push({d, at:n.at, list:[n]}); });
  return groups.map(g => {
    const date = new Date(g.at).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'});
    const label = g.d === 0 ? "Aujourd'hui" : g.d === 1 ? 'Hier' : `Il y a ${g.d} jours`;
    return `<div class="section-heading nday"><h2>${label}</h2>${g.d > 1 ? `<span>${date}</span>` : ''}</div>${g.list.map(item).join('')}`;
  }).join('');
}
function notifsView(){
  const list = NoboSocial.notifications(), since = V.since;
  const who = n => n.acc || {name:'Un ami', emoji:'🦎', color:'#BEEAE6'};
  return `<header class="top"><button class="icon" data-a="home" aria-label="Retour">${ui('left')}</button><div class="ttl">Notifications</div><span class="icon ghost"></span></header>
  <main class="pad">${pushCard()}${list.length ? notifDays(list, n => n.type === 'defi'
    ? `<div class="notif ${n.at > since ? 'new' : ''}">${avatar(who(n), 44)}<span class="nt" data-a="openDefi" data-id="${n.defi.id}" role="button"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> te lance un défi : ${esc(defiName(n.defi))} · ${defiUntil(n.defi)}<small>${notifWhen(n.at)}</small></span>
        <button class="btn" data-a="defiAnswer" data-id="${n.defi.id}" data-v="in">Je relève</button><button class="icon" data-a="defiAnswer" data-id="${n.defi.id}" data-v="out" aria-label="Non merci">✕</button></div>`
    : n.type === 'defiAns'
    ? `<button class="notif ${n.at > since ? 'new' : ''}" data-a="openDefi" data-id="${n.defi.id}">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> ${n.status === 'in' ? 'relève ton défi' : 'passe son tour'} : ${esc(defiName(n.defi))}<small>${notifWhen(n.at)}</small></span><span class="nk">${sym(n.status === 'in' ? '💪' : '✋')}</span></button>`
    : n.type === 'defiEnd'
    ? `<button class="notif ${n.at > since ? 'new' : ''}" data-a="openDefi" data-id="${n.defi.id}"><span class="nico">${sym(defiWon(n.defi) ? '🏆' : '🏁')}</span><span class="nt"><b>${n.defi.mode === 'ensemble' && n.defi.reached_at ? 'Défi réussi' : 'Défi terminé'}</b> : ${esc(defiName(n.defi))} · ${esc(defiResult(n.defi))}<small>${notifWhen(n.at)}</small></span></button>`
    : n.type === 'plan'
    ? `<div class="notif ${n.at > since ? 'new' : ''}">${avatar(who(n), 44)}<span class="nt" data-a="openPlan" data-id="${n.plan.id}" role="button"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> propose une séance : ${esc(planTitle(n.plan))} · ${planWhen(n.plan)}${n.plan.gym ? ' · ' + esc(n.plan.gym) : ''}<small>${notifWhen(n.at)}</small></span>
        <button class="btn" data-a="planAnswer" data-id="${n.plan.id}" data-v="yes">Je viens</button><button class="icon" data-a="planAnswer" data-id="${n.plan.id}" data-v="no" aria-label="Je ne viens pas">✕</button></div>`
    : n.type === 'planAns'
    ? `<button class="notif ${n.at > since ? 'new' : ''}" data-a="openPlan" data-id="${n.plan.id}">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> ${n.status === 'yes' ? 'vient' : n.status === 'maybe' ? 'viendra peut-être' : 'ne vient pas'} : ${esc(planTitle(n.plan))} · ${planWhen(n.plan)}<small>${notifWhen(n.at)}</small></span><span class="nk">${PSTAT[n.status][0]}</span></button>`
    : n.type === 'invite'
    ? `<div class="notif ${n.at > since ? 'new' : ''}">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> veut grimper avec toi${n.inv.title ? ` · « ${esc(n.inv.title)} »` : ''}<small>${notifWhen(n.at)}</small></span>
        <button class="btn" data-a="acceptInvite" data-id="${n.inv.id}">Accepter</button><button class="icon" data-a="declineInvite" data-id="${n.inv.id}" aria-label="Refuser l’invitation">✕</button></div>`
    : n.type === 'transfer'
    ? `<div class="notif ${n.at > since ? 'new' : ''}">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> t'envoie ${(n.tr.data.sessions || []).length > 1 ? (n.tr.data.sessions || []).length + ' séances' : 'une séance'}<small>${notifWhen(n.at)}</small></span>
        <button class="btn" data-a="acceptTransfer" data-id="${n.tr.id}">Ajouter</button><button class="icon" data-a="declineTransfer" data-id="${n.tr.id}" aria-label="Refuser l’envoi">✕</button></div>`
    : n.type === 'clike'
    ? `<button class="notif ${n.at > since ? 'new' : ''}" ${n.owner === NoboSocial.uid() ? 'data-a="openRecap"' : `data-a="openFSession" data-o="${n.owner}"`} data-id="${esc(n.sid)}" data-c="1">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> a aimé ton commentaire : « ${esc(n.body.length > 70 ? n.body.slice(0, 67) + '…' : n.body)} »<small>${notifWhen(n.at)}</small></span><span class="nk">${noboIcon('heart')}</span></button>`
    : n.type === 'inviteAns'
    ? `<div class="notif ${n.at > since ? 'new' : ''}">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> ${n.inv.status === 'accepted' ? 'grimpe avec toi' : "a refusé ton invitation"}${n.inv.title ? ` · « ${esc(n.inv.title)} »` : ''}<small>${notifWhen(n.at)}</small></span><span class="nk">${sym(n.inv.status === 'accepted' ? 'circle-check' : '✋')}</span></div>`
    : n.type === 'request'
    ? `<div class="notif ${n.at > since ? 'new' : ''}">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> veut être ton ami<small>${notifWhen(n.at)}</small></span>
        <button class="btn" data-a="acceptFriend" data-id="${n.id}">Accepter</button><button class="icon" data-a="declineFriend" data-id="${n.id}" aria-label="Refuser">✕</button></div>`
    : n.type === 'comment'
    ? `<button class="notif ${n.at > since ? 'new' : ''}" ${n.reply ? `data-a="openFSession" data-o="${n.owner}"` : 'data-a="openRecap"'} data-id="${esc(n.sid)}" data-c="1">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> ${n.mention ? "t'a mentionné" : n.reply ? 'a répondu' : 'a commenté'} : « ${esc(n.body.length > 80 ? n.body.slice(0, 77) + '…' : n.body)} »<small>${notifWhen(n.at)}</small></span><span class="nk">${ui('chat')}</span></button>`
    : `<button class="notif ${n.at > since ? 'new' : ''}" data-a="openRecap" data-id="${esc(n.sid)}">${avatar(who(n), 44)}<span class="nt"><b>${esc(who(n).name)}${certBadge(n.id, 14)}</b> ${n.kind && n.kind !== 'bravo' ? `a réagi ${reactEmo(n.kind)} à ta séance` : "t'a dit bravo"}${(S.sessions.find(s => s.id === n.sid) || {}).title ? ` pour « ${esc(S.sessions.find(s => s.id === n.sid).title)} »` : ''}<small>${notifWhen(n.at)}</small></span><span class="nk">${noboIcon('thumbs-up')}</span></button>`)
    : `<div class="empty"><strong>Rien de neuf pour l'instant.</strong>Les demandes d'ami, les invitations à grimper et les bravos de tes amis arriveront ici.</div>`}
  </main>`;
}

function meCard(){
  if (IS_DEMO || !NoboSync.user() || S.me || !S.profiles.length) return '';
  return `<button class="mecard" data-a="pickMe">${noboIcon('users-round')}<span><b>Quel grimpeur est toi ?</b><small>Pour partager tes séances avec tes amis</small></span>${ui('right')}</button>`;
}
function pickMeSheet(){
  openSheet(`<h2>Quel grimpeur est toi ?</h2><p class="hint lghint">Ce profil devient ton compte : l'onglet <b>Profil</b> l'affiche, et tes amis voient ses séances (sauf celles que tu mets en privé). Les autres profils du téléphone restent privés.</p>
    <div style="display:grid;gap:10px">${S.profiles.map(p => `<button class="pickc ${S.me === p.id ? 'on' : ''}" data-a="setMe" data-id="${p.id}">${avatar(p, 44)}<span><b>${esc(p.name)}</b><small>${dot(p.max)} Max ${lvName(p.max)}</small></span><i class="chk">✓</i></button>`).join('')}</div>`);
}
function friendsView(){
  // Titre au milieu (v195) ; défis et agenda passent à gauche pour ne pas le chevaucher, « + Ajouter » reste à droite
  const on = !IS_DEMO && NoboSync.user() && S.me;
  const head = `<header class="top maintop"><span class="mt-l fr-acts">${on ? `<button class="icon" data-a="openDefis" aria-label="Défis">${sym('🏆')}</button><button class="icon" data-a="openAgenda" aria-label="Agenda des séances">${sym('📅')}</button>` : ''}</span>
    <h1 class="mtitle mt-c">Amis</h1><span class="mt-r">${on ? '<button class="text-action" data-a="addFriend">+ Ajouter</button>' : ''}</span></header>`;
  if (IS_DEMO) return head + '<main class="pad"><div class="empty">Pas d’amis en mode démonstration.</div></main>';
  if (!NoboSync.user()) return head + `<main class="pad"><div class="frcard"><b>Grimpe avec tes amis</b><p>Connecte-toi pour ajouter tes amis, voir leurs séances et leur dire bravo.</p><button class="btn blue" data-a="login">Se connecter</button></div>${guestsHTML()}</main>`;
  if (!meP()) return head + `<main class="pad">${noProfileHTML()}</main>`;
  const fr = NoboSocial.friends(), out = NoboSocial.outgoing();
  const convs = NoboSocial.conversations();
  return head + `<main class="pad">
    ${requestCards()}
    ${fr.length ? `<div class="section-heading convh"><h2>Messages</h2><button class="text-action" data-a="newGroup">+ Groupe</button></div>
      ${convs.length ? convs.map(convRow).join('') : '<p class="hint">Écris à un ami depuis son profil, ou crée un groupe.</p>'}<h2 class="convh">Mes amis</h2>` : ''}
    ${fr.length ? `<div class="frgrid">${fr.map(a => `<button class="frtile" data-a="openFriend" data-id="${a.id}">${avatar(a, 84)}<b>${esc(a.name)}${certBadge(a.id, 15)}</b></button>`).join('')}</div>` : ''}
    ${!fr.length && !NoboSocial.incoming().length ? `<div class="empty"><strong>Pas encore d'amis.</strong>Envoie ton code à tes potes de grimpe pour voir leurs séances et leur dire bravo.</div><button class="btn big" style="width:100%;margin-top:12px" data-a="addFriend">Ajouter un ami</button>` : ''}
    ${out.length ? `<p class="hint">En attente de réponse : ${out.map(a => esc(a.name)).join(', ')}</p>` : ''}
    ${guestsHTML()}
  </main>`;
}
/* ---------- Ajouter un ami par QR code ----------
   Mon QR code (lien ${APP_URL}/?ami=CODE) dans « Ajouter un ami » ; « Scanner » lit celui d'un ami avec l'appareil photo.
   Le lien marche aussi depuis l'appareil photo du téléphone (main.js, friendLink). Bibliothèques chargées à la demande
   (public/vendor : qrcode-generator, MIT ; jsQR, Apache 2.0). */
const APP_URL = (window.GRIMPE_CONFIG || {}).appUrl || location.origin; // config.js
const LIBS = {};
const loadLib = (src, name) => LIBS[src] || (LIBS[src] = new Promise((ok, ko) => {
  if (window[name]) return ok(window[name]);
  const el = document.createElement('script'); el.src = src;
  el.onload = () => window[name] ? ok(window[name]) : ko(new Error('bibliothèque absente'));
  el.onerror = () => { delete LIBS[src]; el.remove(); ko(new Error('chargement')); };
  document.head.appendChild(el);
}));
// Code ami dans un texte lu : lien Nobbo (?ami=…) ou le code seul
const codeFrom = t => { const m = String(t || '').trim().match(/[?&]ami=([0-9A-Fa-f]{6})\b/) || String(t || '').trim().match(/^([0-9A-Fa-f]{6})$/); return m ? m[1].toUpperCase() : null; };
// QR toujours foncé sur blanc (lisible par tous les appareils photo, même en thème sombre)
async function drawMyQR(code){
  const box = $('#myqr'); if (!box || !code) return;
  try {
    const qrcode = await loadLib('vendor/qrcode.js', 'qrcode'), q = qrcode(0, 'M'); q.addData(`${APP_URL}/?ami=${code}`); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    if ($('#myqr')) $('#myqr').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR code de ton code ami ${code}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#0E1724"/></svg>`;
  } catch(e){ if ($('#myqr')) $('#myqr').innerHTML = '<p class="hint">QR code indisponible hors ligne : donne ton code.</p>'; }
}
// Scanner : appareil photo arrière, une image analysée toutes les 0,2 s ; s'arrête dès la fenêtre fermée
let QRSCAN = null;
function qrStop(){ if (QRSCAN){ QRSCAN.stream.getTracks().forEach(t => t.stop()); clearTimeout(QRSCAN.t); QRSCAN = null; } }
async function qrScanSheet(){
  qrStop();
  openSheet(`<h2>Scanner le code d'un ami</h2><div class="qrcam"><video id="qrv" playsinline muted autoplay></video><i class="qrframe"></i></div>
    <p class="hint" id="qrmsg">Vise le QR code affiché sur son téléphone (Amis → + Ajouter).</p>
    <button class="btn dark" data-a="addFriend" style="width:100%;margin-top:10px">Taper son code à la place</button>`);
  const say = t => { if ($('#qrmsg')) $('#qrmsg').textContent = t; };
  let stream;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('absent'), {name:'NotFoundError'});
    const [jsQR] = await Promise.all([loadLib('vendor/jsQR.js', 'jsQR')]);
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}, audio:false});
    const v = $('#qrv'); if (!v){ stream.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = stream; await v.play().catch(() => {});
    QRSCAN = {stream, t:null};
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently:true});
    const tick = () => {
      if (!QRSCAN || QRSCAN.stream !== stream) return;
      const vid = $('#qrv'); if (!vid){ qrStop(); return; }
      if (vid.videoWidth){
        const k = Math.min(1, 640/vid.videoWidth); cv.width = Math.round(vid.videoWidth*k); cv.height = Math.round(vid.videoHeight*k);
        cx.drawImage(vid, 0, 0, cv.width, cv.height);
        const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, {inversionAttempts:'dontInvert'});
        if (r && r.data){ const code = codeFrom(r.data); if (code){ qrStop(); qrFound(code); return; } say('Ce QR code n’est pas un code ami Nobbo.'); }
      }
      QRSCAN.t = setTimeout(tick, 200);
    };
    tick();
  } catch(e){
    qrStop();
    say(e.name === 'NotAllowedError' ? 'Nobbo n’a pas accès à l’appareil photo : autorise-le dans les réglages du téléphone, ou tape le code.'
      : e.message === 'chargement' ? 'Pas de réseau pour lancer le scanner : tape le code de ton ami.' : 'Appareil photo indisponible : tape le code de ton ami.');
  }
}
// Code lu (scanner ou lien) : même demande que le code tapé
async function qrFound(code){
  vibrate(30); sfx.select(); closeSheet();
  const r = await addFriendCode(code);
  if (!r.ok) toast(r.text);
}
async function addFriendCode(code){
  if (code === NoboSocial.myCode()) return {ok:false, text:"C'est ton propre code !"};
  try {
    const r = await NoboSocial.addFriend(code);
    if (r.status === 'not_found') return {ok:false, text:'Aucun grimpeur avec ce code.'};
    if (r.status === 'self') return {ok:false, text:"C'est ton propre code !"};
    if (r.status === 'blocked') return {ok:false, text:`Tu as bloqué ${r.name} : débloque d'abord dans Réglages → Personnes bloquées.`};
    if (r.status === 'rate_limited') return {ok:false, text:"Trop d'essais. Réessaie dans une heure."};
    if (r.status === 'accepted'){ sfx.friend(); confetti({n:120}); toast(`🤝 ${r.name} et toi êtes amis !`); render(); return {ok:true}; }
    toast(`📨 Demande envoyée à ${r.name}`); render(); return {ok:true};
  } catch(e){ return {ok:false, text:'📡 Pas de réseau, réessaie'}; }
}
// Lien ?ami=CODE ouvert (appareil photo du téléphone) : gardé jusqu'à ce qu'on soit connecté avec un profil, puis proposé
function friendLink(){
  let code = null; try { code = localStorage.getItem('nobo.ami'); } catch(e){}
  if (!code || IS_DEMO || !NoboSync.user() || !meP() || $('#ov')) return;
  try { localStorage.removeItem('nobo.ami'); } catch(e){}
  if (code === NoboSocial.myCode()) return;
  confirmSheet('Ajouter cet ami ?', `Tu as ouvert le lien du code ami <b>${esc(code)}</b>. Une demande d'ami lui sera envoyée.`, 'Ajouter', '', () => addFriendCode(code).then(r => { if (!r.ok) toast(r.text); }));
}
function friendSheet(){
  const code = NoboSocial.myCode();
  openSheet(`<h2>Ajouter un ami</h2>
    <div class="fcode fqr"><div class="qrbox" id="myqr">${code ? '' : '<p class="hint">Ton code arrive…</p>'}</div><small>Ton ami scanne ce code, ou tape</small><b>${code || '······'}</b>
      <div class="qrbtns"><button class="btn" data-a="qrScan">${noboIcon('camera')} Scanner son code</button><button class="btn dark" data-a="shareCode" ${code ? '' : 'disabled'}>${ui('share')} Envoyer</button></div></div>
    <label class="lbl" for="frcode">Ou tape le code de ton ami</label>
    <input id="frcode" class="inp lgcode" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="A1B2C3">
    <p class="lgerr" id="frerr"></p>
    <div class="row"><button class="btn" data-a="sendFriend" id="frok">Ajouter</button></div>`);
  const inp = $('#frcode');
  inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^0-9A-F]/g, ''); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('#frok').click(); });
  drawMyQR(code);
}
function flameCard(f, st){
  const curW = weekIdx(Date.now()), weeks = Array.from({length:10}, (_, k) => curW - 9 + k);
  return `<div class="flamecard ${f.n ? (f.thisWeek ? 'on' : 'warm') : ''}">
      <div class="fl-top"><span class="fl-ico">${sym("🔥")}</span>
        <div><b>${f.n} semaine${f.n > 1 ? 's' : ''}</b><small>${f.n ? "d'affilée" : 'pas de flamme en ce moment'}</small></div>
        <div class="fl-best"><small>Record</small><b>${st.bestStreak}</b></div></div>
      <div class="fl-weeks">${weeks.map(w => `<i class="${st.weeks.has(w) ? 'on' : ''} ${w === curW ? 'now' : ''}"></i>`).join('')}</div></div>`;
}
// Profil d'un ami : son profil (flamme, chiffres), puis « Ses stats » (page à part, en volets, comme « Mes stats »)
function friendParts(acc){
  const all = NoboSocial.sessionsOf(acc.id);
  if (!all && !V.loading){ V.loading = true; NoboSocial.loadFriend(acc.id); }
  const list = (all || []).map(f => ({p:sharedSession(f).parts[0], d:f.date})).sort((a, b) => a.d - b.d);
  const st = profileStats(list);
  return {all, list, st, more:all ? `${profileStatsHTML(acc, list, st)}
    ${badgesHTML(st)}
    <h2 id="j-seances" data-j="Séances">${sym('🧗')} Ses séances</h2>
    ${all.length ? pageList(all, 'fseances', friendItem) : '<div class="empty">Pas encore de séance partagée.</div>'}` : ''};
}
function fstatsView(){
  const acc = NoboSocial.account(V.id);
  if (!acc) return profilesView();
  const {all, more} = friendParts(acc);
  return `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Stats de ${esc(acc.name)}</div><span class="icon ghost"></span></header>
  <main class="pad pstatspage">${all ? foldSections(more, V.folds || []) : '<div class="empty">Chargement de ses séances…</div>'}</main>`;
}
function friendView(){
  const acc = NoboSocial.account(V.id);
  if (!acc) return profilesView();
  const {all, st} = friendParts(acc), f = streakInfo(st.weeks);
  return `<header class="top"><button class="icon" data-a="${V.back ? 'back' : 'nav'}" data-v="friends" aria-label="Retour">${ui('left')}</button><div class="ttl">${esc(acc.name)}</div><button class="icon" data-a="openChat" data-id="${acc.id}" aria-label="Écrire à ${esc(acc.name)}">${ui('chat')}</button></header>
  <main class="pad">
    <div class="phero">${avatar(acc, 96)}<h1>${esc(acc.name)}${certBadge(acc.id, 24)}</h1><div class="ptags"><span>${dot(acc.max)} Max ${lvName(acc.max)}</span>${NoboSocial.isLive(acc) ? `<button class="livetag" data-a="liveOpen" data-id="${acc.id}"><i class="livedot"></i>${liveTxt(acc)}</button>` : `<span>${noboIcon('users-round')} Ami</span>`}</div></div>
    ${!all ? '<div class="empty">Chargement de ses séances…</div>' : `
    ${flameCard(f, st)}
    <div class="pstats"><div class="st"><b>${st.n}</b><small>séance${st.n > 1 ? 's' : ''}</small></div><div class="st"><b>${st.scAvg}</b><small>score moyen</small></div>
      <div class="st"><b>${st.blocs}</b><small>blocs</small></div><div class="st"><b>${st.fl}</b><small>flashs ${sym("⚡")}</small></div></div>
    <button class="btn big bilanbtn statsbtn" data-a="openFStats" data-id="${acc.id}">${sym("📈")} Ses stats <small>progression, records, niveaux, badges, séances…</small></button>`}
    ${safeLinks(acc.id, acc.name, true)}
  </main>`;
}
function fsessionView(){
  const f = NoboSocial.findSession(V.o, V.id);
  if (!f) return homeView();
  const s = sharedSession(f), p = s.parts[0], acc = f.acc || {name:'Ami', emoji:'🦎', color:'#2BD9C5'}, b = blocsOf(p), fl = b.filter(e => e.fl).length;
  const best = b.length ? Math.max(...b.map(e => e.lv)) : -1, mins = sessMin(s);
  // Même détail que mes séances : couleurs, flashs, styles, renfo, essais ratés, courbe de la séance
  const chips = LEVELS.map((L, lv) => { const n = blocCount(p, lv); return n ? `<span class="chip">${dot(lv)}${L.name} ×${n}</span>` : ''; }).join('') + (fl ? `<span class="chip">${fl} flash${fl > 1 ? 's' : ''}</span>` : '') + styleChips(p) + renfoChips(p);
  const nFail = p.events.filter(e => e.k === 'fail').length, hs = (p.hl || []).filter(hlShown);
  const hl = h => `<div class="hl" style="--hc:${h.lv != null ? LEVELS[h.lv].c : 'var(--gold)'}"><span class="hi">${highlightSymbol(h)}</span><span class="ht"><b>${esc(h.t)}</b><small>${esc(h.s || '')}</small></span></div>`;
  return `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Séance de ${esc(acc.name)}</div><span class="icon ghost"></span></header>
  <main class="pad"><section class="gobi-recap fs-hero"><span class="tapwho" ${whoTap(f.owner)}>${avatar(acc, 72)}</span><h1>${esc(s.title)}</h1>${f.data.recup ? `<div class="fs-tag">${recupTag}</div>` : ''}${f.data.caption ? `<p class="fs-cap">${esc(f.data.caption)}</p>` : ''}${withLine(f.data.with)}
    ${scoreRing(s, p)}<div class="recap-word">${scoreWord(partScore(s, p))}</div>
    <p class="recap-date">${new Date(s.date).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'})}${f.data.gym ? ' · ' + esc(f.data.gym) : ''}${f.data.part.mood ? '<br>' + moodFace(f.data.part.mood) : ''}</p></section>
    <div class="recap-overview"><div><b>${b.length}</b><small>blocs réussis</small></div><div><b>${fl}</b><small>flash${fl > 1 ? 's' : ''}</small></div><div><b>${mins}</b><small>minutes</small></div></div>
    ${kudosBar(f.owner, f.id, true)}
    ${hs.length ? `<section class="recap-highlights"><h2>Moments forts</h2>${hs.slice(0, 3).map(hl).join('')}${hs.length > 3 ? `<details class="recap-more"><summary>Voir les ${hs.length - 3} autres moments</summary>${hs.slice(3).map(hl).join('')}</details>` : ''}</section>` : ''}
    <details class="recap-details" open><summary>Détail et progression</summary><div class="rc">
      <div class="rch"><div><b>${esc(p.name || acc.name)}</b><small>Score ${partScore(s, p)}/100 · ${scoreWord(partScore(s, p))}</small></div><div class="rpts">${partScore(s, p)}<small>/100</small></div></div>
      <div class="rstats"><div class="st"><b>${b.length}</b><small>blocs</small></div><div class="st"><b>${pullsOf(p)}</b><small>tractions</small></div><div class="st"><b>${count(p, 'push')}</b><small>pompes</small></div></div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}${nFail ? `<p class="hint">${nFail} essai${nFail > 1 ? 's ratés enregistrés' : ' raté enregistré'}</p>` : ''}
      ${best >= 0 ? `<p class="hint">Meilleur bloc : ${dot(best)} ${LEVELS[best].name}${best > p.max ? ' · au-dessus de son niveau max' : ''}</p>` : ''}${sessionAnalysis(s, p, true)}</div></details>
    ${commentsHTML(f.owner, f.id)}
    ${f.owner !== NoboSocial.uid() ? `<button class="linkbtn" data-a="reportSession" data-o="${f.owner}" data-id="${esc(f.id)}" data-name="${esc(acc.name)}">Signaler cette séance</button>` : ''}
  </main>`;
}
const recupTag = `<span class="rtag">${noboIcon('coffee')} Séance récup</span>`;
// Titre et légende de la séance (la légende est vue par les amis, sauf séance privée)
function captionRow(s){
  if (!s.done) return '';
  return `<div class="privrow caprow"><b>${esc(s.title)}${s.caption ? `<span class="capt">${esc(s.caption)}</span>` : '<small>Ajoute une légende pour tes amis</small>'}</b><button class="btn ghost" data-a="editCaption" data-id="${s.id}">${s.caption ? 'Modifier' : 'Écrire'}</button></div>`;
}
function captionSheet(s){
  openSheet(`<h2>Titre et légende</h2>
    <label class="lbl" for="captitle">Titre</label>
    <input id="captitle" class="inp" maxlength="60" value="${esc(s.title)}" placeholder="${esc(dayTitle(s.date))}">
    <label class="lbl" for="captext">Légende</label>
    <textarea id="captext" class="inp" maxlength="500" rows="4" placeholder="Raconte ta séance : récup, salle bondée, le rouge qui résiste…">${esc(s.caption || '')}</textarea>
    <p class="hint">${s.private ? 'Séance privée : personne d’autre ne la voit.' : 'Tes amis la voient dans leur fil.'}</p>
    <button class="btn big" data-a="saveCaption" data-id="${s.id}">Enregistrer</button>`);
}
// Séance récup : gardée dans l'historique, les badges, la flamme et les totaux, mais hors moyenne (objectif automatique et comparaisons)
function recupRow(s){
  const me = meP(); if (!me || !s.done || !s.parts.some(p => p.pid === me.id)) return '';
  return `<div class="privrow recuprow"><span class="ri">${noboIcon('coffee')}</span><b>Séance récup<small>${s.recup ? 'Pas comptée dans ta moyenne' : 'Pas en forme ? Elle ne comptera pas dans ta moyenne'}</small></b><button class="tgl ${s.recup ? 'on' : ''}" role="switch" aria-checked="${!!s.recup}" aria-label="Séance récup" data-a="setRecup" data-id="${s.id}"></button></div>`;
}
function privacyRow(s){
  if (IS_DEMO || !NoboSync.user() || !S.me || !s.parts.some(p => p.pid === S.me)) return '';
  return `<div class="privrow"><span class="ri">${ui(s.private ? 'lock' : 'users')}</span><b>Séance privée<small>${s.private ? 'Tes amis ne la voient pas' : 'Visible dans le fil de tes amis'}</small></b><button class="tgl ${s.private ? 'on' : ''}" role="switch" aria-checked="${!!s.private}" aria-label="Séance privée" data-a="setPrivate" data-id="${s.id}"></button></div>`;
}
// Bravos et réactions reçus sur ma séance (récap) : sous les lignes de réglage, jamais coincés entre deux
function kudosLine(s){
  if (IS_DEMO || !NoboSync.user() || !S.me || s.private || !s.parts.some(p => p.pid === S.me)) return '';
  const k = NoboSocial.kudosFor(NoboSocial.uid(), s.id);
  return k.length ? `<div class="kline recapk">${topKinds(k, 'bravo').map(x => emo(reactEmo(x))).join('')} ${kudosNames(k)} ${k.every(x => (x.kind || 'bravo') === 'bravo') ? (k.length > 1 ? "t'ont dit bravo" : "t'a dit bravo") : (k.length > 1 ? 'ont réagi' : 'a réagi')}</div>` : '';
}

/* ---------- Carte d’entrée de la salle (v186) ----------
   S.cards [{id, name, code, fmt}] : synchronisées avec le compte, jamais envoyées aux amis. Une carte par réseau de salles : « Climb Up »
   ouvre toutes les salles dont le nom commence par « Climb Up ». Lue une fois par l'appareil photo ou une photo (ZXing, Apache 2.0),
   ou tapée ; réaffichée en grand sur fond blanc (JsBarcode, MIT ; QR : qrcode-generator), luminosité au maximum dans l'appli iPhone.
   Bibliothèques dans public/vendor, chargées à la demande. Carte d'une séance : celle de sa salle, sinon la seule carte. */
const GCARD_FMTS = {CODE_128:'CODE128', EAN_13:'EAN13', EAN_8:'EAN8', CODE_39:'CODE39', ITF:'ITF', CODABAR:'codabar', UPC_A:'UPC', QR_CODE:'QR'};
const GCARD_LBL = {CODE128:'Code-barres', EAN13:'Code-barres EAN', EAN8:'Code-barres EAN', CODE39:'Code-barres', ITF:'Code-barres', codabar:'Code-barres', UPC:'Code-barres', QR:'QR code'};
const gymCards = () => (S.cards || []).filter(c => !(S.tomb || {})[c.id]);
const normName = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function gymCardFor(gymId){
  const g = normName(gymName(gymId)), L = gymCards();
  return (g && L.find(c => normName(c.name) && (g + ' ').startsWith(normName(c.name) + ' '))) || (L.length === 1 ? L[0] : null);
}
// Nom proposé pour une nouvelle carte : le début commun des salles (« Climb Up Lyon », « Climb Up Marseille » → « Climb Up »)
function gcardNameGuess(){
  const ws = gyms().map(g => g.name.trim().split(/\s+/));
  if (!ws.length) return '';
  if (ws.length === 1) return ws[0].length > 2 ? ws[0].slice(0, -1).join(' ') : ws[0].join(' ');
  const out = []; for (let i = 0; ws.every(w => w[i] && w[i].toLowerCase() === ws[0][i].toLowerCase()); i++) out.push(ws[0][i]);
  return out.join(' ');
}
let GCARD_DRAFT = null, GCARDSCAN = null;
function gcardScanStop(){ if (GCARDSCAN){ GCARDSCAN.stream.getTracks().forEach(t => t.stop()); clearTimeout(GCARDSCAN.t); GCARDSCAN = null; } }
function gcardsSheet(){
  gcardScanStop(); GCARD_DRAFT = null;
  const L = gymCards();
  openSheet(`<h2>Mes cartes de salle</h2><p class="hint">La carte d'entrée de ta salle toujours sur toi : montre-la à l'accueil. Elle reste sur ton compte, jamais envoyée à tes amis.</p>
    <div class="cardlist">${L.map(c => `<div class="cardli"><button class="cardsel" data-a="gcardShow" data-id="${c.id}">${ui('card')}<span><b>${esc(c.name)}</b><small>${(i => i ? esc(i.txt) : `${GCARD_LBL[c.fmt] || 'Code-barres'} · ${esc(c.code.slice(-4).padStart(Math.min(c.code.length, 8), '•'))}`)(gcardPlanInfo(c))}</small></span></button>
      <button class="icon" data-a="gcardDel" data-id="${c.id}" aria-label="Retirer la carte ${esc(c.name)}">✕</button></div>`).join('') || '<p class="hint">Aucune carte pour l’instant.</p>'}</div>
    <button class="btn big" data-a="gcardAdd" style="width:100%;margin-top:12px">${ui('plus')} Ajouter une carte</button>${arriveRows(L)}`);
}
// Nouvelle carte : son nom, puis le code (scanné, depuis une photo ou tapé) ; aperçu avant d'enregistrer
function gcardEditSheet(){
  const d = GCARD_DRAFT;
  openSheet(`<h2>Nouvelle carte</h2>
    <label class="lbl" for="cardname">Salle ou réseau de salles</label>
    <input id="cardname" class="inp" maxlength="40" value="${esc(d.name)}" placeholder="Ex : Bloc des Pentes" autocomplete="off">
    <p class="hint">Elle s'affichera dans tes séances de toutes les salles dont le nom commence pareil.</p>
    ${d.code ? `<div class="cardpreview"><div class="cardcode" id="cardprev"></div><small>${esc(d.code)}</small></div>
      ${d.typed ? (f => f.length > 1 ? `<p class="hint">Numéro tapé : si le lecteur de l'accueil ne le lit pas, essaie un autre format.</p><div class="themes cardfmt">${f.map(([k, l]) => `<button class="${d.fmt === k ? 'on' : ''}" data-a="gcardFmt" data-v="${k}" aria-pressed="${d.fmt === k}">${l}</button>`).join('')}</div>` : '')(
        [['CODE128', 'Code 128'], ...(/^\d{13}$/.test(d.code) ? [['EAN13', 'EAN-13']] : []), ...(/^\d{8}$/.test(d.code) ? [['EAN8', 'EAN-8']] : []), ...(/^[0-9A-Z. $/+%-]+$/.test(d.code) ? [['CODE39', 'Code 39']] : [])]) : ''}
      <div class="row"><button class="btn dark" data-a="gcardRedo">Refaire</button><button class="btn" data-a="gcardSave">Enregistrer</button></div>`
    : d.mode === 'scan' ? `<div class="qrcam cardcam"><video id="cardv" playsinline muted autoplay></video><i class="qrframe bar"></i></div>
      <p class="hint" id="cardmsg">Vise le code-barres de ta carte, bien à plat et éclairé.</p>
      <div class="row"><button class="btn dark" data-a="gcardMode" data-v="">Retour</button><button class="btn dark" data-a="gcardMode" data-v="type">Taper le numéro</button></div>`
    : d.mode === 'type' ? `<label class="lbl" for="cardcode">Numéro écrit sous le code-barres</label>
      <input id="cardcode" class="inp" maxlength="60" inputmode="text" autocomplete="off" value="${esc(d.typed || '')}">
      <div class="row"><button class="btn dark" data-a="gcardMode" data-v="">Retour</button><button class="btn" data-a="gcardTyped">Valider</button></div>`
    : `<div class="cardways"><button class="btn big" data-a="gcardMode" data-v="scan">${ui('scan')} Scanner le code-barres</button>
      <label class="btn big dark cardfilebtn">${sym('📷')} Depuis une photo<input type="file" id="cardfile" accept="image/*" hidden></label>
      <button class="btn big dark" data-a="gcardMode" data-v="type">${ui('note')} Taper le numéro</button></div>
      <p class="hint" id="cardmsg">${esc(d.msg || '')}</p>`}`);
  if (d.code) gcardDraw($('#cardprev'), d);
  if (d.mode === 'scan' && !d.code) gcardScan();
}
// Lecteur : formats des cartes de salle (codes-barres classiques, QR, PDF417, Aztec)
async function gcardReader(){
  const Z = await loadLib('vendor/zxing.js', 'ZXing'), F = Z.BarcodeFormat, hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [F.CODE_128, F.EAN_13, F.EAN_8, F.CODE_39, F.ITF, F.CODABAR, F.UPC_A, F.QR_CODE]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const r = new Z.MultiFormatReader(); r.setHints(hints);
  return cv => { try { const x = r.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv))));
    return {code:x.getText(), fmt:GCARD_FMTS[F[x.getBarcodeFormat()]] || 'CODE128'}; } catch(e){ return null; } finally { r.reset(); } };
}
function gcardFound(r){
  gcardScanStop(); vibrate(30); sfx.select();
  const nm = $('#cardname'); if (nm) GCARD_DRAFT.name = nm.value;
  Object.assign(GCARD_DRAFT, {code:r.code.slice(0, 60), fmt:r.fmt, mode:null, msg:''}); gcardEditSheet();
}
async function gcardScan(){
  gcardScanStop();
  const say = t => { if ($('#cardmsg')) $('#cardmsg').textContent = t; };
  let stream;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('absent'), {name:'NotFoundError'});
    const read = await gcardReader();
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment', width:{ideal:1280}}, audio:false});
    const v = $('#cardv'); if (!v){ stream.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = stream; await v.play().catch(() => {});
    GCARDSCAN = {stream, t:null};
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently:true});
    const tick = () => {
      if (!GCARDSCAN || GCARDSCAN.stream !== stream) return;
      const vid = $('#cardv'); if (!vid){ gcardScanStop(); return; }
      if (vid.videoWidth){
        const k = Math.min(1, 960/vid.videoWidth); cv.width = Math.round(vid.videoWidth*k); cv.height = Math.round(vid.videoHeight*k);
        cx.drawImage(vid, 0, 0, cv.width, cv.height);
        const r = read(cv); if (r){ gcardFound(r); return; }
      }
      GCARDSCAN.t = setTimeout(tick, 250);
    };
    tick();
  } catch(e){
    gcardScanStop();
    say(e.name === 'NotAllowedError' ? 'Nobbo n’a pas accès à l’appareil photo : autorise-le dans les réglages du téléphone, ou tape le numéro.'
      : e.message === 'chargement' ? 'Pas de réseau pour lancer le lecteur : tape le numéro de ta carte.' : 'Appareil photo indisponible : prends une photo de la carte ou tape le numéro.');
  }
}
// Photo de la carte : lue à plusieurs tailles (un code-barres fin passe mieux en grand, une photo floue en petit)
document.addEventListener('change', async e => {
  if (e.target.id !== 'cardfile' || !GCARD_DRAFT) return;
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  const say = t => { if ($('#cardmsg')) $('#cardmsg').textContent = t; };
  say('Lecture de la photo…');
  try {
    const read = await gcardReader(), url = URL.createObjectURL(file), img = new Image(); img.src = url;
    await img.decode(); URL.revokeObjectURL(url);
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently:true});
    for (const w of [1600, 1000, 640]){
      const k = Math.min(1, w/img.naturalWidth); cv.width = Math.round(img.naturalWidth*k); cv.height = Math.round(img.naturalHeight*k);
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      const r = read(cv); if (r){ gcardFound(r); return; }
    }
    say('Code-barres introuvable sur cette photo : rapproche-toi, bien à plat, ou tape le numéro.');
  } catch(err){ say(err.message === 'chargement' ? 'Pas de réseau pour lire la photo : tape le numéro.' : 'Photo illisible : essaie une autre, ou tape le numéro.'); }
});
// Dessin du code : barres noires sur blanc (lisibles par tous les lecteurs, même en thème sombre)
async function gcardDraw(box, c){
  if (!box) return;
  try {
    if (c.fmt === 'QR'){
      const qrcode = await loadLib('vendor/qrcode.js', 'qrcode'), q = qrcode(0, 'M'); q.addData(c.code); q.make();
      const n = q.getModuleCount(); let d = '';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${k} ${r}h1v1h-1z`;
      box.innerHTML = `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR code de la carte" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
      return;
    }
    const JsBarcode = await loadLib('vendor/JsBarcode.js', 'JsBarcode');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Code-barres de la carte');
    JsBarcode(svg, c.code, {format:c.fmt || 'CODE128', displayValue:false, margin:10, height:120, width:3, background:'#ffffff', lineColor:'#000000'});
    svg.removeAttribute('width'); svg.removeAttribute('height'); svg.setAttribute('preserveAspectRatio', 'none');
    box.innerHTML = ''; box.appendChild(svg);
  } catch(e){ box.innerHTML = `<p class="hint">${e.message === 'chargement' ? 'Pas de réseau pour dessiner le code : montre le numéro.' : 'Ce numéro ne peut pas être dessiné dans ce format.'}</p>`; }
}
// Apple Cartes ne dessine pas les EAN, Code 39… : le même numéro y part en Code 128 (lu par la plupart des lecteurs d'accueil)
const walletFmt = f => f === 'QR' ? 'QR' : 'CODE128';
/* ---------- Formule de la carte (v190) ----------
   c.plan = {k:'abo', end:'AAAA-MM-JJ'} (abonnement) ou {k:'carnet', n, from, adj} (carnet de n entrées acheté le jour from, corrigé de adj).
   Entrées restantes calculées, jamais stockées : n + adj − mes séances (terminées ou en cours) dans une salle de la carte, une par jour,
   depuis l'achat (séance supprimée = entrée rendue). Séance sans salle : comptée seulement s'il n'y a qu'une carte. Le bip à l'accueil
   n'y est pour rien (Cartes ne prévient aucune appli) : −/+ dans la formule pour corriger. Affichée dans la carte, la liste, Apple Cartes. */
const gcardMatch = (c, gname) => { const g = normName(gname), n = normName(c.name); return !!g && !!n && (g + ' ').startsWith(n + ' '); };
const dayOf = ymdS => { const [y, m, d] = String(ymdS).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
function gcardUsed(c){
  const p = c.plan, me = meP(); if (!p || p.k !== 'carnet' || !me) return 0;
  const one = gymCards().length === 1, days = new Set();
  S.sessions.forEach(s => {
    if (s.date < p.from || !(s.done || s.id === S.activeId) || !s.parts.some(q => q.pid === me.id && !q.relay)) return;
    const g = sGym(s); if (g ? !gcardMatch(c, g) : !one) return;
    days.add(ymd(new Date(s.date)));
  });
  return days.size;
}
function gcardPlanInfo(c){
  const p = c && c.plan; if (!p) return null;
  if (p.k === 'carnet' && p.n > 0){
    const left = Math.max(0, p.n + (p.adj || 0) - gcardUsed(c));
    return {k:'carnet', left, n:p.n, low:left <= 2, short:`${left}/${p.n}`, txt:left ? `${plural(left, 'entrée')} restante${left > 1 ? 's' : ''} sur ${p.n}` : `Carnet vide (${p.n} entrées utilisées)`};
  }
  if (p.k === 'abo' && p.end){
    const days = Math.round((dayOf(p.end) - dayStart(Date.now()))/864e5), d = new Date(dayOf(p.end)).toLocaleDateString('fr-FR', {day:'numeric', month:'long', year:'numeric'});
    return {k:'abo', days, end:p.end, low:days <= 7, short:p.end,
      txt:days < 0 ? `Abonnement terminé le ${d}` : days === 0 ? `Abonnement : dernier jour aujourd’hui` : `Valable jusqu’au ${d} · ${plural(days, 'jour')}`};
  }
  return null;
}
// Ce qu'Apple Cartes reçoit de la formule (fonction « pass »)
const gcardPlanPass = c => { const i = gcardPlanInfo(c); return !i ? {} : i.k === 'carnet' ? {k:'carnet', n:i.n, left:i.left} : {k:'abo', end:i.end}; };
let GCARD_PLAN = null;
function gcardPlanSheet(){
  const d = GCARD_PLAN, c = gymCards().find(x => x.id === d.id); if (!c) return;
  const used = d.k === 'carnet' ? gcardUsed({...c, plan:{k:'carnet', n:d.n, from:d.from, adj:0}}) : 0, left = Math.max(0, d.n + d.adj - used);
  openSheet(`<h2>Formule · ${esc(c.name)}</h2>
    <div class="themes planseg">${[['', 'Aucune'], ['abo', 'Abonnement'], ['carnet', 'Carnet']].map(([k, l]) => `<button class="${d.k === k ? 'on' : ''}" data-a="gcardPlanKind" data-v="${k}" aria-pressed="${d.k === k}">${l}</button>`).join('')}</div>
    ${d.k === 'abo' ? `<label class="lbl" for="planend">Valable jusqu’au</label><input id="planend" class="inp" type="date" value="${esc(d.end || '')}">
      <p class="hint">Nobbo te prévient une semaine avant la fin.</p>`
    : d.k === 'carnet' ? `<div class="plan2"><span><label class="lbl" for="plann">Entrées du carnet</label><input id="plann" class="inp" type="number" min="1" max="500" inputmode="numeric" value="${d.n}"></span>
      <span><label class="lbl" for="planfrom">Acheté le</label><input id="planfrom" class="inp" type="date" value="${ymd(new Date(d.from))}"></span></div>
      <div class="planleft"><button class="icon" data-a="gcardPlanAdj" data-v="-1" aria-label="Une entrée de moins">−</button><span><b>${left}</b><small>entrée${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''}</small></span><button class="icon" data-a="gcardPlanAdj" data-v="1" aria-label="Une entrée de plus">+</button></div>
      <p class="hint">Chaque séance que tu notes dans une salle ${esc(c.name)} retire une entrée (une par jour)${used ? ` : ${plural(used, 'séance')} depuis l’achat` : ''}. Corrige avec − / + si tu as grimpé sans noter de séance, ou sans utiliser ton carnet.</p>`
    : '<p class="hint">Ajoute ta formule pour voir sur ta carte le temps ou les entrées qu’il te reste.</p>'}
    <div class="row"><button class="btn dark" data-a="gcardShow" data-id="${c.id}">Retour</button><button class="btn" data-a="gcardPlanSave">Enregistrer</button></div>`);
}
// Valeurs de la fenêtre lues avant de la redessiner ou d'enregistrer
function gcardPlanRead(){
  const d = GCARD_PLAN; if (!d) return;
  const e = $('#planend'), n = $('#plann'), f = $('#planfrom');
  if (e) d.end = e.value;
  if (n) d.n = Math.min(500, Math.max(1, Math.round(+n.value) || d.n || 10));
  if (f && f.value) d.from = dayOf(f.value);
}
// Alerte de l'accueil (carte du moment) : carnet presque vide ou abonnement qui finit ; masquée jusqu'au prochain changement
// En haut du Fil (v199, demande de l'utilisateur) : proposer d'ajouter sa carte de salle tant qu'il n'y en a aucune et qu'on n'a pas dit
// « Non merci » (S.gcardNo, synchronisé : pas reproposé sur un autre téléphone). Deux boutons côte à côte, pas de croix en plus : une seule
// façon claire de refuser. Rangé dans homeCard (une seule carte du moment), après les notifications à activer.
function gcardAskCard(){
  if (gymCards().length || S.gcardNo) return '';
  return `<div class="loadcard lvl1 cardask"><span class="lc-i">${ui('card')}</span><span class="lc-t"><b>Ajoute ta carte de salle</b>
    <small>Elle s’affiche en un toucher à l’accueil de la salle, sans sortir ton portefeuille.</small>
    <span class="cardask-b"><button class="btn" data-a="gcardAdd">Ajouter ma carte</button><button class="btn ghost" data-a="gcardAskNo">Non merci</button></span></span></div>`;
}
function gcardAlertCard(){
  let hid = ''; try { hid = localStorage.getItem('nobo.cardalert') || ''; } catch(e){}
  for (const c of gymCards()){
    const i = gcardPlanInfo(c); if (!i || !i.low || (i.k === 'abo' && i.days < -7) || hid === `${c.id}|${i.short}`) continue;
    const t = i.k === 'carnet' ? (i.left ? `Plus que ${plural(i.left, 'entrée')} sur ton carnet ${c.name}` : `Ton carnet ${c.name} est vide`)
      : i.days < 0 ? `Ton abonnement ${c.name} est terminé` : i.days === 0 ? `Ton abonnement ${c.name} se termine aujourd’hui` : `Ton abonnement ${c.name} se termine dans ${plural(i.days, 'jour')}`;
    return `<div class="loadcard lvl1 cardalert"><span class="lc-i">${ui('card')}</span><span class="lc-t"><b>${esc(t)}</b><small>Pense à le renouveler à l’accueil de la salle.</small>
      <button class="linkbtn" data-a="gcardPlan" data-id="${c.id}">Mettre à jour ma formule</button></span><button class="icon" data-a="gcardAlertHide" data-v="${esc(`${c.id}|${i.short}`)}" aria-label="Masquer">✕</button></div>`;
  }
  return '';
}
/* Apple Cartes à jour tout seul (appli iPhone) : une carte déjà ajoutée (c.wallet) est refaite par la fonction « pass » et remplacée
   sans rien demander (NobboCarte.updatePass, PKPassLibrary ; il faut la capacité Wallet du projet Xcode) quand ce qu'elle affiche change.
   Ce qui a été envoyé est retenu par carte sur le téléphone (nobo.wallet), pour ne rien refaire sans changement. */
const gcardWalletSig = c => JSON.stringify([c.name, c.code, walletFmt(c.fmt), (meP() || {}).name || '', gcardPlanPass(c)]);
let walletTimer = null;
function walletSoon(ms = 4000){ if (!IS_NATIVE || IS_DEMO) return; clearTimeout(walletTimer); walletTimer = setTimeout(walletSync, ms); }
async function walletSync(){
  const N = gcardNative(); if (!N || !N.updatePass || !NoboSync.user() || UNDO) return;
  let sent = {}; try { sent = JSON.parse(localStorage.getItem('nobo.wallet') || '{}'); } catch(e){}
  for (const c of gymCards().filter(x => x.wallet)){
    const sig = gcardWalletSig(c); if (sent[c.id] === sig) continue;
    try {
      const r = await NoboSync.call('pass', {id:c.id, name:c.name, code:c.code, fmt:walletFmt(c.fmt), who:(meP() || {}).name || '', plan:gcardPlanPass(c)});
      const u = await N.updatePass({pass:r.pass});
      if (u && u.absent){ c.wallet = false; save(); continue; }
      sent[c.id] = sig; try { localStorage.setItem('nobo.wallet', JSON.stringify(sent)); } catch(e){}
    } catch(e){ if (!e.offline) NoboErrors.report(e, 'mise à jour Apple Cartes'); return; }
  }
}
// Plein écran : la carte en grand, fond blanc ; luminosité au maximum dans l'appli iPhone (rendue en fermant)
const gcardNative = () => { const C = window.Capacitor || {}; return (IS_NATIVE && C.Plugins && C.Plugins.NobboCarte) || null; };
function gcardShowSheet(c){
  gcardScanStop();
  const me = meP();
  const pi = gcardPlanInfo(c);
  openSheet(`<div class="cardfull"><div class="cardhead">${ui('card')}<b>${esc(c.name)}</b>${me ? `<small>${esc(me.name)}</small>` : ''}</div>
    ${pi ? `<p class="cardplan ${pi.low ? 'low' : ''}">${esc(pi.txt)}</p>` : ''}
    <div class="cardcode big" id="cardbig"></div><p class="cardnum">${esc(c.code)}</p>
    <p class="hint">Présente l'écran au lecteur de l'accueil.</p></div>
    <button class="cardlink" data-a="gcardPlan" data-id="${c.id}">${ui('calendar')}<span>Formule<small>${pi ? esc(pi.k === 'carnet' ? `Carnet · ${pi.short} entrées` : `Abonnement · ${pi.txt}`) : 'Abonnement ou carnet d’entrées'}</small></span>${ui('right')}</button>
    ${gcardNative() && isTeam() && NoboSync.user() ? `<button class="btn big walletbtn" data-a="gcardWallet" data-id="${c.id}">${ui('card')} ${c.wallet ? 'Revoir dans Cartes Apple' : 'Ajouter à Cartes Apple'}</button>${walletFmt(c.fmt) !== c.fmt ? '<p class="hint walletnote">Dans Cartes, le code est redessiné en Code 128 (même numéro) : vérifie qu’il passe à l’accueil, sinon montre ta carte dans Nobbo.</p>' : ''}` : ''}
    <button class="btn big dark" data-a="closeSheet" style="width:100%">Fermer</button>`);
  $('#ov').classList.add('cardov');
  gcardDraw($('#cardbig'), c);
  const N = gcardNative();
  if (!N) return;
  const o = $('#ov'), lit = on => N.bright({on}).catch(() => {});
  const vis = () => lit(document.visibilityState === 'visible' && document.contains(o));
  const mo = new MutationObserver(() => { if (!document.contains(o)){ mo.disconnect(); document.removeEventListener('visibilitychange', vis); lit(false); } });
  mo.observe(document.body, {childList:true}); document.addEventListener('visibilitychange', vis); lit(true);
}
/* ---------- En arrivant à la salle (v189, appli iPhone) ----------
   Les salles choisies (Plans d'Apple autour de moi, ou ma position actuelle) sont surveillées par iOS lui-même (module NobboCarte,
   zone de 150 m) : en y entrant, une notification, même appli fermée ; la toucher ouvre la carte en grand. Réglage propre au
   téléphone (`nobo.arrive` : {spots:[{c (carte), n, a, lat, lng}]}), jamais envoyé : la position ne quitte pas le téléphone. */
const ARRIVE_MAX = 15;
function arrivePrefs(){ try { const p = JSON.parse(localStorage.getItem('nobo.arrive') || '{}'); return {spots:Array.isArray(p.spots) ? p.spots : []}; } catch(e){ return {spots:[]}; } }
function arriveKeep(p){ try { localStorage.setItem('nobo.arrive', JSON.stringify(p)); } catch(e){} }
const arriveOf = id => arrivePrefs().spots.filter(s => s.c === id);
// Envoie à iOS les salles des cartes encore là (une carte retirée puis remise par « Annuler » retrouve les siennes)
async function arriveSync(){
  const N = gcardNative(); if (!N || !N.arrive) return;
  const L = gymCards(), spots = arrivePrefs().spots.map(s => ({s, c:L.find(c => c.id === s.c)})).filter(x => x.c).slice(0, ARRIVE_MAX)
    .map(({s, c}) => ({lat:s.lat, lng:s.lng, card:c.id, title:`Tu arrives à ${c.name} ? 🧗`, body:'Touche pour afficher ta carte d’entrée.'}));
  try { return await N.arrive({spots}); } catch(e){ NoboErrors.report(e, 'arrivée salle'); }
}
// Toucher la notification : la carte en grand. iOS garde la carte touchée 10 min (pending, rendue une seule fois) : relue à
// l'ouverture, au retour dans l'appli et à l'évènement « arrive » (selon le moment où l'appli se réveille, l'un ou l'autre arrive le premier)
async function arriveCheck(){
  const N = gcardNative(); if (!N || !N.pending) return;
  let r = null; try { r = await N.pending(); } catch(e){ return; }
  if (!r || !r.card) return;
  await NoboStore.stateReady;
  setTimeout(() => { const L = gymCards(), c = L.find(x => x.id === r.card) || (L.length === 1 ? L[0] : null); if (c) gcardShowSheet(c); else if (L.length) gcardsSheet(); }, 300);
}
function arriveListen(){
  const N = gcardNative(); if (!N || !N.pending) return;
  if (N.addListener) N.addListener('arrive', () => arriveCheck());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') arriveCheck(); });
  arriveCheck();
}
const arriveRows = L => gcardNative() && gcardNative().arrive && L.length ? `<h3 class="cardh">En arrivant à la salle</h3>
  <p class="hint">Une notification t'apporte ta carte en arrivant. Ta position reste sur ton téléphone.</p>
  ${L.map(c => { const n = arriveOf(c.id).length; return `<button class="cardlink" data-a="arriveSetup" data-id="${c.id}">${ui('pin')}<span>${esc(c.name)}<small>${n ? `${n} salle${n > 1 ? 's' : ''} · Modifier` : 'Me prévenir en arrivant'}</small></span>${ui('right')}</button>`; }).join('')}` : '';
let ARRIVE_DRAFT = null;
// Coches de la fenêtre lues avant de la redessiner ou d'enregistrer
function arriveRead(){ document.querySelectorAll('.arrli input[data-i]').forEach(x => { const p = ARRIVE_DRAFT && ARRIVE_DRAFT.list[+x.dataset.i]; if (p) p.on = x.checked; }); }
// Choix des salles : celles de Plans d'Apple autour de moi qui portent le nom de la carte (cochées), ou ma position actuelle
function arriveSheet(){
  const d = ARRIVE_DRAFT, c = d.card, km = m => m < 1000 ? `${Math.round(m/10)*10} m` : `${(m/1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`;
  openSheet(`<h2>Me prévenir en arrivant</h2><p class="hint">Coche tes salles ${esc(c.name)} : en arrivant, une notification t'apporte ta carte, même Nobbo fermé.</p>
    <div class="arrlist">${d.list.map((p, i) => `<label class="arrli"><input type="checkbox" data-i="${i}" ${p.on ? 'checked' : ''}><span><b>${esc(p.n)}</b><small>${esc([p.a, p.d != null ? km(p.d) : ''].filter(Boolean).join(' · '))}</small></span></label>`).join('')
      || '<p class="hint">Aucune salle de ce nom trouvée autour de toi.</p>'}</div>
    ${d.here ? `<button class="cardlink" data-a="arriveHere">${ui('pin')}<span>Je suis à la salle : ajouter ma position</span>${ui('plus')}</button>` : ''}
    <div class="row" style="margin-top:12px">${arriveOf(c.id).length ? '<button class="btn dark" data-a="arriveOff">Ne plus me prévenir</button>' : '<button class="btn dark" data-a="gcardsOpen">Retour</button>'}<button class="btn" data-a="arriveSave">Enregistrer</button></div>`);
}
