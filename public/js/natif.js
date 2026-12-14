/* Appli Android (Capacitor) : bouton retour, partage de fichiers, et ce qui distingue Android de l'iPhone.
   Chargé en dernier par index.html. Sans Capacitor (site web, appli installée depuis le navigateur), ce fichier ne fait rien. */
'use strict';
const IS_ANDROID = IS_NATIVE && !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android');
if (IS_ANDROID) document.documentElement.classList.add('android');

/* ---------- Bouton retour (et geste retour) ----------
   Ferme d'abord ce qui est ouvert par-dessus (roue des styles, chrono, story, menu d'un message, fenêtre, visite guidée),
   puis revient à l'écran précédent, puis à l'accueil ; depuis l'accueil, l'appli passe en arrière-plan au lieu de se fermer. */
function nativeBack(){
  if (typeof WHEEL !== 'undefined' && WHEEL && typeof closeWheel === 'function'){ closeWheel(); return; }
  if (typeof CH !== 'undefined' && CH && A.chCancel){ A.chCancel(); return; }
  if (typeof WR !== 'undefined' && WR && typeof closeWrapped === 'function'){ closeWrapped(); return; }
  if ($('.mf-bg') && typeof closeMsgFocus === 'function'){ closeMsgFocus(); return; }
  if ($('#ov')){ closeSheet(); return; }
  if ($('#tour') && A.tourSkip){ A.tourSkip(); return; }
  if (V.back){ A.back(); return; }
  if (V.name !== 'home' && !needLogin()){ sfx.tap(); go({name:'home'}); return; }
  const App = NATIVE.App; if (App && App.minimizeApp) App.minimizeApp().catch(() => {});
}
if (IS_NATIVE && NATIVE.App && NATIVE.App.addListener) NATIVE.App.addListener('backButton', nativeBack);

/* ---------- Partager ou enregistrer un fichier ----------
   La vue web d'Android n'a ni navigator.share ni téléchargement : les fichiers (sauvegarde, export CSV, images à partager)
   passent par le cache de l'appli puis la feuille de partage d'Android. Le reste du code appelle navigator.share comme sur le web. */
if (IS_NATIVE && NATIVE.Filesystem && NATIVE.Share){
  const toBase64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
  const safeName = n => String(n || 'fichier').replace(/[^\w.\- ]+/g, '_').slice(0, 80);
  navigator.canShare = d => !!d && (!!(d.files && d.files.length) || !!d.text || !!d.url);
  navigator.share = async d => {
    const files = [];
    for (const f of (d && d.files) || []){
      const w = await NATIVE.Filesystem.writeFile({path:safeName(f.name), data:await toBase64(f), directory:'CACHE'});
      files.push(w.uri);
    }
    try {
      await NATIVE.Share.share({title:d.title || undefined, text:d.text || undefined, url:d.url || undefined, ...(files.length ? {files} : {}), dialogTitle:d.title || 'Partager'});
    } catch(e){
      // Fermé sans rien choisir : même signal que sur le web
      if (/cancel/i.test(String(e && (e.message || e)))){ const a = new Error('Partage annulé'); a.name = 'AbortError'; throw a; }
      throw e;
    }
  };
}
