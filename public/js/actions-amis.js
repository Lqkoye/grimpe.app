/* Nobbo · Actions des boutons, suite (objet A) : défis, séances prévues, compte, amis, messages, signalements. Chargé dans l'ordre par index.html. */
'use strict';
Object.assign(A, {
  /* ---------- Défis (defis.js) ---------- */
  openDefis(){ sfx.tap(); go({name:'defis', back:V.name === 'defis' ? V.back : V}); },
  openDefi(el){ sfx.tap(); go({name:'defi', id:el.dataset.id, back:V.name === 'defi' ? V.back : V}); },
  defiNew(){ if (!planOn()) return; sfx.tap(); go({name:'defiEdit', f:defiForm(), back:V}); },
  defiAgain(el){ const d = NoboSocial.challenge(el.dataset.id); if (!d) return; sfx.tap(); go({name:'defiEdit', f:defiForm(d), back:V}); },
  defiMetric(el){ V.f.metric = el.dataset.v; if (V.f.metric !== 'blocs') V.f.lv = null; if (!defiTargets(V.f).includes(V.f.target)) V.f.target = null; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  defiLv(el){ V.f.lv = el.dataset.v === '' ? null : +el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  defiMode(el){ V.f.mode = el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  defiTarget(el){ V.f.target = +el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  defiEnd(el){ V.f.end = el.dataset.v; if (!defiTargets(V.f).includes(V.f.target)) V.f.target = null; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  defiTo(el){ V.f.to = el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  defiFriend(el){ const f = V.f, id = el.dataset.id; f.friends = f.friends.includes(id) ? f.friends.filter(x => x !== id) : [...f.friends, id]; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  defiGroup(el){ V.f.group = V.f.group === el.dataset.id ? null : el.dataset.id; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  async defiSave(el){
    const f = V.f;
    if (f.mode !== 'course' && !(f.target >= 1)){ toast('🎯 Choisis un objectif'); return; }
    if (f.to === 'group' ? !f.group : !f.friends.length){ toast(f.to === 'group' ? 'Choisis un groupe' : 'Choisis au moins un ami'); return; }
    if (el.disabled) return; el.disabled = true;
    try {
      const id = await NoboSocial.createChallenge({title:(f.title || '').trim(), metric:f.metric, lv:f.metric === 'blocs' ? f.lv : null, mode:f.mode, target:f.target,
        ends:defiEnds(f.end).toISOString(), group:f.to === 'group' ? f.group : null, invitees:f.to === 'friends' ? f.friends : [],
        session:f.end === 'session', starts:f.end === 'session' && defiLiveSession() ? new Date(defiLiveSession().date).toISOString() : null});
      sfx.ok(); toast('🏆 Défi lancé : que le meilleur gagne !');
      go({name:'defi', id, back:{name:'defis', back:V.back}});
    } catch(e){ el.disabled = false; toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : /rate_limited/.test(e.message) ? '⏳ Beaucoup de défis lancés aujourd’hui : réessaie demain' : /no_one/.test(e.message) ? 'Choisis au moins un ami' : '⚠️ Défi non lancé'); }
  },
  async defiAnswer(el){
    const id = el.dataset.id, v = el.dataset.v;
    if (el.disabled) return; el.disabled = true;
    try {
      await NoboSocial.answerChallenge(id, v);
      if (v === 'in'){ sfx.friend(); toast('💪 C’est parti ! Ta progression compte depuis le lancement du défi'); defiSync(); }
      else { sfx.tap(); toast('Tu passes ton tour'); }
      if (V.name === 'chat') refreshThread(); else { const y = appY(); render(); scrollApp(y); }
    } catch(e){ el.disabled = false; toast(/challenge_closed/.test(e.message) ? 'Ce défi est terminé' : '📡 Pas de réseau, réessaie'); }
  },
  defiLeave(el){
    const id = el.dataset.id; sfx.tap();
    confirmSheet('Quitter le défi ?', 'Tu sors du classement. Les autres continuent sans toi.', 'Quitter', 'red', async () => {
      try { await NoboSocial.answerChallenge(id, 'out'); sfx.undo(); toast('Tu as quitté le défi'); render(); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  // Défi de séance : l'organisateur le termine quand tout le monde part (résultat quelques minutes après)
  defiEndNow(el){
    const id = el.dataset.id; sfx.tap();
    confirmSheet('Terminer le défi ?', 'Le classement est figé pour tout le monde, le résultat arrive dans quelques minutes.', 'Terminer', '', async () => {
      try { await defiSync(); await NoboSocial.endChallenge(id); sfx.goal(); toast('🏁 Défi terminé'); if (V.name === 'defi') render(); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  defiCancel(el){
    const id = el.dataset.id; sfx.tap();
    confirmSheet('Arrêter le défi ?', 'Il s’arrête pour tout le monde, et les participants sont prévenus.', 'Arrêter le défi', 'red', async () => {
      try { await NoboSocial.cancelChallenge(id); sfx.undo(); toast('Défi arrêté'); render(); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  defiDelete(el){
    const id = el.dataset.id; sfx.tap();
    confirmSheet('Supprimer le défi ?', 'Il disparaît pour tous les participants, avec son classement.', 'Supprimer', 'red', async () => {
      try { await NoboSocial.deleteChallenge(id); sfx.undo(); go(V.back && V.back.name !== 'defi' ? V.back : {name:'defis'}); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  /* ---------- Planificateur ---------- */
  openStats(el){ sfx.tap(); go({name:'pstats', id:el.dataset.id, folds:[], back:V}); },
  openFStats(el){ sfx.tap(); go({name:'fstats', id:el.dataset.id, folds:[], back:V}); },
  openAgenda(){ sfx.tap(); go({name:'agenda', back:V.name === 'agenda' ? V.back : V}); },
  openPlan(el){ sfx.tap(); go({name:'plan', id:el.dataset.id, back:V.name === 'plan' ? V.back : V}); },
  planNew(){ sfx.tap(); go({name:'planEdit', f:planForm(), back:V}); },
  planEdit(el){ const p = NoboSocial.plan(el.dataset.id); if (!p) return; sfx.tap(); go({name:'planEdit', id:p.id, f:planForm(p), back:V}); },
  planDay(el){ V.f.day = +el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  planDur(el){ V.f.duration = +el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  planGym(el){ V.f.gym = V.f.gym === el.dataset.v ? '' : el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  planGymNew(){ sfx.tap(); gymSheet({plan:true}); },
  planKind(el){ V.f.kind = el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  planTo(el){ V.f.to = el.dataset.v; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  planFriend(el){ const f = V.f, id = el.dataset.id; f.friends = f.friends.includes(id) ? f.friends.filter(x => x !== id) : [...f.friends, id]; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  planGroup(el){ V.f.group = V.f.group === el.dataset.id ? null : el.dataset.id; sfx.tap(); const y = appY(); render(); scrollApp(y); },
  async planSave(el){
    const f = V.f, st = planStart(f);
    if (!/^\d{1,2}:\d{2}$/.test(f.time)){ toast('Choisis une heure'); return; }
    if (st.getTime() < Date.now() - 3600e3){ toast('Choisis un moment à venir'); return; }
    const fields = {title:(f.title || '').trim() || dayTitle(st), starts_at:st.toISOString(), duration:f.duration, gym:f.gym || null, kind:f.kind, note:(f.note || '').trim() || null};
    if (!V.id && f.to !== 'me' && (f.to === 'group' ? !f.group : !f.friends.length)){ toast(f.to === 'group' ? 'Choisis un groupe' : 'Choisis au moins un ami'); return; }
    if (el.disabled) return; el.disabled = true;
    try {
      S.planTime = f.time; if (f.gym) addGym(f.gym); save();
      if (V.id){ await NoboSocial.updatePlan(V.id, fields); sfx.select(); toast('📅 Séance mise à jour'); go({name:'plan', id:V.id, back:V.back && V.back.name === 'plan' ? V.back.back : V.back}); }
      else {
        const id = await NoboSocial.createPlan({...fields, starts:fields.starts_at, group:f.to === 'group' ? f.group : null, invitees:f.to === 'friends' ? f.friends : []});
        sfx.ok(); toast(f.to === 'me' ? '📅 Séance prévue' : '📅 Invitation envoyée'); go({name:'plan', id, back:{name:'agenda', back:V.back}});
      }
    } catch(e){ el.disabled = false; toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : /rate_limited/.test(e.message) ? '⏳ Beaucoup de séances prévues aujourd’hui : réessaie demain' : '⚠️ Séance non enregistrée'); }
  },
  // Choix sélectionné, pas encore envoyé : « Valider » l'envoie
  planPick(el){
    const id = el.dataset.id, v = el.dataset.v;
    if (v === NoboSocial.myPlanStatus(id) || PLAN_PICK[id] === v) delete PLAN_PICK[id]; else PLAN_PICK[id] = v;
    sfx.tap(); if (V.name === 'chat') refreshThread(); else { const y = appY(); render(); scrollApp(y); }
  },
  // Décaler (organisateur)
  planShift(el){ if (!NoboSocial.plan(el.dataset.id)) return; sfx.tap(); PLAN_SHIFT = {id:el.dataset.id, to:null}; planShiftSheet(); },
  planShiftPick(el){ const t = +el.dataset.v; sfx.tap(); PLAN_SHIFT.to = PLAN_SHIFT.to === t ? null : t; refreshSheet(planShiftSheet); },
  planShiftOther(el){ closeSheet(); A.planEdit(el); },
  async planShiftGo(el){
    const s = PLAN_SHIFT; if (!s || !s.to || el.disabled) return; el.disabled = true;
    try {
      await NoboSocial.updatePlan(s.id, {starts_at:new Date(s.to).toISOString()});
      closeSheet(); sfx.select(); toast('⏰ Séance décalée : ' + planWhen(NoboSocial.plan(s.id) || {starts_at:new Date(s.to).toISOString()}));
      const y = appY(); render(); scrollApp(y);
    } catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  calSub(){ sfx.tap(); calendarSubscribe().then(() => { const y = appY(); render(); scrollApp(y); }); },
  async planAnswer(el){
    const id = el.dataset.id, v = el.dataset.v, p0 = NoboSocial.plan(id);
    if (p0 && (p0.cancelled || planOver(p0))){ toast('Cette séance est passée : on ne peut plus y répondre'); const y = appY(); render(); scrollApp(y); return; }
    if (el.disabled) return; el.disabled = true;
    try {
      await NoboSocial.answerPlan(id, v); delete PLAN_PICK[id];
      v === 'yes' ? sfx.friend() : sfx.tap();
      const p = NoboSocial.plan(id);
      if (v === 'yes' && p && !calOn()) toast('✅ C’est noté ! Touche ici pour avoir tes séances dans ton calendrier', () => calendarSubscribe());
      else toast(v === 'yes' ? '✅ C’est noté, à bientôt sur le mur !' : v === 'maybe' ? '🤔 Réponse : peut-être' : 'Réponse : tu ne viens pas');
      if (V.name === 'chat') refreshThread(); else { const y = appY(); render(); scrollApp(y); }
    } catch(e){ el.disabled = false; toast(/plan_over/.test(e.message || '') ? 'Cette séance est passée : on ne peut plus y répondre' : '📡 Pas de réseau, réessaie'); }
  },
  // Lancer : l'organisateur note aussi pour les amis qui ont dit oui ; un invité, pour lui (il peut ajouter les autres)
  planLaunch(el){
    const p = NoboSocial.plan(el.dataset.id), me = meP(); if (!p || !me) return;
    const owner = p.owner === NoboSocial.uid(), yes = planYes(p).map(m => m.user_id).filter(u => u !== NoboSocial.uid() && NoboSocial.account(u));
    const gym = p.gym ? addGym(p.gym) : null; if (gym) save();
    sfx.tap(); go({name:'setup', title:planTitle(p) === 'Séance' ? dayTitle(Date.now()) : planTitle(p), sel:[me.id, ...(owner ? yes.map(u => 'f:' + u) : [])], gym, plan:p.id});
  },
  planInvite(el){ sfx.tap(); planInviteSheet(el.dataset.id); },
  planInvPick(el){ const id = el.dataset.id; PLAN_INV = PLAN_INV.includes(id) ? PLAN_INV.filter(x => x !== id) : [...PLAN_INV, id]; el.classList.toggle('on', PLAN_INV.includes(id)); $('#pinvgo').disabled = !PLAN_INV.length; sfx.tap(); },
  async planInviteGo(el){
    if (!PLAN_INV.length || el.disabled) return; el.disabled = true;
    try { await NoboSocial.invitePlan(el.dataset.id, PLAN_INV); closeSheet(); sfx.select(); toast('📅 Invitation envoyée'); render(); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  planCancel(el){
    const id = el.dataset.id;
    confirmSheet('Annuler la séance ?', 'Les invités sont prévenus. Elle reste dans l’agenda, marquée annulée.', 'Annuler la séance', 'red', async () => {
      try { await NoboSocial.updatePlan(id, {cancelled:true}); sfx.undo(); toast('Séance annulée, tes invités sont prévenus'); widgetSoon(0); render(); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  // Séance rien que pour moi : supprimée directement (personne à prévenir) ; annulée avec des invités : retirée de l'agenda
  planDelete(el){
    const id = el.dataset.id, solo = NoboSocial.planMembers(id).length <= 1;
    confirmSheet(solo ? 'Supprimer la séance ?' : 'Supprimer de l’agenda ?', solo ? 'Elle disparaît de ton agenda et de ton calendrier.' : 'La séance disparaît pour tout le monde.', 'Supprimer', 'red', async () => {
      try { await NoboSocial.deletePlan(id); sfx.undo(); widgetSoon(0); go(V.back && V.back.name !== 'plan' ? V.back : {name:'agenda'}); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  login(){ sfx.tap(); LG = {step:'email', email:''}; loginSheet(); },
  async lgSend(){
    const email = $('#lgmail').value.trim().toLowerCase(), terms = !!($('#lgterms') || {}).checked;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ LG.email = email; LG.terms = terms; LG.err = 'Adresse e-mail invalide.'; return loginSheet(); }
    // Conditions d'utilisation : à cocher avant de recevoir le code (retenu sur ce téléphone, puis dans le compte : termsCheck)
    if (!terms){ LG.email = email; LG.err = 'Coche la case pour accepter les conditions d’utilisation.'; sfx.undo(); return loginSheet(); }
    termsAgree();
    if (REVIEW_LOGINS.includes(email)){ sfx.tap(); LG = {step:'pwd', email}; return loginSheet(); }
    if (LG.busy) return; LG = {step:'email', email, terms:true, busy:true}; loginSheet();
    try { await NoboSync.sendCode(email); sfx.select(); LG = {step:'code', email}; }
    catch(e){ sfx.undo(); LG = {step:'email', email, terms:true, err:e.message}; }
    loginSheet();
  },
  // Continuer avec Apple (v196) : conditions cochées d'abord, comme pour le code ; annuler la fenêtre d'Apple ne fait rien
  async lgApple(){
    const terms = !!($('#lgterms') || {}).checked, email = (($('#lgmail') || {}).value || '').trim();
    if (!terms){ LG = {...LG, step:'email', email, terms:false, err:'Coche la case pour accepter les conditions d’utilisation.'}; sfx.undo(); return loginSheet(); }
    const A_ = appleNative(); if (!A_ || LG.busy) return;
    termsAgree(); sfx.tap();
    const nonce = rndHex(32);
    let r;
    try { r = await A_.signIn({nonce, names:true}); }
    catch(e){ if ((e && (e.code === 'annule' || /annule/.test(e.message || '')))) return;
      NoboErrors.report(e, 'apple (fenêtre)'); LG = {step:'email', email, terms:true, err:'Connexion avec Apple impossible. Réessaie, ou utilise ton e-mail.'}; return loginSheet(); }
    LG = {step:'email', email, terms:true, busy:'apple'}; loginSheet();
    try { const user = await NoboSync.signInIdToken('apple', r.idToken, nonce); APPLE_NAME = String(r.givenName || '').trim().slice(0, 20); LG = null; await lgLinked(user); }
    catch(e){ sfx.undo(); if (!e.offline) NoboErrors.report(e, 'apple (serveur)');
      LG = {step:'email', email, terms:true, err:e.offline ? e.message : 'Connexion avec Apple refusée. Réessaie, ou utilise ton e-mail.'}; loginSheet(); }
  },
  lgBack(){ sfx.tap(); LG = {step:'email', email:LG.email, terms:true}; loginSheet(); },
  // Comptes créés avant les conditions d'utilisation (ou après un changement important) : acceptées une fois
  termsAccept(el){
    if (!($('#tmok') || {}).checked){ const e = $('#tmerr'); if (e) e.textContent = 'Coche la case pour continuer.'; sfx.undo(); return; }
    termsAgree(); sfx.select(); closeSheet(); toast('✅ Merci, bonne grimpe !');
  },
  termsBox(){ const b = $('#tmok'), go = $('#tmgo'); if (go) go.disabled = !(b && b.checked); },
  async lgVerify(){
    const code = $('#lgcode').value.replace(/\D/g, '');
    if (code.length < 6){ LG.err = 'Le code fait au moins 6 chiffres.'; return loginSheet(); }
    if (LG.busy) return; LG.busy = true; LG.err = ''; $('#lgok').textContent = 'Vérification…';
    try { const user = await NoboSync.verify(LG.email, code); LG = null; await lgLinked(user); }
    catch(e){ sfx.undo(); LG.busy = false; LG.err = e.message; loginSheet(); }
  },
  async lgPwd(){
    const pwd = $('#lgpwd').value;
    if (!pwd){ LG.err = 'Entre le mot de passe.'; return loginSheet(); }
    if (LG.busy) return; LG.busy = true; LG.err = ''; $('#lgok').textContent = 'Connexion…';
    try { const user = await NoboSync.signInPassword(LG.email, pwd); LG = null; await lgLinked(user); }
    catch(e){ sfx.undo(); LG = {step:'pwd', email:LG.email, err:e.message}; loginSheet(); }
  },
  lgKeep(el){ sfx.tap(); lgLinked.cb(el.dataset.v === '1'); },
  async syncNow(){ sfx.tap(); await NoboSync.syncNow(); const s = NoboSync.status().s; toast(s === 'ok' ? '✅ À jour' : s === 'offline' ? '📡 Pas de réseau' : '⚠️ ' + syncText()); },
  logout(){
    sfx.tap();
    confirmSheet('Se déconnecter ?', 'Tu reviendras à la page de connexion. Tes données restent sur ce téléphone et reviennent avec ton compte.', 'Se déconnecter', 'red', async () => {
      await NoboSync.syncNow(); await NoboSocial.clearLive().catch(() => {}); await NoboPush.disable().catch(() => {}); NoboSync.signOut(); NoboSocial.reset(); LG = null; toast('Déconnecté'); V = {name:'login'}; render();
    });
  },
  pickMe(){ sfx.tap(); pickMeSheet(); },
  feedTab(el){ sfx.tap(); try { localStorage.setItem('nobo.feedtab', el.dataset.v); } catch(e){} render(); },
  // Conversation supprimée pour moi (v195) : jusqu'à son dernier message ; bulle « Annuler »
  convDel(el){
    const k = el.dataset.id, cv = NoboSocial.conversations().find(x => x.key === k), prev = (S.convDel || {})[k];
    const at = Math.max(Date.now(), cv && cv.last ? Date.parse(cv.last.created_at) : 0);
    S.convDel = {...(S.convDel || {}), [k]:at}; save(); sfx.tap(); render();
    undoable('Conversation supprimée', () => { const d = {...(S.convDel || {})}; if (prev) d[k] = prev; else delete d[k]; S.convDel = d; save(); render(); }, () => {});
  },
  openChat(el){ const w = el.parentElement; if (w && w.classList.contains('open')){ w.classList.remove('open'); el.style.transform = ''; return; } sfx.tap(); go({name:'chat', id:el.dataset.id, ...(V.name === 'messages' ? {back:V} : {})}); },
  openMessages(){ sfx.tap(); go({name:'messages', back:V}); },
  liveOpen(el){ sfx.tap(); liveSheet(el.dataset.id); },
  liveChat(el){ closeSheet(); A.openChat(el); },
  // Le détecteur de nudité se charge pendant qu'on choisit la photo (chat.js, nsfwModel)
  chatPhoto(){ sfx.tap(); const f = $('#chatfile'); if (f) f.click(); nsfwModel().catch(() => {}); },
  gifOpen(){ sfx.tap(); gifSheet(); },
  gifChip(el){ sfx.tap(); const q = $('#gifq'); if (q) q.value = el.dataset.l; clearTimeout(gifTimer); loadGifs(el.dataset.q); },
  async gifSend(el){
    const to = V.id, gif = el.dataset.v, reply = CHAT_REPLY && CHAT_REPLY.key === to ? CHAT_REPLY.id : null, quote = CHAT_QUOTE && CHAT_QUOTE.key === to ? CHAT_QUOTE : null;
    closeSheet(); CHAT_REPLY = null; CHAT_QUOTE = null; const rb = $('#chatreply'); if (rb) rb.innerHTML = '';
    try { await NoboSocial.sendMessage(to, '', null, {gif, reply_to:reply, ...(quote ? {ref:{owner:quote.owner, id:quote.id}} : {})}); sfx.tap(); refreshThread(); chatBottom(); }
    catch(e){ if (reply) CHAT_REPLY = {key:to, id:reply}; if (quote) CHAT_QUOTE = quote; if (rb) rb.innerHTML = chatReplyHTML(); toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : /rate_limited/.test(e.message) ? '⏳ Beaucoup de messages d’un coup : patiente un peu' : '⚠️ GIF non envoyé'); }
  },
  viewPhoto(el){
    sfx.tap();
    // Photo floutée (v198) : le premier toucher la dévoile sur place, le suivant l'ouvre en grand
    if (el.classList.contains('veil')){ photoUnveil(el.dataset.id); el.classList.remove('veil'); const w = el.closest('.msgveil'); if (w) w.classList.add('open'); return; }
    photoSheet(el.dataset.id);
  },
  // Deux touchers rapides sur un message : ❤️ (un seul toucher ne fait rien ; appui long : réactions et actions, voir social.js)
  msgTap(el){
    const id = el.dataset.id;
    if (MSG_TAP && MSG_TAP.id === id && Date.now() - MSG_TAP.t < 320){ MSG_TAP = null; doubleTapMsg(id); return; }
    MSG_TAP = {id, t:Date.now()};
  },
  // Pastille de réactions sous une bulle : le menu, avec qui a réagi
  msgWho(el){ sfx.tap(); openMsgFocus(el.dataset.id, false); },
  msgFocusClose(){ sfx.tap(); closeMsgFocus(); },
  async msgCopy(el){
    const m = NoboSocial.thread(V.id).find(x => x.id === el.dataset.id);
    closeMsgFocus();
    try { await navigator.clipboard.writeText(msgText(m)); sfx.tap(); toast('Message copié'); } catch(e){ toast('Copie impossible ici'); }
  },
  msgLike(el){ closeSheet(); likeMessage(el.dataset.id, false); },
  async likeComment(el){
    try { const on = await NoboSocial.toggleLike('c', el.dataset.id); on ? sfx.select() : sfx.tap(); refreshComments(true); }
    catch(e){ toast('📡 Pas de réseau, réessaie'); }
  },
  msgMenu(el){ closeMsgFocus(); A.msgDelete(el); },
  // Message : caché tout de suite chez moi, effacé pour tout le monde à la fermeture de la bulle « Annuler »
  msgDelete(el){
    closeSheet(); const id = el.dataset.id;
    NoboSocial.hide(id); sfx.undo(); refreshThread();
    undoable('🗑️ Message supprimé', () => { NoboSocial.unhide(id); refreshThread(); }, async () => {
      try { await NoboSocial.deleteMessage(id); }
      catch(e){ NoboSocial.unhide(id); refreshThread(); toast('📡 Message pas supprimé : pas de réseau, réessaie'); }
    });
  },
  newGroup(){ sfx.tap(); newGroupSheet(); },
  gPick(el){ sfx.tap(); el.classList.toggle('on'); gValidate(); },
  async groupCreate(el){
    const name = $('#gname').value.trim(), ids = [...document.querySelectorAll('[data-a=gPick].on')].map(b => b.dataset.id);
    if (!name || !ids.length) return;
    el.disabled = true; el.textContent = 'Création…';
    try { const id = await NoboSocial.createGroup(name, ids); closeSheet(); sfx.friend(); go({name:'chat', id:'g:' + id}); }
    catch(e){ $('#gerr').textContent = navigator.onLine === false ? 'Pas de réseau : réessaie.' : /rate_limited/.test(e.message) ? 'Trop de groupes créés d’un coup : réessaie plus tard.' : 'Création impossible, réessaie.'; el.disabled = false; el.textContent = 'Créer'; }
  },
  groupMenu(el){ sfx.tap(); groupSheet(el.dataset.id); },
  async groupRename(el){
    const name = $('#gname').value.trim(); if (!name) return;
    el.disabled = true;
    try { await NoboSocial.renameGroup(el.dataset.id, name); closeSheet(); sfx.select(); render(); toast('Groupe renommé'); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  async groupAdd(el){
    const ids = [...document.querySelectorAll('[data-a=gPick].on')].map(b => b.dataset.id); if (!ids.length) return;
    el.disabled = true; el.textContent = 'Ajout…';
    try { await NoboSocial.addMembers(el.dataset.id, ids); closeSheet(); sfx.ok(); render(); toast(ids.length > 1 ? 'Amis ajoutés au groupe' : 'Ami ajouté au groupe'); }
    catch(e){ el.disabled = false; el.textContent = 'Ajouter au groupe'; toast(/group_size/.test(e.message) ? 'Un groupe compte 12 personnes au plus' : '📡 Pas de réseau, réessaie'); }
  },
  groupLeave(el){
    const id = el.dataset.id, g = NoboSocial.group(id);
    confirmSheet(`Quitter « ${esc(g ? g.name : 'le groupe')} » ?`, 'Tu ne verras plus ses messages. Un membre pourra te rajouter.', 'Quitter', 'red', async () => {
      try { await NoboSocial.leaveGroup(id); sfx.undo(); go({name:'friends'}); toast('Tu as quitté le groupe'); }
      catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  async chatSend(el){
    const t = $('#chattext'), body = t.value.trim(), to = V.id; if (!body || el.disabled) return;
    // Champ vidé tout de suite : le clavier reste ouvert et on peut taper le message suivant pendant l'envoi
    const reply = CHAT_REPLY && CHAT_REPLY.key === to ? CHAT_REPLY.id : null, mentions = mentionsIn('chattext', body);
    const quote = CHAT_QUOTE && CHAT_QUOTE.key === to ? CHAT_QUOTE : null;
    el.disabled = true; t.value = ''; t.style.height = ''; CHAT_DRAFT[to] = '';
    CHAT_REPLY = null; CHAT_QUOTE = null; const rb = $('#chatreply'); if (rb) rb.innerHTML = '';
    try {
      await NoboSocial.sendMessage(to, body, null, {reply_to:reply, mentions, ...(quote ? {ref:{owner:quote.owner, id:quote.id}} : {})});
      MENTIONS.chattext = {};
      sfx.tap(); refreshThread(); chatBottom();
    } catch(e){
      if (!t.value && V.id === to){ t.value = body; CHAT_DRAFT[to] = body; if (reply) CHAT_REPLY = {key:to, id:reply}; if (quote) CHAT_QUOTE = quote; if (rb) rb.innerHTML = chatReplyHTML(); } // échec : on rend le texte
      toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : /rate_limited/.test(e.message) ? '⏳ Beaucoup de messages d’un coup : patiente un peu' : '⚠️ Message non envoyé');
    }
    el.disabled = false;
  },
  bugReport(){ sfx.tap(); bugSheet(); },
  // Réglages → À propos → « Noter Nobbo » : la page d'avis de l'App Store (l'appli iPhone l'ouvre dans l'App Store)
  rateApp(){ sfx.tap(); reviewMark(); window.open(REVIEW_URL, '_blank'); },
  async bugSend(el){
    const message = $('#bugmsg').value.trim(); if (message.length < 3) return;
    if (IS_DEMO){ closeSheet(); toast('Pas d’envoi en mode démonstration'); return; }
    el.disabled = true; el.textContent = 'Envoi…';
    try {
      const body = {message, contact:$('#bugmail').value.trim() || null, context:await bugContext()};
      NoboSync.user() ? await NoboSync.rest('POST', 'bug_reports', body, 'return=minimal') : await NoboSync.publicPost('bug_reports', body);
      closeSheet(); sfx.ok(); toast('🐞 Merci ! Ton signalement est bien parti');
    } catch(e){
      $('#bugerr').textContent = navigator.onLine === false ? 'Pas de réseau : réessaie quand tu seras connecté.' : /rate_limited/.test(e.message) ? 'Beaucoup de signalements d’un coup : réessaie dans une heure.' : 'L’envoi a échoué, réessaie.';
      el.disabled = false; el.textContent = 'Envoyer';
    }
  },
  async openBugs(){
    sfx.tap(); BUGS = null; REPORTS = null; ERRS = null; go({name:'bugs'});
    try {
      [BUGS, REPORTS, ERRS] = await Promise.all([NoboSync.rest('GET', 'bug_reports?select=*&order=created_at.desc&limit=100'),
        NoboSync.rest('GET', 'reports?select=*&order=created_at.desc&limit=100').catch(() => []),
        NoboSync.rest('POST', 'rpc/errors_list', {}).catch(() => [])]);
    } catch(e){ BUGS = []; REPORTS = []; ERRS = []; toast('📡 Impossible de charger les signalements'); }
    if (V.name === 'bugs') render();
    // Photos signalées (seau de photos) : chargées après l'affichage
    document.querySelectorAll('img[data-repfile]').forEach(img => NoboSync.file('GET', img.dataset.repfile).then(d => { if (d){ img.src = d; img.hidden = false; } }).catch(() => {}));
  },
  adminUi(){ sfx.tap(); try { localStorage.setItem('nobo.adminui', adminUiOff() ? 'on' : 'off'); } catch(e){} render(); },
  // Pastille d'un compte certifié : son type, sa précision
  certOpen(el){ sfx.tap(); certSheet(el.dataset.id); },
  // Certifiés (54) : un admin certifie (type, précision) ou retire, par le code ami ; la liste revient du serveur
  async certAdd(el){
    const code = (($('#certcode') || {}).value || '').trim().toUpperCase(), kind = ($('#certkind') || {}).value, label = (($('#certlabel') || {}).value || '').trim().slice(0, 60);
    if (!/^[A-Z0-9]{6}$/.test(code)){ sfx.undo(); toast('Le code ami fait 6 caractères'); return; }
    el.disabled = true;
    try { const r = await NoboSync.rest('POST', 'rpc/cert_set', {p_code:code, p_kind:kind, p_label:label, p_on:true});
      if (!r || r.status === 'not_found'){ el.disabled = false; sfx.undo(); toast('Aucun compte avec ce code'); return; }
      CERTS = r.list || []; sfx.select(); toast('Compte certifié'); await NoboSocial.refresh(true); await A.openHealth(); }
    catch(e){ el.disabled = false; sfx.undo(); toast('📡 Pas de réseau, réessaie'); }
  },
  async certDel(el){
    el.disabled = true;
    try { const r = await NoboSync.rest('POST', 'rpc/cert_set', {p_code:el.dataset.code, p_kind:null, p_label:null, p_on:false}); CERTS = (r && r.list) || []; sfx.tap(); toast('Certification retirée'); await NoboSocial.refresh(true); await A.openHealth(); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  // Équipe (47) : ajoutée ou retirée par un admin, par le code ami
  async teamAdd(el){
    const inp = $('#teamcode'), code = (inp && inp.value || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)){ sfx.undo(); toast('Le code ami fait 6 caractères'); return; }
    el.disabled = true;
    try { const r = await NoboSync.rest('POST', 'rpc/team_set', {code, add:true}); sfx.select(); toast(`🧠 ${String((r && r.name) || 'Ce grimpeur').slice(0, 30)} fait partie de l’équipe`); await A.openHealth(); }
    catch(e){ el.disabled = false; sfx.undo(); toast(/not_found/.test(e.message) ? 'Aucun compte avec ce code' : '📡 Pas de réseau, réessaie'); }
  },
  async teamDel(el){
    el.disabled = true;
    try { await NoboSync.rest('POST', 'rpc/team_set', {code:el.dataset.code, add:false}); sfx.undo(); await A.openHealth(); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  async openHealth(){
    sfx.tap(); HEALTH = null; go({name:'sante'});
    // Certifiés (54) : la liste avec prénom et code, à part (sans elle, la page s'affiche quand même)
    const certs = NoboSync.rest('POST', 'rpc/cert_set', {p_code:null, p_kind:null, p_label:null, p_on:true}).then(r => { CERTS = (r && Array.isArray(r.list)) ? r.list : []; }).catch(() => { CERTS = []; });
    try { HEALTH = await NoboSync.rest('POST', 'rpc/admin_health', {}); if (!HEALTH || typeof HEALTH !== 'object') HEALTH = {err:true}; }
    catch(e){ HEALTH = {err:true}; }
    await certs;
    if (V.name === 'sante') render();
  },
  // Erreur remontée : « corrigée » (elle se rouvrira si elle revient)
  async errResolve(el){
    el.disabled = true;
    try { await NoboSync.rest('POST', 'rpc/error_resolve', {f:el.dataset.fp}); const e = (ERRS || []).find(x => x.fp === el.dataset.fp); if (e) e.resolved_at = new Date().toISOString(); sfx.select(); render(); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  async bugMark(el){
    el.disabled = true;
    try { await NoboSync.rest('PATCH', `bug_reports?id=eq.${el.dataset.id}`, {status:el.dataset.v}, 'return=minimal'); const b = BUGS.find(x => x.id === el.dataset.id); if (b) b.status = el.dataset.v; sfx.select(); render(); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  async acceptInvite(el){
    el.disabled = true;
    // Séance partagée en direct (direct.js) : elle s'ouvre tout de suite ici ; sinon elle arrivera à la fin, comme avant
    try { SP_LOUD = Date.now(); await NoboSocial.answerInvite(el.dataset.id, 'accepted'); sfx.friend(); if (!(await spJoinCheck(true, el.dataset.id))){ toast('🧗 C’est noté : la séance arrivera dans ton historique'); render(); } }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  async declineInvite(el){
    el.disabled = true;
    try { await NoboSocial.answerInvite(el.dataset.id, 'declined'); sfx.tap(); toast('Invitation refusée'); render(); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  async acceptTransfer(el){
    const t = NoboSocial.pendingTransfers().find(x => x.id === el.dataset.id); if (!t) return;
    if (!meP()){ toast('Choisis d’abord ton profil (Réglages → C’est moi)'); return; }
    el.disabled = true; await importTransfers([t]); render();
  },
  async declineTransfer(el){
    el.disabled = true;
    try { await NoboSocial.deleteTransfer(el.dataset.id); sfx.tap(); toast('Envoi refusé'); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    render();
  },
  // Séance partagée, côté invité : voir un autre grimpeur (lecture seule) ou revenir à ma partie
  spTab(el){ sfx.tap(); V.ro = el.dataset.k || null; V.feedAll = false; const y = appY(); render(); scrollApp(y); },
  dropPart(el){
    const s = cur(), i = +el.dataset.i, p = s.parts[i]; if (!p || s.parts.length < 2) return;
    if (p.friend && !p.sent) NoboSocial.cancelInvite(s.id, p.friend).catch(() => {});
    s.parts.splice(i, 1); V.tab = 0; save(); sfx.tap(); toast(`${p.name} retiré de la séance`); render();
  },
  // Invitation sans réponse ou refusée : on la relance (nouvelle notification)
  async invResend(el){
    const s = S.sessions.find(x => x.id === el.dataset.sid), p = s && s.parts[+el.dataset.i]; if (!p || !p.friend) return;
    el.disabled = true;
    try { await NoboSocial.resendInvite(p.friend, s.id, s.title); p.declined = false; p.cancelled = false; save(); sfx.select(); toast(`📨 Invitation renvoyée à ${p.name}`); }
    catch(e){ toast(/rate_limited/.test(e.message) ? '⏳ Trop d’invitations d’un coup : réessaie plus tard' : '📡 Pas de réseau, réessaie'); }
    refreshInvBanner(); if (V.name === 'recap') render();
  },
  // Séance finie, invitation sans réponse : on renonce à l'envoi
  async invCancel(el){
    const s = S.sessions.find(x => x.id === el.dataset.sid), p = s && s.parts[+el.dataset.i]; if (!p || !p.friend) return;
    p.cancelled = true; save(); // noté avant : sinon l'envoi automatique recréerait l'invitation pendant qu'on l'efface
    try { await NoboSocial.cancelInvite(s.id, p.friend); sfx.tap(); toast('Envoi annulé'); render(); }
    catch(e){ p.cancelled = false; save(); toast('📡 Pas de réseau, réessaie'); }
  },
  // Grimper ensemble, chacun son téléphone : je l'annonce dans ma séance en direct ; relié dès qu'il dit oui (ou séance prévue commune)
  duoYes(el){
    const s = cur(), id = el.dataset.id; if (!s) return;
    s.with = [...new Set([...(s.with || []), id])]; s.duoNo = (s.duoNo || []).filter(x => x !== id);
    save(); syncLive(); sfx.select(); vibrate(10); duoSync();
  },
  duoNo(el){
    const s = cur(), id = el.dataset.id; if (!s) return;
    s.with = (s.with || []).filter(x => x !== id); s.duo = (s.duo || []).filter(x => x !== id); s.duoNo = [...new Set([...(s.duoNo || []), id])];
    save(); syncLive(); sfx.tap(); refreshDuo();
  },
  duoAdd(el){
    const a = NoboSocial.account(el.dataset.id); if (!a) return;
    A.duoYes(el); closeSheet();
    toast(NoboSocial.isLive(a) ? `🤝 ${a.name} va voir que vous grimpez ensemble` : `🤝 ${a.name} pourra te rejoindre en lançant sa séance`);
  },
  // Ajouter un ami en cours de séance
  addPart(){ sfx.tap(); addPartSheet(); },
  addPartGo(el){
    const s = cur(), a = NoboSocial.account(el.dataset.id); if (!s || !a || s.parts.some(q => q.friend === a.id)) return;
    s.parts.push({pid:'f:' + a.id, friend:a.id, name:a.name, emoji:'', av:a.avatar || 'gobi', color:a.color, max:a.max != null ? a.max : 3, goal:friendGoal(a), gv:4, events:[], from:Date.now()});
    V.tab = s.parts.length - 1; save(); closeSheet(); sfx.select(); sendFriendParts(); render(); toast(`📨 Invitation envoyée à ${a.name}`);
  },
  async groupMute(el){
    const g = el.dataset.id, on = !NoboSocial.isMuted(g);
    try { await NoboSocial.muteGroup(g, on); sfx.tap(); toast(on ? '🔕 Groupe en silencieux' : '🔔 Notifications du groupe activées'); groupSheet(g); }
    catch(e){ toast('📡 Pas de réseau, réessaie'); }
  },
  goalInfo(el){ sfx.tap(); goalInfoSheet(el.dataset.pid, el.dataset.sid); },
  deleteAccount(){ sfx.tap(); deleteAccountSheet(); },
  async deleteAccountGo(el){
    const wipe = $('#delwipe').checked; el.disabled = true; el.textContent = 'Suppression…';
    // Compte Apple : un nouveau code d'autorisation (fenêtre d'Apple), que la fonction « apple » échange puis révoque. Fenêtre
    // annulée = rien n'est supprimé ; révocation en échec (réseau, réglage du serveur) = signalé, la suppression continue.
    if (appleAccount()){
      let code = null;
      try { code = (await appleNative().signIn({nonce:rndHex(32), names:false})).code; }
      catch(e){ if (!(e && (e.code === 'annule' || /annule/.test(e.message || '')))) NoboErrors.report(e, 'apple (suppression)');
        $('#delerr').textContent = 'Confirme avec Apple pour supprimer ton compte.'; el.disabled = false; el.textContent = 'Supprimer'; return; }
      if (code) await NoboSync.call('apple', {action:'revoke', code}).catch(e => { if (!e.offline) NoboErrors.report(e, 'apple (révocation)'); });
    }
    try {
      await NoboPush.disable().catch(() => {});
      await NoboSync.rest('POST', 'rpc/delete_my_account', {});
    } catch(e){ $('#delerr').textContent = navigator.onLine === false ? 'Pas de réseau : réessaie quand tu seras connecté.' : 'La suppression a échoué, réessaie.'; el.disabled = false; el.textContent = 'Supprimer'; return; }
    NoboSync.signOut(); NoboSocial.reset();
    if (wipe){
      try { Object.keys(localStorage).filter(k => k.startsWith('grimpe.') || k.startsWith('nobo.')).forEach(k => localStorage.removeItem(k)); } catch(e){}
      NoboStore.wipe(); AVPH = {}; PRJ_PH = {};
      S = {profiles:[], sessions:[], exercises:[], projects:[], activeId:null, muted:S.muted, theme:S.theme, brand:S.brand, onboarded:true};
    } // sinon le profil et les séances restent sur ce téléphone, sans compte
    NoboStore.saveState(S);
    closeSheet(); toast('Ton compte a été supprimé'); go({name:'home'}); askProfile();
  },
  // Depuis le fil : les commentaires s'ouvrent dans une fenêtre, on reste sur l'accueil
  openComments(el){ sfx.tap(); CREPLY = null; openSheet(`<div class="csheet">${commentsHTML(el.dataset.o, el.dataset.id)}</div>`); },
  replyTo(el){
    sfx.tap(); CREPLY = {owner:el.dataset.o, sid:el.dataset.sid, id:el.dataset.id, name:el.dataset.name};
    refreshComments(true); const t = $('#ctext'); if (t){ t.focus(); t.scrollIntoView({block:'center', behavior:'smooth'}); }
  },
  cancelReply(){ sfx.tap(); CREPLY = null; refreshComments(true); },
  focusComment(){ sfx.tap(); const c = $('#comments'); if (c) c.scrollIntoView({block:'start', behavior:'smooth'}); setTimeout(() => $('#ctext') && $('#ctext').focus(), 300); },
  async sendComment(el){
    const t = $('#ctext'), body = t.value.trim();
    if (!body) return t.focus();
    el.disabled = true;
    const reply = CREPLY && CREPLY.owner === el.dataset.o && CREPLY.sid === el.dataset.id ? CREPLY.id : null;
    try {
      await NoboSocial.addComment(el.dataset.o, el.dataset.id, body, reply, mentionsIn('ctext', body)); sfx.select(); vibrate(10); MENTIONS.ctext = {};
      CREPLY = null; refreshComments(false);
      if (!$('#ov')){ const y = appY(); render(); scrollApp(y); } // page : compteurs à jour aussi
    }
    catch(e){ el.disabled = false; toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : /rate_limited/.test(e.message) ? '⏳ Beaucoup de commentaires d’un coup : réessaie dans quelques minutes' : '⚠️ Commentaire non envoyé'); }
  },
  // Commentaire : caché tout de suite, effacé en ligne à la fermeture de la bulle « Annuler » (marche aussi dans la fenêtre de commentaires)
  delComment(el){
    const id = el.dataset.id, redraw = () => { refreshComments(true); if (!$('#ov')) render(); };
    NoboSocial.hide(id); sfx.undo(); redraw();
    undoable('🗑️ Commentaire supprimé', () => { NoboSocial.unhide(id); redraw(); }, async () => {
      try { await NoboSocial.deleteComment(id); }
      catch(e){ NoboSocial.unhide(id); redraw(); toast('📡 Commentaire pas supprimé : pas de réseau, réessaie'); }
    });
  },
  // Appelé directement par le toucher : iOS n'affiche la demande d'autorisation qu'à cette condition
  async pushOn(){
    try {
      const st = await NoboPush.enable();
      if (st === 'on'){ sfx.ok(); toast('🔔 Notifications activées !'); }
      else if (st === 'denied') toast('🔕 Notifications refusées. Tu peux les autoriser dans les réglages du téléphone.');
    } catch(e){ toast('⚠️ Impossible d’activer les notifications'); }
    render();
  },
  async togglePush(el){
    if (NoboPush.state() !== 'on') return A.pushOn();
    el.classList.remove('on'); sfx.tap();
    await NoboPush.disable(); toast('🔕 Notifications désactivées'); render();
  },
  // Réglages : la fonction push prévient tous les appareils du compte (vérifie tout le circuit : base, fonction, Apple ou navigateur)
  // Bannière d'invitation de la séance masquée (pour cet état : elle revient s'il change)
  // Récap à plusieurs : le grimpeur dont on voit les moments forts et le détail
  rcWho(el){ sfx.tap(); V.rw = +el.dataset.i; render(); },
  invHide(el){ const s = cur(), p = s && s.parts[+el.dataset.i], st = p && invState(s, p); if (st) p.banOff = st.k; save(); sfx.tap(); refreshInvBanner(); },
  async pushTest(el){
    el.disabled = true; sfx.tap();
    try { await NoboSync.rest('POST', 'rpc/push_test', {}); toast('🔔 Envoyée : quitte l\'appli, elle arrive dans quelques secondes'); }
    catch(e){ toast(/rate_limited/.test(String(e && e.message)) ? 'Déjà plusieurs tests cette heure-ci, réessaie plus tard' : '📡 Pas de réseau, réessaie'); }
    setTimeout(() => { el.disabled = false; }, 4000);
  },
  // Versions en ligne : la liste, puis restaurer (avec confirmation) ; la synchro adopte ensuite la version restaurée
  async openBackups(){
    sfx.tap(); backupsSheet(null);
    try { const list = await NoboSync.rest('POST', 'rpc/backups_list', {}); if (/Versions en ligne/.test(($('#ov') || {}).textContent || '')) refreshSheet(() => backupsSheet(list || [])); }
    catch(e){ if (/Versions en ligne/.test(($('#ov') || {}).textContent || '')) refreshSheet(() => backupsSheet({error:'📡 Pas de réseau : réessaie dans un moment.'})); }
  },
  backupRestore(el){
    const id = +el.dataset.id, d = el.dataset.d, n = +el.dataset.n;
    confirmSheet('Restaurer cette version ?', `Tes données redeviennent celles du ${esc(d)} (${plural(n, 'séance')}), sur tous tes téléphones. L'état actuel reste dans les versions en ligne.`, 'Restaurer', 'gold', async () => {
      try {
        await NoboSync.rest('POST', 'rpc/backup_restore', {bid:id});
        await NoboSync.syncNow();
        sfx.ok(); toast(`✅ Version du ${d} restaurée`); go({name:'home'});
      } catch(e){ toast(/rate_limited/.test(String(e && e.message)) ? 'Trop de restaurations cette heure-ci, réessaie plus tard' : '📡 Pas de réseau, réessaie'); }
    });
  },
  pushCardHide(){ sfx.tap(); try { localStorage.setItem('nobo.push.card', '1'); } catch(e){} render(); },
  openNotifs(){ sfx.tap(); go({name:'notifs', since:NoboSocial.lastSeen()}); NoboSocial.markRead(); NoboPush.setBadge(0); NoboSocial.refresh(true); },
  setMe(el){
    S.me = el.dataset.id; save(); closeSheet(); sfx.select(); if (V.name === 'profiles' || V.name === 'settings') go({name:'profile', id:S.me}); else render();
    NoboSocial.publish().then(() => NoboSocial.refresh(true));
    toast('✅ C\'est ton profil ! Tes amis verront ses séances');
  },
  async addFriend(){
    sfx.tap(); friendSheet();
    if (!NoboSocial.myCode()){ await NoboSocial.publish(); await NoboSocial.refresh(true); if ($('#frcode')) refreshSheet(friendSheet); }
  },
  qrScan(){ sfx.tap(); qrScanSheet(); },
  async shareCode(){
    const code = NoboSocial.myCode(), text = `Ajoute-moi sur Nobbo ! Mon code ami : ${code}\n${APP_URL}/?ami=${code}`;
    sfx.tap();
    try { if (navigator.share) await navigator.share({text}); else { await navigator.clipboard.writeText(text); toast('📋 Code copié'); } } catch(e){}
  },
  async sendFriend(){
    const code = $('#frcode').value.trim(), err = $('#frerr');
    if (code.length !== 6){ err.textContent = 'Le code fait 6 caractères.'; return; }
    $('#frok').disabled = true; err.textContent = '';
    try {
      const r = await NoboSocial.addFriend(code);
      if (r.status === 'not_found'){ err.textContent = 'Aucun grimpeur avec ce code.'; sfx.undo(); }
      else if (r.status === 'self'){ err.textContent = "C'est ton propre code !"; sfx.undo(); }
      else if (r.status === 'blocked'){ err.textContent = `Tu as bloqué ${r.name} : débloque d'abord dans Réglages → Personnes bloquées.`; sfx.undo(); }
      else if (r.status === 'rate_limited'){ err.textContent = "Trop d'essais. Réessaie dans une heure."; sfx.undo(); }
      else if (r.status === 'accepted'){ closeSheet(); sfx.friend(); confetti({n:120}); toast(`🤝 ${r.name} et toi êtes amis !`); render(); }
      else { closeSheet(); sfx.select(); toast(`📨 Demande envoyée à ${r.name}`); render(); }
    } catch(e){ err.textContent = e.message || 'Erreur, réessaie.'; sfx.undo(); }
    if ($('#frok')) $('#frok').disabled = false;
  },
  kudosWho(el){ sfx.tap(); const k = NoboSocial.kudosFor(el.dataset.o, el.dataset.id); peopleSheet('Réactions', k.map(x => x.from_user), Object.fromEntries(k.map(x => [x.from_user, reactEmo(x.kind || 'bravo')]))); },
  personWho(el){ sfx.tap(); peopleSheet('Grimpeur', [el.dataset.id]); },
  async askFriend(el){
    if (el.disabled) return; el.disabled = true;
    try {
      const r = await NoboSocial.requestFriend(el.dataset.id);
      if (r.status === 'accepted'){ sfx.friend(); confetti({n:120}); toast(`🤝 ${r.name} et toi êtes amis !`); }
      else if (r.status === 'pending'){ sfx.select(); toast(`📨 Demande envoyée à ${r.name}`); }
      else if (r.status === 'rate_limited'){ sfx.undo(); toast('⏳ Trop de demandes : réessaie dans une heure'); }
      else if (r.status === 'blocked'){ sfx.undo(); toast('Tu as bloqué cette personne : débloque-la d’abord'); }
      else { sfx.undo(); toast('Impossible de demander cette personne en ami'); }
    } catch(e){ toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : '⚠️ ' + (e.message || 'Erreur, réessaie')); }
    el.disabled = false; refreshPeopleSheet();
  },
  async acceptFriend(el){
    try { await NoboSocial.accept(el.dataset.id); sfx.friend(); confetti({n:100}); toast('🤝 Vous êtes amis !'); render(); }
    catch(e){ toast('📡 Pas de réseau, réessaie'); }
  },
  declineFriend(el){
    confirmSheet('Refuser la demande ?', '', 'Refuser', 'red', async () => { try { await NoboSocial.remove(el.dataset.id); render(); } catch(e){ toast('📡 Pas de réseau, réessaie'); } });
  },
  // Signaler et bloquer (voir reportSheet, safeLinks)
  reportUser(el){ sfx.tap(); reportSheet({kind:'profile', target:el.dataset.id, name:el.dataset.name}); },
  reportComment(el){ sfx.tap(); reportSheet({kind:'comment', target:el.dataset.u, ref:el.dataset.id, name:el.dataset.name}); },
  reportSession(el){ sfx.tap(); reportSheet({kind:'session', target:el.dataset.o, ref:el.dataset.id, name:el.dataset.name}); },
  reportMsg(el){
    const m = NoboSocial.thread(V.id).find(x => x.id === el.dataset.id); if (!m) return;
    sfx.tap(); closeMsgFocus(); reportSheet({kind:'message', target:m.from_user, ref:m.id, name:m.author_name || (NoboSocial.person(m.from_user) || {}).name});
  },
  repWhy(el){
    sfx.tap(); REP.why = el.dataset.v;
    document.querySelectorAll('.repwhy button').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); });
    $('#repok').disabled = false;
  },
  async repSend(el){
    if (!REP || !REP.why || el.disabled) return;
    el.disabled = true; el.textContent = 'Envoi…';
    const det = ($('#repdet') || {}).value || '', blk = !!($('#repblock') && $('#repblock').checked);
    try {
      await NoboSocial.report(REP.kind, REP.target, REP.ref, REP.why, det.trim());
      if (blk) await NoboSocial.block(REP.target);
      closeSheet(); sfx.ok();
      toast(blk ? '🚩 Merci, c’est signalé, et le blocage est activé.' : '🚩 Merci, c’est signalé. On regarde ça au plus vite.');
      if (blk && ['friend', 'fsession', 'chat'].includes(V.name)) go({name:'friends'}); else render();
    } catch(e){
      el.disabled = false; el.textContent = 'Envoyer le signalement';
      toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : /rate/.test(e.message) ? '⏳ Beaucoup de signalements d’un coup : réessaie demain' : '⚠️ Signalement non envoyé, réessaie');
    }
  },
  blockUser(el){
    const id = el.dataset.id, name = el.dataset.name || 'cette personne';
    sfx.tap();
    confirmSheet(`Bloquer ${esc(name)} ?`, `Vous ne serez plus amis. ${esc(name)} ne pourra plus t’écrire, t’ajouter ni t’inviter, et tu ne verras plus ses messages ni ses commentaires, même dans les groupes. La personne ne sera pas prévenue.`, 'Bloquer', 'red', async () => {
      try { await NoboSocial.block(id); sfx.undo(); toast(`🚫 Blocage activé pour ${name}`); if (['friend', 'fsession', 'chat'].includes(V.name)) go({name:'friends'}); else render(); }
      catch(e){ toast(navigator.onLine === false ? '📡 Pas de réseau, réessaie' : '⚠️ Blocage impossible, réessaie'); }
    });
  },
  async unblockUser(el){
    if (el.disabled) return; el.disabled = true;
    try { await NoboSocial.unblock(el.dataset.id); sfx.select(); toast(`Déblocage fait pour ${el.dataset.name || 'cette personne'}`); if ($('.safelinks')) refreshPeopleSheet(); else A.openBlocked(true); }
    catch(e){ el.disabled = false; toast('📡 Pas de réseau, réessaie'); }
  },
  async openBlocked(quiet){
    if (!quiet) sfx.tap();
    blockedSheet(null);
    let list = [];
    try { list = await NoboSocial.blockedPeople() || []; } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    if ($('#ov')) blockedSheet(list);
  },
  // Admins : traiter un signalement (classer, retirer le contenu, supprimer le compte)
  repAct(el){
    const go2 = async () => {
      el.disabled = true;
      try {
        await NoboSync.rest('POST', 'rpc/moderate', {report_id:el.dataset.id, act:el.dataset.v});
        const r = (REPORTS || []).find(x => x.id === el.dataset.id); if (r){ r.status = 'done'; r.action = el.dataset.v; }
        sfx.select(); render();
      } catch(e){ el.disabled = false; toast('⚠️ ' + (e.message || 'Erreur, réessaie')); }
    };
    if (el.dataset.v === 'delete_account') confirmSheet('Supprimer ce compte ?', 'Toutes ses données en ligne seront effacées, définitivement.', 'Supprimer', 'red', go2);
    else go2();
  },
  removeFriend(el){
    const a = NoboSocial.account(el.dataset.id);
    confirmSheet(`Retirer ${esc(a ? a.name : 'cet ami')} ?`, "Vous ne verrez plus vos séances l'un de l'autre.", 'Retirer', 'red', async () => {
      try { await NoboSocial.remove(el.dataset.id); go({name:'friends'}); } catch(e){ toast('📡 Pas de réseau, réessaie'); }
    });
  },
  // Profil : aller à une section, juste sous l'en-tête et la barre de raccourcis
  jump(el){
    const h = $('#' + el.dataset.v), app = $('#app'); if (!h || !app) return;
    sfx.tap();
    const off = (($('#app .top') || {}).offsetHeight || 0) + (($('#jumpbar') || {}).offsetHeight || 0) + 8;
    app.scrollTo({top:h.getBoundingClientRect().top - app.getBoundingClientRect().top + app.scrollTop - off, behavior:'smooth'});
  },
  openFriend(el){ sfx.tap(); closeSheet(); go({name:'friend', id:el.dataset.id, back:V.name === 'friend' ? V.back : V}); },
  openFSession(el){ sfx.tap(); go({name:'fsession', o:el.dataset.o, id:el.dataset.id, back:V}); if (el.dataset.c) setTimeout(() => { const c = $('#comments'); if (c) c.scrollIntoView({block:'start'}); }, 50); },
  back(){ sfx.tap(); go(V.back || {name:'home'}); },
  reactPick(el){ sfx.tap(); reactSheet(el.dataset.o, el.dataset.id); },
  async reactSet(el){
    const o = el.dataset.o, id = el.dataset.id, k = el.dataset.k || null, same = NoboSocial.myReaction(o, id) === k;
    closeSheet();
    try {
      await NoboSocial.react(o, id, same ? null : k);
      if (k && !same){ sfx.select(); vibrate(15); } else sfx.tap();
    } catch(e){ toast('📡 Pas de réseau, réessaie'); }
  },
  // Réaction : affichée tout de suite (la base suit), un rebond sur la pastille ; retoucher la même la retire
  async msgReact(el){
    const id = el.dataset.id, k = el.dataset.k, same = NoboSocial.myMsgReaction(id) === k, i = MREACTS.findIndex(r => r[0] === k);
    if (!same){ sfx.react(i); vibrate(15); el.classList.add('picked'); } else sfx.tap();
    const sent = NoboSocial.reactMsg(id, same ? null : k);
    closeMsgFocus(() => { refreshThread(); if (!same) popHeart(id); });
    try { await sent; } catch(e){ refreshThread(); toast('📡 Pas de réseau, réessaie'); }
  },
  // Répondre (menu ou bulle glissée vers la droite) : la citation glisse au-dessus du champ, le clavier s'ouvre
  msgReply(el){
    CHAT_REPLY = {key:V.id, id:el.dataset.id}; CHAT_QUOTE = null;
    const go = () => {
      const r = $('#chatreply'); if (r){ r.innerHTML = chatReplyHTML(); restartAnim(r, 'in'); }
      const t = $('#chattext'); if (t) t.focus();
    };
    if (MF) closeMsgFocus(); else sfx.tap();
    go();
  },
  replyCancel(){ CHAT_REPLY = null; sfx.tap(); const r = $('#chatreply'); if (r) r.innerHTML = ''; },
  // « En parler » sous la séance d'un ami : sa conversation s'ouvre, la séance est attachée au prochain message
  quoteSession(el){
    const o = el.dataset.o, id = el.dataset.id; sfx.tap();
    CHAT_QUOTE = {key:o, owner:o, id}; CHAT_REPLY = null;
    go({name:'chat', id:o});
    setTimeout(() => { const t = $('#chattext'); if (t) t.focus(); }, 350);
  },
  quoteCancel(){ CHAT_QUOTE = null; sfx.tap(); const r = $('#chatreply'); if (r) r.innerHTML = chatReplyHTML(); },
  // Toucher la fiche d'une séance citée : la séance (la mienne : son récap)
  async openRef(el){
    const o = el.dataset.o, id = el.dataset.id; sfx.tap();
    if (o === NoboSocial.uid()){ if (S.sessions.some(s => s.id === id)) go({name:'recap', id}); else toast('Cette séance n’est plus sur ce téléphone'); return; }
    if (!NoboSocial.findSession(o, id)) await NoboSocial.loadFriend(o);
    if (NoboSocial.findSession(o, id)) go({name:'fsession', o, id, back:V}); else toast('Cette séance n’est plus partagée');
  },
  jumpMsg(el){
    const m = document.querySelector(`.msg[data-id="${el.dataset.id}"]`); if (!m) return;
    sfx.tap(); m.scrollIntoView({block:'center', behavior:'smooth'}); restartAnim(m, 'flash');
  },
  // Bravo pendant la séance d'un ami (il reçoit la notification ; le bravo reste sur sa séance une fois partagée)
  async liveCheer(el){ if (NoboSocial.myReaction(el.dataset.o, el.dataset.id)) return; await A.kudos(el); if (LIVE_ID) liveSheet(LIVE_ID); },
  async kudos(el){
    try {
      const on = await NoboSocial.toggleKudos(el.dataset.o, el.dataset.id);
      if (on){ sfx.select(); vibrate(15); }
      else sfx.tap();
    // Sans réseau, le bravo est gardé et part tout seul au retour (nobo-social.js) : une erreur ici est un refus du serveur
    } catch(e){ toast(/no_session/.test(e.message) ? 'Sa séance n’est plus en cours : dis-lui bravo sur son fil' : '⚠️ Bravo pas envoyé, réessaie'); }
  },
  editCaption(el){ const s = S.sessions.find(x => x.id === el.dataset.id); if (!s) return; sfx.tap(); captionSheet(s); },
  saveCaption(el){
    const s = S.sessions.find(x => x.id === el.dataset.id); if (!s) return;
    const t = $('#captitle').value.trim(), c = $('#captext').value.trim();
    s.title = t || dayTitle(s.date);
    if (c) s.caption = c.slice(0, 500); else delete s.caption;
    save(); closeSheet(); sfx.select(); render();
    toast(s.private || !c ? '✏️ Séance mise à jour' : '✏️ Légende partagée avec tes amis');
  },
  setRecup(el){
    const s = S.sessions.find(x => x.id === el.dataset.id); if (!s) return;
    s.recup = !s.recup; if (!s.recup) delete s.recup; save(); sfx.select();
    el.classList.toggle('on', !!s.recup); el.setAttribute('aria-checked', String(!!s.recup));
    setTimeout(render, 200);
    toast(s.recup ? '☕ Séance récup : hors de ta moyenne' : '📊 Séance comptée dans ta moyenne');
  },
  setPrivate(el){
    const s = S.sessions.find(x => x.id === el.dataset.id); if (!s) return;
    s.private = !s.private; save(); sfx.select();
    el.classList.toggle('on', s.private); el.setAttribute('aria-checked', String(s.private));
    setTimeout(render, 200);
    toast(s.private ? '🔒 Séance privée' : '👀 Visible par tes amis');
  },
});

// Communauté (commu.js) : onglets, abonnements, page d'une salle, publications et gérants
Object.assign(A, {
  comTab(el){ sfx.tap(); try { localStorage.setItem('nobo.comtab', el.dataset.v); } catch(e){} if (V.name !== 'commu') go({name:'commu'}); else render(); },
  gymOpen(el){ sfx.tap(); go({name:'gym', id:el.dataset.id, gt:'news', back:{...V}}); },
  // Communauté v194 : la loupe, les salles autour, les groupes publics
  comSearch(){ sfx.tap(); COMQ = {q:'', people:null, groups:null, t:null, n:COMQ.n}; if (!COM.at) comLoad().then(() => { if (V.name === 'search') render(); }); go({name:'search', back:{...V}}); },
  comNear(el){ const on = !comNearOn(); try { localStorage.setItem('nobo.comnear', on ? '1' : '0'); } catch(e){} sfx.select(); el.classList.toggle('on', on); comLoad(true).then(() => { if (V.name === 'commu') render(); }); },
  groupSee(el){ const g = [...(COM.groups || []), ...(COMQ.groups || [])].find(x => x.id === el.dataset.id); if (!g) return; sfx.tap(); groupSeeSheet(g); },
  groupNew(){ sfx.tap(); groupNewSheet(); },
  async groupJoin(el){
    if (el.disabled) return; el.disabled = true; const id = el.dataset.id;
    try {
      await NoboSync.rest('POST', 'rpc/group_join', {g:id}); sfx.friend();
      [...(COM.groups || []), ...(COMQ.groups || [])].filter(x => x.id === id).forEach(x => { if (!x.mine){ x.mine = true; x.n++; } });
      closeSheet(); await NoboSocial.refresh(true); toast('Tu as rejoint le groupe'); go({name:'chat', id:'g:' + id});
    } catch(e){ el.disabled = false; toast(e.offline ? '📡 Pas de réseau, réessaie' : /group_size/.test(e.message || '') ? 'Ce groupe est complet (300 membres)' : '⚠️ Impossible de rejoindre ce groupe'); }
  },
  async groupPubCreate(el){
    const name = (($('#grpname') || {}).value || '').trim(), about = (($('#grpabout') || {}).value || '').trim(), gym = ($('#grpgym') || {}).value || null;
    if (name.length < 2){ sfx.undo(); toast('Donne un nom au groupe'); return; }
    if (el.disabled) return; el.disabled = true;
    try {
      const id = await NoboSync.rest('POST', 'rpc/group_create_public', {p_name:name.slice(0, 40), p_about:about.slice(0, 300), p_gym:gym});
      closeSheet(); sfx.ok(); COM.groups = null; await NoboSocial.refresh(true); toast('Groupe créé : tout le monde peut le trouver'); go({name:'chat', id:'g:' + id});
    } catch(e){ el.disabled = false; toast(e.offline ? '📡 Pas de réseau, réessaie' : '⚠️ Groupe pas créé'); if (!e.offline) NoboErrors.report(e, 'groupe public'); }
  },
  // Réglages : être trouvé par son prénom (accounts.findable, migration 52)
  async findToggle(el){
    const on = !(FINDABLE !== false); sfx.select(); el.classList.toggle('on', on); el.setAttribute('aria-checked', on);
    try { await NoboSync.rest('PATCH', `accounts?id=eq.${NoboSync.user().id}`, {findable:on}, 'return=minimal'); FINDABLE = on; }
    catch(e){ el.classList.toggle('on', !on); toast(e.offline ? '📡 Pas de réseau, réessaie' : '⚠️ Réglage non enregistré'); }
  },
  gymTab(el){ sfx.tap(); V.gt = el.dataset.v; render(); },
  async gymFollow(el){
    const id = el.dataset.id, on = !COM.follows.has(id); if (!comOn() || el.disabled) return;
    el.disabled = true; sfx.tap();
    try {
      if (on) await NoboSync.rest('POST', 'gym_follows', {gym_id:id}, 'return=minimal');
      else await NoboSync.rest('DELETE', `gym_follows?gym_id=eq.${id}&user_id=eq.${comUid()}`);
      if (on) COM.follows.add(id); else COM.follows.delete(id);
      COM.counts[id] = Math.max(0, (COM.counts[id] || 0) + (on ? 1 : -1)); COM.at = 0;
      if (on) sfx.ok();
      toast(on ? `🔔 Tu suis ${comGym(id) ? comGym(id).name : 'la salle'}` : 'Tu ne suis plus cette salle');
      // Recherche en cours : seulement les boutons (le clavier et la saisie restent)
      const q = $('#gymq');
      if (q && q.value) document.querySelectorAll(`.gfollow[data-id="${id}"]`).forEach(b => { b.outerHTML = followBtn(comGym(id) || {id}); });
      else { if (V.name === 'commu' || V.name === 'gym') comLoad(true).then(() => { if (['commu', 'gym'].includes(V.name) && !$('#ov')) render(); }); render(); }
    } catch(e){ el.disabled = false; toast(e.offline ? '📡 Pas de réseau, réessaie' : '⚠️ Pas possible pour l’instant'); if (!e.offline) NoboErrors.report(e, 'suivre une salle'); }
  },
  // Admin : nouvelle salle
  gymNew(){ if (!isAdmin()) return; sfx.tap(); openSheet(`<h2>Nouvelle salle</h2>
    <label class="lbl" for="gnname">Nom</label><input id="gnname" class="inp" maxlength="60" placeholder="Ex : Bloc des Pentes Lyon">
    <label class="lbl" for="gncity">Ville</label><input id="gncity" class="inp" maxlength="40" placeholder="Ex : Lyon">
    <p class="hint">Ensuite, ajoute ses gérants (Infos → Gérants) : ils tiendront la page et publieront.</p>
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn" data-a="gymCreate">Créer</button></div>`); },
  async gymCreate(el){
    const name = (($('#gnname') || {}).value || '').trim(), city = (($('#gncity') || {}).value || '').trim();
    if (name.length < 2){ sfx.undo(); toast('Donne un nom à la salle'); return; }
    el.disabled = true;
    try {
      const r = await NoboSync.rest('POST', 'community_gyms?select=id,name,city,about,hours,site,logo,updated_at', {name, city}, 'return=representation');
      const g = comGymRow(r[0]); COM.gyms.push(g); COM.gyms.sort((a, b) => a.name.localeCompare(b.name)); COM.byGym[g.id] = [];
      closeSheet(); sfx.ok(); go({name:'gym', id:g.id, gt:'infos', back:{name:'commu'}}); toast('✅ Salle créée');
    } catch(e){ el.disabled = false; toast(e.offline ? '📡 Pas de réseau, réessaie' : '⚠️ Salle non créée'); if (!e.offline) NoboErrors.report(e, 'créer une salle'); }
  },
  comEdit(){ sfx.tap(); gymEditSheet(); },
  async gymSave(el){
    const g = comGym(V.id); if (!g) return;
    const v = id => (($(id) || {}).value || '').trim(), site = v('#gsite'), hours = {};
    if (site && !comSite(site)){ sfx.undo(); toast('Le site doit commencer par https://'); return; }
    document.querySelectorAll('.ghoursedit input[data-day]').forEach(i => { const t = i.value.trim().slice(0, 40); if (t) hours[i.dataset.day] = t; });
    // Réseaux : un lien https vers le bon site (la base revérifie)
    const socials = {}; let bad = '';
    document.querySelectorAll('.gsocialedit input[data-social]').forEach(i => { const t = i.value.trim(), S_ = SOCIALS.find(x => x[0] === i.dataset.social); if (!t) return; if (S_ && S_[2].test(t)) socials[S_[0]] = t.slice(0, 200); else bad = bad || (S_ ? S_[1] : 'réseau'); });
    if (bad){ sfx.undo(); toast(`Le lien ${bad} n’est pas valide (https://…)`); return; }
    const fields = {city:v('#gcity').slice(0, 40), about:(($('#gabout') || {}).value || '').trim().slice(0, 1000), hours, site, socials};
    if (isAdmin() && v('#gname').length >= 2) fields.name = v('#gname').slice(0, 60);
    el.disabled = true;
    try { await NoboSync.rest('PATCH', `community_gyms?id=eq.${g.id}`, fields, 'return=minimal'); Object.assign(g, fields); closeSheet(); sfx.ok(); render(); toast('✅ Page enregistrée'); }
    catch(e){ el.disabled = false; toast(e.offline ? '📡 Pas de réseau, réessaie' : '⚠️ Page non enregistrée'); if (!e.offline) NoboErrors.report(e, 'page salle'); }
  },
  comDel(){
    const g = comGym(V.id); if (!g || !isAdmin()) return;
    confirmSheet(`Supprimer ${g.name} ?`, 'Sa page, ses publications et ses abonnés disparaissent pour tout le monde.', 'Supprimer', 'red', async () => {
      try { await NoboSync.rest('DELETE', `community_gyms?id=eq.${g.id}`); COM.gyms = COM.gyms.filter(x => x.id !== g.id); COM.follows.delete(g.id); go({name:'commu'}); toast('Salle supprimée'); }
      catch(e){ toast('⚠️ Salle non supprimée'); NoboErrors.report(e, 'supprimer une salle'); }
    });
  },
  // Publications (gérants et admins)
  gpostNew(){ sfx.tap(); GPOST_DRAFT = {kind:'news', gym:V.id, date:localDate(Date.now() + 864e5), time:'19:00'}; gpostSheet(); },
  gpostKind(el){ sfx.tap(); gpostRead(); GPOST_DRAFT.kind = el.dataset.v; if (GPOST_DRAFT.kind === 'event' && !GPOST_DRAFT.date) GPOST_DRAFT.date = localDate(Date.now() + 864e5); refreshSheet(gpostSheet); },
  gpostOpen(el){
    const p = [...(COM.byGym[V.id] || []), ...COM.posts].find(x => x.id === el.dataset.id); if (!p) return;
    sfx.tap(); openSheet(gpostHTML(p, V.name !== 'gym'));
  },
  gpostEdit(el){
    const p = [...(COM.byGym[V.id] || []), ...COM.posts].find(x => x.id === el.dataset.id); if (!p) return;
    sfx.tap(); GPOST_DRAFT = {id:p.id, gym:p.gym_id, kind:p.kind, title:p.title, body:p.body, place:p.place, hasPoster:p.poster,
      date:p.starts_at ? localDate(Date.parse(p.starts_at)) : localDate(Date.now() + 864e5), time:p.starts_at ? localTime(Date.parse(p.starts_at)) : '19:00', end:p.ends_at ? localTime(Date.parse(p.ends_at)) : ''};
    gpostSheet();
  },
  async gpostSave(el){
    gpostRead(); const d = GPOST_DRAFT; if (!d) return;
    if (!d.title.trim()){ sfx.undo(); toast('Donne un titre'); return; }
    const row = {kind:d.kind, title:d.title.trim().slice(0, 100), body:d.body.trim().slice(0, 2000), starts_at:null, ends_at:null, place:''};
    if (d.kind === 'event'){
      const a = new Date(`${d.date}T${d.time || '00:00'}`);
      if (!d.date || isNaN(a)){ sfx.undo(); toast('Choisis la date de l’évènement'); return; }
      let b = d.end ? new Date(`${d.date}T${d.end}`) : null; if (b && b < a) b = new Date(+b + 864e5);
      Object.assign(row, {starts_at:a.toISOString(), ends_at:b ? b.toISOString() : null, place:(d.place || '').trim().slice(0, 100)});
    }
    el.disabled = true;
    try {
      let p;
      if (d.id){ await NoboSync.rest('PATCH', `gym_posts?id=eq.${d.id}`, row, 'return=minimal'); p = {...[...(COM.byGym[d.gym] || []), ...COM.posts].find(x => x.id === d.id), ...row}; }
      else p = comPost((await NoboSync.rest('POST', `gym_posts?select=${GPOST_COLS}`, {gym_id:d.gym, ...row}, 'return=representation'))[0]);
      // L'affiche (évènement) : envoyée après la publication, puis signalée (poster)
      if (d.kind === 'event' && d.posterData){
        try { await NoboSync.file('POST', 'e/' + p.id, d.posterData, true); if (!p.poster) await NoboSync.rest('PATCH', `gym_posts?id=eq.${p.id}`, {poster:true}, 'return=minimal'); p.poster = true; COM.posters[p.id] = d.posterData; }
        catch(e){ toast('⚠️ Publié, mais l’affiche n’est pas passée'); }
      }
      const put = L => [p, ...(L || []).filter(x => x.id !== p.id)];
      COM.byGym[d.gym] = put(COM.byGym[d.gym]); COM.posts = put(COM.posts);
      GPOST_DRAFT = null; closeSheet(); sfx.ok(); render();
      toast(d.id ? '✅ Publication modifiée' : '📣 Publié : les abonnés sont prévenus');
    } catch(e){ el.disabled = false; toast(e.offline ? '📡 Pas de réseau, réessaie' : '⚠️ Pas publié'); if (!e.offline) NoboErrors.report(e, 'publier salle'); }
  },
  gpostDel(el){
    const id = el.dataset.id;
    confirmSheet('Supprimer la publication ?', 'Elle disparaît pour tous les abonnés de la salle.', 'Supprimer', 'red', async () => {
      try { await NoboSync.rest('DELETE', `gym_posts?id=eq.${id}`); Object.keys(COM.byGym).forEach(k => { COM.byGym[k] = COM.byGym[k].filter(p => p.id !== id); }); COM.posts = COM.posts.filter(p => p.id !== id); render(); toast('Publication supprimée'); }
      catch(e){ toast('⚠️ Publication non supprimée'); NoboErrors.report(e, 'supprimer publication'); }
    });
  },
  // Gérants (admin) : liste, ajout et retrait par code ami
  async gymMgrList(code, on){
    const box = $('#gymmgrs'); if (!box || !isAdmin()) return;
    try {
      const r = await NoboSync.rest('POST', 'rpc/gym_manager_set', {p_gym:V.id, p_code:code || '', p_on:on !== false});
      if (r && r.status === 'not_found'){ sfx.undo(); toast('Code ami inconnu'); return; }
      const L = (r && r.list) || [], b = $('#gymmgrs'); if (!b) return;
      b.innerHTML = L.length ? L.map(m => `<div class="gymmgr"><span>${esc(m.name || '?')} <small>${esc(m.code || '')}</small></span><button class="icon" data-a="gymMgrDel" data-code="${esc(m.code || '')}" aria-label="Retirer ${esc(m.name || '')}">✕</button></div>`).join('') : 'Aucun gérant : seuls les admins tiennent la page.';
      if (code){ sfx.ok(); const i = $('#gymmgrcode'); if (i) i.value = ''; }
    } catch(e){ toast('⚠️ Gérants indisponibles'); NoboErrors.report(e, 'gérants salle'); }
  },
  gymMgrAdd(){ const c = (($('#gymmgrcode') || {}).value || '').trim(); if (!c){ toast('Tape le code ami du gérant'); return; } A.gymMgrList(c, true); },
  gymMgrDel(el){ sfx.tap(); A.gymMgrList(el.dataset.code, false); },
});
