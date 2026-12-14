/* Nobbo · Démarrage : écoute des touchers, synchro, amis, notifications, premier affichage. Chargé dans l'ordre par index.html. */
'use strict';
// Volets de « Mes stats » : ceux qu'on ouvre restent ouverts au prochain redessin
document.addEventListener('toggle', e => {
  const d = e.target; if (!d.matches || !d.matches('details.fold') || !(['pstats', 'fstats'].includes(V.name) || (V.name === 'profile' && V.ptab === 'prog'))) return;
  const i = +d.dataset.f, f = new Set(V.folds || []); d.open ? f.add(i) : f.delete(i); V.folds = [...f];
  if (d.open) sfx.tap();
}, true);
document.addEventListener('input', e => {
  if (e.target.id === 'ctext' || e.target.id === 'chattext'){ e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px'; }
  if (e.target.id === 'chattext') CHAT_DRAFT[V.id] = e.target.value;
  if (e.target.id === 'ctext' || e.target.id === 'chattext') mentionInput(e.target);
});
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || !A[el.dataset.a]) return;
  const r = BUGLOG.ret, t = performance.now();
  A[el.dataset.a](el, e);
  if (r && r.act == null) r.act = Math.round(performance.now() - t);
  if (r && r.acts.length < 5) r.acts.push(Math.round(performance.now() - t));
});

if (IS_DEMO) $('#demoBar').hidden = false;

// Premier lancement : guide sécurité + vocabulaire
if (rescalePoints()) save(); // passage au barème actuel (une seule fois par séance concernée)
if (migrateHL()) save(); // moments forts aux règles actuelles (une seule fois)
if (soloProfile()) save(); // un seul grimpeur par téléphone
if (movePrjPhotos()) save(); // photos des projets rangées à part du bloc synchronisé
if (needLogin()) V = {name:'login'};
else if (!S.onboarded) V = {name:'guide', onboard:true, tab:'secu'};
render();
// Appli native : pas de barre « ‹ › Terminé » au-dessus du clavier (elle cache le bas de la fiche)
if (NATIVE.Keyboard) NATIVE.Keyboard.setAccessoryBarVisible({isVisible:false}).catch(() => {});
askProfile();
netBar();
NET_PENDING = NoboSocial.pending(); if (NET_PENDING) netBar();
if (!IS_DEMO) NoboSync.init({
  get: () => S,
  hold: () => !!UNDO,
  // Données reçues d'un autre appareil : on les garde sans relancer d'envoi
  set: next => {
    S = next; NoboStore.saveState(S);
    if (rescalePoints()) save(); // séance venue d'un appareil encore à l'ancien barème
    if (migrateHL()) save();
    if (soloProfile()) save();
    if (movePrjPhotos()) save(); // projet venu d'un appareil encore à l'ancienne version
    // Compte déjà en place arrivé après le guide de premier lancement : on file à l'accueil
    if (V.onboard && S.onboarded){ V = {name:'home'}; askProfile(); }
    if (!$('#ov') && V.name !== 'session') render();
  },
  onStatus: onSyncStatus,
});
// Le grand stockage avait plus récent que le petit (plein ou effacé) : on reprend sa version, puis les mises à jour habituelles
NoboStore.stateReady.then(fresh => {
  if (!fresh) return;
  S = fresh; NoboStore.saveState(S); applyTheme();
  // Un état vide avait ouvert l'accueil des débutants : on revient à l'accueil
  if (V.onboard && S.onboarded) V = {name:'home'};
  if (rescalePoints()) save();
  if (migrateHL()) save();
  if (soloProfile()) save();
  if (movePrjPhotos()) save();
  if (!$('#ov')) render();
});
if (!IS_DEMO) initSocial();
if (!IS_DEMO) setTimeout(checkAdmin, 2000);
if (!IS_DEMO) setTimeout(uploadPrjPhotos, 4000); // photos de projets en attente d'envoi
addEventListener('online', () => setTimeout(uploadPrjPhotos, 1500));
if (!IS_DEMO) setTimeout(uploadAvPhoto, 4500); // photo de profil en attente d'envoi
addEventListener('online', () => setTimeout(uploadAvPhoto, 2000));
// Statut « en séance » remis à jour au lancement (ou effacé), une fois connu ce que le serveur a retenu
if (!IS_DEMO) setTimeout(() => NoboSocial.refresh(true).then(syncLive), 3000);
if (!IS_DEMO) setTimeout(sendFriendParts, 3000);
// Résumé des rappels (flamme, bilan) : au lancement, et au retour dans l'appli (une nouvelle semaine a pu commencer)
if (!IS_DEMO){ setTimeout(() => NoboStore.stateReady.then(() => { nudgeSoon(0); defiSoon(1000); widgetSoon(2000); actvSoon(2000); healthSoon(4000); walletSoon(6000); arriveSync(); termsCheck(); setTimeout(healthCheck, 3000); setTimeout(movePhotosToFiles, 6000); notifSync(); }), 5000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible'){ nudgeSoon(3000); setTimeout(friendLink, 1500); } }); }
addEventListener('online', () => setTimeout(sendFriendParts, 1000));
if (!IS_DEMO) NoboPush.init().then(() => { if (!$('#ov') && ['home', 'settings', 'notifs'].includes(V.name)) render(); });
// Toucher une notification : ouvre la page des notifications (appli lancée ou déjà ouverte)
function openFromPush(url){
  const n = new URL(url, location.href).searchParams.get('n');
  const u = new URL(url, location.href).searchParams.get('u');
  const g = new URL(url, location.href).searchParams.get('g');
  if (n === 'chat' && (u || g) && !IS_DEMO && NoboSync.user()) NoboSocial.refresh(true).finally(() => go({name:'chat', id:g ? 'g:' + g : u}));
  else if (n === 'bugs' && !IS_DEMO && NoboSync.user()) A.openBugs();
  else if (n === 'sante' && !IS_DEMO && NoboSync.user()) A.openHealth();
  else if (n === 'plan' && !IS_DEMO && NoboSync.user()){ const p = new URL(url, location.href).searchParams.get('p'); NoboSocial.refresh(true).finally(() => go({name:'plan', id:p, back:{name:'home'}})); }
  else if (n === 'defi' && !IS_DEMO && NoboSync.user()){ const d = new URL(url, location.href).searchParams.get('d'); NoboSocial.refresh(true).finally(() => go({name:'defi', id:d, back:{name:'home'}})); }
  else if (n === 'notifs' && !IS_DEMO && NoboSync.user()) A.openNotifs();
  // Communauté : une salle suivie a publié
  else if (n === 'gym' && !IS_DEMO && NoboSync.user()){ const g = new URL(url, location.href).searchParams.get('g'); comLoad(true).finally(() => go({name:'gym', id:g, gt:'news', back:{name:'commu'}})); }
  // Bilan du dimanche soir : la semaine qui finit
  else if (n === 'bilan' && meP()) go({name:'bilan', id:meP().id, per:'week', off:new URL(url, location.href).searchParams.get('w') === '1' ? 1 : 0});
  // Relais : la séance reprise s'ouvre d'elle-même à la réception de l'envoi (importTransfers)
  else if (n === 'relay' && !IS_DEMO && NoboSync.user()) NoboSocial.refresh(true);
  else NoboSocial.refresh(true);
}
// Lien d'ami (QR code lu par l'appareil photo du téléphone) : gardé, puis proposé une fois connecté avec un profil
{ const code = codeFrom(location.search); if (code){ try { localStorage.setItem('nobo.ami', code); } catch(e){} history.replaceState(null, '', location.pathname); }
  if (!IS_DEMO) setTimeout(() => NoboStore.stateReady.then(friendLink), 2500); }
if (new URLSearchParams(location.search).get('n')){ const q = location.search; history.replaceState(null, '', location.pathname); setTimeout(() => openFromPush(q), 300); }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.nobo === 'open') openFromPush(e.data.url); });
// Appli iPhone : toucher une notification Apple ouvre la même page (même appli fermée)
NoboPush.onOpen(openFromPush);
// Appli iPhone : toucher la notification d'arrivée à la salle ouvre la carte d'entrée (notifs.js)
arriveListen();
// Rythme de relecture des amis : 45 s sur les pages où on les voit, 1 min ailleurs, 2 min sans toucher l'écran depuis 3 min
// (déclaration de fonction : utilisée par initSocial, appelée plus haut au démarrage)
function socialPace(){ return Date.now() - LAST_TOUCH > 3*60e3 ? 120e3 : ['home', 'friends', 'notifs', 'friend', 'fstats', 'fsession', 'plan', 'agenda', 'defis', 'defi'].includes(V.name) ? 45e3 : 60e3; }
function initSocial(){
  NoboSocial.init({
    paused:s => pausedMs(s),
    // Score sur 100 de ma séance, lu par la notification « X a grimpé » (v201 : plus de points nulle part)
    score:(s, p) => partScore(s, p),
    get: () => S,
    hold: () => !!UNDO,
    avatar: p => publicAv(p), // ma photo de profil n'est publiée qu'une fois envoyée
    // Mon prochain objectif, lu par mes amis (séance à plusieurs, profil) ; borné comme la colonne goal du compte
    goal: p => Math.min(100000, Math.max(100, Math.round(goalOf(p)) || GOAL_BASE)),
    pace: socialPace,
    // Nouvelles infos des amis : on redessine les pages concernées (jamais pendant une séance ou une fenêtre ouverte)
    onChange: () => {
      const typing = document.activeElement && document.activeElement.id === 'ctext' && document.activeElement.value;
      if ($('#ov') && $('#comments') && !typing) refreshComments(true);
      refreshPeopleSheet();
      if (!$('#ov') && !typing && ['home', 'profiles', 'profile', 'friend', 'fstats', 'fsession', 'recap', 'settings', 'notifs', 'defis', 'defi'].includes(V.name)) render();
      else { refreshNav(); refreshInvBanner(); refreshThread(); duoSync(); } // séance ou conversation : on ne redessine que ce qui change
      sendFriendParts(); // une invitation vient peut-être d'être acceptée
      spJoinCheck(); // ou l'organisateur d'une séance que j'ai acceptée la partage en direct (direct.js)
      // Séance prévue ajoutée, décalée, annulée (par moi ou un ami) : le widget suit
      widgetSoon();
    },
    // Nouvelle demande d'ami ou nouveau bravo : son + bulle, même si l'appli était fermée quand c'est arrivé
    onTransfers: list => importTransfers(list),
    // Hors ligne : réseau perdu ou revenu (relecture, envois), nombre d'envois en attente, envois refusés par le serveur
    onNet: ok => setNet(ok),
    onOutbox: n => { if (n > NET_PENDING && !NET_PENDING) toast('📡 Pas de réseau : ça partira dès qu’il revient'); NET_PENDING = n; netBar(); },
    onOutboxFail: n => toast(`⚠️ ${n > 1 ? n + ' envois n’ont' : 'Un envoi n’a'} pas pu partir`),
    // Message reçu : bulle, sauf si la conversation est déjà ouverte
    onMessages: list => {
      const men = m => (m.mentions || []).includes(NoboSocial.uid());
      const other = list.filter(m => !(V.name === 'chat' && V.id === m.key) && !(m.group_id && NoboSocial.isMuted(m.group_id) && !men(m))).sort((x, y) => Date.parse(x.created_at) - Date.parse(y.created_at));
      if (!other.length) return;
      sfx.msg(); vibrate([20, 40, 20]);
      const m = other[other.length - 1], n = other.length;
      const who = (m.group ? m.group.name + ' · ' : '') + (m.acc ? m.acc.name : m.author_name || 'Un ami'), txt = msgText(m);
      toast(`💬 ${who}${men(m) ? " t'a mentionné" : ''} : « ${txt.length > 60 ? txt.slice(0, 57) + '…' : txt} »${n > 1 ? ` (+${n - 1})` : ''}`, () => go({name:'chat', id:m.key}));
    },
    onNotify: list => {
      const names = t => [...new Set(list.filter(n => n.type === t).map(n => n.acc ? n.acc.name : 'Un ami'))];
      const req = names('request'), kud = names('kudos'), com = list.filter(n => n.type === 'comment');
      const inv = names('invite'), ans = list.filter(n => n.type === 'inviteAns'), tr = names('transfer');
      // Toucher une bulle : la page de la notification la plus récente de ce type
      const latest = t => list.filter(n => n.type === t).sort((x, y) => y.at - x.at)[0];
      const notifs = () => A.openNotifs();
      setTimeout(() => {
        req.length ? sfx.friend() : sfx.notif(); vibrate([30, 50, 30]);
        const T = [], say = (m, act) => T.push([m, act]);
        req.forEach(n => say(`🤝 ${n} veut être ton ami !`, notifs));
        const cl = names('clike'); if (cl.length) say(`❤️ ${cl.join(', ')} ${cl.length > 1 ? 'ont' : 'a'} aimé ton commentaire`, () => notifGo(latest('clike')));
        inv.forEach(n => say(`🧗 ${n} veut grimper avec toi !`, notifs));
        list.filter(n => n.type === 'plan').forEach(n => say(`📅 ${n.acc ? n.acc.name : 'Un ami'} propose une séance · ${planWhen(n.plan)}`, () => notifGo(n)));
        list.filter(n => n.type === 'planAns').forEach(n => say(`${PSTAT[n.status][0]} ${n.acc ? n.acc.name : 'Un ami'} ${n.status === 'yes' ? 'vient' : n.status === 'maybe' ? 'viendra peut-être' : 'ne vient pas'} · ${planWhen(n.plan, false)}`, () => notifGo(n)));
        ans.forEach(n => say(n.inv.status === 'accepted' ? `✅ ${n.acc ? n.acc.name : 'Ton ami'} grimpe avec toi` : `✋ ${n.acc ? n.acc.name : 'Ton ami'} a refusé ton invitation`, notifs));
        tr.forEach(n => say(`📥 ${n} t'envoie des séances`, notifs));
        list.filter(n => n.type === 'defi').forEach(n => say(`🏆 ${n.acc ? n.acc.name : 'Un ami'} te lance un défi : ${defiName(n.defi)}`, () => notifGo(n)));
        list.filter(n => n.type === 'defiAns').forEach(n => say(n.status === 'in' ? `💪 ${n.acc ? n.acc.name : 'Ton ami'} relève ton défi` : `✋ ${n.acc ? n.acc.name : 'Ton ami'} passe son tour`, () => notifGo(n)));
        list.filter(n => n.type === 'defiEnd').forEach(n => say(`${defiWon(n.defi) ? '🏆' : '🏁'} ${defiName(n.defi)} : ${defiResult(n.defi)}`, () => notifGo(n)));
        const kk = list.filter(n => n.type === 'kudos'), allBravo = kk.every(n => !n.kind || n.kind === 'bravo');
        if (kud.length) say(allBravo ? `👏 ${kud.join(', ')} ${kud.length > 1 ? "t'ont" : "t'a"} dit bravo !` : `${reactEmo(latest('kudos').kind)} ${kud.join(', ')} ${kud.length > 1 ? 'ont' : 'a'} réagi à ta séance`, () => notifGo(latest('kudos')));
        com.slice(0, 2).forEach(n => say(`💬 ${n.acc ? n.acc.name : 'Un ami'}${n.mention ? " t'a mentionné" : ''} : « ${n.body.length > 60 ? n.body.slice(0, 57) + '…' : n.body} »`, () => notifGo(n)));
        // Beaucoup d'un coup (appli pas ouverte depuis longtemps) : une seule bulle, plutôt qu'une file sans fin
        if (T.length > 3) toast(`🔔 ${list.length} nouvelles notifications`, notifs); else T.forEach(([m, act]) => toast(m, act));
      }, 800);
    },
  });
}
// Mises à jour. Sur iPhone, rouvrir l'appli la reprend souvent sans la recharger : on cherche donc une nouvelle
// version à chaque retour dans l'appli (au plus une fois par minute), et dès qu'elle est installée on recharge
// la page (sauf pendant une saisie ou une fenêtre ouverte : une bulle propose alors de le faire).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')){
  const hadSW = !!navigator.serviceWorker.controller; let swReg = null, swCheck = 0, reloading = false;
  navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});
  const checkUpdate = () => { if (swReg && Date.now() - swCheck > 60000){ swCheck = Date.now(); swReg.update().catch(() => {}); } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  const applyUpdate = () => { if (reloading) return; reloading = true; location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadSW || reloading) return; // première installation : rien à recharger
    if (!$('#ov') && !typingNow()) applyUpdate();
    else toast('✨ Nouvelle version de Nobbo prête', applyUpdate);
  });
}
// Tous les scripts sont chargés : les rappels du démarrage peuvent redessiner (APP_UP, base.js)
APP_UP = true;
