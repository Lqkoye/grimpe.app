/* Écran · Compte, synchro, réseau et connexion. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Compte ---------- */
function syncText(){
  const st = NoboSync.status(), ago = st.last ? Math.round((Date.now() - st.last)/60000) : null;
  return {syncing:'Synchronisation…', pending:"Modifications en attente d'envoi", offline:'Hors ligne : envoi dès le retour du réseau',
    error:'Souci de synchro, nouvel essai bientôt', idle:'Connexion…', off:'Non connecté',
    ok:'Synchronisé ' + (ago === null ? '' : ago < 1 ? "à l'instant" : ago < 60 ? 'il y a ' + ago + ' min' : 'le ' + new Date(st.last).toLocaleDateString('fr-FR', {day:'numeric', month:'short'}))}[st.s] || '';
}
// Réseau : bandeau « hors ligne » au-dessus de la barre du bas (les séances et les envois sont gardés), bulle au retour
let NET_OK = navigator.onLine !== false, NET_PENDING = 0, NET_SINCE = 0;
function setNet(ok){
  if (ok === NET_OK) return;
  NET_OK = ok;
  if (!ok) NET_SINCE = Date.now();
  else if (Date.now() - NET_SINCE > 3000) toast(NET_PENDING ? '✅ De retour en ligne : tes envois partent' : '✅ De retour en ligne');
  netBar();
}
function netBar(){
  let el = $('#netbar');
  if (NET_OK){ if (el) el.remove(); return; }
  if (!el){ el = document.createElement('div'); el.id = 'netbar'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = iconText(`📡 Hors ligne · tout est gardé${NET_PENDING ? ` · ${plural(NET_PENDING, 'envoi')} en attente` : ''}`);
}
addEventListener('offline', () => setNet(false));
addEventListener('online', () => setNet(true));
function onSyncStatus(st){
  if (st.s === 'offline') setNet(false); else if (st.s === 'ok') setNet(true);
  const el = $('#syncline'); if (el) el.textContent = syncText();
  if (st.s === 'off' && V.name === 'settings' && !$('#ov')) render();
}
let LG = null;
// Compte de démonstration pour la vérification d'Apple (TestFlight, App Store) : pas de code par e-mail, un mot de passe (choisi par
// l'utilisateur dans Supabase, jamais dans le dépôt). Tout le monde d'autre se connecte par code.
const REVIEW_LOGINS = ['nobo.escalade+review@gmail.com'];
/* Continuer avec Apple (v196, appli iPhone seulement) : module natif NobboApple (NobboNatif.swift) → jeton d'identité → Supabase
   (grant id_token, NoboSync.signInIdToken). Même adresse e-mail que le compte existant = même compte ; « Masquer mon adresse »
   donne une adresse relais d'Apple, donc un autre compte (d'où la phrase sous le bouton). Prénom d'Apple (première connexion
   seulement) proposé à la création du profil (APPLE_NAME). Supprimer son compte révoque aussi l'accès Apple (deleteAccountGo). */
const appleNative = () => { const C = window.Capacitor || {}; return (IS_NATIVE && C.Plugins && C.Plugins.NobboApple) || null; };
let APPLE_NAME = '';
const APPLE_LOGO = '<svg class="applelogo" viewBox="0 0 17 20" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.5 4.8 1.8 5.8.9 7.4c-1.9 3.3-.5 8.2 1.3 10.9.9 1.3 2 2.8 3.4 2.7 1.4-.1 1.9-.9 3.5-.9s2.1.9 3.5.9c1.5 0 2.4-1.3 3.3-2.6 1-1.5 1.5-3 1.5-3.1-.1 0-2.9-1.1-3.3-4.7zM11.5 2.9c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3-1.5z"/></svg>';
const rndHex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
// Formulaire de connexion (e-mail + conditions → code, ou mot de passe pour REVIEW_LOGINS) : dans la page de connexion (v193) ou une fenêtre
function loginForm(){
  const code = LG.step === 'code';
  if (LG.step === 'pwd'){
    return `<h2>Mot de passe</h2>
    <p class="hint lghint">Compte de démonstration <b>${esc(LG.email)}</b>.</p>
    <input id="lgpwd" class="inp" type="password" autocomplete="current-password" aria-label="Mot de passe">
    <p class="lgerr" id="lgerr">${LG.err ? esc(LG.err) : ''}</p>
    <div class="row"><button class="btn dark" data-a="lgBack">Retour</button><button class="btn" data-a="lgPwd" id="lgok">${LG.busy ? 'Connexion…' : 'Se connecter'}</button></div>`;
  }
  return code ? `
    <h2>Entre le code</h2>
    <p class="hint lghint">Envoyé à <b>${esc(LG.email)}</b>. Regarde aussi dans les spams.</p>
    <input id="lgcode" class="inp lgcode" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="••••••" aria-label="Code reçu par e-mail">
    <p class="lgerr" id="lgerr">${LG.err ? esc(LG.err) : ''}</p>
    <div class="row"><button class="btn dark" data-a="lgBack">Retour</button><button class="btn" data-a="lgVerify" id="lgok">${LG.busy ? 'Vérification…' : 'Valider'}</button></div>` : `
    <h2>Se connecter</h2>
    ${appleNative() ? `<p class="hint lghint">Tes séances seront sauvegardées en ligne et synchronisées entre tes appareils.</p>
    <label class="lgterms"><input type="checkbox" id="lgterms" ${LG.terms ? 'checked' : ''}><span>J'accepte les <a href="${pageUrl('cgu')}">conditions d'utilisation</a>, dont la tolérance zéro envers les contenus abusifs, et la <a href="${pageUrl('confidentialite')}">politique de confidentialité</a>.</span></label>
    <p class="lgerr" id="lgerr">${LG.err ? esc(LG.err) : ''}</p>
    <button class="btn big lgapple" data-a="lgApple">${APPLE_LOGO} ${LG.busy === 'apple' ? 'Connexion…' : 'Continuer avec Apple'}</button>
    <p class="hint lgapplehint">Déjà un compte ? Garde la même adresse e-mail (sans la masquer) pour le retrouver.</p>
    <div class="lgor"><span>ou avec ton e-mail</span></div>
    <label class="lbl" for="lgmail">Adresse e-mail</label>
    <input id="lgmail" class="inp" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(LG.email || '')}" placeholder="toi@exemple.fr">
    <div class="row"><button class="btn" data-a="lgSend" id="lgok">${LG.busy === true ? 'Envoi…' : 'Recevoir un code'}</button></div>` : `
    <p class="hint lghint">Tes séances seront sauvegardées en ligne et synchronisées entre tes appareils. Pas de mot de passe : tu reçois un code par e-mail.</p>
    <label class="lbl" for="lgmail">Adresse e-mail</label>
    <input id="lgmail" class="inp" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(LG.email || '')}" placeholder="toi@exemple.fr">
    <p class="lgerr" id="lgerr">${LG.err ? esc(LG.err) : ''}</p>
    <label class="lgterms"><input type="checkbox" id="lgterms" ${LG.terms ? 'checked' : ''}><span>J'accepte les <a href="${pageUrl('cgu')}">conditions d'utilisation</a>, dont la tolérance zéro envers les contenus abusifs, et la <a href="${pageUrl('confidentialite')}">politique de confidentialité</a>.</span></label>
    <div class="row"><button class="btn" data-a="lgSend" id="lgok">${LG.busy ? 'Envoi…' : 'Recevoir un code'}</button></div>`}`;
}
// Écouteurs du formulaire ; focus seulement après une étape (pas au lancement : le clavier cacherait la page)
function loginBind(focus = true){
  const p = $('#lgpwd'); if (p){ p.addEventListener('keydown', e => { if (e.key === 'Enter') $('#lgok').click(); }); if (focus) setTimeout(() => p.isConnected && p.focus(), 250); return; }
  const code = !!$('#lgcode');
  const box = $('#lgterms'); if (box) box.addEventListener('change', () => { LG.terms = box.checked; const e = $('#lgerr'); if (e && box.checked) e.textContent = ''; });
  const inp = $(code ? '#lgcode' : '#lgmail');
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('#lgok').click(); });
  if (code) inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, ''); });
  if (focus) setTimeout(() => inp.isConnected && inp.focus(), 250);
}
function loginSheet(){
  if (V.name === 'login'){ render(); if (LG && (LG.step !== 'email' || LG.err)) setTimeout(() => { const i = $('#lgpwd') || $('#lgcode') || $('#lgmail'); if (i) i.focus(); }, 250); return; }
  openSheet(loginForm()); loginBind();
}
// Page de connexion (v193, demande de l'utilisateur) : sans compte, l'appli ne s'ouvre pas (sauf le mode démonstration des robots)
const needLogin = () => !IS_DEMO && !NoboSync.user();
function loginView(){
  if (!LG) LG = {step:'email', email:''};
  return `<main class="pad loginpage"><div class="lgwelcome"><img src="${GOBI.welcome}" width="130" height="130" alt=""><h1>Bienvenue sur Nobbo</h1>
    <p>Connecte-toi pour noter tes séances, les retrouver sur tous tes appareils et grimper avec tes amis.</p></div>
    <div class="lgcard">${loginForm()}</div></main>`;
}
async function lgLinked(user){
  setTimeout(termsCheck, 6000);
  const n = S.sessions.filter(s => s.done).length;
  const finish = async keep => {
    closeSheet(); toast('☁️ Connecté : synchronisation…');
    await NoboSync.linked(keep);
    initSocial();
    sfx.ok(); toast(NoboSync.status().s === 'ok' ? '✅ Données synchronisées' : '☁️ Connecté. La synchro reprendra dès que possible.');
    // Depuis la page de connexion : l'accueil si le compte a déjà son profil, sinon le guide de sécurité puis la création du profil
    if (V.name === 'login') V = S.onboarded ? {name:'home'} : {name:'guide', onboard:true, tab:'secu'};
    render();
    if (soloProfile()){ save(); render(); }
    askProfile();
    uploadAvPhoto(); // photo de profil choisie avant la connexion : rattachée au compte
    setTimeout(friendLink, 1500); // lien d'ami ouvert avant la connexion
  };
  if (!NoboSync.hasData(S) || NoboSync.lastOwner() === user.id) return finish(true);
  openSheet(`<div class="cfm"><h2>Les données de ce téléphone</h2><p>Ce téléphone contient ${S.profiles.length} profil${S.profiles.length > 1 ? 's' : ''} et ${n} séance${n > 1 ? 's' : ''}. On les ajoute à ton compte ?</p></div>
    <div style="display:grid;gap:10px;margin-top:6px"><button class="btn big" data-a="lgKeep" data-v="1">Oui, les ajouter à mon compte</button>
    <button class="btn dark" data-a="lgKeep" data-v="0">Non, les effacer de ce téléphone</button></div>`);
  lgLinked.cb = finish;
}
