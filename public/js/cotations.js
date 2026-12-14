/* Systèmes de cotation : choisis à la création de la séance (s.sys).
   - « couleurs » : le circuit de la salle (les 7 couleurs d'origine, LEVELS) ; rien ne change pour les séances existantes.
   - « font » : Fontainebleau, la cotation européenne du bloc, de 3 à 9A (avec les « + »).
   - « v » : l'échelle V américaine, de VB à V17.
   Tout se ramène à un indice commun, l'indice Font (fi : 0 = 3, 1 = 4A, … 31 = 9A), puis à une bande de couleur (lv, 0 à 6)
   qui garde les stats, badges, anneau et défis existants. Les points d'un bloc coté suivent le même barème que les couleurs :
   une couleur d'écart = 2 crans Font (6A → 6B). Un bloc coté garde sa cotation (e.g) ; son lv sert aux stats.
   Chargé après base.js et stats.js. */
'use strict';
const FONT_GRADES = ['3', '4A', '4A+', '4B', '4B+', '4C', '4C+', '5A', '5A+', '5B', '5B+', '5C', '5C+', '6A', '6A+', '6B', '6B+',
  '6C', '6C+', '7A', '7A+', '7B', '7B+', '7C', '7C+', '8A', '8A+', '8B', '8B+', '8C', '8C+', '9A'];
// Échelle V → indice Font (table de correspondance usuelle ; les demi-crans tombent entre deux cotations Font)
const V_GRADES = ['VB', 'V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V12', 'V13', 'V14', 'V15', 'V16', 'V17'];
const V_FI = [1.5, 4, 7.5, 10, 13.5, 15.5, 17.5, 19, 20, 21.5, 23, 24, 25, 26, 27, 28, 29, 30, 31];
const COTATIONS = {
  couleurs: {id:'couleurs', name:'Couleurs', long:'Couleurs de la salle', hint:'Le circuit de ta salle, du jaune au noir'},
  font: {id:'font', name:'Fontainebleau', long:'Fontainebleau', hint:'Cotation européenne : 3, 4A, 4A+… jusqu’à 9A', grades:FONT_GRADES, fi:FONT_GRADES.map((_, i) => i)},
  v: {id:'v', name:'Échelle V', long:'Échelle V', hint:'Cotation américaine : VB, V0, V1… jusqu’à V17', grades:V_GRADES, fi:V_FI},
};
const SYS_IDS = ['couleurs', 'font', 'v'];
const sysOf = s => s && COTATIONS[s.sys] && s.sys !== 'couleurs' ? s.sys : 'couleurs';
const isGraded = s => sysOf(s) !== 'couleurs';
const sysName = sys => (COTATIONS[sys] || COTATIONS.couleurs).name;
// Indice Font d'une cotation (null si inconnue)
function gradeFi(sys, g){ const C = COTATIONS[sys]; if (!C || !C.grades) return null; const i = C.grades.indexOf(g); return i < 0 ? null : C.fi[i]; }
// Bande de couleur d'un indice Font : jaune 3 à 4A+, vert 4B à 4C+, bleu 5A à 5B+, violet 5C à 6A+, rouge 6B à 6C+, blanc 7A à 7B+, noir 7C et plus
const lvOfFi = fi => fi < 3 ? 0 : fi < 7 ? 1 : fi < 11 ? 2 : fi < 15 ? 3 : fi < 19 ? 4 : fi < 23 ? 5 : 6;
const gradeLv = (sys, g) => { const fi = gradeFi(sys, g); return fi == null ? 0 : lvOfFi(fi); };
// Cotation la plus proche d'un indice Font dans un système
function gradeNear(sys, fi){
  const C = COTATIONS[sys]; if (!C || !C.grades) return null;
  let best = 0; C.fi.forEach((x, i) => { if (Math.abs(x - fi) < Math.abs(C.fi[best] - fi)) best = i; });
  return C.grades[best];
}
// Cotation max par défaut d'après le niveau couleur (milieu de la bande)
const FI_OF_LV = [1, 5, 9, 13, 17, 21, 24];
const defaultGmax = (sys, maxLv) => gradeNear(sys, FI_OF_LV[Math.max(0, Math.min(6, maxLv == null ? 3 : maxLv))]);
// Cotation max d'un grimpeur dans un système : la sienne si déjà choisie, sinon déduite de son niveau couleur
function profGmax(prof, sys){ const g = prof && prof.gmax && prof.gmax[sys]; return g && gradeFi(sys, g) != null ? g : defaultGmax(sys, prof ? prof.max : 3); }

// Points d'un bloc à « d » couleurs de son max (d peut être fractionnaire) : mêmes valeurs que blocPts aux écarts entiers
function blocPtsD(d, maxLv){
  const k = LV_K[maxLv] || 1;
  if (d >= 1) return Math.round(k*(600 + 300*(d - 1)));
  if (d > 0) return Math.round(k*(300 + 300*d));
  return Math.round(k*Math.max(40, 300*Math.pow(2, d)));
}
function gradePts(sys, g, gmax, flash, anti){
  const a = gradeFi(sys, g), m = gradeFi(sys, gmax); if (a == null || m == null) return 0;
  return Math.round(blocPtsD((a - m)/2, lvOfFi(m))*(flash ? FLASH : 1)*(anti ? ANTI : 1));
}
// Points d'un bloc d'une séance, quel que soit son système
const eventPts = (s, part, e) => e.g && isGraded(s) ? gradePts(sysOf(s), e.g, part.gmax, e.fl, e.ax) : ptsIn(s, e.lv, part.max, e.fl, e.ax);
// Libellé d'un bloc : sa cotation, sinon sa couleur
const evGrade = e => e.g || LEVELS[e.lv].name.toLowerCase();

// Cotations montrées dans la séance : autour du max (6 crans plus faciles, 4 plus durs), ou toutes
function gradeWindow(sys, gmax, all){
  const G = COTATIONS[sys].grades, i = Math.max(0, G.indexOf(gmax));
  return all ? G : G.slice(Math.max(0, i - 6), Math.min(G.length, i + 5));
}
// Le max d'une partie change : ses blocs cotés sont recomptés avec le nouveau max
function setPartGmax(s, part, g){
  const sys = sysOf(s); if (gradeFi(sys, g) == null) return;
  part.gmax = g; part.max = lvOfFi(gradeFi(sys, g));
  part.events.forEach(e => { if (e.k === 'bloc' && e.g) e.p = eventPts(s, part, e); });
}

/* ---------- Choisir sa cotation max pendant la séance ---------- */
function gmaxSheet(){
  const s = cur(), part = s && s.parts[V.tab || 0]; if (!part || !isGraded(s)) return;
  const sys = sysOf(s), G = COTATIONS[sys].grades;
  openSheet(`<h2>Ta cotation max</h2>
    <p class="hint">Le bloc le plus dur que tu réussis en général, en ${esc(sysName(sys))}. Il sert à doser les points et le score de ta séance.</p>
    <div class="gmaxgrid">${G.map(g => `<button class="gmaxg ${g === part.gmax ? 'on' : ''}" data-a="gmaxPick" data-g="${g}" aria-pressed="${g === part.gmax}">${g}</button>`).join('')}</div>`);
}

/* ---------- Affichage adapté au système (pas de prises de couleur pour les cotations) ---------- */
// Teinte d'une bande dans une séance cotée : la couleur d'accent, de plus en plus soutenue avec la difficulté
const gradeTint = lv => `color-mix(in srgb, var(--acc) ${28 + lv*12}%, var(--card2))`;
const hasGrades = p => !!p && (p.events || []).some(e => e.g);
const fiAny = g => gradeFi('font', g) ?? gradeFi('v', g) ?? 0;
// Blocs réussis par cotation, du plus dur au plus facile : [[cotation, nombre], …]
function gradeTally(p){
  const m = new Map(); (p.events || []).forEach(e => { if (e.k === 'bloc' && e.g) m.set(e.g, (m.get(e.g) || 0) + 1); });
  return [...m].sort((a, b) => fiAny(b[0]) - fiAny(a[0]));
}
// Niveau d'un grimpeur selon le système choisi : « max 6A » en cotation, sinon sa couleur
const maxLabel = (who, sys) => sys && sys !== 'couleurs' ? `max ${esc(profGmax(who, sys))}` : `${dot(who.max)} max ${lvName(who.max)}`;
