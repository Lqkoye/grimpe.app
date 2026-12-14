/* Écran · Guide : sécurité, vocabulaire, score. Découpé de l'ancien pages.js : chargé dans l'ordre par index.html. */
'use strict';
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
