// Camada única de saves. Leitura síncrona a partir de um cache em memória; a gravação vai em segundo plano para:
//   - arquivos no computador (app Tauri), ou
//   - IndexedDB (site e IronState.html), ou
//   - localStorage, se nada disso existir.
// Saves antigos do localStorage são copiados na primeira abertura.
// O cache de fotos (ironstate.img.*) não é save: fica no localStorage, e seus nomes com espaços nem viram arquivo.
const MINE = k => /^ironstate/i.test(k) && !/^ironstate\.img\./i.test(k);

const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open('ironstate', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const done = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

async function idbBackend() {
  const db = await idb(), st = mode => db.transaction('kv', mode).objectStore('kv');
  return {
    kind: 'indexeddb',
    async all() { const [k, v] = await Promise.all([done(st('readonly').getAllKeys()), done(st('readonly').getAll())]); return k.map((x, i) => [x, v[i]]); },
    set: (k, v) => done(st('readwrite').put(v, k)),
    del: k => done(st('readwrite').delete(k)),
  };
}

function tauriBackend(invoke) {
  return {
    kind: 'arquivos',
    all: () => invoke('save_list'),
    set: (key, value) => invoke('save_write', { key, value }),
    del: key => invoke('save_delete', { key }),
  };
}

export async function createStorage() {
  const legacy = (() => { try { return window.localStorage; } catch { return null; } })();
  let back = null;
  try {
    const invoke = window.__TAURI__?.core?.invoke;
    back = invoke ? tauriBackend(invoke) : await idbBackend();
  } catch (e) { console.warn('armazenamento avançado indisponível', e); }
  if (!back) return legacy;
  const cache = new Map();
  try { for (const [k, v] of await back.all()) cache.set(k, v); } catch (e) { console.warn('falha ao ler saves', e); return legacy; }
  let chain = Promise.resolve(), onError = null;
  const queue = job => { chain = chain.then(job).catch(e => { console.warn('falha ao gravar', e); onError?.(e); }); };
  for (let i = 0; legacy && i < legacy.length; i++) {
    const k = legacy.key(i);
    if (k && MINE(k) && !cache.has(k)) { const v = legacy.getItem(k); cache.set(k, v); queue(() => back.set(k, v)); }
  }
  return {
    kind: back.kind,
    getItem: k => cache.has(k) ? cache.get(k) : null,
    setItem(k, v) { v = String(v); cache.set(k, v); queue(() => back.set(k, v)); },
    removeItem(k) { cache.delete(k); queue(() => back.del(k)); try { legacy?.removeItem(k); } catch {} },
    flush: () => chain,
    set onError(f) { onError = f; },
  };
}
