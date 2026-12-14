/* Écran · Grimpeurs du téléphone et profil à créer. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Grimpeurs ---------- */
// Mon profil (« C'est moi »), seulement une fois connecté
const meP = () => S.profiles.find(p => p.id === S.me) || (IS_DEMO ? S.profiles[0] || null : null);
// Pas encore de profil : on propose d'en créer un (ou de se connecter pour retrouver le sien)
function askProfile(){
  if (IS_DEMO || needLogin() || !S.onboarded || meP()) return;
  if (S.profiles.length > 1) setTimeout(pickMeSheet, 600);
  else setTimeout(() => { if (!meP() && !$('#ov')) openNewProfile(false); }, 600);
}
function noProfileHTML(){
  return `<div class="noprof"><img src="${GOBI.welcome}" width="150" height="150" alt="">
    <h1>Crée ton profil</h1><p>Il te faut un profil pour enregistrer tes grimpes : ton niveau, tes séances et tes progrès.</p>
    <button class="btn big" data-a="newProfile">Se créer un profil</button>
    ${!IS_DEMO && !NoboSync.user() ? '<button class="text-action" data-a="login">Déjà un compte ? Se connecter</button>' : ''}</div>`;
}
function profilesView(){
  if (meP()){ V = {name:'profile', id:meP().id}; return profileView(); }
  return `<header class="top"><div class="ptitle">Profil</div></header><main class="pad">${noProfileHTML()}</main>`;
}
