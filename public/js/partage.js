/* Nobbo · Cartes partageables : dessin, fiche de partage, carte de grimpeur. Chargé dans l'ordre par index.html. */
'use strict';
/* ---------- Carte partageable ---------- */
const CF = (w, px) => `${Math.min(w, 800)} ${px}px Manrope, system-ui, sans-serif`; // même police que l'appli
const WF = px => `650 ${px}px Fredoka, Manrope, sans-serif`; // logo « nobo »
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
function rr(c, x, y, w, h, r){
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
// Styles de carte. outline : segments de l'anneau / pastilles à détourer pour rester visibles sur le fond
const CARD_THEMES = {
  nuit: {name:'Nuit', sw:'#0E1724', text:'#F4F6FA', muted:'#94A3B6', brand:'#A9BCFF', tile:'rgba(255,255,255,.07)', track:'#22324A', outline:{6:'rgba(255,255,255,.7)'}, seg:{6:'#000'},
    paint(c, W, H, col){
      c.fillStyle = '#0E1724'; c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W*.85, 0, 0, W*.85, 0, W*1.1); g.addColorStop(0, rgba(col, .38)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      const g2 = c.createRadialGradient(0, H, 0, 0, H, W*.9); g2.addColorStop(0, 'rgba(49,91,232,.22)'); g2.addColorStop(1, 'rgba(49,91,232,0)');
      c.fillStyle = g2; c.fillRect(0, 0, W, H);
    }},
  couleur: {name:'Couleur', text:'#FFFFFF', brand:'#FFFFFF', muted:'rgba(255,255,255,.8)', tile:'rgba(0,0,0,.2)', track:'rgba(0,0,0,.28)', outline:{6:'rgba(255,255,255,.7)'}, seg:{6:'#000'},
    paint(c, W, H, col){
      const g = c.createLinearGradient(0, 0, W*.6, H); g.addColorStop(0, col); g.addColorStop(1, '#0E1724');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }},
  clair: {name:'Clair', sw:'#F8F9F6', text:'#172B42', muted:'#627286', brand:'#315BE8', tile:'rgba(21,23,28,.06)', track:'#E3E5EA', outline:{5:'#C3C8D0'},
    paint(c, W, H, col){
      c.fillStyle = '#F8F9F6'; c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W*.85, 0, 0, W*.85, 0, W); g.addColorStop(0, rgba(col, .22)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }},
};
async function cardFonts(){
  await Promise.all([prepareCanvasIcons(), prepareHoldImages()]);
  try { await Promise.all([...([900,800,700].map(w => document.fonts.load(CF(w,40)))), document.fonts.load(WF(40)), imgReady(APP_ICON)]); } catch(e){}
}

function drawLogo(c,x,y,s){
  c.save(); rr(c,x,y,s,s,s*.22); c.clip();
  if (APP_ICON.complete && APP_ICON.naturalWidth) c.drawImage(APP_ICON,x,y,s,s);
  else { c.fillStyle='#ECEEED'; c.fillRect(x,y,s,s); }
  c.restore();
}
function fitText(c, txt, maxW){
  if (c.measureText(txt).width <= maxW) return txt;
  while (txt.length > 1 && c.measureText(txt + '…').width > maxW) txt = txt.slice(0, -1);
  return txt + '…';
}

/* ---------- Fil avancé (Réglages → Fil) ----------
   Chaque séance du fil (amis et moi) montre un encart propre au fil : le mur de ses blocs (le même dessin que l'affiche du partage,
   sans l'en-tête), le score /100, blocs et flashs, puis les couleurs. Le mur est dessiné un par un quand il approche de l'écran
   (IntersectionObserver), gardé en mémoire (60 au plus) : rien n'est envoyé ni enregistré. Séance sans bloc : la ligne habituelle. */
// v195 (demande de l'utilisateur) : le fil avancé devient le mode de base ; « Réduit » reste au choix dans les Réglages
const feedAdvanced = () => S.feedMode !== 'reduit';
const FEED_CARDS = new Map(), FEED_SRC = new Map(), FEED_Q = [];
let feedObs = null, feedBusy = false;
const feedKey = str => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return 'fc' + (h >>> 0).toString(36); };
// Encart d'une séance (s, part) dans le fil ; key : ce qui la rend unique (séance, version)
// Encart du fil (v195, demande de l'utilisateur) : en haut, le résumé en images (la roue du score avec le score dedans, une prise grise
// et le nombre de blocs, un éclair et les flashs) ; dessous, le mur des blocs en grand ; plus de barre des couleurs (le mur les montre)
const FEED_W = 600, FEED_H = 420;
function feedRing(sc){
  const C = 2*Math.PI*21;
  return `<span class="fring" role="img" aria-label="Score ${sc} sur 100"><svg viewBox="0 0 50 50" aria-hidden="true"><circle class="rbg" cx="25" cy="25" r="21"/>${sc ? `<circle class="scorearc" cx="25" cy="25" r="21" style="stroke-dasharray:${sc/100*C} ${C}"/>` : ''}</svg><b>${sc}</b></span>`;
}
function feedCardHTML(s, part, key){
  const blocs = blocsOf(part); if (!blocs.length) return partRow(part, true, s);
  const k = feedKey(key); FEED_SRC.set(k, {s, part});
  const u = FEED_CARDS.get(k), sc = partScore(s, part), fl = blocs.filter(e => e.fl).length;
  return `<div class="fcard">
    <div class="fsum">${feedRing(sc)}
      <span class="fsi" aria-label="${plural(blocs.length, 'bloc')}"><img class="climb-hold" src="assets/holds/gris.svg" width="48" height="48" alt="" draggable="false"><b>${blocs.length}</b></span>
      <span class="fsi" aria-label="${plural(fl, 'flash')}">${noboIcon('zap')}<b>${fl}</b></span></div>
    <div class="fwall"><img data-fcard="${k}" width="${FEED_W}" height="${FEED_H}" alt="Mur des blocs de la séance ${esc(s.title || '')}"${u ? ` src="${u}"` : ''}></div>
  </div>`;
}
function feedCardsFill(){
  if (!('IntersectionObserver' in window)) return;
  if (!feedObs) feedObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ feedObs.unobserve(e.target); FEED_Q.push(e.target.dataset.fcard); feedCardNext(); } }), {rootMargin:'600px 0px'});
  document.querySelectorAll('img[data-fcard]:not([src])').forEach(img => feedObs.observe(img));
}
async function feedCardNext(){
  if (feedBusy) return;
  const k = FEED_Q.shift(); if (!k) return;
  const src = FEED_SRC.get(k);
  if (FEED_CARDS.has(k) || !src){ feedCardNext(); return; }
  feedBusy = true;
  try {
    await prepareWallHolds();
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = FEED_W; cv.height = FEED_H;
    c.fillStyle = '#E3E7EB'; c.fillRect(0, 0, FEED_W, FEED_H);
    drawWall(c, 0, 0, FEED_W, FEED_H, src.part, src.s.id + '|' + (src.part.pid || src.part.name));
    const u = cv.toDataURL('image/jpeg', .85);
    FEED_CARDS.set(k, u); if (FEED_CARDS.size > 60) FEED_CARDS.delete(FEED_CARDS.keys().next().value);
    document.querySelectorAll(`img[data-fcard="${k}"]`).forEach(img => { img.src = u; });
  } catch(e){ if (typeof NoboErrors !== 'undefined') NoboErrors.report(e, 'fil avancé'); }
  feedBusy = false;
  setTimeout(feedCardNext, 30);
}

/* ---------- Fiche de partage ---------- */
let SH = null; // état de la fiche de partage
function shareSheet(){
  const s = S.sessions.find(x => x.id === SH.sid);
  openSheet(`
    <h2>${sym("📸")} Partager ta séance</h2>
    ${s.parts.filter(p => !p.relay).length > 1 ? `<div class="shwho">${s.parts.map((p, i) => p.relay ? '' : `<button class="${i === SH.i ? 'on' : ''}" data-a="shWho" data-i="${i}">${avatar(p, 40)}<span>${esc(p.name)}</span></button>`).join('')}</div>` : ''}
    <div class="seg2 shvis">
      <button class="${!['wall', 'curve'].includes(SH.vis) ? 'on' : ''}" data-a="shVis" data-v="ring">${noboIcon('circle')} Anneau<small>ton score</small></button>
      <button class="${SH.vis === 'wall' ? 'on' : ''}" data-a="shVis" data-v="wall">${noboIcon('brick-wall')} Mur<small>tes blocs</small></button>
      <button class="${SH.vis === 'curve' ? 'on' : ''}" data-a="shVis" data-v="curve">${noboIcon('activity')} Courbe<small>ta séance</small></button>
    </div>
    <div class="shprev ${SH.fmt}"><img id="shimg" alt="Aperçu de la carte" ${SH.url ? `src="${SH.url}"` : ''}></div>
    <div class="seg2" style="margin-top:16px">
      <button class="${SH.fmt === 'story' ? 'on' : ''}" data-a="shFmt" data-v="story">${sym("📱")} Story<small>Insta, WhatsApp</small></button>
      <button class="${SH.fmt === 'sq' ? 'on' : ''}" data-a="shFmt" data-v="sq">${sym("⬛")} Carré<small>post, message</small></button>
    </div>
    <div class="shthemes">${Object.entries(CARD_THEMES).map(([k, T]) => `<button class="${k === SH.theme ? 'on' : ''}" data-a="shTheme" data-v="${k}">
      <i style="background:${k === 'couleur' ? `linear-gradient(135deg,${avVivid(s.parts[SH.i].color)},#0F1115)` : T.sw}"></i>${T.name}</button>`).join('')}</div>
    <button class="btn big sharebtn" data-a="shGo" id="shgo" style="margin-top:18px" ${SH.file ? '' : 'disabled'}>${sym("📤")} Partager l'image</button>`);
}
// Génère l'image (et le fichier à partager à l'avance : iOS exige que le partage parte directement du toucher)
async function buildShare(){
  const s = S.sessions.find(x => x.id === SH.sid), key = `${SH.i}|${SH.fmt}|${SH.theme}|${SH.vis}`;
  SH.key = key; SH.file = null;
  const btn = $('#shgo'); if (btn) btn.disabled = true;
  const cv = await drawCard(s, s.parts[SH.i], SH.fmt, SH.theme, SH.vis);
  if (SH.key !== key) return; // une autre option a été choisie entre-temps
  SH.url = cv.toDataURL('image/png');
  const img = $('#shimg'); if (img) img.src = SH.url;
  cv.toBlob(b => {
    if (!SH || SH.key !== key || !b) return;
    const name = `nobo-${new Date(s.date).toISOString().slice(0, 10)}-${s.parts[SH.i].name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
    SH.file = new File([b], name, {type:'image/png'});
    const bt = $('#shgo'); if (bt) bt.disabled = false;
  }, 'image/png');
}
function refreshShare(){ refreshSheet(shareSheet); buildShare(); }
async function shareGo(){ const f = SH && SH.file; if (f) await shareFile(f); }
// Partage (iOS : doit partir directement du toucher) ; sinon l'image est enregistrée
async function shareFile(f){
  try {
    if (navigator.canShare && navigator.canShare({files:[f]})){ await navigator.share({files:[f]}); sfx.select(); return; }
  } catch(e){ if (e.name === 'AbortError') return; }
  downloadFile(f);
}
// Enregistrer : sur iPhone, le menu de partage (« Enregistrer l'image » la range dans Photos) ; ailleurs, téléchargement direct
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function saveFile(f){
  // Appli Android : la feuille de partage (natif.js) remplace le téléchargement
  if ((IS_IOS || IS_NATIVE) && navigator.canShare && navigator.canShare({files:[f]})){ try { await navigator.share({files:[f]}); sfx.select(); } catch(e){} return; }
  downloadFile(f);
}
function downloadFile(f){
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  sfx.select(); toast('📸 Image enregistrée');
}

/* ---------- Carte de grimpeur, à partager en story ---------- */
// Badges affichés : ceux choisis par le grimpeur (p.card : familles, 3 au plus), sinon ses plus beaux (illustrés d'abord)
const CARD_MAX = 3;
function cardBadges(p, st){
  const top = BADGE_FAMS.map(f => badgeTop(f, st)).filter(Boolean);
  if (Array.isArray(p.card)) return p.card.map(id => top.find(b => b.f.id === id)).filter(Boolean).slice(0, CARD_MAX);
  return top.sort((a, b) => (BADGE_ART.includes(b.f.id) - BADGE_ART.includes(a.f.id)) || b.k - a.k).slice(0, CARD_MAX);
}
let CARD = null; // fiche de la carte : {n, url, file}
function cardSheet(){
  const p = meP(), st = profileStats(partsOf(p.id)), chosen = cardBadges(p, st).map(b => b.f.id);
  const top = BADGE_FAMS.map(f => badgeTop(f, st)).filter(Boolean);
  openSheet(`
    <h2>${sym('🏆')} Ma carte de grimpeur</h2>
    <div class="shprev story"><img id="cardimg" alt="Aperçu de ta carte" ${CARD.url ? `src="${CARD.url}"` : ''}></div>
    <div class="cpick-h"><b>Mes badges sur la carte</b><small>${chosen.length}/${CARD_MAX}</small></div>
    ${top.length ? `<div class="cpick">${top.map(b => { const L = LEVELS[b.k], on = chosen.includes(b.f.id);
      return `<button class="bmed ok ${on ? 'on' : ''}" style="--c:${L.c};--ink:${L.ink}" data-a="cardPick" data-v="${b.f.id}" aria-pressed="${on}">${badgeIco(b.f, b.k)}<b>${b.f.n}</b><small>${b.d}</small></button>`; }).join('')}</div>`
      : '<div class="empty">Tes badges apparaîtront ici dès ta première séance.</div>'}
    <button class="btn big sharebtn" data-a="cardGo" id="cardgo" style="margin-top:18px" ${CARD.file ? '' : 'disabled'}>${sym('📤')} Partager en story</button>
    <button class="btn big dark" data-a="cardSave" id="cardsave" style="margin-top:10px" ${CARD.file ? '' : 'disabled'}>${sym('💾')} Enregistrer l'image</button>
    ${IS_IOS ? '<p class="cardhint">Dans le menu, choisis « Enregistrer l’image » : elle ira dans tes Photos.</p>' : ''}`);
}
async function buildCard(){
  const p = meP(); if (!p || !CARD) return;
  const n = CARD.n = (CARD.n || 0) + 1; CARD.file = null;
  ['#cardgo', '#cardsave'].forEach(s => { const bt = $(s); if (bt) bt.disabled = true; });
  const cv = await drawClimberCard(p);
  if (!CARD || CARD.n !== n) return; // un autre badge a été choisi entre-temps
  CARD.url = cv.toDataURL('image/png');
  const img = $('#cardimg'); if (img) img.src = CARD.url;
  cv.toBlob(b => {
    if (!CARD || CARD.n !== n || !b) return;
    CARD.file = new File([b], `nobo-carte-${p.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`, {type:'image/png'});
    ['#cardgo', '#cardsave'].forEach(s => { const bt = $(s); if (bt) bt.disabled = false; });
  }, 'image/png');
}
async function cardGo(){ const f = CARD && CARD.file; if (f) await shareFile(f); }
async function cardSave(){ const f = CARD && CARD.file; if (f) await saveFile(f); }
const loadImg = async src => { const img = new Image(); img.src = src; await imgReady(img, 3000); return img.naturalWidth ? img : null; };
// Image recadrée pour remplir le cadre
function cover(c, img, x, y, w, h){ const k = Math.max(w/img.width, h/img.height), sw = w/k, sh = h/k; c.drawImage(img, (img.width - sw)/2, (img.height - sh)/2, sw, sh, x, y, w, h); }
// Texte espacé, lettre par lettre (letterSpacing n'existe pas sur tous les iPhone)
function spaced(c, txt, x, y, sp, align){
  const ch = [...txt], w = ch.reduce((a, l) => a + c.measureText(l).width, 0) + sp*(ch.length - 1);
  let px = align === 'right' ? x - w : align === 'center' ? x - w/2 : x;
  const ta = c.textAlign; c.textAlign = 'left';
  ch.forEach(l => { c.fillText(l, px, y); px += c.measureText(l).width + sp; });
  c.textAlign = ta;
}
// Un badge : son illustration, sinon une pastille de sa couleur avec l'icône de la famille
function drawBadge(c, b, img, x, y, s){
  const L = LEVELS[b.k];
  c.save(); c.shadowColor = 'rgba(20,27,60,.22)'; c.shadowBlur = s*.1; c.shadowOffsetY = s*.04;
  if (img) c.drawImage(img, x, y, s, s);
  else {
    const r = s*.4; c.fillStyle = L.c; c.beginPath(); c.arc(x + s/2, y + s/2, r, 0, Math.PI*2); c.fill();
    c.shadowColor = 'transparent'; c.lineWidth = L.id === 'blanc' ? 4 : s*.035; c.strokeStyle = L.id === 'blanc' ? '#C9CED6' : 'rgba(255,255,255,.55)'; c.stroke();
    drawSymbol(c, b.f.i, x + s/2 - r*.55, y + s/2 - r*.55, r*1.1, L.ink);
  }
  c.restore();
}
// La carte (1080×1920) : fond du niveau max, avatar, prénom, niveau, 3 chiffres, badges choisis, code ami
async function drawClimberCard(p){
  await cardFonts();
  const st = profileStats(partsOf(p.id)), lv = Math.max(0, Math.min(LEVELS.length - 1, p.max | 0)), L = LEVELS[lv];
  const badges = cardBadges(p, st), code = NoboSync.user() ? NoboSocial.myCode() : null;
  const [bg, ...arts] = await Promise.all([loadImg(`assets/backgrounds/${L.id}.webp`), ...badges.map(b => badgeArt(b.f, b.k) ? loadImg(badgeArt(b.f, b.k)) : null)]);
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.textBaseline = 'middle';
  const paintBg = (x, y, w, h) => { if (bg) cover(c, bg, x, y, w, h); else { c.fillStyle = L.c; c.fillRect(x, y, w, h); } };
  // Derrière la carte : le même fond, assombri
  paintBg(0, 0, W, H); c.fillStyle = 'rgba(12,14,24,.5)'; c.fillRect(0, 0, W, H);
  // Carte dessinée sur 900 de large, réduite pour rester hors des zones couvertes par les applis de story
  const CW = 900, PAD = 64, TX = '#141B3C', MU = '#6B7090', LN = '#E6E2F0';
  const yB = 1075, yE = badges.length ? yB + 430 : yB, CH = yE + (code ? 250 : 125);
  const k = Math.min(1, 1480/CH);
  c.save(); c.translate((W - CW*k)/2, (H - CH*k)/2); c.scale(k, k);
  c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 70; c.shadowOffsetY = 24;
  c.fillStyle = '#FBFAF6'; rr(c, 0, 0, CW, CH, 56); c.fill(); c.restore();
  // En-tête : le fond du niveau, bord bas arrondi
  c.save(); rr(c, 0, 0, CW, CH, 56); c.clip();
  c.beginPath(); c.moveTo(0, 0); c.lineTo(CW, 0); c.lineTo(CW, 400); c.quadraticCurveTo(CW/2, 520, 0, 400); c.closePath(); c.clip();
  paintBg(0, 0, CW, 470); c.restore();
  const hInk = L.id === 'blanc' ? TX : '#FFFFFF';
  c.save(); c.shadowColor = L.id === 'blanc' ? 'transparent' : 'rgba(0,0,0,.35)'; c.shadowBlur = 12;
  c.fillStyle = hInk; c.textAlign = 'left'; c.font = WF(78); c.fillText('nobbo', PAD, 96);
  c.font = CF(800, 24); spaced(c, 'CARTE DE GRIMPEUR', CW - PAD, 98, 5, 'right');
  c.restore();
  // Avatar dans un cercle clair, à cheval sur l'en-tête
  const R = 150, ay = 440;
  c.save(); c.shadowColor = 'rgba(20,27,60,.28)'; c.shadowBlur = 30; c.shadowOffsetY = 10;
  c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(CW/2, ay, R + 12, 0, Math.PI*2); c.fill(); c.restore();
  await drawAvatar(c, p, CW/2 - R, ay - R, 2*R, true);
  // Prénom, puis niveau avec sa prise
  c.textAlign = 'center'; c.fillStyle = TX; c.font = CF(900, 92); c.fillText(fitText(c, p.name, CW - 2*PAD), CW/2, 682);
  c.font = CF(800, 44); const lt = `Niveau ${L.name.toLowerCase()}`, hs = 66, gx = CW/2 - (c.measureText(lt).width + hs + 14)/2;
  drawHold(c, lv, gx, 780 - hs/2, hs); c.textAlign = 'left'; c.fillText(lt, gx + hs + 14, 782);
  const line = y => { c.fillStyle = LN; c.fillRect(PAD, y, CW - 2*PAD, 3); };
  line(850);
  // Trois chiffres
  const colW = (CW - 2*PAD)/3;
  [[st.n, st.n > 1 ? 'séances' : 'séance'], [st.blocs, st.blocs > 1 ? 'blocs' : 'bloc'], [st.fl, st.fl > 1 ? 'flashs' : 'flash']].forEach(([v, l], i) => {
    const x = PAD + colW*(i + .5);
    c.textAlign = 'center'; c.fillStyle = TX; c.font = CF(900, 104); c.fillText(fitText(c, fmt_(v), colW - 24), x, 946);
    c.fillStyle = MU; c.font = CF(700, 38); c.fillText(l, x, 1018);
    if (i){ c.fillStyle = LN; c.fillRect(PAD + colW*i - 1.5, 900, 3, 130); }
  });
  line(yB);
  // Badges choisis
  if (badges.length){
    c.textAlign = 'left'; c.fillStyle = TX; c.font = CF(900, 42); c.fillText('Mes petites victoires', PAD, yB + 66);
    const S_ = 190, x0 = CW/2 - colW*badges.length/2;
    badges.forEach((b, i) => {
      const x = x0 + colW*(i + .5), top = yB + 116;
      drawBadge(c, b, arts[i], x - S_/2, top, S_);
      c.textAlign = 'center'; c.fillStyle = TX; c.font = CF(800, 34); c.fillText(fitText(c, b.f.n, colW - 12), x, top + S_ + 38);
      c.fillStyle = MU; let fz = 27; do c.font = CF(700, fz); while (c.measureText(b.d).width > colW - 12 && --fz > 20); c.fillText(fitText(c, b.d, colW - 12), x, top + S_ + 80);
    });
    line(yE);
  }
  // Code ami, puis signature
  c.textAlign = 'center';
  if (code){
    c.fillStyle = MU; c.font = CF(700, 32); c.fillText('Ajoute-moi sur nobbo', CW/2, yE + 56);
    c.font = CF(900, 50); const cw = [...code].reduce((a, l) => a + c.measureText(l).width, 0) + 8*(code.length - 1) + 64;
    c.fillStyle = L.id === 'blanc' ? LN : rgba(L.c, .18); rr(c, CW/2 - cw/2, yE + 84, cw, 74, 37); c.fill();
    c.fillStyle = TX; spaced(c, code, CW/2, yE + 123, 8, 'center');
  }
  c.fillStyle = MU; c.font = CF(600, 28); spaced(c, 'Un bloc à la fois.', CW/2, code ? yE + 208 : yE + 66, 3, 'center');
  c.restore();
  return cv;
}
