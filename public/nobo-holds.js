/* Nobbo : formes de prises originales, une silhouette stable par couleur. */
'use strict';
const HOLD_COLORS = ['jaune','vert','bleu','violet','rouge','blanc','noir'];
const holdPath = lv => 'assets/holds/' + HOLD_COLORS[lv] + '.svg';
function hold(lv, size='mini'){
  if (!Number.isInteger(lv) || !HOLD_COLORS[lv]) return '';
  const kind = ['mini','bloc','picker','hero'].includes(size) ? size : 'mini';
  return `<img class="climb-hold hold-${kind}" data-hold="${HOLD_COLORS[lv]}" src="${holdPath(lv)}" width="48" height="48" alt="" draggable="false">`;
}
const holdImages = new Map();
async function prepareHoldImages(){
  await Promise.all(HOLD_COLORS.map(async (_,lv) => {
    if (holdImages.has(lv)) return;
    const img = new Image(); img.src = holdPath(lv); await img.decode(); holdImages.set(lv,img);
  }));
}
function drawHold(c, lv, x, y, size){
  const img = holdImages.get(lv); if (img) c.drawImage(img,x,y,size,size);
}
