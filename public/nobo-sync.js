/* Nobbo · comptes et synchronisation (Supabase, sans bibliothèque).
   Connexion par code reçu par e-mail (marche dans l'appli installée, contrairement aux liens magiques).
   Toutes les données d'un compte tiennent dans un seul document (table user_state), versionné par `rev`
   pour ne jamais écraser une version plus récente : en cas de conflit, on fusionne puis on renvoie. */
'use strict';
const NoboSync = (() => {
  // Serveur : config.js
  const URL = (window.GRIMPE_CONFIG || {}).supabaseUrl || '';
  const KEY = (window.GRIMPE_CONFIG || {}).supabaseKey || '';
  const AUTH_K = 'nobo.auth', META_K = 'nobo.sync';
  // Préférences propres à chaque téléphone : jamais envoyées, jamais écrasées.
  const LOCAL_KEYS = ['muted', 'theme', 'wall', 'wallK', 'onboarded', 'lastBackup', 'activeId'];
  const LISTS = ['profiles', 'sessions', 'exercises', 'projects', 'gyms', 'guests', 'cards'];

  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch(e){ return d; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
  let auth = read(AUTH_K, null);
  let meta = read(META_K, {rev:0, seq:0, sent:0, owner:null, last:0});
  const saveMeta = () => write(META_K, meta);
  let app = null, timer = null, running = null, again = false;
  const state = {s: auth ? 'idle' : 'off', last: meta.last};
  const setStatus = s => { state.s = s; state.last = meta.last; app && app.onStatus && app.onStatus(state); };

  /* ---------- Connexion ---------- */
  function errMsg(j, status){
    const c = j.error_code || j.code || '';
    if (status === 429 || /rate_limit/.test(c)) return "Trop d'essais. Réessaie dans quelques minutes.";
    if (/invalid_credentials|invalid_grant/.test(c)) return 'Mot de passe faux.';
    if (/otp_expired|invalid/.test(c) || status === 403) return 'Code faux ou expiré.';
    if (/email_address_invalid|validation/.test(c)) return 'Adresse e-mail invalide.';
    return j.msg || j.error_description || j.message || 'Erreur (' + status + ')';
  }
  async function authPost(path, body){
    let r;
    try { r = await fetch(URL + '/auth/v1/' + path, {method:'POST', headers:{apikey:KEY, 'Content-Type':'application/json'}, body:JSON.stringify(body)}); }
    catch(e){ const err = new Error('Pas de connexion internet.'); err.offline = true; throw err; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok){ const err = new Error(errMsg(j, r.status)); err.status = r.status; throw err; }
    return j;
  }
  function keep(j){
    auth = {access_token:j.access_token, refresh_token:j.refresh_token,
      expires_at:j.expires_at || Math.floor(Date.now()/1000) + (j.expires_in || 3600),
      user:{id:j.user.id, email:j.user.email, prov:((j.user.app_metadata || {}).providers || []).filter(x => typeof x === 'string').slice(0, 5)}};
    write(AUTH_K, auth);
  }
  const sendCode = email => authPost('otp', {email, create_user:true});
  async function verify(email, code){
    // Premier compte : selon le réglage Supabase, le code peut être un code d'inscription
    try { keep(await authPost('verify', {type:'email', email, token:code})); }
    catch(e){ if (e.status !== 403 && e.status !== 400) throw e; keep(await authPost('verify', {type:'signup', email, token:code})); }
    return auth.user;
  }
  // Compte de vérification d'Apple (REVIEW_LOGINS, pages.js) : il ne peut pas recevoir de code, il a un mot de passe
  async function signInPassword(email, password){ keep(await authPost('token?grant_type=password', {email, password})); return auth.user; }
  // Continuer avec Apple (v196, appli iPhone) : jeton d'identité donné par iOS, vérifié par Supabase avec le nonce
  async function signInIdToken(provider, id_token, nonce){ keep(await authPost('token?grant_type=id_token', {provider, id_token, nonce})); return auth.user; }
  async function token(force){
    if (!auth) throw new Error('Non connecté');
    if (force || auth.expires_at - 60 < Date.now()/1000){
      try { keep(await authPost('token?grant_type=refresh_token', {refresh_token:auth.refresh_token})); }
      catch(e){ if (!e.offline && (e.status === 400 || e.status === 401)){ forget(); setStatus('off'); } throw e; }
    }
    return auth.access_token;
  }
  function forget(){ auth = null; write(AUTH_K, null); }
  // Fonction serveur réservée aux comptes connectés : réponse JSON, erreur avec son code (err.status)
  async function call(name, body){
    let r;
    try { r = await fetch(URL + '/functions/v1/' + name, {method:'POST', headers:{apikey:KEY, Authorization:'Bearer ' + await token(), 'Content-Type':'application/json'}, body:JSON.stringify(body)}); }
    catch(e){ const err = new Error('Pas de connexion internet.'); err.offline = true; throw err; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok){ const err = new Error(j.error || 'Erreur (' + r.status + ')'); err.status = r.status; throw err; }
    return j;
  }
  // Requête qui doit partir même si l'appli passe en arrière-plan (keepalive), avec le jeton actuel
  function beacon(method, path){
    if (!auth) return;
    try { fetch(URL + '/rest/v1/' + path, {method, keepalive:true, headers:{apikey:KEY, Authorization:'Bearer ' + auth.access_token}}).catch(() => {}); } catch(e){}
  }
  function signOut(){
    const t = auth && auth.access_token;
    if (t) fetch(URL + '/auth/v1/logout', {method:'POST', headers:{apikey:KEY, Authorization:'Bearer ' + t}}).catch(() => {});
    meta = {rev:0, seq:0, sent:0, owner:meta.owner, last:0}; saveMeta();
    forget(); setStatus('off');
  }

  /* ---------- Base de données ---------- */
  async function rest(method, path, body, prefer, retried){
    const r = await fetch(URL + '/rest/v1/' + path, {method, headers:{apikey:KEY, Authorization:'Bearer ' + await token(retried),
      'Content-Type':'application/json', ...(prefer ? {Prefer:prefer} : {})}, body:body ? JSON.stringify(body) : undefined});
    if (r.status === 401 && !retried) return rest(method, path, body, prefer, true);
    if (!r.ok){
      const j = await r.json().catch(() => ({})); const e = new Error(j.message || 'Erreur serveur ' + r.status); e.status = r.status;
      // Refus inattendu : remonté tout seul (nobo-errors.js, sans identifiant ni valeur)
      if (typeof NoboErrors !== 'undefined') NoboErrors.http(method, path, r.status, j.code, j.message);
      throw e;
    }
    const txt = await r.text(); // 201/204 : réponse vide
    return txt ? JSON.parse(txt) : null;
  }

  /* ---------- Fusion ---------- */
  const strip = s => { const o = {...s}; LOCAL_KEYS.forEach(k => delete o[k]); return o; };
  const hasData = s => !!s && LISTS.some(k => (s[k] || []).length);
  function merge(local, remote){
    const tomb = {...(remote.tomb || {}), ...(local.tomb || {})}, old = Date.now() - 365*864e5;
    Object.keys(tomb).forEach(id => { if (tomb[id] < old) delete tomb[id]; });
    const out = {...remote, ...local, tomb};
    LISTS.forEach(k => {
      const m = new Map();
      (remote[k] || []).forEach(x => m.set(x.id, x));
      (local[k] || []).forEach(x => m.set(x.id, x)); // ce téléphone l'emporte en cas d'égalité
      out[k] = [...m.values()].filter(x => !tomb[x.id]);
    });
    out.sessions.sort((a, b) => (a.date || 0) - (b.date || 0));
    // Conversations supprimées (v195) : la plus récente suppression de chaque téléphone
    if (local.convDel || remote.convDel){ const d = {...(remote.convDel || {})}; Object.entries(local.convDel || {}).forEach(([k, t]) => { d[k] = Math.max(d[k] || 0, t); }); out.convDel = d; }
    // Un seul grimpeur par compte : le profil déjà enregistré en ligne reste « moi » (nouveau téléphone, profil recréé)
    if (remote.me && out.profiles.some(p => p.id === remote.me)) out.me = remote.me;
    return out;
  }
  function adopt(remote){
    const s = app.get(), out = {...remote};
    LOCAL_KEYS.forEach(k => { if (k in s) out[k] = s[k]; });
    LISTS.forEach(k => { out[k] = out[k] || []; });
    return out;
  }
  function apply(next){
    if (JSON.stringify(strip(next)) === JSON.stringify(strip(app.get()))) return;
    app.set(next);
  }

  /* ---------- Synchro ---------- */
  function syncNow(){
    if (!auth || !app) return Promise.resolve();
    // Suppression qu'on peut encore annuler (bulle « Annuler ») : rien ne part avant sa fermeture
    if (app.hold && app.hold()){ schedule(1500); return Promise.resolve(); }
    if (running){ again = true; return running; }
    running = (async () => {
      if (typeof NoboStore !== 'undefined') await NoboStore.stateReady;
      setStatus('syncing');
      try {
        for (let tries = 0; tries < 4; tries++){
          const rows = await rest('GET', 'user_state?select=rev');
          const remoteRev = rows.length ? rows[0].rev : 0;
          if (!remoteRev){
            if (hasData(app.get())){
              const seq = meta.seq;
              await rest('POST', 'user_state', {user_id:auth.user.id, data:strip(app.get()), rev:1}, 'return=minimal');
              meta.rev = 1; meta.sent = seq;
            }
            break;
          }
          if (remoteRev !== meta.rev){
            const [full] = await rest('GET', 'user_state?select=data,rev');
            // Version restaurée depuis l'historique en ligne (37_historique_sauvegardes.sql) : adoptée telle quelle, sans fusion
            // (sinon ce qui avait disparu reviendrait, ou ce qu'on restaure resterait effacé). Seulement sur un téléphone déjà
            // synchronisé avec ce compte, et une restauration récente : un nouveau téléphone garde la fusion habituelle.
            const ra = +(full.data && full.data.restoredAt) || 0;
            if (ra && ra !== meta.restored){
              meta.restored = ra;
              if (meta.rev !== 0 && Date.now() - ra < 7*864e5){ apply(adopt(full.data)); meta.rev = full.rev; meta.sent = meta.seq; break; }
            }
            const dirty = meta.seq !== meta.sent; // relu après le téléchargement : un bloc a pu être ajouté entre-temps
            if (!dirty && meta.rev !== 0){ apply(adopt(full.data)); meta.rev = full.rev; meta.sent = meta.seq; break; }
            apply(merge(app.get(), full.data)); meta.rev = full.rev;
            meta.seq++; // la fusion a peut-être ajouté des choses : on renvoie
          }
          if (meta.seq === meta.sent) break;
          const seq = meta.seq;
          const ok = await rest('PATCH', `user_state?user_id=eq.${auth.user.id}&rev=eq.${meta.rev}`,
            {data:strip(app.get()), rev:meta.rev + 1, updated_at:new Date().toISOString()}, 'return=representation');
          if (ok && ok.length){ meta.rev++; meta.sent = seq; break; }
          // quelqu'un (un autre téléphone) a écrit entre-temps : on recommence avec sa version
        }
        meta.owner = auth.user.id; meta.last = Date.now(); saveMeta();
        setStatus(meta.seq === meta.sent ? 'ok' : 'pending');
      } catch(e){
        saveMeta();
        setStatus(!auth ? 'off' : navigator.onLine === false || e instanceof TypeError || e.offline ? 'offline' : 'error');
      } finally {
        running = null;
        if (again){ again = false; schedule(1500); }
      }
    })();
    return running;
  }
  function schedule(ms){ clearTimeout(timer); timer = setTimeout(syncNow, ms); }
  function changed(){
    meta.seq++; saveMeta();
    if (auth){ if (state.s === 'ok') setStatus('pending'); schedule(3000); }
  }

  let listening = false;
  function init(a){
    app = a;
    if (!auth) return setStatus('off');
    syncNow();
    if (listening) return;
    listening = true;
    addEventListener('online', () => syncNow());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') schedule(300);
      else if (meta.seq !== meta.sent){ clearTimeout(timer); syncNow(); }
    });
  }
  // Après la connexion : `keepLocal` = ajouter les données de ce téléphone au compte.
  async function linked(keepLocal){
    meta = {rev:0, seq:keepLocal ? 1 : 0, sent:0, owner:auth.user.id, last:0};
    if (!keepLocal){
      const s = app.get(), blank = {...s}; LISTS.forEach(k => blank[k] = []); blank.tomb = {};
      app.set(blank);
    }
    saveMeta();
    if (running) await running;
    init(app);
    return running;
  }

  // Photos : seau privé « photos » de Supabase Storage (46_photos_fichiers.sql), droits calqués sur les anciennes tables.
  // Dans l'appli, une photo reste une data URL : convertie en fichier à l'envoi, relue en data URL. GET : null si absente ou
  // interdite. up = remplacer si elle existe (profil, projet ; jamais une photo de message).
  const toBytes = d => { const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(d || ''); if (!m) throw new Error('Photo illisible');
    const bin = atob(m[2]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return {type:m[1], a}; };
  const toData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  async function file(method, name, data, up, retried){
    const path = name.split('/').map(encodeURIComponent).join('/');
    const headers = {apikey:KEY, Authorization:'Bearer ' + await token(retried)};
    let body;
    if (data){ const x = toBytes(data); body = x.a; headers['Content-Type'] = x.type; if (up) headers['x-upsert'] = 'true'; }
    const r = await fetch(URL + '/storage/v1/object/' + (method === 'GET' ? 'authenticated/' : '') + 'photos/' + path, {method, headers, body});
    if (r.status === 401 && !retried) return file(method, name, data, up, true);
    if (method === 'GET'){ if (!r.ok) return null; const b = await r.blob(); return /^image\//.test(b.type) ? toData(b) : null; }
    if (!r.ok){
      const j = await r.json().catch(() => ({})); const e = new Error(j.message || j.error || 'Erreur serveur ' + r.status); e.status = r.status;
      if (typeof NoboErrors !== 'undefined' && method !== 'DELETE') NoboErrors.http(method, 'photos/' + name.split('/')[0], r.status, j.error, j.message);
      throw e;
    }
    return true;
  }

  // Envoi sans compte (signalement de bug) : avec la clé publique seule
  async function publicPost(path, body){
    const r = await fetch(URL + '/rest/v1/' + path, {method:'POST', headers:{apikey:KEY, Authorization:'Bearer ' + KEY, 'Content-Type':'application/json', Prefer:'return=minimal'}, body:JSON.stringify(body)});
    if (!r.ok){ const j = await r.json().catch(() => ({})); throw new Error(j.message || 'Erreur serveur ' + r.status); }
  }

  return {
    beacon,
    sendCode, verify, signInPassword, signInIdToken, signOut, syncNow, changed, init, linked, hasData, publicPost,
    rest, file, // utilisés par nobo-social.js
    fn: name => URL + '/functions/v1/' + name, // fonction serveur publique (calendrier)
    call, // fonction serveur pour un compte connecté (pass Apple Cartes)
    user: () => auth && auth.user,
    lastOwner: () => meta.owner,
    status: () => state,
  };
})();
