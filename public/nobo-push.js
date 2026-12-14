/* Nobbo · notifications push (demandes d'ami, bravos, séances des amis), même appli fermée.
   Sur iPhone (PWA) : iOS 16.4 minimum, et seulement dans l'appli ajoutée à l'écran d'accueil.
   Appli iPhone (Capacitor) : notifications Apple ; le jeton de l'iPhone est rangé sous « apns:<jeton> » (36_notifications_iphone.sql). */
'use strict';
const NoboPush = (() => {
  const VAPID = (window.GRIMPE_CONFIG || {}).vapidPublicKey || ''; // config.js
  const SYNC_K = 'nobo.push.synced', TOKEN_K = 'nobo.apns';
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const NP = () => isNative() && window.Capacitor.Plugins ? window.Capacitor.Plugins.PushNotifications : null;
  // Jeton natif : « apns:<jeton> » sur iPhone, « fcm:<jeton> » sur Android (Firebase) ; la fonction serveur push sait envoyer aux deux
  const android = () => !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android');
  const PREFIX = () => android() ? 'fcm:' : 'apns:';
  let state = 'unknown';
  const key = () => Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - VAPID.length % 4) % 4)), c => c.charCodeAt(0));
  const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch(e){} };
  const stored = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };

  /* ---------- Appli iPhone : notifications Apple ---------- */
  // Jeton gardé sur le téléphone = notifications activées dans Nobbo (l'interrupteur des Réglages l'efface)
  const apnsToken = () => stored(TOKEN_K);
  // Demande à iOS le jeton de ce téléphone et attend sa réponse (15 s au plus)
  async function apnsRegister(){
    const P = NP(); if (!P) return null;
    let done; const got = new Promise(r => { done = r; });
    const h1 = await P.addListener('registration', t => done(t && t.value));
    const h2 = await P.addListener('registrationError', () => done(null));
    const timer = setTimeout(() => done(null), 15000);
    try { await P.register(); } catch(e){ done(null); }
    const tok = await got; clearTimeout(timer); h1.remove(); h2.remove();
    if (!tok) return null;
    if (android()) return /^[\w:-]{20,4096}$/.test(tok) ? tok : null;   // jeton Firebase : lettres, chiffres, « : », « - », « _ »
    return /^[0-9a-f]{64,200}$/i.test(tok) ? tok.toLowerCase() : null;
  }
  async function apnsSave(tok){
    await NoboSync.rest('POST', 'rpc/push_register', {ep:PREFIX() + tok});
    store(TOKEN_K, tok); store(SYNC_K, String(Date.now()));
  }
  // Toucher une notification (même appli fermée : iOS garde l'événement jusqu'à ce qu'on l'écoute) et notification reçue
  // pendant que l'appli est ouverte (iOS ne l'affiche pas : on relit tout de suite, les bulles de l'appli prennent le relais)
  let openCb = null, pendingOpen = null, listening = false;
  async function apnsListen(){
    const P = NP(); if (!P || listening) return;
    listening = true;
    await P.addListener('pushNotificationActionPerformed', a => {
      const url = a && a.notification && a.notification.data && a.notification.data.url;
      if (typeof url !== 'string' || !/^\.\/(\?[\w=&.%-]*)?$/.test(url)) return;
      if (openCb) openCb(url); else pendingOpen = url;
    });
    // (NoboSocial est une constante des scripts : pas une propriété de window)
    // Depuis v197 le serveur l'envoie aussi quand l'appli est ouverte (iOS ne l'affiche pas) : c'est le signal le plus rapide.
    // Relecture partielle (plus rapide que la complète) ; la conversation ouverte est relue aussi
    await P.addListener('pushNotificationReceived', () => {
      if (typeof NoboSocial === 'undefined') return;
      NoboSocial.refresh('new');
      if (typeof V !== 'undefined' && V.name === 'chat' && typeof refreshThread === 'function') NoboSocial.pollThread(V.id).then(ch => { if (ch) refreshThread(); }).catch(() => {});
    });
    // Appli ouverte (au lancement ou au retour) : ses notifications quittent le centre de notifications, comme une messagerie
    const clear = () => { if (document.visibilityState === 'visible') P.removeAllDeliveredNotifications().catch(() => {}); };
    document.addEventListener('visibilitychange', clear); clear();
  }
  const onOpen = cb => { openCb = cb; if (pendingOpen){ const u = pendingOpen; pendingOpen = null; cb(u); } };

  // Le service worker prêt, ou null au bout de 4 s : sans lui (pas encore installé, navigateur qui le refuse), `ready` n'aboutit jamais
  // et la déconnexion restait bloquée (vu dans Chrome, v202)
  const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 4000))]);
  async function current(){
    if (!supported() || isNative()) return null;
    const reg = await swReady();
    return reg ? reg.pushManager.getSubscription() : null;
  }
  // 'on' | 'off' | 'denied' | 'needs-install' (iPhone hors écran d'accueil) | 'unsupported'
  async function refreshState(){
    if (isNative()){
      const P = NP();
      if (!P) state = 'unsupported';
      else { const p = (await P.checkPermissions().catch(() => ({}))).receive; state = p === 'denied' ? 'denied' : p === 'granted' && apnsToken() ? 'on' : 'off'; }
    }
    else if (isIOS && !standalone()) state = 'needs-install';
    else if (!supported()) state = 'unsupported';
    else if (Notification.permission === 'denied') state = 'denied';
    else state = (Notification.permission === 'granted' && await current()) ? 'on' : 'off';
    return state;
  }
  async function save(sub){
    const j = sub.toJSON();
    await NoboSync.rest('POST', 'push_subscriptions?on_conflict=endpoint',
      {endpoint:j.endpoint, p256dh:j.keys.p256dh, auth:j.keys.auth, user_id:NoboSync.user().id}, 'resolution=merge-duplicates,return=minimal');
    store(SYNC_K, String(Date.now()));
  }
  // À appeler directement depuis un toucher (iOS refuse la demande sinon)
  async function enable(){
    if (isNative()){
      const P = NP(); if (!P) return refreshState();
      const perm = (await P.requestPermissions().catch(() => ({}))).receive;
      if (perm !== 'granted'){ await refreshState(); return state; }
      const tok = await apnsRegister();
      if (!tok) throw new Error('jeton Apple indisponible');
      await apnsSave(tok); await apnsListen();
      state = 'on';
      return state;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted'){ await refreshState(); return state; }
    const reg = await swReady();
    if (!reg){ state = 'unsupported'; return state; }
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key()});
    await save(sub);
    state = 'on';
    return state;
  }
  async function disable(){
    if (isNative()){
      const tok = apnsToken();
      if (tok){ try { await NoboSync.rest('DELETE', `push_subscriptions?endpoint=eq.${encodeURIComponent(PREFIX() + tok)}`); } catch(e){} }
      store(TOKEN_K, null);
      try { await NP().unregister(); } catch(e){}
      await refreshState();
      return state;
    }
    const sub = await current();
    if (sub){
      try { await NoboSync.rest('DELETE', `push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`); } catch(e){}
      await sub.unsubscribe();
    }
    state = 'off';
    return state;
  }
  // Au lancement : l'abonnement du téléphone est renvoyé au serveur une fois par jour (il peut changer ou avoir été effacé)
  async function init(){
    if (isNative()) await apnsListen();
    await refreshState();
    if (state !== 'on' || !NoboSync.user()) return state;
    const last = +stored(SYNC_K) || 0;
    if (isNative()){
      // Le jeton de l'iPhone peut changer (restauration, réinstallation) : redemandé à chaque lancement, renvoyé s'il change
      const tok = await apnsRegister();
      if (tok && (tok !== apnsToken() || Date.now() - last > 864e5)){ try { await apnsSave(tok); } catch(e){} }
      return state;
    }
    if (Date.now() - last > 864e5){ try { await save(await current()); } catch(e){} }
    return state;
  }
  function setBadge(n){
    // Appli iPhone : pas de pastille sur l'icône (les notifications sont retirées à l'ouverture de l'appli, voir apnsListen)
    if (isNative()) return;
    try { if (!('setAppBadge' in navigator)) return; n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch(e){}
  }
  // Adresse de l'abonnement push de cet appareil (null si les notifications sont coupées) : sert à la présence à l'écran
  const endpoint = () => isNative() ? Promise.resolve(apnsToken() ? PREFIX() + apnsToken() : null) : current().then(s => s ? s.endpoint : null).catch(() => null);
  return {init, enable, disable, refreshState, setBadge, endpoint, onOpen, state:() => state};
})();
