/* Nobbo · amis, fil d'activité et bravos (étape 2).
   Seules les séances terminées du profil « C'est moi » (S.me) sont publiées, sauf celles marquées privées.
   Le serveur garantit que seuls les amis acceptés les voient (règles dans supabase/02_amis.sql). */
'use strict';
const NoboSocial = (() => {
  const CACHE_K = 'nobo.social', NOTIF_K = 'nobo.notif';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch(e){ return d; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
  const EMPTY = {me:null, cert:[], accounts:[], links:[], feed:[], kudos:[], comments:[], invites:[], inbox:[], messages:[], groups:[], members:[], mlikes:[], clikes:[], plans:[], pmembers:[], challenges:[], cmembers:[], blocked:[], at:0};
  const MSG_COLS = 'id,from_user,to_user,group_id,body,photo,author_name,author_avatar,author_color,created_at,read_at,mentions,reply_to,plan_id,gif,ref,challenge_id';
  const CH_COLS = 'id,owner,title,metric,lv,mode,target,starts_at,ends_at,group_id,cancelled,reached_at,winner,finished,created_at,updated_at,session';
  // Défi venu du serveur : valeurs connues seulement (la base les contraint déjà), nombres vérifiés
  const cleanChallenge = d => ({...d, session:d.session === true, metric:['pts', 'blocs', 'flash', 'seances', 'renfo'].includes(d.metric) ? d.metric : 'pts', mode:['course', 'objectif', 'ensemble'].includes(d.mode) ? d.mode : 'course',
    lv:Number.isInteger(d.lv) && d.lv >= 0 && d.lv <= 6 ? d.lv : null, target:d.target == null ? null : Math.max(1, Math.round(+d.target || 1)), title:typeof d.title === 'string' ? d.title.slice(0, 60) : ''});
  // Certification venue du serveur : type connu, précision bornée (affichée par esc)
  const CERT_KINDS = ['equipe', 'salle', 'ouvreur', 'coach', 'athlete'];
  const cleanCert = x => x && typeof x.user_id === 'string' && CERT_KINDS.includes(x.kind) ? {user_id:x.user_id, kind:x.kind, label:typeof x.label === 'string' ? x.label.slice(0, 60) : ''} : null;
  const INVITE_TTL = 48*3600e3; // une invitation sans réponse disparaît des cartes de l'invité après 48 h
  let c = read(CACHE_K, EMPTY);
  let app = null, pubTimer = null, pubRunning = null, pubAgain = false, lastFetch = 0, lastFull = 0, refreshing = null;
  const byFriend = {}; // séances d'un ami, chargées à l'ouverture de son profil
  // Cache des amis (~200 Ko) : dans le grand stockage du téléphone (NoboStore), plus dans le petit (localStorage, ~5 Mo sur iPhone,
  // partagé avec les séances). L'ancienne copie du petit stockage sert au premier lancement, puis est effacée une fois recopiée.
  // Écriture regroupée (0,4 s) ; sans grand stockage (navigation privée…), tout reste dans le petit comme avant.
  let idb = false, cacheGen = 0, saveTimer = null;
  const store = () => { saveTimer = null; if (!idb) return write(CACHE_K, c);
    NoboStore.set(CACHE_K, c).then(ok => { if (ok){ try { localStorage.removeItem(CACHE_K); } catch(e){} } else write(CACHE_K, c); }); };
  const save = () => { cacheGen++; if (!saveTimer) saveTimer = setTimeout(store, 400); };
  const cacheReady = (async () => {
    idb = await NoboStore.available().catch(() => false);
    if (!idb) return;
    const saved = await NoboStore.get(CACHE_K).catch(() => null);
    // Une relecture ou une action arrivée entre-temps a la main : le cache relu ne l'écrase pas
    if (!cacheGen && saved && typeof saved === 'object' && (saved.at || 0) >= (c.at || 0)){
      try { c = {...EMPTY, ...saved, feed:(saved.feed || []).map(cleanShared), inbox:(saved.inbox || []).map(cleanTransfer)}; outbox.forEach(applyOut); } catch(e){ c = {...EMPTY}; }
      changed();
    }
    let old = null; try { old = localStorage.getItem(CACHE_K); } catch(e){}
    if (old && !saveTimer) store();
  })();
  addEventListener('pagehide', () => { if (saveTimer){ clearTimeout(saveTimer); store(); } });
  const uid = () => { const u = NoboSync.user(); return u && u.id; };
  const rest = (...a) => NoboSync.rest(...a);
  const changed = () => app && app.onChange && app.onChange();
  // Suppressions en attente (bulle « Annuler ») : message ou commentaire caché tout de suite, même si une relecture le ramène
  const HIDE = new Set();
  const hide = id => { HIDE.add(id); changed(); }, unhide = id => { HIDE.delete(id); changed(); };

  /* ---------- Hors ligne : envois en attente ---------- */
  // Message (texte, GIF ou photo), commentaire, bravo, réaction à un message, j'aime sur un commentaire : sans réseau, l'action reste
  // visible tout de suite, est gardée sur le téléphone (nobo.outbox) et part toute seule au retour du réseau, dans l'ordre.
  // Pour une même cible, seule la dernière intention compte (réaction changée deux fois hors ligne = un seul envoi).
  // Une photo, trop lourde pour la file, attend dans le grand stockage (NoboStore, clé outphoto:<id provisoire>, o.ph).
  const OUT_K = 'nobo.outbox';
  let outbox = read(OUT_K, []), flushing = null;
  if (!Array.isArray(outbox)) outbox = [];
  const netErr = e => !e || e instanceof TypeError || navigator.onLine === false || /Failed to fetch|Load failed|NetworkError|network connection/i.test(String(e.message || e));
  const keepOut = () => { write(OUT_K, outbox.length ? outbox : null); if (app && app.onOutbox) app.onOutbox(outbox.length); };
  const net = ok => { if (app && app.onNet) app.onNet(ok); };
  function queue(o){ if (o.key) outbox = outbox.filter(x => x.key !== o.key); outbox.push({...o, at:Date.now()}); keepOut(); net(false); }
  const tmpId = () => 'tmp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // L'effet d'un envoi en attente sur le cache (remis après chaque relecture, qui ne le connaît pas encore)
  function applyOut(o){
    const me = uid();
    if (o.t === 'react'){ c.kudos = (c.kudos || []).filter(k => !(k.owner === o.owner && k.session_id === o.id && k.from_user === me)); if (o.kind) c.kudos.unshift({owner:o.owner, session_id:o.id, from_user:me, kind:o.kind, created_at:new Date(o.at).toISOString()}); }
    else if (o.t === 'mreact'){ c.mlikes = (c.mlikes || []).filter(l => !(l.message_id === o.id && l.user_id === me)); if (o.kind) c.mlikes.unshift({message_id:o.id, user_id:me, kind:o.kind, created_at:new Date(o.at).toISOString()}); }
    else if (o.t === 'clike'){ c.clikes = (c.clikes || []).filter(l => !(l.comment_id === o.id && l.user_id === me)); if (o.on) c.clikes.unshift({comment_id:o.id, user_id:me, created_at:new Date(o.at).toISOString()}); }
    else if (o.t === 'msg'){ if (!(c.messages || []).some(m => m.id === o.row.id)) c.messages = [o.row, ...(c.messages || [])]; }
    else if (o.t === 'comment'){ if (!(c.comments || []).some(x => x.id === o.row.id)) c.comments = [o.row, ...(c.comments || [])]; }
  }
  // L'envoi lui-même. Réactions : modifier la mienne si elle existe, sinon la créer (pas de 2e notification à l'ami)
  async function runOut(o){
    const me = uid();
    if (o.t === 'react' || o.t === 'mreact'){
      const q = o.t === 'react' ? `kudos?owner=eq.${o.owner}&session_id=eq.${encodeURIComponent(o.id)}&from_user=eq.${me}` : `message_likes?message_id=eq.${o.id}&user_id=eq.${me}`;
      if (!o.kind){ await rest('DELETE', q); return; }
      const done = await rest('PATCH', q + '&select=kind', {kind:o.kind}, 'return=representation');
      if (!done || !done.length) await rest('POST', o.t === 'react' ? 'kudos' : 'message_likes', o.t === 'react' ? {owner:o.owner, session_id:o.id, kind:o.kind} : {message_id:o.id, kind:o.kind}, 'return=minimal');
    } else if (o.t === 'clike'){
      if (o.on) await rest('POST', 'comment_likes', {comment_id:o.id}, 'return=minimal').catch(e => { if (!/409|duplicate/i.test(String(e.message)) || netErr(e)) throw e; });
      else await rest('DELETE', `comment_likes?comment_id=eq.${o.id}&user_id=eq.${me}`);
    } else if (o.t === 'msg'){
      const data = o.ph ? await NoboStore.get(o.ph) : null;
      if (o.ph && !data) throw new Error('photo perdue');
      const srv = (await rest('POST', 'messages', o.send, 'return=representation'))[0];
      if (data){
        try { await NoboSync.file('POST', 'm/' + srv.id, data); PHOTOS[srv.id] = data; }
        catch(e){ await rest('DELETE', `messages?id=eq.${srv.id}`).catch(() => {}); throw e; }
        NoboStore.del(o.ph);
      }
      c.messages = (c.messages || []).map(m => m.id === o.row.id ? srv : m);
    } else if (o.t === 'comment'){
      const srv = await rest('POST', 'comments', o.send, 'return=representation');
      c.comments = [...(srv || []), ...(c.comments || []).filter(x => x.id !== o.row.id)];
    }
  }
  // Vider la file (au retour du réseau, après une relecture réussie, toutes les 20 s s'il reste quelque chose)
  function flush(){
    if (flushing) return flushing;
    if (!outbox.length || !uid() || navigator.onLine === false) return Promise.resolve();
    flushing = (async () => {
      let sent = 0, failed = 0;
      while (outbox.length){
        const o = outbox[0];
        try { await runOut(o); outbox.shift(); sent++; keepOut(); }
        catch(e){ if (netErr(e)){ net(false); break; } outbox.shift(); failed++; keepOut(); if (o.ph) NoboStore.del(o.ph); if (o.t === 'msg') c.messages = (c.messages || []).filter(m => m.id !== o.row.id); if (o.t === 'comment') c.comments = (c.comments || []).filter(x => x.id !== o.row.id); }
      }
      if (sent || failed){ save(); changed(); }
      if (sent) net(true);
      if (failed && app && app.onOutboxFail) app.onOutboxFail(failed);
    })().finally(() => { flushing = null; });
    return flushing;
  }
  setInterval(() => { if (outbox.length && document.visibilityState === 'visible') flush(); }, 20000);
  addEventListener('online', () => setTimeout(flush, 800));

  /* ---------- Séances venues d'un ami : remises en forme avant tout affichage ---------- */
  // Un téléphone modifié peut envoyer n'importe quoi : seuls les champs connus sont gardés, les textes sont bornés,
  // les nombres vérifiés et les actions inconnues écartées (sinon une seule séance peut faire planter l'accueil).
  const KINDS = new Set(['bloc', 'fail', 'pull', 'push', 'edge', 'hang', 'bar', 'cx', 'dip']);
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : undefined;
  const num = (v, max, min = 0) => (typeof v === 'number' || typeof v === 'string') && v !== '' && Number.isFinite(+v) ? Math.min(max, Math.max(min, +v)) : undefined;
  const int = (v, max, min = 0) => { const n = num(v, max, min); return n === undefined ? undefined : Math.round(n); };
  const tidy = o => { Object.keys(o).forEach(k => o[k] === undefined && delete o[k]); return o; };
  function cleanEvent(e){
    if (!e || typeof e !== 'object' || !KINDS.has(e.k)) return null;
    const o = tidy({k:e.k, p:num(e.p, 1e5) || 0, t:num(e.t, 1e13) || 0, lv:int(e.lv, 6), n:int(e.n, 1e4), mm:int(e.mm, 100), sec:int(e.sec, 36000),
      fl:e.fl === true || undefined, ax:e.ax === true || undefined, fg:e.fg === 2 || e.fg === 3 ? e.fg : undefined, kg:num(e.kg, 300) || undefined, st:str(e.st, 20), g:str(e.g, 4), xid:str(e.xid, 40), name:str(e.name, 40), emoji:str(e.emoji, 16)});
    if ((e.k === 'bloc' || e.k === 'fail') && o.lv === undefined) return null;
    // Valeurs attendues par l'affichage selon le type d'action
    if (['pull', 'push', 'edge', 'dip'].includes(o.k) && o.n === undefined) o.n = 0;
    if ((o.k === 'edge' || o.k === 'hang') && o.mm === undefined) o.mm = 20;
    if ((o.k === 'hang' || o.k === 'bar') && o.sec === undefined) o.sec = 0;
    if (o.k === 'cx'){ if (o.n === undefined && o.sec === undefined) o.n = 0; if (!o.name) o.name = 'Exercice'; }
    return o;
  }
  function cleanPart(p){
    p = p && typeof p === 'object' ? p : {};
    return tidy({name:str(p.name, 30) || 'Ami', emoji:str(p.emoji, 16), color:str(p.color, 16), av:str(p.av, 80), max:int(p.max, 6) ?? 3, goal:int(p.goal, 1e6, 1) ?? 2000,
      mood:int(p.mood, 5), events:(Array.isArray(p.events) ? p.events.slice(0, 2000) : []).map(cleanEvent).filter(Boolean),
      hl:(Array.isArray(p.hl) ? p.hl.slice(0, 30) : []).filter(h => h && typeof h === 'object').map(h => tidy({i:str(h.i, 16), t:str(h.t, 120) || '', s:str(h.s, 120), lv:int(h.lv, 6)})),
      ...(p.note && typeof p.note === 'object' ? {note:tidy({text:str(p.note.text, 2000), mood:int(p.note.mood, 5)})} : {})});
  }
  function cleanData(d){
    d = d && typeof d === 'object' ? d : {};
    return tidy({title:str(d.title, 80) || 'Séance', date:num(d.date, 1e13) || 0, end:num(d.end, 1e13) ?? null, n:int(d.n, 20, 1) || 1, part:cleanPart(d.part),
      gym:str(d.gym, 40), sys:['font', 'v'].includes(d.sys) ? d.sys : undefined, gmax:str(d.gmax, 4), caption:str(d.caption, 500), recup:d.recup === true || undefined, pz:num(d.pz, 864e5) || undefined,
      with:Array.isArray(d.with) ? d.with.slice(0, 12).filter(w => w && typeof w === 'object').map(w => tidy({id:str(w.id, 40), name:str(w.name, 30) || 'Ami', duo:w.duo === true || undefined})) : undefined});
  }
  const cleanShared = r => ({...r, data:cleanData(r.data)});
  // Envoi de séances : même traitement pour chacune
  const cleanTransfer = t => ({...t, from_name:str(t.from_name, 30), data:{...(t.data && typeof t.data === 'object' ? t.data : {}),
    sessions:(t.data && Array.isArray(t.data.sessions) ? t.data.sessions.slice(0, 200) : []).filter(x => x && typeof x === 'object')
      .map(x => tidy({id:str(String(x.id ?? ''), 40) || 'x', title:str(x.title, 80), date:num(x.date, 1e13) || Date.now(), end:num(x.end, 1e13) ?? null, gym:str(x.gym, 40), part:x.part ? cleanPart(x.part) : undefined,
        relay:x.relay === true || undefined, left:num(x.left, 1e13) ?? undefined}))}});
  // Cache gardé sur le téléphone par une version précédente : nettoyé aussi
  try { c.feed = (c.feed || []).map(cleanShared); c.inbox = (c.inbox || []).map(cleanTransfer); } catch(e){ c = {...EMPTY}; }

  /* ---------- Publication de mes séances ---------- */
  function hash(str){ let h = 0; for (let i = 0; i < str.length; i++) h = (h*31 + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + str.length; }
  function shareable(S){
    if (!S.me) return [];
    return S.sessions.filter(s => s.done && !s.private && s.parts.some(p => p.pid === S.me))
      .sort((a, b) => b.date - a.date).slice(0, 150).map(s => {
        const p = s.parts.find(q => q.pid === S.me);
        // Ni texte de note, ni projets : seulement ce qu'un ami a besoin de voir
        const me = S.profiles.find(x => x.id === S.me) || {};
        const part = {name:p.name, emoji:p.emoji, color:me.color || p.color, av:(me.av ? (app.avatar ? app.avatar(me) : me.av) : p.av) || 'gobi', max:p.max, goal:p.goal,
          events:p.events.map(({prj, i, ...e}) => e), hl:p.hl || [], mood:p.note && p.note.mood || null};
        const gym = s.gym && (((S.gyms || []).find(g => g.id === s.gym) || {}).name || s.gymN);
        // Avec qui : le compte de chaque ami (pour ouvrir son profil) et le prénom affiché dans la séance
        const others = s.parts.filter(q => q.pid !== S.me).map(q => ({...(q.friend ? {id:q.friend} : {}), name:q.name}));
        // Et ceux avec qui j'ai grimpé chacun sur son téléphone (séance « ensemble », s.duo)
        (s.duo || []).forEach(id => { if (!others.some(o => o.id === id)){ const a = account(id); others.push({id, name:a ? a.name : 'Ami', duo:true}); } });
        const data = {title:s.title, date:s.date, end:s.end || null, n:s.parts.length, part, ...(gym ? {gym} : {}), ...(others.length ? {with:others} : {}),
          ...(s.sys && s.sys !== 'couleurs' ? {sys:s.sys, gmax:p.gmax} : {}), ...(s.caption ? {caption:String(s.caption).slice(0, 500)} : {}), ...(s.recup ? {recup:true} : {}), ...(app.paused && app.paused(s) ? {pz:Math.round(app.paused(s))} : {}),
          ...(app.score ? {sc:Math.max(0, Math.min(100, Math.round(+app.score(s, p) || 0)))} : {})};
        return {id:s.id, date:new Date(s.date).toISOString(), hash:hash(JSON.stringify(data)), data};
      });
  }
  async function ensureAccount(S){
    const p = S.profiles.find(x => x.id === S.me); if (!p) return false;
    const row = {id:uid(), name:(p.name || 'Grimpeur').slice(0, 30), emoji:p.emoji || '🦎', color:p.color, max:p.max, avatar:(app.avatar ? app.avatar(p) : p.av) || 'gobi', anti:(p.anti || []).slice(0, 2), goal:(app.goal && app.goal(p)) || null};
    const m = c.me;
    if (m && m.id === row.id && m.name === row.name && m.emoji === row.emoji && m.color === row.color && m.max === row.max && m.avatar === row.avatar && (m.anti || []).join() === row.anti.join() && (m.goal || null) === row.goal) return true;
    const r = await rest('POST', 'accounts?on_conflict=id&select=id,name,emoji,color,max,code,avatar,anti,goal', row, 'resolution=merge-duplicates,return=representation');
    c.me = r && r[0] || c.me; save(); changed();
    return true;
  }
  function publish(){
    if (!uid() || !app) return Promise.resolve();
    if (app.hold && app.hold()){ publishSoon(1500); return Promise.resolve(); }
    if (pubRunning){ pubAgain = true; return pubRunning; }
    pubRunning = (async () => {
      await null; // le `finally` ne doit pas s'exécuter avant que pubRunning soit assigné
      if (typeof NoboStore !== 'undefined') await NoboStore.stateReady; // pas de partage d'un état vide ou ancien au lancement
      try {
        const S = app.get(); if (!S.me || !(await ensureAccount(S))) return;
        const me = uid(), want = shareable(S);
        const have = await rest('GET', `shared_sessions?select=id,hash&owner=eq.${me}`);
        const hm = new Map(have.map(h => [h.id, h.hash])), ids = new Set(want.map(w => w.id));
        const up = want.filter(w => hm.get(w.id) !== w.hash), del = have.filter(h => !ids.has(h.id)).map(h => h.id);
        for (let i = 0; i < up.length; i += 40)
          await rest('POST', 'shared_sessions?on_conflict=owner,id', up.slice(i, i + 40).map(w => ({owner:me, ...w})), 'resolution=merge-duplicates,return=minimal');
        if (del.length) await rest('DELETE', `shared_sessions?owner=eq.${me}&id=in.(${del.map(encodeURIComponent).join(',')})`);
      } catch(e){ console.warn('Nobbo publication', e); }
      finally { pubRunning = null; if (pubAgain){ pubAgain = false; publishSoon(); } }
    })();
    return pubRunning;
  }
  function publishSoon(ms = 4000){ if (!uid()) return; clearTimeout(pubTimer); pubTimer = setTimeout(publish, ms); }

  /* ---------- Lecture : amis, fil, bravos ---------- */
  // force = true : relecture complète tout de suite ; force = 'new' (v197 : notification reçue appli ouverte, empreinte de ping
  // changée) : tout de suite mais partielle, plus rapide. Demandée pendant une relecture : elle est refaite juste après (sinon un
  // message arrivé pendant la lecture attendait la suivante)
  let refreshAgain = null;
  function refresh(force){
    if (!uid()) return Promise.resolve();
    if (refreshing){ if (force) refreshAgain = refreshAgain === true ? true : force; return refreshing; }
    if (!force && Date.now() - lastFetch < 20000) return Promise.resolve();
    lastFetch = Date.now();
    refreshing = (async () => {
      try {
        await cacheReady;
        const me = uid();
        const since = new Date(Date.now() - 30*864e5).toISOString(), d60 = new Date(Date.now() - 60*864e5).toISOString();
        // Lecture complète au lancement, à la demande (force), toutes les 10 min et au retour après 5 min d'absence (elle voit aussi
        // ce qui a été supprimé) ; sinon partielle : pour les 6 grosses tables, seulement ce qui est arrivé depuis la dernière
        // lecture (repères c.wm, à l'heure du serveur, avec 2 min de marge). Les petites tables sont relues entières.
        const full = force === true || !c.uid || c.uid !== me || !c.wm || Date.now() - lastFull > 10*60e3 || hiddenSince > 5*60e3;
        hiddenSince = 0;
        const wm = full ? {} : c.wm, after = k => encodeURIComponent(new Date(Date.parse(wm[k] || 0) - 120e3).toISOString());
        const part = k => !full && wm[k];
        const [accounts, links, feed0, kudos1, comments1, inbox, invites, messages1, groups, members, mlikes1, clikes1, plans, pmembers, blocks, live, challenges, cmembers, cert0] = await Promise.all([
          rest('GET', 'accounts?select=id,name,emoji,color,max,code,avatar,anti,goal'),
          rest('GET', 'friendships?select=requester,addressee,status,created_at'),
          rest('GET', `shared_sessions?select=owner,id,date,data,updated_at&owner=neq.${me}${part('feed') ? '&updated_at=gt.' + after('feed') : ''}&order=date.desc&limit=60`).then(r => r.map(cleanShared)),
          rest('GET', `kudos?select=owner,session_id,from_user,kind,created_at${part('kudos') ? '&created_at=gt.' + after('kudos') : ''}&order=created_at.desc&limit=1000`),
          rest('GET', `comments?select=id,owner,session_id,from_user,body,reply_to,mentions,author_name,author_emoji,author_color,author_avatar,author_max,created_at${part('comments') ? '&created_at=gt.' + after('comments') : ''}&order=created_at.desc&limit=1000`),
          rest('GET', `transfers?select=id,from_user,from_name,data,created_at&to_user=eq.${me}&order=created_at.asc`).then(r => r.map(cleanTransfer)),
          rest('GET', `session_invites?select=id,from_user,to_user,from_name,session_id,title,status,created_at,answered_at&created_at=gt.${since}&order=created_at.desc`),
          // Messages : nouveaux, ou lus depuis (« vu »)
          rest('GET', `messages?select=${MSG_COLS}${part('messages') ? `&or=(created_at.gt.${after('messages')},read_at.gt.${after('messages')})` : '&created_at=gt.' + d60}&order=created_at.desc&limit=1000`),
          rest('GET', 'chat_groups?select=id,name,created_by,created_at'),
          rest('GET', 'chat_members?select=group_id,user_id,last_read_at,muted,created_at'),
          rest('GET', `message_likes?select=message_id,user_id,kind,created_at&created_at=gt.${part('mlikes') ? after('mlikes') : d60}&limit=3000`),
          rest('GET', `comment_likes?select=comment_id,user_id,created_at${part('clikes') ? '&created_at=gt.' + after('clikes') : ''}&order=created_at.desc&limit=3000`),
          rest('GET', `plans?select=*&starts_at=gt.${new Date(Date.now() - 60*864e5).toISOString()}&order=starts_at.asc&limit=200`),
          rest('GET', 'plan_members?select=plan_id,user_id,status,answered_at&limit=2000'),
          rest('GET', 'blocks?select=blocked').catch(() => []),
          // Séances en direct : seulement la mienne et celles de mes amis, servies à part (voir 32_securite.sql)
          rest('POST', 'rpc/live_status', {}).catch(() => []),
          // Défis (42_defis.sql) : ceux qui finissent ou ont fini il y a moins de 30 jours, et leurs participants
          rest('GET', `challenges?select=${CH_COLS}&ends_at=gt.${since}&order=ends_at.desc&limit=100`).then(r => r.map(cleanChallenge)).catch(() => c.challenges || []),
          rest('GET', 'challenge_members?select=challenge_id,user_id,status,progress,noted,answered_at,reached_at,updated_at&limit=3000')
            .then(r => r.map(m => ({...m, progress:Math.max(0, Math.round(+m.progress || 0))}))).catch(() => c.cmembers || []),
          // Comptes certifiés (54) : relus à chaque lecture complète seulement (petite liste, change rarement)
          full ? rest('POST', 'rpc/certified_all', {}).then(r => (Array.isArray(r) ? r : []).map(cleanCert).filter(Boolean)).catch(() => c.cert || []) : Promise.resolve(c.cert || []),
        ]);
        // Durée du traitement (mesure du retour dans l'appli, retMark dans base.js)
        const tp = performance.now();
        // Lecture partielle : ce qui vient d'arriver remplace ou complète ce qu'on avait (même clé)
        const merge = (old, add, key) => { if (full) return add; const m = new Map((old || []).map(x => [key(x), x])); add.forEach(x => m.set(key(x), x)); return [...m.values()]; };
        const byDate = (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at);
        const feed = merge(c.feed, feed0, x => x.owner + '|' + x.id).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 60);
        const kudos0 = merge(c.kudos, kudos1, k => k.owner + '|' + k.session_id + '|' + k.from_user).sort(byDate).slice(0, 1000);
        const comments0 = merge(c.comments, comments1, x => x.id).sort(byDate).slice(0, 1000);
        const messages0 = merge(c.messages && c.messages.filter(m => !m.pending), messages1, m => m.id).filter(m => Date.parse(m.created_at) > Date.now() - 60*864e5).sort(byDate).slice(0, 1000);
        const mlikes0 = merge(c.mlikes, mlikes1, l => l.message_id + '|' + l.user_id).slice(0, 3000);
        const clikes0 = merge(c.clikes, clikes1, l => l.comment_id + '|' + l.user_id).sort(byDate).slice(0, 3000);
        // Nouveaux repères : le plus récent de chaque table, à l'heure du serveur
        const top = (list, f) => list.reduce((m, x) => { const t = f(x); return t && t > m ? t : m; }, '');
        const wmNext = {feed:top(feed, x => x.updated_at || ''), kudos:top(kudos0, x => x.created_at), comments:top(comments0, x => x.created_at),
          messages:top(messages0, m => m.read_at && m.read_at > m.created_at ? m.read_at : m.created_at), mlikes:top(mlikes0, x => x.created_at), clikes:top(clikes0, x => x.created_at)};
        if (full) lastFull = Date.now();
        const L = new Map((live || []).map(x => [x.id, x]));
        accounts.forEach(a => Object.assign(a, L.get(a.id) || {live_since:null, live_pts:null, live_blocs:null, live_at:null, live_data:null}));
        // Personnes que j'ai bloquées : leurs messages (même dans les groupes), commentaires et réactions disparaissent pour moi
        const blocked = blocks.map(b => b.blocked), B = new Set(blocked);
        const kudos = kudos0.filter(k => !B.has(k.from_user)), comments = comments0.filter(x => !B.has(x.from_user)), messages = messages0.filter(m => !B.has(m.from_user));
        const mlikes = mlikes0.filter(l => !B.has(l.user_id)), clikes = clikes0.filter(l => !B.has(l.user_id));
        // Un message envoyé pendant ce chargement n'est pas encore dans la réponse : on le garde
        const got = new Set(messages.map(m => m.id));
        messages.unshift(...(c.messages || []).filter(m => !got.has(m.id) && Date.now() - Date.parse(m.created_at) < 60000));
        const snap = () => JSON.stringify([c.me, c.cert, c.accounts, c.links, c.feed, c.kudos, c.comments, c.invites, c.inbox, c.messages, c.groups, c.members, c.mlikes, c.clikes, c.plans, c.pmembers, c.challenges, c.cmembers, c.blocked, c.uid]), before = snap();
        // Séances reçues : importées d'office si elles viennent d'une invitation que j'ai acceptée, sinon je dois les accepter
        const okInv = new Set(invites.filter(i => i.to_user === me && i.status === 'accepted').map(i => i.id));
        const auto = inbox.filter(t => t.data && okInv.has(t.data.invite)), ask = inbox.filter(t => !auto.includes(t));
        const first = !c.uid;
        c = {me:accounts.find(a => a.id === me) || null, cert:cert0, accounts, links, feed, kudos, comments, invites, inbox:ask, messages, groups, members, mlikes, clikes, plans, pmembers, challenges, cmembers, blocked, at:Date.now(), uid:me, wm:wmNext};
        outbox.forEach(applyOut);
        net(true); if (outbox.length) setTimeout(flush, 0);
        if (first || !liveSent) liveKnown();
        save(); checkNew();
        if (auto.length && app && app.onTransfers) app.onTransfers(auto);
        if (typeof retMark === 'function') retMark(full ? 'amis (tout)' : 'amis', tp);
        if (snap() !== before) changed(); // pas de redessin inutile
      } catch(e){ if (netErr(e)) net(false); else console.warn('Nobbo amis', e); }
      finally { refreshing = null; if (refreshAgain){ const f = refreshAgain; refreshAgain = null; setTimeout(() => refresh(f), 0); } }
    })();
    return refreshing;
  }
  /* ---------- Notifications : demandes d'ami et bravos reçus ---------- */
  // seen = dernière ouverture de la cloche ; alerted = dernière alerte (son + bulle) déjà montrée
  function nstate(){
    let st = read(NOTIF_K, null);
    // Première fois sur ce téléphone (ou reconnexion) : rien d'ancien n'est annoncé, la cloche garde l'historique
    if (!st){ const t = Date.now(); st = {seen:t, alerted:t, msgAt:t}; write(NOTIF_K, st); }
    return st;
  }
  function notifications(){
    if (!valid()) return [];
    const me = uid(), out = [];
    c.links.filter(l => l.status === 'pending' && l.addressee === me)
      .forEach(l => out.push({type:'request', at:Date.parse(l.created_at), id:l.requester, acc:account(l.requester)}));
    c.kudos.filter(k => k.owner === me && k.from_user !== me)
      .forEach(k => out.push({type:'kudos', at:Date.parse(k.created_at), id:k.from_user, sid:k.session_id, kind:k.kind || 'bravo', acc:account(k.from_user)}));
    // Commentaires sur mes séances, et réponses de l'auteur sur les séances où j'ai commenté
    const mine = new Set((c.comments || []).filter(x => x.from_user === me && x.owner !== me).map(x => x.owner + '|' + x.session_id));
    const parentFrom = id => ((c.comments || []).find(x => x.id === id) || {}).from_user;
    // Invitations à grimper reçues (sans réponse), et réponses à mes invitations
    pendingInvites().forEach(i => out.push({type:'invite', at:Date.parse(i.created_at), id:i.from_user, inv:i, acc:account(i.from_user) || {name:i.from_name || 'Un ami'}}));
    (c.invites || []).filter(i => i.from_user === me && i.status !== 'pending' && i.answered_at)
      .forEach(i => out.push({type:'inviteAns', at:Date.parse(i.answered_at), id:i.to_user, inv:i, acc:account(i.to_user)}));
    (c.inbox || []).forEach(t => out.push({type:'transfer', at:Date.parse(t.created_at), id:t.from_user, tr:t, acc:account(t.from_user) || {name:t.from_name || 'Un ami'}}));
    const myComments = new Map((c.comments || []).filter(x => x.from_user === me).map(x => [x.id, x]));
    (c.clikes || []).filter(l => l.user_id !== me && myComments.has(l.comment_id)).forEach(l => { const cm = myComments.get(l.comment_id);
      out.push({type:'clike', at:Date.parse(l.created_at), id:l.user_id, owner:cm.owner, sid:cm.session_id, body:cm.body, acc:account(l.user_id)}); });
    const mentioned = x => (x.mentions || []).includes(me);
    (c.comments || []).filter(x => x.from_user !== me && (x.owner === me || (x.reply_to && parentFrom(x.reply_to) === me) || (x.from_user === x.owner && mine.has(x.owner + '|' + x.session_id)) || mentioned(x)))
      .forEach(x => out.push({type:'comment', at:Date.parse(x.created_at), id:x.from_user, owner:x.owner, sid:x.session_id, body:x.body, reply:x.owner !== me, mention:mentioned(x),
        acc:account(x.from_user) || {name:x.author_name || 'Un ami', av:x.author_avatar, max:x.author_max, color:x.author_color || '#BEEAE6'}}));
    plans().forEach(p => {
      if (p.cancelled) return;
      const mine = planMembers(p.id).find(m => m.user_id === me);
      if (mine && mine.status === 'pending' && p.owner !== me && Date.parse(p.starts_at) > Date.now() - 3*3600e3)
        out.push({type:'plan', at:Date.parse(p.created_at), id:p.owner, plan:p, acc:person(p.owner)});
      if (p.owner === me) planMembers(p.id).filter(m => m.user_id !== me && m.answered_at && m.status !== 'pending')
        .forEach(m => out.push({type:'planAns', at:Date.parse(m.answered_at), id:m.user_id, plan:p, status:m.status, acc:person(m.user_id)}));
    });
    challenges().forEach(d => {
      if (d.cancelled) return;
      const mine = challengeMembers(d.id).find(m => m.user_id === me), over = d.finished || Date.parse(d.ends_at) <= Date.now();
      if (mine && mine.status === 'pending' && !over) out.push({type:'defi', at:Date.parse(d.created_at), id:d.owner, defi:d, acc:person(d.owner)});
      if (d.owner === me) challengeMembers(d.id).filter(m => m.user_id !== me && m.answered_at && m.status !== 'pending')
        .forEach(m => out.push({type:'defiAns', at:Date.parse(m.answered_at), id:m.user_id, defi:d, status:m.status, acc:person(m.user_id)}));
      // Résultat : à la fin (ou dès l'objectif atteint), pour ceux qui ont joué
      if (mine && mine.status === 'in' && (d.reached_at || over)) out.push({type:'defiEnd', at:d.reached_at ? Date.parse(d.reached_at) : Date.parse(d.ends_at), id:d.winner || d.owner, defi:d, acc:person(d.winner || d.owner)});
    });
    return out.sort((a, b) => b.at - a.at);
  }
  const unread = () => { const t = nstate().seen; return notifications().filter(n => n.at > t).length; };
  const markRead = () => write(NOTIF_K, {...nstate(), seen:Date.now()});
  function checkNew(){
    const st = nstate(), fresh = notifications().filter(n => n.at > st.alerted);
    // Messages reçus non lus, pas encore signalés (la messagerie n'apparaît pas dans la cloche)
    const me = uid(), mAt = st.msgAt || st.alerted;
    const mFresh = msgs().filter(m => unreadMsg(m, me) && Date.parse(m.created_at) > mAt);
    if (!fresh.length && !mFresh.length) return;
    write(NOTIF_K, {...st, alerted:fresh.length ? Math.max(...fresh.map(n => n.at)) : st.alerted, msgAt:mFresh.length ? Math.max(...mFresh.map(m => Date.parse(m.created_at))) : mAt});
    if (fresh.length && app && app.onNotify) app.onNotify(fresh);
    if (mFresh.length && app && app.onMessages) app.onMessages(mFresh.map(m => ({...m, key:keyOf(m, me), acc:account(m.from_user), group:m.group_id ? group(m.group_id) : null})));
  }

  const valid = () => c.uid && c.uid === uid();
  const account = id => valid() && c.accounts.find(a => a.id === id) || null;
  // Compte certifié (54) : {kind, label} ou null ; la seule source de la pastille
  const certOf = id => valid() && id && (c.cert || []).find(x => x.user_id === id) || null;
  const other = l => l.requester === uid() ? l.addressee : l.requester;
  const friends = () => valid() ? c.links.filter(l => l.status === 'accepted').map(l => account(other(l))).filter(Boolean) : [];
  const isFriend = id => friends().some(a => a.id === id);
  const incoming = () => valid() ? c.links.filter(l => l.status === 'pending' && l.addressee === uid()).map(l => account(l.requester)).filter(Boolean) : [];
  const outgoing = () => valid() ? c.links.filter(l => l.status === 'pending' && l.requester === uid()).map(l => account(l.addressee)).filter(Boolean) : [];
  const pendingInvites = () => valid() ? (c.invites || []).filter(i => i.to_user === uid() && i.status === 'pending' && Date.now() - Date.parse(i.created_at) < INVITE_TTL) : [];
  // Invitations que j'ai acceptées depuis moins de 12 h (séance partagée en direct, direct.js)
  const acceptedInvites = () => valid() ? (c.invites || []).filter(i => i.to_user === uid() && i.status === 'accepted' && Date.now() - Date.parse(i.created_at) < 12*3600e3) : [];
  const inviteFor = (sid, to) => valid() ? (c.invites || []).find(i => i.from_user === uid() && i.session_id === sid && i.to_user === to) || null : null;
  const pendingTransfers = () => valid() ? c.inbox || [] : [];
  const withAcc = f => ({...f, date:new Date(f.date).getTime(), acc:account(f.owner)});
  const feed = () => valid() ? c.feed.filter(f => isFriend(f.owner)).map(withAcc) : [];
  const kudosFor = (owner, id) => valid() ? c.kudos.filter(k => k.owner === owner && k.session_id === id).map(k => ({...k, acc:person(k.from_user)})) : [];
  // Amis d'amis vus sur les séances de mes amis (bravos, commentaires, j'aime) : nom et avatar seulement (rpc people),
  // demandés par lots à la première apparition puis gardés le temps de la visite
  const PEOPLE = {}, peopleAsked = new Set(), peopleWant = new Set(); let peopleTimer = null;
  function person(id){
    if (!id || !valid()) return null;
    const a = account(id); if (a) return a;
    if (PEOPLE[id]) return PEOPLE[id];
    if (!peopleAsked.has(id) && id !== uid()){ peopleWant.add(id); clearTimeout(peopleTimer); peopleTimer = setTimeout(loadPeople, 60); }
    return null;
  }
  async function loadPeople(){
    const ids = [...peopleWant].slice(0, 50); ids.forEach(id => { peopleWant.delete(id); peopleAsked.add(id); });
    if (!ids.length || !uid()) return;
    try { const r = await rest('POST', 'rpc/people', {ids}); (r || []).forEach(p => { PEOPLE[p.id] = p; }); if ((r || []).length) changed(); }
    catch(e){ ids.forEach(id => peopleAsked.delete(id)); }
    if (peopleWant.size) peopleTimer = setTimeout(loadPeople, 60);
  }
  // Lien avec quelqu'un : me, friend, out (demande envoyée), in (demande reçue), none
  function relation(id){
    if (id === uid()) return 'me';
    if (isBlocked(id)) return 'blocked';
    const l = valid() && c.links.find(x => (x.requester === id && x.addressee === uid()) || (x.addressee === id && x.requester === uid()));
    return !l ? 'none' : l.status === 'accepted' ? 'friend' : l.requester === uid() ? 'out' : 'in';
  }
  async function requestFriend(id){
    if (!(await ensureAccount(app.get()))) throw new Error('Choisis d’abord ton profil.');
    const r = await rest('POST', 'rpc/request_friend', {target:id});
    await refresh(true);
    return r;
  }
  function findSession(owner, id){
    const f = c.feed.find(x => x.owner === owner && x.id === id) || (byFriend[owner] || []).find(x => x.id === id);
    return f ? withAcc({owner, ...f}) : null;
  }
  async function loadFriend(id){
    try { byFriend[id] = (await rest('GET', `shared_sessions?select=id,date,data&owner=eq.${id}&order=date.desc&limit=150`)).map(cleanShared); changed(); }
    catch(e){ console.warn('Nobbo profil ami', e); }
  }
  const sessionsOf = id => byFriend[id] ? byFriend[id].map(f => withAcc({owner:id, ...f})) : null;

  /* ---------- Actions ---------- */
  /* ---------- Séances prévues ---------- */
  const plans = () => valid() ? c.plans || [] : [];
  const plan = id => plans().find(p => p.id === id) || null;
  const planMembers = id => valid() ? (c.pmembers || []).filter(m => m.plan_id === id) : [];
  const myPlanStatus = id => { const m = planMembers(id).find(x => x.user_id === uid()); return m ? m.status : null; };
  async function createPlan(o){
    if (!(await ensureAccount(app.get()))) throw new Error('Choisis d’abord ton profil.');
    const id = await rest('POST', 'rpc/create_plan', {p_title:o.title || '', p_starts:o.starts, p_duration:o.duration, p_gym:o.gym || null,
      p_kind:o.kind, p_note:o.note || null, p_group:o.group || null, p_invitees:o.invitees || []});
    await refresh(true);
    return id;
  }
  // Adresse secrète de mon calendrier (voir 25_calendrier.sql)
  const calendarToken = () => rest('POST', 'rpc/calendar_token', {});
  async function answerPlan(id, status){
    const before = c.pmembers;
    c.pmembers = (c.pmembers || []).map(m => m.plan_id === id && m.user_id === uid() ? {...m, status, answered_at:new Date().toISOString()} : m); save(); changed();
    try { await rest('PATCH', `plan_members?plan_id=eq.${id}&user_id=eq.${uid()}`, {status}, 'return=minimal'); }
    catch(e){ c.pmembers = before; save(); changed(); throw e; }
  }
  async function updatePlan(id, fields){ await rest('PATCH', `plans?id=eq.${id}`, fields, 'return=minimal'); await refresh(true); }
  async function invitePlan(id, ids){ await rest('POST', 'rpc/plan_invite', {p_plan:id, p_invitees:ids}); await refresh(true); }
  /* ---------- Défis (42_defis.sql) ---------- */
  const challenges = () => valid() ? c.challenges || [] : [];
  const challenge = id => challenges().find(d => d.id === id) || null;
  const challengeMembers = id => valid() ? (c.cmembers || []).filter(m => m.challenge_id === id) : [];
  const myChallengeStatus = id => { const m = challengeMembers(id).find(x => x.user_id === uid()); return m ? m.status : null; };
  async function createChallenge(o){
    if (!(await ensureAccount(app.get()))) throw new Error('Choisis d’abord ton profil.');
    const id = await rest('POST', 'rpc/create_challenge', {p_title:o.title || '', p_metric:o.metric, p_lv:o.lv == null ? null : o.lv, p_mode:o.mode,
      p_target:o.mode === 'course' ? null : o.target, p_ends:o.ends, p_group:o.group || null, p_invitees:o.invitees || [], p_session:!!o.session, p_starts:o.starts || null});
    await refresh(true);
    return id;
  }
  // Ma ligne de participant changée tout de suite, remise comme avant si le serveur refuse (answered_at est posé par la base)
  async function patchMine(id, fields, local = {}){
    const before = c.cmembers;
    c.cmembers = (c.cmembers || []).map(m => m.challenge_id === id && m.user_id === uid() ? {...m, ...fields, ...local} : m); save(); changed();
    try { await rest('PATCH', `challenge_members?challenge_id=eq.${id}&user_id=eq.${uid()}`, fields, 'return=minimal'); }
    catch(e){ c.cmembers = before; save(); changed(); throw e; }
  }
  const answerChallenge = (id, status) => patchMine(id, {status}, {answered_at:new Date().toISOString()});
  const setProgress = (id, progress) => patchMine(id, {progress}, {updated_at:new Date().toISOString()});
  // Progression d'un ami dont je note les blocs (invitation à ma séance acceptée, 49_defis_note_par_un_ami.sql)
  async function noteProgress(id, user, session, v){
    await rest('POST', 'rpc/challenge_note', {p_challenge:id, p_user:user, p_session:session, p_value:v});
    const m = (c.cmembers || []).find(x => x.challenge_id === id && x.user_id === user);
    if (m){ m.noted = v; m.progress = Math.max(m.progress, v); save(); changed(); }
  }
  async function endChallenge(id){ await rest('POST', 'rpc/challenge_end_now', {p_id:id}); await refresh(true); }
  async function cancelChallenge(id){ await rest('PATCH', `challenges?id=eq.${id}`, {cancelled:true}, 'return=minimal'); await refresh(true); }
  async function deleteChallenge(id){ await rest('DELETE', `challenges?id=eq.${id}`); c.challenges = challenges().filter(d => d.id !== id); save(); changed(); }
  async function deletePlan(id){ await rest('DELETE', `plans?id=eq.${id}`); c.plans = plans().filter(p => p.id !== id); save(); changed(); }
  const myReaction = (owner, id) => { const k = valid() && c.kudos.find(x => x.owner === owner && x.session_id === id && x.from_user === uid()); return k ? k.kind || 'bravo' : null; };
  async function react(owner, id, kind){
    const me = uid(), had = c.kudos.find(k => k.owner === owner && k.session_id === id && k.from_user === me), before = c.kudos;
    const others = c.kudos.filter(k => k !== had);
    c.kudos = kind ? [{owner, session_id:id, from_user:me, kind, created_at:had ? had.created_at : new Date().toISOString()}, ...others] : others;
    save(); changed();
    if (outbox.some(o => o.key === 'k|' + owner + '|' + id)){ queue({t:'react', key:'k|' + owner + '|' + id, owner, id, kind}); return; }
    try {
      const q = `kudos?owner=eq.${owner}&session_id=eq.${encodeURIComponent(id)}&from_user=eq.${me}`;
      if (!kind) await rest('DELETE', q);
      else if (had) await rest('PATCH', q, {kind}, 'return=minimal');
      else await rest('POST', 'kudos', {owner, session_id:id, kind}, 'return=minimal');
    } catch(e){ if (netErr(e)){ queue({t:'react', key:'k|' + owner + '|' + id, owner, id, kind}); return; } c.kudos = before; save(); changed(); throw e; }
  }
  async function toggleKudos(owner, id){
    const had = !!myReaction(owner, id);
    await react(owner, id, had ? null : 'bravo');
    return !had;
  }
  const commentsFor = (owner, id) => valid() ? (c.comments || []).filter(x => x.owner === owner && x.session_id === id && !HIDE.has(x.id))
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)) : [];
  async function addComment(owner, id, body, replyTo, mentions){
    const send = {owner, session_id:id, body, ...(replyTo ? {reply_to:replyTo} : {}), ...((mentions || []).length ? {mentions} : {})};
    let r;
    try { r = await rest('POST', 'comments', send, 'return=representation'); }
    catch(e){
      if (!netErr(e)) throw e;
      const m = c.me || {}, row = {id:tmpId(), owner, session_id:id, from_user:uid(), body, reply_to:replyTo || null, mentions:mentions || [], author_name:m.name, author_color:m.color, author_avatar:m.avatar, created_at:new Date().toISOString(), pending:true};
      queue({t:'comment', send, row}); applyOut(outbox[outbox.length - 1]); save(); changed(); return;
    }
    const ids = new Set((r || []).map(x => x.id));
    c.comments = [...(r || []), ...(c.comments || []).filter(x => !ids.has(x.id))]; save(); changed();
  }
  async function deleteComment(cid){
    const before = c.comments; c.comments = (c.comments || []).filter(x => x.id !== cid); save(); changed();
    try { await rest('DELETE', `comments?id=eq.${cid}`); } catch(e){ c.comments = before; save(); changed(); throw e; }
  }
  // Envoi de séances à un ami : [{id, title, date, end, part:{events, max, note}}]
  // extra : {invite} pour la partie d'une séance commune acceptée
  async function sendTransfer(to, sessions, extra = {}){
    for (let i = 0; i < sessions.length; i += 40)
      await rest('POST', 'transfers', {to_user:to, data:{...extra, sessions:sessions.slice(i, i + 40)}}, 'return=minimal');
  }
  async function deleteTransfer(id){
    c.inbox = (c.inbox || []).filter(t => t.id !== id); save();
    await rest('DELETE', `transfers?id=eq.${id}`);
  }
  /* ---------- Messages : avec un ami (clé = son id) ou en groupe (clé = 'g:' + id du groupe) ---------- */
  // Jamais les messages d'une personne que j'ai bloquée (même chargés à l'ouverture d'une conversation)
  // Conversation supprimée (v195, S.convDel {clé: date}) : pour moi seulement, ses messages jusqu'à cette date ne s'affichent plus ;
  // un nouveau message la fait revenir, sans l'ancien historique
  const convCut = () => (app && app.get && app.get().convDel) || {};
  const msgs = () => { if (!valid()) return []; const cut = convCut(), me = uid(), any = Object.keys(cut).length;
    return (c.messages || []).filter(m => !(c.blocked || []).includes(m.from_user) && !HIDE.has(m.id) && !(any && cut[keyOf(m, me)] >= Date.parse(m.created_at))); };
  const gidOf = key => String(key).startsWith('g:') ? String(key).slice(2) : null;
  const keyOf = (m, me) => m.group_id ? 'g:' + m.group_id : (m.from_user === me ? m.to_user : m.from_user);
  const byDate = (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at);
  const groups = () => valid() ? c.groups || [] : [];
  const group = id => groups().find(g => g.id === id) || null;
  const membersOf = id => valid() ? (c.members || []).filter(m => m.group_id === id) : [];
  const myMember = id => (c.members || []).find(x => x.group_id === id && x.user_id === uid());
  const unreadMsg = (m, me) => m.from_user !== me && (m.group_id ? myMember(m.group_id) && Date.parse(m.created_at) > Date.parse(myMember(m.group_id).last_read_at) : m.to_user === me && !m.read_at);
  const thread = key => { const me = uid(); return msgs().filter(m => keyOf(m, me) === key).sort(byDate); };
  // Une conversation par ami ou par groupe : dernier message et non lus, la plus récente d'abord
  function conversations(){
    const me = uid(), by = new Map();
    msgs().forEach(m => {
      const k = keyOf(m, me), cv = by.get(k) || {key:k, last:null, mine:0, unread:0};
      if (!cv.last || Date.parse(m.created_at) > Date.parse(cv.last.created_at)) cv.last = m;
      if (m.from_user === me) cv.mine = Math.max(cv.mine, Date.parse(m.created_at));
      if (unreadMsg(m, me)) cv.unread++;
      by.set(k, cv);
    });
    const cut = convCut();
    groups().forEach(g => { if (!by.has('g:' + g.id) && !cut['g:' + g.id]) by.set('g:' + g.id, {key:'g:' + g.id, last:null, mine:0, unread:0}); }); // groupe encore sans message
    // En haut : les conversations non lues (la plus récente d'abord) ; puis celle où j'ai écrit le plus récemment ;
    // puis celles où je n'ai jamais écrit, par dernier message
    const at = cv => cv.last ? Date.parse(cv.last.created_at) : Date.parse((cv.group || {}).created_at || 0);
    const order = (a, b) => (!!b.unread - !!a.unread) || (a.unread && b.unread ? at(b) - at(a) : (b.mine || 0) - (a.mine || 0) || at(b) - at(a));
    return [...by.values()].map(cv => { const g = gidOf(cv.key); return {...cv, group:g ? group(g) : null, acc:g ? null : account(cv.key)}; })
      .filter(cv => cv.group || (cv.acc && isFriend(cv.key))).sort(order);
  }
  const unreadMessages = () => conversations().reduce((n, cv) => n + cv.unread, 0);
  // photo : image déjà réduite (data URL), envoyée à part juste après le message
  async function sendMessage(key, body, photo, opts = {}){
    const g = gidOf(key), row = {body:body || '', photo:!!photo, ...(g ? {group_id:g} : {to_user:key}),
      ...(g && (opts.mentions || []).length ? {mentions:opts.mentions} : {}), ...(opts.reply_to ? {reply_to:opts.reply_to} : {}), ...(opts.gif ? {gif:opts.gif} : {}), ...(opts.ref ? {ref:opts.ref} : {})};
    let r;
    try { r = (await rest('POST', 'messages', row, 'return=representation'))[0]; }
    catch(e){
      // Sans réseau : le message attend son tour ; sa photo attend dans le grand stockage (sans lui, elle n'est pas gardée)
      if (!netErr(e)) throw e;
      const tmp = {...row, id:tmpId(), from_user:uid(), created_at:new Date().toISOString(), read_at:null, author_name:(c.me || {}).name, pending:true};
      const ph = photo ? 'outphoto:' + tmp.id : null;
      if (ph){ if (typeof NoboStore === 'undefined' || !(await NoboStore.set(ph, photo))) throw e; PHOTOS[tmp.id] = photo; }
      queue({t:'msg', send:row, row:tmp, ...(ph ? {ph} : {})}); applyOut(outbox[outbox.length - 1]); save(); changed(); return tmp;
    }
    if (photo){
      try { await NoboSync.file('POST', 'm/' + r.id, photo); PHOTOS[r.id] = photo; }
      catch(e){ await rest('DELETE', `messages?id=eq.${r.id}`).catch(() => {}); throw e; }
    }
    c.messages = [r, ...msgs()]; save();
    return r;
  }
  // Conversation à l'écran : la fonction push ne prévient pas pour celle-ci (null : aucune)
  // Par appareil : seul l'appareil qui a la conversation sous les yeux n'est pas notifié (repéré par son abonnement push)
  let DEVICE = null;
  try { DEVICE = localStorage.getItem('nobo.device') || ('d' + Math.random().toString(36).slice(2, 12)); localStorage.setItem('nobo.device', DEVICE); } catch(e){ DEVICE = DEVICE || 'd' + Math.random().toString(36).slice(2, 12); }
  // Appli ouverte sur cet appareil (chat = conversation affichée, ou « * ») : pas de notification iPhone ici.
  // Renvoie une empreinte de ce qui me concerne (messages, bravos, commentaires…), qui change dès qu'il y a du nouveau.
  // tok : jeton de cette période à l'écran (voir 35_presence_jeton.sql)
  async function ping(chat, tok){
    if (!uid()) return null;
    const ep = window.NoboPush ? await NoboPush.endpoint() : null;
    return rest('POST', 'rpc/ping', {dev:DEVICE, chat, ep, tok});
  }
  // Appli quittée : la présence est retirée tout de suite (même si iOS met l'appli en pause juste après).
  // Seulement celle de ce jeton : sur iPhone ce départ part souvent au retour dans l'appli, et ne doit pas effacer la nouvelle présence
  function leave(tok){ const me = uid(); if (me && /^[a-z0-9]{6,39}$/.test(tok || '')) NoboSync.beacon('DELETE', `chat_presence?user_id=eq.${me}&device=eq.${DEVICE}&tok=eq.${tok}`); }
  async function deleteMessage(id){
    // Le message est déjà caché (bulle « Annuler ») : on le cherche dans tout le cache, pas dans msgs() qui l'écarte
    const m = (c.messages || []).find(x => x.id === id), before = c.messages; c.messages = msgs().filter(x => x.id !== id); save();
    // La photo d'abord (après le message, elle ne serait plus à moi : le ménage de nuit s'en chargerait)
    if (m && m.photo && m.from_user === uid()) await NoboSync.file('DELETE', 'm/' + id).catch(() => {});
    try { await rest('DELETE', `messages?id=eq.${id}`); } catch(e){ c.messages = before; save(); throw e; }
  }
  // Conversation ouverte : on recharge ses 60 derniers messages (nouveaux, supprimés, lus)
  async function pollThread(key){
    const me = uid(), g = gidOf(key), sig = () => thread(key).map(m => m.id + (m.read_at ? '+' : '')).join();
    const filter = g ? `group_id=eq.${g}` : `group_id=is.null&or=(and(from_user.eq.${key},to_user.eq.${me}),and(from_user.eq.${me},to_user.eq.${key}))`;
    const r = await rest('GET', `messages?select=${MSG_COLS}&${filter}&order=created_at.desc&limit=60`);
    const lk = (r.length ? await rest('GET', `message_likes?select=message_id,user_id,kind,created_at&message_id=in.(${r.map(m => m.id).join(',')})`) : []).filter(l => !(c.blocked || []).includes(l.user_id));
    const lsig = () => (c.mlikes || []).filter(l => r.some(m => m.id === l.message_id)).map(l => l.message_id + l.user_id + (l.kind || '')).sort().join();
    const lBefore = lsig(), rid = new Set(r.map(m => m.id));
    c.mlikes = [...(c.mlikes || []).filter(l => !rid.has(l.message_id)), ...lk];
    const likesChanged = lsig() !== lBefore;
    const readHere = new Map(thread(key).filter(m => m.to_user === me && m.read_at).map(m => [m.id, m.read_at]));
    r.forEach(m => { if (m.to_user === me && !m.read_at && readHere.has(m.id)) m.read_at = readHere.get(m.id); });
    const before = sig(), ids = new Set(r.map(m => m.id)), oldest = r.length === 60 ? Date.parse(r[r.length - 1].created_at) : -Infinity;
    // gardés : les autres conversations, les messages plus anciens, et un message que je viens d'envoyer (réponse en route)
    const keep = msgs().filter(m => !ids.has(m.id) && (keyOf(m, me) !== key || Date.parse(m.created_at) < oldest || (m.from_user === me && Date.now() - Date.parse(m.created_at) < 15000)));
    c.messages = [...r, ...keep]; save();
    return sig() !== before || likesChanged;
  }
  async function markThreadRead(key){
    const me = uid(), g = gidOf(key), t = thread(key).filter(m => m.from_user !== me);
    if (g){
      const mem = myMember(g), last = t[t.length - 1];
      if (!mem || !last || Date.parse(last.created_at) <= Date.parse(mem.last_read_at)) return;
      // pas avant le dernier message reçu (au cas où l'horloge du téléphone retarde)
      mem.last_read_at = new Date(Math.max(Date.now(), Date.parse(last.created_at) + 1)).toISOString(); save();
      await rest('PATCH', `chat_members?group_id=eq.${g}&user_id=eq.${me}`, {last_read_at:mem.last_read_at}, 'return=minimal').catch(() => {});
      return;
    }
    const un = t.filter(m => m.to_user === me && !m.read_at);
    if (!un.length) return;
    const now = new Date().toISOString(); un.forEach(m => m.read_at = now); save();
    await rest('PATCH', `messages?from_user=eq.${key}&to_user=eq.${me}&read_at=is.null`, {read_at:now}, 'return=minimal').catch(() => {});
  }
  // Photos : chargées à l'affichage, gardées en mémoire le temps de la visite
  const PHOTOS = {}, photoWait = {};
  const photoNow = id => PHOTOS[id] || null;
  function photo(id){
    if (PHOTOS[id]) return Promise.resolve(PHOTOS[id]);
    // Message pas encore parti : sa photo attend sur le téléphone
    if (String(id).startsWith('tmp-')) return (typeof NoboStore !== 'undefined' ? NoboStore.get('outphoto:' + id) : Promise.resolve(null)).then(d => { if (d) PHOTOS[id] = d; return d || null; });
    // Seau de photos (46), sinon ancienne table (photos envoyées avant, effacées avec leur message au bout de 60 jours)
    return photoWait[id] = photoWait[id] || NoboSync.file('GET', 'm/' + id)
      .then(d => d || rest('GET', `message_photos?select=data&message_id=eq.${id}`).then(r => r[0] && r[0].data))
      .then(d => { if (d) PHOTOS[id] = d; return PHOTOS[id] || null; }).catch(() => null)
      .finally(() => { delete photoWait[id]; });
  }
  /* ---------- « J'aime » : messages (kind 'm') et commentaires (kind 'c') ---------- */
  const likeList = kind => (valid() ? (kind === 'm' ? c.mlikes : c.clikes) : null) || [];
  const likesOf = (kind, id) => likeList(kind).filter(l => (kind === 'm' ? l.message_id : l.comment_id) === id);
  const liked = (kind, id) => likesOf(kind, id).some(l => l.user_id === uid());
  const myMsgReaction = id => { const l = (c.mlikes || []).find(x => x.message_id === id && x.user_id === uid()); return l ? l.kind || 'heart' : null; };
  async function reactMsg(id, kind){
    if (String(id).startsWith('tmp-')) return; // message pas encore parti : rien à aimer côté serveur
    const had = myMsgReaction(id), before = c.mlikes || [];
    const others = before.filter(l => !(l.message_id === id && l.user_id === uid()));
    c.mlikes = kind ? [{message_id:id, user_id:uid(), kind, created_at:new Date().toISOString()}, ...others] : others;
    save(); changed();
    try {
      const q = `message_likes?message_id=eq.${id}&user_id=eq.${uid()}`;
      if (outbox.some(o => o.key === 'm|' + id)){ queue({t:'mreact', key:'m|' + id, id, kind}); return; }
      if (!kind) await rest('DELETE', q);
      else if (had) await rest('PATCH', q, {kind}, 'return=minimal');
      else await rest('POST', 'message_likes', {message_id:id, kind}, 'return=minimal');
    } catch(e){ if (netErr(e)){ queue({t:'mreact', key:'m|' + id, id, kind}); return; } c.mlikes = before; save(); changed(); throw e; }
  }
  async function toggleLike(kind, id){
    const key = kind === 'm' ? 'mlikes' : 'clikes', col = kind === 'm' ? 'message_id' : 'comment_id', table = kind === 'm' ? 'message_likes' : 'comment_likes';
    const had = liked(kind, id), before = c[key] || [];
    c[key] = had ? before.filter(l => !(l[col] === id && l.user_id === uid())) : [{[col]:id, user_id:uid(), created_at:new Date().toISOString()}, ...before];
    save(); changed();
    if (String(id).startsWith('tmp-')){ c[key] = before; return had; } // pas encore parti : rien à aimer côté serveur
    try {
      if (kind === 'c' && outbox.some(o => o.key === 'c|' + id)){ queue({t:'clike', key:'c|' + id, id, on:!had}); return !had; }
      if (had) await rest('DELETE', `${table}?${col}=eq.${id}&user_id=eq.${uid()}`);
      else await rest('POST', table, {[col]:id}, 'return=minimal');
    } catch(e){
      if (netErr(e) && kind === 'c'){ queue({t:'clike', key:'c|' + id, id, on:!had}); return !had; }
      if (netErr(e) && kind === 'm'){ queue({t:'mreact', key:'m|' + id, id, kind:had ? null : 'heart'}); return !had; }
      c[key] = before; save(); changed(); throw e;
    }
    return !had;
  }

  /* ---------- Groupes ---------- */
  async function createGroup(name, ids){ const id = await rest('POST', 'rpc/create_group', {group_name:name, members:ids}); await refresh(true); return id; }
  async function addMembers(g, ids){ await rest('POST', 'rpc/add_group_members', {g, members:ids}); await refresh(true); }
  const isMuted = g => { const m = myMember(g); return !!(m && m.muted); };
  async function muteGroup(g, muted){
    const m = myMember(g); if (!m) return;
    const before = m.muted; m.muted = muted; save(); changed();
    try { await rest('PATCH', `chat_members?group_id=eq.${g}&user_id=eq.${uid()}`, {muted}, 'return=minimal'); }
    catch(e){ m.muted = before; save(); changed(); throw e; }
  }
  async function renameGroup(g, name){ await rest('PATCH', `chat_groups?id=eq.${g}`, {name}, 'return=minimal'); const x = group(g); if (x){ x.name = name; save(); changed(); } }
  async function leaveGroup(g){
    await rest('DELETE', `chat_members?group_id=eq.${g}&user_id=eq.${uid()}`);
    c.groups = groups().filter(x => x.id !== g); c.members = (c.members || []).filter(m => m.group_id !== g); c.messages = msgs().filter(m => m.group_id !== g);
    save(); changed();
  }

  /* ---------- En séance : mes amis voient que je grimpe (début, points, blocs) ---------- */
  // Début et fin envoyés tout de suite ; pendant la séance, au plus une mise à jour toutes les 15 secondes (avec le résumé live_data)
  let liveTimer = null, liveWant, liveSent = '';
  function setLive(v){
    if (!uid()) return;
    const sig = liveSig(v);
    if (sig === liveSent && !liveTimer) return;
    liveWant = v;
    const starting = !v || !liveSent;
    if (liveTimer && !starting) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(sendLive, starting ? 400 : 15000);
  }
  const liveSig = v => v ? [v.since, v.pts, v.blocs, JSON.stringify(v.data || null)].join() : '';
  async function sendLive(){
    liveTimer = null;
    const v = liveWant, sig = liveSig(v);
    if (sig === liveSent) return;
    const row = v ? {live_since:new Date(v.since).toISOString(), live_pts:v.pts, live_blocs:v.blocs, live_data:v.data || null, live_at:new Date().toISOString()}
      : {live_since:null, live_pts:null, live_blocs:null, live_data:null, live_at:new Date().toISOString()};
    try { await rest('PATCH', `accounts?id=eq.${uid()}`, row, 'return=minimal'); liveSent = sig; if (c.me) Object.assign(c.me, row); save(); }
    catch(e){ liveTimer = setTimeout(sendLive, 30000); } // pas de réseau : on réessaie
    if (liveWant !== v) setLive(liveWant);
  }
  // Au lancement : ce que le serveur sait de moi (une séance restée « en cours » sur un autre appareil, par exemple)
  const liveKnown = () => { const m = c.me; liveSent = m && m.live_since ? liveSig({since:Date.parse(m.live_since), pts:m.live_pts, blocs:m.live_blocs, data:m.live_data}) : ''; };
  async function clearLive(){
    clearTimeout(liveTimer); liveTimer = null; liveWant = null;
    if (!uid() || !liveSent) return;
    await rest('PATCH', `accounts?id=eq.${uid()}`, {live_since:null, live_pts:null, live_blocs:null, live_data:null, live_at:new Date().toISOString()}, 'return=minimal');
    liveSent = '';
  }
  const isLive = a => !!(a && a.live_since && Date.now() - Date.parse(a.live_since) < 5*3600e3);
  const liveFriends = () => friends().filter(isLive);
  // Séances en direct seules (sans tout relire) : toutes les 15 s quand je grimpe avec un ami sur son téléphone
  const LIVE_K = ['live_since', 'live_pts', 'live_blocs', 'live_at', 'live_data'];
  async function refreshLive(){
    if (!valid() || refreshing) return;
    try {
      const L = new Map(((await rest('POST', 'rpc/live_status', {})) || []).map(x => [x.id, x]));
      let moved = false;
      c.accounts.forEach(a => { const n = L.get(a.id) || {}; LIVE_K.forEach(k => { const v = n[k] ?? null; if (JSON.stringify(a[k] ?? null) !== JSON.stringify(v)){ a[k] = v; moved = true; } }); });
      if (moved){ save(); changed(); }
    } catch(e){}
  }

  /* ---------- Invitations à une séance commune ---------- */
  async function sendInvite(to, sid, title, planId){
    const me = uid();
    let r = null;
    try { r = (await rest('POST', 'session_invites', {to_user:to, session_id:sid, title:(title || '').slice(0, 110), ...(planId ? {plan_id:planId} : {})}, 'return=representation'))[0]; }
    catch(e){ // déjà envoyée (réponse perdue en route) : on la relit
      r = (await rest('GET', `session_invites?select=*&from_user=eq.${me}&to_user=eq.${to}&session_id=eq.${encodeURIComponent(sid)}`))[0];
      if (!r) throw e;
    }
    c.invites = [r, ...(c.invites || []).filter(i => i.id !== r.id)]; save(); changed();
    return r;
  }
  async function cancelInvite(sid, to){
    await rest('DELETE', `session_invites?from_user=eq.${uid()}&to_user=eq.${to}&session_id=eq.${encodeURIComponent(sid)}`);
    c.invites = (c.invites || []).filter(i => !(i.from_user === uid() && i.to_user === to && i.session_id === sid)); save(); changed();
  }
  // Relancer : l'ancienne invitation est effacée et une nouvelle part (nouvelle notification)
  async function resendInvite(to, sid, title){ await cancelInvite(sid, to); return sendInvite(to, sid, title); }
  async function answerInvite(id, status){
    await rest('PATCH', `session_invites?id=eq.${id}&to_user=eq.${uid()}`, {status}, 'return=minimal');
    c.invites = (c.invites || []).map(i => i.id === id ? {...i, status, answered_at:new Date().toISOString()} : i); save(); changed();
  }
  async function addFriend(code){
    if (!(await ensureAccount(app.get()))) throw new Error('Choisis d’abord ton profil.');
    const r = await rest('POST', 'rpc/add_friend', {friend_code:code});
    await refresh(true);
    return r;
  }
  async function accept(id){
    await rest('PATCH', `friendships?requester=eq.${id}&addressee=eq.${uid()}`, {status:'accepted'}, 'return=minimal');
    await refresh(true);
  }
  /* ---------- Bloquer et signaler (voir 26_signaler_bloquer.sql) ---------- */
  const isBlocked = id => valid() && (c.blocked || []).includes(id);
  async function block(id){ await rest('POST', 'rpc/block_user', {target:id}); delete byFriend[id]; await refresh(true); }
  async function unblock(id){ await rest('POST', 'rpc/unblock_user', {target:id}); await refresh(true); }
  const blockedPeople = () => rest('POST', 'rpc/blocked_people', {});
  // kind : profile, message, comment ou session ; la base retrouve l'auteur d'un message ou d'un commentaire
  const report = (kind, target, ref, reason, details) => rest('POST', 'reports', {kind, target:target || null, ref:ref || null, reason, details:details || null}, 'return=minimal');
  async function remove(id){
    const me = uid();
    await rest('DELETE', `friendships?or=(and(requester.eq.${id},addressee.eq.${me}),and(requester.eq.${me},addressee.eq.${id}))`);
    await refresh(true);
  }
  function reset(){ c = {...EMPTY}; cacheGen++; clearTimeout(saveTimer); saveTimer = null; write(CACHE_K, null); write(NOTIF_K, null); NoboStore.del(CACHE_K).catch(() => {}); }

  let listening = false, hiddenAt = 0, hiddenSince = 0;
  function init(a){
    app = a;
    cacheReady.then(changed);
    if (!uid()) return;
    publish().then(() => refresh(true));
    if (listening) return;
    listening = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden'){ hiddenAt = Date.now(); return; }
      if (hiddenAt){ hiddenSince = Date.now() - hiddenAt; hiddenAt = 0; }
      refresh();
    });
    // Appli ouverte : on regarde s'il y a du nouveau, à un rythme qui dépend de la page et de l'activité (app.pace, main.js) :
    // pas de relecture en arrière-plan ni sans réseau (les notifications prennent le relais)
    setInterval(() => {
      if (document.visibilityState !== 'visible' || navigator.onLine === false) return;
      if (Date.now() - lastFetch >= (app && app.pace ? app.pace() : 45000)) refresh();
    }, 15000);
    addEventListener('online', () => { publishSoon(500); refresh(true); });
  }

  return {
    init, refresh, publish, publishSoon, reset, uid, flush, pending:() => outbox.length,
    me: () => valid() ? c.me : null, myCode: () => valid() && c.me ? c.me.code : null,
    account, certOf, friends, incoming, outgoing, feed, kudosFor, findSession, loadFriend, sessionsOf, isFriend,
    notifications, unread, markRead, lastSeen: () => nstate().seen,
    plans, plan, planMembers, myPlanStatus, createPlan, answerPlan, updatePlan, invitePlan, deletePlan, calendarToken,
    challenges, challenge, challengeMembers, myChallengeStatus, createChallenge, answerChallenge, setProgress, noteProgress, endChallenge, cancelChallenge, deleteChallenge,
    toggleKudos, react, myReaction, reactMsg, myMsgReaction, addFriend, requestFriend, person, relation, accept, remove, commentsFor, addComment, deleteComment, sendTransfer, deleteTransfer,
    pendingInvites, acceptedInvites, cleanEvent, inviteFor, sendInvite, answerInvite, cancelInvite, resendInvite, pendingTransfers, setLive, clearLive, isLive, liveFriends, refreshLive, isMuted, muteGroup,
    thread, conversations, unreadMessages, sendMessage, deleteMessage, hide, unhide, ping, leave, pollThread, markThreadRead, photo, photoNow, likesOf, liked, toggleLike,
    groups, group, membersOf, createGroup, addMembers, renameGroup, leaveGroup,
    isBlocked, block, unblock, blockedPeople, report,
  };
})();
