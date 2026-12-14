/* Nobbo · Vues de l'accueil, fil d'activité, amis, on grimpe ensemble, envois, invités. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Vues ---------- */
let V = {name:'home'};
const muteBtn = () => `<button class="icon" data-a="mute" aria-label="${S.muted ? 'Activer les sons' : 'Couper les sons'}">${ui(S.muted ? 'muted' : 'sound')}</button>`;

// Accueil = fil des séances, comme un réseau sportif

// Accueil « Fil » (v168, maquette validée le 26 octobre 2026) : en haut les messages (gauche), le nom, les notifications (droite) ;
// UNE carte du moment (séance en cours, demande d'ami, séance prévue, défi qui attend une réponse ou vient de finir, notifications à
// activer, année, charge… sinon rien : plus de petit mot de Gobi depuis v190) ; puis les onglets Amis / Moi / Défis. On démarre une
// séance par le « + » du bas.
function homeView(){
  const active = cur(), hist = S.sessions.filter(s => s.done).sort((a,b) => b.date - a.date);
  const social = !IS_DEMO && !!NoboSync.user() && !!meP(), msgs = social ? NoboSocial.unreadMessages() : 0, tab = feedTab();
  const tabs = social ? [['friends', 'Amis'], ['me', 'Moi'], ['defis', `Défis${defisWaiting() ? ' · ' + defisWaiting() : ''}`]] : [];
  // Onglets dans le bandeau du haut, sous le titre (v194) ; la carte du moment vient ensuite, dans la page
  const tabsHTML = tabs.length ? `<div class="hometabs" role="tablist" aria-label="Contenu du fil">${tabs.map(([k, l]) => `<button role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-a="feedTab" data-v="${k}">${l}</button>`).join('')}</div>` : '';
  // Titre au milieu (v195) : « nobbo », les bulles à droite ; à gauche, ma carte de salle (v196, même effet que l'ancienne ligne « Afficher ma carte »)
  const card = S.profiles.length && gymCards().length ? `<button class="icon cardbtn" data-a="gcardHome" aria-label="Afficher ma carte">${ui('card')}</button>` : '';
  return `<header class="top maintop home-top home-fil${tabs.length ? ' withtabs' : ''}"><span class="mt-l">${card}</span><div class="brand wordmark mt-c" aria-label="nobbo">nobbo</div>
    <div class="home-actions mt-r">${social ? `<button class="icon msgbtn" data-a="openMessages" aria-label="Messages${msgs ? `, ${msgs} non lu${msgs > 1 ? 's' : ''}` : ''}">${ui('chat')}${msgs ? `<i class="mbadge">${msgs > 9 ? '9+' : msgs}</i>` : ''}</button>` : ''}${bellBtn()}</div>${tabsHTML}</header>
    <main class="pad home-pad">
    ${homeCard(active)}
    ${tab === 'friends' ? friendsTabHTML() : tab === 'defis' ? defisBody() : (hist.length ? `${tabs.length ? '' : `<div class="section-heading"><h2>${hist.length === 1 ? 'Dernière séance' : 'Mes dernières séances'}</h2><span>${hist.length} au total</span></div>`}${pageList(hist, 'hist', s => histItem(s, feedAdvanced()))}`
      : `<div class="empty"><strong>Ta première séance t’attend.</strong>Touche le « + » en bas pour la commencer.</div>`)}
    </main>`;
}
// La carte du moment : la première qui a quelque chose à dire, sinon aucune (v190 : l'encart de Gobi retiré, jugé désuet)
function homeCard(active){
  if (active) return `<button class="resume" data-a="resume"><span class="live"></span><span class="rs-t"><b>${active.editing ? 'Modification en cours' : openPause(active) ? 'Séance en pause' : 'Séance en cours'}</b><small>${active.parts.length === 1 ? '' : `${active.parts.length} grimpeurs · `}${active.parts.reduce((n,p) => n + blocsOf(p).length, 0)} blocs</small></span><span class="rs-go">Reprendre ${ui('right')}</span></button>`;
  if (!S.profiles.length) return `<button class="btn big home-start" data-a="newProfile">Créer mon profil ${ui('right')}</button>`;
  return requestCards() || (planOn() && nextPlan() ? nextPlanCard() : '') || (defisWaiting() || defisJustDone() ? defisCard() : '') || pushCard() || gcardAskCard() || gcardAlertCard() || healthCard() || yearCard() || loadCard() || meCard() || '';
}
// Jour d'une séance du fil : Aujourd'hui, Hier, le jour de la semaine, puis la date
function dayLabel(ts){
  const d = new Date(ts); d.setHours(0, 0, 0, 0); const t = new Date(); t.setHours(0, 0, 0, 0);
  const n = Math.round((t - d)/864e5), w = d.toLocaleDateString('fr-FR', {weekday:'long'});
  return n <= 0 ? 'Aujourd’hui' : n === 1 ? 'Hier' : n < 7 ? w.charAt(0).toUpperCase() + w.slice(1) : d.toLocaleDateString('fr-FR', {day:'numeric', month:'long'});
}
// Onglet Amis : qui grimpe en ce moment, puis leurs séances par jour
function friendsTabHTML(){
  const all = NoboSocial.feed().sort((a, b) => b.date - a.date), shown = all.slice(0, pageN('fil'));
  if (!all.length && !NoboSocial.liveFriends().length) return NoboSocial.friends().length ? '<div class="empty"><strong>Rien de neuf.</strong>Les séances de tes amis apparaîtront ici.</div>'
    : `<div class="empty"><strong>Grimpe avec tes amis.</strong>Ajoute tes potes de grimpe pour voir leurs séances et leur dire bravo.</div><button class="btn big" style="width:100%;margin-top:12px" data-a="addFriend">Ajouter un ami</button>`;
  const groups = [];
  shown.forEach(f => { const k = dayLabel(new Date(f.date)); const g = groups[groups.length - 1]; if (g && g.k === k) g.list.push(f); else groups.push({k, list:[f]}); });
  return liveStrip() + groups.map(g => `<h3 class="dayh">${g.k}</h3>${friendFeed(g.list)}`).join('') + moreBtn('fil', all.length);
}
// mine : onglet Moi de l'accueil en fil avancé, ma photo à gauche du titre (en réduit, elle est déjà sur la ligne de la séance)
function histItem(s, mine = false){
  const mins = sessMin(s);
  const dur = !mins ? '' : mins >= 60 ? ` · ${Math.floor(mins/60)} h ${String(mins%60).padStart(2,'0')}` : ` · ${mins} min`;
  return `<button class="hist" data-a="openRecap" data-id="${s.id}">
    <div class="hd${mine && meP() ? ' hdme' : ''}">${mine && meP() ? avatar(meP(), 34) + '<span class="hdt">' : ''}<b>${esc(s.title)}${s.from ? ` <em class="from">· ${s.relay ? 'commencée avec' : 'notée par'} ${esc(s.from)}</em>` : ''}</b><small>${new Date(s.date).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}${dur}${sGym(s) ? ' · ' + esc(sGym(s)) : ''}</small>${mine && meP() ? '</span>' : ''}</div>
    ${s.caption ? `<p class="fcap">${esc(s.caption)}</p>` : ''}${(s.duo || []).length ? withLine(s.duo.map(id => ({id, name:(NoboSocial.person(id) || {}).name || 'Ami', duo:true}))) : ''}${feedAdvanced() && s.parts.some(p => p.pid === S.me && !p.relay) ? (q => feedCardHTML(s, q, `me|${s.id}|${total(q)}|${q.events.length}|${s.end || ''}`))(s.parts.find(p => p.pid === S.me))
      + s.parts.filter(p => p.pid !== S.me).map(p => p.relay ? relayRow(p) : partRow(p, false, s)).join('') : s.parts.map(p => p.relay ? relayRow(p) : partRow(p, false, s)).join('')}${ownKudos(s)}
  </button>`;
}
// Ami parti en relais : pas ses chiffres du moment où je suis parti (sa séance a continué chez lui)
const relayRow = p => `<div class="hp">${avatar(p, 38)}<div class="hp-t"><b>${esc(p.name)}</b><span class="hdots"><em>A continué sur son téléphone</em></span></div></div>`;
// Ligne d'un grimpeur dans le fil (sans le visage de Gobi : trop chargé)
// À droite : le score de la séance sur 100 (v190, à la place des points)
function partRow(p, compact = false, s = null){
  const sc = partScore(s, p), nh = (p.hl || []).filter(hlShown).length;
  const tg = hasGrades(p) ? gradeTally(p) : null;
  const dots = tg ? tg.slice(0, 4).map(([g, n]) => `<span class="gdot" aria-label="${n} bloc${n>1?'s':''} ${esc(g)}">${esc(g)}<b>×${n}</b></span>`).join('') + (tg.length > 4 ? '<em>…</em>' : '')
    : LEVELS.map((L, lv) => { const n = blocCount(p, lv); return n ? `<span aria-label="${n} bloc${n>1?'s':''} ${L.name.toLowerCase()}">${dot(lv)}${n}</span>` : ''; }).join('');
  return `<div class="hp">${compact ? '' : avatar(p, 38)}
    <div class="hp-t"><b>${compact ? '' : esc(p.name)}${p.note && p.note.text ? (" " + sym("📝")) : ''}</b><span class="hdots">${dots || '<em>Renfo</em>'}${nh ? `<em>${sym("✨")} ${nh}</em>` : ''}</span></div>
    <div class="hp-p"><b>${sc}</b><small>/100</small></div></div>`;
}
const durTxt = s => { const mins = sessMin(s);
  return !mins ? '' : mins >= 60 ? ` · ${Math.floor(mins/60)} h ${String(mins%60).padStart(2,'0')}` : ` · ${mins} min`; };

/* ---------- Amis : fil d'activité, bravos ---------- */
// Toucher quelqu'un : son profil si c'est un ami, le mien si c'est moi, sinon une fiche pour le demander en ami
function whoTap(id){
  if (!id) return '';
  if (id === NoboSocial.uid()) return meP() ? `data-a="openProfile" data-id="${meP().id}"` : '';
  return NoboSocial.relation(id) === 'friend' ? `data-a="openFriend" data-id="${id}"` : `data-a="personWho" data-id="${id}"`;
}
// « avec Alex et Guillaume » : les autres grimpeurs d'une séance partagée, chacun touchable
function withLine(list){
  if (!list || !list.length) return '';
  const me = NoboSocial.uid();
  return `<div class="fwith"><small>avec</small>${list.map(w => {
    const p = w.id === me ? NoboSocial.me() || {name:'toi'} : (w.id && NoboSocial.person(w.id)) || {name:w.name, av:'gobi'};
    return `<span class="fw ${w.id ? 'tapwho' : ''}" ${whoTap(w.id)}>${avatar(p, 22)}${esc(w.id === me ? 'toi' : p.name || w.name)}</span>`; }).join('')}</div>`;
}
// Séance partagée par un ami, remise au format d'une séance locale pour réutiliser les calculs
const sharedSession = f => ({id:f.id, title:f.data.title, date:f.data.date, end:f.data.end, done:true, parts:[{...f.data.part, pid:'ami'}], ...(f.data.pz ? {pauses:[{a:f.data.date, b:f.data.date + f.data.pz}]} : {})});
const kudosNames = k => k.map(x => x.from_user === NoboSocial.uid() ? 'toi' : esc(x.acc ? x.acc.name : 'un ami')).join(', ');
// Réactions : sur les séances (le bravo et 4 autres) et sur les messages (le cœur et 5 autres)
const REACTS = [['bravo', '👏', 'Bravo'], ['fire', '🔥', 'Le feu'], ['muscle', '💪', 'Costaud'], ['lol', '😂', 'Mdr'], ['wow', '😮', 'Waouh']];
const MREACTS = [['heart', '❤️'], ['fire', '🔥'], ['lol', '😂'], ['wow', '😮'], ['thumbs', '👍'], ['muscle', '💪']];
const emo = e => `<span class="emo">${e}</span>`;
const reactEmo = k => (REACTS.find(r => r[0] === k) || REACTS[0])[1];
const mreactEmo = k => (MREACTS.find(r => r[0] === k) || MREACTS[0])[1];
// Les réactions présentes, la plus fréquente d'abord (3 au plus)
const topKinds = (list, def) => { const n = {}; list.forEach(x => { const k = x.kind || def; n[k] = (n[k] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3); };
// Texte d'un commentaire ou d'un message : les @mentions ressortent
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const withMentions = (t, ids) => {
  const names = (ids || []).map(id => (NoboSocial.person(id) || {}).name).filter(Boolean).map(esc).sort((a, b) => b.length - a.length);
  if (!names.length) return esc(t).replace(/(^|\s)(@[^\s@<&]{1,30})/g, '$1<b class="mention">$2</b>');
  return esc(t).replace(new RegExp('@(' + names.map(reEsc).join('|') + ')', 'g'), '<b class="mention">$&</b>');
};
// Fiche « qui » : liste de personnes (bravos, j'aime…) avec un bouton pour demander en ami celles qui ne le sont pas
let PEOPLE_SHEET = null;
function reactSheet(owner, id){
  const mine = NoboSocial.myReaction(owner, id);
  openSheet(`<h2>Ta réaction</h2><div class="reacts">${REACTS.map(([k, e, n]) => `<button class="react ${mine === k ? 'on' : ''}" data-a="reactSet" data-o="${owner}" data-id="${esc(id)}" data-k="${k}" aria-label="${n}">${emo(e)}</button>`).join('')}</div>
    ${mine ? `<button class="btn dark big" data-a="reactSet" data-o="${owner}" data-id="${esc(id)}" data-k="">Retirer ma réaction</button>` : ''}`);
}
function peopleSheet(title, ids, tags = {}){
  PEOPLE_SHEET = {title, ids, tags};
  const me = NoboSocial.uid();
  const row = id => {
    const p = id === me ? NoboSocial.me() || {name:'Toi'} : NoboSocial.person(id), rel = NoboSocial.relation(id);
    const act = rel === 'me' ? '<small class="pp-st">Toi</small>'
      : rel === 'friend' ? `<button class="btn ghost" data-a="openFriend" data-id="${id}">Profil</button>`
      : rel === 'blocked' ? '<small class="pp-st">Bloqué</small>'
      : rel === 'out' ? '<small class="pp-st">Demande envoyée</small>'
      : rel === 'in' ? `<button class="btn" data-a="askFriend" data-id="${id}">Accepter</button>`
      : p ? `<button class="btn" data-a="askFriend" data-id="${id}">${ui('plus')} Ajouter</button>` : '';
    const tap = rel === 'friend' || rel === 'me' ? whoTap(id) : ''; // les autres : la fiche est déjà la leur
    return `<div class="pprow"><span class="tapwho" ${tap}>${avatar(p || {name:'?'}, 40)}</span><b class="tapwho" ${tap}>${esc(p ? p.name : 'Chargement…')}</b>${tags[id] ? emo(tags[id]) : ''}${act}</div>`;
  };
  const one = [...new Set(ids)].length === 1 && ids[0] !== me ? ids[0] : null, op = one && NoboSocial.person(one);
  openSheet(`<h2>${esc(title)}</h2><div class="pplist">${[...new Set(ids)].map(row).join('')}</div>${one ? safeLinks(one, op ? op.name : '') : ''}`);
}
// Signaler et bloquer quelqu'un (profil d'ami, fiche d'une personne)
function safeLinks(id, name, friend){
  const blocked = NoboSocial.isBlocked(id);
  return `<div class="safelinks">${friend ? `<button class="linkbtn" data-a="removeFriend" data-id="${id}">Retirer de mes amis</button>` : ''}
    <button class="linkbtn" data-a="reportUser" data-id="${id}" data-name="${esc(name)}">Signaler</button>
    <button class="linkbtn" data-a="${blocked ? 'unblockUser' : 'blockUser'}" data-id="${id}" data-name="${esc(name)}">${blocked ? 'Débloquer' : 'Bloquer'}</button></div>`;
}
// Signaler : un profil, un message, un commentaire ou une séance. La base retrouve l'auteur et garde une copie pour les admins.
let REP = null; // {kind, target, ref, name, why}
const REP_WHY = [['harcelement', 'Harcèlement ou insultes'], ['inapproprie', 'Contenu choquant ou inapproprié'], ['spam', 'Spam ou arnaque'], ['faux', 'Faux profil ou usurpation'], ['autre', 'Autre chose']];
function reportSheet(o){
  REP = {...o, why:null};
  const what = {profile:'ce profil', message:'ce message', comment:'ce commentaire', session:'cette séance'}[o.kind];
  openSheet(`<h2>Signaler ${what}</h2>
    <p class="hint">${esc(o.name || 'La personne')} ne saura pas que c’est toi. On regarde chaque signalement au plus vite.</p>
    <div class="repwhy">${REP_WHY.map(([k, l]) => `<button data-a="repWhy" data-v="${k}" aria-pressed="false">${l}</button>`).join('')}</div>
    <textarea id="repdet" class="inp" maxlength="1000" rows="3" placeholder="Des détails ? (facultatif)"></textarea>
    ${o.target && !NoboSocial.isBlocked(o.target) ? `<label class="repblk"><input type="checkbox" id="repblock"> Bloquer aussi ${esc(o.name || 'cette personne')}</label>` : ''}
    <button class="btn red big" data-a="repSend" id="repok" disabled>Envoyer le signalement</button>`);
}
function blockedSheet(list){
  openSheet(`<h2>Personnes bloquées</h2>${!list ? '<p class="hint">Chargement…</p>' : list.length ? `<div class="pplist">${list.map(p => `<div class="pprow">${avatar(p, 40)}<b>${esc(p.name)}</b><button class="btn ghost" data-a="unblockUser" data-id="${p.id}" data-name="${esc(p.name)}">Débloquer</button></div>`).join('')}</div>
    <p class="hint">Débloquer ne vous refait pas amis : il faudra renvoyer une demande.</p>` : '<p class="hint">Tu n’as bloqué personne.</p>'}`);
}
// Les noms arrivent : la fiche ouverte se met à jour
function refreshPeopleSheet(){ if (PEOPLE_SHEET && $('.pplist')) peopleSheet(PEOPLE_SHEET.title, PEOPLE_SHEET.ids, PEOPLE_SHEET.tags); }
// Mon statut « en séance » pour mes amis : la séance en cours (pas la modification d'une ancienne)
function syncLive(){
  if (IS_DEMO || !NoboSync.user() || !S.me) return;
  const s = cur(), p = s && !s.done && !s.editing && s.parts.find(q => q.pid === S.me);
  if (!p){ NoboSocial.setLive(null); return; }
  // Résumé vu par mes amis : essais ratés, flashs, blocs par couleur, renfo, objectif, salle, dernier bloc
  const b = blocsOf(p), last = p.events.reduce((m, e) => Math.max(m, e.t || 0), 0);
  NoboSocial.setLive({since:s.date, pts:total(p), blocs:b.length, data:{fails:p.events.filter(e => e.k === 'fail').length, flashs:b.filter(e => e.fl).length,
    lv:LEVELS.map((L, i) => b.filter(e => e.lv === i).length), pull:pullsOf(p), push:count(p, 'push'), goal:p.goal || null,
    title:String(s.title || '').slice(0, 60), gym:(sGym(s) || '').slice(0, 40) || null, last:last || null,
    // Séance ensemble (chacun son téléphone) : avec qui je dis grimper, qui j'ai refusé, la séance prévue, l'id de la séance (bravos)
    with:(s.with || []).slice(0, 12), no:(s.duoNo || []).slice(0, 12), plan:s.plan || null, sid:s.id, ...(openPause(s) ? {pause:true} : {})}});
}
/* ---------- Comptes certifiés (v196, migration 54) ---------- */
// Pastille « sceau » à côté du prénom d'un compte certifié par un admin (jamais tirée d'une séance ou d'un message : NoboSocial.certOf).
// Le toucher ouvre la fenêtre du type (Équipe Nobbo, Salle…) ; c'est un span avec data-a, donc il marche même dans un bouton.
const CERT_K = {equipe:'Équipe Nobbo', salle:'Salle', ouvreur:'Ouvreur', coach:'Coach', athlete:'Athlète'};
const CERT_DOTS = [[12, 3.6], [16.2, 4.7], [19.3, 7.8], [20.4, 12], [19.3, 16.2], [16.2, 19.3], [12, 20.4], [7.8, 19.3], [4.7, 16.2], [3.6, 12], [4.7, 7.8], [7.8, 4.7]];
const certSeal = size => `<svg class="certseal" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><g fill="#315BE8"><circle cx="12" cy="12" r="8.6"/>${CERT_DOTS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('')}</g><path d="M8 12.3l2.8 2.8 5.4-5.6" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function certBadge(id, size = 16){
  const c = !IS_DEMO && NoboSocial.certOf(id); if (!c) return '';
  return `<span class="certb" role="button" tabindex="0" data-a="certOpen" data-id="${esc(id)}" aria-label="Compte certifié : ${esc(CERT_K[c.kind])}">${certSeal(size)}</span>`;
}
function certSheet(id){
  const c = NoboSocial.certOf(id); if (!c) return;
  openSheet(`<div class="certsheet">${certSeal(52)}<h2>Compte certifié</h2><p class="certk">${esc(CERT_K[c.kind])}${c.label ? ' · ' + esc(c.label) : ''}</p>
    <p class="hint">Nobbo a vérifié que ce compte est bien celui de ${c.kind === 'salle' ? 'cette salle' : 'cette personne'}. Ce n’est pas une recommandation.</p></div>
    <button class="btn dark big" style="width:100%" data-a="closeSheet">Fermer</button>`);
}

/* ---------- On grimpe ensemble : chacun son téléphone ---------- */
// Le lien passe par nos séances en direct (live_data, lu seulement par soi et ses amis acceptés) : chacun y annonce avec qui
// il grimpe (with). On est reliés quand c'est réciproque, ou d'office si nos deux séances viennent de la même séance prévue.
// Sur ma séance : s.with = ceux que j'annonce, s.duoNo = suggestions refusées, s.duo = reliés (gardé après la séance : fil, récap),
// s.duoSnap = leurs chiffres quand je termine (avant que leur séance soit partagée).
function liveData(a){
  const raw = a && a.live_data && typeof a.live_data === 'object' ? a.live_data : {}, num = v => Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0;
  const ids = v => Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 12) : [];
  return {goal:num(raw.goal), last:num(raw.last), lv:Array.isArray(raw.lv) ? raw.lv.slice(0, LEVELS.length).map(num) : [], gym:typeof raw.gym === 'string' ? raw.gym.slice(0, 40) : '',
    with:ids(raw.with), no:ids(raw.no), plan:typeof raw.plan === 'string' ? raw.plan.slice(0, 60) : '', sid:typeof raw.sid === 'string' ? raw.sid.slice(0, 40) : '', pause:raw.pause === true};
}
const liveTop = d => d.lv.reduce((m, n, i) => n ? i : m, -1);
// Les amis à montrer dans ma séance : reliés (ok), annoncés sans réponse (wait), qui m'annoncent (ask), qui grimpent aussi (sugg)
function duoState(s){
  if (IS_DEMO || !NoboSync.user() || !s || s.done || s.editing || s.sp) return [];
  const me = NoboSocial.uid(), mine = s.with || [], no = s.duoNo || [], ok = s.duo || [], out = [];
  [...new Set([...ok, ...mine, ...NoboSocial.liveFriends().map(a => a.id)])].forEach(id => {
    const a = NoboSocial.account(id); if (!a || !NoboSocial.isFriend(id) || s.parts.some(q => q.friend === id)) return;
    const live = NoboSocial.isLive(a), d = live ? liveData(a) : null;
    const his = !!d && d.with.includes(me), plan = !!d && !!s.plan && d.plan === s.plan;
    const st = ok.includes(id) || (mine.includes(id) && (his || plan)) || (plan && !no.includes(id)) ? 'ok' : mine.includes(id) ? 'wait' : his ? 'ask' : 'sugg';
    if (st !== 'ok' && d && d.no.includes(me)) return;
    if ((st === 'ask' || st === 'sugg') && no.includes(id)) return;
    // Suggestion seulement s'il grimpe dans la même salle (ou si l'une des deux n'est pas notée)
    if (st === 'sugg' && (!live || (d.gym && sGym(s) && d.gym !== sGym(s)))) return;
    out.push({a, d, live, st});
  });
  return out;
}
// Chaque nouvelle info des amis : liens confirmés (gardés), séance prévue commune, exploits des amis reliés
const DUO_PREV = {};
function duoSync(){
  const s = cur(); if (!s || s.done || s.editing) return;
  let moved = false;
  duoState(s).forEach(({a, d, live, st}) => {
    if (st === 'ok' && !(s.duo || []).includes(a.id)){ s.duo = [...(s.duo || []), a.id]; if (!(s.with || []).includes(a.id)) s.with = [...(s.with || []), a.id]; moved = true; }
    if (st !== 'ok' || !live) return;
    const top = liveTop(d), pts = Math.round(+a.live_pts || 0), prev = DUO_PREV[a.id];
    if (prev && prev.sid === d.sid){
      if (top > prev.top && top >= (a.max ?? 9)){ toast(`${top > a.max ? '🔥' : '⭐'} ${a.name} vient de passer un ${lvName(top)}`); vibrate(15); }
    }
    DUO_PREV[a.id] = {sid:d.sid, top, pts};
  });
  if (moved){ save(); syncLive(); }
  refreshDuo();
}
function duoHTML(s){
  const L = duoState(s); if (!L.length) return '';
  return `<div class="duo">${L.map(({a, d, live, st}) => {
    if (st === 'ok'){
      // Plus d'anneau d'objectif en points (v201) : la photo seule
      return `<button class="duoc" data-a="liveOpen" data-id="${a.id}"><span class="mini">${avatar(a, 34)}</span>
        <span class="duot"><b>${esc(a.name)} <em>avec toi</em></b><small>${live ? `${plural(+a.live_blocs || 0, 'bloc')}${d.last ? ' · dernier ' + timeAgo(d.last) : ''}` : 'Séance terminée'}</small></span>${ui('right')}</button>`;
    }
    if (st === 'wait') return `<div class="duoc wait">${avatar(a, 34)}<span class="duot"><b>${esc(a.name)}</b><small>${live ? 'En attente de sa réponse' : 'Il pourra te rejoindre en lançant sa séance'}</small></span><button class="linkbtn" data-a="duoNo" data-id="${a.id}">Annuler</button></div>`;
    return `<div class="duoc ask">${avatar(a, 34)}<span class="duot"><b>${st === 'ask' ? `${esc(a.name)} dit que vous grimpez ensemble` : `${esc(a.name)} grimpe aussi en ce moment`}</b><small>${st === 'ask' ? 'Chacun note sur son téléphone' : 'Vous êtes ensemble ?'}</small></span>
      <button class="btn sm" data-a="duoYes" data-id="${a.id}">Oui</button><button class="btn dark sm" data-a="duoNo" data-id="${a.id}">Non</button></div>`;
  }).join('')}</div>`;
}
function refreshDuo(){ const el = $('#duo'), s = cur(); if (el && s && V.name === 'session') el.innerHTML = duoHTML(s); }
// Quand je termine : les chiffres des amis reliés, gardés pour le récap en attendant que leur séance soit partagée
function duoSnapshot(s){
  (s.duo || []).forEach(id => { const a = NoboSocial.account(id); if (!a || !NoboSocial.isLive(a)) return; const d = liveData(a);
    s.duoSnap = {...(s.duoSnap || {}), [id]:{pts:Math.round(+a.live_pts || 0), blocs:Math.round(+a.live_blocs || 0), top:liveTop(d), live:true}}; });
}
// Récap : moi et chaque ami relié, côte à côte (sa séance partagée si elle est arrivée, sinon ses chiffres à ma fin de séance)
function duoFriendNums(s, id){
  const me = NoboSocial.uid(), f = NoboSocial.feed().find(x => x.owner === id && Math.abs(x.data.date - s.date) < 12*3600e3 && (x.data.with || []).some(w => w.duo && w.id === me));
  if (f){ const p = sharedSession(f).parts[0], b = blocsOf(p); return {pts:partScore(sharedSession(f), p), blocs:b.length, top:b.length ? Math.max(...b.map(e => e.lv)) : -1, live:false}; }
  return (s.duoSnap || {})[id] || null;
}
function duoRecap(s){
  const me = s.parts.find(p => p.pid === S.me); if (!me || !(s.duo || []).length) return '';
  const mb = blocsOf(me), mine = {pts:partScore(s, me), blocs:mb.length, top:mb.length ? Math.max(...mb.map(e => e.lv)) : -1};
  const lvTxt = v => v >= 0 && LEVELS[v] ? `${dot(v)} ${LEVELS[v].name}` : '–';
  return (s.duo || []).map(id => {
    const a = NoboSocial.person(id) || {name:'Ton ami'}, o = duoFriendNums(s, id);
    const row = (l, x, y, f) => `<div class="dcr"><b class="${o && x > y ? 'win' : ''}">${f(x)}</b><small>${l}</small><b class="${o && y > x ? 'win' : ''}">${o ? f(y) : '…'}</b></div>`;
    return `<section class="duocmp"><h2>${sym('🤝')} Ensemble avec ${esc(a.name)}</h2><div class="dch"><span>${avatar(me, 40)}<b>Toi</b></span><span>${avatar(a, 40)}<b>${esc(a.name)}</b></span></div>
      ${o && o.live ? '' : row('score', mine.pts, o && o.pts, v => v + '/100')}${row('blocs', mine.blocs, o && o.blocs, v => v)}${row('meilleur bloc', mine.top, o && o.top, lvTxt)}
      ${!o ? `<p class="hint">Ses chiffres arriveront quand ${esc(a.name)} aura partagé sa séance.</p>` : o.live ? `<p class="hint">${esc(a.name)} grimpait encore quand tu es parti : ses chiffres de ce moment-là.</p>` : ''}</section>`;
  }).join('');
}
// Grimper ensemble : tant que ma séance a des amis reliés (ou à relier), leurs séances en direct sont relues toutes les 15 s
setInterval(() => {
  const s = cur(); if (document.visibilityState !== 'visible' || IS_DEMO || !NoboSync.user() || !s || s.done || s.editing) return;
  if ((s.with || []).length || NoboSocial.liveFriends().length) NoboSocial.refreshLive();
}, 15000);
// Séance en cours d'un ami : fiche « en direct », relue toutes les 15 s tant qu'elle est ouverte
let LIVE_ID = null, liveTick = null;
function liveSheet(id){
  const a = NoboSocial.account(id); if (!a) return;
  LIVE_ID = id;
  const sid = NoboSocial.isLive(a) && liveData(a).sid, cheer = sid ? NoboSocial.myReaction(id, sid) : null;
  const actions = `${sid ? `<button class="btn big lscheer ${cheer ? 'on' : ''}" data-a="liveCheer" data-o="${id}" data-id="${esc(sid)}">${sym('👏')} ${cheer ? 'Bravo envoyé' : 'Lui dire bravo'}</button>` : ''}<div class="row"><button class="btn dark" data-a="openFriend" data-id="${id}">Son profil</button><button class="btn" data-a="liveChat" data-id="${id}">${ui('chat')} Lui écrire</button></div>`;
  if (!NoboSocial.isLive(a)){
    openSheet(`<div class="livesheet"><div class="ls-h">${avatar(a, 56)}<div><b>${esc(a.name)}</b><small>Séance terminée</small></div></div><p class="hint">Sa séance apparaîtra dans ton fil dès qu'elle sera partagée.</p>${actions}</div>`);
    return;
  }
  // Données envoyées par le téléphone de l'ami : seuls des nombres et deux textes (échappés plus bas) sont gardés
  const raw = a.live_data && typeof a.live_data === 'object' ? a.live_data : {}, num = v => Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0;
  const d = {title:typeof raw.title === 'string' ? raw.title : '', gym:typeof raw.gym === 'string' ? raw.gym : '', goal:num(raw.goal), pull:num(raw.pull), push:num(raw.push), last:num(raw.last),
    flashs:raw.flashs == null ? null : num(raw.flashs), fails:raw.fails == null ? null : num(raw.fails)};
  const lv = Array.isArray(raw.lv) ? raw.lv.slice(0, LEVELS.length).map(num) : [];
  const chips = lv.map((n, i) => n && LEVELS[i] ? `<span class="chip">${dot(i)}${LEVELS[i].name} ×${n}</span>` : '').join('');
  const st = (v, l) => `<div class="st"><b>${v}</b><small>${l}</small></div>`;
  openSheet(`<div class="livesheet"><div class="ls-h">${avatar(a, 56)}<div><b>${esc(a.name)}</b><small><i class="livedot"></i>${liveData(a).pause ? 'En pause' : `En séance depuis ${fmtDur(Date.now() - Date.parse(a.live_since))}`}</small></div></div>
    ${d.title || d.gym ? `<p class="ls-t">${esc([d.title, d.gym].filter(Boolean).join(' · '))}</p>` : ''}
    <div class="rc"><div class="rch"><div><b>Blocs</b><small>Séance en cours</small></div><div class="rpts">${fmt(num(a.live_blocs))}</div></div>
      <div class="rstats">${st(num(a.live_blocs), plural(num(a.live_blocs), 'bloc').replace(/^\d+\s/, ''))}${st(d.flashs ?? '–', (d.flashs || 0) > 1 ? 'flashs' : 'flash')}${st(d.fails ?? '–', (d.fails || 0) > 1 ? 'essais ratés' : 'essai raté')}</div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}
      ${d.pull || d.push ? `<p class="hint">Renfo : ${[d.pull ? plural(d.pull, 'traction') : '', d.push ? plural(d.push, 'pompe') : ''].filter(Boolean).join(' · ')}</p>` : ''}
      ${d.last ? `<p class="hint">Dernier bloc ${timeAgo(d.last)}</p>` : a.live_data ? '' : `<p class="hint">Le détail arrivera quand ${esc(a.name)} aura la dernière version de Nobbo.</p>`}</div>
    <p class="ls-up"><i class="livedot"></i>Mis à jour en direct</p>${actions}</div>`);
  clearInterval(liveTick);
  liveTick = setInterval(async () => {
    if (!$('.livesheet') || LIVE_ID !== id){ clearInterval(liveTick); liveTick = null; return; }
    await NoboSocial.refresh(true);
    if ($('.livesheet') && LIVE_ID === id){ const sc = $('#ov .sheet'), y = sc ? sc.scrollTop : 0; liveSheet(id); const s2 = $('#ov .sheet'); if (s2) s2.scrollTop = y; }
  }, 15000);
}
const liveTxt = a => `${liveData(a).pause ? 'En pause' : `En séance depuis ${fmtDur(Date.now() - Date.parse(a.live_since))}`}${a.live_blocs ? ` · ${plural(+a.live_blocs, 'bloc')}` : ''}`;
// En haut de l'accueil : les amis qui grimpent en ce moment
function liveStrip(){
  if (IS_DEMO || !NoboSync.user()) return '';
  const L = NoboSocial.liveFriends(); if (!L.length) return '';
  return `<div class="livestrip"><h2><i class="livedot"></i>En ce moment</h2>${L.map(a => `<button class="livecard" data-a="liveOpen" data-id="${a.id}">${avatar(a, 40)}<span><b>${esc(a.name)}${certBadge(a.id, 14)}</b><small>${liveTxt(a)}</small></span></button>`).join('')}</div>`;
}
// Fil de l'accueil : mes séances ou celles de mes amis, sans les mélanger. Le choix reste tant qu'on navigue, mais le Fil s'ouvre sur
// Amis à chaque arrivée dans l'appli (v199, demande de l'utilisateur) : au lancement, et au retour après 15 min ailleurs
try { localStorage.removeItem('nobo.feedtab'); } catch(e){}
let FEED_AWAY = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden'){ FEED_AWAY = Date.now(); return; }
  const long = FEED_AWAY && Date.now() - FEED_AWAY > 15*60e3; FEED_AWAY = 0;
  if (!long) return;
  try { localStorage.removeItem('nobo.feedtab'); } catch(e){}
  if (V.name === 'home' && !$('#ov')) render();
});
function feedTab(){
  if (IS_DEMO || !NoboSync.user() || !meP()) return 'me';
  let t = null; try { t = localStorage.getItem('nobo.feedtab'); } catch(e){}
  return ['friends', 'me', 'defis'].includes(t) ? t : 'friends';
}
function friendItem(f){
  const s = sharedSession(f), acc = f.acc || {name:'Ami', emoji:'🦎', color:'#2BD9C5'};
  return `<div class="hist fhist" data-a="openFSession" data-o="${f.owner}" data-id="${esc(f.id)}" role="button" tabindex="0">
    <div class="fh"><span class="tapwho" ${whoTap(f.owner)}>${avatar(acc, 30)}</span><span><b class="tapwho" ${whoTap(f.owner)}>${esc(acc.name)}${certBadge(f.owner, 15)}</b><small>${new Date(s.date).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}${durTxt(s)}${f.data.gym ? ' · ' + esc(f.data.gym) : ''}</small></span></div>
    <div class="ft">${esc(s.title)}${f.data.recup ? recupTag : ''}</div>${f.data.caption ? `<p class="fcap">${esc(f.data.caption)}</p>` : ''}${withLine(f.data.with)}
    ${feedAdvanced() ? feedCardHTML(s, s.parts[0], `${f.owner}|${f.id}|${f.hash || f.updated_at || ''}`) : partRow(s.parts[0], true, s)}${kudosBar(f.owner, f.id)}
  </div>`;
}
// Deux amis reliés (chacun s'annonce dans la séance de l'autre, à moins de 4 h d'écart) : une seule carte « ont grimpé ensemble »
const duoPair = (f, g) => f.owner !== g.owner && Math.abs(f.data.date - g.data.date) < 4*3600e3
  && (f.data.with || []).some(w => w.duo && w.id === g.owner) && (g.data.with || []).some(w => w.duo && w.id === f.owner);
function friendFeed(list){
  const used = new Set();
  return list.map(f => {
    if (used.has(f)) return '';
    const g = list.find(x => x !== f && !used.has(x) && duoPair(f, x));
    if (!g) return friendItem(f);
    used.add(f); used.add(g);
    const A = f.acc || {name:'Ami'}, B = g.acc || {name:'Ami'}, s = sharedSession(f);
    const row = x => `<div class="duorow" data-a="openFSession" data-o="${x.owner}" data-id="${esc(x.id)}" role="button" tabindex="0">${(ss => partRow(ss.parts[0], false, ss))(sharedSession(x))}${kudosBar(x.owner, x.id)}</div>`;
    return `<div class="hist fhist duof"><div class="fh"><span class="duofaces">${avatar(A, 30)}${avatar(B, 30)}</span><span><b>${esc(A.name)} et ${esc(B.name)}</b>
      <small>ont grimpé ensemble · ${new Date(s.date).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}${f.data.gym ? ' · ' + esc(f.data.gym) : ''}</small></span></div>${row(f)}${row(g)}</div>`;
  }).join('');
}
// Sous une séance (v194, demande de l'utilisateur) : la ligne « qui a dit bravo », puis trois gros boutons sur toute la largeur :
// Bravo (appui long = choisir un émoji, kudosLong), Commenter (avec le nombre), l'avion (en parler en message ; ma séance : la partager)
function kudosBar(owner, id, detail = false){
  const k = NoboSocial.kudosFor(owner, id), mineK = NoboSocial.myReaction(owner, id), mine = !!mineK, nc = NoboSocial.commentsFor(owner, id).length;
  const R = mineK && REACTS.find(r => r[0] === mineK), me = owner === NoboSocial.uid();
  return `<div class="kbar kbar3">${k.length ? `<button class="kwho" data-a="kudosWho" data-o="${owner}" data-id="${esc(id)}">${topKinds(k, 'bravo').map(x => emo(reactEmo(x))).join('')} ${kudosNames(k)}</button>` : ''}
    <div class="kacts"><button class="kact ${mine ? 'on' : ''}" data-a="kudos" data-o="${owner}" data-id="${esc(id)}" aria-pressed="${mine}" aria-label="${mine ? 'Bravo donné' : 'Dire bravo'} (appui long : choisir un émoji)">${R && mineK !== 'bravo' ? emo(R[1]) : noboIcon('thumbs-up')}</button>
    <button class="kact" data-a="${detail ? 'focusComment' : 'openComments'}" data-o="${owner}" data-id="${esc(id)}" aria-label="Commenter">${ui('chat')}${nc ? `<span>${nc}</span>` : ''}</button>
    ${me ? `<button class="kact" data-a="share" data-id="${esc(id)}" aria-label="Partager ma séance">${ui('send')}</button>`
      : `<button class="kact" data-a="quoteSession" data-o="${owner}" data-id="${esc(id)}" aria-label="En parler en message">${ui('send')}</button>`}</div></div>`;
}
// Appui long sur Bravo : choisir un émoji (le toucher qui termine l'appui ne donne pas de bravo)
let KUDOS_T = null, KUDOS_EAT = 0;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.kact[data-a=kudos]'); if (!b) return;
  clearTimeout(KUDOS_T); KUDOS_T = setTimeout(() => { KUDOS_EAT = Date.now() + 800; vibrate(15); A.reactPick(b); }, 450);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, () => clearTimeout(KUDOS_T), true));
document.addEventListener('click', e => { if (Date.now() < KUDOS_EAT && e.target.closest('.kact[data-a=kudos]')){ e.preventDefault(); e.stopPropagation(); KUDOS_EAT = 0; } }, true);
// Commentaires d'une séance partagée (owner = compte de l'auteur de la séance)
let CREPLY = null; // commentaire auquel on répond : {owner, sid, id, name}
function commentsHTML(owner, id){
  const me = NoboSocial.uid(), list = NoboSocial.commentsFor(owner, id);
  const who = cm => (cm.from_user === me && NoboSocial.me()) || NoboSocial.account(cm.from_user) || {name:cm.author_name || 'Un ami', av:cm.author_avatar, max:cm.author_max, color:cm.author_color || '#BEEAE6'};
  const reply = CREPLY && CREPLY.owner === owner && CREPLY.sid === id ? CREPLY : null;
  // Fils : commentaires d'origine dans l'ordre, chacun suivi de ses réponses
  const tops = list.filter(cm => !cm.reply_to || !list.some(x => x.id === cm.reply_to));
  const tapWho = cm => whoTap(cm.from_user);
  const one = (cm, top) => `<div class="cmt ${cm.id === top.id ? '' : 'reply'}"><span class="cwho" ${tapWho(cm)}>${avatar(who(cm), cm.id === top.id ? 34 : 28)}</span><div class="cb"><b class="cwho" ${tapWho(cm)}>${esc(who(cm).name)}${certBadge(cm.from_user, 14)}</b><small>${timeAgo(Date.parse(cm.created_at))}</small><p>${withMentions(cm.body, cm.mentions)}</p>
      <div class="cacts"><button class="crep" data-a="replyTo" data-o="${owner}" data-sid="${esc(id)}" data-id="${top.id}" data-name="${esc(who(cm).name)}">Répondre</button>${likeBtn(cm.id)}${cm.from_user !== me ? `<button class="crep" data-a="reportComment" data-id="${cm.id}" data-u="${cm.from_user}" data-name="${esc(who(cm).name)}">Signaler</button>` : ''}</div></div>
      ${cm.from_user === me || owner === me ? `<button class="cdel" data-a="delComment" data-id="${cm.id}" aria-label="Supprimer le commentaire">✕</button>` : ''}</div>`;
  return `<section class="comments" id="comments" data-o="${owner}" data-id="${esc(id)}"><h2>Commentaires${list.length ? ` · ${list.length}` : ''}</h2>
    ${tops.map(t => one(t, t) + list.filter(r => r.reply_to === t.id).map(r => one(r, t)).join('')).join('')}
    ${list.length ? '' : `<p class="hint">${owner === me ? 'Les commentaires de tes amis apparaîtront ici.' : 'Sois le premier à commenter !'}</p>`}
    ${reply ? `<div class="creply">${ui('chat')} Réponse à <b>${esc(reply.name)}</b><button data-a="cancelReply" aria-label="Annuler la réponse">✕</button></div>` : ''}
    <div class="cform"><textarea id="ctext" rows="1" maxlength="500" placeholder="${reply ? 'Ta réponse…' : owner === me ? 'Répondre…' : 'Écris un commentaire…'}" aria-label="Commentaire"></textarea>
      <button class="csend" data-a="sendComment" data-o="${owner}" data-id="${esc(id)}" aria-label="Envoyer">${ui('send')}</button></div></section>`;
}
function likeBtn(cid){
  const L = NoboSocial.likesOf('c', cid), on = NoboSocial.liked('c', cid);
  const names = L.map(l => l.user_id === NoboSocial.uid() ? 'toi' : (NoboSocial.person(l.user_id) || {name:'un ami'}).name);
  return `<button class="clike ${on ? 'on' : ''}" data-a="likeComment" data-id="${cid}" aria-pressed="${on}" aria-label="${on ? 'Je n’aime plus' : 'J’aime'}${names.length ? ' · aimé par ' + esc(names.join(', ')) : ''}">${noboIcon('heart')}${L.length ? `<span>${L.length}</span>` : ''}</button>`;
}
// Redessine seulement la zone des commentaires (page ou fenêtre), sans perdre la position ni le texte en cours
function refreshComments(keepText){
  const sec = $('#comments'); if (!sec) return;
  const txt = keepText && $('#ctext') ? $('#ctext').value : '';
  sec.outerHTML = commentsHTML(sec.dataset.o, sec.dataset.id);
  if (txt) $('#ctext').value = txt;
}
// Bravos reçus sur une de mes séances partagées
function ownKudos(s){
  if (!S.me || !s.parts.some(p => p.pid === S.me)) return '';
  const k = NoboSocial.kudosFor(NoboSocial.uid(), s.id), nc = NoboSocial.commentsFor(NoboSocial.uid(), s.id).length;
  return k.length || nc ? `<div class="klines">${k.length ? `<span class="kline">${topKinds(k, 'bravo').map(x => emo(reactEmo(x))).join('')} ${kudosNames(k)}</span>` : ''}${nc ? `<span class="kline" role="button" data-a="openComments" data-o="${NoboSocial.uid()}" data-id="${esc(s.id)}">${ui('chat')} ${nc}</span>` : ''}</div>` : '';
}
/* ---------- Séances envoyées entre amis ---------- */
// Parties notées pour un ami sur ce téléphone : envoyées dans son compte (nouvel essai plus tard si pas de réseau)
// Chaque ami ajouté à une séance reçoit une invitation ; sa partie ne lui est envoyée qu'une fois l'invitation acceptée.
let sendingParts = false;
async function sendFriendParts(){
  if (IS_DEMO || !NoboSync.user() || sendingParts) return;
  sendingParts = true;
  try {
    for (const s of S.sessions) for (const p of s.parts.filter(q => q.friend && !q.sent && !q.declined && !q.cancelled && !q.own)){
      let inv = NoboSocial.inviteFor(s.id, p.friend);
      if (!inv){ try { inv = await NoboSocial.sendInvite(p.friend, s.id, s.title, s.plan); } catch(e){ continue; } }
      if (inv.status === 'declined'){ p.declined = true; save(); continue; }
      if (inv.status !== 'accepted' || !s.done) continue;
      try {
        // Ses propres horaires ; relais (il continue sans moi) : sa séance reprend en cours sur son téléphone (importTransfers)
        const x = {id:s.id, title:s.title, ...partSpan(s, p), ...(sGym(s) ? {gym:sGym(s)} : {}), part:{events:p.events, max:p.max, note:p.note || null}};
        if (p.relay) Object.assign(x, {relay:true, left:p.to});
        await NoboSocial.sendTransfer(p.friend, [x], {invite:inv.id, ...(p.relay ? {relay:true} : {})});
        p.sent = Date.now(); save(); toast(p.relay ? `🧗 ${p.name} reprend sa séance sur son téléphone` : `📤 Séance envoyée à ${p.name}`);
      } catch(e){}
    }
  } finally { sendingParts = false; }
}
// État de l'invitation d'un ami dans une séance : sent, ok, wait, no, net
function invState(s, p){
  // Invité sans compte : rien à envoyer, on peut juste le retirer pendant la séance
  if (p.guest && !p.friend) return s.done || s.editing ? null : {k:'guest', t:`${esc(p.name)} grimpe sans compte : sa séance reste sur ton téléphone`};
  if (!p.friend) return null;
  if (p.sent) return {k:'sent', t:p.relay ? `${esc(p.name)} a repris sa séance sur son téléphone` : `Séance envoyée à ${esc(p.name)}`};
  // Séance partagée (direct.js) : il a terminé de son côté, sa séance est déjà chez lui
  if (p.own) return {k:'sent', t:`${esc(p.name)} a terminé sa séance sur son téléphone`};
  const i = NoboSocial.inviteFor(s.id, p.friend);
  if (p.cancelled) return {k:'no', t:`Envoi à ${esc(p.name)} annulé`};
  if (p.declined || (i && i.status === 'declined')) return {k:'no', t:`${esc(p.name)} a refusé : sa séance ne lui sera pas envoyée`};
  if (!i) return {k:'net', t:`Invitation à ${esc(p.name)} pas encore envoyée : elle partira dès que le réseau revient`};
  if (i.status === 'accepted' && !p.relay && !s.done && spNoting(s, p)) return {k:'live', t:`${esc(p.name)} note aussi ses blocs sur son téléphone, en direct`};
  if (i.status === 'accepted' && !p.relay && !s.done && spRole(s) === 'host') return {k:'ok', t:`${esc(p.name)} a accepté : la séance s’ouvre sur son téléphone, il peut y noter ses blocs`};
  if (i.status === 'accepted') return {k:'ok', t:p.relay ? `${esc(p.name)} continue : sa séance part sur son téléphone dès que le réseau revient` : `${esc(p.name)} a accepté : sa séance lui sera envoyée à la fin`};
  return {k:'wait', t:s.done ? `En attente de la réponse de ${esc(p.name)} : sa séance lui sera envoyée dès que l'invitation sera acceptée` : `Invitation envoyée à ${esc(p.name)}, en attente de sa réponse. Tu peux déjà noter ses blocs.`};
}
const INV_ICON = {sent:'📤', ok:'circle-check', live:'📱', wait:'⏳', no:'✋', net:'⏳', guest:'user-round'};
// Boutons selon l'état : relancer une invitation sans réponse ou refusée, retirer l'ami (séance en cours), annuler l'envoi (séance finie)
function invButtons(s, p, i, st){
  const b = (a, label) => `<button class="btn dark" data-a="${a}" data-sid="${s.id}" data-i="${i}">${label}</button>`;
  if (st.k === 'wait') return b('invResend', 'Relancer') + (s.done ? b('invCancel', 'Annuler') : b('dropPart', 'Retirer'));
  if (st.k === 'no') return b('invResend', 'Réinviter') + (s.done ? '' : b('dropPart', 'Retirer'));
  if (st.k === 'guest') return b('dropPart', 'Retirer');
  return '';
}
// La croix la masque pour cette séance (p.banOff = son état) ; elle revient si l'état change (ex. : l'ami accepte)
function invBanner(s, p, i){
  const st = invState(s, p);
  return st && p.banOff !== st.k ? `<div class="invban ${st.k}" id="invban"><span>${sym(INV_ICON[st.k])}</span><p>${st.t}</p><div class="invbtns">${invButtons(s, p, i, st)}</div><button class="invx" data-a="invHide" data-i="${i}" aria-label="Masquer">✕</button></div>` : '<div id="invban" hidden></div>';
}
// Ajouter un ami en cours de séance : il reçoit une invitation, comme au départ
function addPartSheet(){
  const s = cur(), list = !IS_DEMO && NoboSync.user() ? NoboSocial.friends().filter(a => !s.parts.some(q => q.friend === a.id)) : [];
  const gl = activeGuests().filter(g => !s.parts.some(q => q.guest === g.id));
  const duo = list.filter(a => !(s.with || []).includes(a.id));
  openSheet(`<h2>Ajouter quelqu'un à la séance</h2>
    ${duo.length ? `<label class="lbl">Un ami qui note sur son téléphone</label><p class="hint lghint">Vous grimpez ensemble, chacun sa séance : tu suis la sienne en direct, et vous apparaissez ensemble dans le fil.</p>
      <div class="pick">${duo.map(a => `<button class="pickc" data-a="duoAdd" data-id="${a.id}">${avatar(a, 44)}<span><b>${esc(a.name)}</b><small>${NoboSocial.isLive(a) ? '<i class="livedot"></i>En séance' : `${dot(a.max)} Max ${lvName(a.max)}`}</small></span></button>`).join('')}</div>` : ''}
    ${list.length ? `<label class="lbl">Un ami dont je note les blocs</label><p class="hint lghint">Il reçoit une invitation. S'il l'accepte, sa séance lui est envoyée à la fin.</p>
      <div class="pick">${list.map(a => `<button class="pickc" data-a="addPartGo" data-id="${a.id}">${avatar(a, 44)}<span><b>${esc(a.name)}</b><small>${dot(a.max)} Max ${lvName(a.max)}</small></span></button>`).join('')}</div>` : ''}
    <label class="lbl">Quelqu'un sans compte</label>
    <div class="pick">${gl.map(g => `<button class="pickc" data-a="guestAdd" data-id="${g.id}">${avatar(g, 44)}<span><b>${esc(g.name)}</b><small>${guestSub(g)}</small></span></button>`).join('')}${guestAddBtn('guestNewLive')}</div>`);
}
const canAddPart = s => !s.editing && !s.done && !s.sp;
/* ---------- Invités : envoi de leurs séances une fois inscrits ---------- */
const guestCount = n => n > 1 ? `ses ${n} séances` : 'sa séance';
// Ami au même prénom qu'un invité qui a des séances : on propose de les lui envoyer (accueil et page Amis)
function guestMatchCards(){
  return activeGuests().map(g => { const n = guestSessions(g.id).length, m = n && guestMatch(g); if (!m) return '';
    return `<div class="reqcard invcard">${avatar(m, 44)}<span class="rq-t"><b>${esc(m.name)} a un compte !</b><small>C'était ton invité ? Envoie-lui ${guestCount(n)} pour son historique</small></span>
      <button class="btn" data-a="guestSendGo" data-g="${g.id}" data-f="${m.id}">Envoyer</button><button class="icon" data-a="guestNotHim" data-g="${g.id}" data-f="${m.id}" aria-label="Ce n'est pas la même personne">✕</button></div>`; }).join('');
}
// Page Amis : mes invités, avec l'envoi de leurs séances une fois qu'ils ont un compte
function guestsHTML(){
  const list = activeGuests(); if (!list.length) return '';
  const logged = !IS_DEMO && NoboSync.user();
  return `<h2 class="convh">Invités sans compte</h2><p class="hint">Quand l'un d'eux s'inscrit et devient ton ami, envoie-lui ses séances : elles s'ajoutent à son historique.</p>
    ${list.map(g => { const n = guestSessions(g.id).length;
      return `<div class="frrow guestrow"><div class="pcard2">${avatar(g, 56)}<span class="pc-t"><b>${esc(g.name)}</b><small>${plural(n, 'séance')} avec toi</small></span></div>
        ${logged ? `<button class="btn ${guestMatch(g) ? '' : 'dark'} gsend" data-a="guestSend" data-id="${g.id}">Envoyer</button>` : ''}<button class="frchat" data-a="guestDel" data-id="${g.id}" aria-label="Retirer ${esc(g.name)} de mes invités">✕</button></div>`; }).join('')}`;
}
function guestSendSheet(gid){
  const g = guests().find(x => x.id === gid); if (!g) return;
  const n = guestSessions(g.id).length, fr = NoboSocial.friends(), m = guestMatch(g), list = m ? [m, ...fr.filter(a => a.id !== m.id)] : fr;
  openSheet(`<h2>Le compte de ${esc(g.name)}</h2>
    <p class="hint lghint">${n ? `Choisis-le parmi tes amis : ${guestCount(n)} notée${n > 1 ? 's' : ''} avec toi lui ${n > 1 ? 'seront envoyées' : 'sera envoyée'}. Il ${n > 1 ? 'les' : "l'"}ajoute à son historique en un toucher. ` : ''}Dans tes séances, ${esc(g.name)} devient cet ami.</p>
    ${list.length ? `<div class="pick">${list.map(a => `<button class="pickc" data-a="guestSendGo" data-g="${g.id}" data-f="${a.id}">${avatar(a, 44)}<span><b>${esc(a.name)}</b><small>${m && a.id === m.id ? 'Même prénom : sûrement lui' : `${dot(a.max)} Max ${lvName(a.max)}`}</small></span></button>`).join('')}</div>`
      : `<div class="empty">Ajoute-le d'abord en ami avec son code.</div><button class="btn big" style="width:100%" data-a="addFriend">Ajouter un ami</button>`}`);
}
// Envoi : ses séances partent dans son compte (à accepter), puis l'invité devient cet ami dans mes séances
async function guestSend(gid, fid){
  const g = guests().find(x => x.id === gid), a = NoboSocial.account(fid); if (!g || !a || !NoboSocial.isFriend(fid)) return false;
  const done = guestSessions(g.id);
  const list = done.map(s => { const p = s.parts.find(q => q.guest === g.id); return {id:s.id, title:s.title, ...partSpan(s, p), ...(sGym(s) ? {gym:sGym(s)} : {}), part:{events:p.events, max:p.max, note:p.note || null}}; });
  if (list.length) await NoboSocial.sendTransfer(a.id, list);
  S.sessions.forEach(s => s.parts.forEach(p => {
    if (p.guest !== g.id) return;
    // Séance finie : déjà envoyée ci-dessus. Séance en cours : il recevra l'invitation habituelle
    Object.assign(p, {pid:'f:' + a.id, friend:a.id, name:a.name, av:a.avatar || p.av, color:a.color || p.color}, s.done ? {sent:Date.now()} : {});
  }));
  g.friend = a.id; save(); sendFriendParts();
  return list.length;
}
function refreshInvBanner(){
  const el = $('#invban'); if (!el || V.name !== 'session') return;
  const s = cur(); if (!s) return;
  const i = Math.min(V.tab || 0, s.parts.length - 1);
  el.outerHTML = invBanner(s, s.parts[i], i);
}
// Séances reçues : ajoutées à mon historique comme si je les avais notées, puis l'envoi est effacé
let importing = false;
async function importTransfers(list){
  const me = meP(); if (importing || !me) return;
  importing = true;
  try {
    let n = 0, last = null, relay = null; const names = new Set(), closing = [];
    list.forEach(t => ((t.data && t.data.sessions) || []).forEach(x => {
      const id = 'x' + t.from_user.slice(0, 8) + '-' + x.id;
      // Séance partagée en direct encore ouverte ici : l'envoi de l'organisateur dit qu'elle est finie (ou que je continue seul)
      const ex = S.sessions.find(s => s.id === id);
      if (ex && ex.sp && !ex.done){ closing.push([ex, x]); return; }
      if (ex || (S.tomb || {})[id] || !x.part) return;
      const gym = typeof x.gym === 'string' && x.gym.trim() ? addGym(x.gym) : null; // la salle de la séance (ajoutée à mes salles)
      // Relais : l'ami est parti, je continue. Ma séance reprend en cours ici (sauf si j'en ai déjà une, ou s'il est parti il y a
      // plus de 6 h : elle est alors rangée finie, à l'heure de son départ)
      const live = !!x.relay && !cur() && !relay && Date.now() - (x.left || 0) < 6*3600e3;
      const from = t.from_name || 'un ami';
      S.sessions.push({id, title:x.title || dayTitle(x.date), date:x.date, end:live ? null : x.end || x.left || null, done:!live, from, ...(live ? {relay:from} : {}), ...(gym ? {gym, gymN:gymName(gym)} : {}),
        parts:[{pid:me.id, name:me.name, emoji:me.emoji, av:me.av, color:me.color, max:x.part.max != null ? x.part.max : me.max,
          goal:live ? goalOf(me) : goalAt(me, x.date), gv:4, events:x.part.events || [], note:x.part.note || null, hl:[]}]});
      if (live){ S.activeId = id; relay = {id, from}; return; }
      n++; last = id; names.add(t.from_name || 'Un ami');
    }));
    if (relay){
      S.sessions.sort((a, b) => a.date - b.date); rescalePoints(); save();
      sfx.start(); vibrate([30, 40, 30]); toast(`🧗 ${relay.from} est parti : ta séance continue ici`);
      if ($('#ov')) closeSheet();
      go({name:'session', tab:0});
    }
    if (n){ S.sessions.sort((a, b) => a.date - b.date); rescalePoints(); recomputeHL(); save(); }
    closing.forEach(([ex, x]) => spClose(ex, x.end || x.left, !!x.relay));
    for (const t of list) await NoboSocial.deleteTransfer(t.id).catch(() => {});
    if (n){ sfx.friend(); toast(`📥 ${[...names].join(', ')} t'a envoyé ${n > 1 ? n + ' séances' : 'une séance'}`, () => n > 1 ? go({name:'home'}) : A.openRecap({dataset:{id:last}})); if (!$('#ov') && V.name !== 'session') render(); }
  } finally { importing = false; }
}
