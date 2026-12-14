/* Nobbo · grand stockage du téléphone (IndexedDB), en plus du petit (localStorage, ~5 Mo sur iPhone).
   - Les données (séances, profils…) sont écrites aux deux endroits ; un compteur dit laquelle est la plus récente. Si le petit
     stockage est plein (ou effacé), le grand garde tout et l'appli le reprend au lancement (stateReady).
   - Les photos (projets, photos de profil) vivent dans le grand stockage seulement (« boîtes »), déménagées une fois du petit.
   - Tant que la comparaison du lancement n'est pas faite, rien n'est écrit dans le grand stockage, et la synchro attend :
     un état vide ou ancien ne peut jamais remplacer le bon. Sans IndexedDB (navigateur privé…), tout reste comme avant. */
'use strict';
const NoboStore = (() => {
  const DB = 'nobo', OS = 'kv';
  let db = null, opening = null;
  function open(){
    if (db) return Promise.resolve(db);
    if (opening) return opening;
    opening = new Promise(res => {
      try {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(OS);
        r.onsuccess = () => { db = r.result; db.onversionchange = () => { db.close(); db = null; }; res(db); };
        r.onerror = r.onblocked = () => res(null);
      } catch(e){ res(null); }
    });
    return opening;
  }
  const tx = (mode, fn) => open().then(d => d && new Promise(res => {
    try { const t = d.transaction(OS, mode), st = t.objectStore(OS), q = fn(st); t.oncomplete = () => res(q ? q.result : true); t.onerror = t.onabort = () => res(mode === 'readonly' ? undefined : false); }
    catch(e){ res(mode === 'readonly' ? undefined : false); }
  })).then(v => v === null ? undefined : v);
  const get = k => tx('readonly', st => st.get(k));
  const set = (k, v) => tx('readwrite', st => { st.put(v, k); }).then(ok => !!ok);
  const del = k => tx('readwrite', st => { st.delete(k); }).then(ok => !!ok);
  const wipe = () => tx('readwrite', st => { st.clear(); }).then(ok => !!ok);
  const available = () => open().then(d => !!d);

  /* ---------- Données de l'appli : double écriture, la plus récente gagne au lancement ---------- */
  let SKEY = null, n = 0, ready = false, pending = null, lsFull = false, resolveReady;
  const stateReady = new Promise(r => { resolveReady = r; });
  // Au lancement (base.js) : compare le petit stockage (compteur nLs) et le grand ; renvoie la version du grand si elle est plus
  // récente (petit stockage plein ou effacé), sinon null. La 1re fois, copie l'état actuel dans le grand.
  function reconcile(key, current){
    SKEY = key;
    let nLs = 0, lsHas = false; try { nLs = +localStorage.getItem(key + '.n') || 0; lsHas = localStorage.getItem(key) !== null; } catch(e){}
    n = nLs;
    get(key).then(async rec => {
      let fresh = null;
      // Le grand gagne s'il est plus récent, ou si le petit n'a plus rien (effacé) : quel que soit son numéro
      if (rec && rec.s && (rec.n > nLs || !lsHas)){ fresh = rec.s; n = Math.max(rec.n, nLs); }
      else if (!rec || !rec.s){
        // 1re fois : copie de l'état actuel, numérotée (au moins 1) dans les deux stockages
        if (lsHas && current && current.profiles){ n = Math.max(nLs, 1); if (await set(key, {n, s:current, at:Date.now()})){ try { localStorage.setItem(key + '.n', String(n)); } catch(e){} } }
      }
      else n = Math.max(n, rec.n);
      ready = true;
      // Enregistrement demandé pendant la comparaison : gardé seulement s'il partait du bon état
      if (pending && !fresh){ const p = pending; pending = null; saveState(p); } else pending = null;
      resolveReady(fresh);
    }).catch(() => { ready = true; resolveReady(null); });
  }
  function saveState(s){
    n++;
    try { localStorage.setItem(SKEY, JSON.stringify(s)); localStorage.setItem(SKEY + '.n', String(n)); lsFull = false; }
    catch(e){ lsFull = true; }
    if (!ready){ pending = s; return true; }
    big = s;
    // Petit stockage plein : le grand est la seule copie, écrite tout de suite
    if (lsFull){ clearTimeout(bigTimer); bigTimer = null; writeBig(); return true; }
    // Sinon au plus une écriture toutes les 2 s (la première tout de suite) : WebKit compte chaque écriture dans la place utilisée
    // jusqu'au prochain lancement de l'appli (Réglages → Mes données gonflait à chaque réglage touché), et le petit stockage a
    // déjà tout. Le départ de l'appli écrit ce qui attend.
    if (!bigTimer) bigTimer = setTimeout(writeBig, Math.max(0, bigAt + 2000 - Date.now()));
    return true;
  }
  let big = null, bigTimer = null, bigAt = 0;
  function writeBig(){
    bigTimer = null; bigAt = Date.now();
    // Copie figée (l'objet continue de changer pendant l'écriture)
    let copy; try { copy = JSON.parse(JSON.stringify(big)); } catch(e){ return; }
    set(SKEY, {n, s:copy, at:Date.now()}).then(ok => { if (!ok && lsFull && typeof toast === 'function') toast('⚠️ Mémoire du téléphone pleine : tes dernières actions ne sont peut-être pas enregistrées'); });
  }
  const flushBig = () => { if (bigTimer){ clearTimeout(bigTimer); writeBig(); } };
  addEventListener('pagehide', flushBig);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushBig(); });

  /* ---------- Boîtes : un objet (photos…) en mémoire, enregistré dans le grand stockage ---------- */
  // legacy = son ancienne clé du petit stockage : lue au lancement, recopiée dans le grand, vérifiée, puis effacée.
  function box(key, legacy, onLoad){
    const b = {data:{}, ready:false};
    let old = null; try { old = JSON.parse(localStorage.getItem(legacy) || 'null'); } catch(e){}
    if (old && typeof old === 'object') b.data = old;
    let again = false, idb = true;
    const write = () => {
      if (!idb){ try { localStorage.setItem(legacy, JSON.stringify(b.data)); } catch(e){ if (typeof toast === 'function') toast('⚠️ Mémoire pleine : supprime des photos de projets'); } return Promise.resolve(); }
      return set(key, b.data).then(ok => { if (!ok && typeof toast === 'function') toast('⚠️ Mémoire du téléphone pleine : la photo n\'est pas enregistrée'); });
    };
    b.loaded = (async () => {
      idb = await available();
      if (!idb){ b.ready = true; return; }
      const saved = await get(key);
      if (saved && typeof saved === 'object') b.data = old ? {...old, ...saved} : saved;
      b.ready = true;
      // L'appli pointe tout de suite sur les données lues (avant le déménagement : une photo enregistrée entre-temps s'y ajoute)
      if (onLoad) onLoad(b);
      // Déménagement : recopie, relecture, puis effacement de l'ancienne place
      if (old){ await set(key, b.data); const back = await get(key); if (back && Object.keys(back).length >= Object.keys(b.data).length){ try { localStorage.removeItem(legacy); } catch(e){} } }
      if (again){ again = false; await write(); }
    })();
    b.save = () => { if (!b.ready){ again = true; return Promise.resolve(); } return write(); };
    return b;
  }

  // Déménage une valeur du petit stockage vers le grand (archive), vérifiée avant effacement
  async function archive(legacy, key){
    let v = null; try { v = localStorage.getItem(legacy); } catch(e){}
    if (!v || !(await available())) return false;
    if (!(await set(key, v)) || (await get(key)) !== v) return false;
    try { localStorage.removeItem(legacy); } catch(e){}
    return true;
  }
  // Stockage persistant (iOS ne fait pas le ménage dedans) et place utilisée
  const persist = () => navigator.storage && navigator.storage.persist ? navigator.storage.persist().catch(() => false) : Promise.resolve(false);
  const estimate = () => navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(() => null) : Promise.resolve(null);
  const lsUsed = () => { let t = 0; try { for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); t += (k.length + (localStorage.getItem(k) || '').length)*2; } } catch(e){} return t; };
  return {get, set, del, wipe, available, reconcile, saveState, stateReady, box, archive, persist, estimate, lsUsed, lsFull:() => lsFull, isReady:() => ready};
})();
