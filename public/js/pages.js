/* Nobbo · Barre du bas, grimpeurs, guide, réglages, compte, séance, analyse. Chargé dans l'ordre par index.html. */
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

/* ---------- Guide : sécurité + vocabulaire ---------- */
const SAFETY = [
  ['🔥', 'Échauffe-toi', 'Quelques minutes de mobilité puis des blocs faciles avant de forcer. Doigts, épaules et poignets te diront merci.'],
  ['👀', 'Regarde autour de toi', "Avant de partir, vérifie que personne ne grimpe au-dessus de toi ni ne traverse ta zone de chute. Ne t'arrête jamais sous un grimpeur."],
  ['☝️', 'Un grimpeur à la fois', 'Un seul grimpeur par bloc et par zone de chute. Attention aux blocs voisins qui se croisent : attends ton tour.'],
  ['🎒', 'Rien sur les tapis', 'Gourdes, téléphones, sacs, brosses : tout reste hors des tapis. Vide tes poches, tomber sur un objet fait très mal.'],
  ['🪂', 'Apprends à tomber', "Atterris sur les pieds, jambes fléchies, puis roule sur le dos. Garde les bras près du corps : ne tends jamais les bras pour te rattraper."],
  ['⬇️', 'Désescalade', "Quand c'est possible, redescends par des prises faciles plutôt que de sauter de tout en haut."],
  ['🧱', 'Reste du bon côté du mur', "Ne monte sur le haut d'un mur que si la salle l'autorise, et grimpe uniquement là où des tapis protègent ta chute."],
  ['👶', 'Surveille les enfants', "Les enfants restent sous la surveillance d'un adulte et ne jouent pas ni ne courent sur les tapis."],
  ['🙌', 'La parade', "Sur un passage risqué, un partenaire peut parer : il accompagne la chute pour protéger la tête et le haut du dos, sans chercher à rattraper le grimpeur."],
  ['🛑', 'Écoute ton corps', "Douleur dans un doigt, une épaule ? Arrête-toi. Mieux vaut une séance courte qu'une blessure de plusieurs mois."],
  ['🔧', 'Signale les prises abîmées', "Une prise qui tourne, qui bouge ou qui est cassée : préviens l'accueil et ne grimpe pas le bloc."],
  ['🤝', 'Respecte les autres', 'Brosse les prises après ton passage, partage les blocs et encourage les autres. Le bloc se vit à plusieurs !'],
];
const VOCAB = [
  ['Le mur', [
    ['Bloc', "Escalade sur des murs de faible hauteur, sans corde, au-dessus de tapis. Désigne aussi un passage à réussir (on dit parfois « un problème »)."],
    ['Dévers', "Mur penché vers toi, plus raide que la verticale. Ça demande de la force dans les bras et beaucoup de gainage."],
    ['Dalle', "Mur moins raide que la verticale. Tout se joue sur l'équilibre, la précision des pieds et la confiance."],
    ['Toit', "Partie de mur horizontale, comme un plafond. On y grimpe presque à l'envers."],
    ['Volume', 'Grosse forme en bois ou en résine vissée au mur, sur laquelle on peut poser les mains ou les pieds.'],
    ['Départ assis', 'Le bloc commence assis sur le tapis, les mains sur les prises de départ.'],
    ['Top', 'La prise finale. Il faut la tenir à deux mains, stable, pour valider le bloc.'],
    ['Cotation', 'Niveau de difficulté d\'un bloc. En salle, il est souvent donné par la couleur des prises.'],
    ['Ouvreur', "La personne qui imagine et visse les blocs. « L'ouverture », c'est la création d'un bloc."],
  ]],
  ['Les prises', [
    ['Bac', 'Prise très bonne, où toute la main rentre. Le rêve !'],
    ['Réglette', 'Prise fine comme une petite tranche, où seul le bout des doigts tient.'],
    ['Plat', 'Prise arrondie sans bord net, qui tient par le frottement de la paume.'],
    ['Pince', 'Prise que l\'on serre entre le pouce et les autres doigts.'],
    ['Bi-doigt / mono', 'Trou où ne rentrent que deux doigts, ou un seul. À manier avec précaution.'],
    ['Inversée', 'Prise tournée vers le bas, que l\'on tire vers le haut.'],
    ['Arquée', 'Position de la main sur les petites prises : doigts repliés, deuxième phalange relevée.'],
    ['Grattonnage', 'Poser le pied directement sur le mur, sans prise, en comptant sur l\'adhérence du chausson.'],
  ]],
  ['Les mouvements', [
    ['Dyna', 'Mouvement dynamique : on lance le corps pour attraper une prise trop loin pour un mouvement contrôlé.'],
    ['Jeté', 'Dyna où l\'on lâche tout pour sauter vers une prise.'],
    ['Coordo', 'Mouvement coordonné, avec de l\'élan et plusieurs appuis enchaînés. Très à la mode en salle.'],
    ['Statique', 'Mouvement lent et contrôlé, où l\'on pourrait s\'arrêter à tout moment.'],
    ['Crochet de talon', 'Accrocher le talon sur une prise et tirer avec la jambe.'],
    ['Crochet de pointe', 'Accrocher le dessus du pied sous une prise, souvent en dévers.'],
    ['Lolotte', 'Genou tourné vers l\'intérieur et vers le bas, pour coller la hanche au mur et gagner de l\'allonge.'],
    ['Drapeau', 'Jambe tendue sans appui, placée en contrepoids pour ne pas pivoter.'],
    ['Rétablissement', 'Passer de « pendu aux bras » à « en appui sur les mains », comme pour sortir d\'une piscine.'],
    ['Gaston', 'Tenir une prise en poussant vers l\'extérieur, coude levé, comme pour ouvrir une porte coulissante.'],
    ['Compression', 'Serrer deux prises opposées entre les mains pour tenir.'],
    ['Désescalade', 'Redescendre en grimpant plutôt qu\'en sautant.'],
  ]],
  ['Le jargon', [
    ['Beta', 'La méthode pour réussir un bloc : quelles prises, quels mouvements, dans quel ordre.'],
    ['Flash', 'Réussir un bloc du premier coup, après avoir pu le regarder ou en connaissant la beta.'],
    ['À vue', 'Réussir du premier coup sans aucune information préalable.'],
    ['Projet', 'Bloc sur lequel tu travailles depuis un moment, à la limite de ton niveau.'],
    ['Enchaîner', 'Réussir le bloc en entier, du départ au top, sans tomber.'],
    ['Magnésie / pof', 'Poudre blanche qui sèche les mains. Le « pof » est une petite boule de tissu remplie de magnésie.'],
    ['Chaussons', 'Chaussures d\'escalade, serrées, avec une semelle très adhérente.'],
    ['Tapis / crash pad', 'Matelas de réception. En salle, des tapis couvrent tout le sol sous les blocs.'],
    ['Parade', 'Accompagner la chute d\'un grimpeur pour protéger sa tête et son dos.'],
    ['Allez !', 'Encouragement universel de la grimpe. À crier sans modération'],
  ]],
];
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function guideView(){
  const ob = V.onboard, tab = V.tab || 'secu';
  return `
  <header class="top">${ob ? `<div class="brand"><span class="logo">${LOGO}</span>Nobbo</div>` : `<button class="icon" data-a="nav" data-v="settings" aria-label="Retour aux réglages">${ui('left')}</button><div class="ttl">Guide</div><span class="icon ghost"></span>`}</header>
  <main class="pad">
    ${ob ? `<div class="welcome"><h1>Bienvenue sur Nobbo</h1><p>Avant ta première séance, deux minutes pour l'essentiel : les règles de sécurité et le vocabulaire de la grimpe.</p></div>` : ''}
    <div class="seg2 gtabs">
      <button class="${tab === 'secu' ? 'on' : ''}" data-a="gTab" data-v="secu">${sym("🛡️")} Sécurité</button>
      <button class="${tab === 'vocab' ? 'on' : ''}" data-a="gTab" data-v="vocab">${sym("📖")} Vocabulaire</button>
      <button class="${tab === 'points' ? 'on' : ''}" data-a="gTab" data-v="points">${sym("🎯")} Score</button>
    </div>
    ${tab === 'points' ? pointsGuide() : tab === 'secu'
      ? `<div class="glist">${SAFETY.map(([i, t, d], k) => `<div class="gcard" style="animation-delay:${k*.03}s"><span class="gi">${sym(i)}</span><div><b>${k + 1}. ${t}</b><p>${d}</p></div></div>`).join('')}</div>`
      : `<input class="inp" id="vsearch" aria-label="Chercher dans le vocabulaire" placeholder="Chercher un mot : dévers, beta…" autocomplete="off">
        <div id="vlist">${VOCAB.map(([g, terms]) => `<section class="vgroup"><h2>${g}</h2>${terms.map(([t, d]) =>
          `<div class="term" data-k="${esc(norm(t + ' ' + d))}"><b>${t}</b><p>${d}</p></div>`).join('')}</section>`).join('')}
          <div class="empty" id="vnone" hidden>Aucun mot trouvé</div></div>`}
  </main>
  ${ob ? `<div class="bar-foot"><button class="btn big" id="obnext" data-a="onboardNext" ${tab === 'secu' && !V.secuRead ? 'disabled' : ''}>${tab === 'secu' ? (V.secuRead ? 'Suivant : le vocabulaire →' : "Lis les règles jusqu'en bas ↓") : "J'ai compris, commençons"}</button></div>` : ''}`;
}
// Guide → Score (v190, onglet « points » gardé pour les liens) : le score sur 100 et les roues, tirés des vraies règles (SCORE_W, SCORE_K, partScore)
function pointsGuide(){
  const me = meP(), max = me ? me.max : 3;
  const card = (ic, tt, d) => `<div class="gcard"><span class="gi">${sym(ic)}</span><div><b>${tt}</b><p>${d}</p></div></div>`;
  const pc = v => Math.round(v*100) + ' %';
  const rows = LEVELS.map((L, lv) => lv).reverse().map(lv => `<div class="pt-row${lv === max ? ' me' : lv > max ? ' up' : ''}"><span>${dot(lv)} ${LEVELS[lv].name}</span>
    <small>${lv === max ? 'ton niveau' : lv > max ? 'au-dessus' : ''}</small><b>${pc(SCORE_W(lv, max))}</b></div>`).join('');
  return `<div class="glist ptsguide">
    ${card('🎯', 'Un score sur 100, à ta mesure', `À la fin de chaque séance, Nobbo te donne un score sur 100, dans sa roue : l'effort que tu as fourni par rapport à <b>ton niveau max</b>${me ? ` (${lvName(max)})` : ''}. Pas d'objectif à atteindre : les essais ratés comptent, les vraies pauses ne te coûtent rien, et une séance pleine d'essais à ton niveau est une grosse séance, même si peu de blocs passent.`)}
    <div class="ptable" role="table" aria-label="Ce que compte un bloc selon sa couleur">${rows}</div>
    ${card('🧗', `Le volume (${pc(SCORE_K.vol)})`, 'Chaque bloc compte selon sa couleur (tableau). Un flash compte un peu plus, et un bloc réussi après l’avoir raté aussi : le travail paie. Un essai raté compte presque autant qu’un bloc réussi : l’effort compte, même sans passer. Le renfo compte aussi, un peu.')}
    ${card('⏱️', `Le rythme (${pc(SCORE_K.rythme)})`, 'Le temps entre deux essais : jusqu’à 5 minutes, c’est plein ; au-delà de 15 minutes, ça baisse. Une grande pause au milieu ne compte pas contre toi : seul l’écart habituel compte, et le temps de grimpe ne prend jamais plus de 8 minutes par pause.')}
    ${card('🔺', `La difficulté (${pc(SCORE_K.diff)})`, 'La part de tes essais (réussis ou ratés) à ta couleur ou au-dessus ; une couleur en dessous compte à moitié. Pleine quand la plupart de tes essais sont à ton niveau.')}
    ${card('💪', `La persévérance (${pc(SCORE_K.pers)})`, 'Tenter des blocs qui résistent : entre 20 et 60 % d’essais ratés, c’est plein. Réussir un bloc après l’avoir raté donne en plus un petit bonus.')}
    ${card('🎨', 'Les deux roues', 'Pendant la séance, l’anneau prend la couleur de ce que tu fais : un jaune le rend jaune, un jaune et un vert le coupent en deux… Les essais ratés y sont en plus pâle, le renfo en petite part grise. À la fin, la roue du score se remplit d’une seule couleur, jusqu’à ton score.')}
    ${card('📊', 'Repères', 'Moins de 35 : séance légère. 55 et plus : belle séance. 75 et plus : grosse séance. 90 et plus : séance énorme.')}
    ${card('⬆️', 'Monter de niveau', 'Après 3 blocs de la couleur au-dessus, sur au moins 2 séances, Nobbo te propose de passer au niveau suivant. Ton score se calcule alors par rapport à cette nouvelle couleur.')}
  </div>`;
}
// Premier lancement : « Suivant » ne s'active qu'une fois la dernière règle de sécurité affichée en entier
function secuWatch(){
  const check = () => {
    if (V.name !== 'guide' || !V.onboard || V.secuRead || (V.tab || 'secu') !== 'secu') return;
    const last = $('.glist .gcard:last-child'), foot = $('.bar-foot'); if (!last) return;
    if (last.getBoundingClientRect().bottom > (foot ? foot.getBoundingClientRect().top : innerHeight) + 8) return;
    V.secuRead = true; sfx.select();
    const b = $('#obnext'); if (b){ b.disabled = false; b.textContent = 'Suivant : le vocabulaire →'; }
  };
  if (!secuWatch.on){ secuWatch.on = true; document.addEventListener('scroll', check, true); addEventListener('resize', check); }
  setTimeout(check, 600);
}
// Recherche dans les Réglages (v193) : garde les lignes dont le texte (ou un mot proche, SET_WORDS) contient la recherche, avec leur ligne
// compagne (choix sous la ligne : jour du bilan, fonds d'écran…) ; masque les sections vides et les explications. Gardée au redessin (V.sq).
const SET_WORDS = [['Thème', 'mode sombre nuit noir dark clair apparence bleu'], ['Couleurs', 'lilas violet apparence'], ['Sons', 'son bruit audio muet silence volume'],
  ['Notifications', 'notif alerte push'], ['Se déconnecter', 'deconnexion logout sortir'], ['Supprimer mon compte', 'effacer rgpd'], ['Verre liquide', 'transparent flou effet'],
  ['Fond d', 'image wallpaper'], ['Mes cartes de salle', 'badge entree code barre wallet abonnement carnet'], ['Sauvegarder', 'export backup'], ['Restaurer', 'import backup'],
  ['Actions rapprochées', 'rafale ecart espacer'], ['Signaler un bug', 'probleme erreur'], ['Aide', 'contact question support']];
function settingsFilter(){
  const inp = $('#setq'), main = $('.setmain'); if (!inp || !main) return;
  // Chaque mot cherché doit commencer un mot de la ligne (« son » trouve Sons, pas « Personnes »)
  const q = norm((V.sq || '').trim()), qw = q.split(/[^a-z0-9]+/).filter(Boolean); let any = false;
  main.querySelectorAll('.list').forEach(list => {
    let lead = null, show = false, n = 0;
    [...list.children].forEach(el => {
      const comp = !el.matches('.srow') || el.matches('.recapat');
      if (!comp){ const t = norm(el.textContent + ' ' + SET_WORDS.filter(([k]) => el.textContent.includes(k)).map(w => w[1]).join(' ')); lead = el; const W = t.split(/[^a-z0-9]+/); show = !qw.length || qw.every(w => W.some(x => x.startsWith(w))); if (show) n++; }
      el.hidden = !(comp && !lead ? !q : show);
    });
    // Pas de trait au-dessus de la première ligne restée visible
    const first = [...list.children].find(el => !el.hidden); list.querySelectorAll('.sfirst').forEach(el => el.classList.remove('sfirst')); if (q && first) first.classList.add('sfirst');
    list.hidden = !!q && !n;
    const h = list.previousElementSibling; if (h && h.tagName === 'H2') h.hidden = !!q && !n;
    if (n) any = true;
  });
  main.querySelectorAll('.hint').forEach(p => { p.hidden = !!q; });
  const none = $('#setnone'); if (none) none.hidden = !q || any;
}
document.addEventListener('input', e => { if (e.target.id === 'setq'){ V.sq = e.target.value; settingsFilter(); } });
function bindVocabSearch(){
  const inp = $('#vsearch'); if (!inp) return;
  inp.addEventListener('input', () => {
    const q = norm(inp.value.trim()); let any = false;
    document.querySelectorAll('.vgroup').forEach(g => {
      let n = 0;
      g.querySelectorAll('.term').forEach(t => { const ok = !q || t.dataset.k.includes(q); t.hidden = !ok; if (ok) n++; });
      g.hidden = !n; if (n) any = true;
    });
    $('#vnone').hidden = any;
  });
}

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

function setupPicker(){
  const pick = (id, who, small) => `<button class="pickc ${V.sel.includes(id) ? 'on' : ''}" data-a="toggleSel" data-id="${id}">${avatar(who, 52)}<span><b>${esc(who.name)}</b><small>${small}</small></span><i class="chk">✓</i></button>`;
  const fr = NoboSync.user() ? NoboSocial.friends() : [], me = meP();
  // Mon profil est toujours de la séance
  return `<div class="pick"><div class="pickc on">${avatar(me, 52)}<span><b>${esc(me.name)}</b><small>${dot(me.max)} max ${lvName(me.max)}</small></span><i class="chk">✓</i></div></div>
    ${fr.length ? `<label class="lbl">Avec des amis</label><p class="hint" style="margin-top:-4px">Ils reçoivent une invitation. S'ils l'acceptent, leur séance est envoyée dans leur compte à la fin.</p>
    <div class="pick">${fr.map(a => pick('f:' + a.id, a, `${dot(a.max)} max ${lvName(a.max)}`)).join('')}</div>` : ''}
    <label class="lbl">Avec quelqu'un sans compte</label><p class="hint" style="margin-top:-4px">Ses séances restent sur ton téléphone. Quand il aura un compte Nobbo, tu pourras toutes les lui envoyer.</p>
    <div class="pick">${activeGuests().map(g => pick(g.id, g, guestSub(g))).join('')}${guestAddBtn('guestNew')}</div>`;
}
// Invité : niveau, ou « première séance » pour un débutant
const guestSub = g => g.newbie ? 'Première séance : niveau calculé à la fin' : `${dot(g.max)} max ${lvName(g.max)}`;
const guestAddBtn = a => `<button class="pickc guest-add" data-a="${a}"><span class="ga-plus">${ui('plus')}</span><span><b>Ajouter un invité</b><small>Quelqu'un qui n'a pas encore de compte</small></span></button>`;
function setupView(){
  if (V.gym === undefined) V.gym = gyms().some(g => g.id === S.lastGym) ? S.lastGym : (gyms()[0] || {}).id || null; // la dernière salle
  return `
  <header class="top"><button class="icon" data-a="home" aria-label="Retour à l’accueil">${ui('left')}</button><div class="ttl">Nouvelle séance</div><span class="icon ghost"></span></header>
  <main class="pad">
    <label class="lbl" for="stitle">Nom de la séance</label>
    <input id="stitle" class="inp" value="${esc(V.title)}" maxlength="50">
    <label class="lbl">Salle</label>
    <div class="gymchips">${gyms().map(g => `<button class="gchip ${V.gym === g.id ? 'on' : ''}" data-a="gymPick" data-id="${g.id}" aria-pressed="${V.gym === g.id}">${esc(g.name)}</button>`).join('')}
      ${gyms().length ? '' : '<button class="gchip" data-a="gymQuick" data-v="Climb Up">Climb Up</button>'}<button class="gchip add" data-a="gymEdit">${ui('plus')} Autre salle</button></div>
    ${gymCardFor(V.gym) ? `<button class="cardlink" data-a="gcardOpen" data-g="${esc(V.gym || '')}">${ui('card')}<span>Ma carte ${esc(gymCardFor(V.gym).name)}</span>${ui('right')}</button>` : ''}
    <label class="lbl">Qui grimpe aujourd'hui ?</label>
    ${setupPicker()}
    ${(L => L ? `<p class="hint loadhint">${sym('🧘')} ${L.t} : ${L.lvl === 2 ? 'vas-y doucement aujourd’hui, ou fais-en une séance récup.' : 'écoute ton corps aujourd’hui.'}</p>` : '')(meP() && loadInfo(meP().id))}
    ${planOn() && !V.plan ? `<button class="planlink" data-a="planNew">${sym('📅')}<span>Plutôt planifier pour plus tard</span>${ui('right')}</button>` : ''}
  </main>
  <div class="bar-foot"><button class="btn big" data-a="start" ${V.sel.length ? '' : 'disabled'}>Commencer la séance</button></div>`;
}


function sessionView(){
  // Séance partagée (direct.js) : un invité (s.sp) voit aussi les autres grimpeurs, en lecture seule (ro)
  const s = cur(), i = Math.min(V.tab || 0, s.parts.length - 1), ro = spRoPart(s), part = ro || s.parts[i];
  return `<header class="top session-top"><button class="icon" data-a="home" aria-label="Retour à l’accueil">${ui('left')}</button><div class="ttl">${s.editing ? 'Modifier la séance' : 'Ma séance'}<span class="session-subtitle">${esc(s.title)}</span></div><button class="text-action" data-a="finish">${s.editing ? 'Enregistrer' : 'Terminer'}</button></header>
  ${s.editing ? '<div class="editban">Modification d’une séance terminée</div>' : openPause(s) ? `<div class="pauseban"><span>${noboIcon('octagon-pause')}<b>Séance en pause</b><small>depuis ${fmtDur(Date.now() - openPause(s).a)} · ne compte pas dans la durée</small></span>${s.sp ? '' : `<button class="btn sm" data-a="pauseToggle">${noboIcon('play')} Reprendre</button>`}</div>` : ''}
  ${s.sp && spTabs(s) ? spTabs(s) : s.parts.length > 1 ? `<div class="tabs" aria-label="Grimpeur actif">${s.parts.map((q,j) => { const nbq=q.events.filter(e => e.k === 'bloc').length, done=false;
    return `<button class="tab ${j===i?'on':''}" data-a="tab" data-i="${j}" aria-pressed="${j===i}"><span class="mini ${done?'done':''}" id="mini${j}"><svg viewBox="0 0 44 44"><circle class="b" cx="22" cy="22" r="19"/><circle class="f" cx="22" cy="22" r="19" stroke-dasharray="${MCIRC}" stroke-dashoffset="${q.events.length ? 0 : MCIRC}"/></svg>${avatar(q,34)}</span><span><b>${esc(q.name)}</b><small id="tabpts${j}">${nbq} bloc${nbq > 1 ? 's' : ''}</small></span></button>`; }).join('')}</div>`
    : `<div class="climber-current">${avatar(part,28)}<b>${esc(part.name)}</b><small>${dot(part.max)} Niveau ${lvName(part.max)}</small></div>`}
  ${s.editing || s.sp ? '' : `<div id="duo">${duoHTML(s)}</div>`}
  ${canAddPart(s) ? `<button class="addpart" data-a="addPart">${ui('plus')} Ajouter un ami</button>` : ''}
  ${s.sp ? spBanner(s, ro) : invBanner(s, part, i)}
  <div class="hero"><div class="ringw"><svg class="ring" id="ring" viewBox="0 0 120 120" aria-label="Couleurs de la séance"><circle class="rbg" cx="60" cy="60" r="52"/>
    ${SEGS.map(g => (g.outline ? `<circle class="seg ol" id="sego${g.id}" cx="60" cy="60" r="52" stroke="#BDC7D0" style="stroke-dasharray:0 ${CIRC}"/>` : '') + `<circle class="seg${g.fail ? ' fail' : ''}" id="seg${g.id}" cx="60" cy="60" r="52" stroke="${g.c}" style="stroke-dasharray:0 ${CIRC}"/>`).join('')}</svg>
    <div class="rin"><div class="who">${ro ? esc(ro.name) : 'Ta séance'}</div><div class="pts" id="pts" aria-live="polite">0</div><div class="goal" id="ringsub">blocs</div><div id="donebadge"></div></div></div>
    <div class="pills">${s.editing ? '' : `<div class="clockpill ${openPause(s) ? 'paused' : ''}">${ui('clock')}<span id="sclock">0:00</span></div>`}
    ${ro ? '' : `<button class="restpill" data-a="restMenu">${ui('clock')} Repos</button>`}${s.editing || s.sp ? '' : `<button class="restpill ${openPause(s) ? 'on' : ''}" data-a="pauseToggle" aria-pressed="${!!openPause(s)}">${noboIcon(openPause(s) ? 'play' : 'octagon-pause')} ${openPause(s) ? 'Reprendre' : 'Pause'}</button>`}${ro ? '' : `<button class="restpill" data-a="noteMenu">${part.note?.mood ? moodFace(part.note.mood, true) : ui('note')} Ressenti</button>`}</div></div>
  ${ro ? spRoSection(part) : V.mode==='renfo'?renfoSection(part):blocsSection(part)}
  <div class="feedw">${ro ? '' : `<div class="endbar">${V.mode==='renfo'?`<button class="btn blue big" data-a="mode" data-m="blocs">${ui('left')} Blocs</button>`:`<button class="btn blue big" data-a="mode" data-m="renfo">${ui('strength')} Renforcement</button>`}<button class="btn big" data-a="finish">${s.editing?'Enregistrer':'Terminer la séance'}</button></div>
    <button class="undo" id="undo" data-a="undo">${ui('undo')} Annuler la dernière action</button>`}
    <h3 class="feedh"><span>${ro ? 'Ses actions' : 'Actions de la séance'}</span>${ro ? '' : '<small>touche pour supprimer</small>'}</h3><div class="feed" id="feed"></div>
    ${s.editing || s.sp ? '' : '<button class="linkbtn abandon" data-a="abandon">Abandonner la séance</button>'}</div>`;
}
function blocsSection(part){
  return `<div class="sect"><h3><span>Ajouter un bloc</span><span id="nblocs"></span></h3>
    <div class="modes" aria-label="Type de tentative"><button class="flashbtn" id="regularbtn" data-a="regular">Réussi</button><button class="flashbtn" id="flashbtn" data-a="flash">Flash</button><button class="flashbtn failbtn" id="failbtn" data-a="fail">Essai raté</button></div>
    ${prjChips(part)}<div class="blocs" id="blocs">${LEVELS.map((L,lv)=>{ const n=blocCount(part,lv);
      return `<button class="bloc ${L.id}" style="--c:${L.c}" data-a="bloc" data-lv="${lv}" aria-label="Ajouter un bloc ${L.name.toLowerCase()}">${hold(lv,'bloc')}<span class="bn">${L.name}</span>${lv===part.max?'<span class="tag">max</span>':''}<span class="bloc-counts"><span class="cnt" id="cnt${lv}" ${n?'':'hidden'}>×${n}</span><span class="fcnt" id="fcnt${lv}" hidden></span></span><span class="bloc-add" aria-hidden="true">${ui('plus')}</span></button>`;}).join('')}</div></div>`;
}
function renfoSection(part){
  const mm = curMm(part), r = rfOf(part), edge = r.g === 'edge';
  const repBtns = (a, ns, extra = '') => `<div class="exb">${ns.map(n => `<button class="btn blue" data-a="${a}" data-n="${n}" ${extra}>+${n}</button>`).join('')}</div>`;
  // Lest : sans, +5 … +30, ou un poids tapé (« Autre », gardé en plus s'il n'est pas dans la liste)
  const kgs = k => `<div class="edges rfkgs">${[...RF_KG, ...(RF_KG.includes(r[k]) ? [] : [r[k]])].map(v => `<button class="edge ${r[k] === v ? 'on' : ''}" data-a="rfSet" data-k="${k}" data-v="${v}" aria-pressed="${r[k] === v}">${v ? `+${String(v).replace('.', ',')}<small>kg</small>` : 'Sans'}</button>`).join('')}<button class="edge" data-a="rfKg" data-k="${k}">Autre</button></div>`;
  return `<div class="sect">
    <button class="modeback" data-a="mode" data-m="blocs">← Retour aux blocs</button>
    <h3><span>${sym("💪")} Renforcement</span><span class="legend"><i class="dot" style="--c:${RENFO}"></i>dans l'anneau</span></h3>
    <div class="exc rfc">
      <div class="exh"><span>${sym("💪")} Tractions et suspensions</span><b id="cpull">0</b></div>
      <div class="seg2 rfg">${[['bar', 'Barre'], ['edge', 'Réglette']].map(([v, l]) => `<button class="${r.g === v ? 'on' : ''}" data-a="rfSet" data-k="g" data-v="${v}" aria-pressed="${r.g === v}">${l}</button>`).join('')}</div>
      ${edge ? `<p class="rfl">Taille</p><div class="edges">${EDGES.map(e => `<button class="edge ${e === mm ? 'on' : ''}" data-a="edge" data-mm="${e}">${e}<small>mm</small></button>`).join('')}</div>
      <p class="rfl">Doigts</p><div class="edges rffg">${RF_FG.map(([v, l]) => `<button class="edge ${r.fg === v ? 'on' : ''}" data-a="rfSet" data-k="fg" data-v="${v}" aria-pressed="${r.fg === v}">${l}</button>`).join('')}</div>` : ''}
      <p class="rfl">Lest</p>${kgs('kg')}
      <div class="edgerow"><div><b>Tractions</b><small id="rfsum">${esc(rfText(rfMove(part, 'pull')))}</small></div>${repBtns('rfPull',[1,3,5])}</div>
      <div class="edgerow"><div><b>Suspension</b><small id="chang">Au chrono</small></div><button class="btn chronobtn" data-a="rfHang">${sym("⏱️")} Chrono</button></div>
    </div>
    <div class="exc edgec rfc"><div class="exh"><span>${sym('arrow-up')} Dips</span><b id="cdip">0</b></div>
      <p class="rfl">Lest</p>${kgs('dkg')}${repBtns('dip',[1,3,5])}</div>
    <div class="exc edgec"><div class="exh"><span>${sym("🤸")} Pompes</span><b id="cpush">0</b></div><small>Chaque pompe compte</small>${repBtns('push',[1,5,10])}</div>
    <h3><span>Mes exercices</span></h3>
    <div class="cxs">
      ${S.exercises.map(x => `<div class="exc cx">
        <div class="exh"><span>${sym(x.emoji)} ${esc(x.name)}</span><button class="xedit" data-a="editEx" data-id="${x.id}" aria-label="Modifier">${sym("✎")}</button></div>
        <small>Par ${x.unit === 'sec' ? 'seconde' : 'répétition'}</small>
        ${x.unit === 'sec' ? `<button class="btn chronobtn wide" data-a="cxChrono" data-id="${x.id}">${sym("⏱️")} Chrono</button>` : repBtns('cxRep',[1,5,10],`data-id="${x.id}"`)}
      </div>`).join('')}
      <button class="pickc add" data-a="newEx">+ Créer un exercice</button>
    </div>
  </div>`;
}
function updateFlash(){
  if (!$('#flashbtn')) return;
  $('#regularbtn').classList.toggle('on', !V.flash && !V.fail);
  [['regularbtn', !V.flash && !V.fail], ['flashbtn', !!V.flash], ['failbtn', !!V.fail]].forEach(([id,on]) => $('#'+id).setAttribute('aria-pressed', String(on)));
  $('#flashbtn').classList.toggle('on', !!V.flash);
  $('#failbtn').classList.toggle('on', !!V.fail);
  // Série en cours (appui long) : rappel de l'écart sous le nom du mode
  const ser = k => SERIES && SERIES.k === k ? `<small class="ser">série ${SERIES.step === 'auto' ? 'auto' : SERIES.step + ' min'}</small>` : '';
  $('#flashbtn').innerHTML = `Flash${ser('flash')}`; $('#flashbtn').classList.toggle('inser', !!ser('flash'));
  $('#failbtn').innerHTML = `Essai raté${ser('fail')}`; $('#failbtn').classList.toggle('inser', !!ser('fail'));
  $('#blocs').classList.toggle('flash', !!V.flash);
  $('#blocs').classList.toggle('failing', !!V.fail);
  LEVELS.forEach((L,lv) => {
    $(`[data-a=bloc][data-lv="${lv}"]`).setAttribute('aria-label', `${V.fail ? 'Noter un essai raté' : V.flash ? 'Ajouter un flash' : 'Ajouter un bloc'} ${L.name.toLowerCase()}`);
  });
}
function evLabel(e){
  const prj = e.prj && S.projects.find(x => x.id === e.prj);
  if (e.k === 'fail') return `${dot(e.lv)} Essai raté · ${prj ? (sym("📒") + " ") + esc(prj.name) : LEVELS[e.lv].name.toLowerCase()}${e.st ? ' · ' + styleName(e.st).toLowerCase() : ''}`;
  if (prj) return `${dot(e.lv)} ${sym("📒")} Projet réussi · ${esc(prj.name)}`;
  if (e.k === 'bloc') return `${dot(e.lv)} Bloc ${LEVELS[e.lv].name.toLowerCase()}${e.st ? ' · ' + styleName(e.st).toLowerCase() : ''}${e.fl ? (" " + sym("⚡") + " flash") : ''}${e.ax ? ' · antistyle' : ''}`;
  const more = (e.fg ? ` · ${e.fg} doigts` : '') + (e.kg ? ` · ${fmtKg(e.kg)}` : '');
  if (e.k === 'pull') return `${sym("💪")} ${e.n} traction${e.n > 1 ? 's' : ''}${more}`;
  if (e.k === 'edge') return `${sym("🪨")} ${e.n} traction${e.n > 1 ? 's' : ''} sur ${e.mm} mm${more}`;
  if (e.k === 'hang') return `${sym("⏱️")} Suspension ${e.mm} mm · ${fmtSec(e.sec)}${more}`;
  if (e.k === 'bar') return `${sym("✋")} Suspension à la barre · ${fmtSec(e.sec)}${more}`;
  if (e.k === 'dip') return `${sym('arrow-up')} ${e.n} dip${e.n > 1 ? 's' : ''}${more}`;
  if (e.k === 'cx') return `${sym(e.emoji)} ${esc(e.name)} · ${e.sec != null ? fmtSec(e.sec) : e.n + ' rép.'}`;
  return `${sym("🤸")} ${e.n} pompe${e.n > 1 ? 's' : ''}`;
}
// Réglette affichée : celle choisie à l'instant, sinon la dernière utilisée par ce grimpeur
const curMm = part => V.mm || (S.profiles.find(p => p.id === part.pid) || {}).mm || 20;
const rfOf = part => ({...RF_DEF, ...((S.profiles.find(p => p.id === part.pid) || {}).rf || {}), ...(part.rf || {})});
// Ce que donne le réglage du moment : une traction ou une suspension (sans le nombre ni le temps)
function rfMove(part, what){
  const r = rfOf(part), mm = curMm(part), edge = r.g === 'edge', kg = r.kg > 0 ? {kg:r.kg} : {}, fg = edge && FG_K[r.fg] ? {fg:r.fg} : {};
  return what === 'pull' ? (edge ? {k:'edge', mm, ...fg, ...kg} : {k:'pull', ...kg}) : (edge ? {k:'hang', mm, ...fg, ...kg} : {k:'bar', ...kg});
}
// « Réglette 20 mm · 3 doigts · +10 kg »
const rfText = e => [e.mm && (e.k === 'edge' || e.k === 'hang') ? `${e.mm} mm` : (e.k === 'pull' || e.k === 'bar') ? 'barre' : '', e.fg ? `${e.fg} doigts` : '', e.kg ? fmtKg(e.kg) : ''].filter(Boolean).join(' · ');
// Liste des actions (les plus récentes en haut) ; chacune se touche pour être supprimée. Un essai raté affiche son heure à la place des points
function renderFeed(part){
  const evs = part.events.map((e,i) => ({e, i})).reverse(), shown = V.feedAll ? evs : evs.slice(0, 6), time = e => new Date(e.t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
  // Partie d'un autre grimpeur (séance partagée, lecture seule) : rien à toucher
  $('#feed').innerHTML = shown.map(({e,i}) => part.ro ? `<div class="fi ro">${evLabel(e)}<b class="ftime">${time(e)}</b></div>` : `<button class="fi" data-a="evMenu" data-i="${i}">${evLabel(e)}<b class="ftime">${new Date(e.t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'})}</b><span class="fdel">✕</span></button>`).join('')
    + (evs.length > 6 ? `<button class="feedmore" data-a="feedAll">${V.feedAll ? 'Voir moins' : `Tout voir (${evs.length})`}</button>` : '');
}
// Met à jour la séance en place (sans re-rendu) pour garder les animations fluides
function updateSession(animate = true){
  const s = cur(), i = Math.min(V.tab || 0, s.parts.length - 1), ro = spRoPart(s), part = ro || s.parts[i];
  // Au centre : les blocs réussis (le score n'est révélé qu'à la fin, au récap) ; dessous : essais ratés et renfo
  const nb = part.events.filter(e => e.k === 'bloc').length, nf = part.events.filter(e => e.k === 'fail').length, nr = part.events.length - nb - nf;
  const pts = $('#pts');
  if (animate){ animNum(pts, nb); restartAnim(pts, 'pulse'); } else { pts._v = nb; pts.textContent = fmt(nb); }
  $('#ringsub').textContent = [nb > 1 ? 'blocs' : 'bloc', nf ? `${nf} essai${nf > 1 ? 's' : ''} raté${nf > 1 ? 's' : ''}` : '', nr ? `${nr} renfo` : ''].filter(Boolean).join(' · ');
  // Anneau des couleurs (v190) : toujours plein, en proportion (réussis, ratés en pâle, renfo en gris)
  const {by, n} = ringParts(part), done = false;
  const scale = CIRC / Math.max(1, n), nSeg = Object.keys(by).length;
  let start = 0;
  SEGS.forEach(g => {
    const len = (by[g.id] || 0)*scale, gap = nSeg > 1 && len > 3 ? 1.2 : 0;
    const dash = `${Math.max(0, len - gap)} ${CIRC}`, off = `${-start}`;
    [$('#seg'+g.id), g.outline && $('#sego'+g.id)].forEach(c => { if (c){ c.style.strokeDasharray = dash; c.style.strokeDashoffset = off; } });
    start += len;
  });
  $('#ring').classList.toggle('done', done);
  updateFlash();
  if (V.mode === 'renfo' && !ro){
    $('#cpull').textContent = pullsOf(part);
    $('#cpush').textContent = count(part, 'push');
    $('#cdip').textContent = count(part, 'dip');
    // Meilleure suspension d'aujourd'hui avec le réglage du moment (même prise, taille, doigts, lest)
    const m = rfMove(part, 'hang'), same = e => e.k === m.k && (e.mm || 0) === (m.mm || 0) && (e.fg || 0) === (m.fg || 0) && (e.kg || 0) === (m.kg || 0);
    const best = Math.max(0, ...part.events.filter(same).map(e => e.sec));
    $('#chang').textContent = best ? `Meilleure aujourd’hui : ${fmtSec(best)}` : `Au chrono · ${rfText(m)}`;
  } else {
    LEVELS.forEach((_,lv) => { const c = $('#cnt'+lv), n = blocCount(part, lv); c.hidden = !n; c.textContent = '×'+n;
      const f = $('#fcnt'+lv), nf = failCount(part, lv); f.hidden = !nf; f.textContent = '✗'+nf; });
    $('#nblocs').textContent = nb ? nb + ' bloc' + (nb > 1 ? 's' : '') : '';
  }
  if ($('#undo')) $('#undo').disabled = !part.events.length;
  renderFeed(part);
  s.parts.forEach((q,j) => {
    const m = $('#mini'+j); if (!m) return;
    // Mini-anneau : plein dès la première action ; dessous, les blocs réussis (plus de points ni d'objectif, v190)
    const nq = q.events.filter(e => e.k === 'bloc').length;
    m.querySelector('.f').setAttribute('stroke-dashoffset', q.events.length ? 0 : MCIRC);
    $('#tabpts'+j).textContent = nq + ' bloc' + (nq > 1 ? 's' : '');
  });
}

/* ---------- Analyse de séance : timeline, pic de forme, rythme, comparaison ---------- */
const fmtDur = ms => { const m = Math.max(0, Math.round(ms/60000)); return m >= 60 ? `${Math.floor(m/60)} h ${String(m%60).padStart(2, '0')}` : `${m} min`; };
// Déroulé d'une séance : actions datées, durée, blocs et pic de forme (aussi utilisé par l'image « Courbe »)
function sessionShape(s, p){
  const ev = p.events.filter(e => e.t).slice().sort((a,b) => a.t - b.t);
  if (!ev.length) return null;
  const t0 = s.date, t1 = Math.max(sessEnd(s) || 0, ev[ev.length - 1].t, t0 + 60000), D = t1 - t0;
  const blocs = ev.filter(e => e.k === 'bloc');
  // Pic de forme : la fenêtre de temps où les blocs rapportent le plus de points (le renfo ne compte pas)
  const Wn = D >= 40*60000 ? 20*60000 : Math.max(5*60000, D/2);
  let peak = null;
  if (blocs.length >= 3 && D >= 15*60000){
    blocs.forEach(e => {
      const a = Math.min(e.t, t1 - Wn), pts = blocs.filter(x => x.t >= a && x.t <= a + Wn).reduce((s2, x) => s2 + x.p, 0);
      if (!peak || pts > peak.pts) peak = {a, b:a + Wn, pts, n:blocs.filter(x => x.t >= a && x.t <= a + Wn).length};
    });
  }
  return {ev, t0, t1, D, blocs, peak};
}
// other : séance d'un ami (titre à la 3e personne, pas de comparaison avec mes séances)
function sessionAnalysis(s, p, other){
  const sh = sessionShape(s, p); if (!sh) return '';
  const {ev, t0, D, blocs, peak} = sh;
  // Coup de fatigue : les derniers blocs nettement plus faciles que ceux du pic
  let tired = null;
  if (peak && blocs.length >= 6 && D >= 45*60000){
    const inPeak = blocs.filter(e => e.t >= peak.a && e.t <= peak.b), last = blocs.slice(-3);
    const avg = L => L.reduce((s2, e) => s2 + e.lv, 0)/L.length;
    if (inPeak.length && last[0].t > peak.b && avg(inPeak) - avg(last) >= 1.5) tired = last[0].t;
  }

  // Graphique
  const VW = 320, VH = 176, L = 22, R = 34, T = 14, B = 26, PW = VW - L - R, PH = VH - T - B;
  const X = t => L + (t - t0)/D*PW;
  const rowY = lv => T + (6 - lv)/6*(PH - 16);           // niveaux : noir en haut, jaune en bas
  const baseY = T + PH;                                  // ligne du renfo
  // Courbe : les actions cumulées (blocs, essais ratés, renfo ; plus de points affichés, v190)
  let cum = 0; const maxPts = Math.max(1, ev.length);
  const curve = [[X(t0), baseY], ...ev.map(e => { cum += 1; return [X(e.t), baseY - cum/maxPts*PH]; })];
  const line = curve.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const step = D > 150*60000 ? 60 : D > 70*60000 ? 30 : D > 30*60000 ? 15 : D > 12*60000 ? 5 : 2;
  const ticks = []; for (let m = 0; m*60000 <= D; m += step) ticks.push(m);
  const svg = `<svg class="tl" viewBox="0 0 ${VW} ${VH}">
    <defs><linearGradient id="tlg${p.pid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--acc)" stop-opacity=".13"/><stop offset="1" style="stop-color:var(--acc)" stop-opacity="0"/></linearGradient></defs>
    ${LEVELS.map((Lv, lv) => `<line x1="${L}" x2="${L + PW}" y1="${rowY(lv)}" y2="${rowY(lv)}" class="tl-grid"/><image href="${holdPath(lv)}" x="1" y="${rowY(lv)-7}" width="14" height="14"/>`).join('')}
    <line x1="${L}" x2="${L + PW}" y1="${baseY}" y2="${baseY}" class="tl-axis"/>
    ${peak ? `<rect x="${X(peak.a)}" y="${T - 8}" width="${Math.max(4, X(peak.b) - X(peak.a))}" height="${PH + 8}" rx="6" class="tl-peak"/>
      <text x="${(X(peak.a) + X(peak.b))/2}" y="${T - 1}" text-anchor="middle" class="tl-peakt">pic de forme</text>` : ''}
    ${tired ? `<line x1="${X(tired)}" x2="${X(tired)}" y1="${T}" y2="${baseY}" class="tl-tired"/><text x="${X(tired) - 3}" y="${T + 10}" text-anchor="end" class="tl-tiredt">fatigue</text>` : ''}
    <path d="${line}L${X(ev[ev.length - 1].t).toFixed(1)} ${baseY}Z" fill="url(#tlg${p.pid})"/>
    <path d="${line}" class="tl-line"/>
    <text x="${VW - 2}" y="${T + 3}" text-anchor="end" class="tl-lbl">${fmt(maxPts)}</text>
    <text x="${VW - 2}" y="${T + 13}" text-anchor="end" class="tl-lbl">actions</text>
    ${ev.filter(e => e.k === 'fail').map(e => `<circle cx="${X(e.t)}" cy="${rowY(e.lv)}" r="3.6" fill="none" stroke="${LEVELS[e.lv].c}" stroke-width="1.6" opacity=".75"/>`).join('')}
    ${ev.filter(e => e.k !== 'bloc' && e.k !== 'fail').map(e => `<rect x="${X(e.t) - 3}" y="${baseY - 3}" width="6" height="6" transform="rotate(45 ${X(e.t)} ${baseY})" fill="${RENFO}"/>`).join('')}
    ${blocs.map(e => `${e.fl ? `<circle cx="${X(e.t)}" cy="${rowY(e.lv)}" r="8.5" fill="none" stroke="#FFC800" stroke-width="2"/>` : ''}
      <circle cx="${X(e.t)}" cy="${rowY(e.lv)}" r="5.5" fill="${LEVELS[e.lv].c}" stroke="${e.lv >= 5 ? '#fff' : 'rgba(0,0,0,.25)'}" stroke-width="${e.lv >= 5 ? 1.2 : 1}"/>`).join('')}
    ${ticks.map(m => `<text x="${X(t0 + m*60000)}" y="${VH - 8}" text-anchor="middle" class="tl-lbl">${m >= 60 ? `${Math.floor(m/60)}h${m%60 ? String(m%60).padStart(2, '0') : ''}` : `${m}′`}</text>`).join('')}
  </svg>`;

  // Rythme
  const gaps = [];
  for (let i = 1; i < ev.length; i++) gaps.push(ev[i].t - ev[i - 1].t);
  const bGaps = [];
  for (let i = 1; i < blocs.length; i++) bGaps.push(blocs[i].t - blocs[i - 1].t);
  const tiles = [
    [(sym("⚡")), blocs.length ? `${(blocs.length/(D/3600000)).toFixed(1).replace('.', ',')}` : '–', 'blocs / heure'],
    [(sym("⏳")), bGaps.length ? fmtDur(bGaps.reduce((a, g) => a + g, 0)/bGaps.length) : '–', 'entre 2 blocs'],
    [(sym("☕")), gaps.length ? fmtDur(Math.max(...gaps)) : '–', 'plus longue pause'],
    ...(ev.some(e => e.k === 'fail') ? [[(sym("🎯")), `${Math.round(blocs.length/(blocs.length + ev.filter(e => e.k === 'fail').length)*100)} %`, `réussite (${blocs.length}/${blocs.length + ev.filter(e => e.k === 'fail').length} essais)`]] : []),
    [(sym("🔥")), peak ? `${plural(peak.n, 'bloc')}` : '–', peak ? `pic : ${Math.round((peak.a - t0)/60000)}′ → ${Math.round((peak.b - t0)/60000)}′` : 'pic de forme'],
  ];

  // Comparaison avec les séances précédentes du grimpeur
  // Classement : toutes les séances d'avant ; moyennes : la moyenne « de forme » (6 dernières, sans la plus petite si elle est sous 1 200 pts, comme l'objectif)
  const pastAll = partsOf(p.pid, x => x.id !== s.id && x.date < s.date && !x.recup), past = pastAll.map(x => x.p);
  const form = formKeep(pastAll.slice().sort((a, b) => b.d - a.d).slice(0, GOAL_WIN).map(x => ({p:x.p, s:x.s, t:total(x.p)}))).filter(x => !x.out);
  let cmp = '';
  // Ami avec son compte (v199, demande de l'utilisateur) : mon téléphone ne connaît que les séances faites avec moi (11 au lieu de 14 chez
  // lui) : son classement et sa moyenne seraient faux. Ils sont sur son téléphone, comme ses badges (highlights ne les calcule jamais pour un ami)
  const fr = !other && !!p.friend;
  if (other) cmp = '';
  else if (fr) cmp = `<div class="cmp"><div>${sym('🏅')} Son classement et ses badges sont sur son téléphone.</div></div>`;
  else if (s.recup) cmp = `<div class="cmp"><div>${noboIcon('coffee')} Séance récup : elle ne compte pas dans ta moyenne.</div></div>`;
  else if (past.length){
    // Score (v190) : comparé à la moyenne de forme et classé parmi toutes les séances d'avant
    const t = partScore(s, p), avgPts = form.reduce((a, q) => a + partScore(q.s, q.p), 0)/form.length;
    const avgBl = form.reduce((a, q) => a + blocsOf(q.p).length, 0)/form.length;
    const all = [...pastAll.map(x => partScore(x.s, x.p)), t].sort((a,b) => b - a), rank = all.indexOf(t) + 1;
    const pct = v => { const d = Math.round(v*100); return `<b class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲ +' : '▼ '}${d} %</b>`; };
    cmp = `<div class="cmp">
      <div>Score <b>${t}/100</b> pour une moyenne de ${Math.round(avgPts)} <small>(${t >= avgPts ? '+' : ''}${Math.round(t - avgPts)})</small></div>
      <div>${pct(avgBl ? blocs.length/avgBl - 1 : 0)} de blocs par rapport à ta moyenne <small>(${avgBl.toFixed(1).replace('.', ',')})</small></div>
      <div>${sym("🏅")} ${rank === 1 ? '<b class="up">Ta meilleure séance</b>' : `<b>${rank}e meilleure séance</b>`} sur ${all.length}</div>
    </div>`;
  } else cmp = `<div class="cmp"><div>${sym("📊")} Première séance : la comparaison avec ta moyenne arrive dès la prochaine !</div></div>`;

  return `<div class="ana">
    <h4>${sym("📈")} ${other || fr ? 'Sa' : 'Ta'} séance minute par minute</h4>
    ${svg}
    <div class="tl-leg"><span><i class="dot" style="--c:var(--acc)"></i>actions cumulées</span><span><i class="lg-d"></i>renfo</span><span><i class="lg-f"></i>flash</span>${ev.some(e => e.k === 'fail') ? '<span><i class="lg-x"></i>raté</span>' : ''}</div>
    <div class="anatiles">${tiles.map(([i, v, l]) => `<div><span>${i}</span><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    ${cmp}
  </div>`;
}
function styleChips(p){
  const n = {}; blocsOf(p).forEach(e => { if (e.st) n[e.st] = (n[e.st] || 0) + 1; });
  const ax = new Set(blocsOf(p).filter(e => e.ax).map(e => e.st));
  return ALL_STYLES.filter(([id]) => n[id]).map(([id, name]) => `<span class="chip ${ax.has(id) ? 'antichip' : ''}">${name} ×${n[id]}${ax.has(id) ? ' · +10 %' : ''}</span>`).join('');
}
function renfoChips(p){
  const out = [], E = p.events;
  // Tractions et dips, par réglage : « Tractions 20 mm · 3 doigts ×6 », « Tractions +10 kg ×5 », « Dips ×12 »
  const reps = new Map();
  E.filter(e => e.k === 'edge' || e.k === 'dip' || (e.k === 'pull' && e.kg)).forEach(e => { const k = e.k + '|' + (e.mm || '') + '|' + (e.fg || '') + '|' + (e.kg || ''); const x = reps.get(k) || {e, n:0}; x.n += e.n || 0; reps.set(k, x); });
  [...reps.values()].sort((a, b) => (a.e.k === 'dip') - (b.e.k === 'dip') || (b.e.mm || 0) - (a.e.mm || 0)).forEach(({e, n}) => { const t = rfText(e).replace(/^barre · /, '');
    out.push(e.k === 'dip' ? `${sym('arrow-up')} Dips${e.kg ? ' ' + fmtKg(e.kg) : ''} ×${n}` : `${sym(e.k === 'edge' ? '🪨' : '💪')} Tractions ${t} ×${n}`); });
  // Suspensions lestées ou à 3 / 2 doigts : leur meilleur temps, par réglage
  const hx = new Map();
  E.filter(e => (e.k === 'hang' || e.k === 'bar') && !rfPlain(e)).forEach(e => { const k = rfText(e); hx.set(k, Math.max(hx.get(k) || 0, e.sec)); });
  hx.forEach((sec, t) => out.push(`${sym('⏱️')} ${t.replace(/^barre/, 'Barre')} · ${fmtSec(sec)} max`));
  const hang = bestHangs(E);
  Object.keys(hang).sort((a,b) => b - a).forEach(mm => out.push(`${sym("⏱️")} ${mm} mm · ${fmtSec(hang[mm])} max`));
  const bar = Math.max(0, ...E.filter(e => e.k === 'bar' && rfPlain(e)).map(e => e.sec));
  if (bar) out.push(`${sym("✋")} Barre · ${fmtSec(bar)} max`);
  const cx = {};
  E.filter(e => e.k === 'cx').forEach(e => { const c = cx[e.xid] || (cx[e.xid] = {e, n:0, sec:0}); c.n += e.n || 0; c.sec += e.sec || 0; });
  Object.values(cx).forEach(c => out.push(`${sym(c.e.emoji)} ${esc(c.e.name)} ${c.n ? '×' + c.n : '· ' + fmtSec(Math.round(c.sec*10)/10)}`));
  return out.map(t => `<span class="chip">${t}</span>`).join('');
}

// Récap de la dernière séance d'un grimpeur : son prochain objectif automatique, avec l'écart
// Première séance d'un débutant : niveau max qu'elle vient de fixer (voir calibrate ; l'objectif interne n'est plus affiché)
function calibHTML(part){
  const c = part.calib; if (!c || !LEVELS[c.max]) return '';
  if (part.guest || part.friend) return `<div class="calib"><b>${sym("🧗")} Premiers réglages de ${esc(part.name)}</b><p>D'après cette séance : niveau max ${dot(c.max)} <b>${LEVELS[c.max].name}</b>.</p></div>`;
  return `<div class="calib"><b>${sym("🧗")} Tes premiers réglages</b><p>D'après cette séance : niveau max ${dot(c.max)} <b>${LEVELS[c.max].name}</b>. Il évoluera avec tes séances, et tu peux le changer dans ton profil.</p></div>`;
}
// Plus affiché depuis v190 (objectif de points caché) : gardé pour le jour où un objectif de score reviendrait
// eslint-disable-next-line no-unused-vars
function nextGoalBtn(s, part){
  const p = S.profiles.find(x => x.id === part.pid);
  if (!p || p.autoGoal === false || !s.done || S.sessions.some(x => x.done && x.date > s.date && x.parts.some(q => q.pid === p.id))) return '';
  const g = smartGoal(p.id); if (!g) return '';
  const d = g - part.goal;
  return `<button class="recap-next" data-a="goalInfo" data-pid="${p.id}" data-sid="${s.id}">${sym('🎯')} Prochain objectif : <b>${fmt(g)} pts</b>${d ? ` <small>${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}</small>` : ''}${ui('right')}</button>`;
}
// Récap à plusieurs : moi d'abord, puis les autres du plus de points au moins (sans ceux partis en relais) ; le grimpeur affiché
// (V.rw = son index dans s.parts), moi par défaut. Une barre de prénoms comme les onglets du fil : on ne voit que ses moments forts à lui
const recapOrder = s => s.parts.filter(p => !p.relay).sort((a, b) => (b.pid === S.me) - (a.pid === S.me) || total(b) - total(a));
const recapWho = (s, i) => { const o = recapOrder(s); return o.find(p => s.parts.indexOf(p) === i) || o[0]; };
// Anneau des couleurs avec le score sur 100 au centre (v190) : récap, séance d'un ami, carte de partage
// Roue du score (v193, demande de l'utilisateur) : comme l'anneau de la séance, mais d'une seule couleur, remplie selon le score sur 100
function scoreRing(s, p, cls = ''){
  const sc = partScore(s, p), len = sc/100*CIRC;
  const segs = sc ? `<circle class="seg scorearc" cx="60" cy="60" r="52" style="stroke-dasharray:${len} ${CIRC}"/>` : '';
  return `<div class="ringw scorering ${cls}"><svg class="ring" viewBox="0 0 120 120" role="img" aria-label="Score de séance ${sc} sur 100"><circle class="rbg" cx="60" cy="60" r="52"/>${segs}</svg>
    <div class="rin"><div class="score-n" data-v="${sc}">${sc}</div><div class="score-of">/100</div></div></div>`;
}
function recapView(){
  const s = S.sessions.find(x => x.id === V.id);
  if (!s) return homeView();
  const mins = sessMin(s);
  // Un ami parti en relais (il a continué sur son téléphone) n'a pas fini ici : pas de stats tronquées, une ligne simple en bas
  const fin = s.parts.filter(p => !p.relay), gone = s.parts.filter(p => p.relay);
  const solo = fin.length===1 ? fin[0] : null;
  const allBlocs = fin.flatMap(blocsOf), flashes = allBlocs.filter(e=>e.fl).length;
  const order = recapOrder(s), who = solo || recapWho(s, V.rw);
  const whoBar = solo || !who ? '' : `<div class="hometabs rcwho" role="tablist" aria-label="Grimpeur" style="grid-template-columns:repeat(${order.length},minmax(0,1fr))">${order.map(p =>
    `<button class="${p === who ? 'on' : ''}" data-a="rcWho" data-i="${s.parts.indexOf(p)}" role="tab" aria-selected="${p === who}">${esc(p.name)}</button>`).join('')}</div>`;
  const hs = who ? (who.hl || []).filter(hlShown).map(h => ({...h, p:who})) : [];
  // Séance qu'on vient de finir : chaque moment fort apparaît avec son son (voir finishSession) ; un nouveau rendu
  // pendant la révélation ne la rejoue pas (délai compté depuis la fin de séance, V.hlT0)
  const reveal = V.fresh && V.hlT0 && Date.now() - V.hlT0 < HL_T0 + hs.length*HL_DT + 1000;
  const hlDelay = i => { const d = HL_T0 + i*HL_DT - (Date.now() - V.hlT0); return d > 0 ? `;animation-delay:${d}ms` : ';animation:none'; };
  const hl = (h, i) => `<div class="hl" style="--hc:${h.lv!=null?LEVELS[h.lv].c:'var(--gold)'}${reveal ? hlDelay(i) : ''}"><span class="hi">${highlightSymbol(h)}</span><span class="ht"><b>${esc(h.t)}</b><small>${esc(h.s||'')}</small></span></div>`;
  // Moments forts : tous d'un coup pendant la révélation (sous le score), sinon les 3 premiers et le reste à déplier
  const hlSec = !hs.length ? '' : reveal ? `<section class="recap-highlights reveal"><h2>Moments forts</h2>${hs.map(hl).join('')}</section>`
    : `<section class="recap-highlights"><h2>Moments forts</h2>${hs.slice(0,3).map(hl).join('')}${hs.length>3?`<details class="recap-more"><summary>Voir les ${hs.length-3} autres moments</summary>${hs.slice(3).map((h, i) => hl(h, i + 3)).join('')}</details>`:''}</section>`;
  return `<header class="top recap-top"><button class="icon" data-a="home" aria-label="Retour à l’accueil">${ui('left')}</button><div class="ttl">Récapitulatif</div>${muteBtn()}</header>
  <main class="pad"><section class="gobi-recap"><img src="${GOBI.celebrate}" alt="Gobi célèbre ta séance" width="145" height="145"><h1>${solo ? 'Bien joué !' : 'Bien joué, l’équipe !'}</h1>
    ${(sp => sp ? `${scoreRing(s, sp, V.fresh && !V.scored ? 'reveal' : '')}<div class="recap-word">${scoreWord(partScore(s, sp))}${solo ? '' : ` · ${esc(sp.name)}`}</div>${solo ? calibHTML(solo) : ''}` : '')(solo || who)}
    <p class="recap-date">${esc(s.title)}<br>${new Date(s.date).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})}${sGym(s) ? ` · ${esc(sGym(s))}` : ''}</p></section>
    ${whoBar}${hlSec}
    ${solo || (who && who.pid === S.me) ? gobiTipsHTML(s) : ''}
    ${solo?`<section class="recap-notes"><h2>Mon ressenti</h2>${noteHTML(s,s.parts.indexOf(solo))}</section>`:''}
    ${duoRecap(s)}
    <div class="recap-overview"><div><b>${allBlocs.length}</b><small>blocs réussis</small></div><div><b>${flashes}</b><small>flash${flashes>1?'s':''}</small></div><div><b>${mins}</b><small>minutes</small></div></div>
    ${captionRow(s)}${privacyRow(s)}${recupRow(s)}
    <div class="privrow gymrow"><span class="ri">${sym('🏔️')}</span><b>Salle<small>${sGym(s) ? esc(sGym(s)) : 'Non précisée'}</small></b><button class="btn ghost" data-a="gymEdit" data-sid="${s.id}">Changer</button></div>${kudosLine(s)}
    <details class="recap-details" ${solo?'':'open'}><summary>Détail et progression${solo || !who ? '' : ` · ${esc(who.name)}`}</summary>
    ${(who ? [who] : []).map(p=>{
      const sc=partScore(s, p), win=false, b=blocsOf(p), best=b.length?Math.max(...b.map(e=>e.lv)):-1, fl=b.filter(e=>e.fl).length;
      const chips=LEVELS.map((L,lv)=>{const n=blocCount(p,lv);return n?`<span class="chip">${dot(lv)}${L.name} ×${n}</span>`:''}).join('')+(fl?`<span class="chip">${fl} flash${fl>1?'s':''}</span>`:'')+styleChips(p)+renfoChips(p);
      return `<div class="rc ${win?'win':''}"><div class="rch"><span class="tapwho" ${whoTap(p.friend)}>${avatar(p,42)}</span><div><b class="tapwho" ${whoTap(p.friend)}>${esc(p.name)}</b><small>Score ${sc}/100 · ${scoreWord(sc)}</small></div><div class="rpts">${sc}<small>/100</small></div></div>
        ${calibHTML(p)}<div class="rstats"><div class="st"><b>${b.length}</b><small>blocs</small></div><div class="st"><b>${pullsOf(p)}</b><small>tractions</small></div><div class="st"><b>${count(p,'push')}</b><small>pompes</small></div></div>
        ${chips?`<div class="chips">${chips}</div>`:''}${(st => st ? `<div class="invline ${st.k}"><p class="hint">${sym(INV_ICON[st.k])} ${st.t}</p><div class="invbtns">${invButtons(s, p, s.parts.indexOf(p), st)}</div></div>` : '')(invState(s, p))}${p.events.some(e=>e.k==='fail')?`<p class="hint">${p.events.filter(e=>e.k==='fail').length} essais ratés enregistrés</p>`:''}
        ${best>=0?`<p class="hint">Meilleur bloc : ${dot(best)} ${LEVELS[best].name}${best>p.max?' · au-dessus du niveau max':''}</p>`:''}${sessionAnalysis(s,p)}
        ${solo?'':`<div class="ana"><h4>Ressenti</h4>${noteHTML(s,s.parts.indexOf(p))}</div>`}</div>`;
    }).join('')}${gone.map(relayCard(s)).join('')}</details>
    ${V.fresh&&needsBackup()?`<div class="bkcard" id="bkcard"><b>Garde une copie de tes séances.</b><p>Une sauvegarde pour retrouver ta progression.</p><button class="btn blue big" data-a="exportData">Sauvegarder mes données</button></div>`:''}
    ${!IS_DEMO && NoboSync.user() && S.me && !s.private && s.parts.some(p => p.pid === S.me) ? commentsHTML(NoboSocial.uid(), s.id) : ''}
    <button class="btn big sharebtn recap-share" data-a="share" data-id="${s.id}">${ui('share')} Partager ma séance</button>
    <button class="recap-home" data-a="home">Retour à l’accueil</button><button class="btn dark recap-edit" data-a="editSession" data-id="${s.id}">Modifier la séance</button><button class="linkbtn" data-a="delSession" data-id="${s.id}">Supprimer cette séance</button>
  </main>`;
}
// Ami parti en relais : il a continué sa séance sur son téléphone, ses stats de fin sont chez lui
const relayCard = s => p => { const st = invState(s, p);
  return `<div class="rc relayc"><div class="rch"><span class="tapwho" ${whoTap(p.friend)}>${avatar(p,42)}</span><div><b class="tapwho" ${whoTap(p.friend)}>${esc(p.name)}</b><small>A continué sa séance sur son téléphone : ses stats sont chez lui</small></div></div>
    ${st ? `<div class="invline ${st.k}"><p class="hint">${sym(INV_ICON[st.k])} ${st.t}</p><div class="invbtns">${invButtons(s, p, s.parts.indexOf(p), st)}</div></div>` : ''}</div>`; };
// Profil d'un autre grimpeur du téléphone : jusqu'à la carte de grimpeur, puis « Ses stats » (page à part, en volets)
// Mon profil (v195, demande de l'utilisateur) : le haut (photo, prénom, max) fait partie du bandeau, avec trois onglets dessous :
// Profil (antistyle, flamme, chiffres) · Mes bilans · Mes progrès (V.ptab) ; la roue crantée des Réglages et le stylo en haut à droite,
// la carte de grimpeur en icône en haut à gauche. On glisse d'un onglet à l'autre comme sur le fil (pages.js, « Glisser »).
const PTABS = [['p', 'Profil'], ['bilan', 'Mes bilans'], ['prog', 'Mes progrès']];
function profileView(){
  const p = S.profiles.find(x => x.id === V.id);
  if (!p) return homeView();
  const parts = profileParts(p);
  if (p.id === S.me && meP()){
    const tab = PTABS.some(t => t[0] === V.ptab) ? V.ptab : 'p';
    const tabs = `<div class="hometabs" role="tablist" aria-label="Mon profil">${PTABS.map(([k, l]) => `<button role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-a="pTab" data-v="${k}">${l}</button>`).join('')}</div>`;
    const top = `<header class="top maintop phead withtabs"><span class="mt-l"><button class="icon" data-a="openCard" aria-label="Ma carte de grimpeur">${ui('idcard')}</button></span><span class="mt-c"></span>
      <span class="mt-r"><button class="icon" data-a="nav" data-v="settings" aria-label="Réglages">${ui('cog')}</button><button class="icon" data-a="editProfile" data-id="${p.id}" aria-label="Modifier mon profil">${sym('✎')}</button></span>
      ${parts.hero}${tabs}</header>`;
    // Mes bilans : la page des bilans, sans son en-tête (semaine · mois · année gardés dans V.per)
    if (tab === 'bilan') return top + bilanView().replace(/^\s*<header[\s\S]*?<\/header>\s*<main class="pad">/, '<main class="pad pbilan">');
    if (tab === 'prog') return top + `<main class="pad pstatspage">${weekCard()}${foldSections(parts.more, V.folds || [])}</main>`;
    return top + `<main class="pad">${parts.body}</main>`;
  }
  return parts.head + `
    <button class="btn big bilanbtn statsbtn" data-a="openStats" data-id="${p.id}">${sym("📈")} Ses stats <small>progression, records, niveaux, badges, séances…</small></button>
  </main>`;
}
// Mes stats : toutes les sections du profil, chacune dans un volet fermé ; ceux qu'on ouvre restent ouverts (V.folds)
function pstatsView(){
  const p = S.profiles.find(x => x.id === V.id);
  if (!p) return homeView();
  if (V.top) return `<header class="top"><button class="icon" data-a="back" aria-label="Retour au profil">${ui('left')}</button><div class="ttl">Mes progrès</div><span class="icon ghost"></span></header>
  <main class="pad pstatspage">${weekCard()}${foldSections(profileParts(p).more, V.folds || [])}</main>`;
  return `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">${p.id === S.me ? 'Mes stats' : 'Stats de ' + esc(p.name)}</div><span class="icon ghost"></span></header>
  <main class="pad pstatspage">${foldSections(profileParts(p).more, V.folds || [])}</main>`;
}
// Chaque <h2> et ce qui le suit, jusqu'au <h2> suivant, devient un volet <details> (titre = le <h2>). Les badges ont leur titre dans
// un bandeau (<div class="bhead"><h2>…</h2> Tout voir</div>) : le bandeau reste entier, dans le volet, sans son titre
function foldSections(html, open){
  return html.replace(/<div class="bhead">(<h2[^>]*>[\s\S]*?<\/h2>)/g, '$1<div class="bhead">').split(/(?=<h2[\s>])/).map((chunk, i) => { const m = chunk.match(/^<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*)$/);
    return m ? `<details class="fold" data-f="${i}" ${open.includes(i) ? 'open' : ''}><summary>${m[1]}<i>${ui('right')}</i></summary><div class="fold-in">${m[2]}</div></details>` : chunk; }).join('');
}
function profileParts(p){
  const list = partsOf(p.id).sort((a,b) => a.d - b.d), st = profileStats(list), f = streakInfo(st.weeks);
  const curW = weekIdx(Date.now());
  // 10 dernières semaines, de la plus ancienne à l'actuelle
  const weeks = Array.from({length:10}, (_, k) => curW - 9 + k);
  // Graphique : 10 dernières séances, barres empilées par couleur (comme l'anneau)
  const last = list.slice(-10), nextGoal = goalOf(p), goalOfPart = q => q.goal || p.goal;
  // v190 : hauteur = score de la séance sur 100, couleurs en proportion des actions (comme l'anneau) ; plus d'objectif de points
  const avgSc = list.length ? Math.round(list.reduce((a, x) => a + partScore(x.s, x.p), 0)/list.length) : 0, bestSc = Math.max(0, ...list.map(x => partScore(x.s, x.p)));
  const maxV = 100; void nextGoal; void goalOfPart;
  const CW = 320, CH = 150, gap = 8, bw = last.length ? Math.min(34, (CW - gap*(last.length - 1))/last.length) : 0;
  const x0 = (CW - (bw*last.length + gap*Math.max(0, last.length - 1)))/2;
  const bars = last.map(({p:q, d, s:qs}, k) => {
    const {by, n} = ringParts(q), sc = partScore(qs, q);
    let yy = CH; const x = x0 + k*(bw + gap);
    const rects = SEGS.slice().reverse().map(g => {
      const h = (by[g.id] || 0)/Math.max(1, n)*sc/maxV*CH; if (!h) return '';
      yy -= h; return `<rect x="${x}" y="${yy}" width="${bw}" height="${h}" fill="${g.c}" ${g.fail ? 'opacity=".4"' : ''} ${g.outline ? 'stroke="rgba(255,255,255,.5)" stroke-width="1"' : ''}/>`;
    }).join('') + `<text x="${x + bw/2}" y="${yy - 4}" text-anchor="middle" class="barsc">${sc}</text>`;
    return rects + `<text x="${x + bw/2}" y="${CH + 14}" text-anchor="middle">${new Date(d).getDate()}/${new Date(d).getMonth() + 1}</text>`;
  }).join('');
  const GOUT = 8;
  const hangMms = Object.keys(st.hang).map(Number).sort((a,b) => b - a);
  // Plus longue séance (une séance de plus de 8 h a sûrement été terminée en retard : ignorée)
  const longMin = Math.max(0, ...list.map(({s}) => s && s.end ? Math.round(sessMs(s)/60000) : 0).filter(m => m <= 480));
  const longest = longMin ? (longMin >= 60 ? `${Math.floor(longMin/60)} h ${String(longMin%60).padStart(2, '0')}` : `${longMin} min`) : '';
  // v195 : le haut (photo, prénom, max) et le corps (antistyle, flamme, chiffres) servent aussi au profil en onglets (profileView)
  const hero = `
    <div class="phero">
      ${avatar(p, 96)}
      <h1>${esc(p.name)}${p.id === S.me && NoboSync.user() ? certBadge(NoboSocial.uid(), 24) : ''}</h1>
      <div class="ptags"><span>${dot(p.max)} Max ${lvName(p.max)}</span></div>
    </div>
`;
  const body = `
    ${p.id === S.me && !p.anti ? `<button class="anticard" data-a="editProfile" data-id="${p.id}">${sym("🧱")}<span><b>Quel est ton antistyle ?</b><small>Dalle, dévers, dyna… Ils sont mis en avant dans tes bilans.</small></span>${ui('right')}</button>` : ''}
    <div class="flamecard ${f.n ? (f.thisWeek ? 'on' : 'warm') : ''}">
      <div class="fl-top">
        <span class="fl-ico">${sym("🔥")}</span>
        <div><b>${f.n} semaine${f.n > 1 ? 's' : ''}</b><small>${f.n ? "d'affilée" : 'pas encore de flamme'}</small></div>
        <div class="fl-best"><small>Record</small><b>${st.bestStreak}</b></div>
      </div>
      <div class="fl-weeks">${weeks.map(w => `<i class="${st.weeks.has(w) ? 'on' : ''} ${w === curW ? 'now' : ''}"></i>`).join('')}</div>
      <p${!f.thisWeek && f.n ? ' class="one"' : ''}>${f.thisWeek ? (sym('circle-check') + " Cette semaine, c'est fait&nbsp;! Reviens la semaine prochaine.") : f.n ? 'Grimpe cette semaine pour garder ta flamme&nbsp;!' : 'Grimpe chaque semaine pour allumer ta flamme.'}</p>
    </div>

    <div class="pstats">
      <div class="st"><b>${st.n}</b><small>séance${st.n > 1 ? 's' : ''}</small></div>
      <div class="st"><b>${avgSc}</b><small>score moyen</small></div>
      <div class="st"><b>${st.blocs}</b><small>blocs</small></div>
      <div class="st"><b>${st.fl}</b><small>flashs ${sym("⚡")}</small></div>
    </div>

`;
  const head = `
  <header class="top">${p.id === S.me && meP() ? '<span class="icon ghost"></span>' : `<button class="icon" data-a="nav" data-v="${meP() ? 'friends' : 'profiles'}" aria-label="Retour">${ui('left')}</button>`}<div class="ttl">${esc(p.name)}</div><button class="icon" data-a="editProfile" data-id="${p.id}" aria-label="Modifier">${sym("✎")}</button></header>
  <main class="pad">${hero}${body}
    <button class="btn big bilanbtn" data-a="openBilan" data-id="${p.id}">${sym("📊")} Mes bilans <small>semaine · mois · année</small></button>
    ${p === meP() ? `<button class="btn big dark bilanbtn" data-a="openCard">${sym("🏆")} Ma carte de grimpeur <small>à partager en story</small></button>` : ''}`;
  const more = `
    ${last.length ? `<h2 id="j-prog" data-j="Progression">${sym('📊')} Progression</h2>
    <div class="pcard"><svg class="chart" viewBox="-${GOUT + 2} -6 ${CW + GOUT + 48} ${CH + 22}">
      ${bars}
    </svg></div>` : ''}

    ${profileStatsHTML(p, list, st)}

    ${st.n ? `<h2 id="j-records" data-j="Records">${sym('🏆')} Records</h2>
    <div class="pcard recs">
      <div><span>${sym("🏆")} Meilleure séance</span><b>${bestSc}/100</b></div>
      <div><span>${sym("🧗")} Plus de blocs en une séance</span><b>${st.bestBlocs}</b></div>
      <div><span>${sym("💪")} Plus de tractions en une séance</span><b>${st.bestPull}</b></div>
      ${longest ? `<div><span>${sym("⏱️")} Plus longue séance</span><b>${longest}</b></div>` : ''}
      ${hangMms.map(mm => `<div><span>${sym("⏱️")} Suspension ${mm} mm</span><b>${fmtSec(st.hang[mm])}</b></div>`).join('')}
      ${st.bar ? `<div><span>${sym("✋")} Suspension à la barre</span><b>${fmtSec(st.bar)}</b></div>` : ''}
    </div>` : ''}

    ${projectsHTML(p)}

    ${badgesHTML(st)}

    <h2 id="j-seances" data-j="Séances">${sym('🧗')} Séances</h2>
    ${st.n ? pageList(S.sessions.filter(s => s.done && s.parts.some(q => q.pid === p.id)).sort((a,b) => b.date - a.date), 'seances', histItem) : `<div class="empty">Pas encore de séance. Allez grimper !</div>`}`;
  return {head, more, hero, body};
}

// bugsView est dans fiches.js, chargé après : on l'appelle au moment d'afficher
const VIEWS = {bugs:() => bugsView(), sante:() => healthView(), chat:chatView, messages:() => messagesView(), home:homeView, setup:setupView, session:sessionView, recap:recapView, profile:profileView,
  profiles:profilesView, pstats:pstatsView, fstats:() => fstatsView(), guide:guideView, settings:settingsView, bilan:() => bilanView(), alltime:() => bilanView('all'), friend:friendView, fsession:fsessionView, notifs:notifsView, friends:friendsView,
  agenda:() => agendaView(), plan:() => planView(), planEdit:() => planEditView(),
  defis:() => defisView(), defi:() => defiView(), defiEdit:() => defiEditView(), commu:() => commuView(), gym:() => gymView(), search:() => searchView(), login:() => loginView()};
// La page défile dans #app (le document, lui, ne bouge jamais : voir gobi.css « Coquille d'appli »)
const appY = () => ($('#app') || {}).scrollTop || 0;
// Bandeau du haut immobile (v195, demande de l'utilisateur) : quand on tire la page vers le bas tout en haut (rebond d'iOS, tirer pour
// rafraîchir), le défilement passe sous zéro ; le bandeau est décalé d'autant vers le haut, il ne bouge donc pas, seul le contenu descend
function topHold(){
  const a = $('#app'), t = a && a.querySelector(':scope > header.top'); if (!t) return;
  const y = a.scrollTop; t.style.transform = y < 0 ? `translateY(${y}px)` : '';
}
document.addEventListener('scroll', e => { if (e.target && e.target.id === 'app') topHold(); }, {capture:true, passive:true});
// Le rebond natif est coupé (gobi.css / forme.css, overscroll-behavior none : il emportait le bandeau, et dans l'appli iPhone toute la
// page) ; à la place, tout en haut, tirer vers le bas fait descendre le contenu sous le bandeau, qui revient au lâcher
const PULL = {y0:null, x0:0, on:false};
const pullEls = () => [...$('#app').children].filter(e => !e.matches('header.top'));
addEventListener('touchstart', e => {
  const a = $('#app'), t = e.touches && e.touches[0];
  PULL.y0 = a && t && e.touches.length === 1 && V.name !== 'chat' && !$('#ov') && a.scrollTop <= 0 ? t.clientY : null;
  PULL.x0 = t ? t.clientX : 0;
}, {passive:true});
addEventListener('touchmove', e => {
  if (PULL.y0 == null) return;
  const t = e.touches[0], dy = t.clientY - PULL.y0, dx = Math.abs(t.clientX - PULL.x0);
  if ($('#app').scrollTop > 0 || dy <= 0 || dx > dy || SW){ if (PULL.on) pullBack(); if (dy < -6 || dx > 14 || SW) PULL.y0 = null; return; }
  PULL.on = true; const y = Math.min(110, dy * .45);
  pullEls().forEach(el => { el.style.transition = 'none'; el.style.transform = `translateY(${y}px)`; });
}, {passive:true});
function pullBack(){
  PULL.on = false; const els = pullEls();
  els.forEach(el => { el.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; });
  setTimeout(() => els.forEach(el => { if (!el.style.transform) el.style.transition = ''; }), 300);
}
addEventListener('touchend', () => { PULL.y0 = null; if (PULL.on) pullBack(); }, {passive:true});
addEventListener('touchcancel', () => { PULL.y0 = null; if (PULL.on) pullBack(); }, {passive:true});
function scrollApp(y, smooth){ const a = $('#app'); if (a) a.scrollTo({top:y, behavior:smooth ? 'smooth' : 'auto'}); }
// Conversation : elle arrive en glissant depuis la droite et l'ancienne page part un peu à gauche ; au retour, l'inverse.
// Le profil ouvert depuis la conversation glisse aussi vers l'avant, son retour vers l'arrière (animation du navigateur, sinon direct).
// Pages qui glissent (conversation, messages) : vers l'avant en y entrant, vers l'arrière en revenant
const SLIDE_VIEWS = ['chat', 'messages'];
function slideDir(v){
  if (SLIDE_VIEWS.includes(v.name) && V.name !== v.name) return v === V.back ? 'back' : 'fwd';
  if (SLIDE_VIEWS.includes(V.name) && v.name !== V.name) return v.back === V ? 'fwd' : 'back';
  return '';
}
// La page s'affiche au début de l'animation : si on change encore de page avant, seule la dernière demandée s'affiche
let GO_N = 0;
function go(v){
  const n = ++GO_N;
  // Entre deux onglets de la barre du bas (v195) : le contenu glisse du côté de l'onglet, le bandeau reste en place
  const i0 = navIndex();
  const show = () => { if (n !== GO_N) return; V = v; BUGLOG.trail.push(v.name); BUGLOG.trail.splice(0, BUGLOG.trail.length - 8); render(); scrollApp(0);
    const i1 = navIndex(); if (i0 >= 0 && i1 >= 0 && i0 !== i1 && Date.now() - SW_BACK_AT > 400) swAnim(i1 > i0 ? 'swtab-n' : 'swtab-p', 300); };
  // Retour par un glisser depuis le bord : la page est déjà partie avec le doigt, pas d'animation en plus
  const dir = Date.now() - SW_BACK_AT < 400 ? '' : slideDir(v), h = document.documentElement;
  if (!dir || !document.startViewTransition || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
  h.dataset.slide = dir;
  const t = document.startViewTransition(show);
  t.ready.catch(() => {});
  t.finished.catch(() => {}).then(() => { if (h.dataset.slide === dir) delete h.dataset.slide; });
}

/* ---------- Glisser (v194, demande de l'utilisateur) ----------
   1. Dans une page à onglets (Fil : Amis / Moi / Défis, Communauté, page d'une salle, récap à plusieurs) : le doigt vers la gauche
      = l'onglet de droite, vers la droite = celui de gauche ; le contenu suit le doigt, le nouvel onglet arrive du bon côté.
   2. Depuis le bord gauche de l'écran, vers la droite : retour à la page d'avant (le bouton « Retour » de l'en-tête), la page suit le
      doigt. Seulement si la page a un bouton de retour ; sinon le bord sert aux onglets.
   Évènements pointeur (comme le glisser pour répondre des messages) : #app est en touch-action pan-y (gobi.css), le navigateur garde
   le défilement vertical et nous laisse l'horizontal. Pas dans une fenêtre, ni sur un champ, ni sur ce qui défile de côté. */
const SW_EDGE = 28;
let SW = null, SW_EAT = 0, SW_BACK_AT = 0;
const swBackBtn = () => $('#app header.top > button.icon:first-child[aria-label^="Retour"]');
function swTabs(){
  const t = $('#app .hometabs'); if (!t) return null;
  const bs = [...t.querySelectorAll('button')], i = bs.findIndex(b => b.classList.contains('on'));
  return i < 0 ? null : {bs, i};
}
// Ce qui défile déjà de côté (bandeau « en ce moment », raccourcis…) garde son geste
function swHScroll(el){
  for (; el && el.id !== 'app' && el !== document.body; el = el.parentElement)
    if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  return false;
}
const swContent = () => [...$('#app').children].filter(e => !e.matches('header.top'));
const swCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function swPaint(g){
  if (g.edge){ const a = $('#app'); a.style.transition = 'none'; a.style.transform = `translateX(${Math.max(0, g.dx)}px)`; return; }
  // Pas d'onglet de ce côté : le contenu résiste
  // v195 : plus de fondu (demande de l'utilisateur), le contenu suit le doigt
  const has = g.tabs.bs[g.tabs.i + (g.dx < 0 ? 1 : -1)], x = has ? g.dx : g.dx * .15;
  swContent().forEach(e => { e.style.transition = 'none'; e.style.transform = `translateX(${x}px)`; });
}
function swReset(els, smooth){
  els.forEach(e => { e.style.transition = smooth ? 'transform .2s ease, opacity .2s ease' : 'none'; e.style.transform = ''; e.style.opacity = ''; });
  if (smooth) setTimeout(() => els.forEach(e => { e.style.transition = ''; }), 220);
}
function swAnim(cls, ms){ if (swCalm()) return; const a = $('#app'); a.classList.add(cls); setTimeout(() => a.classList.remove(cls), ms); }
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || !e.isPrimary || SW || $('#ov') || $('.mfocus') || V.name === 'session') return;
  if (!e.target.closest('#app') || e.target.closest('input, textarea, select, [contenteditable], .grab')) return;
  const edge = e.clientX <= SW_EDGE && !!swBackBtn(), tabs = edge ? null : swTabs();
  if (!edge && (!tabs || swHScroll(e.target))) return;
  SW = {x0:e.clientX, y0:e.clientY, pid:e.pointerId, edge, tabs, mode:null, dx:0, v:0, lx:e.clientX, lt:e.timeStamp};
}, true);
addEventListener('pointermove', e => {
  const g = SW; if (!g || e.pointerId !== g.pid) return;
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (!g.mode){
    if (Math.hypot(dx, dy) < 10) return;
    if (Math.abs(dx) > Math.abs(dy) * 1.3 && (!g.edge || dx > 0) && !MSG_G.mode){ g.mode = 'h'; if (g.edge) $('#app').classList.add('swdrag'); }
    else { SW = null; return; }
  }
  const dt = Math.max(1, e.timeStamp - g.lt); g.v = g.v * .6 + (e.clientX - g.lx) / dt * .4; g.lx = e.clientX; g.lt = e.timeStamp;
  g.dx = dx; swPaint(g);
}, true);
function swEnd(e){
  const g = SW; if (!g || e.pointerId !== g.pid) return;
  SW = null; if (g.mode !== 'h') return;
  SW_EAT = Date.now() + 400;
  const W = innerWidth, far = Math.abs(g.dx) > W * (g.edge ? .33 : .25), flick = Math.abs(g.dx) > 40 && Math.abs(g.v) > .45 && Math.sign(g.v) === Math.sign(g.dx);
  const ok = e.type === 'pointerup' && (far || flick);
  if (g.edge){
    const a = $('#app'), b = swBackBtn();
    if (!ok || !b){ a.style.transition = 'transform .2s ease'; a.style.transform = ''; setTimeout(() => { a.style.transition = ''; a.classList.remove('swdrag'); }, 220); return; }
    a.style.transition = 'transform .16s ease-out'; a.style.transform = `translateX(${W}px)`;
    setTimeout(() => { a.style.transition = 'none'; a.style.transform = ''; a.classList.remove('swdrag'); SW_BACK_AT = Date.now(); b.click(); swAnim('swin', 280); setTimeout(() => { a.style.transition = ''; }, 30); }, 160);
    return;
  }
  const dir = g.dx < 0 ? 1 : -1, t = g.tabs.bs[g.tabs.i + dir];
  if (!ok || !t){ swReset(swContent(), true); return; }
  const els = swContent(); els.forEach(e => { e.style.transition = 'transform .14s ease-in'; e.style.transform = `translateX(${dir > 0 ? -W : W}px)`; });
  setTimeout(() => { swReset(els, false); t.click(); swAnim(dir > 0 ? 'swtab-n' : 'swtab-p', 300); }, 140);
}
addEventListener('pointerup', swEnd, true);
addEventListener('pointercancel', swEnd, true);
// Pendant le glissé, la page ne défile pas ; avant même de choisir, un geste plutôt horizontal n'est pas pris par le navigateur
document.addEventListener('touchmove', e => {
  const g = SW, t = e.touches && e.touches[0]; if (!g || !t) return;
  if (g.mode === 'h' || (!g.mode && Math.abs(t.clientX - g.x0) > Math.abs(t.clientY - g.y0) * 1.3 && (!g.edge || t.clientX > g.x0))) e.preventDefault();
}, {passive:false});
// Le toucher qui termine un glissé ne déclenche rien (un vrai toucher seulement : le retour simulé, lui, passe)
document.addEventListener('click', e => { if (e.isTrusted && Date.now() < SW_EAT){ e.preventDefault(); e.stopPropagation(); SW_EAT = 0; } }, true);
// Version installée (Réglages → À propos)
// Version : celle du cache hors ligne ; dans l'appli native (pas de service worker), lue dans sw.js livré avec l'appli
// v201 (demande de l'utilisateur) : dans l'appli iPhone, la vraie version et le vrai build de l'appli installée (« version 1.0.1 ·
// build 200 », module NobboWidget.version) ; une appli plus ancienne sans cette fonction : « build NNN » (le build = la version du site)
const siteVersion = () => (window.caches ? caches.keys() : Promise.resolve([])).then(ks => ks.find(x => /^nobo-v\d+/.test(x)) || fetch('sw.js').then(r => r.text()).then(t => (t.match(/nobo-v\d+/) || [''])[0]))
  .then(k => k ? k.match(/^nobo-v(\d+)/)[1] : '').catch(() => '');
// Noter Nobbo (v201, demande de l'utilisateur) : la fenêtre officielle d'Apple « Vous aimez Nobbo ? » après une belle séance (appli
// iPhone : score d'au moins 75 ou un badge gagné, 3 séances terminées au moins, pas plus d'une demande tous les 60 jours de notre côté ;
// iOS en affiche 3 par an au plus et décide seul), et Réglages → À propos → « Noter Nobbo » (page d'avis de l'App Store) quand on veut.
// nobo.review = date de la dernière demande ou du dernier passage par « Noter Nobbo » (téléphone).
const APP_STORE_ID = '6828094133', REVIEW_URL = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`, REVIEW_GAP = 60*864e5;
const reviewPlugin = () => { const C = window.Capacitor; return IS_NATIVE && C && C.Plugins && C.Plugins.NobboWidget; };
const rateShow = () => /iPhone|iPad|iPod/.test(navigator.userAgent); // App Store seulement : pas encore de fiche Play Store
const reviewLast = () => { try { return +localStorage.getItem('nobo.review') || 0; } catch(e){ return 0; } };
const reviewMark = () => { try { localStorage.setItem('nobo.review', String(Date.now())); } catch(e){} };
function reviewMaybe(s){
  const P = reviewPlugin(); if (!P || !P.review || Date.now() - reviewLast() < REVIEW_GAP) return false;
  const me = s.parts.find(p => p.pid === S.me && !p.relay && !p.friend); if (!me) return false;
  if (S.sessions.filter(x => x.done).length < 3) return false;
  return partScore(s, me) >= 75 || (me.hl || []).some(h => /^Badge /.test(h.t || ''));
}
function reviewAsk(){
  const P = reviewPlugin(); if (!P || !P.review || V.name !== 'recap' || $('#ov')) return;
  reviewMark(); P.review().catch(() => {});
}
async function appVersion(){
  if (IS_NATIVE){
    try {
      const C = window.Capacitor, P = C && C.Plugins && C.Plugins.NobboWidget;
      const v = P && P.version ? await P.version() : null;
      if (v && v.version) return `version ${v.version} · build ${v.build}`;
    } catch(e){}
    const b = await siteVersion();
    return b ? 'build ' + b : '';
  }
  const n = await siteVersion();
  return n ? 'version ' + n : '';
}
// Réglages : place prise par Nobbo sur ce téléphone (et une alerte avant d'être plein)
async function storeUse(){
  const est = await NoboStore.estimate(), mo = b => (b/1048576).toLocaleString('fr-FR', {maximumFractionDigits:1}) + ' Mo';
  if (NoboStore.lsFull()) return '⚠️ Le petit stockage du téléphone est plein : tes données sont gardées dans le grand, tout va bien.';
  if (est && est.quota && est.usage/est.quota > 0.8) return `⚠️ Le téléphone manque de place (${mo(est.usage)} utilisés par Nobbo) : libère de l'espace pour ne rien perdre.`;
  return est && est.usage ? `Nobbo prend ${mo(est.usage)} sur ce téléphone.` : '';
}
function render(){
  const t0 = performance.now(); setTimeout(() => retMark('dessin ' + V.name, t0), 0);
  // Sans compte : la page de connexion, quoi qu'on demande
  if (needLogin() && V.name !== 'login'){ closeSheet(); V = {name:'login'}; }
  if (V.name === 'session' && !cur()) V = {name:'home'};
  document.body.dataset.view = V.name;
  $('#app').innerHTML = VIEWS[V.name]();
  if (V.name === 'session') updateSession(false);
  // Fin de séance : le score se compte une fois (l'anneau se dessine en CSS, .scorering.reveal) ; un nouveau rendu ne le rejoue pas
  if (V.name === 'recap' && !V.scored){ const n = $('.scorering.reveal .score-n'); if (n){ V.scored = true; n.textContent = '0'; n._v = 0; setTimeout(() => animNum(n, +n.dataset.v), 500); } }
  // Séance à plusieurs : les grimpeurs restent collés sous l'en-tête quand on descend vers les blocs
  if (V.name === 'session'){ const tb = $('#app > .tabs'), top = $('#app .top'); if (tb) tb.style.top = (top ? top.offsetHeight : 0) + 'px'; }
  clearInterval(CLOCK); CLOCK = null;
  if (V.name === 'session' && $('#sclock')){ tickClock(); CLOCK = setInterval(tickClock, 1000); }
  if (V.name === 'login') loginBind(false);
  if (V.name === 'setup') $('#stitle').addEventListener('input', e => V.title = e.target.value);
  if (V.name === 'guide') bindVocabSearch();
  // Fil avancé : murs des séances dessinés en approchant de l'écran, partout où une séance est affichée (accueil, bilans…)
  if (feedAdvanced()) feedCardsFill();
  if (V.name === 'guide' && V.onboard) secuWatch();
  if (V.name === 'chat') chatAfterRender();
  if (V.name === 'planEdit') planEditBind();
  if (V.name === 'defiEdit') defiEditBind();
  if (V.name === 'profile' || V.name === 'friend') fillJump();
  syncViewing();
  if (V.name === 'home' || V.name === 'session') tourSoon();
  if (V.name === 'settings'){ settingsFilter(); findableLoad(); }
  if (V.name === 'settings') $('#impfile').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); });
  if (V.name === 'settings') appVersion().then(v => { const e = $('#appver'); if (e && v) e.textContent = ' · ' + v; });
  if (V.name === 'settings') storeUse().then(t => { const e = $('#storeuse'); if (e && t) e.textContent = ' ' + t; });
  refreshNav();
}
// Profil : un bouton par section présente (titres marqués data-j), dans l'ordre de la page ; la barre reste sous l'en-tête
function fillJump(){
  const bar = $('#jumpbar'); if (!bar) return;
  const hs = [...document.querySelectorAll('#app h2[data-j]')];
  if (hs.length < 3){ bar.remove(); return; }
  const top = $('#app .top'); bar.style.top = (top ? top.offsetHeight : 0) + 'px';
  bar.innerHTML = hs.map(h => `<button data-a="jump" data-v="${h.id}">${esc(h.dataset.j)}</button>`).join('');
}
// Barre de navigation flottante sur les pages principales
// force : recréée même si rien n'a changé (taille de l'écran, lancement). Sinon, une barre identique est gardée telle quelle (v192) :
// la première visite d'un onglet redessine la page quand ses données arrivent, ce qui recréait la barre en plein glissement de la bulle
// (elle sautait à l'arrivée : la « saccade » du premier changement d'onglet).
function refreshNav(force){
  const showNav = NAV_VIEWS.includes(V.name) && !V.onboard, html = showNav ? navBar() : '';
  let nav = $('#nav');
  if (force !== true && nav && nav.dataset.sig === html && document.body.classList.contains('hasnav') === showNav) return;
  if (nav) nav.remove();
  // Recréée quand elle change : iOS recalcule ainsi sa position avec la vraie hauteur d'écran
  nav = document.createElement('div'); nav.id = 'nav'; nav.dataset.sig = html; document.body.appendChild(nav);
  nav.innerHTML = html;
  document.body.classList.toggle('hasnav', showNav);
  const bub = nav.querySelector('.navbub'), to = showNav ? navIndex() : -1;
  // La bulle prend la place et la largeur réelles de l'onglet (les colonnes n'ont pas toutes la même largeur)
  const btns = bub ? [...nav.querySelectorAll('.nav > button')] : [];
  const place = i => { const b = btns[i]; if (b){ bub.style.setProperty('--x', b.offsetLeft + 'px'); bub.style.setProperty('--w', b.offsetWidth + 'px'); } };
  // Position de départ posée sans transition (v193) : lire la place des onglets calcule la bulle à sa position par défaut (tout à
  // gauche) avant qu'on lui donne la sienne, et sans ça elle glissait depuis la gauche à chaque changement d'onglet
  if (bub && to >= 0){ bub.style.transition = 'none'; place(NAV_I != null ? NAV_I : to); void bub.offsetWidth; bub.style.transition = ''; }
  if (bub && to >= 0 && NAV_I != null && NAV_I !== to) requestAnimationFrame(() => requestAnimationFrame(() => { place(to); bub.classList.add('go'); }));
  if (to >= 0) NAV_I = to;
}
// iOS (appli installée) corrige la taille de l'écran et la zone de sécurité juste après le lancement :
// on replace la barre à chaque changement, puis par sécurité un peu après le démarrage
['resize', 'orientationchange', 'pageshow'].forEach(e => addEventListener(e, () => requestAnimationFrame(() => refreshNav(true))));
if (window.visualViewport) visualViewport.addEventListener('resize', () => requestAnimationFrame(() => refreshNav(true)));
// Micro-défilement invisible : oblige iOS à recalculer la zone d'affichage (sinon la barre reste trop haute au lancement)
// Au lancement, iOS (appli installée) calcule d'abord la zone d'affichage sans la barre d'état : la barre du bas
// est alors trop haute. Changer de page la remet en place : on fait donc pareil, en redessinant la page en cours.
const VP = {}; // diagnostic affiché dans Réglages
// Écart entre l'écran réel et la zone annoncée par iOS (appli installée, en portrait) ; 0 dès qu'iOS se corrige
function navOffset(){
  // Désactivée : avec la barre d'état opaque, la zone annoncée par iOS est la bonne dès le lancement
  document.documentElement.style.setProperty('--navfix', '0px');
}
navOffset();
['resize', 'orientationchange', 'pageshow', 'touchstart'].forEach(e => addEventListener(e, navOffset, {passive:true}));
if (window.visualViewport) visualViewport.addEventListener('resize', navOffset);
for (let ms = 250; ms <= 15000; ms += 750) setTimeout(navOffset, ms);
const vpNow = () => `${innerHeight}/${screen.height}${window.visualViewport ? '/' + Math.round(visualViewport.height) : ''}`;
VP.boot = vpNow();
// Si iOS a décalé le document (clavier, retour dans l'appli), on le remet en place
function kickViewport(){
  if (scrollY || document.documentElement.scrollTop) scrollTo(0, 0);
  refreshNav(true); navOffset();
}
// Clavier refermé : iOS laisse parfois le document remonté, ce qui décalait la barre du bas et les fenêtres
const typingNow = () => document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
addEventListener('focusout', () => setTimeout(() => { if (!typingNow()) kickViewport(); }, 80));
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (!typingNow() && scrollY) scrollTo(0, 0); });
addEventListener('scroll', () => { if (!typingNow() && scrollY) scrollTo(0, 0); }, {passive:true});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(kickViewport, 50); });
// Zone vraiment visible (sans le clavier) : la conversation s'y cale, le champ juste au-dessus du clavier
let VV_FULL = 0; // hauteur visible sans clavier (iOS ne réduit pas toujours innerHeight quand le clavier s'ouvre)
function syncVV(){
  const v = window.visualViewport, h = v ? v.height : innerHeight, r = document.documentElement.style;
  if (!typingNow() || h > VV_FULL) VV_FULL = h;
  r.setProperty('--vvh', Math.round(h) + 'px'); r.setProperty('--vvt', Math.round(v ? v.offsetTop : 0) + 'px');
  document.body.classList.toggle('kb', typingNow() && (VV_FULL - h > 120 || innerHeight - h > 120));
  if (V.name === 'chat' && CHAT_STICK){ chatBottom(); requestAnimationFrame(chatBottom); }
}
syncVV();
['resize', 'orientationchange', 'focusin', 'focusout'].forEach(e => addEventListener(e, () => setTimeout(syncVV, e.startsWith('focus') ? 60 : 0)));
if (window.visualViewport){ visualViewport.addEventListener('resize', syncVV); visualViewport.addEventListener('scroll', syncVV); }
[300, 1000, 2600, 3600].forEach(ms => setTimeout(kickViewport, ms));

