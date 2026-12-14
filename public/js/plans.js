/* Nobbo · Planificateur de séances : carte de l'accueil, agenda, séance prévue, création, carte dans les conversations.
   Chargé dans l'ordre par index.html (après social.js, avant pages.js). Les données viennent de NoboSocial (plans, plan_members). */
'use strict';
const KINDS = [['bloc', 'Bloc'], ['renfo', 'Renfo'], ['mixte', 'Mixte']];
// Statut d'un invité : ✓ et ✗ en caractères simples, colorés par .pst (plus d'émoji coche verte, v196)
const PSTAT = {yes:['✓', 'Vient'], maybe:['🤔', 'Peut-être'], no:['✗', 'Ne vient pas'], pending:['⏳', 'En attente']};
const DURS = [[60, '1 h'], [90, '1 h 30'], [120, '2 h'], [150, '2 h 30'], [180, '3 h']];

/* ---------- Petits outils ---------- */
// « Aujourd'hui · 19:00 », « Demain · 18:30 », « jeu. 9 oct. · 19:00 »
function planWhen(p, withTime = true){
  const d = new Date(p.starts_at), t = d.toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
  const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(d); b.setHours(0, 0, 0, 0);
  const diff = Math.round((b - a)/864e5);
  const day = diff === 0 ? 'Aujourd’hui' : diff === 1 ? 'Demain' : diff === -1 ? 'Hier' : d.toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'});
  return withTime ? `${day} · ${t}` : day;
}
const planTitle = p => p.title || 'Séance';
const planDur = p => (DURS.find(d => d[0] === p.duration) || [0, `${Math.floor(p.duration/60)} h ${String(p.duration % 60).padStart(2, '0')}`])[1];
const planEnd = p => Date.parse(p.starts_at) + (p.duration || 90)*60000;
// On peut lancer la séance d'une heure avant le début à une heure après la fin prévue
const planLaunchable = p => !p.cancelled && Date.now() >= Date.parse(p.starts_at) - 3600e3 && Date.now() <= planEnd(p) + 3600e3;
// Passée : plus d'une heure après la fin prévue. On n'y répond plus (v193 : un ami avait dit « Je viens » à une séance d'il y a un mois
// depuis la carte de la conversation ; la base le refuse aussi, migration 51)
const planOver = p => planEnd(p) + 3600e3 <= Date.now();
const planWho = id => id === NoboSocial.uid() ? (NoboSocial.me() || {name:'Toi'}) : NoboSocial.person(id) || {name:'…'};
const planYes = p => NoboSocial.planMembers(p.id).filter(m => m.status === 'yes');
// Déjà grimpée : une séance lancée depuis ce plan (finie ou en cours), ou une séance finie commencée dans son créneau
// (de 2 h avant le début à 1 h après la fin prévue), même lancée depuis « On grimpe ? »
const planDone = p => S.sessions.some(s => s.plan === p.id || (s.done && s.date >= Date.parse(p.starts_at) - 2*3600e3 && s.date <= planEnd(p) + 3600e3));
// À venir (ou en cours), la plus proche d'abord ; une séance déjà grimpée passe dans « Passées »
const upcomingPlans = () => NoboSocial.plans().filter(p => planEnd(p) + 3600e3 > Date.now() && !planDone(p)).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
const nextPlan = () => upcomingPlans().find(p => !p.cancelled && NoboSocial.myPlanStatus(p.id) !== 'no');
const planFaces = p => { const y = planYes(p);
  return `<span class="pfaces">${y.slice(0, 4).map(m => avatar(planWho(m.user_id), 26)).join('')}${y.length > 4 ? `<b>+${y.length - 4}</b>` : ''}</span>`; };
function planCounts(p){
  const ms = NoboSocial.planMembers(p.id), n = s => ms.filter(m => m.status === s).length;
  if (ms.length === 1) return 'Rien que pour toi';
  return [n('yes') && `${n('yes')} ${n('yes') > 1 ? 'viennent' : 'vient'}`, n('maybe') && `${n('maybe')} peut-être`, n('pending') && `${n('pending')} en attente`].filter(Boolean).join(' · ');
}
// Réponse en deux temps : toucher un choix le sélectionne, « Valider » l'envoie (une seule notification à l'organisateur)
const RSVP = [['yes', 'Je viens'], ['maybe', 'Peut-être'], ['no', 'Non']];
let PLAN_PICK = {}; // choix sélectionné mais pas encore validé, par séance
const rsvpBtns = (p, small) => {
  const st = NoboSocial.myPlanStatus(p.id), pick = PLAN_PICK[p.id] || st, label = (RSVP.find(r => r[0] === pick) || [])[1];
  return `<div class="rsvp ${small ? 'sm' : ''}">${RSVP.map(([k, l]) =>
    `<button class="${pick === k ? 'on ' + k : ''}" data-a="planPick" data-id="${p.id}" data-v="${k}" aria-pressed="${pick === k}">${l}</button>`).join('')}</div>
    ${PLAN_PICK[p.id] && PLAN_PICK[p.id] !== st ? `<button class="btn rsvp-ok" data-a="planAnswer" data-id="${p.id}" data-v="${pick}">Valider : ${label}</button>` : ''}`;
};
const planOn = () => !IS_DEMO && NoboSync.user() && meP();
// À la place des boutons, sur une séance passée : la réponse donnée à l'époque
const planOverTxt = p => { const st = NoboSocial.myPlanStatus(p.id), r = (RSVP.find(x => x[0] === st) || [])[1];
  return `<p class="hint pover">Séance passée${r ? ` · ta réponse : ${r.toLowerCase()}` : st === 'pending' ? ' · pas de réponse' : ''}</p>`; };

/* ---------- Accueil : prochaine séance ---------- */
function nextPlanCard(){
  if (!planOn()) return '';
  const p = nextPlan();
  if (!p) return `<button class="planlink" data-a="planNew">${sym('📅')}<span>Planifier une séance</span>${ui('right')}</button>`;
  const st = NoboSocial.myPlanStatus(p.id), more = upcomingPlans().filter(x => !x.cancelled && x.id !== p.id).length;
  return `<section class="plancard" data-a="openPlan" data-id="${p.id}" role="button" tabindex="0">
    <div class="pc-top"><span class="pc-k">${sym('📅')} Prochaine séance</span>${more ? `<button class="pc-more" data-a="openAgenda">+${more} ${ui('right')}</button>` : ''}</div>
    <b class="pc-when">${planWhen(p)}</b><span class="pc-t">${esc(planTitle(p))}${p.gym ? ' · ' + esc(p.gym) : ''}</span>
    <div class="pc-foot">${planFaces(p)}<small>${planCounts(p)}</small></div>
    ${planLaunchable(p) && st !== 'no' ? `<button class="btn big pc-go" data-a="planLaunch" data-id="${p.id}">${ui('play')} Lancer la séance</button>` : st === 'pending' ? rsvpBtns(p, true) : ''}
  </section>`;
}

/* ---------- Agenda ---------- */
function planRow(p){
  const d = new Date(p.starts_at), st = NoboSocial.myPlanStatus(p.id);
  return `<button class="prow ${p.cancelled ? 'off' : ''}" data-a="openPlan" data-id="${p.id}">
    <span class="pdate"><b>${d.getDate()}</b><small>${d.toLocaleDateString('fr-FR', {month:'short'})}</small></span>
    <span class="pinfo"><b>${esc(planTitle(p))}</b><small>${planWhen(p)}${p.gym ? ' · ' + esc(p.gym) : ''}</small><small>${p.cancelled ? 'Annulée' : planCounts(p)}</small></span>
    ${st ? `<span class="pst ${st}" title="${PSTAT[st][1]}">${PSTAT[st][0]}</span>` : ''}</button>`;
}
function agendaView(){
  const head = `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Agenda</div>
    ${planOn() ? `<button class="icon" data-a="planNew" aria-label="Planifier une séance">${ui('plus')}</button>` : '<span class="icon ghost"></span>'}</header>`;
  if (!planOn()) return head + `<main class="pad"><div class="empty"><strong>Planifie tes séances avec tes amis.</strong>${IS_DEMO ? 'Pas d’agenda en mode démonstration.' : 'Connecte-toi et crée ton profil pour commencer.'}</div></main>`;
  const me = NoboSocial.uid(), up = upcomingPlans();
  const inv = up.filter(p => !p.cancelled && p.owner !== me && NoboSocial.myPlanStatus(p.id) === 'pending');
  const next = up.filter(p => !inv.includes(p));
  const past = NoboSocial.plans().filter(p => planEnd(p) + 3600e3 <= Date.now() || planDone(p)).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)).slice(0, 10);
  return head + `<main class="pad">
    ${inv.length ? `<h2>Invitations · ${inv.length}</h2>${inv.map(p => `<div class="pinv">${planRow(p)}${rsvpBtns(p, true)}</div>`).join('')}` : ''}
    <h2>À venir</h2>
    ${next.length ? next.map(planRow).join('') : `<div class="empty"><strong>Aucune séance prévue.</strong>Planifie la prochaine et invite tes amis : ils répondent depuis la conversation.</div>`}
    <button class="btn big" data-a="planNew" style="margin-top:6px">${sym('📅')} Planifier une séance</button>
    ${past.length ? `<h2>Passées</h2>${past.map(planRow).join('')}` : ''}
  </main>`;
}

/* ---------- Une séance prévue ---------- */
function planView(){
  const p = NoboSocial.plan(V.id);
  const head = t => `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">${t}</div>`;
  if (!p) return head('Séance prévue') + `<span class="icon ghost"></span></header><main class="pad"><div class="empty"><strong>Séance introuvable.</strong>Elle a peut-être été supprimée.</div></main>`;
  const me = NoboSocial.uid(), owner = p.owner === me, st = NoboSocial.myPlanStatus(p.id);
  const order = {yes:0, maybe:1, pending:2, no:3};
  const ms = NoboSocial.planMembers(p.id).sort((a, b) => (b.user_id === p.owner) - (a.user_id === p.owner) || order[a.status] - order[b.status]);
  const kind = (KINDS.find(k => k[0] === p.kind) || KINDS[0])[1];
  // La conversation de la séance : le groupe, sinon l'organisateur (ou, pour l'organisateur, son seul invité)
  const others = ms.filter(m => m.user_id !== me).map(m => m.user_id), solo = !others.length;
  const chat = p.group_id && NoboSocial.group(p.group_id) ? 'g:' + p.group_id : !owner && NoboSocial.account(p.owner) ? p.owner
    : owner && others.length === 1 && NoboSocial.account(others[0]) ? others[0] : null;
  calPrefetch();
  return head('Séance prévue') + `${owner && !p.cancelled ? `<button class="icon" data-a="planEdit" data-id="${p.id}" aria-label="Modifier">${sym('✎')}</button>` : '<span class="icon ghost"></span>'}</header>
  <main class="pad">
    ${p.cancelled ? '<div class="pcancel">Séance annulée</div>' : ''}
    <section class="phero2"><span class="pkind">${kind}</span><h1>${esc(planTitle(p))}</h1>
      <div class="pline">${sym('📅')} ${planWhen(p)} · ${planDur(p)}</div>
      ${p.gym ? `<div class="pline">${sym('🏔️')} ${esc(p.gym)}</div>` : ''}
      ${p.note ? `<p class="pnote">${esc(p.note)}</p>` : ''}
      <small>${solo ? 'Rien que pour toi' : 'Proposée par ' + (owner ? 'toi' : esc(planWho(p.owner).name))}</small></section>
    ${planLaunchable(p) && st !== 'no' && !planDone(p) ? `<button class="btn big" data-a="planLaunch" data-id="${p.id}">${ui('play')} Lancer la séance</button>` : ''}
    ${!owner && !p.cancelled ? `<h2>Ta réponse</h2>${planOver(p) ? planOverTxt(p) : rsvpBtns(p)}` : ''}
    ${chat ? `<button class="btn dark pgochat" data-a="openChat" data-id="${chat}">${ui('chat')} Ouvrir la conversation</button>` : ''}
    ${solo ? '' : `<h2>Participants · ${ms.length}</h2>
    <div class="pcard plist">${ms.map(m => `<div class="pmem tapwho" ${whoTap(m.user_id)}>${avatar(planWho(m.user_id), 36)}<b>${esc(planWho(m.user_id).name)}${m.user_id === p.owner ? ' <small>organise</small>' : ''}</b><span class="pst ${m.status}">${PSTAT[m.status][0]} ${PSTAT[m.status][1]}</span></div>`).join('')}</div>`}
    <div class="pacts">
      ${!p.cancelled && st !== 'no' && planEnd(p) > Date.now() ? (calOn()
        ? `<div class="pcal-ok">${sym('📅')}<span>Tes séances arrivent toutes seules dans ton calendrier.</span><button class="linkbtn" data-a="calSub">Réabonner</button></div>`
        : `<button class="btn dark" data-a="calSub">${sym('📅')} Ajouter à mon calendrier</button>`) : ''}
      ${owner && !p.cancelled && planEnd(p) > Date.now() ? `<button class="btn dark" data-a="planShift" data-id="${p.id}">${sym('⏰')} Décaler la séance</button>` : ''}
      ${owner && !p.cancelled ? `<button class="btn dark" data-a="planInvite" data-id="${p.id}">${ui('plus')} ${solo ? 'Inviter des amis' : 'Inviter d’autres amis'}</button>
        ${solo ? `<button class="btn red" data-a="planDelete" data-id="${p.id}">Supprimer la séance</button>` : `<button class="btn red" data-a="planCancel" data-id="${p.id}">Annuler la séance</button>`}` : ''}
      ${owner && p.cancelled ? `<button class="btn red" data-a="planDelete" data-id="${p.id}">Supprimer de l’agenda</button>` : ''}
    </div>
  </main>`;
}

/* ---------- Créer ou modifier ---------- */
function planForm(p){
  if (p){ const d = new Date(p.starts_at), day = new Date(d); day.setHours(0, 0, 0, 0);
    return {day:day.getTime(), time:d.toTimeString().slice(0, 5), duration:p.duration, gym:p.gym || '', kind:p.kind, title:p.title || '', note:p.note || ''}; }
  const now = new Date(), day = new Date(now); if (now.getHours() >= 17) day.setDate(now.getDate() + 1); day.setHours(0, 0, 0, 0);
  return {day:day.getTime(), time:S.planTime || '19:00', duration:90, gym:gymName(S.lastGym) || (gyms()[0] || {}).name || '', kind:'bloc', title:'', note:'', to:NoboSocial.friends().length ? 'friends' : 'me', friends:[], group:null};
}
const planStart = f => { const [h, m] = f.time.split(':').map(Number), d = new Date(f.day); d.setHours(h || 0, m || 0, 0, 0); return d; };
function planEditView(){
  const f = V.f, editing = !!V.id;
  const days = Array.from({length:21}, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; });
  const dayLbl = (d, i) => i === 0 ? 'Auj.' : i === 1 ? 'Demain' : d.toLocaleDateString('fr-FR', {weekday:'short', day:'numeric'});
  const chip = (on, a, v, l) => `<button class="gchip ${on ? 'on' : ''}" data-a="${a}" data-v="${esc(String(v))}" aria-pressed="${on}">${l}</button>`;
  const fr = NoboSocial.friends(), grs = NoboSocial.groups();
  return `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">${editing ? 'Modifier la séance' : 'Planifier une séance'}</div><span class="icon ghost"></span></header>
  <main class="pad">
    <label class="lbl">Jour</label>
    <div class="pdays">${days.map((d, i) => chip(d.getTime() === f.day, 'planDay', d.getTime(), dayLbl(d, i))).join('')}</div>
    <label class="lbl" for="ptime">Heure</label>
    <input id="ptime" class="inp ptime" type="time" value="${esc(f.time)}">
    <label class="lbl">Durée</label>
    <div class="gymchips">${DURS.map(([v, l]) => chip(f.duration === v, 'planDur', v, l)).join('')}</div>
    <label class="lbl">Salle</label>
    <div class="gymchips">${gyms().map(g => chip(f.gym === g.name, 'planGym', g.name, esc(g.name))).join('')}
      ${f.gym && !gyms().some(g => g.name === f.gym) ? chip(true, 'planGym', f.gym, esc(f.gym)) : ''}<button class="gchip add" data-a="planGymNew">${ui('plus')} Autre salle</button></div>
    <label class="lbl">Type de séance</label>
    <div class="gymchips">${KINDS.map(([k, l]) => chip(f.kind === k, 'planKind', k, l)).join('')}</div>
    <label class="lbl" for="ptitle">Titre <small>(facultatif)</small></label>
    <input id="ptitle" class="inp" maxlength="60" value="${esc(f.title)}" placeholder="${esc(dayTitle(planStart(f)))}" autocomplete="off">
    <label class="lbl" for="pnote">Note <small>(facultatif)</small></label>
    <textarea id="pnote" class="inp" rows="2" maxlength="300" placeholder="Objectif, projet à travailler, covoiturage…">${esc(f.note)}</textarea>
    ${editing ? '' : `<label class="lbl">Avec qui ?</label>
    <div class="themes ptabs">${[['me', 'Juste moi'], ['friends', 'Des amis'], ['group', 'Un groupe']].map(([k, l]) => `<button class="${f.to === k ? 'on' : ''}" data-a="planTo" data-v="${k}">${l}</button>`).join('')}</div>
    ${f.to === 'me' ? `<p class="hint">Une séance rien que pour toi : elle apparaît dans ton agenda et sur l’accueil, avec un rappel. Tu pourras toujours inviter des amis ensuite.</p>`
      : f.to === 'friends' ? (fr.length ? `<p class="hint">Chacun reçoit l’invitation dans votre conversation privée.</p><div class="pick">${fr.map(a => `<button class="pickc ${f.friends.includes(a.id) ? 'on' : ''}" data-a="planFriend" data-id="${a.id}">${avatar(a, 44)}<span><b>${esc(a.name)}</b><small>${dot(a.max)} max ${lvName(a.max)}</small></span><i class="chk">✓</i></button>`).join('')}</div>` : '<p class="hint">Ajoute d’abord des amis depuis l’onglet Amis.</p>')
      : (grs.length ? `<p class="hint">L’invitation est postée dans le groupe : tous ses membres sont invités.</p><div class="pick">${grs.map(g => `<button class="pickc ${f.group === g.id ? 'on' : ''}" data-a="planGroup" data-id="${g.id}">${groupAvatar(g, 44)}<span><b>${esc(g.name)}</b><small>${plural(NoboSocial.membersOf(g.id).length, 'membre')}</small></span><i class="chk">✓</i></button>`).join('')}</div>` : '<p class="hint">Tu n’as pas encore de groupe : crée-en un depuis l’onglet Amis.</p>')}`}
  </main>
  <div class="bar-foot pform-foot"><button class="btn big" data-a="planSave">${editing ? 'Enregistrer' : f.to === 'me' ? 'Planifier' : 'Envoyer l’invitation'}</button></div>`;
}
// Les champs texte sont gardés à chaque frappe (la page se redessine quand on touche un choix)
function planEditBind(){
  [['ptime', 'time'], ['ptitle', 'title'], ['pnote', 'note']].forEach(([id, k]) => { const el = $('#' + id); if (el) el.addEventListener('input', e => { V.f[k] = e.target.value; }); });
}

/* ---------- Décaler ---------- */
// Raccourcis (en minutes) ; « Autre moment » ouvre le formulaire complet
const SHIFTS = [[-30, '−30 min'], [30, '+30 min'], [60, '+1 h'], [120, '+2 h'], [1440, 'Le lendemain'], [10080, 'Une semaine après']];
let PLAN_SHIFT = null; // {id, to}
function planShiftSheet(){
  const p = NoboSocial.plan(PLAN_SHIFT.id); if (!p){ closeSheet(); return; }
  const base = Date.parse(p.starts_at), to = PLAN_SHIFT.to, at = t => ({starts_at:new Date(t).toISOString()});
  openSheet(`<h2>${sym('⏰')} Décaler la séance</h2>
    <p class="hint lghint">Prévue ${planWhen(p)}${p.gym ? ' · ' + esc(p.gym) : ''}</p>
    <div class="gymchips pshifts">${SHIFTS.map(([m, l]) => { const t = base + m*60000, ok = t > Date.now();
      return `<button class="gchip ${to === t ? 'on' : ''}" data-a="planShiftPick" data-v="${t}" aria-pressed="${to === t}" ${ok ? '' : 'disabled'}>${l}</button>`; }).join('')}</div>
    ${to ? `<div class="pshift-new">Nouvel horaire<b>${planWhen(at(to))}</b></div>` : ''}
    <p class="hint">Tes invités reçoivent un message dans la conversation. Leurs réponses sont gardées : chacun peut changer la sienne.</p>
    <div class="row"><button class="btn dark" data-a="planShiftOther" data-id="${p.id}">Autre moment</button><button class="btn" data-a="planShiftGo" ${to ? '' : 'disabled'}>Décaler</button></div>`);
}

/* ---------- Ajouter au calendrier ---------- */
// Abonnement à toutes mes séances prévues (adresse secrète, voir 25_calendrier.sql) : le calendrier de l'iPhone
// la relit tout seul (nouvelles séances, décalages, annulations). Sur iPhone, webcal:// ouvre directement Calendrier.
// L'adresse est gardée sur le téléphone : le lien part tout de suite du toucher (sinon iOS peut le bloquer).
const CAL_K = 'nobo.calK', CAL_ON = 'nobo.calOn';
const lsGet = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch(e){} };
const calKey = () => { const v = lsGet(CAL_K) || '', [u, k] = v.split(':'); return u === NoboSocial.uid() ? k : null; };
const calOn = () => lsGet(CAL_ON) === NoboSocial.uid();
let calLoading = false;
function calPrefetch(){
  if (calKey() || calLoading || !planOn()) return;
  calLoading = true;
  NoboSocial.calendarToken().then(k => { if (k) lsSet(CAL_K, NoboSocial.uid() + ':' + k); }).catch(() => {}).finally(() => { calLoading = false; });
}
async function calendarSubscribe(){
  let k = calKey();
  if (!k){ try { k = await NoboSocial.calendarToken(); lsSet(CAL_K, NoboSocial.uid() + ':' + k); } catch(e){ toast('📡 Pas de réseau, réessaie'); return; } }
  const url = NoboSync.fn('ics') + '?k=' + k;
  lsSet(CAL_ON, NoboSocial.uid());
  if (IS_IOS) location.href = url.replace(/^https:/, 'webcal:'); else window.open(url, '_blank');
}

/* ---------- Carte dans une conversation ---------- */
function planChatCard(p){
  const st = NoboSocial.myPlanStatus(p.id), owner = p.owner === NoboSocial.uid();
  return `<div class="pchat ${p.cancelled ? 'off' : ''}" data-a="openPlan" data-id="${p.id}" role="button">
    <span class="pc-k">${sym('📅')} ${p.cancelled ? 'Séance annulée' : 'Séance prévue'}</span>
    <b>${esc(planTitle(p))}</b><small>${planWhen(p)}${p.gym ? ' · ' + esc(p.gym) : ''}</small>
    <div class="pc-foot">${planFaces(p)}<small>${planCounts(p)}</small></div>
    ${!owner && !p.cancelled && st ? (planOver(p) ? planOverTxt(p) : rsvpBtns(p, true)) : ''}</div>`;
}

/* ---------- Inviter d'autres amis ---------- */
function planInviteSheet(id){
  const inPlan = new Set(NoboSocial.planMembers(id).map(m => m.user_id)), fr = NoboSocial.friends().filter(a => !inPlan.has(a.id));
  PLAN_INV = [];
  openSheet(`<h2>Inviter d’autres amis</h2>${fr.length ? `<p class="hint lghint">Ils reçoivent l’invitation dans votre conversation privée.</p>
    <div class="pick">${fr.map(a => `<button class="pickc" data-a="planInvPick" data-id="${a.id}">${avatar(a, 44)}<span><b>${esc(a.name)}</b></span><i class="chk">✓</i></button>`).join('')}</div>
    <div class="row"><button class="btn" data-a="planInviteGo" data-id="${id}" id="pinvgo" disabled>Inviter</button></div>` : '<p class="hint">Tous tes amis sont déjà invités.</p>'}`);
}
let PLAN_INV = [];
