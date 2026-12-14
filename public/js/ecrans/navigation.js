/* Écran · Barre de navigation du bas. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Barre de navigation (accueil, grimpeurs, séance, guide, réglages) ---------- */
const ICO = {
  card:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 9v6M9.5 9v6M12.5 9v6M15 9v6M17 9v6"/>',
  pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  commu:'<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  scan:'<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 9v6M11 9v6M14 9v6M16.5 9v6"/>',
  home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.2c2.6.2 4.4 2 5 4.8"/>',
  feed:'<path d="M4 6h16M4 12h16M4 18h10"/>',
  chart:'<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  book:'<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/>',
  gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  left:'<path d="m14 6-6 6 6 6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  clock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6M12 2v3"/>',
  note:'<path d="M4 20h4L20 8l-4-4L4 16v4ZM14 6l4 4"/>',
  undo:'<path d="m8 5-5 5 5 5M3 10h11a6 6 0 0 1 0 12"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/>',
  blocks:'<path d="m5 5 9-2 7 7-4 10-11 1-4-7Z"/><circle cx="12" cy="11" r="2"/>',
  strength:'<path d="M3 8v8M6 5v14M6 12h12M18 5v14M21 8v8"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>',
  friends:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  acct:'<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  logout:'<path d="m16 17 5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
  chat:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  reply:'<path d="m9 17-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  copy:'<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
  send:'<path d="M14.5 21.7a.5.5 0 0 0 .9-.1l6.5-19a.5.5 0 0 0-.6-.6l-19 6.5a.5.5 0 0 0-.1.9l7.9 3.2a2 2 0 0 1 1.1 1.1z"/><path d="m21.9 2.1-10.9 10.9"/>',
  bell:'<path d="M10.3 21a2 2 0 0 0 3.4 0"/><path d="M3.3 15.3A1 1 0 0 0 4 17h16a1 1 0 0 0 .7-1.7C19.4 14 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.4 6-2.7 7.3"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  muted:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M22 9l-6 6"/>',
  play:'<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
  // v195 : la loupe de Communauté (absente : le bouton restait vide), la roue crantée des Réglages, la carte de grimpeur du profil
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  cog:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  idcard:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.2c.6-1.5 1.8-2.2 3.2-2.2s2.6.7 3.2 2.2M14.5 10h4M14.5 13.5h3"/>',
};
const ico = d => `<svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ui = name => NOBO_ICON_ALIASES[name] ? noboIcon(NOBO_ICON_ALIASES[name]) : ico(ICO[name]);
// v190 : Communauté à la place de Progrès (parti dans le profil, bouton « Mes progrès »)
const NAV = [['home', 'Fil', 'feed'], ['commu', 'Communauté', 'commu'], null, ['friends', 'Amis', 'friends'], ['profiles', 'Profil', 'acct']];
const NAV_VIEWS = ['home', 'profiles', 'profile', 'pstats', 'fstats', 'bilan', 'alltime', 'guide', 'settings', 'friend', 'fsession', 'friends', 'agenda', 'plan', 'defis', 'defi', 'notifs', 'commu', 'gym', 'search'];
// Onglet actif : un enfant ou un ami se range sous « Amis », mon profil sous « Profil »
function navOn(tab){
  const kidPage = (V.name === 'profile' || V.name === 'pstats') && meP() && V.id !== meP().id;
  if (tab === 'friends') return ['friends', 'friend', 'fstats', 'chat', 'agenda', 'plan', 'defis', 'defi'].includes(V.name) || kidPage;
  // Communauté : l'onglet et la page d'une salle ; Profil : mon profil, mes progrès et bilans, les réglages et le guide
  if (tab === 'commu') return ['commu', 'gym', 'search'].includes(V.name);
  if (tab === 'profiles') return ['profiles', 'settings', 'guide', 'bugs', 'sante', 'alltime', 'bilan'].includes(V.name) || ((V.name === 'profile' || V.name === 'pstats') && !kidPage);
  if (tab === 'home') return ['home', 'notifs'].includes(V.name);
  return V.name === tab;
}
// needsBackup est dans fiches.js, chargé après : un redimensionnement au lancement peut redessiner la barre avant
// Thème verre : la bulle de l'onglet actif part de l'onglet précédent (NAV_I) et glisse jusqu'au nouveau (refreshNav)
let NAV_I = null;
const navIndex = () => NAV.findIndex(n => n && navOn(n[0]));
function navBar(){
  const active = cur(), i = navIndex();
  return `<nav class="nav"><i class="navbub${i < 0 ? ' off' : ''}"></i>${NAV.map(n => n && n[0] === 'profiles' && meP() ? ['profiles', 'Profil', 'acct'] : n).map(n => n
    ? `<button class="nv ${navOn(n[0]) ? 'on' : ''} ${(n[0] === 'profiles' && typeof needsBackup === 'function' && needsBackup()) || (n[0] === 'friends' && !IS_DEMO && NoboSync.user() && (NoboSocial.incoming().length || NoboSocial.unreadMessages())) ? 'warn' : ''}" data-a="nav" data-v="${n[0]}">${ui(n[2])}<span>${n[1]}</span></button>`
    : `<button class="nvplus ${active ? 'live' : ''}" data-a="${active ? 'resume' : 'new'}" aria-label="${active ? 'Reprendre la séance' : 'Nouvelle séance'}">${ui(active ? 'play' : 'plus')}</button>`).join('')}</nav>`;
}
