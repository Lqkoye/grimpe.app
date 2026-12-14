/* Nobbo · Messagerie : conversations, tirer pour rafraîchir, gestes. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Messages : avec un ami (V.id = son id) ou en groupe (V.id = 'g:' + id du groupe) ---------- */
const msgTime = iso => new Date(iso).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
const isGroupKey = k => String(k).startsWith('g:');
const msgAuthor = m => NoboSocial.account(m.from_user) || {name:m.author_name || 'Un ami', av:m.author_avatar, color:m.author_color || '#BEEAE6'};
const msgText = m => m.photo ? '📷 Photo' + (m.body ? ' · ' + m.body : '') : m.gif ? '🎞️ GIF' + (m.body ? ' · ' + m.body : '') : m.body;
// Avatar d'un groupe : deux têtes qui se chevauchent
function groupAvatar(g, size){
  const me = NoboSocial.uid(), mem = NoboSocial.membersOf(g.id).filter(m => m.user_id !== me).map(m => NoboSocial.account(m.user_id)).filter(Boolean).slice(0, 2);
  if (!mem.length) return `<span class="gav" style="width:${size}px;height:${size}px">${noboIcon('users-round')}</span>`;
  return `<span class="gav2" style="width:${size}px;height:${size}px">${mem.map(a => avatar(a, Math.round(size*.7))).join('')}</span>`;
}
const memberNames = g => { const me = NoboSocial.uid(); return NoboSocial.membersOf(g.id).map(m => m.user_id === me ? 'toi' : (NoboSocial.account(m.user_id) || {name:'?'}).name).join(', '); };
// Messages (bulle de l'accueil) : les conversations seules, sur une page qui glisse ; « + Groupe » pour en créer une
function messagesView(){
  const head = `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Messages</div>${!IS_DEMO && NoboSync.user() && meP() && NoboSocial.friends().length ? '<button class="text-action" data-a="newGroup">+ Groupe</button>' : '<span class="icon ghost"></span>'}</header>`;
  if (IS_DEMO || !NoboSync.user() || !meP()) return head + '<main class="pad"><div class="empty">Connecte-toi et crée ton profil pour écrire à tes amis.</div></main>';
  const convs = NoboSocial.conversations();
  return head + `<main class="pad">${convs.length ? convs.map(convRow).join('') : `<div class="empty"><strong>Pas encore de message.</strong>${NoboSocial.friends().length ? 'Écris à un ami depuis l’onglet Amis, ou crée un groupe.' : 'Ajoute des amis pour leur écrire.'}</div>`}</main>`;
}
function convRow(cv){
  const me = NoboSocial.uid(), m = cv.last, name = cv.group ? cv.group.name : cv.acc.name;
  const who = !m ? '' : m.from_user === me ? 'Toi : ' : cv.group ? msgAuthor(m).name + ' : ' : '';
  const txt = (m ? who + msgText(m) : 'Nouveau groupe : dites bonjour !').replace(/\s+/g, ' ');
  return `<div class="cvwrap"><button class="cvdel" data-a="convDel" data-id="${esc(cv.key)}" tabindex="-1">${noboIcon('trash-2')}Supprimer</button><button class="convrow ${cv.unread ? 'unread' : ''}" data-a="openChat" data-id="${esc(cv.key)}">${cv.group ? groupAvatar(cv.group, 48) : avatar(cv.acc, 48)}
    <span class="cv-t"><b>${esc(name)}${cv.group ? '' : certBadge(cv.acc.id, 15)}${cv.group && NoboSocial.isMuted(cv.group.id) ? ` <i class="cvmute" aria-label="en silencieux">${noboIcon('volume-x')}</i>` : ''}</b><small>${esc(txt.length > 60 ? txt.slice(0, 57) + '…' : txt)}</small></span>
    <span class="cv-r"><small>${m ? timeAgo(Date.parse(m.created_at)) : ''}</small>${cv.unread ? `<em>${cv.unread}</em>` : ''}</span></button></div>`;
}
/* Supprimer une conversation (v195, demande de l'utilisateur) : glisser la ligne vers la gauche découvre « Supprimer ».
   Pour moi seulement (S.convDel, nobo-social.js) ; l'autre garde tout ; un nouveau message la fait revenir. */
const CV_W = 96;
let CVS = null;
const cvClose = except => document.querySelectorAll('#app .cvwrap.open').forEach(w => { if (w !== except){ w.classList.add('drag'); w.classList.remove('open'); w.lastElementChild.style.transform = ''; clearTimeout(w._cvT); w._cvT = setTimeout(() => w.classList.remove('drag'), 260); } });
document.addEventListener('pointerdown', e => {
  const row = e.target.closest && e.target.closest('#app .convrow');
  if (!row){ if (!(e.target.closest && e.target.closest('.cvdel'))) cvClose(); return; }
  if (e.pointerType === 'mouse' || !e.isPrimary || e.clientX <= SW_EDGE) return;
  const w = row.parentElement; cvClose(w);
  CVS = {row, w, x0:e.clientX, y0:e.clientY, pid:e.pointerId, base:w.classList.contains('open') ? -CV_W : 0, mode:null, dx:0};
}, true);
addEventListener('pointermove', e => {
  const g = CVS; if (!g || e.pointerId !== g.pid) return;
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (!g.mode){ if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dx) > Math.abs(dy) * 1.3) g.mode = 'h'; else { CVS = null; return; } }
  g.dx = dx; const x = Math.max(-CV_W * 1.3, Math.min(0, g.base + dx));
  clearTimeout(g.w._cvT); g.w.classList.add('drag');
  g.row.style.transition = 'none'; g.row.style.transform = `translateX(${x}px)`;
}, true);
function cvEnd(e){
  const g = CVS; if (!g || e.pointerId !== g.pid) return;
  CVS = null; if (g.mode !== 'h') return;
  SW_EAT = Date.now() + 400;
  const open = e.type === 'pointerup' && g.base + g.dx < -CV_W / 2;
  g.row.style.transition = ''; g.row.style.transform = open ? `translateX(${-CV_W}px)` : ''; g.w.classList.toggle('open', open);
  // Refermée : « Supprimer » reste visible le temps que la ligne revienne (0,2 s), puis disparaît
  clearTimeout(g.w._cvT); g.w._cvT = setTimeout(() => g.w.classList.remove('drag'), 260);
}
addEventListener('pointerup', cvEnd, true);
addEventListener('pointercancel', cvEnd, true);
document.addEventListener('touchmove', e => { const g = CVS, t = e.touches && e.touches[0]; if (g && t && (g.mode === 'h' || (!g.mode && Math.abs(t.clientX - g.x0) > Math.abs(t.clientY - g.y0) * 1.3))) e.preventDefault(); }, {passive:false});
function threadHTML(key){
  const me = NoboSocial.uid(), list = NoboSocial.thread(key), grp = isGroupKey(key) ? NoboSocial.group(key.slice(2)) : null;
  if (!list.length){
    if (grp) return `<div class="chatempty">${groupAvatar(grp, 72)}<p><b>${esc(grp.name)}</b><br>Avec ${esc(memberNames(grp))}<br><small>Les messages ne sont visibles que par les membres du groupe.</small></p></div>`;
    const acc = NoboSocial.account(key) || {name:'ton ami'};
    return `<div class="chatempty">${avatar(acc, 72)}<p>Dis bonjour à <b>${esc(acc.name)}</b> 👋<br><small>Vos messages ne sont visibles que par vous deux.</small></p></div>`;
  }
  const lastMine = [...list].reverse().find(m => m.from_user === me);
  let out = '', lastDay = '';
  list.forEach((m, i) => {
    const day = new Date(m.created_at).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'});
    const newDay = day !== lastDay;
    if (newDay){ out += `<div class="chatday">${day}</div>`; lastDay = day; }
    const prev = list[i - 1], next = list[i + 1], mine = m.from_user === me;
    // Une série = même auteur, moins de 5 minutes d'écart : le nom au début (groupe), l'heure à la fin
    const start = newDay || !prev || prev.from_user !== m.from_user || Date.parse(m.created_at) - Date.parse(prev.created_at) > 5*60000;
    const end = !next || next.from_user !== m.from_user || Date.parse(next.created_at) - Date.parse(m.created_at) > 5*60000;
    if (grp && !mine && start) out += `<div class="msg-who tapwho" ${whoTap(m.from_user)}>${avatar(msgAuthor(m), 20)}<span>${esc(msgAuthor(m).name)}${certBadge(m.from_user, 13)}</span></div>`;
    const ph = m.photo && NoboSocial.photoNow(m.id), veil = photoVeiled(m, me);
    const pimg = m.photo ? `<img class="msgimg${veil ? ' veil' : ''}" data-photo="${m.id}" data-a="viewPhoto" data-id="${m.id}" alt="Photo"${ph ? ` src="${ph}"` : ''}>` : '';
    const img = m.photo ? (veil ? `<span class="msgveil">${pimg}<span class="veiltxt">${noboIcon('eye')}Envoyée par quelqu’un qui n’est pas dans tes amis<b>Touche pour voir</b></span></span>` : pimg) : m.gif ? gifImg(m.gif) : '';
    const lk = NoboSocial.likesOf('m', m.id);
    const heart = lk.length ? `<span class="mlike ${NoboSocial.liked('m', m.id) ? 'mine' : ''}" data-a="msgWho" data-id="${m.id}">${topKinds(lk, 'heart').map(k => emo(mreactEmo(k))).join('')}${lk.length > 1 ? `<b>${lk.length}</b>` : ''}</span>` : '';
    // Réponse à un message : la citation au-dessus (toucher : on remonte au message d'origine)
    const q = m.reply_to && list.find(x => x.id === m.reply_to);
    const refc = m.ref && m.ref.id ? refCard(m.ref) : '';
    const quote = m.reply_to ? `<div class="mquote" data-a="jumpMsg" data-id="${m.reply_to}">${q ? `<b>${q.from_user === me ? 'Toi' : esc(msgAuthor(q).name)}</b>${esc(msgText(q).length > 70 ? msgText(q).slice(0, 67) + '…' : msgText(q))}` : '<i>Message supprimé ou plus ancien</i>'}</div>` : '';
    out += `<div class="msg ${mine ? 'me' : 'them'} ${end || m.pending ? 'end' : ''} ${lk.length ? 'liked' : ''} ${m.pending ? 'pending' : ''}" data-a="msgTap" data-id="${m.id}">${refc}${quote}${img}${m.plan_id && NoboSocial.plan(m.plan_id) ? planChatCard(NoboSocial.plan(m.plan_id)) + heart : m.challenge_id && NoboSocial.challenge(m.challenge_id) ? defiChatCard(NoboSocial.challenge(m.challenge_id)) + heart : m.body ? `<p>${withMentions(m.body, m.mentions)}${heart}</p>` : heart}${m.pending ? `<small>${sym('⏳')} En attente du réseau</small>` : end ? `<small>${msgTime(m.created_at)}${!grp && m === lastMine && m.read_at ? ' · Vu' : ''}</small>` : ''}</div>`;
  });
  return out;
}
function chatView(){
  const key = V.id, grp = isGroupKey(key) ? NoboSocial.group(key.slice(2)) : null, acc = grp ? null : NoboSocial.account(key);
  if (IS_DEMO || !NoboSync.user() || (!grp && !acc)) return friendsView();
  const who = grp ? `<button class="chat-who" data-a="groupMenu" data-id="${grp.id}">${groupAvatar(grp, 34)}<span><b>${esc(grp.name)}</b><small>${plural(NoboSocial.membersOf(grp.id).length, 'membre')}</small></span></button>`
    : `<button class="chat-who" data-a="openFriend" data-id="${acc.id}">${avatar(acc, 34)}<b>${esc(acc.name)}${certBadge(acc.id, 15)}</b></button>`;
  return `<header class="top chat-top"><button class="icon" ${V.back && V.back.name === 'messages' ? 'data-a="back" aria-label="Retour aux messages"' : 'data-a="nav" data-v="friends" aria-label="Retour aux amis"'}>${ui('left')}</button>${who}
    ${grp ? `<button class="icon" data-a="groupMenu" data-id="${grp.id}" aria-label="Réglages du groupe">${ui('gear')}</button>` : '<span class="icon ghost"></span>'}</header>
  <main class="pad chatpad"><div id="thread">${threadHTML(key)}</div></main>
  <div class="chatreply" id="chatreply">${chatReplyHTML()}</div>
  <div class="chatbar"><button class="chatphoto" data-a="chatPhoto" aria-label="Envoyer une photo">${noboIcon('camera')}</button><button class="chatphoto chatgif" data-a="gifOpen" aria-label="Envoyer un GIF">GIF</button>
    <input type="file" id="chatfile" accept="image/*" hidden>
    <textarea id="chattext" rows="1" maxlength="2000" placeholder="Message…" aria-label="Message">${esc(CHAT_DRAFT[key] || '')}</textarea>
    <button class="chatsend" data-a="chatSend" aria-label="Envoyer">${ui('send')}</button></div>`;
}
// GIF : recherche GIPHY. La clé est publique (faite pour être dans l'appli). Un message garde « id:largeur:hauteur » (voir 28_gifs.sql).
// Aperçus allégés dans la fenêtre de recherche (~30 Ko), version complète dans la conversation.
const GIPHY_KEY = 'BR47Sg47G7pNBF98bfYG5xAqbCIp5RwP';
const gifSrc = (id, small) => `https://media.giphy.com/media/${id}/${small ? '200w_d' : '200'}.webp`;
// Photo envoyée par quelqu'un qui n'est pas mon ami (groupes, groupes publics) : floutée jusqu'au premier toucher (v198, demande de
// l'utilisateur : se protéger des photos déplacées). Les photos dévoilées sont retenues sur ce téléphone (nobo.phseen, 300 au plus).
let PH_SEEN = null;
function phSeen(){
  if (!PH_SEEN){ try { PH_SEEN = new Set(JSON.parse(localStorage.getItem('nobo.phseen') || '[]')); } catch(e){ PH_SEEN = new Set(); } }
  return PH_SEEN;
}
const photoVeiled = (m, me) => !!m.photo && m.from_user !== me && !NoboSocial.isFriend(m.from_user) && !phSeen().has(m.id);
function photoUnveil(id){
  const s = phSeen(); s.add(id);
  try { localStorage.setItem('nobo.phseen', JSON.stringify([...s].slice(-300))); } catch(e){}
}
function gifImg(v){
  const [id, w, h] = String(v).split(':');
  return /^[A-Za-z0-9]{3,40}$/.test(id) ? `<img class="msggif" src="${gifSrc(id)}" width="${+w || 200}" height="${+h || 200}" style="aspect-ratio:${+w || 1}/${+h || 1}" alt="GIF" loading="lazy">` : '';
}
const GIF_CACHE = {}; let GIF_Q = '', gifTimer = null;
// Raccourcis : un mot français, la recherche qui marche le mieux chez GIPHY (« escalade » donne surtout la voiture)
const GIF_CHIPS = [['Bravo', 'bravo applause'], ['Let’s go', 'lets go'], ['Grimpe', 'rock climbing'], ['Chute', 'fail fall'], ['Mdr', 'lol'], ['Épuisé', 'exhausted'], ['Costaud', 'strong'], ['Merci', 'thank you']];
function gifSheet(){
  openSheet(`<div class="gifsheet"><input id="gifq" class="inp" type="search" placeholder="Chercher un GIF" autocomplete="off" enterkeyhint="search" aria-label="Chercher un GIF" value="${esc(GIF_Q)}">
    <div class="gifchips">${GIF_CHIPS.map(([l, q]) => `<button data-a="gifChip" data-q="${q}" data-l="${l}">${l}</button>`).join('')}</div>
    <div class="gifgrid" id="gifgrid"><p class="hint">Chargement…</p></div>
    <p class="gifby">Powered by GIPHY</p></div>`);
  const q = $('#gifq');
  q.addEventListener('input', () => { clearTimeout(gifTimer); gifTimer = setTimeout(() => loadGifs(q.value.trim()), 450); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); clearTimeout(gifTimer); q.blur(); loadGifs(q.value.trim()); } });
  loadGifs(GIF_Q);
}
// Tendances, ou recherche dès 2 lettres ; chaque résultat gardé en mémoire (la clé de départ de GIPHY est limitée en nombre de recherches)
async function loadGifs(q){
  GIF_Q = q;
  const key = q.length >= 2 ? 's:' + q.toLowerCase() : 'tendances';
  let list = GIF_CACHE[key], err = '';
  if (!list){
    const url = q.length >= 2 ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=24&rating=pg&lang=fr`
      : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=24&rating=pg`;
    try {
      const r = await fetch(url);
      if (r.status === 429) throw new Error('trop');
      if (!r.ok) throw new Error('erreur');
      list = GIF_CACHE[key] = ((await r.json()).data || []).map(g => { const f = (g.images || {}).fixed_height || {}; return {id:g.id, w:+f.width, h:+f.height, t:g.title || 'GIF'}; })
        .filter(g => /^[A-Za-z0-9]{3,40}$/.test(g.id) && g.w > 0 && g.h > 0 && g.w < 10000 && g.h < 10000);
    } catch(e){ err = e.message === 'trop' ? 'Beaucoup de recherches de GIF en ce moment : réessaie dans un petit moment.' : navigator.onLine === false ? 'Pas de réseau, réessaie.' : 'Les GIF ne répondent pas, réessaie.'; }
  }
  const grid = $('#gifgrid'); if (!grid || GIF_Q !== q) return;
  grid.innerHTML = err ? `<p class="hint">${err}</p>` : !list.length ? '<p class="hint">Aucun GIF trouvé.</p>'
    : list.map(g => `<button class="gifcell" data-a="gifSend" data-v="${g.id}:${g.w}:${g.h}" aria-label="${esc(g.t)}"><img src="${gifSrc(g.id, true)}" style="aspect-ratio:${g.w}/${g.h}" alt="" loading="lazy"></button>`).join('');
}
const CHAT_DRAFT = {}; // brouillon par conversation, gardé si on change de page
let CHAT_REPLY = null; // message auquel on répond : {key, id}
// Séance citée dans un message : petite fiche touchable (titre, points, date), remplie par la base (voir 30_citer_seance.sql)
let CHAT_QUOTE = null; // séance qu'on va commenter : {key, owner, id}
function refCard(r){
  const me = NoboSocial.uid(), who = r.owner === me ? 'Ta séance' : 'Séance de ' + ((NoboSocial.person(r.owner) || {}).name || 'ton ami');
  const d = r.date ? new Date(r.date).toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'}) : '';
  return `<div class="mref" data-a="openRef" data-o="${esc(r.owner)}" data-id="${esc(r.id)}"><span class="mref-i">${noboIcon('mountain')}</span><span><b>${esc(who)}</b><small>${esc([r.title,  d].filter(Boolean).join(' · '))}</small></span></div>`;
}
function chatReplyHTML(){
  const q = CHAT_QUOTE && CHAT_QUOTE.key === V.id && NoboSocial.findSession(CHAT_QUOTE.owner, CHAT_QUOTE.id);
  if (q){
    const qs = sharedSession(q), t = partScore(qs, qs.parts[0]);
    return `<span>${noboIcon('mountain')}<span><b>À propos de « ${esc(q.data.title)} »</b><small>Score ${t}/100 · ta réponse sera attachée à sa séance</small></span></span><button data-a="quoteCancel" aria-label="Ne plus citer la séance">✕</button>`;
  }
  const r = CHAT_REPLY && CHAT_REPLY.key === V.id && NoboSocial.thread(V.id).find(m => m.id === CHAT_REPLY.id);
  if (!r) return '';
  const who = r.from_user === NoboSocial.uid() ? 'toi' : msgAuthor(r).name, t = msgText(r);
  return `<span>${ui('reply')}<span><b>Réponse à ${esc(who)}</b><small>${esc(t.length > 60 ? t.slice(0, 57) + '…' : t)}</small></span></span><button data-a="replyCancel" aria-label="Annuler la réponse">✕</button>`;
}
let CHAT_OPENED = 0;
// Seuls les messages défilent (la barre du haut et le champ restent en place)
const chatBox = () => $('.chatpad');
const chatBottom = () => { const b = chatBox(); if (b) b.scrollTop = b.scrollHeight; };
const atBottom = () => { const a = chatBox(); return !a || a.scrollHeight - a.scrollTop - a.clientHeight < 120; };
let CHAT_STICK = true; // on était en bas : on y reste quand le clavier s'ouvre ou qu'un message arrive
// Photos de la conversation : chargées une fois affichées ; on reste en bas si on y était
function fillPhotos(){
  document.querySelectorAll('#thread img[data-photo]:not([src])').forEach(img => {
    const stick = atBottom() || Date.now() - CHAT_OPENED < 3000;
    NoboSocial.photo(img.dataset.photo).then(d => {
      if (!d){ img.classList.add('wait'); return; } // pas encore arrivée : on réessaiera
      img.onload = () => { if (stick) chatBottom(); };
      img.src = d; img.classList.remove('wait');
    });
  });
}
function chatAfterRender(){
  CHAT_OPENED = Date.now();
  CHAT_STICK = true; chatBottom(); fillPhotos();
  const th = $('#thread'); if (th) th._html = threadHTML(V.id); // pour ne redessiner que si ça change
  const cb = chatBox();
  if (cb) cb.addEventListener('scroll', () => { CHAT_STICK = atBottom(); }, {passive:true});
  const f = $('#chatfile');
  if (f) f.addEventListener('change', e => { const file = e.target.files[0]; e.target.value = ''; if (file) sendChatPhoto(file); });
  // Bouton Envoyer : il ne prend jamais le focus, donc le champ le garde et le clavier ne se ferme pas
  const s = $('.chatsend');
  if (s){
    let typing = false;
    s.addEventListener('mousedown', e => e.preventDefault());
    // Dès le contact du doigt : iOS ne déplace pas le focus, ni ne simule de clic (qui fermerait le clavier)
    s.addEventListener('touchstart', e => { typing = document.activeElement === $('#chattext'); e.preventDefault(); }, {passive:false});
    s.addEventListener('touchend', e => {
      const p = e.changedTouches[0], r = s.getBoundingClientRect(), t = $('#chattext');
      e.preventDefault();
      if (typing && t && document.activeElement !== t) t.focus(); // encore dans le geste : iOS garde le clavier
      if (p.clientX >= r.left - 8 && p.clientX <= r.right + 8 && p.clientY >= r.top - 8 && p.clientY <= r.bottom + 8) A.chatSend(s);
    }, {passive:false});
  }
  NoboSocial.markThreadRead(V.id).then(refreshNav);
}
// Nouveaux messages pendant que la conversation est ouverte : seule la liste est redessinée (le texte en cours reste)

/* ---------- Tirer pour rafraîchir (accueil, page Amis et conversation) ----------
   Tout en haut de la liste, tirer vers le bas puis lâcher (au-delà de 70 px) relit tout de suite amis et messages (et, sur l'accueil, qui grimpe en ce moment).
   Un geste surtout horizontal (glisser pour répondre) ou un appui long sur un message ne déclenche rien.
   Seulement si la liste est déjà en haut et immobile quand le doigt se pose : au milieu du fil, remonter ne rafraîchit pas.
   La page défile dans #app (html et body ne défilent pas, gobi.css) : avant la v188, la position lue était celle du document, toujours 0. */
const PTR = {y0:null, x0:0, d:0, busy:false, st:0}, PTR_MIN = 70;
const ptrScroller = () => IS_DEMO || !NoboSync.user() ? null : V.name === 'chat' ? $('.chatpad') : ['friends', 'home'].includes(V.name) ? $('#app') : null;
addEventListener('scroll', () => { PTR.st = Date.now(); }, {capture:true, passive:true});
function ptrEl(){
  let p = document.getElementById('ptr');
  if (!p){ p = document.createElement('div'); p.id = 'ptr'; p.setAttribute('aria-hidden', 'true'); p.innerHTML = noboIcon('refresh-cw'); document.body.appendChild(p); }
  return p;
}
function ptrShow(dy){
  const p = ptrEl(), k = Math.min(1, dy/PTR_MIN);
  p.classList.toggle('on', dy > 8); p.classList.toggle('ready', k >= 1);
  p.style.setProperty('--k', k.toFixed(3)); p.style.setProperty('--dy', Math.round(Math.min(dy, 120)*0.5) + 'px');
}
async function ptrRun(){
  const p = ptrEl(), key = V.name === 'chat' ? V.id : null;
  PTR.busy = true; p.classList.add('on', 'ready', 'spin'); sfx.tap(); vibrate(10);
  try {
    if (navigator.onLine === false) toast('📡 Pas de réseau : les messages arriveront au retour');
    else await Promise.all([NoboSocial.refresh(true), key ? NoboSocial.pollThread(key) : null, V.name === 'home' ? NoboSocial.refreshLive() : null]);
  } catch(e){ toast('📡 Pas de réseau, réessaie'); }
  finally {
    if (V.name === 'chat') refreshThread(); else if (['friends', 'home'].includes(V.name) && !$('#ov')) render();
    setTimeout(() => { p.classList.remove('spin', 'on', 'ready'); p.style.setProperty('--dy', '0px'); PTR.busy = false; }, 300);
  }
}
addEventListener('touchstart', e => {
  const sc = ptrScroller(), t = e.touches && e.touches[0];
  PTR.y0 = sc && t && !PTR.busy && e.touches.length === 1 && !$('#ov') && !$('.mfocus') && sc.scrollTop <= 0 && Date.now() - PTR.st > 250 ? t.clientY : null;
  PTR.x0 = t ? t.clientX : 0; PTR.d = 0;
}, {passive:true});
addEventListener('touchmove', e => {
  if (PTR.y0 == null) return;
  const t = e.touches[0], dy = t.clientY - PTR.y0, dx = Math.abs(t.clientX - PTR.x0), sc = ptrScroller();
  if (!sc || sc.scrollTop > 0 || dy <= 0 || dx > dy){ if (PTR.d) ptrShow(0); PTR.d = 0; if (dy < -6 || dx > 14) PTR.y0 = null; return; }
  PTR.d = dy; ptrShow(dy);
}, {passive:true});
addEventListener('touchend', () => {
  if (PTR.y0 == null) return;
  const ok = PTR.d >= PTR_MIN; PTR.y0 = null;
  if (ok) ptrRun(); else ptrShow(0);
});
addEventListener('touchcancel', () => { if (PTR.y0 != null && !PTR.busy) ptrShow(0); PTR.y0 = null; });
function refreshThread(){
  if (V.name !== 'chat' || !$('#thread')) return;
  if (MSG_G.mode || MF){ THREAD_LATE = true; return; }
  const html = threadHTML(V.id), th = $('#thread');
  if (html !== th._html){
    const stick = atBottom();
    th.innerHTML = html; th._html = html;
    fillPhotos();
    if (stick) chatBottom();
  }
  NoboSocial.markThreadRead(V.id).then(refreshNav);
}
// Nudité refusée avant l'envoi (v198, demande de l'utilisateur) : nsfwjs 4.4.0 (MIT, avec TensorFlow.js, vendor/nsfwjs.js) et son
// petit modèle MobileNetV2 (vendor/nsfw/, extrait du paquet), chargés à la demande (~5,3 Mo, gardés ensuite par le service worker, pas
// dans FILES). Tout se passe sur le téléphone, la photo ne part nulle part. Refusée seulement si « Porn » + « Hentai » ≥ 70 % : la catégorie
// « Sexy » (torse nu, brassière à la salle) passe. Détecteur indisponible (pas de réseau, trop lent) : la photo passe, le flou chez ceux qui
// ne sont pas amis reste (photoVeiled). Contournable par un bricoleur : ça arrête le tout-venant.
// v200 (appli iPhone de l'App Store : envoyer une photo figeait puis plantait l'appli) : calcul sur le processeur, pas sur la carte
// graphique (WebGL de TensorFlow.js, connu pour figer ou faire tomber la vue web d'iOS), et analyse d'une image déjà réduite à 224 × 224
// (la taille du modèle : beaucoup moins de mémoire qu'une photo de 1280 px). ~0,4 s sur Mac, de l'ordre d'une seconde sur iPhone.
// Garde-fou (v200) : une note « analyse en cours » est posée sur le téléphone pendant le chargement et l'analyse, et retirée après. Si
// l'appli tombe entre les deux (la vue web d'iOS fermée faute de mémoire), la note est retrouvée au lancement suivant : le détecteur
// est coupé sur ce téléphone pour cette version (NSFW_V : à changer quand le détecteur change, pour réessayer), la photo passe (le
// flou chez les non-amis reste) et une erreur est remontée aux admins. Au pire, un seul plantage, jamais en boucle.
const NSFW_V = 'v200', NSFW_RUN = 'nobo.nsfwrun', NSFW_OFF = 'nobo.nsfwoff';
const nsfwLs = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(e){} return null; };
if (nsfwLs(NSFW_RUN)){
  nsfwLs(NSFW_RUN, null); nsfwLs(NSFW_OFF, NSFW_V);
  setTimeout(() => { if (typeof NoboErrors !== 'undefined') NoboErrors.report(new Error('appli fermée pendant la détection de photo : détecteur coupé sur ce téléphone'), 'détection photo'); }, 3000);
}
const nsfwOff = () => nsfwLs(NSFW_OFF) === NSFW_V;
let NSFW = null;
function nsfwModel(){
  if (nsfwOff()) return Promise.reject(new Error('détecteur coupé sur ce téléphone'));
  if (!NSFW){
    nsfwLs(NSFW_RUN, '1');
    NSFW = loadLib('vendor/nsfwjs.js', 'nsfwjs').then(async lib => {
      const E = window._tfengine;
      if (E && E.setBackend) await E.setBackend('cpu');
      return lib.load('vendor/nsfw/');
    }).then(m => { nsfwLs(NSFW_RUN, null); return m; }, e => { nsfwLs(NSFW_RUN, null); NSFW = null; throw e; });
  }
  return NSFW;
}
async function photoNsfw(data){
  if (nsfwOff()) return false;
  try {
    const m = await Promise.race([nsfwModel(), new Promise((_, ko) => setTimeout(() => ko(new Error('détecteur trop lent')), 25000))]);
    const img = new Image(); img.src = data; await img.decode();
    const cv = document.createElement('canvas'); cv.width = cv.height = 224; cv.getContext('2d').drawImage(img, 0, 0, 224, 224);
    nsfwLs(NSFW_RUN, '1');
    const p = Object.fromEntries((await m.classify(cv)).map(x => [x.className, x.probability]));
    nsfwLs(NSFW_RUN, null);
    return (p.Porn || 0) + (p.Hentai || 0) >= .7;
  } catch(e){ nsfwLs(NSFW_RUN, null); if (typeof NoboErrors !== 'undefined') NoboErrors.report(e, 'détection photo'); return false; }
}
const NSFW_MSG = '⚠️ Photo refusée : elle semble montrer de la nudité';
async function sendChatPhoto(file){
  const key = V.id, b = $('[data-a=chatPhoto]');
  if (b) b.classList.add('busy');
  try {
    let data = await readPhoto(file, 1280, .72);
    if (data.length > 650000) data = await readPhoto(file, 900, .6);
    if (await photoNsfw(data)){ toast(NSFW_MSG); if (b) b.classList.remove('busy'); return; }
    await NoboSocial.sendMessage(key, '', data);
    sfx.tap(); refreshThread(); chatBottom();
  } catch(e){ toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : /rate_limited/.test(e.message) ? '⏳ Beaucoup de photos d’un coup : patiente un peu' : '⚠️ Photo non envoyée'); }
  if (b) b.classList.remove('busy');
}
// Appli à l'écran : signalée au serveur toutes les 10 s, il n'envoie alors aucune notification iPhone à cet appareil
// (les bulles de l'appli suffisent). L'empreinte renvoyée change dès qu'il y a du nouveau : on met tout à jour aussitôt.
// Chaque période à l'écran a son jeton : un « je pars » envoyé en retard (iPhone) n'efface pas la présence d'après
let VIEWING = {key:null, at:0, sig:null, tok:null};
function syncViewing(){
  const on = document.visibilityState === 'visible' && !IS_DEMO && NoboSync.user();
  const key = on ? (V.name === 'chat' ? V.id : '*') : null;
  if (!key){ if (VIEWING.key) NoboSocial.leave(VIEWING.tok); VIEWING.key = null; VIEWING.tok = null; return; }
  if (key === VIEWING.key && Date.now() - VIEWING.at < 10000) return;
  if (!VIEWING.tok) VIEWING.tok = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  VIEWING.key = key; VIEWING.at = Date.now();
  NoboSocial.ping(key, VIEWING.tok).then(sig => {
    if (sig && VIEWING.sig && sig !== VIEWING.sig) NoboSocial.refresh('new');
    if (sig) VIEWING.sig = sig;
    // Mesure (admins, Réglages → À propos) : présence bien signalée, et adresse de notification de ce téléphone connue
    if (window.NoboPush) NoboPush.endpoint().then(ep => { BUGLOG.ping = {at:Date.now(), ok:true, ep:!!ep, key}; });
  }).catch(() => { VIEWING.at = 0; BUGLOG.ping = {at:Date.now(), ok:false, key}; }); // échec : nouvel essai au prochain passage
}
document.addEventListener('visibilitychange', syncViewing);
addEventListener('pagehide', () => { if (VIEWING.key) NoboSocial.leave(VIEWING.tok); VIEWING.key = null; VIEWING.tok = null; });
setInterval(() => {
  syncViewing();
  if (V.name !== 'chat' || document.visibilityState !== 'visible' || IS_DEMO || !NoboSync.user()) return;
  NoboSocial.pollThread(V.id).then(ch => { if (ch) refreshThread(); else fillPhotos(); }).catch(() => {});
}, 4000);
// @mentions : en tapant « @ », les personnes qu'on peut mentionner apparaissent au-dessus du champ.
// Commentaires : l'auteur de la séance, mes amis, ceux qui ont commenté. Groupes : les membres. (La base ne garde que ceux qui voient.)
const MENTIONS = {}; // par champ : {nom: id}
function mentionCands(t){
  const me = NoboSocial.uid(), ids = new Set();
  if (t.id === 'ctext'){
    const sec = $('#comments'); if (!sec) return [];
    ids.add(sec.dataset.o); NoboSocial.friends().forEach(a => ids.add(a.id));
    NoboSocial.commentsFor(sec.dataset.o, sec.dataset.id).forEach(cm => ids.add(cm.from_user));
  } else if (t.id === 'chattext' && isGroupKey(V.id)) NoboSocial.membersOf(V.id.slice(2)).forEach(m => ids.add(m.user_id));
  ids.delete(me);
  return [...ids].map(id => ({id, p:NoboSocial.person(id)})).filter(x => x.p && x.p.name);
}
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function mentionInput(t){
  const box = $('#mentionbox'), m = t.value.slice(0, t.selectionEnd).match(/(^|\s)@([^\s@]{0,20})$/);
  if (!m){ if (box) box.remove(); return; }
  const list = mentionCands(t).filter(x => plain(x.p.name).startsWith(plain(m[2]))).slice(0, 5);
  if (!list.length){ if (box) box.remove(); return; }
  const b = box || document.body.appendChild(Object.assign(document.createElement('div'), {id:'mentionbox'}));
  b.dataset.for = t.id;
  b.innerHTML = list.map(x => `<button data-id="${x.id}" data-name="${esc(x.p.name)}">${avatar(x.p, 26)}<span>${esc(x.p.name)}</span></button>`).join('');
  const r = t.getBoundingClientRect(), vh = window.visualViewport ? visualViewport.height : innerHeight;
  b.style.left = Math.max(8, r.left) + 'px'; b.style.width = Math.min(r.width, 320) + 'px'; b.style.bottom = (vh - r.top + 6) + 'px';
}
function mentionPick(id, name){
  const box = $('#mentionbox'), t = box && $('#' + box.dataset.for); if (box) box.remove(); if (!t) return;
  const end = t.selectionEnd, before = t.value.slice(0, end).replace(/@([^\s@]{0,20})$/, '@' + name + ' ');
  t.value = before + t.value.slice(end); t.setSelectionRange(before.length, before.length);
  (MENTIONS[t.id] = MENTIONS[t.id] || {})[name] = id;
  t.dispatchEvent(new Event('input', {bubbles:true})); t.focus();
}
// Au moment d'envoyer : les personnes encore nommées dans le texte
const mentionsIn = (fieldId, body) => Object.entries(MENTIONS[fieldId] || {}).filter(([n]) => body.includes('@' + n)).map(([, id]) => id);
// Choisir une suggestion sans quitter le champ (le clavier reste ouvert)
document.addEventListener('mousedown', e => { if (e.target.closest('#mentionbox')) e.preventDefault(); });
document.addEventListener('touchstart', e => { if (e.target.closest('#mentionbox')) e.preventDefault(); }, {passive:false});
document.addEventListener('touchend', e => { const b = e.target.closest('#mentionbox button'); if (b){ e.preventDefault(); mentionPick(b.dataset.id, b.dataset.name); } }, {passive:false});
document.addEventListener('click', e => { const b = e.target.closest('#mentionbox button'); if (b) mentionPick(b.dataset.id, b.dataset.name); else if (!e.target.closest('#mentionbox')){ const x = $('#mentionbox'); if (x) x.remove(); } });
// Fiches : nouveau groupe, réglages d'un groupe, photo en grand
const pickFriend = a => `<button class="pickc" data-a="gPick" data-id="${a.id}">${avatar(a, 40)}<span><b>${esc(a.name)}</b><small>${dot(a.max)} Max ${lvName(a.max)}</small></span><i class="chk">✓</i></button>`;
function gValidate(){
  const n = document.querySelectorAll('[data-a=gPick].on').length, name = $('#gname') ? $('#gname').value.trim() : '';
  if ($('#gcreate')) $('#gcreate').disabled = !n || !name;
  if ($('#gaddbtn')) $('#gaddbtn').disabled = !n;
}
function newGroupSheet(){
  const fr = NoboSocial.friends();
  openSheet(`<h2>Nouveau groupe</h2>
    <label class="lbl" for="gname">Nom du groupe</label>
    <input id="gname" class="inp" maxlength="40" placeholder="Ex : Les grimpeurs du jeudi" autocomplete="off">
    <label class="lbl">Avec qui ?</label>
    ${fr.length ? `<div class="pick">${fr.map(pickFriend).join('')}</div>` : '<div class="empty">Ajoute d’abord des amis.</div>'}
    <p class="lgerr" id="gerr"></p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn" data-a="groupCreate" id="gcreate" disabled>Créer</button></div>`);
  $('#gname').addEventListener('input', gValidate);
}
function groupSheet(gid){
  const g = NoboSocial.group(gid); if (!g) return;
  const me = NoboSocial.uid(), mem = NoboSocial.membersOf(gid);
  const addable = NoboSocial.friends().filter(a => !mem.some(m => m.user_id === a.id));
  openSheet(`<h2>${esc(g.name)}</h2>
    <label class="lbl" for="gname">Nom du groupe</label>
    <div class="grow"><input id="gname" class="inp" maxlength="40" value="${esc(g.name)}" autocomplete="off"><button class="btn dark" data-a="groupRename" data-id="${gid}">Renommer</button></div>
    <label class="lbl">${plural(mem.length, 'membre')}</label>
    <div class="gmembers">${mem.map(m => { const a = NoboSocial.account(m.user_id) || {name:'Un membre'}; return `<div class="gmem tapwho" ${whoTap(m.user_id)}>${avatar(a, 36)}<b>${esc(m.user_id === me ? 'Toi' : a.name)}</b></div>`; }).join('')}</div>
    ${addable.length && mem.length < 12 ? `<label class="lbl">Ajouter des amis</label><div class="pick">${addable.map(pickFriend).join('')}</div>
      <button class="btn blue" data-a="groupAdd" data-id="${gid}" id="gaddbtn" disabled style="width:100%;margin-top:8px">Ajouter au groupe</button>` : ''}
    <div class="srow gmute"><span class="ri">${ui('bell')}</span><b>Notifications<small>${NoboSocial.isMuted(gid) ? 'Groupe en silencieux' : 'Activées'}</small></b><button class="tgl ${NoboSocial.isMuted(gid) ? '' : 'on'}" role="switch" aria-checked="${!NoboSocial.isMuted(gid)}" aria-label="Notifications du groupe" data-a="groupMute" data-id="${gid}"></button></div>
    <button class="btn red" data-a="groupLeave" data-id="${gid}" style="width:100%;margin-top:18px">Quitter le groupe</button>`);
}
/* ---------- Messagerie : gestes ---------- */
// Appui long sur une bulle : elle se soulève, le reste s'estompe, les réactions apparaissent au-dessus et les actions en dessous.
// On peut glisser le doigt jusqu'à un émoji et lâcher. Glisser une bulle vers la droite : on y répond.
// Deux touchers rapides : ❤️. Pendant un geste ou avec le menu ouvert, la conversation n'est pas redessinée (voir refreshThread).
let MSG_G = {mode:null}, MF = null, THREAD_LATE = false, MSG_EAT = 0;
const MF_BAR = 56, MF_GAP = 10, SWIPE_T = 64;
const msgBubble = id => document.querySelector(`#thread .msg[data-id="${CSS.escape(id)}"]`);
function openMsgFocus(id, pressed){
  const src = msgBubble(id), m = NoboSocial.thread(V.id).find(x => x.id === id);
  if (!src || !m || $('#mfocus')) return;
  // Clavier ouvert : on le ferme d'abord, la bulle est mesurée une fois l'écran stable
  if (document.activeElement === $('#chattext')){ $('#chattext').blur(); setTimeout(() => openMsgFocus(id, false), 320); return; }
  const me = NoboSocial.uid(), mine = m.from_user === me, myK = NoboSocial.myMsgReaction(id), text = msgText(m);
  const names = NoboSocial.likesOf('m', id).map(l => `${mreactEmo(l.kind || 'heart')} ${esc(l.user_id === me ? 'toi' : (NoboSocial.person(l.user_id) || {name:'un ami'}).name)}`);
  const r = src.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
  const safeT = parseFloat(getComputedStyle($('.top') || document.body).paddingTop) || 12;
  const clone = src.cloneNode(true);
  clone.removeAttribute('data-a'); clone.querySelectorAll('[data-a]').forEach(e => e.removeAttribute('data-a'));
  clone.classList.remove('pressing', 'swiping'); clone.style.transform = '';
  const o = document.createElement('div');
  o.className = 'mfocus'; o.id = 'mfocus';
  o.innerHTML = `<div class="mf-bg" data-a="msgFocusClose"></div>
    <div class="mf-reacts ${mine ? 'me' : 'them'}" role="toolbar" aria-label="Réagir">${MREACTS.map(([k, e], i) =>
      `<button class="mf-r ${myK === k ? 'on' : ''}" data-a="msgReact" data-id="${id}" data-k="${k}" style="--i:${i}" aria-label="Réagir ${e}">${emo(e)}</button>`).join('')}</div>
    <div class="mf-msg ${mine ? 'me' : 'them'}"></div>
    <div class="mf-menu ${mine ? 'me' : 'them'}">${names.length ? `<p class="mf-who">${names.join(' · ')}</p>` : ''}
      <button data-a="msgReply" data-id="${id}">Répondre<span>${ui('reply')}</span></button>
      ${text && !m.photo && !m.gif ? `<button data-a="msgCopy" data-id="${id}">Copier<span>${ui('copy')}</span></button>` : ''}
      ${mine ? `<button class="mf-del" data-a="msgMenu" data-id="${id}">Supprimer<span>${noboIcon('trash-2')}</span></button>`
        : m.from_user ? `<button class="mf-del" data-a="reportMsg" data-id="${id}">Signaler<span>${noboIcon('triangle-alert')}</span></button>` : ''}</div>`;
  document.body.appendChild(o);
  const box = o.querySelector('.mf-msg'), bar = o.querySelector('.mf-reacts'), menu = o.querySelector('.mf-menu');
  box.appendChild(clone);
  box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
  // Place : la barre au-dessus, le menu en dessous ; une bulle trop basse ou trop haute remonte ou descend
  const mh = menu.offsetHeight, room = vh - safeT - MF_BAR - MF_GAP*3 - mh - 16;
  if (r.height > room){ box.style.maxHeight = room + 'px'; box.classList.add('clip'); }
  const h = Math.min(r.height, room);
  const top = Math.min(Math.max(r.top, safeT + MF_BAR + MF_GAP*2), vh - 16 - mh - MF_GAP - h);
  const dy = top - r.top;
  const side = (el, w) => mine ? `right:${Math.max(8, vw - r.right)}px` : `left:${Math.min(Math.max(8, r.left), vw - w - 8)}px`;
  bar.style.cssText = `top:${top - MF_BAR - MF_GAP}px;${side(bar, bar.offsetWidth)}`;
  menu.style.cssText = `top:${top + h + MF_GAP}px;${side(menu, menu.offsetWidth)}`;
  src.classList.add('mf-src');
  MF = {id, dy, src};
  requestAnimationFrame(() => { o.classList.add('on'); box.style.transform = `translateY(${dy}px) scale(1.03)`; });
  sfx.lift(); vibrate(15);
  if (pressed) MSG_G.mode = 'long'; // doigt encore posé : on peut glisser jusqu'à un émoji
}
// Fermeture : la bulle redescend à sa place, puis la conversation se met à jour si quelque chose est arrivé entre-temps
function closeMsgFocus(after){
  const o = $('#mfocus'); if (!o || !MF) { if (after) after(); return; }
  const {src} = MF; MF = null;
  o.classList.remove('on'); o.classList.add('off');
  const box = o.querySelector('.mf-msg'); if (box) box.style.transform = 'translateY(0) scale(1)';
  setTimeout(() => {
    o.remove(); if (src) src.classList.remove('mf-src');
    if (THREAD_LATE){ THREAD_LATE = false; refreshThread(); }
    if (after) after();
  }, reducedMotion() ? 0 : 230);
}
// Grand cœur au milieu de la bulle (deux touchers rapides)
function heartBurst(id){
  const b = msgBubble(id); if (!b || reducedMotion()) return;
  const r = (b.querySelector('p, .msgimg, .msggif') || b).getBoundingClientRect(), h = document.createElement('span');
  h.className = 'mburst'; h.innerHTML = emo('❤️'); h.style.cssText = `left:${r.left + r.width/2}px;top:${r.top + r.height/2}px`;
  document.body.appendChild(h); setTimeout(() => h.remove(), 800);
}
function msgGestureEnd(){
  const g = MSG_G; clearTimeout(g.press); clearTimeout(g.lp);
  ['pointermove', 'pointerup', 'pointercancel'].forEach(k => removeEventListener(k, msgGestureStep));
  if (g.m) g.m.classList.remove('pressing');
  MSG_G = {mode:null};
  if (!MF && THREAD_LATE){ THREAD_LATE = false; refreshThread(); }
}
function msgGestureStep(e){
  const g = MSG_G; if (e.pointerId !== g.pid) return;
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (e.type === 'pointermove'){
    if (!g.mode && Math.hypot(dx, dy) > 8){
      clearTimeout(g.press); clearTimeout(g.lp); g.m.classList.remove('pressing');
      if (dx > 0 && dx > Math.abs(dy)*1.2){ g.mode = 'swipe'; g.r = g.m.getBoundingClientRect(); g.m.classList.add('swiping');
        const a = document.createElement('span'); a.className = 'mswipe'; a.innerHTML = ui('reply');
        a.style.cssText = `left:${Math.max(6, g.r.left - 38)}px;top:${g.r.top + g.r.height/2 - 15}px`; document.body.appendChild(a); g.arrow = a; }
      else { g.mode = 'scroll'; return msgGestureEnd(); }
    }
    if (g.mode === 'swipe'){
      // Suit le doigt, puis résiste au-delà du seuil ; un déclic au passage du seuil
      const x = Math.max(0, dx < SWIPE_T ? dx : SWIPE_T + (dx - SWIPE_T)*.25), p = Math.min(1, x/SWIPE_T), on = x >= SWIPE_T;
      g.m.style.transform = `translateX(${x}px)`;
      g.arrow.style.opacity = p; g.arrow.style.transform = `scale(${.5 + p*.5}) rotate(${(1 - p)*-30}deg)`;
      if (on !== !!g.ok){ g.ok = on; g.arrow.classList.toggle('on', on); if (on){ sfx.snap(); vibrate(10); } }
    }
    if (g.mode === 'long' && MF){
      // Doigt encore posé après l'appui long : l'émoji survolé grossit
      const t = document.elementFromPoint(e.clientX, e.clientY), b = t && t.closest('.mf-r');
      if (b !== g.over){ if (g.over) g.over.classList.remove('hover'); g.over = b; if (b){ b.classList.add('hover'); vibrate(8); sfx.tick(); } }
    }
    return;
  }
  // Doigt levé (ou geste annulé par le navigateur)
  if (g.mode === 'swipe'){
    const m = g.m, a = g.arrow, ok = g.ok && e.type === 'pointerup';
    m.classList.remove('swiping'); m.classList.add('springing'); m.style.transform = '';
    if (a){ a.classList.add('gone'); setTimeout(() => a.remove(), 250); }
    setTimeout(() => m.classList.remove('springing'), 420);
    MSG_EAT = Date.now() + 450;
    if (ok) A.msgReply({dataset:{id:g.id}});
  } else if (g.mode === 'long'){
    MSG_EAT = Date.now() + 450;
    if (g.over && e.type === 'pointerup') A.msgReact(g.over);
  }
  msgGestureEnd();
}
document.addEventListener('pointerdown', e => {
  if (V.name !== 'chat' || MF || MSG_G.mode || (e.pointerType === 'mouse' && e.button !== 0)) return;
  // Depuis le bord gauche : c'est le retour (pages.js, « Glisser »), pas une réponse
  if (e.pointerType !== 'mouse' && e.clientX <= SW_EDGE) return;
  const m = e.target.closest('#thread .msg'); if (!m || e.target.closest('button, a, input, textarea')) return;
  const g = MSG_G = {m, id:m.dataset.id, x0:e.clientX, y0:e.clientY, pid:e.pointerId, mode:null};
  g.press = setTimeout(() => m.classList.add('pressing'), 110);
  g.lp = setTimeout(() => { if (MSG_G === g && !g.mode){ m.classList.remove('pressing'); openMsgFocus(g.id, true); } }, 380);
  ['pointermove', 'pointerup', 'pointercancel'].forEach(k => addEventListener(k, msgGestureStep));
});
// Pendant un glissé ou avec le doigt sur le menu : la conversation ne défile pas
document.addEventListener('touchmove', e => { if (MSG_G.mode === 'swipe' || MSG_G.mode === 'long') e.preventDefault(); }, {passive:false});
// Le toucher qui termine un appui long ou un glissé ne doit rien déclencher d'autre
document.addEventListener('click', e => { if (Date.now() < MSG_EAT && e.target.closest('#thread, #mfocus .mf-msg')){ e.preventDefault(); e.stopPropagation(); MSG_EAT = 0; } }, true);
// Clic droit (ordinateur) : même menu que l'appui long
document.addEventListener('contextmenu', e => {
  const m = V.name === 'chat' && e.target.closest('#thread .msg'); if (!m) return;
  e.preventDefault(); if (!MF && e.pointerType !== 'touch' && !MSG_G.mode) openMsgFocus(m.dataset.id, false);
});
function photoSheet(id){
  const m = NoboSocial.thread(V.id).find(x => x.id === id), mine = m && m.from_user === NoboSocial.uid(), on = NoboSocial.liked('m', id);
  openSheet(`<div class="photoview"><img id="pvimg" alt="Photo"></div>
    <button class="btn big ${on ? 'dark' : ''}" data-a="msgLike" data-id="${id}" style="width:100%;margin-top:12px">${noboIcon('heart')} ${on ? 'Je n’aime plus' : 'J’aime'}</button>
    ${mine ? `<button class="btn red" data-a="msgDelete" data-id="${id}" style="width:100%;margin-top:10px">Supprimer la photo</button>` : m && m.from_user ? `<button class="btn dark" data-a="reportMsg" data-id="${id}" style="width:100%;margin-top:10px">${noboIcon('triangle-alert')} Signaler la photo</button>` : ''}`);
  NoboSocial.photo(id).then(d => { if (d && $('#pvimg')) $('#pvimg').src = d; });
}
