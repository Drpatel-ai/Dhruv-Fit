// Storage layer. IndexedDB adapter behind a small interface so a Supabase adapter can replace it later
// without touching the UI: put(store, obj), get(store, id), all(store), del(store, id), clear().
// Data persists across refresh/close. No mock data is ever inserted.

const DB_NAME = 'myfit-ai';
const DB_VERSION = 1;
export const STORES = ['profile', 'weights', 'foodlogs', 'customfoods', 'recipes', 'water', 'activity', 'settings'];

let dbp;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const st = t.objectStore(store);
    let result;
    Promise.resolve(fn(st)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}
const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export const db = {
  put: (store, obj) => tx(store, 'readwrite', (s) => wrap(s.put(obj))).then(() => obj),
  get: (store, id) => tx(store, 'readonly', (s) => wrap(s.get(id))),
  all: (store) => tx(store, 'readonly', (s) => wrap(s.getAll())),
  del: (store, id) => tx(store, 'readwrite', (s) => wrap(s.delete(id))),
  async clearAll() {
    for (const s of STORES) await tx(s, 'readwrite', (st) => wrap(st.clear()));
  },
  async exportAll() {
    const out = { app: 'MyFit AI', exportedAt: new Date().toISOString(), version: DB_VERSION };
    for (const s of STORES) out[s] = await this.all(s);
    return out;
  },
  async importAll(data) {
    for (const s of STORES) {
      if (Array.isArray(data[s])) for (const o of data[s]) if (o && o.id) await this.put(s, o);
    }
  }
};

export async function requestPersistence() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* ignore */ }
  return false;
}
