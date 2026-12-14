/* Écran · Réglages. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Réglages ---------- */
// Réglage « Me trouver par mon prénom » (accounts.findable) : lu sur le serveur à la première visite des Réglages
let FINDABLE = null;
function findableLoad(){
  if (FINDABLE !== null || IS_DEMO || !NoboSync.user()) return; FINDABLE = true;
  NoboSync.rest('GET', `accounts?select=findable&id=eq.${NoboSync.user().id}`).then(r => { FINDABLE = !r || !r[0] || r[0].findable !== false; if (V.name === 'settings' && !$('#ov')) render(); }).catch(() => { FINDABLE = null; });
}
// Thème affiché : Bleu nuit = sombre + teinte bleue
const themeKey = () => (S.theme || 'auto') === 'dark' && S.darkTone === 'blue' ? 'blue' : (S.theme || 'auto');
function settingsView(){
  const last = S.lastBackup ? new Date(S.lastBackup).toLocaleDateString('fr-FR', {day:'numeric', month:'long'}) : 'jamais';
  return `
  <header class="top"><button class="icon" data-a="nav" data-v="profiles" aria-label="Retour au profil">${ui('left')}</button><div class="ttl">Réglages</div><span class="icon ghost"></span></header>
  <main class="pad setmain">
    <input class="inp" id="setq" type="search" value="${esc(V.sq || '')}" aria-label="Chercher un réglage" placeholder="Chercher un réglage" autocomplete="off" enterkeyhint="search">
    <div class="empty" id="setnone" hidden><strong>Aucun réglage trouvé.</strong>Essaie un autre mot.</div>
    <h2>Compte</h2>
    ${IS_DEMO ? '<p class="hint">Pas de compte en mode démonstration.</p>' : NoboSync.user() ? `<div class="list">
      <div class="srow"><span class="ri">${ui('cloud')}</span><b>${esc(NoboSync.user().email)}<small id="syncline">${syncText()}</small></b><button class="text-action" data-a="syncNow">Synchroniser</button></div>
      <div class="srow"><span class="ri">${ui('bell')}</span><b>Notifications<small id="pushline">${pushText()}</small></b>${['on', 'off', 'unknown'].includes(NoboPush.state()) ? `<button class="tgl ${NoboPush.state() === 'on' ? 'on' : ''}" role="switch" aria-checked="${NoboPush.state() === 'on'}" aria-label="Notifications" data-a="togglePush"></button>` : ''}</div>
      ${NoboPush.state() === 'on' ? `<button class="srow" data-a="notifPrefs"><span class="ri">${ui('bell')}</span><b>Choisir mes notifications<small>${notifOff().length ? `${notifOff().length} type${notifOff().length > 1 ? 's' : ''} coupé${notifOff().length > 1 ? 's' : ''}` : 'Toutes activées'}</small></b><i>›</i></button>` : ''}
      ${NoboPush.state() === 'on' ? ['flame', 'recap'].map(k => { const pr = nudgePrefs(), on = pr[k] !== false, lun = pr.recapAt === 'lun';
        return `<div class="srow"><span class="ri">${sym(k === 'flame' ? '🔥' : '📊')}</span><b>${k === 'flame' ? 'Rappel de flamme<small>Samedi soir, si elle va s’éteindre</small>' : `Bilan de la semaine<small>Ta semaine résumée, ${lun ? 'lundi à 9 h' : 'dimanche à 19 h'}</small>`}</b><button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${k === 'flame' ? 'Rappel de flamme' : 'Bilan de la semaine'}" data-a="nudgeToggle" data-v="${k}"></button></div>`
          + (k === 'recap' && on ? `<div class="srow recapat"><span class="ri"></span><div class="seg2"><button class="${lun ? '' : 'on'}" data-a="nudgeAt" data-v="dim" aria-pressed="${!lun}">Dimanche soir</button><button class="${lun ? 'on' : ''}" data-a="nudgeAt" data-v="lun" aria-pressed="${lun}">Lundi matin</button></div></div>` : ''); }).join('') : ''}
      ${NoboPush.state() === 'on' ? `<button class="srow" data-a="pushTest"><span class="ri">${ui('bell')}</span><b>Notification de test<small>Vérifie qu'elles arrivent ici</small></b><i>›</i></button>` : ''}
      <div class="srow"><span class="ri">${ui('search')}</span><b>Me trouver par mon prénom<small>Les autres peuvent te chercher et te demander en ami</small></b><button class="tgl ${FINDABLE !== false ? 'on' : ''}" role="switch" aria-checked="${FINDABLE !== false}" aria-label="Me trouver par mon prénom" data-a="findToggle"></button></div>
      <button class="srow" data-a="openBlocked"><span class="ri">${noboIcon('octagon-pause')}</span><b>Personnes bloquées<small>Voir et débloquer</small></b><i>›</i></button>
      <button class="srow" data-a="logout"><span class="ri">${ui('logout')}</span><b>Se déconnecter</b><i>›</i></button>
      <button class="srow danger" data-a="deleteAccount"><span class="ri">${noboIcon('trash-2')}</span><b>Supprimer mon compte<small>Efface tes données en ligne, définitivement</small></b><i>›</i></button>
    </div>` : `<div class="list">
      <button class="srow" data-a="login"><span class="ri">${ui('acct')}</span><b>Se connecter<small>Synchro automatique, sans fichiers</small></b><i>›</i></button>
    </div>`}
    <h2>Guide</h2>
    <div class="list">
      <button class="srow" data-a="openGuide" data-v="secu"><span class="ri">${sym("🛡️")}</span><b>Règles de sécurité</b><i>›</i></button>
      <button class="srow" data-a="openGuide" data-v="vocab"><span class="ri">${sym("📖")}</span><b>Vocabulaire de la grimpe</b><i>›</i></button>
      <button class="srow" data-a="openGuide" data-v="points"><span class="ri">${sym("🎯")}</span><b>Comment marche le score</b><i>›</i></button>
      <button class="srow" data-a="tourAgain"><span class="ri">${noboIcon('sparkles')}</span><b>Revoir la visite guidée<small>Les gestes clés, sur l’accueil puis à ta prochaine séance</small></b><i>›</i></button>
    </div>
    <h2>Mes données</h2>
    <div class="list">
      ${meP() && partsOf(meP().id).length ? `<button class="srow" data-a="openAllTime"><span class="ri">${sym('📈')}</span><b>Mes stats depuis le début<small>Tout ce que tu as grimpé depuis ta première séance</small></b><i>›</i></button>` : ''}
      <button class="srow" data-a="exportData"><span class="ri">${sym("💾")}</span><b>Sauvegarder mes données<small>Dernière sauvegarde : ${last}</small></b>${needsBackup() ? '<em class="rdot"></em>' : ''}<i>›</i></button>
      <button class="srow" data-a="exportCsv"><span class="ri">${sym("📊")}</span><b>Exporter en tableur<small>Fichier CSV : une ligne par séance, pour Excel ou Google Sheets</small></b><i>›</i></button>
      <button class="srow" data-a="importData"><span class="ri">${sym("📂")}</span><b>Restaurer une sauvegarde</b><i>›</i></button>
      ${NoboSync.user() ? `<button class="srow" data-a="openBackups"><span class="ri">${ui('clock')}</span><b>Versions en ligne<small>Revenir à l'état d'un jour précédent</small></b><i>›</i></button>` : ''}
    </div>
    <input type="file" id="impfile" accept=".json,application/json" hidden>
    <p class="hint">${NoboSync.user() ? 'Tes données sont synchronisées avec ton compte, et des versions précédentes sont gardées en ligne (jusqu\'à 4 mois).' : 'Tes données sont uniquement sur ce téléphone : sauvegarde-les de temps en temps.'}<span id="storeuse"></span></p>
    <h2>Fil</h2>
    <div class="list">
      <div class="srow"><span class="ri">${ui('feed')}</span><b>Affichage du fil<small>${feedAdvanced() ? 'Avancé : chaque séance avec son affiche de blocs' : 'Réduit : l’essentiel de chaque séance'}</small></b></div>
      <div class="srow recapat"><span class="ri"></span><div class="seg2"><button class="${feedAdvanced() ? '' : 'on'}" data-a="setFeedMode" data-v="reduit" aria-pressed="${!feedAdvanced()}">Réduit</button><button class="${feedAdvanced() ? 'on' : ''}" data-a="setFeedMode" data-v="avance" aria-pressed="${feedAdvanced()}">Avancé</button></div></div>
    </div>
    <h2>Séances</h2>
    <div class="list">
      <div class="srow wallrow gaprow"><span class="ri">${sym('⏱️')}</span><b>Actions rapprochées<small>Deux blocs, flashs ou essais ratés ou plus (5 d’un coup aussi), notés à moins de 10 s d’écart, sont espacés après coup de ${gapLabel(autoGap())} : le dernier reste à son heure, les autres reculent</small></b></div>
      <div class="themes gaps">${[[0, 'Non'], [60, '1 min'], [120, '2 min'], [180, '3 min']].map(([v, l]) => `<button class="${autoGap() === v ? 'on' : ''}" data-a="setGap" data-v="${v}" aria-pressed="${autoGap() === v}">${l}</button>`).join('')}
        <button class="${[0, 60, 120, 180].includes(autoGap()) ? '' : 'on'}" data-a="gapCustom">${[0, 60, 120, 180].includes(autoGap()) ? 'Perso' : gapLabel(autoGap())}</button></div>
      ${healthRows()}
      ${liveRows()}
    </div>
    <h2>Préférences</h2>
    <div class="list">
      <div class="srow"><span class="ri">${sym('🏔️')}</span><b>Mes salles<small>${esc(gyms().map(g => g.name).join(', ')) || 'Aucune pour l’instant'}</small></b><button class="btn ghost" data-a="gymEdit">Gérer</button></div>
      <div class="srow"><span class="ri">${ui('card')}</span><b>Mes cartes de salle<small>${esc(gymCards().map(c => c.name).join(', ')) || 'Ta carte d’entrée, à montrer à l’accueil'}</small></b><button class="btn ghost" data-a="gcardsOpen">${gymCards().length ? 'Gérer' : 'Ajouter'}</button></div>
      <div class="srow"><span class="ri">${S.muted ? (sym("🔇")) : (sym("🔊"))}</span><b>Sons</b><button class="tgl ${!S.muted ? 'on' : ''}" role="switch" aria-checked="${!S.muted}" aria-label="Sons" data-a="mute"></button></div>
      <div class="srow"><span class="ri">${ui('moon')}</span><b>Thème</b><div class="themes four">${[['auto','Auto'],['light','Clair'],['dark','Sombre'],['blue','Bleu nuit']].map(([k,l]) => `<button class="${themeKey() === k ? 'on' : ''}" data-a="setTheme" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="srow"><span class="ri">${sym('🎨')}</span><b>Couleurs</b><div class="themes two">${[['', 'Classique'], ['lilas', 'Lilas']].map(([k, l]) => `<button class="${(S.brand || '') === k ? 'on' : ''}" data-a="setBrand" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="srow"><span class="ri">${sym('🫧')}</span><b>Verre liquide<small>Barre du bas qui flotte, effets de verre</small></b><button class="tgl ${S.glass !== false ? 'on' : ''}" role="switch" aria-checked="${S.glass !== false}" aria-label="Verre liquide" data-a="glass"></button></div>
      <div class="srow wallrow"><span class="ri">${sym('🎨')}</span><b>Fond d'écran<small>À l'essai : « Aucun » remet l'appli comme avant</small></b></div>
      <div class="walls">${[['', 'Aucun'], ...WALLS.map(w => [w, LEVELS.find(L => L.id === w).name])].map(([k, l]) => `<button class="wall ${(S.wall || '') === k ? 'on' : ''}" data-a="setWall" data-v="${k}" aria-pressed="${(S.wall || '') === k}"${k ? ` style="background-image:url(assets/backgrounds/${k}.webp)"` : ''}><span>${l}</span></button>`).join('')}</div>
      ${S.wall ? `<div class="srow"><span class="ri">${sym('✨')}</span><b>Intensité</b><div class="themes">${[['discret', 'Discret'], ['moyen', 'Moyen'], ['vif', 'Vif']].map(([k, l]) => `<button class="${(S.wallK || 'moyen') === k ? 'on' : ''}" data-a="setWallK" data-v="${k}">${l}</button>`).join('')}</div></div>` : ''}
    </div>
    <h2>À propos</h2>
    <div class="list"><div class="srow"><span class="logo">${LOGO}</span><b>Nobbo<small>Un bloc à la fois<span id="appver"></span></small></b></div>
      ${rateShow() ? `<button class="srow" data-a="rateApp"><span class="ri">${noboIcon('star')}</span><b>Noter Nobbo<small>Ton avis sur l’App Store nous aide beaucoup</small></b><i>›</i></button>` : ''}
      ${isTeam() ? `<div class="srow"><span class="ri">${sym(isAdminAccount() ? '🛡️' : '🧠')}</span><b>Rôle : ${isAdminAccount() ? 'admin' : 'équipe'}<small>Premium offert · nouveautés en test avant tout le monde</small></b></div>` : ''}
      ${isAdminAccount() ? `<div class="srow"><span class="ri">${noboIcon('eye')}</span><b>Mode admin<small>${adminUiOff() ? 'Masqué : écrans d’admin cachés (démo, capture)' : 'Affiché : signalements, santé, mesures'}</small></b><button class="tgl ${adminUiOff() ? '' : 'on'}" role="switch" aria-checked="${!adminUiOff()}" aria-label="Mode admin" data-a="adminUi"></button></div>` : ''}
      ${isAdmin() && BUGLOG.ret ? `<div class="srow"><span class="ri">${sym('⏱️')}</span><b>Dernier retour dans l'appli<small>${retDiag()}</small></b></div>` : ''}
      ${isAdmin() && BUGLOG.ping ? `<div class="srow"><span class="ri">${ui('bell')}</span><b>Présence (pas de notification dans l'appli)<small>${BUGLOG.ping.ok ? 'Signalée' : 'Échec'} il y a ${Math.round((Date.now() - BUGLOG.ping.at)/1000)} s${BUGLOG.ping.ok ? ` · adresse de notification ${BUGLOG.ping.ep ? 'connue' : 'inconnue'}` : ''}</small></b></div>` : ''}
      <button class="srow" data-a="bugReport"><span class="ri">${noboIcon('triangle-alert')}</span><b>Signaler un bug<small>Dis-nous ce qui ne marche pas</small></b><i>›</i></button>
      <a class="srow" href="${pageUrl('aide')}"><span class="ri">${noboIcon('book-open')}</span><b>Aide et contact<small>Questions fréquentes, nous écrire</small></b><i>›</i></a>
      <a class="srow" href="${pageUrl('confidentialite')}"><span class="ri">${noboIcon('shield-check')}</span><b>Confidentialité<small>Ce que Nobbo fait de tes données</small></b><i>›</i></a>
      <a class="srow" href="${pageUrl('cgu')}"><span class="ri">${noboIcon('book-open')}</span><b>Conditions d'utilisation<small>Les règles de Nobbo et de sa communauté</small></b><i>›</i></a>
      <a class="srow" href="${pageUrl('mentions-legales')}"><span class="ri">${noboIcon('pencil-line')}</span><b>Mentions légales<small>Qui édite et héberge Nobbo</small></b><i>›</i></a>
      ${isAdmin() ? `<button class="srow" data-a="openBugs"><span class="ri">${noboIcon('wrench')}</span><b>Signalements reçus<small>Réservé aux admins</small></b><i>›</i></button>
      <button class="srow" data-a="openHealth"><span class="ri">${noboIcon('activity')}</span><b>Santé de Nobbo<small>Surveillance et grimpeurs actifs · admins</small></b><i>›</i></button>` : ''}</div>

  </main>`;
}
