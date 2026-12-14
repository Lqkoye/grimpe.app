/* Nobbo · Fiches (profil, confirmation), exercices, chronos, mur, signaler un bug, conditions d’utilisation, visite guidée. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Fiches (profil / confirmation) ---------- */
let draft = null;
function openSheet(html){
  closeSheet();
  const o = document.createElement('div'); o.className = 'ov'; o.id = 'ov';
  o.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  o.addEventListener('click', e => { if (e.target === o) closeSheet(); });
  document.body.appendChild(o);
  sheetDrag(o);
}
// Fenêtre : tirer la poignée vers le bas la ferme (assez loin ou d'un geste vif), sinon elle revient en place
function sheetDrag(o){
  const sh = o.querySelector('.sheet'), g = o.querySelector('.grab');
  let id = null, y0 = 0, dy = 0, last = [];
  g.addEventListener('pointerdown', e => { id = e.pointerId; y0 = e.clientY; dy = 0; last = [[e.timeStamp, 0]]; g.setPointerCapture(id); sh.style.animation = 'none'; sh.style.transition = 'none'; });
  g.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`;
    last.push([e.timeStamp, dy]); if (last.length > 5) last.shift();
  });
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    const [t1, d1] = last[0], v = (dy - d1)/Math.max(1, e.timeStamp - t1);
    sh.style.transition = 'transform .22s cubic-bezier(.2,.9,.3,1)';
    if (dy > Math.min(140, sh.offsetHeight*.3) || (dy > 24 && v > .45)){
      sh.style.transform = 'translateY(100%)'; o.style.transition = 'opacity .22s'; o.style.opacity = '0';
      setTimeout(() => { if ($('#ov') === o) closeSheet(); }, 220);
    } else sh.style.transform = '';
  };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
}
function closeSheet(){
  const o = $('#ov'); if (!o) return;
  o.removeAttribute('id'); tourSoon();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches){ o.remove(); return; }
  o.classList.add('closing'); o.style.pointerEvents = 'none';
  setTimeout(() => o.remove(), 220);
}
function confirmSheet(title, text, okLabel, okClass, onOk){
  openSheet(`<div class="cfm"><h2>${title}</h2><p>${text}</p></div>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn ${okClass}" data-a="confirmOk">${okLabel}</button></div>`);
  confirmSheet.cb = onOk;
}
// Terminer une séance à plusieurs : chaque ami (avec un compte) termine aussi, ou continue sans moi sur son téléphone (relais :
// sa partie lui est envoyée tout de suite et sa séance reprend en cours chez lui, voir importTransfers). FIN_STAY = ses index.
let FIN_STAY = [];
const finFriends = s => s.parts.map((p, i) => ({p, i})).filter(({p}) => p.friend && !p.declined && !p.cancelled && !p.sent && !p.own);
function finishSheet(s){
  openSheet(`<div class="cfm"><h2>Terminer la séance ?</h2><p>Bravo pour la grimpe ! Quelqu'un reste à la salle ?</p></div>
    <div class="finwho">${finFriends(s).map(({p, i}) => { const on = FIN_STAY.includes(i), ok = (invState(s, p) || {}).k === 'ok';
      return `<div class="finrow">${avatar(p, 40)}<b>${esc(p.name)}${on && !ok ? '<small>Il continuera dès qu\'il aura accepté ton invitation</small>' : ''}</b>
        <div class="seg2"><button class="${on ? '' : 'on'}" data-a="finStay" data-i="${i}" data-v="0" aria-pressed="${!on}">Termine</button><button class="${on ? 'on' : ''}" data-a="finStay" data-i="${i}" data-v="1" aria-pressed="${on}">Continue</button></div></div>`; }).join('')}</div>
    <p class="hint">Qui continue reprend sa séance sur son téléphone, là où elle en est (il reçoit une notification). Ta séance s'arrête à ton départ.</p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn gold" data-a="finishGo">Terminer</button></div>`);
}
// Versions en ligne (37) : la liste du serveur (date, nombre de séances, raison), une version à restaurer
const BK_WHY = {chute:'Juste avant une forte baisse du nombre de séances', restauration:'Juste avant une restauration'};
function backupsSheet(list){
  const day = d => d.toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'}) + ' · ' + d.toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
  openSheet(`<h2>Versions en ligne</h2><p class="hint" style="margin-top:-6px">Nobbo garde des versions précédentes de tes données : toutes celles des 2 derniers jours,
    puis une par jour pendant un mois, puis une par semaine jusqu'à 4 mois. Restaurer remplace tes données sur tous tes téléphones ;
    l'état actuel est gardé ici, tu pourras y revenir.</p>
    ${!list ? '<p class="hint">Chargement…</p>' : list.error ? `<p class="hint">${esc(list.error)}</p>` : !list.length ? '<p class="hint">Pas encore de version : la première est gardée à ta prochaine synchro.</p>'
      : `<div class="bklist">${list.map(b => `<div class="bkrow ${b.reason !== 'auto' ? 'mark' : ''}"><span><b>${day(new Date(b.saved_at))}</b><small>${plural(b.sessions, 'séance')}${BK_WHY[b.reason] ? ' · ' + BK_WHY[b.reason] : ''}</small></span>
        <button class="btn dark sm" data-a="backupRestore" data-id="${Number(b.id)}" data-d="${esc(day(new Date(b.saved_at)))}" data-n="${Number(b.sessions)}">Restaurer</button></div>`).join('')}</div>`}`);
}
// Création d'avatar : personnage, coiffure, couleur des cheveux, peau, accessoire (chaque vignette montre le résultat)
// Éditeur d'avatar, partagé par la fiche profil (draft) et la fiche invité (draftG, sans photo : elle irait dans mon compte)
const avEdit = () => draftG && $('#gname') ? [draftG, () => refreshSheet(guestSheet)] : [draft, refreshProfileSheet];
function avatarEditor(p, guest){
  // Photo choisie : seulement « Changer » et « Retirer » (le personnage dessiné est gardé pour le retour)
  const photo = guest ? '' : `<label class="lbl">Photo</label>
    <div class="phctl"><button class="btn dark" data-a="pPhoto">${sym('📷')} ${isPh(p.av) ? 'Changer la photo' : 'Choisir une photo'}</button>
    ${isPh(p.av) ? '<button class="btn ghost" data-a="pPhotoOff">Retirer</button>' : ''}<input type="file" id="pphoto" accept="image/*" hidden></div>`;
  // Une photo couvre tout le fond : pas de choix de couleur (il revient si on retire la photo)
  if (isPh(p.av)) return photo;
  const a = AvatarKit.parse(p.av || 'gobi'), lv = p.max != null ? p.max : 3, bg = avBg(p.color);
  const tile = (changes, label, v, on, plain) => `<button class="${on ? 'on' : ''}" style="--bg-av:${bg}" data-a="pAv" data-v="${v}" aria-pressed="${on}" aria-label="${label}">
    <img src="${avatarSrc(AvatarKit.key({...a, ...changes}), lv)}" alt="">${plain ? '' : `<small>${label}</small>`}</button>`;
  const dots = (list, k, cur, show = () => true) => `<div class="colors">${list.map((c, i) => !show(i) && i !== cur ? '' : `<button class="${i === cur ? 'on' : ''}" style="--c:${c}" data-a="pAv" data-v="${k}:${i}" aria-label="${k === 'skin' ? 'Teinte ' + (i + 1) : AvatarKit.HAIR_COLORS[i][1]}"></button>`).join('')}</div>`;
  return `${photo}<label class="lbl">${guest ? 'Son personnage' : 'Ou un personnage'}</label>
    <div class="avpick c3">${AvatarKit.CHARS.map(([id, l]) => tile({char:id, hair:id === 'humain' ? a.hair || p._hair || 'short' : id === a.char ? a.hair : ''} /* Gobi et le robot : chauves par défaut */, l, 'char:' + id, a.char === id)).join('')}</div>
    ${a.char === 'robot' ? '' : `<label class="lbl">Coiffure</label>
    <div class="avpick c5">${AvatarKit.HAIRS.map(([id, l]) => tile({hair:id, acc:''}, id ? l : a.char === 'gobi' ? 'Aucune' : l, 'hair:' + id, a.hair === id)).join('')}</div>`}
    ${a.char !== 'robot' && a.hair ? `<label class="lbl">Couleur des cheveux</label>${dots(AvatarKit.HAIR_COLORS.map(h => h[0]), 'hcol', a.hcol, i => a.char !== 'humain' || AvatarKit.hairOk(a.skin, i))}` : ''}
    ${a.char === 'humain' ? `<label class="lbl">Peau</label>${dots(AvatarKit.SKINS.map(s => s.skin), 'skin', a.skin)}` : ''}
    <label class="lbl">Accessoire</label>
    <div class="avpick acc">${AvatarKit.ACCS.map(([id, l]) => tile({acc:id}, l, 'acc:' + id, a.acc === id)).join('')}</div>
    <p class="hint">${guest ? 'Son t-shirt prendra la couleur de son niveau max.' : 'Ton t-shirt prend la couleur de ton niveau max.'}</p>
    <label class="lbl">Fond</label>`;
}
// Photo choisie dans l'éditeur de profil : recadrée, gardée sur le téléphone, envoyée à l'enregistrement
document.addEventListener('change', async e => {
  if (e.target.id !== 'pphoto') return;
  const file = e.target.files[0]; e.target.value = ''; if (!file || !draft) return;
  try {
    const d = await squarePhoto(file), u = !IS_DEMO && NoboSync.user();
    // Photo de profil : vue par des inconnus (groupes publics, recherche) ; même détecteur que les messages (chat.js)
    if (await photoNsfw(d)){ toast(NSFW_MSG); return; }
    const key = `ph:${u ? u.id : 'local'}:${Date.now().toString(36)}`;
    AVPH[key] = d; saveAvPh();
    if (!isPh(draft.av)) draft.avDraw = draft.av;
    draft.av = key; sfx.select(); refreshProfileSheet();
  } catch(err){ toast('⚠️ Photo illisible, essaie une autre'); }
});
// Fiche des salles : choisir celle d'une séance (sid), celle de la séance à venir (préparation), ou gérer la liste
let GYM_CTX = null;
function gymSheet(ctx){
  GYM_CTX = ctx;
  const s = ctx.sid && S.sessions.find(x => x.id === ctx.sid), cur = s ? s.gym : ctx.setup ? V.gym : null, pick = !!(s || ctx.setup);
  openSheet(`<h2>${pick ? 'Choisir la salle' : 'Mes salles'}</h2>
    <div class="gymlist">${gyms().map(g => `<div class="gymli ${cur === g.id ? 'on' : ''}">${pick ? `<button class="gymsel" data-a="gymSet" data-id="${g.id}">${esc(g.name)}${cur === g.id ? ui('check') : ''}</button>` : `<b>${esc(g.name)}</b>`}
      <button class="icon" data-a="gymDel" data-id="${g.id}" aria-label="Retirer ${esc(g.name)}">✕</button></div>`).join('') || '<p class="hint">Aucune salle pour l’instant.</p>'}
      ${s && s.gym ? '<button class="gymsel none" data-a="gymSet" data-id="">Sans salle</button>' : ''}</div>
    <label class="lbl" for="gymname">Ajouter une salle</label>
    <div class="gymadd"><input id="gymname" class="inp" maxlength="40" placeholder="Ex : Bloc des Pentes Lyon" autocomplete="off"><button class="btn" data-a="gymAddGo">Ajouter</button></div>
    <p class="hint">Les couleurs ne valent pas la même chose d'une salle à l'autre : tes stats sont aussi rangées par salle.</p>`);
}
// Débutant : fait-il un sport qui muscle ? Oui = départ au bleu (les verts seraient trop faciles), sinon au vert (voir calibrate)
const SPORT_Q = {me:'Tu fais du sport qui muscle, ou tu en as fait récemment ? (muscu, gym, crossfit, natation, sports de combat…)',
  guest:'Il fait du sport qui muscle, ou en a fait récemment ? (muscu, gym, crossfit, natation, sports de combat…)'};
const sportSeg = (on, a) => `<div class="seg2 xpseg"><button class="${on ? 'on' : ''}" data-a="${a}" data-v="1" aria-pressed="${!!on}">Oui</button><button class="${on === false ? 'on' : ''}" data-a="${a}" data-v="0" aria-pressed="${on === false}">Non</button></div>`;
// focus : seulement à la première ouverture du formulaire (sinon chaque toucher sur l'avatar ramène la fiche en haut, sur iPhone)
function profileSheet(focus){
  const p = draft;
  const login = !p.id && !IS_DEMO && !NoboSync.user() ? '<p class="hint" style="margin-top:-6px">Déjà un compte ? <button class="text-action" data-a="login">Se connecter</button></p>' : '';
  // Nouveau profil : d'abord savoir si la personne a déjà grimpé (débutant : niveau et objectif fixés par sa première séance)
  if (!p.id && p.newbie === undefined){
    openSheet(`
      <h2>Crée ton profil</h2>
      ${login}
      <p class="xpq-q">Tu as déjà grimpé en salle de bloc ?</p>
      <div class="xpq"><button class="btn big" data-a="pXp" data-v="1">Oui, j'ai déjà grimpé</button><button class="btn big dark" data-a="pXp" data-v="0">Non, c'est ma première fois</button></div>`);
    return;
  }
  openSheet(`
    <h2>${p.id ? 'Modifier mon profil' : 'Crée ton profil'}</h2>
    ${login}
    <div class="prev">${avatar(p,84)}</div>
    <label class="lbl" for="pname">Prénom</label>
    <input id="pname" class="inp" value="${esc(p.name)}" placeholder="Ex : Justin" maxlength="20" autocomplete="off">
    ${avatarEditor(p)}
    ${isPh(p.av) ? '' : `<div class="colors">${AVCOLORS.map(c => `<button class="${c === avBg(p.color) ? 'on' : ''}" style="--c:${c}" data-a="pColor" data-v="${c}"></button>`).join('')}</div>`}
    ${p.newbie ? `<div class="newbie-note"><b>${sym("🧗")} Une dernière question</b><p>${SPORT_Q.me}</p>${sportSeg(p.sporty, 'pSport')}
      <p>Tu pars du niveau ${dot(p.sporty ? 2 : 1)} ${p.sporty ? 'bleu' : 'vert'}. Ta couleur max sera calculée à la fin de ta première séance, d'après les blocs que tu auras réussis.</p>
      <button class="text-action" data-a="pNewbieOff">Je préfère les choisir moi-même</button></div>` : ''}
    <label class="lbl">Tes antistyles</label>
    <p class="hint" style="margin:-4px 0 8px">Les styles où tu galères le plus (${ANTI_MAX} au plus). Un bloc réussi dans l'un d'eux compte un peu plus.</p>
    <div class="antis">${STYLES.map(([id, n]) => `<button class="${(p.anti || []).includes(id) ? 'on' : ''}" data-a="pAnti" data-v="${id}" aria-pressed="${(p.anti || []).includes(id)}">${n}</button>`).join('')}</div>
    ${p.newbie ? '' : `<label class="lbl">Niveau max (couleur)</label>
    <div class="levels">${LEVELS.map((L,lv) => `<button class="${L.id} ${lv === p.max ? 'on' : ''}" style="--c:${L.c}" data-a="pMax" data-v="${lv}" aria-label="${L.name}" aria-pressed="${lv === p.max}">${hold(lv,'picker')}<span>${L.name}</span></button>`).join('')}</div>
    <div class="hint">Ton score de séance se calcule par rapport à cette couleur : choisis la plus dure que tu réussis régulièrement.</div>`}
    <div class="row"><button class="btn" data-a="pSave" id="psave" ${p.name.trim() ? '' : 'disabled'}>Enregistrer</button></div>
  `);
  const inp = $('#pname');
  inp.addEventListener('input', e => { draft.name = e.target.value; $('#psave').disabled = !draft.name.trim(); });
  if (focus) setTimeout(() => inp.isConnected && inp.focus(), 250);
}
// Rappel : au moins une séance et pas de sauvegarde depuis plus de 7 jours
const needsBackup = () => !NoboSync.user() && S.sessions.some(s => s.done) && (!S.lastBackup || Date.now() - S.lastBackup > 7*864e5);
async function exportData(){
  const photos = Object.fromEntries(S.projects.filter(x => PRJ_PH[x.id]).map(x => [x.id, PRJ_PH[x.id]]));
  const avPhotos = Object.fromEntries(S.profiles.filter(p => isPh(p.av) && AVPH[p.av]).map(p => [p.av, AVPH[p.av]]));
  const data = JSON.stringify({app:'grimpe', v:1, exportedAt:Date.now(), profiles:S.profiles, sessions:S.sessions, exercises:S.exercises, projects:S.projects, gyms:S.gyms || [], cards:S.cards || [], prjPhotos:photos, avPhotos});
  const name = `nobo-sauvegarde-${new Date().toISOString().slice(0,10)}.json`;
  const file = new File([data], name, {type:'application/json'});
  const done = () => {
    S.lastBackup = Date.now(); save(); closeSheet(); sfx.select(); toast('💾 Sauvegarde prête');
    const c = $('#bkcard'); if (c) c.remove();
    const b = $('[data-a=backup]'); if (b) b.classList.remove('warn');
    if (V.name === 'settings') render();
  };
  try {
    if (navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file], title:'Sauvegarde Nobbo'}); done(); return; }
  } catch(e){ if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  done();
}
// Export en tableur (CSV) : une ligne par séance terminée et par grimpeur, lisible dans Excel, Numbers ou Google Sheets
// (séparateur « ; » et marque UTF-8 pour les accents dans Excel en français)
function sessionsCsv(){
  const q = v => { const t = v == null ? '' : String(v); return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const head = ['Date', 'Heure', 'Durée (min)', 'Séance', 'Salle', 'Grimpeur', 'Niveau max', 'Blocs réussis', 'Flashs', 'Essais ratés',
    ...LEVELS.map(L => 'Blocs ' + L.name.toLowerCase()), 'Renfo (actions)', 'Score /100', 'Ressenti (1 à 5)', 'Récup', 'Note'];
  const rows = [head];
  S.sessions.filter(s => s.done).sort((a, b) => a.date - b.date).forEach(s => s.parts.forEach(p => {
    const ev = p.events || [], blocs = ev.filter(e => e.k === 'bloc'), d = new Date(s.date), end = sessEnd(s);
    rows.push([d.toLocaleDateString('fr-FR'), d.toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'}),
      end ? Math.max(0, Math.round((end - s.date)/60000)) : '', s.title || '', sGym(s), p.name || '',
      LEVELS[p.max] ? LEVELS[p.max].name : '', blocs.length, blocs.filter(e => e.fl).length, ev.filter(e => e.k === 'fail').length,
      ...LEVELS.map((L, lv) => blocs.filter(e => e.lv === lv).length), ev.filter(e => e.k !== 'bloc' && e.k !== 'fail').length,
      partScore(s, p) || '', (p.note && p.note.mood) || p.mood || '', s.recup ? 'oui' : '', (p.note && p.note.text) || '']);
  }));
  return '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n') + '\r\n';
}
async function exportCsv(){
  const n = S.sessions.filter(s => s.done).length;
  if (!n){ sfx.undo(); toast('Pas encore de séance terminée à exporter'); return; }
  const name = `seances-${new Date().toISOString().slice(0,10)}.csv`, file = new File([sessionsCsv()], name, {type:'text/csv'});
  try {
    if (navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file], title:'Mes séances'}); sfx.select(); return; }
  } catch(e){ if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  sfx.select(); toast(`📊 ${plural(n, 'séance')} exportée${n > 1 ? 's' : ''}`);
}
// Fusionne une sauvegarde : ajoute les profils et séances absents, ne touche pas à l'existant
async function importFile(f){
  let d;
  try { d = JSON.parse(await f.text()); } catch(e){ d = null; }
  if (!d || d.app !== 'grimpe' || !Array.isArray(d.profiles) || !Array.isArray(d.sessions)){ closeSheet(); sfx.undo(); toast('❌ Fichier de sauvegarde invalide'); return; }
  const pids = new Set(S.profiles.map(p => p.id)), sids = new Set(S.sessions.map(s => s.id));
  const np = d.profiles.filter(p => !pids.has(p.id)), ns = d.sessions.filter(s => !sids.has(s.id) && s.done);
  const xids = new Set(S.exercises.map(x => x.id));
  S.exercises.push(...(Array.isArray(d.exercises) ? d.exercises : []).filter(x => !xids.has(x.id)));
  const prids = new Set(S.projects.map(x => x.id));
  S.projects.push(...(Array.isArray(d.projects) ? d.projects : []).filter(x => !prids.has(x.id)));
  Object.entries(d.prjPhotos || {}).forEach(([id, ph]) => { const x = S.projects.find(p => p.id === id); if (x && !PRJ_PH[id] && /^data:image\//.test(ph)) setPrjPhoto(x, ph); });
  const gids = new Set((S.gyms || []).map(g => g.id));
  S.gyms = [...(S.gyms || []), ...(Array.isArray(d.gyms) ? d.gyms : []).filter(g => g && g.id && g.name && !gids.has(g.id))];
  const cids = new Set((S.cards || []).map(c => c.id));
  S.cards = [...(S.cards || []), ...(Array.isArray(d.cards) ? d.cards : []).filter(c => c && c.id && c.code && !cids.has(c.id)).map(c => ({id:String(c.id).slice(0, 40), name:String(c.name || 'Ma salle').slice(0, 40), code:String(c.code).slice(0, 60), fmt:GCARD_LBL[c.fmt] ? c.fmt : 'CODE128'}))];
  movePrjPhotos(); // anciennes sauvegardes : photo rangée dans le projet
  Object.entries(d.avPhotos || {}).forEach(([k, ph]) => { if (isPh(k) && !AVPH[k] && /^data:image\//.test(ph)){ AVPH[k] = ph; AVPH_UP = k; } });
  saveAvPh();
  S.profiles.push(...np); S.sessions.push(...ns); save();
  closeSheet(); render();
  if (np.length || ns.length){ sfx.ok(); toast(`✅ ${np.length} profil${np.length > 1 ? 's' : ''} et ${ns.length} séance${ns.length > 1 ? 's' : ''} restauré${np.length + ns.length > 1 ? 's' : ''}`); }
  else { sfx.tap(); toast('Tout était déjà là 👍'); }
}
function openNewProfile(thenSetup){
  sfx.tap();
  const rnd = n => Math.floor(Math.random()*n);
  draft = {id:null, name:APPLE_NAME || '', emoji:'🦎', av:AvatarKit.key(AvatarKit.fitHair({char:'humain', hair:AvatarKit.HAIRS[rnd(4)][0], acc:'', skin:rnd(AvatarKit.SKINS.length), hcol:rnd(3)})), color:AVCOLORS[S.profiles.length % AVCOLORS.length], max:3, goal:GOAL_BASE, gv:3, thenSetup};
  profileSheet();
}
// Nouvel invité (grimpeur sans compte) : prénom, tête au hasard, et « déjà grimpé ? » comme pour un nouveau profil
let draftG = null;
const randomAv = () => { const rnd = n => Math.floor(Math.random()*n); return AvatarKit.key(AvatarKit.fitHair({char:'humain', hair:AvatarKit.HAIRS[rnd(4)][0], acc:'', skin:rnd(AvatarKit.SKINS.length), hcol:rnd(3)})); };
function openNewGuest(ctx){
  sfx.tap();
  draftG = {name:'', av:randomAv(), color:AVCOLORS[(guests().length + 2) % AVCOLORS.length], max:3, newbie:undefined, ctx};
  guestSheet();
  setTimeout(() => { const inp = $('#gname'); if (inp) inp.focus(); }, 250);
}
function guestSheet(){
  const g = draftG;
  openSheet(`
    <h2>Ajouter un invité</h2>
    <p class="hint" style="margin-top:-6px">Pour grimper avec quelqu'un qui n'a pas de compte. Ses séances restent sur ton téléphone ; quand il aura un compte Nobbo, tu pourras toutes les lui envoyer.</p>
    <div class="prev">${avatar(g, 84)}</div>
    <label class="lbl" for="gname">Prénom</label>
    <input id="gname" class="inp" value="${esc(g.name)}" placeholder="Ex : Alex" maxlength="20" autocomplete="off">
    ${avatarEditor(g, true)}
    <div class="colors">${AVCOLORS.map(c => `<button class="${c === avBg(g.color) ? 'on' : ''}" style="--c:${c}" data-a="pColor" data-v="${c}"></button>`).join('')}</div>
    <label class="lbl">Il a déjà grimpé en salle de bloc ?</label>
    <div class="seg2 xpseg"><button class="${g.newbie === false ? 'on' : ''}" data-a="gXp" data-v="1" aria-pressed="${g.newbie === false}">Oui</button><button class="${g.newbie ? 'on' : ''}" data-a="gXp" data-v="0" aria-pressed="${!!g.newbie}">Non, première fois</button></div>
    ${g.newbie ? `<label class="lbl">${SPORT_Q.guest}</label>${sportSeg(g.sporty, 'gSport')}
      <div class="newbie-note"><b>${sym("🧗")} Rien d'autre à régler</b><p>Il part du niveau ${dot(g.sporty ? 2 : 1)} ${g.sporty ? 'bleu' : 'vert'}. Sa couleur max sera calculée à la fin de sa première séance.</p></div>` : ''}
    ${g.newbie === false ? `<label class="lbl">Son niveau max (couleur)</label>
      <div class="levels">${LEVELS.map((L, lv) => `<button class="${L.id} ${lv === g.max ? 'on' : ''}" style="--c:${L.c}" data-a="gMax" data-v="${lv}" aria-label="${L.name}" aria-pressed="${lv === g.max}">${hold(lv, 'picker')}<span>${L.name}</span></button>`).join('')}</div>
` : ''}
    <div class="row"><button class="btn" data-a="gSave" id="gsave" ${g.name.trim() && g.newbie !== undefined ? '' : 'disabled'}>${g.ctx === 'session' ? 'Ajouter à la séance' : 'Ajouter'}</button></div>`);
  const inp = $('#gname');
  inp.addEventListener('input', e => { draftG.name = e.target.value; $('#gsave').disabled = !draftG.name.trim() || draftG.newbie === undefined; });
}
// Redessine une fiche ouverte sans rejouer son animation d'entrée
function refreshSheet(fn){
  const sc = $('.sheet').scrollTop; fn(); $('.sheet').scrollTop = sc; $('#ov').style.animation = 'none'; $('.sheet').style.animation = 'none';
}
const refreshProfileSheet = () => refreshSheet(profileSheet);

/* ---------- Exercices perso ---------- */
let draftEx = null;
function exSheet(){
  const x = draftEx, sec = x.unit === 'sec';
  openSheet(`
    <h2>${x.id ? "Modifier l'exercice" : 'Nouvel exercice'}</h2>
    <label class="lbl" for="xname">Nom</label>
    <input id="xname" class="inp" value="${esc(x.name)}" placeholder="Ex : Gainage" maxlength="24" autocomplete="off">
    <label class="lbl">Icône</label>
    <div class="emojis">${EX_EMOJIS.map(e => `<button class="${e === x.emoji ? 'on' : ''}" data-a="xEmoji" data-v="${e}" aria-label="${EX_ICON_LABELS[e]}" aria-pressed="${e === x.emoji}">${sym(e)}</button>`).join('')}</div>
    <label class="lbl">On compte en…</label>
    <div class="seg2">
      <button class="${sec ? '' : 'on'}" data-a="xUnit" data-v="rep">${sym("🔢")} Répétitions</button>
      <button class="${sec ? 'on' : ''}" data-a="xUnit" data-v="sec">${sym("⏱️")} Secondes<small>avec chrono</small></button>
    </div>
    <div class="row">${x.id ? `<button class="btn dark" data-a="xDelete" aria-label="Supprimer l’exercice" style="flex:0 0 auto">${sym("🗑️")}</button>` : ''}<button class="btn" data-a="xSave" id="xsave" ${x.name.trim() ? '' : 'disabled'}>Enregistrer</button></div>`);
  $('#xname').addEventListener('input', e => { draftEx.name = e.target.value; $('#xsave').disabled = !draftEx.name.trim(); });
  if (!x.id) setTimeout(() => { const i = $('#xname'); if (i) i.focus(); }, 250);
}

/* ---------- Chrono (suspensions, exercices en secondes) ---------- */
let CH = null;
// cfg : {label, pps (points/s), make(sec) → événement, btn}
function openChrono(cfg){
  closeChrono();
  CH = {...cfg, phase:'count', timers:[]};
  const o = document.createElement('div'); o.className = 'chrono'; o.id = 'chrono';
  o.innerHTML = `<button class="icon ch-x" data-a="chCancel" aria-label="Annuler">✕</button>
    <div class="ch-lbl">${cfg.label}</div>
    <div class="ch-big" id="chBig">3</div>
    <div class="ch-pts" id="chPts">secondes</div>
    <button class="ch-stop wait" id="chStop" data-a="chStop">Prépare-toi…</button>`;
  document.body.appendChild(o);
  try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { if (CH) CH.lock = l; else l.release(); }).catch(() => {}); } catch(e){}
  sfx.count(0);
  [2,1].forEach((n,i) => CH.timers.push(setTimeout(() => { $('#chBig').textContent = n; restartAnim($('#chBig'), 'tick'); sfx.count(0); }, (i + 1)*1000)));
  CH.timers.push(setTimeout(startChrono, 3000));
}
function startChrono(){
  if (!CH) return;
  CH.phase = 'run'; CH.t0 = performance.now(); CH.lastS = 0;
  sfx.count(1); vibrate(60);
  const b = $('#chStop'); b.classList.remove('wait'); b.innerHTML = sym('✋') + ' Stop';
  $('#chrono').classList.add('run');
  const loop = now => {
    if (!CH || CH.phase !== 'run') return;
    const sec = (now - CH.t0)/1000;
    $('#chBig').textContent = sec.toLocaleString('fr-FR', {minimumFractionDigits:1, maximumFractionDigits:1});
    if (Math.floor(sec) > CH.lastS){ CH.lastS = Math.floor(sec); sfx.tick(); }
    CH.raf = requestAnimationFrame(loop);
  };
  CH.raf = requestAnimationFrame(loop);
}
function closeChrono(){
  if (!CH) return;
  CH.timers.forEach(clearTimeout); cancelAnimationFrame(CH.raf);
  try { CH.lock && CH.lock.release(); } catch(e){}
  CH = null; const o = $('#chrono'); if (o) o.remove();
}
function stopChrono(){
  if (!CH || CH.phase !== 'run') return;
  const sec = Math.round((performance.now() - CH.t0)/100)/10, cfg = CH;
  closeChrono();
  const ev = cfg.make(sec);
  if (ev.p <= 0){ sfx.undo(); toast('Trop court, pas compté'); return; }
  addEvent(ev, cfg.btn);
}

/* ---------- Mur de la séance : une prise par bloc réussi, du jaune en bas au noir en haut ---------- */
// Teintes de chaque couleur dans les dessins de prises : reflet, résine, ombre, contour
const HOLD_INK = [['#FFE989','#FFD43B','#D6A620','#C79A20'], ['#8FDEA0','#40C057','#25843B','#278B3E'], ['#83C6FC','#339AF0','#216BB7','#216FBA'],
  ['#CCB7FF','#9775FA','#6947C4','#7050C5'], ['#FF9A8B','#FA5252','#C8323F','#C43440'], ['#FFFFFF','#F1F3F5','#C2CBD4','#93A1AE'], ['#626775','#25262B','#14171D','#74808E']];
const wallHolds = new Map(); // "forme-couleur" → image
async function prepareWallHolds(){
  if (wallHolds.size) return;
  const svgs = await Promise.all(HOLD_COLORS.map(n => fetch(holdPath(HOLD_COLORS.indexOf(n))).then(r => r.text()).catch(() => '')));
  await Promise.all(svgs.flatMap((svg, shape) => !svg ? [] : HOLD_INK.map(async (ink, lv) => {
    // Recolore la forme : chaque teinte de la couleur d'origine devient la teinte correspondante de la couleur visée
    let out = svg;
    HOLD_INK[shape].forEach((hex, k) => { out = out.split(hex).join('§' + k + '§'); });
    out = out.replace(/#A7AFBA/gi, '§0§').replace(/#A2ADBB/gi, '#172B42'); // reflets particuliers de la prise noire
    ink.forEach((hex, k) => { out = out.split('§' + k + '§').join(hex); });
    if (lv === 6) out = out.replace(/(<circle[^>]*fill=")#172B42/gi, '$1#A2ADBB'); // trou visible sur une prise noire
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out);
    try { await img.decode(); wallHolds.set(shape + '-' + lv, img); } catch(e){}
  })));
}
// Hasard reproductible : le même mur à chaque aperçu de la même séance
function seeded(str){
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0)/4294967296; };
}
function drawWall(c, x, y, w, h, part, seedStr, topPad = 0){
  const rnd = seeded(seedStr), blocs = blocsOf(part).slice().sort((a, b) => a.lv - b.lv || (a.t || 0) - (b.t || 0));
  c.save();
  c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 40; c.shadowOffsetY = 12;
  c.fillStyle = '#E3E7EB'; rr(c, x, y, w, h, 36); c.fill();
  c.restore();
  c.save(); rr(c, x, y, w, h, 36); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#F1F3F5'); g.addColorStop(1, '#D9DEE3');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  // Volumes et pans inclinés du mur
  for (let i = 0; i < 5; i++){
    const px = x + rnd()*w, py = y + rnd()*h, r = (0.25 + rnd()*0.35)*Math.min(w, h), a0 = rnd()*Math.PI*2;
    c.fillStyle = 'rgba(23,43,66,' + (0.04 + rnd()*0.07).toFixed(3) + ')'; c.beginPath();
    for (let k = 0; k < 3 + (i % 2); k++){ const a = a0 + k*(Math.PI*2/(3 + (i % 2))) + rnd()*0.5; c.lineTo(px + Math.cos(a)*r, py + Math.sin(a)*r); }
    c.closePath(); c.fill();
  }
  c.strokeStyle = 'rgba(23,43,66,.10)'; c.lineWidth = 3;
  for (let i = 1; i < 3; i++){ const sx = x + w*i/3 + (rnd() - .5)*60; c.beginPath(); c.moveTo(sx, y); c.lineTo(sx + (rnd() - .5)*120, y + h); c.stroke(); }
  // Trous pour visser les prises
  const gap = Math.max(40, Math.min(w, h)/12);
  for (let row = 0, yy = y + gap/2; yy < y + h; row++, yy += gap)
    for (let xx = x + gap/2 + (row % 2)*gap/2; xx < x + w; xx += gap){
      if (rnd() < .12) continue;
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(xx, yy + 1.5, 4.2, 0, Math.PI*2); c.fill();
      c.fillStyle = '#8B95A1'; c.beginPath(); c.arc(xx, yy, 3.6, 0, Math.PI*2); c.fill();
    }
  if (!blocs.length){
    c.fillStyle = '#6B7685'; c.textAlign = 'center'; c.font = CF(900, Math.round(w/14));
    c.fillText('Séance renfo', x + w/2, y + h/2); c.restore(); return;
  }
  // Grille adaptée au nombre de blocs, remplie depuis le bas en serpentin
  const n = blocs.length, m = Math.min(w, h)*.06, ih = h - 2*m - topPad; // topPad : place laissée en haut (pastille « Objectif atteint »)
  const cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n*w/ih)))), rows = Math.ceil(n/cols);
  const cw = (w - 2*m)/cols, ch = ih/rows, size = Math.min(cw, ch)*.8, maxS = Math.min(w, h)*.24, hs = Math.min(size, maxS);
  blocs.forEach((e, i) => {
    const r = Math.floor(i/cols), inRow = Math.min(cols, n - r*cols), j = i % cols, jj = r % 2 ? inRow - 1 - j : j; // serpentin
    const cx = x + m + (cols - inRow)*cw/2 + jj*cw + cw/2 + (rnd() - .5)*(cw - hs)*.8; // dernière rangée centrée
    const cy = y + h - m - r*ch - ch/2 + (rnd() - .5)*(ch - hs)*.8;
    const img = wallHolds.get(Math.floor(rnd()*7) + '-' + e.lv) || holdImages.get(e.lv), s = hs*(.85 + rnd()*.3);
    c.save(); c.translate(cx, cy); c.rotate((rnd() - .5)*1.3);
    c.shadowColor = 'rgba(23,43,66,.35)'; c.shadowBlur = s*.12; c.shadowOffsetY = s*.07;
    if (img) c.drawImage(img, -s/2, -s/2, s, s);
    c.restore();
    if (e.fl){ // flash : petit éclair doré
      const br = Math.max(12, s*.17), bx = cx + s*.34, by = cy - s*.34;
      c.fillStyle = '#FFC800'; c.strokeStyle = '#FFFFFF'; c.lineWidth = Math.max(3, br*.22);
      c.beginPath(); c.arc(bx, by, br, 0, Math.PI*2); c.fill(); c.stroke();
      drawSymbol(c, '⚡', bx - br*.62, by - br*.62, br*1.24, '#4a3500');
    }
  });
  c.restore();
}

// Dessine la carte d'un grimpeur pour une séance. fmt : 'story' (1080×1920) ou 'sq' (1080×1080) ; vis : 'ring' ou 'wall'
async function drawCard(s, part, fmt, themeKey, vis = 'ring'){
  await cardFonts();
  const wall = vis === 'wall', curve = vis === 'curve' && sessionShape(s, part);
  const panel = wall || curve; // le mur et la courbe remplacent l'anneau dans un grand cadre
  if (wall) await prepareWallHolds();
  const T = CARD_THEMES[themeKey], sq = fmt === 'sq', W = 1080, H = sq ? 1080 : 1920, P = 80;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.textBaseline = 'middle';
  T.paint(c, W, H, avVivid(part.color));
  // v190 : plus d'objectif de points (done toujours faux) ; le score /100 au centre de sa roue (une couleur, v193)
  const sc = partScore(s, part), done = false, blocs = blocsOf(part);
  const mins = sessMin(s);
  const dur = !mins ? '–' : mins >= 60 ? `${Math.floor(mins/60)}h${String(mins%60).padStart(2,'0')}` : `${mins} min`;

  // En-tête : logo + date
  let y = sq ? 64 : 96;
  drawLogo(c, P, y, 64);
  c.textAlign = 'left'; c.fillStyle = T.brand; c.font = WF(60); c.fillText('nobbo', P + 82, y + 30);
  c.textAlign = 'right'; c.fillStyle = T.muted; c.font = CF(800, 34);
  c.fillText(new Date(s.date).toLocaleDateString('fr-FR', {weekday:'short', day:'numeric', month:'short'}), W - P, y + 34);

  // Grimpeur
  y += sq ? 112 : 150;
  await drawAvatar(c, part, P, y, 120);
  c.textAlign = 'left'; c.fillStyle = T.text; c.font = CF(900, 62); c.fillText(fitText(c, part.name, W - P*2 - 160), P + 152, y + 36);
  c.fillStyle = T.muted; c.font = CF(700, 32); c.fillText(fitText(c, s.title, W - P*2 - 160), P + 152, y + 94);
  y += 120;

  // Anneau multicolore (ou mur)
  const R = sq ? 196 : 292, LW = sq ? 42 : 56;
  const cx = sq ? P + R + LW/2 : W/2, cy = y + (sq ? 50 : 44) + R + LW/2;
  if (panel){
    const wy = y + (sq ? 50 : 30), ww = sq ? 2*R + LW : W - P*2, wh = sq ? 2*R + LW : 812;
    if (wall) drawWall(c, P, wy, ww, wh, part, s.id + '|' + (part.pid || part.name), done ? (sq ? 54 : 70) : 0);
    else drawCurve(c, P, wy, ww, wh, part, sessionShape(s, part), T, sq, done ? (sq ? 54 : 70) : 0);
    if (done){
      c.font = CF(900, sq ? 24 : 32); const lbl = 'Objectif atteint', lw = c.measureText(lbl).width + 40, lh = sq ? 42 : 56;
      c.fillStyle = '#FFC800'; rr(c, P + ww/2 - lw/2, wy + 22, lw, lh, lh/2); c.fill();
      c.textAlign = 'center'; c.fillStyle = '#4a3500'; c.fillText(lbl, P + ww/2, wy + 22 + lh/2 + 2);
    }
  } else {
  if (themeKey === 'couleur'){
    // Halo sombre derrière l'anneau : les couleurs des blocs ressortent même sur un fond de la même teinte
    const h = c.createRadialGradient(cx, cy, R*.5, cx, cy, R*1.55);
    h.addColorStop(0, 'rgba(12,14,18,.82)'); h.addColorStop(.62, 'rgba(12,14,18,.72)'); h.addColorStop(1, 'rgba(12,14,18,0)');
    c.fillStyle = h; c.fillRect(0, 0, W, H);
  }
  if (done){ c.save(); c.shadowColor = 'rgba(255,200,0,.65)'; c.shadowBlur = 50; }
  c.lineWidth = LW; c.lineCap = 'butt'; c.strokeStyle = T.track;
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI*2); c.stroke();
  if (done) c.restore();
  // Roue du score (v193, demande de l'utilisateur) : une seule couleur, remplie selon le score sur 100
  if (sc){ c.strokeStyle = T.brand; c.lineWidth = LW; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, R, -Math.PI/2, -Math.PI/2 + Math.PI*2*Math.min(1, sc/100)); c.stroke(); c.lineCap = 'butt'; }
  const lift = done ? (sq ? 30 : 26) : 8;
  c.textAlign = 'center'; c.fillStyle = T.text; c.font = CF(900, sq ? 96 : 160);
  c.fillText(String(sc), cx, cy - lift);
  c.fillStyle = T.muted; c.font = CF(800, sq ? 30 : 42);
  c.fillText('/ 100', cx, cy + (sq ? 64 : 82) - lift);
  if (done){
    c.font = CF(900, sq ? 26 : 36); const lbl = 'Objectif atteint', w = c.measureText(lbl).width + 40, h = sq ? 46 : 62, by_ = cy + (sq ? 96 : 120);
    c.fillStyle = '#FFC800'; rr(c, cx - w/2, by_ - h/2, w, h, h/2); c.fill();
    c.fillStyle = '#4a3500'; c.fillText(lbl, cx, by_ + 2);
  }
  }

  // Stats (avec le mur, le score passe dans les tuiles : les flashs sont déjà sur les prises)
  const stats = panel ? [[sc + '/100', 'score'], [String(blocs.length), blocs.length > 1 ? 'blocs' : 'bloc'], [dur, 'durée']]
    : [[String(blocs.length), blocs.length > 1 ? 'blocs' : 'bloc'], [String(blocs.filter(e => e.fl).length), 'flashs'], [dur, 'durée']];
  const tile = (x, ty, w, h, [v, l]) => {
    c.fillStyle = T.tile; rr(c, x, ty, w, h, 28); c.fill();
    c.textAlign = 'center'; c.fillStyle = T.text; c.font = CF(900, sq ? 56 : 72); c.fillText(v, x + w/2, ty + h*.43);
    c.fillStyle = T.muted; c.font = CF(800, sq ? 26 : 32); c.fillText(l, x + w/2, ty + h*.78);
  };
  if (sq){
    const x0 = cx + R + LW/2 + 50, w = W - P - x0, h = 132, top = cy - (h*3 + 40)/2;
    stats.forEach((st, i) => tile(x0, top + i*(h + 20), w, h, st));
    y = cy + R + LW/2 + 48;
  } else {
    y = panel ? y + 30 + 812 + 48 : cy + R + LW/2 + 48;
    const w = (W - P*2 - 40)/3;
    stats.forEach((st, i) => tile(P + i*(w + 20), y, w, 168, st));
    y += 168 + 48;
  }

  // Pastilles de couleur des blocs (inutiles sous le mur en Story : il les montre déjà)
  const lvs = wall && !sq ? [] : LEVELS.map((L, lv) => ({L, lv, n:blocCount(part, lv)})).filter(x => x.n);
  if (lvs.length){
    const S_ = sq ? 92 : 108, gapX = 16, rowW = lvs.length*S_ + (lvs.length - 1)*gapX;
    let x = (W - rowW)/2;
    lvs.forEach(({L, lv, n}) => {
      drawHold(c, lv, x, y - 8, S_);
      c.fillStyle = T.text; c.textAlign = 'center'; c.font = CF(900, sq ? 28 : 32); c.fillText('×' + n, x + S_/2, y + S_ + 13);
      if (lv >= part.max) drawSymbol(c, lv > part.max ? '🚀' : '⭐', x + S_ - 15, y - 12, 24, T.text);
      x += S_ + gapX;
    });
    y += S_ + (sq ? 28 : 50);
  }

  // Ligne renfo
  const pulls = pullsOf(part);
  const hangs = bestHangs(part.events), minMm = Math.min(...Object.keys(hangs).map(Number));
  const bits = [];
  if (pulls) bits.push(`${pulls} traction${pulls > 1 ? 's' : ''}`);
  if (count(part, 'push')) bits.push(`${count(part, 'push')} pompes`);
  if (count(part, 'dip')) bits.push(`${count(part, 'dip')} dips`);
  if (isFinite(minMm)) bits.push(`⏱️ ${minMm} mm · ${fmtSec(hangs[minMm])}`);
  const bar = Math.max(0, ...part.events.filter(e => e.k === 'bar' && rfPlain(e)).map(e => e.sec));
  if (bar) bits.push(`barre · ${fmtSec(bar)}`);
  if (bits.length){
    if (sq) y += 44;
    c.textAlign = 'center'; c.fillStyle = T.muted; c.font = CF(800, sq ? 32 : 36);
    c.fillText(fitText(c, bits.join('  ·  '), W - P*2), W/2, y + 10); y += 70;
  }
  if (!sq){
    // Moments forts (3 max, tant qu'il reste de la place)
    const hls = (part.hl || []).filter(hlShown).slice(0, 3);
    const hlArt = await Promise.all(hls.map(h => badgeArtOf(h) ? loadImg(badgeArtOf(h)) : null));
    hls.forEach((h, i) => {
      if (y + 76 > H - 110) return;
      c.fillStyle = T.tile; rr(c, P, y, W - P*2, 76, 24); c.fill();
      if (hlArt[i]) c.drawImage(hlArt[i], P + 10, y + 6, 64, 64);
      else {
        // Pastille de la couleur du bloc (ou dorée) à gauche
        const hc = h.lv != null ? LEVELS[h.lv].c : '#FFC800', ol = h.lv != null && T.outline[String(h.lv)];
        if (ol){ c.fillStyle = ol; rr(c, P + 16, y + 16, 48, 44, 14); c.fill(); }
        c.fillStyle = (h.lv != null && (T.seg || {})[String(h.lv)]) || hc; rr(c, P + 18, y + 18, 44, 40, 12); c.fill();
        c.textAlign = 'center'; c.font = CF(700, 26); drawSymbol(c, h.i, P + 25, y + 25, 30, h.lv != null ? LEVELS[h.lv].ink : T.text);
      }
      c.textAlign = 'left'; c.fillStyle = T.text; c.font = CF(800, 36);
      c.fillText(fitText(c, h.t, W - P*2 - 110), P + 84, y + 40);
      y += 90;
    });
  }

  // Pied de carte
  c.textAlign = 'center'; c.fillStyle = T.muted; c.font = CF(800, sq ? 26 : 30);
  c.fillText('app.nobo-app.workers.dev', W/2, H - (sq ? 40 : 70));
  return cv;
}
// Courbe de la séance : points cumulés, blocs par couleur (noir en haut), renfo en bas, pic de forme des blocs
function drawCurve(c, x, y, w, h, part, sh, T, sq, top){
  const {ev, t0, D, blocs, peak} = sh;
  c.fillStyle = T.tile; rr(c, x, y, w, h, 36); c.fill();
  const pad = sq ? 26 : 36, HS = sq ? 30 : 40;                  // marge, taille des prises de la légende
  const L = x + pad + HS + 14, Rr = x + w - pad, Tt = y + pad + top + (sq ? 34 : 44), B = y + h - pad - (sq ? 30 : 40);
  const PW = Rr - L, PH = B - Tt;
  const X = tt => L + (tt - t0)/D*PW, rowY = lv => Tt + (6 - lv)/6*(PH - 24);
  c.save();
  // Lignes des niveaux, avec la prise de chaque couleur
  c.strokeStyle = T.track; c.lineWidth = 2;
  LEVELS.forEach((_, lv) => { c.beginPath(); c.moveTo(L, rowY(lv)); c.lineTo(Rr, rowY(lv)); c.stroke(); drawHold(c, lv, x + pad, rowY(lv) - HS/2, HS); });
  c.lineWidth = 3; c.beginPath(); c.moveTo(L, B); c.lineTo(Rr, B); c.stroke();
  // Pic de forme
  if (peak){
    const a = X(peak.a), b = Math.max(a + 8, X(peak.b));
    c.globalAlpha = .16; c.fillStyle = T.brand; rr(c, a, Tt - (sq ? 30 : 40), b - a, B - Tt + (sq ? 30 : 40), 18); c.fill(); c.globalAlpha = 1;
    c.fillStyle = T.brand; c.font = CF(800, sq ? 20 : 26); c.textAlign = 'center'; c.fillText('pic de forme', (a + b)/2, Tt - (sq ? 15 : 20));
  }
  // Actions cumulées
  const maxPts = Math.max(1, ev.length); let cum = 0;
  const pts = [[X(t0), B], ...ev.map(e => { cum += 1; return [X(e.t), B - cum/maxPts*PH]; })];
  const g = c.createLinearGradient(0, Tt, 0, B); g.addColorStop(0, rgba(T.brand, .28)); g.addColorStop(1, rgba(T.brand, 0));
  c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.lineTo(pts[pts.length - 1][0], B); c.closePath(); c.fillStyle = g; c.fill();
  c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py));
  c.strokeStyle = T.brand; c.lineWidth = sq ? 5 : 7; c.lineJoin = 'round'; c.stroke();
  // Renfo (losanges sur la ligne du bas), essais ratés, blocs
  const r = sq ? 9 : 12;
  ev.filter(e => e.k !== 'bloc' && e.k !== 'fail').forEach(e => { c.save(); c.translate(X(e.t), B); c.rotate(Math.PI/4); c.fillStyle = RENFO; c.fillRect(-r*.6, -r*.6, r*1.2, r*1.2); c.restore(); });
  ev.filter(e => e.k === 'fail').forEach(e => { c.strokeStyle = LEVELS[e.lv].c; c.globalAlpha = .7; c.lineWidth = 3; c.beginPath(); c.arc(X(e.t), rowY(e.lv), r*.7, 0, Math.PI*2); c.stroke(); c.globalAlpha = 1; });
  blocs.forEach(e => {
    if (e.fl){ c.strokeStyle = '#FFC800'; c.lineWidth = sq ? 3 : 4; c.beginPath(); c.arc(X(e.t), rowY(e.lv), r + (sq ? 5 : 7), 0, Math.PI*2); c.stroke(); }
    c.fillStyle = LEVELS[e.lv].c; c.beginPath(); c.arc(X(e.t), rowY(e.lv), r, 0, Math.PI*2); c.fill();
    c.strokeStyle = e.lv >= 5 ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.stroke();
  });
  // Graduations de temps
  const step = D > 150*60000 ? 60 : D > 70*60000 ? 30 : D > 30*60000 ? 15 : D > 12*60000 ? 5 : 2;
  c.fillStyle = T.muted; c.font = CF(800, sq ? 20 : 26); c.textAlign = 'center';
  for (let m = 0; m*60000 <= D; m += step) c.fillText(m >= 60 ? `${Math.floor(m/60)}h${m%60 ? String(m%60).padStart(2, '0') : ''}` : `${m}′`, X(t0 + m*60000), B + (sq ? 20 : 26));
  c.restore();
}
const fmt_ = n => n.toLocaleString('fr-FR').replace(/ /g, ' '); // espace fine → espace normale pour le canvas

/* ---------- Signaler un bug ---------- */
function bugSheet(){
  const email = (NoboSync.user() || {}).email || '';
  openSheet(`<h2>${noboIcon('triangle-alert')} Signaler un bug</h2>
    <p class="hint lghint">Raconte ce qui s'est passé : sur quelle page, ce que tu as touché, ce que tu attendais. On joint automatiquement la version de l'appli et le modèle de ton téléphone.</p>
    <label class="lbl" for="bugmsg">Ce qui ne marche pas</label>
    <textarea id="bugmsg" class="inp bugmsg" rows="6" maxlength="4000" placeholder="Ex : en revenant à l'accueil pendant une séance, la barre du bas est remontée"></textarea>
    <label class="lbl" for="bugmail">Pour te répondre (facultatif)</label>
    <input id="bugmail" class="inp" type="email" inputmode="email" autocapitalize="off" maxlength="190" value="${esc(email)}" placeholder="toi@exemple.fr">
    <p class="lgerr" id="bugerr"></p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn" data-a="bugSend" id="bugok" disabled>Envoyer</button></div>`);
  $('#bugmsg').addEventListener('input', e => { $('#bugok').disabled = e.target.value.trim().length < 3; });
  setTimeout(() => $('#bugmsg') && $('#bugmsg').focus(), 250);
}
async function bugContext(){
  let version = '?';
  try { version = (await caches.keys()).find(k => k.startsWith('nobo-')) || '?'; } catch(e){}
  const me = meP();
  return {version, pages:BUGLOG.trail.slice(-6), errors:BUGLOG.errors.slice(), ua:navigator.userAgent.slice(0, 300),
    app:!!(navigator.standalone || matchMedia('(display-mode: standalone)').matches), screen:`${innerWidth}×${innerHeight}@${devicePixelRatio}`,
    theme:document.documentElement.dataset.theme || 'auto', online:navigator.onLine, level:me ? lvName(me.max) : null,
    sessions:S.sessions.length, live:!!cur(), retour:BUGLOG.ret ? retDiag() : null};
}
// Rôles (47_roles.sql) : admin (table admins : modération, signalements, santé, alertes), équipe (table team : nouveautés en
// test avant tout le monde), grimpeur. Admin et équipe ont le premium d'office (is_premium côté serveur). Le rôle est vu par le
// serveur (my_role) et retenu sur le téléphone pour l'affichage seulement : chaque action d'admin est revérifiée par le serveur.
// Une nouveauté en test se cache derrière isTeam() (et, si elle passe par le serveur, derrière is_team() dans ses règles).
const lsFlag = k => { try { return localStorage.getItem(k) === '1'; } catch(e){ return false; } };
const isAdminAccount = () => lsFlag('nobo.admin');
// « Mode admin » masqué (capture d'écran, démo) : les écrans d'admin disparaissent, seul l'interrupteur reste
const adminUiOff = () => { try { return localStorage.getItem('nobo.adminui') === 'off'; } catch(e){ return false; } };
const isAdmin = () => isAdminAccount() && !adminUiOff();
const isTeam = () => isAdminAccount() || lsFlag('nobo.team');
async function checkAdmin(){
  if (IS_DEMO || !NoboSync.user()) return;
  let role;
  try { role = await NoboSync.rest('POST', 'rpc/my_role', {}); }
  catch(e){ try { role = await NoboSync.rest('POST', 'rpc/is_admin', {}) === true ? 'admin' : 'grimpeur'; } catch(e2){ return; } }
  if (typeof role !== 'string') return;
  const adm = role === 'admin', team = adm || role === 'equipe';
  if (adm === isAdminAccount() && team === isTeam()) return;
  try { localStorage.setItem('nobo.admin', adm ? '1' : '0'); localStorage.setItem('nobo.team', team ? '1' : '0'); } catch(e){}
  if (V.name === 'settings' && !$('#ov')) render();
}
let BUGS = null, REPORTS = null, ERRS = null;
// Erreurs de l'appli remontées toutes seules (38_erreurs_auto.sql) : ouvertes d'abord, les corrigées repliées
const PLAT = {ios:'appli iPhone', pwa:'appli installée', web:'navigateur'};
function errCard(e){
  const ago = t => { const m = Math.round((Date.now() - Date.parse(t))/60000); return m < 60 ? `il y a ${Math.max(1, m)} min` : m < 1440 ? `il y a ${Math.round(m/60)} h` : `il y a ${Math.round(m/1440)} j`; };
  return `<div class="errcard ${e.resolved_at ? 'fixed' : ''}"><div class="er-h"><b>×${fmt(Number(e.count) || 1)}</b><small>${ago(e.last_at)} · depuis ${new Date(e.first_at).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}</small></div>
    <p class="er-m">${esc(e.message)}</p>
    <p class="bg-c">${esc([e.source && e.source + (e.line ? ':' + e.line : ''), e.page && 'page ' + e.page, e.version, PLAT[e.platform] || e.platform].filter(Boolean).join(' · '))}</p>
    ${e.stack ? `<details class="er-st"><summary>Pile d'appels</summary><pre>${esc(e.stack)}</pre></details>` : ''}
    ${e.resolved_at ? '' : `<div class="bg-b"><button class="btn dark" data-a="errResolve" data-fp="${esc(e.fp)}">Corrigée</button></div>`}</div>`;
}
function errSection(){
  if (!ERRS || !ERRS.length) return '';
  const open = ERRS.filter(e => !e.resolved_at), done = ERRS.filter(e => e.resolved_at);
  return `<h2>Erreurs de l'appli${open.length ? ` · ${open.length}` : ''}</h2><p class="hint" style="margin-top:-4px">Remontées toutes seules, anonymes. « Corrigée » la range ; si elle revient, elle se rouvre et tu es prévenu.</p>
    ${open.length ? open.map(errCard).join('') : '<div class="empty">Aucune erreur ouverte.</div>'}
    ${done.length ? `<details class="er-done"><summary>${plural(done.length, 'corrigée')}</summary>${done.map(errCard).join('')}</details>` : ''}`;
}
// Signalements d'utilisateurs (26_signaler_bloquer.sql) : copie du contenu, auteur, motif, et ce qu'on en fait
const REP_KIND = {profile:'Profil', message:'Message', comment:'Commentaire', session:'Séance'};
const REP_ACT = {close:'Classé', remove:'Contenu retiré', delete_account:'Compte supprimé'};
function reportCard(r){
  const sn = r.snapshot || {}, who = sn.who || {}, why = (REP_WHY.find(w => w[0] === r.reason) || [, r.reason])[1];
  return `<div class="bugcard ${r.status === 'open' ? 'new' : 'fixed'}"><div class="bg-h"><b>🚩 ${REP_KIND[r.kind]} de ${esc(who.name || 'compte supprimé')}</b><span class="bg-st">${r.status === 'open' ? 'À traiter' : REP_ACT[r.action] || 'Traité'}</span><small>${new Date(r.created_at).toLocaleString('fr-FR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})}</small></div>
    <p class="bg-m">${esc(why)}${r.details ? ' · ' + esc(r.details) : ''}</p>
    ${sn.body ? `<p class="bg-c">« ${esc(sn.body)} »${sn.group ? ' · groupe ' + esc(sn.group) : ''}</p>` : ''}
    ${typeof sn.photo === 'string' && sn.photo.startsWith('data:image/') ? `<img class="rep-ph" src="${esc(sn.photo)}" alt="Photo signalée">` : ''}${/^m\/[0-9a-f-]{36}$/.test(sn.photo_file || '') ? `<img class="rep-ph" data-repfile="${sn.photo_file}" alt="Photo signalée" hidden>` : ''}${sn.gif ? `<div class="rep-ph">${gifImg(sn.gif)}</div>` : ''}
    <p class="bg-c">Signalé par ${esc(sn.by || '?')}${who.code ? ' · code ami ' + esc(who.code) : ''}</p>
    ${r.status === 'open' ? `<div class="bg-b">${['message', 'comment'].includes(r.kind) ? `<button class="btn red" data-a="repAct" data-id="${r.id}" data-v="remove">Retirer le contenu</button>` : ''}<button class="btn dark" data-a="repAct" data-id="${r.id}" data-v="close">Classer</button><button class="btn dark" data-a="repAct" data-id="${r.id}" data-v="delete_account">Supprimer le compte</button></div>` : ''}</div>`;
}
const BUG_ST = {new:'Nouveau', seen:'Vu', fixed:'Corrigé'};
function bugsView(){
  const head = `<header class="top"><button class="icon" data-a="nav" data-v="settings" aria-label="Retour aux réglages">${ui('left')}</button><div class="ttl">Signalements</div><span class="icon ghost"></span></header>`;
  if (!BUGS) return head + '<main class="pad"><div class="empty">Chargement…</div></main>';
  const reps = REPORTS || [];
  if (!BUGS.length && !reps.length && !(ERRS || []).length) return head + '<main class="pad"><div class="empty"><strong>Aucun signalement.</strong>Tout roule !</div></main>';
  return head + `<main class="pad">${errSection()}${reps.length ? `<h2>Utilisateurs signalés</h2>${reps.map(reportCard).join('')}${BUGS.length ? '<h2>Bugs</h2>' : ''}` : ''}${BUGS.map(b => { const cx = b.context || {};
    return `<div class="bugcard ${b.status}"><div class="bg-h"><b>${esc(b.name || 'Sans compte')}</b><span class="bg-st">${BUG_ST[b.status]}</span><small>${new Date(b.created_at).toLocaleString('fr-FR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})}</small></div>
      <p class="bg-m">${esc(b.message)}</p>
      <p class="bg-c">${esc([cx.version, cx.app ? 'appli installée' : 'navigateur', cx.screen, cx.theme, cx.live ? 'séance en cours' : ''].filter(Boolean).join(' · '))}<br>Pages : ${esc((cx.pages || []).join(' → ') || '?')}${(cx.errors || []).length ? `<br>Erreurs : ${esc(cx.errors.join(' | '))}` : ''}<br>${esc(cx.ua || '')}</p>
      ${b.contact ? `<a class="bg-mail" href="mailto:${encodeURIComponent(b.contact)}?subject=${encodeURIComponent('Ton signalement Nobbo')}">${esc(b.contact)}</a>` : ''}
      <div class="bg-b">${['seen', 'fixed'].filter(st => st !== b.status).map(st => `<button class="btn dark" data-a="bugMark" data-id="${b.id}" data-v="${st}">${BUG_ST[st]}</button>`).join('')}</div></div>`; }).join('')}</main>`;
}

/* ---------- Santé de Nobbo (admins, 45_sante_et_compteurs.sql) ----------
   Surveillance (l'appli, les notifications, la base, les tâches automatiques) et compteurs d'usage anonymes par semaine. */
let HEALTH = null, CERTS = null; // CERTS : comptes certifiés (54), avec prénom et code, pour les admins
const HC_NAMES = {appli:'L’appli (Cloudflare)', notifications:'Les notifications (fonction push)', base:'La base de données', taches:'Les tâches automatiques'};
function healthView(){
  const head = `<header class="top"><button class="icon" data-a="nav" data-v="settings" aria-label="Retour aux réglages">${ui('left')}</button><div class="ttl">Santé de Nobbo</div><span class="icon ghost"></span></header>`;
  if (!HEALTH) return head + '<main class="pad"><div class="empty">Chargement…</div></main>';
  if (HEALTH.err) return head + '<main class="pad"><div class="empty"><strong>Impossible de charger.</strong>Vérifie le réseau et réessaie.</div></main>';
  const H = HEALTH, n = v => Math.max(0, Math.round(+v || 0)).toLocaleString('fr-FR');
  const when = iso => iso ? new Date(iso).toLocaleString('fr-FR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}) : '';
  const wk = d => /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', {day:'numeric', month:'short'}) : '?';
  const checks = (H.checks || []).map(c => `<div class="srow hc"><span class="ri"><i class="hdot ${c.ok === false ? 'ko' : c.ok ? 'ok' : ''}" aria-label="${c.ok === false ? 'En panne' : c.ok ? 'OK' : 'Pas encore vérifié'}"></i></span><b>${esc(HC_NAMES[c.name] || c.name)}<small>${esc(c.detail || 'Pas encore vérifié')}${c.at ? ' · ' + when(c.at) : ''}</small></b></div>`).join('');
  const t = H.totals || {}, tot = [['comptes', 'comptes'], ['amities', 'amitiés'], ['groupes', 'groupes'], ['notifs', 'avec notifications'], ['defis', 'défis en cours']]
    .map(([k, l]) => `<div><b>${n(t[k])}</b><small>${l}</small></div>`).join('');
  const rows = [...(H.weeks || []), ...(H.archive || [])].map((w, i) => `<tr${i === 0 ? ' class="cur"' : ''}><td>${wk(w.week)}${i === 0 ? '<small>en cours</small>' : ''}</td><td>${n(w.actifs)}</td>
    <td>${+w.avant ? n(w.revenus) + '/' + n(w.avant) : '–'}</td><td>${n(w.seances)}</td><td>${n(w.nouveaux)}</td><td>${n(w.defis)}</td><td>${n(w.messages)}</td><td>${n(w.bravos)}</td></tr>`).join('');
  const alerts = (H.alerts || []).map(a => `<div class="bugcard ${a.resolved_at ? 'fixed' : 'new'}"><div class="bg-h"><b>${esc(a.title)}</b><small>${when(a.created_at)}</small></div>${a.body ? `<p class="bg-m">${esc(a.body)}</p>` : ''}</div>`).join('');
  return head + `<main class="pad">
    <h2>État</h2><div class="list">${checks || '<div class="empty">Pas encore de vérification (toutes les 10 min).</div>'}</div>
    <h2>Grimpeurs</h2><div class="htot">${tot}</div>
    <div class="hwrap"><table class="htab"><thead><tr><th>Semaine du</th><th>Actifs</th><th>Revenus</th><th>Séances</th><th>Nouveaux</th><th>Défis</th><th>Messages</th><th>Bravos</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="hint">Chiffres globaux calculés par le serveur, sans suivre personne. Actif : au moins une séance dans la semaine. Revenus : actifs qui l'étaient déjà la semaine d'avant.</p>
    <h2>Alertes</h2>${alerts || '<div class="empty">Aucune alerte. Tout roule !</div>'}
    <h2>Équipe</h2>
    <p class="hint">L'équipe voit les nouveautés en test avant tout le monde et a le premium offert, sans aucun accès à la modération.
      Ajoute quelqu'un avec son code ami. Les admins s'ajoutent à part.</p>
    <div class="list">${(H.team || []).map(m => `<div class="srow"><span class="ri">${sym(m.role === 'admin' ? '🛡️' : '🧠')}</span><b>${esc(m.name)}<small>${m.role === 'admin' ? 'Admin' : 'Équipe'} · code ${esc(m.code)}</small></b>${m.role === 'equipe' ? `<button class="btn dark sm" data-a="teamDel" data-code="${esc(m.code)}">Retirer</button>` : ''}</div>`).join('')}</div>
    <div class="teamadd"><input class="inp" id="teamcode" placeholder="Code ami (6 caractères)" maxlength="6" autocomplete="off" autocapitalize="characters" aria-label="Code ami à ajouter à l'équipe"><button class="btn" data-a="teamAdd">Ajouter</button></div>
    <h2>Certifiés</h2>
    <p class="hint">La pastille dit que le compte est bien la personne ou la salle qu'il prétend être (pas une recommandation). Vérifie avant :
      une salle écrit depuis son adresse ou son site officiel, une personne depuis son compte public officiel. Certifier à nouveau change le type.</p>
    <div class="list">${(CERTS || []).map(m => `<div class="srow"><span class="ri">${certSeal(22)}</span><b>${esc(m.name)}<small>${esc(CERT_K[m.kind] || '')}${m.label ? ' · ' + esc(m.label) : ''} · code ${esc(m.code)}</small></b><button class="btn dark sm" data-a="certDel" data-code="${esc(m.code)}">Retirer</button></div>`).join('') || '<div class="empty">Personne pour l’instant.</div>'}</div>
    <div class="certadd"><input class="inp" id="certcode" placeholder="Code ami (6 caractères)" maxlength="6" autocomplete="off" autocapitalize="characters" aria-label="Code ami à certifier">
      <select class="inp" id="certkind" aria-label="Type de certification">${Object.entries(CERT_K).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
      <input class="inp" id="certlabel" placeholder="Précision (facultatif) : la salle, où il ouvre…" maxlength="60" autocomplete="off" aria-label="Précision">
      <button class="btn" data-a="certAdd">Certifier</button></div>
  </main>`;
}
// Admins, à l'ouverture : alertes en cours (au cas où la notification n'a pas pu partir, par exemple fonction push en panne)
function healthCheck(){
  if (IS_DEMO || !isAdmin() || !NoboSync.user()) return;
  NoboSync.rest('POST', 'rpc/health_open', {}).then(list => {
    if (!Array.isArray(list) || !list.length) return;
    let seen = ''; try { seen = localStorage.getItem('nobo.sante') || ''; } catch(e){}
    if (String(list[0].id) === seen) return;
    try { localStorage.setItem('nobo.sante', String(list[0].id)); } catch(e){}
    toast(String(list[0].title || '').slice(0, 80) + (list.length > 1 ? ` (+${list.length - 1})` : ''), () => A.openHealth());
  }).catch(() => {});
}

/* ---------- Conditions d'utilisation (cgu.html) ----------
   Version acceptée gardée dans le compte (S.terms, synchronisé) et sur le téléphone (nobo.terms : cochée à la connexion, avant que le
   compte soit relu). Un compte connecté sans la version actuelle voit une fenêtre à accepter une fois (Apple : contenus publiés par les
   utilisateurs = conditions acceptées, tolérance zéro). Changer TERMS_V redemande l'accord à tout le monde. */
const TERMS_V = '2026-10-25';
function termsAgree(){
  try { localStorage.setItem('nobo.terms', TERMS_V); } catch(e){}
  if ((S.terms || {}).v !== TERMS_V){ S.terms = {v:TERMS_V, at:Date.now()}; save(); }
}
let TERMS_TRY = 0;
function termsCheck(){
  if (IS_DEMO || !NoboSync.user() || !S.onboarded || (S.terms || {}).v === TERMS_V) return;
  let ls = null; try { ls = localStorage.getItem('nobo.terms'); } catch(e){}
  if (ls === TERMS_V) return termsAgree();
  // Pas par-dessus une autre fenêtre (création du profil, connexion…) ni pendant une séance : on réessaie un peu plus tard
  if ($('#ov') || V.name === 'session' || V.onboard){ if (TERMS_TRY++ < 40) setTimeout(termsCheck, 15000); return; }
  openSheet(`<h2>Conditions d'utilisation</h2>
    <p class="hint lghint">Pour que Nobbo reste un endroit sympa, on a écrit nos conditions d'utilisation. Elles reprennent les règles de la communauté :
      respect des autres, rien de choquant, pas de spam, et <b>tolérance zéro envers les contenus et comportements abusifs</b>.</p>
    <p class="hint"><a href="${pageUrl('cgu')}">Lire les conditions d'utilisation</a> · <a href="${pageUrl('confidentialite')}">Politique de confidentialité</a></p>
    <label class="lgterms"><input type="checkbox" id="tmok" data-a="termsBox"><span>J'accepte les conditions d'utilisation et la politique de confidentialité.</span></label>
    <p class="lgerr" id="tmerr"></p>
    <div class="row"><button class="btn" data-a="termsAccept" id="tmgo" disabled>J'accepte</button></div>`);
}

/* ---------- Visite guidée (premier lancement) ----------
   Deux temps : l'accueil, juste après la création du profil ; puis la première séance (toucher une couleur, appui long pour
   le style, Flash et Essai raté, renforcement, terminer). Vue ou passée, elle ne revient plus (S.tour, synchronisé).
   Réglages → Guide → « Revoir la visite guidée » la relance, même avec des séances. */
let TOUR = null, tourTimer = null, TOUR_AGAIN = false;
const TOURS = {
  home:() => [
    {sel:'.nvplus', t:'Lance ta séance', p:'Le bouton du milieu démarre une séance. À la fin, un score sur 100 dit l’effort que tu as fourni, à ton niveau.'},
    {sel:'.nav [data-v=friends]', t:'Tes amis', p:NoboSync.user() ? 'Ajoute tes potes avec ton QR code, suis leurs séances, dis-leur bravo et écris-leur.'
      : 'Connecte-toi dans Réglages pour ajouter tes potes, suivre leurs séances et leur écrire.'},
    {sel:'.nav [data-v=profiles]', t:'Ton profil', p:'Ta carte de grimpeur, tes bilans, tes progrès et tes réglages.'},
  ],
  session:() => {
    const part = cur().parts[V.tab || 0], lv = Math.max(0, Math.min(LEVELS.length - 1, part.max)), b = `#blocs [data-a=bloc][data-lv="${lv}"]`;
    return [
      {sel:b, t:'Un bloc réussi ?', p:`Touche sa couleur : l’anneau se remplit de la couleur des blocs que tu fais. Les blocs à ton niveau comptent le plus dans ton score.`},
      {sel:b, press:true, t:'Appui long : le style', p:'Garde le doigt appuyé sur une couleur, puis glisse jusqu’au style du bloc : dalle, dévers, dyna… Tes antistyles sont mis en avant dans tes bilans.'},
      {sel:'.modes', t:'Flash et Essai raté', p:'Flash : réussi du premier coup. Essai raté : il compte dans ton score, l’effort compte même sans réussir. Choisis le mode, puis touche la couleur.'},
      {sel:'#failbtn', press:true, t:'Plusieurs d’affilée', p:'Appui long sur Essai raté (ou Flash) : choisis l’écart (auto, 1, 2, 3 ou 5 min), puis touche la couleur autant de fois. Ils sont répartis dans le temps, comme pendant ta séance.'},
      {sel:'.endbar [data-a=mode]', t:'Renforcement', p:'Tractions, pompes, suspensions, gainage… Ton renfo compte aussi dans ton score et dans l’anneau.'},
      {sel:'.endbar [data-a=finish]', t:'Terminer', p:'Une erreur ? Touche l’action dans la liste pour la retirer. Fini ? « Terminer la séance » t’emmène au récap : ton score sur 100, tes records et tes moments forts.', last:'C’est parti !'},
    ];
  },
};
function tourSoon(ms = 700){ clearTimeout(tourTimer); tourTimer = setTimeout(tourCheck, ms); }
function tourCheck(){
  if (TOUR || $('#ov') || WHEEL || !S.onboarded || !meP()) return;
  const seen = S.tour || {}, fresh = TOUR_AGAIN || !S.sessions.some(s => s.done);
  const key = V.name === 'home' && !seen.home && fresh ? 'home'
    : V.name === 'session' && !seen.session && fresh && cur() && !cur().editing ? 'session' : null;
  if (!key) return;
  const steps = TOURS[key]().filter(st => $(st.sel)); if (!steps.length) return;
  TOUR = {key, steps, i:0}; tourShow();
}
function tourShow(){
  const st = TOUR && TOUR.steps[TOUR.i], el = st && $(st.sel); if (!el) return tourEnd();
  let o = document.getElementById('tour');
  if (!o){ o = document.createElement('div'); o.id = 'tour'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); document.body.appendChild(o); }
  el.scrollIntoView({block:'center'});
  setTimeout(() => {
    if (!TOUR || TOUR.steps[TOUR.i] !== st) return;
    const n = TOUR.steps.length, last = TOUR.i === n - 1;
    o.innerHTML = `<div class="tour-hole${st.press ? ' press' : ''}"><i></i></div><div class="tour-tip"><b>${st.t}</b><p>${st.p}</p>
      <div class="tour-nav"><span>${TOUR.i + 1}/${n}</span>${last ? '' : '<button class="tour-skip" data-a="tourSkip">Passer</button>'}<button class="btn" data-a="tourNext">${last ? st.last || 'Compris' : 'Suivant'}</button></div></div>`;
    tourPlace();
  }, 280);
}
// Le rond suit l'élément, cherché à chaque fois : la page peut être redessinée pendant la visite (barre du bas, relecture des amis)
function tourPlace(){
  const o = document.getElementById('tour'), st = TOUR && TOUR.steps[TOUR.i], el = st && $(st.sel), h = o && o.querySelector('.tour-hole'), tip = o && o.querySelector('.tour-tip');
  if (!h || !tip || !el) return;
  const r = el.getBoundingClientRect(), pad = 6, below = r.bottom + 210 < innerHeight;
  const key = [r.left, r.top, r.width, r.height, innerHeight].map(Math.round).join();
  if (h.dataset.k === key) return; h.dataset.k = key;
  Object.assign(h.style, {left:r.left - pad + 'px', top:r.top - pad + 'px', width:r.width + pad*2 + 'px', height:r.height + pad*2 + 'px'});
  Object.assign(tip.style, below ? {top:Math.round(r.bottom + pad + 12) + 'px', bottom:''} : {bottom:Math.round(innerHeight - r.top + pad + 12) + 'px', top:''});
}
setInterval(() => { if (TOUR) tourPlace(); }, 300);
function tourEnd(){
  const o = document.getElementById('tour'); if (o) o.remove();
  if (!TOUR) return;
  S.tour = {...(S.tour || {}), [TOUR.key]:true}; TOUR = null;
  if (S.tour.home && S.tour.session) TOUR_AGAIN = false;
  save();
}
addEventListener('resize', () => { if (TOUR) tourPlace(); });
