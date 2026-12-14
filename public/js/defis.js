/* Nobbo · Défis entre amis et défis de groupe : carte de l'accueil, liste, un défi, création, carte dans les conversations,
   progression publiée. Chargé dans l'ordre par index.html (après plans.js, avant pages.js). Données : NoboSocial (challenges,
   challenge_members) ; règles, dépassements et résultats côté serveur : supabase/42_defis.sql. */
'use strict';
const DEFI_METRICS = [['pts', 'Points'], ['blocs', 'Blocs'], ['flash', 'Flashs'], ['renfo', 'Renfo'], ['seances', 'Séances']];
// Renfo : tout ce qui n'est ni un bloc ni un essai raté (tractions, pompes, réglette, suspensions, barre, exercices perso)
const isRenfo = e => e.k !== 'bloc' && e.k !== 'fail';
// Défi de séance : 3 h, depuis le début de ma séance en cours (la base accepte 6 h au plus)
const DEFI_SESSION_MS = 3*3600e3;
// [mode, icône, nom, comment on gagne]
const DEFI_MODES = [['course', '⚡', 'La course', 'Le plus haut à la fin gagne'], ['objectif', '🎯', 'Premier à…', 'Le premier à atteindre l’objectif gagne'],
  ['ensemble', '🤝', 'Ensemble', 'Un objectif commun : chacun y contribue']];
const DEFI_ENDS = [['session', 'Cette séance'], ['sun', 'Dimanche soir'], ['w1', '1 semaine'], ['w2', '2 semaines'], ['month', 'Fin du mois'], ['m1', '1 mois']];
const DEFI_TARGETS = {pts:[5000, 10000, 20000, 50000], blocs:[20, 50, 100, 200], flash:[5, 10, 20, 50], renfo:[300, 500, 1000, 2000], seances:[3, 5, 8, 12]};
// Défi de séance : des objectifs à la taille d'une séance
const DEFI_TARGETS_S = {pts:[1000, 1500, 2000, 3000], blocs:[10, 15, 20, 30], flash:[3, 5, 8, 10], renfo:[100, 200, 300, 500], seances:[1]};
const defiTargets = f => (f.end === 'session' ? DEFI_TARGETS_S : DEFI_TARGETS)[f.metric];
const LV_PL = ['jaunes', 'verts', 'bleus', 'violets', 'rouges', 'blancs', 'noirs'];
// Couleurs des parts de chacun dans la barre commune (mode Ensemble)
const DEFI_TEAM = ['var(--acc)', '#2BB673', '#F2B33D', '#9775FA', '#FA5252', '#339AF0', '#E8590C', '#12B886', '#BE4BDB', '#868E96', '#FAB005', '#4C6EF5'];

/* ---------- Textes (mêmes mots que la base : challenge_noun, challenge_goal, challenge_val) ---------- */
// Mesures en points (Points, Renfo) : plus aucun point affiché (v201, demande de l'utilisateur). Plus proposées à la création ;
// un défi déjà lancé continue, montré en pourcentage (de l'objectif, ou du premier dans une course), sans le nombre
const defiHid = d => d.metric === 'pts' || d.metric === 'renfo';
const defiNoun = d => d.metric === 'pts' ? 'effort' : d.metric === 'flash' ? 'flashs' : d.metric === 'seances' ? 'séances' : d.metric === 'renfo' ? 'renfo'
  : 'blocs' + (d.lv != null ? ` ${LV_PL[d.lv]} et au-dessus` : '');
const defiGoal = d => defiHid(d) ? (d.mode === 'course' ? (d.metric === 'pts' ? 'Le plus gros effort' : 'Le plus de renfo') : `${d.mode === 'objectif' ? 'Objectif' : 'Ensemble : objectif'} ${defiNoun(d)}${d.mode === 'objectif' ? ' : premier arrivé' : ''}`)
  : d.mode === 'course' ? `Le plus de ${defiNoun(d)}` : `${d.mode === 'objectif' ? 'Premier à' : 'Ensemble :'} ${fmt(d.target || 0)} ${defiNoun(d)}`;
const defiName = d => (d.title || '').trim() || defiGoal(d);
const defiVal = (d, n, rows) => defiHid(d) ? `${defiPct(d, n, rows || [])} %` : `${fmt(n)} ${{blocs:'bloc', flash:'flash', seances:'séance'}[d.metric] + (n > 1 ? 's' : '')}`;
// « 12 blocs sur 20 », ou « 60 % de l'objectif » pour une mesure en points
const defiOf = (d, n) => defiHid(d) ? `${defiPct(d, n, [])} % de l’objectif` : `${defiVal(d, n)} sur ${fmt(d.target)}`;
const defiMode = d => DEFI_MODES.find(m => m[0] === d.mode) || DEFI_MODES[0];
const defiPlace = rk => (rk === 1 ? '1re' : rk + 'e') + ' place';
const defiEndAt = d => d.reached_at ? Date.parse(d.reached_at) : Date.parse(d.ends_at);
const defiOver = d => !!(d.cancelled || d.finished || Date.parse(d.ends_at) <= Date.now());
const defiEndDay = d => new Date(d.ends_at).toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'});
const defiUntil = d => d.session ? 'cette séance' : `jusqu’au ${defiEndDay(d)}`;
function defiLeft(d){
  if (d.cancelled) return 'Arrêté';
  if (defiOver(d)) return 'Terminé';
  const ms = Date.parse(d.ends_at) - Date.now(), h = ms/3600e3;
  return h < 1 ? `encore ${Math.max(1, Math.round(ms/60000))} min` : h < 36 ? `encore ${Math.round(h)} h` : `encore ${Math.round(h/24)} j`;
}

/* ---------- Ma progression ----------
   Mes actions notées entre le début et la fin du défi, séance en cours comprise (les points, les blocs de la couleur choisie ou
   au-dessus, les flashs, ou les séances où j'ai noté quelque chose). Publiée par le téléphone après chaque save() (defiSoon). */
function defiCount(d, pick){
  const a = Date.parse(d.starts_at), b = Date.parse(d.ends_at);
  let v = 0;
  S.sessions.forEach(s => s.parts.forEach(p => {
    if (!pick(p, s)) return;
    const ev = p.events.filter(e => e.t >= a && e.t < b);
    if (!ev.length) return;
    if (d.metric === 'seances') v++;
    else if (d.metric === 'pts') v += ev.reduce((t, e) => t + (e.p || 0), 0);
    else if (d.metric === 'renfo') v += ev.filter(isRenfo).reduce((t, e) => t + (e.p || 0), 0);
    else v += ev.filter(e => e.k === 'bloc' && (d.metric === 'flash' ? e.fl : d.lv == null || e.lv >= d.lv)).length;
  }));
  return Math.min(10000000, Math.max(0, Math.round(v)));
}
const defiMine = d => { const me = meP(); return me ? defiCount(d, p => p.pid === me.id) : 0; };
// Ami dont je note les blocs sur ce téléphone (séance à plusieurs) : ses parts dans mes séances dont il a accepté l'invitation
// (sinon la base refuse). Sa progression est publiée par moi (49_defis_note_par_un_ami.sql) ; null s'il n'a rien de noté ici.
function defiNoted(d, uid){
  const a = Date.parse(d.starts_at), b = Date.parse(d.ends_at);
  const ss = S.sessions.filter(s => s.parts.some(p => p.friend === uid && p.events.some(e => e.t >= a && e.t < b))
    && (i => i && i.status === 'accepted')(NoboSocial.inviteFor(s.id, uid)));
  if (!ss.length) return null;
  return {v:defiCount(d, (p, s) => p.friend === uid && ss.includes(s)), sid:ss.reduce((x, y) => y.date > x.date ? y : x).id};
}
// La base accepte une progression jusqu'à un jour après la fin (téléphone resté sans réseau)
const defiLive = d => !d.cancelled && Date.now() >= Date.parse(d.starts_at) && Date.now() < Date.parse(d.ends_at) + 864e5 - 5*60e3;
let defiTimer = null;
const DEFI_SENT = {};
function defiSoon(ms = 8000){ if (IS_DEMO) return; clearTimeout(defiTimer); defiTimer = setTimeout(defiSync, ms); }
async function defiSync(){
  if (IS_DEMO || !NoboSync.user() || !meP()) return;
  // Suppression qu'on peut encore annuler : on attend la fermeture de la bulle
  if (UNDO) return defiSoon(2000);
  const me = NoboSocial.uid();
  for (const d of NoboSocial.challenges()){
    const ms = NoboSocial.challengeMembers(d.id), m = ms.find(x => x.user_id === me);
    if (!m || !defiLive(d)) continue;
    const v = defiMine(d);
    if (m.status === 'in' && v !== m.progress && DEFI_SENT[d.id] !== v){
      DEFI_SENT[d.id] = v;
      try { await NoboSocial.setProgress(d.id, v); } catch(e){ delete DEFI_SENT[d.id]; }
    }
    // Les amis du défi dont je note les blocs : je publie aussi leur progression
    for (const f of ms){
      if (f.user_id === me || f.status !== 'in') continue;
      const n = defiNoted(d, f.user_id), k = d.id + '|' + f.user_id;
      if (!n || n.v === (f.noted || 0) || DEFI_SENT[k] === n.v) continue;
      DEFI_SENT[k] = n.v;
      try { await NoboSocial.noteProgress(d.id, f.user_id, n.sid, n.v); } catch(e){ delete DEFI_SENT[k]; }
    }
  }
}

/* ---------- Classement ---------- */
// Participants en jeu, du premier au dernier ; ma ligne prend ma valeur du téléphone (plus fraîche que la dernière envoyée), et celle
// d'un ami dont je note les blocs aussi. Comme la base : la plus grande de sa valeur à lui et de celle notée par un ami.
function defiRows(d){
  const me = NoboSocial.uid(), live = defiLive(d), mine = NoboSocial.myChallengeStatus(d.id) === 'in' && live ? defiMine(d) : null;
  return NoboSocial.challengeMembers(d.id).filter(m => m.status === 'in')
    .map(m => {
      if (m.user_id === me) return {...m, progress:mine != null ? Math.max(mine, m.noted || 0) : m.progress};
      const n = live ? defiNoted(d, m.user_id) : null;
      return n ? {...m, progress:Math.max(m.progress, n.v)} : m;
    })
    .sort((x, y) => y.progress - x.progress || Date.parse(x.updated_at || 0) - Date.parse(y.updated_at || 0));
}
const defiRank = (rows, id) => { const r = rows.find(x => x.user_id === id); return r ? 1 + rows.filter(x => x.progress > r.progress).length : 0; };
const defiTotal = rows => rows.reduce((t, r) => t + r.progress, 0);
// Remplissage d'une barre : face au premier (course), à l'objectif (premier à…, ensemble)
const defiPct = (d, v, rows) => Math.min(100, Math.round(100*v/Math.max(1, d.mode === 'course' ? (rows[0] || {}).progress || 0 : d.target || 1)));
// Résultat d'un défi fini, vu par moi (texte brut : esc() à l'affichage)
function defiResult(d){
  const rows = defiRows(d), me = NoboSocial.uid(), rk = defiRank(rows, me), top = rows[0];
  if (d.mode === 'ensemble') return d.reached_at ? 'Réussi ensemble !' : `Objectif pas atteint : ${defiOf(d, defiTotal(rows))}`;
  if (d.mode === 'objectif' && d.winner) return d.winner === me ? 'Tu as gagné !' : `${planWho(d.winner).name} a gagné`;
  if (!top || !top.progress) return 'Personne n’a marqué';
  if (d.mode === 'objectif') return `Objectif pas atteint${rk ? ' · ' + defiPlace(rk) : ''}`;
  if (rk === 1) return rows.filter(r => r.progress === top.progress).length > 1 ? 'Ex aequo en tête !' : 'Tu as gagné !';
  return `${rk ? defiPlace(rk) + ' · ' : ''}${planWho(top.user_id).name} gagne`;
}
const defiWon = d => d.mode === 'ensemble' ? !!d.reached_at : d.mode === 'objectif' ? d.winner === NoboSocial.uid()
  : (() => { const rows = defiRows(d); return !!rows.length && rows[0].progress > 0 && defiRank(rows, NoboSocial.uid()) === 1; })();
// Ma situation en une ligne (accueil, liste ; texte brut)
function defiLine(d){
  const st = NoboSocial.myChallengeStatus(d.id), rows = defiRows(d), me = NoboSocial.uid();
  if (d.cancelled) return 'Défi arrêté';
  if (defiOver(d)) return defiResult(d);
  if (st === 'pending') return `${planWho(d.owner).name} te lance le défi · ${defiLeft(d)}`;
  if (d.mode === 'ensemble') return `${defiOf(d, defiTotal(rows))} à vous tous · ${defiLeft(d)}`;
  const mine = (rows.find(r => r.user_id === me) || {progress:0}).progress;
  if (d.mode === 'objectif') return `${defiOf(d, mine)} · ${defiLeft(d)}`;
  return `${defiPlace(defiRank(rows, me))} sur ${rows.length} · ${defiVal(d, mine, rows)} · ${defiLeft(d)}`;
}
const defiFaces = d => { const y = NoboSocial.challengeMembers(d.id).filter(m => m.status === 'in');
  return `<span class="pfaces">${y.slice(0, 4).map(m => avatar(planWho(m.user_id), 26)).join('')}${y.length > 4 ? `<b>+${y.length - 4}</b>` : ''}</span>`; };
const defiSt = d => NoboSocial.myChallengeStatus(d.id);
// Mes défis : en cours (ou invitation), puis finis depuis moins de 30 jours
const myDefis = () => NoboSocial.challenges().filter(d => ['in', 'pending'].includes(defiSt(d)) || d.owner === NoboSocial.uid());

/* ---------- Accueil ---------- */
function defiMini(d){
  const st = defiSt(d), rows = defiRows(d), me = NoboSocial.uid(), over = defiOver(d);
  const v = d.mode === 'ensemble' ? defiTotal(rows) : (rows.find(r => r.user_id === me) || {progress:0}).progress;
  const [, ic] = defiMode(d), won = over && !d.cancelled && defiWon(d);
  return `<button class="dmini ${st === 'pending' && !over ? 'new' : ''} ${over ? 'over' : ''} ${won ? 'won' : ''}" data-a="openDefi" data-id="${d.id}">
    <span class="dm-ico">${sym(won ? '🏆' : ic)}</span>
    <span class="dm-t"><b>${esc(defiName(d))}</b><small>${esc(defiLine(d))}</small>${st === 'in' && !d.cancelled ? `<i class="dbar"><i style="width:${defiPct(d, v, rows)}%"></i></i>` : ''}</span>
    ${st === 'pending' && !over ? '<span class="dm-new">Nouveau</span>' : ui('right')}</button>`;
}
function defisCard(){
  if (!planOn()) return '';
  const now = Date.now(), all = myDefis().filter(d => !d.cancelled);
  const live = all.filter(d => !defiOver(d)).sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
  // Un défi fini reste deux jours sur l'accueil (le résultat, le plus récent seulement) : après les invitations, avant les défis en cours
  const done = all.filter(d => defiOver(d) && defiSt(d) === 'in' && now - defiEndAt(d) < 2*864e5).sort((a, b) => defiEndAt(b) - defiEndAt(a));
  const list = [...live.filter(d => defiSt(d) === 'pending'), ...done.slice(0, 1), ...live.filter(d => defiSt(d) !== 'pending'), ...done.slice(1)];
  if (!list.length) return NoboSocial.friends().length ? `<button class="planlink" data-a="defiNew">${sym('🏆')}<span>Lancer un défi à tes amis</span>${ui('right')}</button>` : '';
  return `<section class="defis-home"><div class="section-heading"><h2>Défis</h2><button class="text-action" data-a="openDefis">${list.length > 3 ? `Tout voir (${list.length})` : 'Tout voir'}</button></div>
    ${list.slice(0, 3).map(defiMini).join('')}</section>`;
}

/* ---------- Liste ---------- */
function defisView(){
  const head = `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Défis</div>
    ${planOn() ? `<button class="icon" data-a="defiNew" aria-label="Lancer un défi">${ui('plus')}</button>` : '<span class="icon ghost"></span>'}</header>`;
  if (!planOn()) return head + `<main class="pad"><div class="empty"><strong>Lance des défis à tes amis.</strong>${IS_DEMO ? 'Pas de défis en mode démonstration.' : 'Connecte-toi et crée ton profil pour commencer.'}</div></main>`;
  return head + `<main class="pad">${defisBody()}</main>`;
}
const defisWaiting = () => planOn() ? myDefis().filter(d => !d.cancelled && !defiOver(d) && defiSt(d) === 'pending').length : 0;
const defisJustDone = () => planOn() && myDefis().some(d => !d.cancelled && defiOver(d) && defiSt(d) === 'in' && Date.now() - defiEndAt(d) < 2*864e5);
function defisBody(){
  if (!planOn()) return '<div class="empty"><strong>Lance des défis à tes amis.</strong>Connecte-toi et crée ton profil pour commencer.</div>';
  const all = myDefis(), inv = all.filter(d => !defiOver(d) && defiSt(d) === 'pending');
  const live = all.filter(d => !defiOver(d) && !inv.includes(d)).sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
  const past = all.filter(defiOver).sort((a, b) => defiEndAt(b) - defiEndAt(a)).slice(0, 15);
  return `
    ${inv.length ? `<h2>Invitations · ${inv.length}</h2>${inv.map(d => `<div class="pinv">${defiMini(d)}${defiAnsBtns(d)}</div>`).join('')}` : ''}
    <h2>En cours</h2>
    ${live.length ? live.map(defiMini).join('') : `<div class="empty"><strong>Aucun défi en cours.</strong>La course aux blocs de la semaine, le premier à 20 blocs violets, ou un objectif commun pour toute la bande.</div>`}
    <button class="btn big" data-a="defiNew" style="margin-top:6px">${sym('🏆')} Lancer un défi</button>
    ${past.length ? `<h2>Terminés</h2>${past.map(defiMini).join('')}` : ''}`;
}
const defiAnsBtns = (d, small = true) => `<div class="dans ${small ? 'sm' : ''}"><button class="btn" data-a="defiAnswer" data-id="${d.id}" data-v="in">Je relève le défi</button>
  <button class="btn dark" data-a="defiAnswer" data-id="${d.id}" data-v="out">Non merci</button></div>`;

/* ---------- Un défi ---------- */
function defiView(){
  const d = NoboSocial.challenge(V.id);
  const head = `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Défi</div><span class="icon ghost"></span></header>`;
  if (!d) return head + `<main class="pad"><div class="empty"><strong>Défi introuvable.</strong>Il a peut-être été supprimé.</div></main>`;
  const me = NoboSocial.uid(), owner = d.owner === me, st = defiSt(d), over = defiOver(d), rows = defiRows(d), [, ic, mname, mhow] = defiMode(d);
  const ms = NoboSocial.challengeMembers(d.id), wait = ms.filter(m => m.status === 'pending'), out = ms.filter(m => m.status === 'out');
  const names = l => l.map(m => esc(planWho(m.user_id).name)).join(', ');
  const g = d.group_id && NoboSocial.group(d.group_id);
  // La conversation du défi : le groupe, sinon l'organisateur (ou, pour l'organisateur, son seul invité)
  const others = ms.filter(m => m.user_id !== me).map(m => m.user_id);
  const chat = g ? 'g:' + d.group_id : !owner && NoboSocial.account(d.owner) ? d.owner : owner && others.length === 1 && NoboSocial.account(others[0]) ? others[0] : null;
  const won = over && !d.cancelled && st === 'in' && defiWon(d), tot = defiTotal(rows);
  const row = (r, i) => { const w = planWho(r.user_id), rk = d.mode === 'ensemble' ? 0 : defiRank(rows, r.user_id);
    return `<div class="drow ${r.user_id === me ? 'me' : ''} tapwho" ${whoTap(r.user_id)}>${d.mode === 'ensemble' ? `<span class="drk ens" style="background:${DEFI_TEAM[i % DEFI_TEAM.length]}"></span>` : `<span class="drk r${rk}">${rk}</span>`}
      ${avatar(w, 36)}<span class="dr-t"><b>${esc(w.name)}${r.user_id === me ? ' <small>toi</small>' : ''}</b><i class="dbar"><i style="width:${defiPct(d, r.progress, rows)}%${d.mode === 'ensemble' ? ';background:' + DEFI_TEAM[i % DEFI_TEAM.length] : ''}"></i></i></span>
      <b class="dr-v">${defiVal(d, r.progress, rows)}</b></div>`; };
  return head + `<main class="pad">
    ${d.cancelled ? '<div class="pcancel">Défi arrêté</div>' : ''}
    <section class="phero2 dhero"><span class="pkind">${sym(ic)} ${mname}</span><h1>${esc(defiName(d))}</h1>
      ${(d.title || '').trim() ? `<div class="pline">${sym('🎯')} ${esc(defiGoal(d))}</div>` : ''}
      <div class="pline">${sym('⏳')} ${over ? `Fini · ${defiEndDay(d)}` : `${defiLeft(d)} · ${defiUntil(d)}`}</div>
      ${g ? `<div class="pline">${ui('users')} ${esc(g.name)}</div>` : ''}
      <small>${mhow} · lancé par ${owner ? 'toi' : esc(planWho(d.owner).name)}</small></section>
    ${over && !d.cancelled ? `<div class="dresult ${won ? 'won' : ''}">${sym(won ? '🏆' : '🏁')}<b>${esc(defiResult(d))}</b></div>` : ''}
    ${st === 'pending' && !over ? `<p class="hint">${esc(planWho(d.owner).name)} te lance ce défi. Tes blocs comptent depuis son lancement, même ceux d’avant ta réponse.</p>${defiAnsBtns(d, false)}` : ''}
    ${d.mode === 'ensemble' ? `<div class="dteam"><div class="dteam-top">${defiHid(d) ? `<b>${defiPct(d, tot, rows)} %</b><small>de l’objectif</small>` : `<b>${fmt(tot)}</b><small>sur ${defiVal(d, d.target)}</small><em>${Math.min(100, Math.round(100*tot/Math.max(1, d.target)))} %</em>`}</div>
      <div class="dbar big">${rows.map((r, i) => `<i style="width:${Math.min(100, 100*r.progress/Math.max(1, d.target))}%;background:${DEFI_TEAM[i % DEFI_TEAM.length]}"></i>`).join('')}</div></div>` : ''}
    <h2>${d.mode === 'ensemble' ? 'Qui a fait quoi' : 'Classement'}${d.mode === 'objectif' && !defiHid(d) ? ` <small class="dgoal">objectif ${defiVal(d, d.target)}</small>` : ''}</h2>
    <div class="pcard dlist">${rows.length ? rows.map(row).join('') : '<p class="hint">Personne n’a encore relevé le défi.</p>'}</div>
    ${wait.length ? `<p class="hint">${sym('⏳')} En attente : ${names(wait)}</p>` : ''}
    ${out.length ? `<p class="hint">Passent leur tour : ${names(out)}</p>` : ''}
    ${st === 'in' && !over ? `<p class="hint">Ta progression se met à jour toute seule après chaque bloc noté.</p>` : ''}
    <div class="pacts">
      ${chat ? `<button class="btn dark pgochat" data-a="openChat" data-id="${chat}">${ui('chat')} Ouvrir la conversation</button>` : ''}
      ${over && (st === 'in' || owner) ? `<button class="btn" data-a="defiAgain" data-id="${d.id}">${sym('🔁')} La revanche</button>` : ''}
      ${st === 'in' && !owner && !over ? `<button class="btn dark" data-a="defiLeave" data-id="${d.id}">Quitter le défi</button>` : ''}
      ${owner && !over && d.session ? `<button class="btn" data-a="defiEndNow" data-id="${d.id}">${sym('🏁')} Terminer le défi maintenant</button>` : ''}
      ${owner && !over ? `<button class="btn red" data-a="defiCancel" data-id="${d.id}">Arrêter le défi</button>` : ''}
      ${owner && over ? `<button class="btn red" data-a="defiDelete" data-id="${d.id}">Supprimer le défi</button>` : ''}
    </div>
  </main>`;
}

/* ---------- Lancer un défi ---------- */
// Fin choisie, à 23 h 59 : dimanche (le suivant si on est dimanche soir), dans 1 ou 2 semaines, fin du mois (le suivant s'il reste
// moins de 2 jours), dans un mois
function defiEnds(k, now = new Date()){
  const d = new Date(now);
  if (k === 'session') return new Date(now.getTime() + DEFI_SESSION_MS);
  if (k === 'sun'){ const add = (7 - d.getDay()) % 7; d.setDate(d.getDate() + (add === 0 && now.getHours() >= 18 ? 7 : add)); }
  else if (k === 'w1') d.setDate(d.getDate() + 7);
  else if (k === 'w2') d.setDate(d.getDate() + 14);
  else if (k === 'month'){ d.setMonth(d.getMonth() + 1, 0); if (d.getDate() - now.getDate() < 2) d.setMonth(d.getMonth() + 2, 0); }
  else d.setMonth(d.getMonth() + 1);
  d.setHours(23, 59, 0, 0);
  return d;
}
// Formulaire vide, ou rempli comme un défi fini (la revanche : mêmes règles, même durée, mêmes personnes)
function defiForm(from){
  // v190 : plus de nouveau défi aux points (points cachés) ; ceux en cours continuent tels quels
  const f = {metric:'blocs', lv:null, mode:'course', target:null, end:'sun', title:'', to:'friends', friends:[], group:null};
  if (!from) return f;
  const days = (Date.parse(from.ends_at) - Date.parse(from.starts_at))/864e5;
  Object.assign(f, {metric:from.metric, lv:from.lv, mode:from.mode, target:from.target, title:from.title || '', end:from.session ? 'session' : days < 6.5 ? 'sun' : days <= 8 ? 'w1' : days <= 15 ? 'w2' : 'm1'});
  // Revanche d'un défi en points ou en renfo : en blocs (ces mesures ne sont plus proposées, v201)
  if (defiHid(f)) Object.assign(f, {metric:'blocs', lv:null, target:null});
  if (from.group_id && NoboSocial.group(from.group_id)){ f.to = 'group'; f.group = from.group_id; }
  else f.friends = NoboSocial.challengeMembers(from.id).map(m => m.user_id).filter(id => id !== NoboSocial.uid() && NoboSocial.isFriend(id));
  return f;
}
function defiEditView(){
  const f = V.f, chip = (on, a, v, l) => `<button class="gchip ${on ? 'on' : ''}" data-a="${a}" data-v="${esc(String(v))}" aria-pressed="${on}">${l}</button>`;
  const fr = NoboSocial.friends(), grs = NoboSocial.groups(), end = defiEnds(f.end);
  return `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Lancer un défi</div><span class="icon ghost"></span></header>
  <main class="pad">
    <label class="lbl">On compte</label>
    <div class="gymchips">${DEFI_METRICS.filter(([k]) => !defiHid({metric:k})).map(([k, l]) => chip(f.metric === k, 'defiMetric', k, l)).join('')}</div>
    <p class="hint">${f.metric === 'pts' ? 'Les points tiennent compte du niveau de chacun : tout le monde peut gagner.' : f.metric === 'blocs' ? 'Chaque bloc réussi compte pour un, quel que soit le niveau.' : f.metric === 'flash' ? 'Les blocs réussis du premier coup.' : f.metric === 'renfo' ? 'Les points de tractions, pompes, réglette, suspensions et de tes exercices.' : 'Les séances où tu notes au moins une action.'}</p>
    ${f.metric === 'blocs' ? `<label class="lbl">Couleur</label><div class="gymchips">${chip(f.lv == null, 'defiLv', '', 'Toutes')}${LEVELS.map((L, lv) => chip(f.lv === lv, 'defiLv', lv, `${dot(lv)} ${L.name} et +`)).join('')}</div>` : ''}
    <label class="lbl">Qui gagne ?</label>
    <div class="dmodes">${DEFI_MODES.map(([k, ic, n, how]) => `<button class="dmode ${f.mode === k ? 'on' : ''}" data-a="defiMode" data-v="${k}" aria-pressed="${f.mode === k}">${sym(ic)}<b>${n}</b><small>${how}</small></button>`).join('')}</div>
    ${f.mode !== 'course' ? `<label class="lbl" for="dtarget">${f.mode === 'ensemble' ? 'Objectif commun' : 'Objectif'} <small>(${defiNoun(f)})</small></label>
      <div class="gymchips">${defiTargets(f).map(n => chip(f.target === n, 'defiTarget', n, fmt(n))).join('')}</div>
      <input id="dtarget" class="inp dnum" type="number" inputmode="numeric" min="1" max="10000000" value="${f.target || ''}" placeholder="Autre nombre">` : ''}
    <label class="lbl">Jusqu’à</label>
    <div class="gymchips">${DEFI_ENDS.map(([k, l]) => chip(f.end === k, 'defiEnd', k, l)).join('')}</div>
    <p class="hint">${f.end === 'session' ? (defiLiveSession() ? 'Ce que tu as noté depuis le début de ta séance compte. ' : 'Ce qui est noté à partir de maintenant compte. ') + 'Le défi dure 3 h au plus : termine-le quand vous partez.'
      : `Fin ${end.toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'})} à minuit. Ce qui est noté à partir de maintenant compte.`}</p>
    <label class="lbl" for="dtitle">Nom du défi <small>(facultatif)</small></label>
    <input id="dtitle" class="inp" maxlength="60" value="${esc(f.title)}" placeholder="${esc(defiGoal({...f, target:f.target || defiTargets(f)[0]}))}" autocomplete="off">
    <label class="lbl">Avec</label>
    <div class="themes ptabs">${[['friends', 'Des amis'], ['group', 'Un groupe']].map(([k, l]) => `<button class="${f.to === k ? 'on' : ''}" data-a="defiTo" data-v="${k}">${l}</button>`).join('')}</div>
    ${f.to === 'friends' ? (fr.length ? `<p class="hint">Chacun reçoit le défi dans votre conversation privée.</p><div class="pick">${fr.map(a => `<button class="pickc ${f.friends.includes(a.id) ? 'on' : ''}" data-a="defiFriend" data-id="${a.id}">${avatar(a, 44)}<span><b>${esc(a.name)}</b><small>${dot(a.max)} max ${lvName(a.max)}</small></span><i class="chk">✓</i></button>`).join('')}</div>` : '<p class="hint">Ajoute d’abord des amis depuis l’onglet Amis.</p>')
      : (grs.length ? `<p class="hint">Le défi est posté dans le groupe : tous ses membres sont invités.</p><div class="pick">${grs.map(g => `<button class="pickc ${f.group === g.id ? 'on' : ''}" data-a="defiGroup" data-id="${g.id}">${groupAvatar(g, 44)}<span><b>${esc(g.name)}</b><small>${plural(NoboSocial.membersOf(g.id).length, 'membre')}</small></span><i class="chk">✓</i></button>`).join('')}</div>` : '<p class="hint">Tu n’as pas encore de groupe : crée-en un depuis l’onglet Amis.</p>')}
  </main>
  <div class="bar-foot pform-foot"><button class="btn big" data-a="defiSave">${sym('🏆')} Lancer le défi</button></div>`;
}
// Les champs texte sont gardés à chaque frappe (la page se redessine quand on touche un choix)
function defiEditBind(){
  const t = $('#dtitle'), n = $('#dtarget');
  if (t) t.addEventListener('input', e => { V.f.title = e.target.value; });
  if (n) n.addEventListener('input', e => { const v = Math.round(+e.target.value); V.f.target = v > 0 ? Math.min(10000000, v) : null; });
}

// Ma séance en cours (pas une séance terminée qu'on modifie) : un défi de séance compte depuis son début
const defiLiveSession = () => { const s = cur(); return s && !s.editing && Date.now() - s.date < 6*3600e3 ? s : null; };
// Fin de ma séance : si j'ai lancé un défi de séance encore en cours, on propose de le terminer (ma progression part d'abord)
function defiSessionEnd(){
  if (IS_DEMO || !planOn()) return;
  const d = NoboSocial.challenges().find(x => x.session && x.owner === NoboSocial.uid() && !defiOver(x));
  if (!d) return;
  defiSync();
  setTimeout(() => toast(`🏁 Terminer aussi le défi « ${defiName(d)} » ?`, () => A.defiEndNow({dataset:{id:d.id}})), 2500);
}

/* ---------- Carte dans une conversation ---------- */
function defiChatCard(d){
  const st = defiSt(d), over = defiOver(d), n = NoboSocial.challengeMembers(d.id).filter(m => m.status === 'in').length;
  return `<div class="pchat dchat ${d.cancelled ? 'off' : ''}" data-a="openDefi" data-id="${d.id}" role="button">
    <span class="pc-k">${sym('🏆')} ${d.cancelled ? 'Défi arrêté' : over ? 'Défi terminé' : 'Défi'}</span>
    <b>${esc(defiName(d))}</b><small>${(d.title || '').trim() ? esc(defiGoal(d)) + ' · ' : ''}${over ? defiEndDay(d) : defiLeft(d)}</small>
    <div class="pc-foot">${defiFaces(d)}<small>${n > 1 ? n + ' dans la course' : n ? '1 dans la course' : ''}</small></div>
    ${st === 'pending' && !over ? defiAnsBtns(d) : st === 'in' && !d.cancelled ? `<small class="dchat-me">${esc(defiLine(d))}</small>` : ''}</div>`;
}
