// Cache hors ligne : l'appli s'ouvre toujours depuis le téléphone (instantané, même si le site est
// indisponible). Chaque nouvelle version (CACHE) est téléchargée d'un bloc en arrière-plan pour la prochaine ouverture.
const CACHE = 'grimpe-v204-20261214';
const FILES = ['css/tokens.css', 'css/composants.css', 'css/mouvement.css', 'config.js', 'js/natif.js', 'js/cotations.js', 'css/app.css', 'js/base.js', 'js/stats.js', 'js/bilans.js', 'js/social.js', 'js/chat.js', 'js/notifs.js', 'js/plans.js', 'js/defis.js', 'js/direct.js', 'js/commu.js', 'js/ecrans/navigation.js', 'js/ecrans/grimpeurs.js', 'js/ecrans/guide.js', 'js/ecrans/reglages.js', 'js/ecrans/compte.js', 'js/ecrans/seance.js', 'js/ecrans/recap.js', 'js/ecrans/profil.js', 'js/ecrans/navigation-pages.js', 'js/ecrans/glisser.js', 'js/ecrans/rendu.js', 'js/fiches.js', 'js/partage.js', 'js/outils-seance.js', 'js/actions.js', 'js/actions-amis.js', 'js/main.js', 'fonts/manrope-latin.woff2', 'fonts/manrope-latin-ext.woff2', 'fonts/fredoka-latin.woff2', 'nobo-errors.js', 'nobo-store.js', 'nobo-avatars.js', 'nobo-sync.js', 'nobo-social.js', 'nobo-push.js', 'nobo-holds.js', 'assets/holds/jaune.svg', 'assets/holds/vert.svg', 'assets/holds/bleu.svg', 'assets/holds/violet.svg', 'assets/holds/rouge.svg', 'assets/holds/blanc.svg', 'assets/holds/noir.svg', 'assets/holds/gris.svg',
  "nobo-icons.js","vendor/qrcode.js","vendor/jsQR.js","vendor/zxing.js","vendor/JsBarcode.js","assets/icons/timer.svg","assets/icons/alarm-clock.svg","assets/icons/pencil-line.svg","assets/icons/dumbbell.svg","assets/icons/activity.svg","assets/icons/refresh-cw.svg","assets/icons/person-standing.svg","assets/icons/footprints.svg","assets/icons/cable.svg","assets/icons/grip-horizontal.svg","assets/icons/bike.svg","assets/icons/notebook-pen.svg","assets/icons/camera.svg","assets/icons/download.svg","assets/icons/upload.svg","assets/icons/book-open.svg","assets/icons/volume-2.svg","assets/icons/volume-x.svg","assets/icons/zap.svg","assets/icons/flame.svg","assets/icons/target.svg","assets/icons/trophy.svg","assets/icons/mountain.svg","assets/icons/medal.svg","assets/icons/sparkles.svg","assets/icons/star.svg","assets/icons/party-popper.svg","assets/icons/crown.svg","assets/icons/palette.svg","assets/icons/layers.svg","assets/icons/brick-wall.svg","assets/icons/brain.svg","assets/icons/calendar-days.svg","assets/icons/chart-no-axes-combined.svg","assets/icons/chart-column.svg","assets/icons/triangle.svg","assets/icons/heart.svg","assets/icons/circle-check.svg","assets/icons/circle-x.svg","assets/icons/triangle-alert.svg","assets/icons/hourglass.svg","assets/icons/repeat.svg","assets/icons/arrow-up.svg","assets/icons/coffee.svg","assets/icons/shield-check.svg","assets/icons/eye.svg","assets/icons/user-round.svg","assets/icons/backpack.svg","assets/icons/baby.svg","assets/icons/hand-helping.svg","assets/icons/octagon-pause.svg","assets/icons/wrench.svg","assets/icons/handshake.svg","assets/icons/share-2.svg","assets/icons/smartphone.svg","assets/icons/square.svg","assets/icons/list-ordered.svg","assets/icons/trash-2.svg","assets/icons/hand.svg","assets/icons/thumbs-up.svg","assets/icons/search.svg","assets/icons/play.svg","assets/icons/house.svg","assets/icons/users-round.svg","assets/icons/sliders-horizontal.svg","assets/icons/plus.svg","assets/icons/chevron-left.svg","assets/icons/chevron-right.svg","assets/icons/undo-2.svg","assets/icons/circle.svg","assets/gobi/moods/gobi-epuise.webp","assets/gobi/moods/gobi-bof.webp","assets/gobi/moods/gobi-correct.webp","assets/gobi/moods/gobi-en-forme.webp","assets/gobi/moods/gobi-au-top.webp",
  './', 'manifest.json', 'gobi.css', 'lilas.css', 'verre.css', 'forme.css', 'preview-data.js',
  'assets/gobi/welcome.webp', 'assets/gobi/celebrate.webp',
  'assets/badges/seances/jaune.webp', 'assets/badges/seances/vert.webp', 'assets/badges/seances/bleu.webp', 'assets/badges/seances/violet.webp', 'assets/badges/seances/rouge.webp', 'assets/badges/seances/blanc.webp', 'assets/badges/seances/noir.webp', 'assets/badges/flashs/jaune.webp', 'assets/badges/flashs/vert.webp', 'assets/badges/flashs/bleu.webp', 'assets/badges/flashs/violet.webp', 'assets/badges/flashs/rouge.webp', 'assets/badges/flashs/blanc.webp', 'assets/badges/flashs/noir.webp', 'assets/badges/flamme/jaune.webp', 'assets/badges/flamme/vert.webp', 'assets/badges/flamme/bleu.webp', 'assets/badges/flamme/violet.webp', 'assets/badges/flamme/rouge.webp', 'assets/badges/flamme/blanc.webp', 'assets/badges/flamme/noir.webp',
  'assets/badges/objectifs/jaune.webp', 'assets/badges/objectifs/vert.webp', 'assets/badges/objectifs/bleu.webp', 'assets/badges/objectifs/violet.webp', 'assets/badges/objectifs/rouge.webp', 'assets/badges/objectifs/blanc.webp', 'assets/badges/objectifs/noir.webp', 'assets/badges/points/jaune.webp', 'assets/badges/points/vert.webp', 'assets/badges/points/bleu.webp', 'assets/badges/points/violet.webp', 'assets/badges/points/rouge.webp', 'assets/badges/points/blanc.webp', 'assets/badges/points/noir.webp', 'assets/badges/tractions/jaune.webp', 'assets/badges/tractions/vert.webp', 'assets/badges/tractions/bleu.webp', 'assets/badges/tractions/violet.webp', 'assets/badges/tractions/rouge.webp', 'assets/badges/tractions/blanc.webp', 'assets/badges/tractions/noir.webp', 'assets/badges/pompes/jaune.webp', 'assets/badges/pompes/vert.webp', 'assets/badges/pompes/bleu.webp', 'assets/badges/pompes/violet.webp', 'assets/badges/pompes/rouge.webp', 'assets/badges/pompes/blanc.webp', 'assets/badges/pompes/noir.webp', 'assets/badges/poutre/jaune.webp', 'assets/badges/poutre/vert.webp', 'assets/badges/poutre/bleu.webp', 'assets/badges/poutre/violet.webp', 'assets/badges/poutre/rouge.webp', 'assets/badges/poutre/blanc.webp', 'assets/badges/poutre/noir.webp', 'assets/badges/barre/jaune.webp', 'assets/badges/barre/vert.webp', 'assets/badges/barre/bleu.webp', 'assets/badges/barre/violet.webp', 'assets/badges/barre/rouge.webp', 'assets/badges/barre/blanc.webp', 'assets/badges/barre/noir.webp',
  'assets/badges/couleurs/jaune.webp', 'assets/badges/couleurs/vert.webp', 'assets/badges/couleurs/bleu.webp', 'assets/badges/couleurs/violet.webp', 'assets/badges/couleurs/rouge.webp', 'assets/badges/couleurs/blanc.webp', 'assets/badges/couleurs/noir.webp', 'assets/badges/blocs/jaune.webp', 'assets/badges/blocs/vert.webp', 'assets/badges/blocs/bleu.webp', 'assets/badges/blocs/violet.webp', 'assets/badges/blocs/rouge.webp', 'assets/badges/blocs/blanc.webp', 'assets/badges/blocs/noir.webp', 'assets/badges/audessus/jaune.webp', 'assets/badges/audessus/vert.webp', 'assets/badges/audessus/bleu.webp', 'assets/badges/audessus/violet.webp', 'assets/badges/audessus/rouge.webp', 'assets/badges/audessus/blanc.webp', 'assets/badges/audessus/noir.webp', 'assets/badges/polyvalent/jaune.webp', 'assets/badges/polyvalent/vert.webp', 'assets/badges/polyvalent/bleu.webp', 'assets/badges/polyvalent/violet.webp', 'assets/badges/polyvalent/rouge.webp', 'assets/badges/polyvalent/blanc.webp', 'assets/badges/polyvalent/noir.webp', 'assets/badges/antistyles/jaune.webp', 'assets/badges/antistyles/vert.webp', 'assets/badges/antistyles/bleu.webp', 'assets/badges/antistyles/violet.webp', 'assets/badges/antistyles/rouge.webp', 'assets/badges/antistyles/blanc.webp', 'assets/badges/antistyles/noir.webp', 'assets/badges/reglette/jaune.webp', 'assets/badges/reglette/vert.webp', 'assets/badges/reglette/bleu.webp', 'assets/badges/reglette/violet.webp', 'assets/badges/reglette/rouge.webp', 'assets/badges/reglette/blanc.webp', 'assets/badges/reglette/noir.webp',
  'assets/gobi/app-icon-32.png?v=gobi-clindoeil-20261008', 'assets/gobi/app-icon-180.png?v=gobi-clindoeil-20261008', 'assets/gobi/app-icon-192.png?v=gobi-clindoeil-20261008', 'assets/gobi/app-icon-512.png?v=gobi-clindoeil-20261008'];
// Une version s'installe d'un bloc : tous ses fichiers, frais du serveur, ou rien (nouvel essai au lancement suivant).
// Ainsi un téléphone n'a jamais une page récente avec du code ancien ou manquant, même pendant une mise en ligne.
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache:'reload'}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate' && new URL(e.request.url).searchParams.has('demo')) {
    e.respondWith(fetch(e.request).catch(() => caches.match('./')));
    return;
  }
  const same = new URL(e.request.url).origin === location.origin;
  // Autres sites (GIF GIPHY, Supabase) : le navigateur s'en charge directement. Les relayer d'ici les soumettait à la CSP
  // du service worker, qui n'autorise pas les images GIPHY en connect-src : GIF cassés depuis v109. Rien n'en était gardé en cache.
  if (!same) return;
  // Local previews should show code changes immediately; cached assets remain available offline.
  if (same && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
    const net = fetch(e.request).then(r => { if (r.ok){ const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; });
    e.respondWith(net.catch(() => caches.match(e.request, {ignoreSearch:true})));
    return;
  }
  // Version en cache servie telle quelle (pas de mise à jour fichier par fichier) ; le reste depuis le réseau
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit ||
    fetch(e.request).then(r => { if (r.ok && same){ const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
      .catch(() => e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});

// Notifications push : affichage, pastille sur l'icône, ouverture de la bonne page au toucher
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch(_){ d = {body:e.data && e.data.text()}; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Nobbo', {body:d.body || '', tag:d.tag, icon:'assets/gobi/app-icon-192.png?v=gobi-clindoeil-20261008',
      badge:'assets/gobi/app-icon-192.png?v=gobi-clindoeil-20261008', data:{url:d.url || './'}}),
    self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => {}) : null,
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c){ c.postMessage({nobo:'open', url}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
