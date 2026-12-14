/* ---------- Communauté (v190, migration 50) ----------
   Onglet de la barre (à la place de Progrès, parti dans le profil). Les salles d'escalade ont une page partagée (community_gyms) :
   fiche (ville, présentation, horaires par jour, site, logo g/<salle> dans le seau photos), abonnés (gym_follows, seulement leur
   nombre est public), publications (gym_posts : annonces « news » et évènements « event » datés). Une salle est créée par un admin,
   qui désigne ses gérants par code ami (rpc/gym_manager_set) ; gérants et admins tiennent la page et publient. Chaque publication
   prévient les abonnés (fonction push, type « salles »).
   v194 (migration 52) : Mes salles en grandes icônes ; Agenda = affiches des évènements (e/<publication>), mes salles puis les salles
   de la même ville (case à décocher) ; onglet Groupes (groupes publics : rpc/groups_public, group_join, group_create_public) ; la
   loupe du bandeau ouvre la recherche (personnes par prénom rpc/people_search, salles, groupes) ; réseaux de la salle (socials).
   Tout texte venu du serveur passe par esc() ; le site n'est accepté qu'en https:// (règle de la base, revérifiée ici). */
const COM = {gyms:[], follows:new Set(), mine:new Set(), counts:{}, posts:[], byGym:{}, logos:{}, posters:{}, near:[], groups:null, groupsAt:0, at:0, busy:null};
const comOn = () => !IS_DEMO && !!NoboSync.user();
const comUid = () => (NoboSync.user() || {}).id;
const comGym = id => COM.gyms.find(g => g.id === id) || null;
const comManager = id => isAdmin() || COM.mine.has(id);
const GYM_DAYS = [['lun', 'Lundi'], ['mar', 'Mardi'], ['mer', 'Mercredi'], ['jeu', 'Jeudi'], ['ven', 'Vendredi'], ['sam', 'Samedi'], ['dim', 'Dimanche']];
const GPOST_COLS = 'id,gym_id,kind,title,body,starts_at,ends_at,place,created_at,poster';
// Réseaux d'une salle (v194) : la base n'accepte qu'un lien https vers le bon site (socials_ok) ; revérifié ici avant affichage.
// Icônes dessinées ici, simples et au trait (pas les logos officiels).
const SOCIALS = [['instagram', 'Instagram', /^https:\/\/([a-z0-9-]+\.)*instagram\.com(\/[^\s<>"]*)?$/i, '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'],
  ['facebook', 'Facebook', /^https:\/\/([a-z0-9-]+\.)*(facebook\.com|fb\.com)(\/[^\s<>"]*)?$/i, '<path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H7v3.5h2V21h3.5v-8.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z"/>'],
  ['x', 'X', /^https:\/\/([a-z0-9-]+\.)*(x\.com|twitter\.com)(\/[^\s<>"]*)?$/i, '<path d="M4 4l16 16M20 4L4 20"/>'],
  ['tiktok', 'TikTok', /^https:\/\/([a-z0-9-]+\.)*tiktok\.com(\/[^\s<>"]*)?$/i, '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.5 2.3 4 5 4"/>'],
  ['youtube', 'YouTube', /^https:\/\/([a-z0-9-]+\.)*(youtube\.com|youtu\.be)(\/[^\s<>"]*)?$/i, '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/>']];
const comSocials = j => { const o = {}; if (j && typeof j === 'object') SOCIALS.forEach(([k, , re]) => { if (typeof j[k] === 'string' && j[k].length <= 200 && re.test(j[k])) o[k] = j[k]; }); return o; };
const socialIcon = svg => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg}</svg>`;
// Salles autour (agenda) : celles de la même ville que mes salles ; case à décocher, retenue sur ce téléphone
const comNearOn = () => { try { return localStorage.getItem('nobo.comnear') !== '0'; } catch(e){ return true; } };
const comSite = u => /^https:\/\/[^\s<>"]+$/.test(String(u || '')) ? u : '';
const comTxt = (t, n) => String(t == null ? '' : t).slice(0, n);
// Publication venue du serveur : seulement les champs attendus, bornés
const comPost = p => ({id:String(p.id), gym_id:String(p.gym_id), kind:p.kind === 'event' ? 'event' : 'news', title:comTxt(p.title, 100), body:comTxt(p.body, 2000),
  starts_at:p.starts_at || null, ends_at:p.ends_at || null, place:comTxt(p.place, 100), created_at:p.created_at || '', poster:!!p.poster});
const comGymRow = g => ({id:String(g.id), name:comTxt(g.name, 60), city:comTxt(g.city, 40), about:comTxt(g.about, 1000),
  hours:g.hours && typeof g.hours === 'object' ? g.hours : {}, site:comSite(g.site), logo:!!g.logo, socials:comSocials(g.socials), updated_at:g.updated_at || ''});

// Relecture : les salles, mes abonnements, ce que je gère, les nombres d'abonnés, puis les publications de mes salles
async function comLoad(force){
  if (!comOn()) return;
  if (COM.busy) return COM.busy;
  if (!force && Date.now() - COM.at < 60e3) return;
  const R = NoboSync.rest, me = comUid();
  COM.busy = (async () => {
    try {
      const [gyms, fol, man, counts] = await Promise.all([
        R('GET', 'community_gyms?select=id,name,city,about,hours,site,logo,socials,updated_at&order=name&limit=500'),
        R('GET', `gym_follows?select=gym_id&user_id=eq.${me}`),
        R('GET', `gym_managers?select=gym_id&user_id=eq.${me}`).catch(() => []),
        R('POST', 'rpc/gym_counts', {}).catch(() => [])]);
      COM.gyms = (gyms || []).map(comGymRow);
      COM.follows = new Set((fol || []).map(f => String(f.gym_id)));
      COM.mine = new Set((man || []).map(f => String(f.gym_id)));
      COM.counts = {}; (counts || []).forEach(c => { COM.counts[c.gym_id] = +c.n || 0; });
      const ids = [...new Set([...COM.follows, ...COM.mine])].filter(id => comGym(id));
      // Salles autour : même ville qu'une de mes salles (les salles n'ont pas encore de position)
      const cities = new Set(COM.gyms.filter(g => COM.follows.has(g.id) && g.city).map(g => normName(g.city)));
      COM.near = comNearOn() ? COM.gyms.filter(g => !COM.follows.has(g.id) && g.city && cities.has(normName(g.city))).map(g => g.id) : [];
      if (ids.length){
        const inn = ids.join(','), since = new Date(Date.now() - 6*3600e3).toISOString();
        const [recent, events, near] = await Promise.all([
          R('GET', `gym_posts?select=${GPOST_COLS}&gym_id=in.(${inn})&order=created_at.desc&limit=100`),
          R('GET', `gym_posts?select=${GPOST_COLS}&gym_id=in.(${inn})&kind=eq.event&starts_at=gt.${since}&order=starts_at&limit=100`),
          COM.near.length ? R('GET', `gym_posts?select=${GPOST_COLS}&gym_id=in.(${COM.near.join(',')})&kind=eq.event&starts_at=gt.${since}&order=starts_at&limit=60`) : []]);
        const m = new Map(); [...(recent || []), ...(events || []), ...(near || [])].forEach(p => m.set(String(p.id), comPost(p)));
        COM.posts = [...m.values()];
      } else COM.posts = [];
      COM.at = Date.now();
      COM.gyms.filter(g => g.logo).forEach(g => comLogo(g.id));
    } catch(e){ if (!e.offline && e.status !== 401) NoboErrors.report(e, 'communauté'); }
    finally { COM.busy = null; }
  })();
  return COM.busy;
}
// Publications d'une salle (sa page), même sans y être abonné
async function comLoadGym(id){
  if (!comOn() || !id) return;
  const since = new Date(Date.now() - 6*3600e3).toISOString();
  try {
    const [recent, events] = await Promise.all([
      NoboSync.rest('GET', `gym_posts?select=${GPOST_COLS}&gym_id=eq.${id}&order=created_at.desc&limit=50`),
      NoboSync.rest('GET', `gym_posts?select=${GPOST_COLS}&gym_id=eq.${id}&kind=eq.event&starts_at=gt.${since}&order=starts_at&limit=50`)]);
    const m = new Map(); [...(recent || []), ...(events || [])].forEach(p => m.set(String(p.id), comPost(p)));
    COM.byGym[id] = [...m.values()];
  } catch(e){ COM.byGym[id] = COM.byGym[id] || []; }
}
// Logo : seau photos g/<salle>, gardé en mémoire ; redessine les pages de la communauté quand il arrive
function comLogo(id){
  if (id in COM.logos) return;
  COM.logos[id] = null;
  NoboSync.file('GET', 'g/' + id).then(d => { if (d){ COM.logos[id] = d; if (['commu', 'gym'].includes(V.name) && !$('#ov')) render(); } }).catch(() => {});
}
function comPoster(id){
  if (id in COM.posters) return;
  COM.posters[id] = null;
  NoboSync.file('GET', 'e/' + id).then(d => { if (!d) return; COM.posters[id] = d;
    document.querySelectorAll('[data-poster="' + CSS.escape(id) + '"]').forEach(im => { im.src = d; im.classList.add('on'); }); }).catch(() => {});
}
const posterImg = (p, cls) => { if (!p.poster) return ''; comPoster(p.id); return `<img class="${cls}${COM.posters[p.id] ? ' on' : ''}" data-poster="${esc(p.id)}" src="${COM.posters[p.id] || BLANK}" alt="Affiche">`; };
const comInitials = n => esc(String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase());
const gymBadge = (g, size = 44) => `<span class="gymlogo" style="width:${size}px;height:${size}px">${COM.logos[g.id] ? `<img src="${COM.logos[g.id]}" alt="">` : `<b>${comInitials(g.name)}</b>`}</span>`;

// Dates : « Aujourd'hui », « Demain », puis le jour et la date
function comDay(ts){
  const d = new Date(ts); d.setHours(0, 0, 0, 0); const t = new Date(); t.setHours(0, 0, 0, 0);
  const n = Math.round((d - t)/864e5);
  if (n === 0) return 'Aujourd’hui';
  if (n === 1) return 'Demain';
  if (n === -1) return 'Hier';
  const s = new Date(ts).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'});
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const comHour = ts => new Date(ts).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'}).replace(':', ' h ');
function comWhen(p){
  if (p.kind !== 'event' || !p.starts_at) return '';
  const a = Date.parse(p.starts_at), b = p.ends_at ? Date.parse(p.ends_at) : 0;
  return `${comDay(a)} · ${comHour(a)}${b ? (new Date(a).toDateString() === new Date(b).toDateString() ? ` → ${comHour(b)}` : ` → ${comDay(b)} ${comHour(b)}`) : ''}`;
}
const comAgo = ts => { const m = Math.max(0, Math.round((Date.now() - Date.parse(ts))/60e3)); return m < 60 ? `il y a ${Math.max(1, m)} min` : m < 1440 ? `il y a ${Math.round(m/60)} h` : comDay(Date.parse(ts)); };
const comBody = t => esc(t).replace(/\n/g, '<br>');

// Une publication : la salle, le type, le titre, le texte ; l'évènement avec sa date et son lieu
function gpostHTML(p, withGym = true){
  const g = comGym(p.gym_id) || {id:p.gym_id, name:'Salle'};
  return `<article class="gpost${p.kind === 'event' ? ' ev' : ''}">
    ${withGym ? `<button class="gphead" data-a="gymOpen" data-id="${esc(g.id)}">${gymBadge(g, 36)}<span><b>${esc(g.name)}</b><small>${p.kind === 'event' ? 'Évènement' : 'Annonce'} · ${esc(comAgo(p.created_at))}</small></span></button>`
      : `<div class="gpkind">${p.kind === 'event' ? 'Évènement' : `${sym('📣')} Annonce`} · ${esc(comAgo(p.created_at))}</div>`}
    ${posterImg(p, 'gpposter')}<h3>${esc(p.title)}</h3>
    ${p.kind === 'event' ? `<div class="gpwhen">${calTile(Date.parse(p.starts_at), true)}<span>${esc(comWhen(p))}${p.place ? `<small>${esc(p.place)}</small>` : ''}</span></div>` : ''}
    ${p.body ? `<p>${comBody(p.body)}</p>` : ''}
    ${comManager(p.gym_id) ? `<div class="gpacts"><button class="btn sm dark" data-a="gpostEdit" data-id="${esc(p.id)}">Modifier</button><button class="btn sm dark" data-a="gpostDel" data-id="${esc(p.id)}">Supprimer</button></div>` : ''}
  </article>`;
}
// Petit calendrier dessiné (v192, à la place de l'émoji 📅) : mois sur une bande bleue, numéro du jour, jour de la semaine
const CAL_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function calTile(ts, small = false){
  const d = new Date(ts);
  return `<span class="caltile${small ? ' sm' : ''}" aria-hidden="true"><b>${CAL_MONTHS[d.getMonth()]}</b><strong>${d.getDate()}</strong>${small ? '' : `<small>${d.toLocaleDateString('fr-FR', {weekday:'short'})}</small>`}</span>`;
}
// Encart d'évènement de l'agenda (v194, demande de l'utilisateur) : deux par ligne, plus haut que large ; l'affiche de la salle
// en fond (sinon son logo), en bas le petit calendrier cerclé de blanc avec le titre, l'heure et le lieu ; touché = l'évènement en entier
function gevCard(p, withGym){
  const g = comGym(p.gym_id) || {id:p.gym_id, name:'Salle'}, a = Date.parse(p.starts_at);
  return `<button class="gevc${p.poster ? ' img' : ''}" data-a="gpostOpen" data-id="${esc(p.id)}" aria-label="${esc(p.title)}, ${esc(comWhen(p))}">${p.poster ? posterImg(p, 'gevimg') : `<span class="gevnoimg">${gymBadge(g, 64)}</span>`}
    <span class="gevfoot">${calTile(a)}<span class="gevinfo"><b class="gevt">${esc(p.title)}</b><small>${esc(comHour(a))}${p.place ? ' · ' + esc(p.place) : ''}</small>${withGym ? `<small class="gevg">${esc(g.name)}</small>` : ''}</span></span></button>`;
}
// Agenda : évènements à venir (ou commencés il y a moins de 6 h), rangés par mois, deux encarts par ligne (v192)
function comAgendaHTML(list, withGym = true){
  const now = Date.now(), ev = list.filter(p => p.kind === 'event' && p.starts_at && Date.parse(p.ends_at || p.starts_at) > now - 6*3600e3)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  if (!ev.length) return '';
  const months = []; ev.forEach(p => { const k = new Date(Date.parse(p.starts_at)).toLocaleDateString('fr-FR', {month:'long', year:'numeric'}), m = months[months.length - 1]; if (m && m.k === k) m.list.push(p); else months.push({k, list:[p]}); });
  return months.map(m => `<h3 class="dayh">${esc(m.k)}</h3><div class="gevgrid">${m.list.map(p => gevCard(p, withGym)).join('')}</div>`).join('');
}
// Salles proposées en premier : celles dont le nom ressemble à une de mes salles
function comSuggested(){
  const mine = gyms().map(g => normName(g.name)).filter(Boolean);
  return COM.gyms.filter(g => { const n = normName(g.name); return mine.some(m => (m + ' ').startsWith(n + ' ') || (n + ' ').startsWith(m + ' ') || n.split(' ')[0] === m.split(' ')[0] && n.split(' ')[0].length > 3); });
}
const gymRow = g => `<div class="gymrow"><button class="gymsel" data-a="gymOpen" data-id="${esc(g.id)}">${gymBadge(g)}<span><b>${esc(g.name)}</b><small>${esc([g.city, `${COM.counts[g.id] || 0} abonné${(COM.counts[g.id] || 0) > 1 ? 's' : ''}`].filter(Boolean).join(' · '))}</small></span></button>
  ${followBtn(g)}</div>`;
const followBtn = g => COM.follows.has(g.id) ? `<button class="btn sm dark gfollow on" data-a="gymFollow" data-id="${esc(g.id)}">Abonné</button>`
  : `<button class="btn sm gfollow" data-a="gymFollow" data-id="${esc(g.id)}">Suivre</button>`;

/* ----- Onglet Communauté : Mes salles · Agenda · Groupes, la loupe en haut à droite (v194) ----- */
const comTab = () => { try { const t = localStorage.getItem('nobo.comtab'); return ['mine', 'agenda', 'groups'].includes(t) ? t : 'mine'; } catch(e){ return 'mine'; } };
const gymTile = g => `<button class="gymtile" data-a="gymOpen" data-id="${esc(g.id)}">${gymBadge(g, 84)}<b>${esc(g.name)}</b>${g.city ? `<small>${esc(g.city)}</small>` : ''}</button>`;
function commuView(){
  const head = `<header class="top maintop"><span class="mt-l"></span><h1 class="mtitle mt-c">Communauté</h1><span class="mt-r">${comOn() ? `<button class="icon" data-a="comSearch" aria-label="Rechercher une personne, une salle ou un groupe">${ui('search')}</button>` : ''}</span></header>`;
  if (!comOn()) return head + (IS_DEMO ? `<main class="pad"><div class="empty"><strong>Retrouve ta salle d’escalade.</strong>Pas de communauté en mode démonstration.</div></main>`
    : `<main class="pad"><div class="frcard"><b>Retrouve ta salle d’escalade</b><p>Connecte-toi pour suivre ta salle : ses annonces, ses évènements et ses horaires.</p><button class="btn blue" data-a="login">Se connecter</button></div></main>`);
  if (!COM.at){ comLoad().then(() => { if (V.name === 'commu' && !$('#ov')) render(); }); }
  else if (Date.now() - COM.at > 60e3) comLoad(true).then(() => { if (V.name === 'commu' && !$('#ov')) render(); });
  const tab = comTab(), mine = COM.gyms.filter(g => COM.follows.has(g.id));
  const tabs = `<div class="hometabs" role="tablist" aria-label="Communauté">${[['mine', 'Mes salles'], ['agenda', 'Agenda'], ['groups', 'Groupes']].map(([k, l]) =>
    `<button role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-a="comTab" data-v="${k}">${l}</button>`).join('')}</div>`;
  const findBtn = `<button class="btn big" data-a="comSearch" style="width:100%">${ui('search')} Trouver ma salle</button>`;
  let body;
  if (tab === 'groups') body = groupsTabHTML();
  else if (!COM.at) body = `<div class="empty">Chargement…</div>`;
  else if (!mine.length) body = `<div class="empty"><strong>Suis ta salle d’escalade.</strong>Ses annonces, ses évènements et ses horaires, ici.</div>${findBtn}`;
  else if (tab === 'agenda'){
    const near = COM.near || [], nearOn = comNearOn(), cities = [...new Set(mine.map(g => g.city).filter(Boolean))].join(', ');
    body = (comAgendaHTML(COM.posts.filter(p => COM.follows.has(p.gym_id))) || '<div class="empty"><strong>Rien de prévu dans tes salles.</strong>Leurs évènements apparaîtront ici.</div>')
      + `<div class="comnear"><span><b>Salles autour</b><small>${cities ? 'À ' + esc(cities) : 'Même ville que tes salles'}</small></span><button class="tgl ${nearOn ? 'on' : ''}" role="switch" aria-checked="${nearOn}" aria-label="Voir les évènements des salles autour" data-a="comNear"></button></div>`
      + (nearOn ? (comAgendaHTML(COM.posts.filter(p => near.includes(p.gym_id))) || `<p class="hint">${near.length ? 'Rien de prévu dans les salles autour pour l’instant.' : 'Pas d’autre salle dans la même ville sur Nobbo.'}</p>`) : '');
  } else body = `<div class="gymgrid">${mine.map(gymTile).join('')}<button class="gymtile add" data-a="comSearch"><span class="gymlogo" style="width:84px;height:84px">${ui('plus')}</span><b>Trouver une salle</b></button></div>
      ${isAdmin() ? `<button class="btn big dark" data-a="gymNew" style="width:100%;margin-top:18px">${ui('plus')} Créer une salle (admin)</button>` : ''}`;
  // Onglets dans le bandeau du haut, sous le titre (v194)
  return head.replace('<header class="top maintop">', '<header class="top maintop withtabs">').replace('</header>', tabs + '</header>') + `<main class="pad commu">${body}</main>`;
}

/* ----- Groupes publics (v194, migration 52) : on les trouve, on les rejoint sans être amis ; un groupe = sa conversation ----- */
const comGroup = g => ({id:String(g.id), name:comTxt(g.name, 40), about:comTxt(g.about, 300), gym_id:g.gym_id ? String(g.gym_id) : null, n:Math.max(0, +g.n || 0), mine:!!g.mine});
async function comLoadGroups(q = ''){
  try { const r = await NoboSync.rest('POST', 'rpc/groups_public', {q}); return (Array.isArray(r) ? r : []).map(comGroup); }
  catch(e){ if (!e.offline && e.status !== 401) NoboErrors.report(e, 'groupes publics'); return null; }
}
const groupBadge = g => `<span class="gymlogo grp" style="width:48px;height:48px"><b>${comInitials(g.name)}</b></span>`;
const groupRow = g => { const gym = g.gym_id && comGym(g.gym_id);
  return `<div class="gymrow"><button class="gymsel" data-a="${g.mine ? 'openChat' : 'groupSee'}" data-id="${esc(g.mine ? 'g:' + g.id : g.id)}">${groupBadge(g)}<span><b>${esc(g.name)}</b><small>${esc([plural(g.n, 'membre'), gym && gym.name].filter(Boolean).join(' · '))}</small></span></button>
  ${g.mine ? '<span class="gmember">Membre</span>' : `<button class="btn sm gfollow" data-a="groupJoin" data-id="${esc(g.id)}">Rejoindre</button>`}</div>`; };
function groupsTabHTML(){
  if (COM.groups == null || Date.now() - COM.groupsAt > 60e3){ COM.groupsAt = Date.now(); comLoadGroups().then(r => { if (r){ COM.groups = r; if (V.name === 'commu' && comTab() === 'groups' && !$('#ov')) render(); } }); }
  const G = COM.groups || [], mine = G.filter(g => g.mine), other = G.filter(g => !g.mine);
  return `<button class="btn big" data-a="groupNew" style="width:100%;margin-bottom:6px">${ui('plus')} Créer un groupe public</button>
    ${COM.groups == null ? '<div class="empty">Chargement…</div>' : `${mine.length ? `<h2>Mes groupes</h2>${mine.map(groupRow).join('')}` : ''}
    <h2>${mine.length ? 'Autres groupes' : 'Groupes publics'}</h2>${other.length ? other.map(groupRow).join('') : '<div class="empty"><strong>Pas encore de groupe public.</strong>Crée le premier pour ta salle ou ta bande.</div>'}`}`;
}
function groupSeeSheet(g){
  const gym = g.gym_id && comGym(g.gym_id);
  openSheet(`<div class="grpsee">${groupBadge(g)}<h2>${esc(g.name)}</h2><small>${esc([plural(g.n, 'membre'), gym && gym.name].filter(Boolean).join(' · '))}</small></div>
    ${g.about ? `<p class="gabout">${comBody(g.about)}</p>` : ''}
    <p class="hint">Un groupe public est ouvert à tous : en le rejoignant, les autres membres voient ton prénom et ta photo, et tu entres dans sa conversation.</p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Fermer</button><button class="btn" data-a="groupJoin" data-id="${esc(g.id)}">Rejoindre</button></div>`);
}
function groupNewSheet(){
  const mine = COM.gyms.filter(g => COM.follows.has(g.id));
  openSheet(`<h2>Nouveau groupe public</h2>
    <label class="lbl" for="grpname">Nom</label><input id="grpname" class="inp" maxlength="40" placeholder="Ex : Bloc du jeudi" autocomplete="off">
    <label class="lbl" for="grpabout">Présentation (facultatif)</label><textarea id="grpabout" class="inp" rows="3" maxlength="300" placeholder="Pour qui, quand, où…"></textarea>
    ${mine.length ? `<label class="lbl" for="grpgym">Salle (facultatif)</label><select id="grpgym" class="inp"><option value="">Aucune</option>${mine.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select>` : ''}
    <p class="hint">Tout le monde pourra le trouver avec la loupe et le rejoindre.</p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn" data-a="groupPubCreate">Créer</button></div>`);
}

/* ----- Recherche (v194) : la loupe de Communauté ; personnes par prénom (3 lettres), salles, groupes publics ----- */
let COMQ = {q:'', people:null, groups:null, t:null, n:0};
function searchView(){
  const head = `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">Rechercher</div><span class="icon ghost"></span></header>`;
  return head + `<main class="pad commu"><input id="comq" class="inp" type="search" value="${esc(COMQ.q)}" placeholder="Une personne, une salle, un groupe" autocomplete="off" enterkeyhint="search" aria-label="Rechercher">
    <div id="comres">${searchResHTML()}</div>${isAdmin() ? `<button class="btn big dark" data-a="gymNew" style="width:100%;margin-top:18px">${ui('plus')} Créer une salle (admin)</button>` : ''}</main>`;
}
const personRow = a => `<div class="gymrow"><button class="gymsel" data-a="${a.friend ? 'openFriend' : 'personWho'}" data-id="${esc(a.id)}">${avatar(a, 44)}<span><b>${esc(a.name)}${certBadge(a.id, 15)}</b><small>${dot(a.max)} Max ${lvName(a.max)}</small></span></button>
  ${a.friend ? '<span class="gmember">Ami</span>' : `<button class="btn sm gfollow" data-a="askFriend" data-id="${esc(a.id)}">Ajouter</button>`}</div>`;
function searchResHTML(){
  const q = COMQ.q.trim(), nq = normName(q);
  if (!q){ const sug = comSuggested().filter(g => !COM.follows.has(g.id));
    return `<p class="hint">Un prénom (3 lettres au moins), le nom d’une salle ou d’un groupe.</p>${sug.length ? `<h2>Salles pour toi</h2>${sug.map(gymRow).join('')}` : ''}`; }
  const gymsL = COM.gyms.filter(g => normName(g.name + ' ' + g.city).includes(nq)).slice(0, 20), P = COMQ.people, G = COMQ.groups;
  const wait = '<div class="hint">Recherche…</div>';
  const people = q.length < 3 ? '<div class="hint">3 lettres au moins pour trouver une personne.</div>' : P == null ? wait : P.length ? P.map(personRow).join('') : '<div class="hint">Personne de ce prénom (ou caché).</div>';
  const groups = G == null ? wait : G.length ? G.map(groupRow).join('') : '<div class="hint">Aucun groupe public de ce nom.</div>';
  return `<h2>Personnes</h2>${people}<h2>Salles</h2>${gymsL.length ? gymsL.map(gymRow).join('') : '<div class="hint">Aucune salle de ce nom.</div>'}<h2>Groupes</h2>${groups}`;
}
async function comSearchRun(){
  const q = COMQ.q.trim(), n = ++COMQ.n;
  const people = q.length >= 3 ? NoboSync.rest('POST', 'rpc/people_search', {q}).catch(() => []) : Promise.resolve([]);
  const groups = q ? comLoadGroups(q) : Promise.resolve([]);
  const [P, G] = await Promise.all([people, groups]);
  if (n !== COMQ.n) return;
  COMQ.people = (Array.isArray(P) ? P : []).map(a => ({id:String(a.id), name:comTxt(a.name, 30), emoji:comTxt(a.emoji, 16), color:safeColor(a.color), max:Math.max(0, Math.min(6, +a.max || 0)), avatar:comTxt(a.avatar, 200), friend:!!a.friend}));
  COMQ.groups = G || [];
  const box = $('#comres'); if (box && V.name === 'search') box.innerHTML = searchResHTML();
}
// Taper : la liste se met à jour sans redessiner la page (le clavier reste ouvert)
document.addEventListener('input', e => {
  if (e.target.id !== 'comq') return;
  COMQ.q = e.target.value.slice(0, 40); COMQ.people = COMQ.groups = null;
  const box = $('#comres'); if (box) box.innerHTML = searchResHTML();
  clearTimeout(COMQ.t); if (COMQ.q.trim()) COMQ.t = setTimeout(comSearchRun, 350);
});

/* ----- Page d'une salle : Actualités · Agenda · Infos ----- */
function gymView(){
  const g = comGym(V.id);
  const head = `<header class="top"><button class="icon" data-a="back" aria-label="Retour">${ui('left')}</button><div class="ttl">${g ? esc(g.name) : 'Salle'}</div>
    ${g && comManager(g.id) ? `<button class="icon" data-a="comEdit" aria-label="Modifier la page de la salle">${ui('note')}</button>` : '<span class="icon ghost"></span>'}</header>`;
  if (!g) { if (comOn() && !COM.at) comLoad().then(() => { if (V.name === 'gym') render(); }); return head + `<main class="pad"><div class="empty">${COM.at ? 'Cette salle n’existe plus.' : 'Chargement…'}</div></main>`; }
  if (!COM.byGym[g.id]) comLoadGym(g.id).then(() => { if (V.name === 'gym' && V.id === g.id && !$('#ov')) render(); });
  if (g.logo) comLogo(g.id);
  const tab = ['news', 'agenda', 'infos'].includes(V.gt) ? V.gt : 'news', posts = COM.byGym[g.id] || [], n = COM.counts[g.id] || 0, man = comManager(g.id);
  const tabs = `<div class="hometabs" role="tablist" aria-label="Page de la salle">${[['news', 'Actualités'], ['agenda', 'Agenda'], ['infos', 'Infos']].map(([k, l]) =>
    `<button role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-a="gymTab" data-v="${k}">${l}</button>`).join('')}</div>`;
  let body;
  if (tab === 'infos') body = `${g.about ? `<p class="gabout">${comBody(g.about)}</p>` : ''}
    <h2>Horaires</h2>${GYM_DAYS.some(([k]) => g.hours[k]) ? `<div class="ghours">${GYM_DAYS.map(([k, l]) => `<div class="${new Date().getDay() === (GYM_DAYS.findIndex(d => d[0] === k) + 1) % 7 ? 'today' : ''}"><span>${l}</span><b>${esc(comTxt(g.hours[k], 40)) || 'Fermé'}</b></div>`).join('')}</div>`
      : '<div class="empty">Horaires pas encore indiqués.</div>'}
    ${g.site ? `<a class="cardlink" href="${esc(g.site)}" target="_blank" rel="noopener noreferrer">${ui('share')}<span>Site de la salle<small>${esc(g.site.replace(/^https:\/\//, ''))}</small></span>${ui('right')}</a>` : ''}
    ${Object.keys(g.socials || {}).length ? `<h2>Réseaux</h2><div class="gsocials">${SOCIALS.filter(([k]) => g.socials[k]).map(([k, l, , svg]) => `<a class="gsocial" href="${esc(g.socials[k])}" target="_blank" rel="noopener noreferrer">${socialIcon(svg)}<span>${l}</span></a>`).join('')}</div>` : ''}
    ${isAdmin() ? `<h2>Gérants (admin)</h2><div id="gymmgrs" class="hint">…</div>
      <div class="row"><input id="gymmgrcode" class="inp" placeholder="Code ami" autocomplete="off" maxlength="8" aria-label="Code ami du gérant"><button class="btn" data-a="gymMgrAdd">Ajouter</button></div>` : ''}`;
  else if (tab === 'agenda') body = comAgendaHTML(posts, false) || '<div class="empty"><strong>Rien de prévu pour l’instant.</strong></div>';
  else { const L = posts.slice().sort((a, b) => (b.created_at > a.created_at ? 1 : -1)); body = L.length ? L.map(p => gpostHTML(p, false)).join('') : '<div class="empty"><strong>Pas encore d’annonce.</strong></div>'; }
  if (isAdmin() && tab === 'infos') setTimeout(() => A.gymMgrList && A.gymMgrList(), 0);
  return head + `<main class="pad commu"><section class="gymhero">${gymBadge(g, 76)}<div><h1>${esc(g.name)}</h1><small>${esc([g.city, `${n} abonné${n > 1 ? 's' : ''}`].filter(Boolean).join(' · '))}</small></div>${followBtn(g)}</section>
    ${man ? `<button class="btn big" data-a="gpostNew" style="width:100%;margin-bottom:12px">${ui('plus')} Publier</button>` : ''}
    ${tabs}${body}</main>`;
}

/* ----- Fenêtres des gérants ----- */
let GPOST_DRAFT = null;
const pad2 = n => String(n).padStart(2, '0');
const localDate = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const localTime = ts => { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
function gpostSheet(){
  const d = GPOST_DRAFT, ev = d.kind === 'event';
  // Même hauteur en annonce et en évènement (.gpvar) : en annonce, le texte prend la place des champs de l'évènement
  openSheet(`<h2>${d.id ? 'Modifier la publication' : 'Publier'}</h2>
    <div class="hometabs" role="tablist" aria-label="Type">${[['news', 'Annonce'], ['event', 'Évènement']].map(([k, l]) => `<button role="tab" class="${d.kind === k ? 'on' : ''}" aria-selected="${d.kind === k}" data-a="gpostKind" data-v="${k}">${l}</button>`).join('')}</div>
    <label class="lbl" for="gptitle">Titre</label><input id="gptitle" class="inp" maxlength="100" value="${esc(d.title || '')}" placeholder="${ev ? 'Ex : Contest de bloc' : 'Ex : Nouveau secteur ouvert'}">
    <div class="gpvar">${ev ? `<label class="lbl" for="gpdate">Date et heure</label><div class="gpdt"><input id="gpdate" class="inp" type="date" value="${esc(d.date || '')}"><input id="gptime" class="inp" type="time" value="${esc(d.time || '19:00')}"></div>
      <label class="lbl" for="gpend">Fin (facultatif)</label><input id="gpend" class="inp" type="time" value="${esc(d.end || '')}">
      <label class="lbl" for="gpplace">Lieu (facultatif)</label><input id="gpplace" class="inp" maxlength="100" value="${esc(d.place || '')}" placeholder="Ex : Grande salle">
      <label class="btn dark gpposterbtn">${sym('📷')} ${d.posterData || d.hasPoster ? 'Changer l’affiche' : 'Ajouter l’affiche (facultatif)'}<input type="file" id="gpposterfile" accept="image/*" hidden></label>${d.posterData ? `<img class="gpprev" src="${d.posterData}" alt="">` : ''}` : ''}
    <label class="lbl" for="gpbody">Texte</label><textarea id="gpbody" class="inp" maxlength="2000" placeholder="Ce que tu veux dire à la communauté">${esc(d.body || '')}</textarea></div>
    <p class="hint">Les abonnés de la salle reçoivent une notification${d.id ? ' (pas pour une modification)' : ''}.</p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn" data-a="gpostSave">${d.id ? 'Enregistrer' : 'Publier'}</button></div>`);
}
const gpostRead = () => { const d = GPOST_DRAFT, v = id => (($(id) || {}).value || ''); Object.assign(d, {title:v('#gptitle'), body:v('#gpbody')});
  if (d.kind === 'event') Object.assign(d, {date:v('#gpdate'), time:v('#gptime'), end:v('#gpend'), place:v('#gpplace')}); };
function gymEditSheet(){
  const g = comGym(V.id); if (!g) return;
  openSheet(`<h2>Page de la salle</h2>
    <div class="gymlogoedit">${gymBadge(g, 64)}<label class="btn dark">${sym('📷')} ${g.logo ? 'Changer le logo' : 'Ajouter le logo'}<input type="file" id="gymlogofile" accept="image/*" hidden></label></div>
    <p class="hint">Le logo officiel de la salle, fourni par elle (ou avec son accord).</p>
    ${isAdmin() ? `<label class="lbl" for="gname">Nom</label><input id="gname" class="inp" maxlength="60" value="${esc(g.name)}">` : ''}
    <label class="lbl" for="gcity">Ville</label><input id="gcity" class="inp" maxlength="40" value="${esc(g.city)}">
    <label class="lbl" for="gabout">Présentation</label><textarea id="gabout" class="inp" rows="4" maxlength="1000">${esc(g.about)}</textarea>
    <h3 class="cardh">Horaires</h3><div class="ghoursedit">${GYM_DAYS.map(([k, l]) => `<label><span>${l}</span><input class="inp" data-day="${k}" maxlength="40" value="${esc(comTxt(g.hours[k], 40))}" placeholder="Ex : 12 h – 23 h ou vide = fermé"></label>`).join('')}</div>
    <label class="lbl" for="gsite">Site (https://…)</label><input id="gsite" class="inp" type="url" maxlength="200" value="${esc(g.site)}" placeholder="https://">
    <h3 class="cardh">Réseaux</h3><div class="gsocialedit">${SOCIALS.map(([k, l, , svg]) => `<label>${socialIcon(svg)}<input class="inp" type="url" data-social="${k}" maxlength="200" value="${esc((g.socials || {})[k] || '')}" placeholder="Lien ${l} (https://…)" aria-label="Lien ${l}"></label>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn" data-a="gymSave">Enregistrer</button></div>
    ${isAdmin() ? `<button class="btn ghost" data-a="comDel" style="width:100%;margin-top:10px">Supprimer la salle (admin)</button>` : ''}`);
}
// Logo choisi : carré, réduit, envoyé (remplace l'ancien)
document.addEventListener('change', async e => {
  if (e.target.id !== 'gymlogofile') return;
  const f = e.target.files[0], g = comGym(V.id); e.target.value = ''; if (!f || !g) return;
  try {
    const data = await squarePhoto(f, 256, .85);
    await NoboSync.file('POST', 'g/' + g.id, data, true);
    if (!g.logo){ await NoboSync.rest('PATCH', `community_gyms?id=eq.${g.id}`, {logo:true}, 'return=minimal'); g.logo = true; }
    COM.logos[g.id] = data; sfx.ok(); toast('✅ Logo enregistré'); gymEditSheet();
  } catch(err){ toast(err.offline ? '📡 Pas de réseau, réessaie' : '⚠️ Logo non enregistré'); if (!err.offline) NoboErrors.report(err, 'logo salle'); }
});

// Affiche choisie : réduite (1080 px de large au plus, sans rognage), gardée dans le brouillon ; envoyée après la publication
function posterPhoto(file, max = 1080, q = .82){
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, max/img.width), c = document.createElement('canvas'); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', q)); };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}
document.addEventListener('change', async e => {
  if (e.target.id !== 'gpposterfile' || !GPOST_DRAFT) return;
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { gpostRead(); GPOST_DRAFT.posterData = await posterPhoto(f); refreshSheet(gpostSheet); }
  catch(err){ toast('⚠️ Image illisible'); }
});
