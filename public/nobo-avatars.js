/* Nobbo · avatars dessinés, composés à la volée.
   Tracés repris du pack SVG du 5 octobre 2026 (design/nobo-avatars-svg/sources/build.cjs) :
   un humain = peau + coiffure + couleur de cheveux ; Gobi peut aussi avoir des cheveux ; le robot non.
   Clé d'avatar (texte court, synchronisée) : "personnage.coiffure.accessoire.peau.cheveux",
   ex. "humain.bun.bonnet.3.0", "gobi..couronne", "robot". Les anciennes clés du pack restent lues. */
'use strict';
const AvatarKit = (() => {
  const C = {navy:'#0B254B', cream:'#FFF5DE', mint:'#99EDDA', teal:'#1ACDBC', coral:'#FF9472'};
  const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
  const R = (x, y, w, h, r, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
  const E = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
  const L = (d, color = C.navy, width = 5, extra = '') => P(d, 'none', `stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}`.trim());
  const G = (layer, content, extra = '') => `<g data-layer="${layer}"${extra ? ' ' + extra : ''}>${content}</g>`;
  const shirt = () => G('shirt', P('M18 320 Q27 283 65 277 Q99 270 128 272 L192 272 Q225 270 255 277 Q293 284 302 320Z', 'currentColor', 'stroke="#0B254B" stroke-opacity=".12" stroke-width="1.2"') + L('M124 278 Q160 299 196 278', C.navy, 1.8, 'opacity=".12"'));

  const CHARS = [['humain', 'Humain'], ['gobi', 'Gobi'], ['robot', 'Robot']];
  const HAIRS = [['short', 'Courte'], ['curls', 'Bouclée'], ['bob', 'Carré'], ['bun', 'Chignon'], ['', 'Rasé']];
  // Teintes de peau : les quatre du pack, plus une très claire et une très foncée
  const SKINS = [
    {skin:'#FFD2B0', neck:'#F2B88F', nose:'#E79A6E'}, {skin:'#FFB58A', neck:'#F29B67', nose:'#E68053'},
    {skin:'#F6A371', neck:'#E88F5B', nose:'#D37845'}, {skin:'#B9794F', neck:'#A86A42', nose:'#97572F'},
    {skin:'#A96542', neck:'#8E502F', nose:'#894928'}, {skin:'#7B4A2F', neck:'#673C24', nose:'#5A321D'}];
  const HAIR_COLORS = [['#0B254B', 'Nuit'], ['#3B2A22', 'Brun'], ['#7A4A2A', 'Châtain'], ['#D9A441', 'Blond'], ['#C1562A', 'Roux'], ['#9AA3AE', 'Gris']];
  // Cheveux qui se confondent avec une teinte de peau (écart de couleur CIELAB < 25, vérifié à l'œil) : jamais proposés ensemble.
  // Peau 2 (pêche) : blond ; peaux 3 et 4 : châtain et roux ; peau 5 (la plus foncée) : châtain.
  const HAIR_CLASH = [[], [], [3], [2, 4], [2, 4], [2]];
  const hairOk = (skin, hc) => !(HAIR_CLASH[skin] || []).includes(hc);
  // Humain dont les cheveux se confondent avec la peau : cheveux bruns, sinon la première couleur qui va
  const fitHair = a => a.char !== 'humain' || hairOk(a.skin, a.hcol) ? a : {...a, hcol:[1, 0, 2, 3, 4, 5].find(h => hairOk(a.skin, h))};
  const ACCS = [['', 'Aucun'], ['casquette', 'Casquette'], ['bonnet', 'Bonnet'], ['chapeau', 'Chapeau'], ['bandeau', 'Bandeau'], ['lunettes', 'Lunettes'], ['couronne', 'Couronne']];
  const SHIRTS = ['#FFD43B', '#40C057', '#339AF0', '#9775FA', '#FA5252', '#F1F3F5', '#25262B'];

  function hairLayers(kind, headwear, hc){
    let back = '', sides = '', top = '';
    if (kind === 'short'){
      sides = P('M68 176 L61 119 Q56 77 94 74 L113 89 L97 143 L87 178Z', hc) + P('M222 88 Q254 86 255 127 L248 171 L234 163 L226 120Z', hc);
      top = P('M89 99 Q81 75 108 55 Q128 40 163 39 L249 27 Q256 54 242 73 Q218 109 149 109Z', hc);
    } else if (kind === 'curls'){
      sides = P('M68 175 L61 123 Q64 87 92 95 L109 117 L91 169Z', hc) + P('M221 100 Q254 93 257 126 L249 178 L232 168Z', hc);
      top = E(78,111,27,28,hc) + E(99,82,31,32,hc) + E(136,64,32,33,hc) + E(178,57,33,35,hc) + E(217,78,34,34,hc) + E(241,110,26,29,hc) + E(170,96,34,31,hc) + E(123,106,30,27,hc);
    } else if (kind === 'bob'){
      back = P('M28 246 L72 107 Q86 60 129 56 L200 48 Q231 47 248 86 L293 244 Q296 259 278 263 L222 275 L77 274 L40 264 Q23 259 28 246Z', hc);
      sides = P('M79 122 L97 115 L103 271 L79 268Z', hc);
      top = P('M70 148 Q68 104 95 78 Q112 61 148 61 L202 50 Q228 51 241 84 L257 150 Q228 142 204 87 Q163 130 70 153Z', hc);
    } else if (kind === 'bun'){
      back = G('bun', E(166,50,43,43,hc), 'data-headwear-hide="true"');
      sides = P('M68 178 Q53 131 81 97 L111 104 L92 159 L79 189Z', hc) + P('M213 95 Q254 103 252 163 L238 174 L224 140Z', hc);
      top = P('M68 167 Q48 113 87 82 Q117 60 162 65 Q222 65 243 110 L253 151 Q194 153 143 105 Q129 145 68 167Z', hc);
    }
    if (headwear){ // mèches latérales gardées sous le couvre-chef, sans le traverser
      if (kind === 'short') sides = P('M68 176 L64 128 Q66 116 96 121 L87 178Z', hc) + P('M227 122 Q254 116 254 139 L248 171 L235 163Z', hc);
      if (kind === 'curls') sides = E(76,137,15,19,hc) + E(75,157,12,17,hc) + E(89,122,14,13,hc) + E(242,137,14,20,hc) + E(245,158,11,17,hc);
      if (kind === 'bob') back = P('M28 246 L73 137 Q81 116 103 116 L218 116 Q242 116 252 140 L293 244 Q296 259 278 263 L222 275 L77 274 L40 264 Q23 259 28 246Z', hc);
    }
    return {back, sides, top};
  }
  function human(a, headwear){
    const s = SKINS[a.skin], h = hairLayers(a.hair, headwear, a.hc);
    const ears = G('ears', E(70,194,20,27,s.skin) + E(247,189,19,27,s.skin));
    const face = P('M89 95 Q157 78 223 93 L244 190 L242 230 Q241 256 216 259 L108 261 Q81 261 80 236 L76 167Z', s.skin);
    const eyes = G('eyes', E(116,179,18,25,'#FFFFFF') + E(125,179,10.5,22,C.navy) + E(198,174,18,25,'#FFFFFF') + E(206,173,10.5,22,C.navy));
    const brows = G('brows', R(96,137,38,14,2.5,C.navy,'transform="rotate(-12 115 144)"') + R(179,129,37,14,2.5,C.navy,'transform="rotate(-12 198 136)"'));
    const nose = R(154,175,16,35,3,s.nose,'transform="rotate(-8 162 192)"');
    const mouth = L('M140 224 Q155 237 174 228', C.navy, 5.5);
    return G('hair-back', h.back) + shirt() + G('neck', R(127,244,65,44,11,s.neck)) + ears + G('face', face + eyes + brows + G('nose', nose) + G('mouth', mouth))
      + G('hair-sides', h.sides) + G('hair-top', h.top, 'data-headwear-hide="true"');
  }
  function robot(){
    return shirt() + G('neck', R(127,249,66,33,7,C.navy)) +
      G('ears', R(32,142,43,85,24,'#08A9C7') + R(247,142,42,85,24,'#08A9C7')) +
      G('antenna', R(136,65,49,31,9,'#FFD43B'), 'data-headwear-hide="true"') +
      G('head', P('M106 86 L217 86 Q260 86 261 130 L261 223 Q260 261 220 263 L103 263 Q59 263 59 223 L59 130 Q59 86 106 86Z', C.cream)) +
      G('face', P('M114 125 L207 125 Q237 125 237 155 L237 210 Q237 239 207 239 L114 239 Q83 239 83 210 L83 155 Q83 125 114 125Z', C.navy) +
        G('eyes', R(108,154,23,49,12,C.teal) + R(191,154,23,49,12,C.teal)) + G('mouth', L('M147 214 Q160 229 174 214', C.teal, 6)));
  }
  // Gobi : ses cheveux éventuels suivent la même adaptation que les couvre-chefs (tête plus large et plus basse)
  function gobi(a, headwear){
    const h = a.hair ? hairLayers(a.hair, headwear, a.hc) : null, fitT = 'transform="translate(-19 24) scale(1.12 .92)"';
    const wrap = (layer, content, extra) => content ? G(layer, `<g ${fitT}>${content}</g>`, extra) : '';
    return (h ? wrap('hair-back', h.back) : '') + shirt() + G('neck', R(123,253,78,39,18,C.teal)) +
      G('head', P('M160 102 Q234 99 255 160 L283 223 Q294 251 263 268 Q224 287 158 289 Q91 287 57 268 Q27 251 42 221 L70 157 Q96 103 160 102Z', C.teal)) +
      G('muzzle', P('M67 247 Q110 231 160 232 Q208 231 258 248 Q243 284 160 288 Q84 286 67 247Z', C.cream)) +
      (h ? '' : G('spot', E(161,123,26,12,C.mint))) +
      G('eyes', E(103,199,27,30,'#FFFFFF') + E(91,199,15,27,C.navy) + E(231,198,27,30,'#FFFFFF') + E(219,198,15,27,C.navy)) +
      G('brows', L('M80 161 Q98 142 116 158', C.navy, 4.5) + L('M202 157 Q220 141 238 160', C.navy, 4.5)) +
      G('cheeks', E(72,244,20,17,C.coral) + E(260,244,20,17,C.coral)) +
      G('nose', E(146,226,5,3.5,C.navy,'transform="rotate(35 146 226)"') + E(174,226,5,3.5,C.navy,'transform="rotate(-35 174 226)"')) +
      G('mouth', L('M120 241 Q160 268 202 241', C.navy, 5)) +
      (h && !headwear ? wrap('hair-top', h.top) : ''); // sous un couvre-chef, le dessus des cheveux est masqué
  }

  const ACC_SHAPES = {
    chapeau:{headwear:true, shapes:P('M68 109 L83 57 Q87 39 106 35 L194 23 Q214 20 226 38 L249 91Z', C.cream) +
      P('M78 76 Q159 49 235 61 L244 84 Q157 68 70 99Z', C.navy) +
      P('M48 117 Q139 72 239 83 Q260 86 276 112 Q280 120 270 120 Q178 92 63 133 Q47 139 43 132 Q39 127 48 117Z', C.cream) +
      P('M46 131 Q152 93 269 119 Q233 111 200 115 Q123 116 57 140Z', '#DACEAB')},
    casquette:{headwear:true, shapes:P('M57 116 Q58 59 111 42 Q146 29 180 33 Q221 38 237 76 L230 101 Q145 91 65 131Z', C.cream) +
      L('M153 38 Q143 69 151 98', '#E5D9B8', 2.3) + E(162,34,6,3.5,C.navy) +
      P('M125 101 Q188 62 251 71 Q271 74 271 86 Q269 98 242 103 L155 128 Q134 130 115 128Z', C.navy)},
    couronne:{headwear:false, shapes:P('M103 91 L93 38 L127 56 L160 20 L193 55 L226 36 L216 91Z', '#FFD43B') +
      E(92,35,8,8,'#FFD43B') + E(160,18,9,9,'#FFD43B') + E(227,33,8,8,'#FFD43B') +
      P('M160 49 L173 63 L160 78 L148 64Z', C.navy) + R(104,83,112,9,2,'#F5C62B')},
    lunettes:{headwear:false, shapes:L('M88 175 L72 168', C.navy, 6) + L('M228 166 L246 154', C.navy, 6) +
      P('M84 155 Q83 145 96 144 L134 141 Q148 141 149 152 L148 183 Q146 201 130 203 L108 205 Q88 205 87 186Z', '#12365C', 'stroke="#247BB0" stroke-width="3"') +
      P('M171 145 Q171 134 184 133 L221 131 Q237 131 236 145 L232 179 Q229 195 214 196 L191 197 Q175 197 174 183Z', '#12365C', 'stroke="#247BB0" stroke-width="3"') +
      L('M149 154 Q160 147 174 151', C.navy, 7) + L('M112 190 L128 156', '#399DF0', 5) + L('M197 182 L215 146', '#399DF0', 5)},
    bandeau:{headwear:false, shapes:P('M71 141 L78 113 Q159 76 241 101 L249 124 Q162 101 71 156Z', C.cream) +
      P('M75 130 L78 123 Q162 87 244 111 L246 118 Q164 96 73 142Z', '#49C7AC')},
    bonnet:{headwear:true, shapes:E(195,36,17,16,C.navy) + P('M70 116 Q73 48 130 39 Q190 21 225 58 Q245 77 251 115Z', C.navy) +
      L('M154 40 Q128 71 128 102', '#173A5C', 2) + L('M180 42 Q201 65 207 103', '#173A5C', 2) +
      P('M70 105 Q160 85 246 106 Q253 110 253 119 L251 129 Q159 110 69 132 L64 120 Q62 109 70 105Z', C.cream)},
  };
  // Ajustement des accessoires selon la tête (repris du pack ; pour un humain, il dépend de la coiffure)
  const FIT = {
    short:{head:[1,1,0,0], couronne:[1,1,0,-3], lunettes:[1,1,0,0], bandeau:[1,1,0,-5]},
    curls:{head:[1.04,1,-6,4], couronne:[1,1,0,-2], lunettes:[1,1,0,0], bandeau:[1.08,1,-13,0]},
    bob:{head:[1,1,0,4], couronne:[1,1,0,1], lunettes:[1,1,0,0], bandeau:[1.06,1,-9,1]},
    bun:{head:[1,1,0,4], couronne:[1,1,0,0], lunettes:[1,1,0,0], bandeau:[1,1,0,2]},
    robot:{head:[1.04,.93,-6,8], couronne:[1,1,0,-5], lunettes:[1.06,1.04,-7,6], bandeau:[1.08,.8,-12,11]},
    gobi:{head:[1.12,.92,-19,24], couronne:[1,1,0,21], lunettes:[1.32,1.12,-46,4], bandeau:[1.12,.85,-20,37]},
  };

  // Lecture d'une clé (nouvelle ou ancienne)
  const LEGACY = {'homme-court':['short',1], 'homme-boucles':['curls',3], 'femme-carre':['bob',4], 'femme-chignon':['bun',2]};
  function parse(key){
    key = String(key || 'gobi');
    if (key.includes('--') || LEGACY[key] || key === 'robot' && !key.includes('.')){
      const [c, acc = ''] = key.split('--');
      if (LEGACY[c]) return {char:'humain', hair:LEGACY[c][0], acc, skin:LEGACY[c][1], hcol:0};
      return {char:c === 'robot' ? 'robot' : 'gobi', hair:'', acc, skin:1, hcol:0};
    }
    const [c, hair = '', acc = '', skin = '1', hcol = '0'] = key.split('.');
    return {char:CHARS.some(([id]) => id === c) ? c : 'gobi', hair:HAIRS.some(([id]) => id === hair) ? hair : '',
      acc:ACC_SHAPES[acc] ? acc : '', skin:Math.max(0, Math.min(SKINS.length - 1, +skin || 0)), hcol:Math.max(0, Math.min(HAIR_COLORS.length - 1, +hcol || 0))};
  }
  function key(a){
    // La peau et la couleur de cheveux sont gardées : on les retrouve en revenant à l'humain
    if (a.char === 'robot') return ['robot', a.hair || '', a.acc || '', a.skin, a.hcol].join('.'); // coiffure gardée, non dessinée
    if (a.char === 'gobi') return ['gobi', a.hair || '', a.acc || '', a.skin, a.hcol].join('.');
    return ['humain', a.hair || '', a.acc || '', a.skin, a.hcol].join('.');
  }
  function svg(k, shirt){
    const a = parse(k), acc = ACC_SHAPES[a.acc], hw = !!(acc && acc.headwear);
    const d = {skin:a.skin, hair:a.hair, hc:HAIR_COLORS[a.hcol][0]};
    let body = a.char === 'robot' ? robot() : a.char === 'gobi' ? gobi(d, hw) : human(d, hw);
    if (hw) body = body.replace(/<g data-layer="(?:hair-top|bun|antenna)" data-headwear-hide="true">[^]*?<\/g>/g, '');
    if (a.acc === 'couronne') body = body.replace(/<g data-layer="(?:bun|antenna)" data-headwear-hide="true">[^]*?<\/g>/g, '');
    if (acc){
      const fit = FIT[a.char === 'humain' ? (a.hair || 'short') : a.char], [sx, sy, x, y] = fit[a.acc] || fit.head;
      body += G('accessory', `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${acc.shapes}</g>`, `data-accessory="${a.acc}"`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320" color="${shirt}">${body}</svg>`;
  }
  const cache = new Map();
  function src(k, lv){
    const shirt = SHIRTS[Math.max(0, Math.min(6, lv | 0))], id = k + '|' + shirt;
    if (!cache.has(id)) cache.set(id, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(k, shirt)));
    return cache.get(id);
  }
  return {CHARS, HAIRS, SKINS, HAIR_COLORS, ACCS, SHIRTS, hairOk, fitHair, parse, key, svg, src};
})();
const avatarSrc = (key, lv) => AvatarKit.src(key, lv);
