/* Nobbo · Outils de la séance : roue des styles, chrono, note, minuteur de repos, séries et actions rapprochées. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Roue des styles : appui long sur une couleur, on glisse vers le style, on lâche ---------- */
let WHEEL = null, wheelEatClick = 0;
const LONG_MS = 380, WHEEL_RX = 114, WHEEL_RY = 126; // roue ovale : plus de place en hauteur qu'en largeur
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-a=bloc]'); if (!b || V.name !== 'session' || WHEEL || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const x0 = e.clientX, y0 = e.clientY;
  const t = setTimeout(() => { off(); openWheel(b, x0, y0); }, LONG_MS);
  const stop = ev => { if (ev.type === 'pointermove' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 10) return; clearTimeout(t); off(); };
  const off = () => ['pointermove', 'pointerup', 'pointercancel'].forEach(k => removeEventListener(k, stop));
  ['pointermove', 'pointerup', 'pointercancel'].forEach(k => addEventListener(k, stop));
});
// Le toucher qui a ouvert la roue ne doit pas aussi ajouter un bloc normal en se relevant
document.addEventListener('click', e => { if (Date.now() < wheelEatClick && e.target.closest('[data-a=bloc]')){ e.preventDefault(); e.stopPropagation(); wheelEatClick = 0; } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-a=bloc]') && V.name === 'session') e.preventDefault(); });
document.addEventListener('touchmove', e => { if (WHEEL) e.preventDefault(); }, {passive:false}); // pas de défilement pendant le choix
function openWheel(btn, x, y){
  const lv = +btn.dataset.lv, part = cur().parts[V.tab || 0], anti = partAnti(part);
  const cx = Math.min(Math.max(x, WHEEL_RX + 50), innerWidth - WHEEL_RX - 50), cy = Math.min(Math.max(y, WHEEL_RY + 40), innerHeight - WHEEL_RY - 70);
  const o = document.createElement('div'); o.className = 'wheel'; o.id = 'wheel'; o.dataset.a = 'wheelClose';
  o.innerHTML = `<div class="wh-ring" style="left:${cx}px;top:${cy}px;width:${WHEEL_RX*2}px;height:${WHEEL_RY*2}px"></div>
    <div class="wh-c ${btn.dataset.g ? 'graded' : ''}" style="left:${cx}px;top:${cy}px;--c:${btn.dataset.g ? 'var(--acc)' : LEVELS[lv].c}">${btn.dataset.g ? `<b class="wh-g">${esc(btn.dataset.g)}</b>` : hold(lv, 'bloc')}<small>${V.fail ? 'Raté' : V.flash ? 'Flash' : esc(btn.dataset.g || LEVELS[lv].name)}</small></div>`
    + STYLES.map(([id, name], i) => { const a = -Math.PI/2 + i*2*Math.PI/STYLES.length;
      return `<button class="wh-s ${anti.includes(id) ? 'anti' : ''}" data-a="wheelPick" data-st="${id}" style="left:${cx + WHEEL_RX*Math.cos(a)}px;top:${cy + WHEEL_RY*Math.sin(a)}px">${name}${anti.includes(id) && !V.fail ? '<em>+10 %</em>' : ''}</button>`; }).join('')
    + `<p class="wh-hint" style="top:${cy + WHEEL_RY + 34}px">Glisse vers le style et lâche · touche ailleurs pour annuler</p>`;
  document.body.appendChild(o);
  WHEEL = {lv, g:btn.dataset.g || null, btn, cx, cy, sel:null}; wheelEatClick = Date.now() + 1500;
  vibrate(25); sfx.select();
  addEventListener('pointermove', wheelMove); addEventListener('pointerup', wheelUp); addEventListener('pointercancel', wheelUp);
}
function wheelMove(e){
  if (!WHEEL) return;
  // angle mesuré sur la roue ramenée à un cercle (elle est ovale)
  const dx = (e.clientX - WHEEL.cx)/WHEEL_RX, dy = (e.clientY - WHEEL.cy)/WHEEL_RY, d = Math.hypot(dx, dy), n = STYLES.length;
  const i = d < .33 ? -1 : ((Math.round((Math.atan2(dy, dx) + Math.PI/2)/(2*Math.PI/n)) % n) + n) % n;
  const sel = i < 0 ? null : STYLES[i][0];
  if (sel === WHEEL.sel) return;
  WHEEL.sel = sel; if (sel) vibrate(8);
  document.querySelectorAll('.wh-s').forEach(b => b.classList.toggle('on', b.dataset.st === sel));
}
// Lâché sur un style : le bloc est ajouté ; lâché au centre : la roue reste ouverte pour un toucher
function wheelUp(){
  removeEventListener('pointermove', wheelMove); removeEventListener('pointerup', wheelUp); removeEventListener('pointercancel', wheelUp);
  if (!WHEEL) return;
  wheelEatClick = Date.now() + 500;
  if (WHEEL.sel){ const W = WHEEL; closeWheel(); addBloc(W.lv, W.btn, W.sel); }
}
function closeWheel(){
  removeEventListener('pointermove', wheelMove); removeEventListener('pointerup', wheelUp); removeEventListener('pointercancel', wheelUp);
  WHEEL = null; const o = $('#wheel'); if (o) o.remove();
}

/* ---------- Chrono de séance ---------- */
let CLOCK = null;
function tickClock(){
  const el = $('#sclock'), s = cur();
  if (!el || !s){ clearInterval(CLOCK); CLOCK = null; return; }
  const sec = Math.max(0, Math.floor((Date.now() - s.date - pausedMs(s, s.date, Date.now()))/1000)), h = Math.floor(sec/3600), m = Math.floor(sec/60)%60, ss = String(sec%60).padStart(2, '0');
  el.textContent = (h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`);
  // En pause depuis plus d'une heure : on demande si la séance est finie (une fois par pause)
  const p = openPause(s);
  if (p && !s.sp && !p.asked && Date.now() - p.a > 3600e3 && !$('#ov')){ p.asked = true; save(); pauseLongSheet(s); }
  // Plus d'une heure sans action (hors pause) : séance oubliée ? Une fois par dernière action
  const l = lastActT(s) || s.date;
  if (!p && !s.editing && Date.now() - l > IDLE_MAX && s.idleAsk !== l && !$('#ov')){ s.idleAsk = l; save(); idleSheet(s); }
}
function idleSheet(s){
  openSheet(`<div class="cfm"><h2>Toujours en séance ?</h2><p>Rien de noté depuis ${fmtDur(Date.now() - (lastActT(s) || s.date))}. Si tu as fini, ta séance se termine 10 min après ta dernière action : le temps passé depuis ne compte pas.</p></div>
    <div class="row"><button class="btn dark" data-a="idleStay">Je continue</button><button class="btn" data-a="pauseEnd">Terminer la séance</button></div>`);
}

// Pause oubliée : la séance s'arrête au début de la pause si on la termine
function pauseLongSheet(s){
  const p = openPause(s); if (!p) return;
  openSheet(`<div class="cfm"><h2>Toujours en pause ?</h2><p>Ta séance est en pause depuis ${fmtDur(Date.now() - p.a)}. Si tu as fini, elle se termine à l'heure de la pause : le temps passé depuis ne compte pas.</p></div>
    <div class="row"><button class="btn dark" data-a="pauseResume">Reprendre</button><button class="btn" data-a="pauseEnd">Terminer la séance</button></div>`);
}

/* ---------- Renfo réglable (v196) ---------- */
// Un réglage du grimpeur affiché (prise, doigts, lest des tractions, lest des dips) : sur sa partie et dans son profil
function rfPut(k, v){
  const s = cur(), part = s && s.parts[V.tab || 0]; if (!part || !(k in RF_DEF)) return;
  part.rf = {...rfOf(part), [k]:v};
  const prof = S.profiles.find(p => p.id === part.pid); if (prof) prof.rf = {...part.rf};
  save(); sfx.tap(); const y = appY(); render(); scrollApp(y);
}
// Lest « Autre » : un poids tapé, par demi-kilo
function rfKgSheet(k){
  const part = cur().parts[V.tab || 0], v = rfOf(part)[k];
  openSheet(`<h2>${k === 'dkg' ? 'Lest des dips' : 'Lest'}</h2><p class="hint">En kilos, par demi-kilo (2,5 ou 12,5 par exemple).</p>
    <input id="rfkg" class="inp" type="text" inputmode="decimal" autocomplete="off" value="${v ? String(v).replace('.', ',') : ''}" placeholder="Ex : 7,5">
    <div class="row"><button class="btn dark" data-a="closeSheet">Annuler</button><button class="btn" data-a="rfKgSave" data-k="${k}">Choisir</button></div>`);
  setTimeout(() => { const i = $('#rfkg'); if (i) i.focus(); }, 250);
}

/* ---------- Note de séance (ressenti + texte libre), par grimpeur ---------- */
// Gobi expressions and image paths are shared with the history and session.
const noteHTML = (s, i) => { const n = s.parts[i].note || {};
  return `<div class="note" data-sid="${s.id}" data-i="${i}">
    <div class="moods" role="group" aria-label="Ressenti de la séance">${MOODS.map(([, l], k) => `<button class="${n.mood === k + 1 ? 'on' : ''}" data-a="mood" data-m="${k + 1}" aria-pressed="${n.mood === k + 1}">${moodFace(k + 1)}<small>${l}</small><span class="mood-mark" aria-hidden="true">${noboIcon('circle-check')}</span></button>`).join('')}</div>
    <textarea class="inp notetxt" rows="3" maxlength="500" placeholder="Sensations, douleurs, blocs à retenter, beta…">${esc(n.text || '')}</textarea>
  </div>`; };
function noteSheet(){
  const s = cur(), i = V.tab || 0;
  openSheet(`<h2>${sym("📝")} Note de séance</h2><p class="hint" style="font-size:14px;margin-top:2px">Comment tu te sens, ${esc(s.parts[i].name)} ? Tout est enregistré automatiquement.</p>${noteHTML(s, i)}
    <div class="row"><button class="btn" data-a="closeSheet">OK</button></div>`);
}
// Enregistrement du texte au fil de la frappe
document.addEventListener('input', e => {
  if (!e.target.classList.contains('notetxt')) return;
  const box = e.target.closest('.note'), s = S.sessions.find(x => x.id === box.dataset.sid), p = s && s.parts[+box.dataset.i];
  if (!p) return;
  p.note = {...(p.note || {}), text:e.target.value}; save();
});

/* ---------- Minuteur de repos ---------- */
const REST_DURS = [45, 60, 90, 120, 180, 300];
const fmtMin = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
let REST = null;
function restSheet(){
  const last = S.restDur || 120;
  openSheet(`
    <h2>⏲️ Repos</h2>
    <p class="hint" style="font-size:14px">Un bip te prévient quand c'est fini. L'écran reste allumé pendant le repos.</p>
    <div class="restgrid">${REST_DURS.map(d => `<button class="btn ${d === last ? 'blue' : 'dark'}" data-a="restStart" data-s="${d}">${fmtMin(d)}</button>`).join('')}</div>`);
}
function startRest(sec){
  stopRest();
  S.restDur = sec; save();
  REST = {end:Date.now() + sec*1000, dur:sec*1000, last:null};
  const b = document.createElement('div'); b.className = 'restbar'; b.id = 'restbar';
  b.innerHTML = `<i class="rb-fill" id="rbFill"></i><span class="rb-l">${sym("⏲️")} Repos</span><b id="rbTime">${fmtMin(sec)}</b>
    <button data-a="restAdd">+30 s</button><button data-a="restStop" aria-label="Arrêter">✕</button>`;
  document.body.appendChild(b); document.body.classList.add('resting');
  try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { if (REST) REST.lock = l; else l.release(); }).catch(() => {}); } catch(e){}
  REST.iv = setInterval(restTick, 200); restTick();
}
function restTick(){
  if (!REST) return;
  const left = Math.max(0, REST.end - Date.now()), s = Math.ceil(left/1000);
  $('#rbTime').textContent = fmtMin(s);
  $('#rbFill').style.width = (left/REST.dur*100) + '%';
  if (s <= 3 && s > 0 && s !== REST.last){ REST.last = s; sfx.count(0); vibrate(20); }
  if (left <= 0){ stopRest(); sfx.restEnd(); vibrate([80,60,80,60,200]); toast("⏰ Repos terminé, c'est reparti ! 💪"); }
}
function stopRest(){
  if (!REST) return;
  clearInterval(REST.iv);
  try { REST.lock && REST.lock.release(); } catch(e){}
  REST = null;
  const b = $('#restbar'); if (b) b.remove();
  document.body.classList.remove('resting');
}

/* ---------- Série d'essais ratés ou de flashs (appui long sur le mode) ---------- */
let seriesEat = 0;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('#flashbtn, #failbtn'); if (!b || V.name !== 'session' || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const x0 = e.clientX, y0 = e.clientY;
  const off = () => { clearTimeout(t); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); removeEventListener('pointermove', mv); };
  const mv = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 12) off(); };
  const t = setTimeout(() => { off(); seriesEat = Date.now() + 1500; vibrate(15); seriesSheet(b.id === 'failbtn' ? 'fail' : 'flash'); }, LONG_MS + 70);
  addEventListener('pointerup', off); addEventListener('pointercancel', off); addEventListener('pointermove', mv);
});
document.addEventListener('click', e => { if (Date.now() < seriesEat && e.target.closest('#flashbtn, #failbtn')){ seriesEat = 0; e.stopPropagation(); e.preventDefault(); } }, true);

// Écart personnalisé des actions rapprochées (Réglages → Séances), en minutes et secondes
function gapSheet(){
  const v = autoGap() || 60;
  openSheet(`<h2>Écart personnalisé</h2><p class="hint">Deux blocs, flashs ou essais ratés notés à moins de 10 s d’écart seront espacés de :</p>
    <div class="gapin"><label><input id="gapm" class="inp" type="number" inputmode="numeric" min="0" max="30" value="${Math.floor(v/60)}"><span>min</span></label>
      <label><input id="gaps" class="inp" type="number" inputmode="numeric" min="0" max="59" value="${v % 60}"><span>s</span></label></div>
    <div class="row"><button class="btn" data-a="gapSave">Valider</button></div>`);
}
function seriesSheet(k){
  const what = k === 'fail' ? 'essais ratés' : 'flashs';
  openSheet(`<h2>Plusieurs ${what} d'affilée</h2>
    <p class="hint">Choisis l'écart, puis touche la couleur autant de fois qu'il y a eu d'${k === 'fail' ? 'essais' : 'flashs'} : ils sont placés plus tôt dans la séance, le plus récent maintenant.</p>
    <div class="serpick"><button class="btn" data-a="seriesPick" data-k="${k}" data-v="auto">Auto<small>entre ta dernière action et maintenant</small></button>
      ${[1, 2, 3, 5].map(m => `<button class="btn dark" data-a="seriesPick" data-k="${k}" data-v="${m}">${m} min</button>`).join('')}</div>`);
}
