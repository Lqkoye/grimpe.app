/* Nobbo · remontée automatique des erreurs (38_erreurs_auto.sql). Chargé en premier : il voit aussi les erreurs du démarrage.
   Anonyme : ni compte, ni identifiant d'appareil, rien de ce qu'on a saisi (le serveur nettoie aussi e-mails, jetons, identifiants).
   Les erreurs sont regroupées sur le téléphone (une par message et fichier, avec un compteur), gardées si le réseau manque,
   et envoyées par lots : quelques secondes après la première, et quand on quitte l'appli. */
'use strict';
const NoboErrors = (() => {
  const API = (window.GRIMPE_CONFIG || {}).supabaseUrl || '', KEY = (window.GRIMPE_CONFIG || {}).supabaseKey || ''; // config.js
  const Q_K = 'nobo.errq', MAX = 20;
  // Ce qui n'est pas un bug de Nobbo : réseau coupé, requête annulée, bruit des navigateurs, script d'une autre origine (extension)
  const NOISE = /Failed to fetch|Load failed|NetworkError|network connection was lost|Internet connection appears to be offline|AbortError|operation was aborted|due to access control checks|cancelled|annulé|ResizeObserver loop|^Script error\.?$/i;
  let q = [], timer = null, sent = 0, version = '';
  try { q = JSON.parse(localStorage.getItem(Q_K) || '[]'); if (!Array.isArray(q)) q = []; } catch(e){ q = []; }
  const keep = () => { try { localStorage.setItem(Q_K, JSON.stringify(q)); } catch(e){} };
  const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const platform = () => native() ? 'ios' : (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) ? 'pwa' : 'web';
  // Page en cours (V est une variable des scripts de l'appli, pas encore définie au tout début)
  const page = () => { try { return typeof V !== 'undefined' && V ? String(V.name || '') : 'démarrage'; } catch(e){ return ''; } };
  // Version installée : le cache hors ligne, sinon (appli native, navigateur sans service worker) le fichier sw.js
  (window.caches ? caches.keys() : Promise.resolve([])).then(ks => ks.find(x => /^nobo-v\d+/.test(x)) || fetch('sw.js').then(r => r.text()).then(t => (t.match(/nobo-v\d+[\w-]*/) || [''])[0]))
    .then(v => { version = v || ''; }).catch(() => {});
  const ours = src => { if (!src) return true; try { const u = new URL(src, location.href); return u.origin === location.origin; } catch(e){ return false; } };

  function add(e){
    try {
      const message = String(e.message || '').slice(0, 300);
      if (!message || NOISE.test(message) || !ours(e.source) || sent > 50) return;
      const source = String(e.source || '').replace(location.origin + '/', '').slice(0, 120);
      const same = q.find(x => x.message === message && x.source === source);
      if (same){ same.count = Math.min((same.count || 1) + 1, 1000); same.page = page(); }
      else if (q.length < MAX) q.push({message, source, line:e.line || null, col:e.col || null, stack:String(e.stack || '').slice(0, 1500), page:page(),
        platform:platform(), ua:navigator.userAgent.slice(0, 160), count:1});
      keep();
      clearTimeout(timer); timer = setTimeout(flush, 5000);
    } catch(err){}
  }
  async function flush(){
    clearTimeout(timer); timer = null;
    if (!q.length || navigator.onLine === false) return;
    const list = q.map(x => ({...x, version})), n = list.length;
    try {
      const r = await fetch(API + '/rest/v1/rpc/report_errors', {method:'POST', keepalive:true,
        headers:{apikey:KEY, Authorization:'Bearer ' + KEY, 'Content-Type':'application/json'}, body:JSON.stringify({list})});
      if (r.ok){ q.splice(0, n); sent += n; keep(); }
    } catch(e){}
  }
  addEventListener('error', e => { if (e.message) add({message:e.message, source:e.filename, line:e.lineno, col:e.colno, stack:e.error && e.error.stack}); });
  addEventListener('unhandledrejection', e => { const r = e.reason; add({message:'promesse : ' + String(r && r.message || r), stack:r && r.stack}); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  addEventListener('online', () => { if (q.length) setTimeout(flush, 2000); });
  if (q.length) setTimeout(flush, 8000); // restées d'une visite précédente (pas de réseau)
  // Refus inattendu du serveur (appelé par nobo-sync.js) : la table seulement, jamais d'identifiant ni de valeur
  function http(method, path, status, code, msg){
    if (status === 401 || status === 409 || /rate_limited/.test(String(msg || '')) || (status >= 500 && navigator.onLine === false)) return;
    add({message:`serveur ${status}${code ? ' ' + String(code).slice(0, 40) : ''} : ${method} ${String(path).split('?')[0].replace(/[0-9a-f-]{20,}/gi, '…')}`, source:'nobo-sync.js'});
  }
  // Erreur attrapée par l'appli mais qu'on veut quand même connaître
  const report = (err, where) => add({message:(where ? where + ' : ' : '') + String(err && err.message || err), stack:err && err.stack, source:'nobo-errors.js'});
  return {report, http, flush, pending:() => q.length};
})();
