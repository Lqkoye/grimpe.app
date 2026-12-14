/* Nobbo · Séance partagée en direct (v196, migration 53 ; ouverte à tous en v197, migration 55).
   Une séance à plusieurs s'ouvre aussi sur le téléphone de chaque ami qui a accepté l'invitation : il y note SES blocs, l'organisateur
   les voit en quelques secondes, et inversement. L'organisateur note pour tout le monde ; un invité n'écrit que sa partie (le serveur
   le vérifie) et voit les autres en lecture seule. Ajouter ou retirer quelqu'un, mettre en pause, terminer pour tous : l'organisateur.

   Chaque action porte un identifiant (e.i, posé ici). À chaque save(), spDiff compare les parties que ce téléphone peut écrire avec ce
   qu'il sait déjà parti (base) : ce qui a changé va dans une file gardée sur le téléphone (nobo.sp), envoyée par rpc/live_sync, qui
   renvoie dans le même appel ce que les autres ont changé. Action par action, la dernière écriture gagne ; une modification pas encore
   partie l'emporte sur ce qui arrive. Sans réseau, on continue de noter : la file part au retour, et une relecture complète (au
   lancement, au retour, toutes les 90 s) rattrape tout écart.

   Organisateur : spRole 'host' dès qu'un ami de la séance peut encore la recevoir ; il publie la séance (live_put : titre, salle,
   pauses, grimpeurs) et toutes les parties. Invité : s.sp = {h: organisateur, s: sa séance} ; sa séance locale ('x' + organisateur
   + '-' + séance, comme une séance reçue) ne contient que sa partie, les autres vivent en mémoire (SPM.others).
   Fin : l'organisateur termine → fin chez chacun (ou « Continue » : sa séance devient la sienne) ; un invité qui termine avant garde
   sa séance avec ses horaires (p.own chez l'organisateur : plus rien à lui envoyer). */
'use strict';
const SP_K = 'nobo.sp';
// Par séance locale : {h: organisateur, s: id de sa séance, q: {grimpeur|action: action ou null}, wm: repère, init, left, end}
let SP = (() => { try { const v = JSON.parse(localStorage.getItem(SP_K)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } })();
// En mémoire seulement : ce qui est déjà parti (base), les autres grimpeurs (invité), les invités passés (organisateur)
const SPM = {}, SP_TRY = {};
let SP_QUIET = false, SP_T = null;
const spKeep = () => { try { Object.keys(SP).length ? localStorage.setItem(SP_K, JSON.stringify(SP)) : localStorage.removeItem(SP_K); } catch(e){} };
const spOn = () => !IS_DEMO && !!NoboSync.user();
const spKey = p => p.friend ? 'f:' + p.friend : String(p.pid);
const spLid = (h, sid) => 'x' + String(h).slice(0, 8) + '-' + sid;
const spId = () => Math.random().toString(36).slice(2, 10);
const spMem = lid => SPM[lid] || (SPM[lid] = {base:new Map(), others:new Map(), parts:[], mem:{}, now:0, last:0, full:0, busy:false, seeded:false, ok:false});
const spPartOf = key => key.slice(0, key.lastIndexOf('|'));
const spCall = (fn, body) => NoboSync.rest('POST', 'rpc/' + fn, body);
// 'host' : j'organise et un ami peut encore recevoir la séance ; 'in' : je suis dans la séance d'un ami ; sinon rien à partager
function spRole(s){
  if (!s || s.done || s.editing || !spOn()) return null;
  if (s.sp) return 'in';
  return s.parts.some(p => p.friend && !p.declined && !p.cancelled && !p.sent && !p.own) ? 'host' : null;
}
// Les parties que ce téléphone peut écrire : [clé du grimpeur, partie]
function spMine(s, role){
  if (role === 'host') return s.parts.map(p => [spKey(p), p]);
  return [['f:' + NoboSocial.uid(), s.parts.find(p => p.pid === S.me) || s.parts[0]]];
}
function spEntry(s, role){
  return SP[s.id] || (SP[s.id] = role === 'host' ? {h:NoboSocial.uid(), s:s.id, q:{}} : {h:s.sp.h, s:s.sp.s, q:{}, init:1});
}
/* ---------- Ce qui a changé sur ce téléphone ---------- */
// Appelé par save() (base.js), avant l'écriture : les nouvelles actions reçoivent leur identifiant
function spSoon(){
  if (SP_QUIET) return;
  const s = cur(), role = spRole(s);
  if (role && spDiff(s, role)) spKick();
}
function spDiff(s, role){
  const st = spEntry(s, role), m = spMem(s.id), parts = spMine(s, role), seen = new Set();
  // Appli relancée : ce qui est sur le téléphone est tenu pour déjà parti (la file gardée dit le reste, la relecture complète corrige)
  const seed = !m.seeded && !!st.init;
  let dirty = false;
  parts.forEach(([k, p]) => p.events.forEach(e => {
    const w = NoboSocial.cleanEvent(e); if (!w) return;
    if (!e.i) e.i = spId();
    const key = k + '|' + e.i, j = JSON.stringify(w); seen.add(key);
    if (m.base.get(key) === j) return;
    m.base.set(key, j);
    if (!seed){ st.q[key] = w; dirty = true; }
  }));
  if (!seed){
    const keys = new Set(parts.map(x => x[0]));
    m.base.forEach((j, key) => { if (!seen.has(key) && keys.has(spPartOf(key))){ m.base.delete(key); st.q[key] = null; dirty = true; } });
  }
  m.seeded = true;
  if (!st.init){ st.init = 1; dirty = true; }
  if (dirty) spKeep();
  return dirty;
}
/* ---------- La séance publiée par l'organisateur ---------- */
const spAv = p => p.pid === S.me && meP() ? publicAv(meP()) : isPh(p.av) && !p.friend ? 'gobi' : p.av || 'gobi';
function spMeta(s){
  return {title:String(s.title || '').slice(0, 80), date:s.date, ...(isGraded(s) ? {sys:s.sys} : {}), ...(sGym(s) ? {gym:sGym(s).slice(0, 40)} : {}),
    ...(s.pauses && s.pauses.length ? {pauses:s.pauses.slice(-40).map(p => ({a:p.a, ...(p.b ? {b:p.b} : {})}))} : {}), ...(s.done ? {end:s.end || Date.now()} : {}),
    parts:s.parts.slice(0, 20).map(p => ({k:spKey(p), name:String(p.name || '').slice(0, 30), av:spAv(p), color:p.color || '', max:p.max,
      ...(p.friend ? {u:p.friend} : p.pid === S.me ? {u:NoboSocial.uid()} : {}), ...(p.from ? {from:p.from} : {}), ...(p.to ? {to:p.to} : {}), ...(p.relay ? {relay:true} : {})}))};
}
// Venue d'un autre téléphone : seuls les champs connus sont gardés, textes bornés, nombres vérifiés
function spCleanMeta(x){
  x = x && typeof x === 'object' ? x : {};
  const num = v => Number.isFinite(+v) && +v > 0 ? +v : 0, str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  return {title:str(x.title, 80), date:num(x.date), gym:str(x.gym, 40).trim(), end:num(x.end), sys:['font', 'v'].includes(x.sys) ? x.sys : '',
    pauses:(Array.isArray(x.pauses) ? x.pauses.slice(-40) : []).filter(p => p && num(p.a)).map(p => ({a:num(p.a), ...(num(p.b) ? {b:num(p.b)} : {})})),
    parts:(Array.isArray(x.parts) ? x.parts.slice(0, 20) : []).filter(p => p && typeof p.k === 'string' && p.k).map(p => ({k:str(p.k, 60), name:str(p.name, 30) || 'Ami', av:str(p.av, 80) || 'gobi',
      color:safeColor(p.color, '#BEEAE6'), max:Math.min(6, Math.max(0, Math.round(num(p.max)))), u:/^[\w-]{1,40}$/.test(p.u || '') ? p.u : '', from:num(p.from), to:num(p.to), relay:p.relay === true}))};
}
/* ---------- Envoi et relecture ---------- */
function spKick(ms = 350){ clearTimeout(SP_T); SP_T = setTimeout(spTick, ms); }
function spTick(){
  if (IS_DEMO || !NoboSync.user()) return;
  const s = cur(), role = spRole(s);
  if (role && !SP[s.id]) spDiff(s, role);
  const vis = document.visibilityState === 'visible', online = navigator.onLine !== false;
  Object.keys(SP).forEach(lid => {
    const st = SP[lid], m = spMem(lid), act = !!role && s.id === lid;
    const pend = Object.keys(st.q || {}).length > 0 || !!st.left || !!st.end;
    if (!act && !pend){ delete SP[lid]; delete SPM[lid]; spKeep(); return; }
    if (m.busy || m.off || !online) return;
    const idle = Date.now() - m.last;
    // Rythme : 3 s sur l'écran Séance dès que quelqu'un d'autre est là, 8 s en l'attendant, 12 s ailleurs dans l'appli
    const every = !act ? 15000 : !vis ? Infinity : V.name !== 'session' ? 12000 : role === 'in' || spAnyone(m) ? 3000 : 8000;
    // Pendant une bulle « Annuler », rien ne part (comme la synchro) : la suppression n'existe pas encore pour les autres
    const push = pend && !(UNDO && act) && idle >= (m.err ? 6000 : 300);
    if (push || idle >= (m.err ? Math.max(every, 6000) : every)) spRun(lid, act ? s : null, act ? role : null);
  });
}
const spAnyone = m => Object.values(m.mem).some(x => !x.left && m.now - x.seen < 60000);
async function spRun(lid, s, role){
  const st = SP[lid], m = spMem(lid); if (!st || m.busy) return;
  m.busy = true; m.last = Date.now();
  try {
    const host = st.h === NoboSocial.uid();
    let put = null;
    if (host){
      const src = s || S.sessions.find(x => x.id === lid);
      if (src){
        const meta = spMeta(src); put = JSON.stringify(meta) + (st.end ? '!' : '');
        if (m.put !== put){ await spCall('live_put', {p_session:st.s, p_meta:meta, p_ended:!!st.end}); m.put = put; }
      } else { st.q = {}; delete st.end; spKeep(); return; } // séance supprimée depuis : plus rien à publier
    }
    const sent = {}; if (!(UNDO && s)) Object.keys(st.q).slice(0, 300).forEach(k => { sent[k] = st.q[k]; });
    const keys = Object.keys(sent), full = !st.wm || !m.ok || Date.now() - m.full > 90e3;
    const r = await spCall('live_sync', {p_host:st.h, p_session:st.s, p_since:full ? null : st.wm, p_ops:keys.map(k => ({p:spPartOf(k), i:k.slice(k.lastIndexOf('|') + 1), d:sent[k]})), p_left:!!st.left});
    m.err = false;
    if (SP[lid] !== st) return; // séance retirée entre-temps
    keys.forEach(k => { if (st.q[k] === sent[k]) delete st.q[k]; });
    if (!r || r.none){
      st.q = {}; delete st.left; delete st.end;
      if (s && role === 'in') spGone(s); else if (s && host) m.off = true;
      spKeep(); return;
    }
    if (st.left) delete st.left;
    if (st.end && put && m.put === put) delete st.end;
    if (r.now){ st.wm = new Date(Date.parse(r.now) - 5000).toISOString(); m.now = Date.parse(r.now); }
    if (full) m.full = Date.now();
    m.ok = true;
    // La séance a pu se terminer, ou changer, pendant l'appel : on ne touche qu'une séance toujours en cours
    if (s && cur() === s && spRole(s) === role) spApply(s, role, st, m, r, full);
    spKeep();
  } catch(e){
    m.err = true;
    const msg = String(e && e.message || '');
    // Refus du serveur (pas un souci de réseau) : la file ne doit pas tourner en boucle
    if (/forbidden_part|invalid_op|too_many|invalid_meta|invalid_session/.test(msg)){ st.q = {}; spKeep(); }
    // Tout autre refus (trop de séances, fonction absente) : on n'insiste pas jusqu'à la relance de l'appli
    else if (e && e.status >= 400 && e.status < 500) m.off = true;
  } finally { m.busy = false; }
}
// Ce que le serveur renvoie, appliqué à la séance du téléphone
function spApply(s, role, st, m, r, full){
  const mine = new Map(spMine(s, role)), srv = new Set(), before = spSig(s, m);
  let changed = false, other = false;
  if (role === 'in'){
    const meta = spCleanMeta(r.meta), me = meta.parts.find(p => p.k === 'f:' + NoboSocial.uid());
    if (!me) return spGone(s);
    m.parts = meta.parts;
    if (meta.title && meta.title !== s.title){ s.title = meta.title; changed = true; }
    if (JSON.stringify(meta.pauses) !== JSON.stringify((s.pauses || []).map(p => ({a:p.a, ...(p.b ? {b:p.b} : {})})))){ meta.pauses.length ? s.pauses = meta.pauses : delete s.pauses; changed = true; }
    if (r.ended || meta.end){ spRows(s, role, st, m, r.events, mine, srv); return spClose(s, meta.end, me.relay); }
  }
  const x = spRows(s, role, st, m, r.events, mine, srv); changed = changed || x.changed; other = x.other;
  // Relecture complète : ce que j'ai et que le serveur n'a pas (envoi perdu) repart
  if (full) m.base.forEach((j, key) => { if (!srv.has(key) && !(key in st.q) && mine.has(spPartOf(key))) st.q[key] = JSON.parse(j); });
  if (role === 'host'){
    const was = spAnyone(m), now = Date.parse(r.now) || Date.now();
    m.mem = {}; (Array.isArray(r.members) ? r.members : []).forEach(x => { if (x && typeof x.u === 'string') m.mem[x.u] = {seen:Date.parse(x.seen) || 0, left:x.left ? Date.parse(x.left) || now : 0}; });
    // Un invité a terminé de son côté : sa séance est déjà chez lui, plus rien à lui envoyer
    s.parts.forEach(p => { const x = p.friend && m.mem[p.friend]; if (x && x.left && !p.own){ p.own = x.left; p.to = p.to || Math.min(x.left, Date.now()); changed = true; toast(`🏁 ${p.name} a terminé sa séance`); } });
    if (was !== spAnyone(m)) other = true;
  }
  if (changed){ SP_QUIET = true; try { save(); } finally { SP_QUIET = false; } }
  if (changed || other) spRefresh(s, before !== spSig(s, m));
}
function spRows(s, role, st, m, rows, mine, srv){
  let changed = false, other = false;
  (Array.isArray(rows) ? rows : []).forEach(r => {
    if (!r || typeof r.p !== 'string' || typeof r.i !== 'string' || !r.i || r.i.length > 24 || r.p.length > 60) return;
    const key = r.p + '|' + r.i, p = mine.get(r.p); srv.add(key);
    if (!p){
      // Partie d'un autre grimpeur : un invité la voit, sans pouvoir la modifier
      if (role !== 'in') return;
      let L = m.others.get(r.p); if (!L) m.others.set(r.p, L = new Map());
      const w = r.g ? null : NoboSocial.cleanEvent(r.d);
      if (w) L.set(r.i, w); else L.delete(r.i);
      other = true; return;
    }
    if (key in st.q) return; // ma modification pas encore partie l'emporte
    const at = p.events.findIndex(e => e.i === r.i);
    if (r.g){ if (at >= 0){ p.events.splice(at, 1); changed = true; } m.base.delete(key); return; }
    const w = NoboSocial.cleanEvent(r.d); if (!w) return;
    const j = JSON.stringify(w); if (at >= 0 && m.base.get(key) === j) return;
    // Modifiée en place : une série ou une rafale en cours garde la main sur le même objet ; le projet lié reste (propre au téléphone)
    if (at >= 0){ const e = p.events[at], keep = {i:e.i, ...(e.prj ? {prj:e.prj} : {})}; Object.keys(e).forEach(k => delete e[k]); Object.assign(e, w, keep); }
    else p.events.push({...w, i:r.i});
    m.base.set(key, j); changed = true;
  });
  return {changed, other};
}
/* ---------- Invité : rejoindre, quitter, fin ---------- */
// Une invitation acceptée dont l'organisateur partage la séance en direct : elle s'ouvre ici. loud = je viens d'accepter.
// Un seul passage à la fois : accepter l'invitation relance la relecture des amis, qui vérifie aussi (SP_LOUD = je viens d'accepter)
let spJoinP = null, SP_LOUD = 0;
function spJoinCheck(loud, only){
  if (loud) SP_LOUD = Date.now();
  return spJoinP || (spJoinP = spJoinRun(only).finally(() => { spJoinP = null; }));
}
async function spJoinRun(only){
  if (!spOn() || !meP()) return false;
  const loud = Date.now() - SP_LOUD < 8000;
  {
    for (const inv of NoboSocial.acceptedInvites()){
      if (only && inv.id !== only) continue;
      const lid = spLid(inv.from_user, inv.session_id);
      if (S.sessions.some(x => x.id === lid) || (S.tomb || {})[lid] || SP[lid]) continue;
      if (!loud && Date.now() - (SP_TRY[lid] || 0) < 20000) continue;
      SP_TRY[lid] = Date.now();
      let r = null; try { r = await spCall('live_sync', {p_host:inv.from_user, p_session:inv.session_id, p_since:null, p_ops:[], p_left:false}); } catch(e){ continue; }
      if (!r || r.none || r.ended) continue;
      const meta = spCleanMeta(r.meta), mine = meta.parts.find(p => p.k === 'f:' + NoboSocial.uid()), from = inv.from_name || (NoboSocial.account(inv.from_user) || {}).name || 'ton ami';
      if (!mine || meta.end || (Array.isArray(r.members) && r.members.some(x => x && x.u === NoboSocial.uid() && x.left))) continue;
      if (cur()){ if (loud) toast(`🧗 Termine d’abord ta séance en cours pour rejoindre celle de ${from}`); continue; }
      const me = meP(), gym = meta.gym ? addGym(meta.gym) : null;
      const s = {id:lid, title:meta.title || dayTitle(meta.date || Date.now()), date:meta.date || Date.now(), done:false, from, sp:{h:inv.from_user, s:inv.session_id},
        ...(gym ? {gym, gymN:gymName(gym)} : {}), ...(meta.pauses.length ? {pauses:meta.pauses} : {}),
        parts:[{pid:me.id, name:me.name, emoji:me.emoji, av:me.av || 'gobi', color:me.color, max:me.max, goal:goalOf(me), gv:4, events:[], hl:[], ...(mine.from ? {from:mine.from} : {})}]};
      // Séance cotée chez l'organisateur : même système ici, à partir de ma cotation max (cotations.js)
      if (meta.sys){ s.sys = meta.sys; setPartGmax(s, s.parts[0], profGmax(me, s.sys)); }
      S.sessions.push(s); S.sessions.sort((a, b) => a.date - b.date); S.activeId = lid;
      const st = SP[lid] = {h:inv.from_user, s:inv.session_id, q:{}, init:1}, m = spMem(lid);
      m.seeded = true; m.ok = true; m.full = Date.now(); m.parts = meta.parts; m.last = Date.now();
      if (r.now){ st.wm = new Date(Date.parse(r.now) - 5000).toISOString(); m.now = Date.parse(r.now); }
      spRows(s, 'in', st, m, r.events, new Map(spMine(s, 'in')), new Set());
      spKeep(); SP_QUIET = true; try { save(); } finally { SP_QUIET = false; }
      sfx.start(); vibrate([30, 40, 30]);
      if (loud || V.name === 'session'){ if ($('#ov')) closeSheet(); go({name:'session', tab:0}); toast(`🧗 Tu es dans la séance de ${from} : note tes blocs ici`); }
      else { toast(`🧗 Tu es dans la séance de ${from} : note tes blocs ici`, () => go({name:'session', tab:0})); if (!$('#ov') && V.name === 'home') render(); }
      return true;
    }
  }
  return false;
}
// Je termine (ou je quitte) avant les autres : l'organisateur l'apprend, ma séance redevient une séance à moi, avec mes horaires
function spLeft(s){
  if (!s || !s.sp) return;
  const st = SP[s.id] || (SP[s.id] = {h:s.sp.h, s:s.sp.s, q:{}, init:1});
  st.left = 1; delete s.sp; delete SPM[s.id]; spKeep(); spKick();
  const p = s.parts[0]; if (p && p.events.length) s.date = partSpan({...s, end:null}, p).date;
}
// Rien noté : la séance est simplement retirée de mon téléphone
function spQuit(s){
  spLeft(s); S.sessions = S.sessions.filter(x => x !== s); tomb(s.id); S.activeId = null; save(); sfx.undo(); go({name:'home'});
}
// La séance ne m'est plus ouverte (retiré par l'organisateur, séance abandonnée) : ce que j'ai noté reste, rien que pour moi
function spGone(s){
  const from = s.from || 'ton ami', had = s.parts.some(p => p.events.length);
  delete SP[s.id]; delete SPM[s.id]; spKeep(); delete s.sp;
  if (!had){ S.sessions = S.sessions.filter(x => x !== s); if (S.activeId === s.id) S.activeId = null; }
  SP_QUIET = true; try { save(); } finally { SP_QUIET = false; }
  toast(had ? `La séance de ${from} s’est arrêtée pour toi : elle continue ici, rien que pour toi` : `Tu n’es plus dans la séance de ${from}`);
  if (V.name === 'session'){ if ($('#ov')) closeSheet(); had ? render() : go({name:'home'}); } else if (!$('#ov') && V.name === 'home') render();
}
// L'organisateur a terminé : fin pour moi aussi (mes horaires), ou je continue seul (« Continue », relais)
function spClose(s, end, relay){
  const from = s.from || 'Ton ami', p = s.parts[0];
  delete SP[s.id]; delete SPM[s.id]; spKeep(); delete s.sp;
  if (relay){
    s.relay = from; SP_QUIET = true; try { save(); } finally { SP_QUIET = false; }
    sfx.start(); vibrate([30, 40, 30]); toast(`🧗 ${from} est parti : ta séance continue ici`);
    if (V.name === 'session') render(); return;
  }
  if (!p || !p.events.length){
    S.sessions = S.sessions.filter(x => x !== s); tomb(s.id); if (S.activeId === s.id) S.activeId = null; save();
    toast(`🏁 ${from} a terminé la séance`); if (V.name === 'session'){ if ($('#ov')) closeSheet(); go({name:'home'}); } else if (!$('#ov') && V.name === 'home') render();
    return;
  }
  s.end = Math.min(end || Date.now(), Date.now());
  const sp = partSpan(s, p); s.date = sp.date; s.end = sp.end;
  if ($('#ov')) closeSheet();
  toast(`🏁 ${from} a terminé la séance`);
  finishSession(s);
}
/* ---------- Organisateur : fin, abandon, qui note sur son téléphone ---------- */
function spEnd(s){ const st = SP[s.id]; if (st && st.h === NoboSocial.uid()){ st.end = 1; spKeep(); spKick(); } }
function spDrop(id){
  const st = SP[id]; delete SP[id]; delete SPM[id]; spKeep();
  if (st && st.h === NoboSocial.uid() && NoboSync.user()) spCall('live_drop', {p_session:st.s}).catch(() => {});
}
// Cet ami est passé par la séance avec son téléphone dans la dernière minute
function spNoting(s, p){
  const m = s && SPM[s.id], x = m && p.friend && m.mem[p.friend];
  return !!x && !x.left && m.now - x.seen < 60000;
}
/* ---------- Écran Séance ---------- */
// Les autres grimpeurs vus par un invité : un compte ami donne sa photo à jour, sinon ce que l'organisateur a publié
function spOthers(s){
  const m = s && s.sp && SPM[s.id]; if (!m) return [];
  const me = 'f:' + NoboSocial.uid();
  return m.parts.filter(p => p.k !== me).map(p => { const a = p.u && NoboSocial.account(p.u);
    return {key:p.k, ro:true, host:p.u === s.sp.h, name:a ? a.name : p.name, av:a ? a.avatar || 'gobi' : isPh(p.av) ? 'gobi' : p.av, color:a ? a.color : p.color, max:p.max, events:[...(m.others.get(p.k) || new Map()).values()]}; });
}
const spRoPart = s => s && s.sp && V.ro ? spOthers(s).find(p => p.key === V.ro) || null : null;
const spSig = (s, m) => s.sp ? m.parts.map(p => p.k + p.name).join('|') + '|' + s.title + '|' + !!openPause(s) : s.parts.map(p => spKey(p) + (p.own ? '!' : '')).join('|');
// Rangée des grimpeurs chez un invité : moi (modifiable), puis les autres (lecture seule)
function spTabs(s){
  const L = spOthers(s); if (!L.length) return '';
  return `<div class="tabs" aria-label="Grimpeurs de la séance">${[{key:'', ...s.parts[0]}, ...L].map((q, j) => { const nbq = q.events.filter(e => e.k === 'bloc').length, on = (V.ro || '') === q.key;
    return `<button class="tab ${on ? 'on' : ''}" data-a="spTab" data-k="${esc(q.key)}" aria-pressed="${on}"><span class="mini" id="${j ? 'spm' + j : 'mini0'}"><svg viewBox="0 0 44 44"><circle class="b" cx="22" cy="22" r="19"/><circle class="f" cx="22" cy="22" r="19" stroke-dasharray="${MCIRC}" stroke-dashoffset="${q.events.length ? 0 : MCIRC}"/></svg>${avatar(q, 34)}</span><span><b>${esc(q.name)}</b><small id="${j ? 'spt' + j : 'tabpts0'}">${nbq} bloc${nbq > 1 ? 's' : ''}</small></span></button>`; }).join('')}</div>`;
}
// Bandeau d'un invité : à qui est la séance, et ce qu'il peut y faire
function spBanner(s, ro){
  if (!s.sp) return '';
  return `<div class="invban ok spban"><span>${sym('📱')}</span><p>${ro ? `Tu suis ${esc(ro.name)} en direct. ${ro.host ? `Seul ${esc(ro.name)} peut` : `Seuls ${esc(ro.name)} et ${esc(s.from || 'l’organisateur')} peuvent`} modifier sa séance.` : `Séance partagée avec ${esc(s.from || 'ton ami')} : note tes blocs ici, tout le monde les voit en direct.`}</p></div>`;
}
// Les blocs d'un autre grimpeur : la même grille, sans rien à toucher
function spRoSection(part){
  return `<div class="sect ro"><h3><span>Ses blocs</span><span id="nblocs"></span></h3>
    <div class="blocs" id="blocs">${LEVELS.map((L, lv) => { const n = blocCount(part, lv);
      return `<button class="bloc ${L.id}" style="--c:${L.c}" disabled>${hold(lv, 'bloc')}<span class="bn">${L.name}</span>${lv === part.max ? '<span class="tag">max</span>' : ''}<span class="bloc-counts"><span class="cnt" id="cnt${lv}" ${n ? '' : 'hidden'}>×${n}</span><span class="fcnt" id="fcnt${lv}" hidden></span></span></button>`; }).join('')}</div></div>`;
}
// Après un changement venu d'ailleurs : compteurs en place ; la page n'est redessinée que si la liste des grimpeurs a changé
function spRefresh(s, shape){
  if (V.name !== 'session' || cur() !== s){ if (!$('#ov') && V.name === 'home' && shape) render(); return; }
  // Liste des grimpeurs changée pendant qu'une fenêtre est ouverte : la page sera redessinée au prochain passage
  const m = SPM[s.id]; if (m && m.stale) shape = true;
  if (V.ro && !spRoPart(s)){ V.ro = null; shape = true; }
  if (m) m.stale = shape && (!!$('#ov') || typingNow());
  if (shape && !$('#ov') && !typingNow()){ const y = appY(); render(); scrollApp(y); return; }
  if (s.sp) spOthers(s).forEach((q, k) => { const j = k + 1, t = $('#spt' + j), mi = $('#spm' + j), nbq = q.events.filter(e => e.k === 'bloc').length;
    if (t) t.textContent = nbq + ' bloc' + (nbq > 1 ? 's' : ''); if (mi) mi.querySelector('.f').setAttribute('stroke-dashoffset', q.events.length ? 0 : MCIRC); });
  if ($('#pts')) updateSession(false);
  refreshInvBanner();
}
setInterval(spTick, 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible'){ Object.values(SPM).forEach(m => { m.full = 0; m.last = 0; }); spKick(200); } });
addEventListener('online', () => { Object.values(SPM).forEach(m => { m.err = false; m.last = 0; }); spKick(500); });
