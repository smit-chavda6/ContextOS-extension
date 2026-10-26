// Key-value store in the extension origin's IndexedDB. Unlike
// chrome.storage.local, content scripts can't reach it (their IndexedDB is
// the web page's), so API keys and embeddings are kept here. Used by the
// background service worker only.
const SECURE_DB_NAME = 'contextos';
const SECURE_STORE_NAME = 'kv';
let secureDbPromise = null;

function openSecureDb() {
  if (!secureDbPromise) {
    secureDbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(SECURE_DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(SECURE_STORE_NAME);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return secureDbPromise;
}

// Runs `fn(store)` in one transaction; resolves with the value `fn` returns
// (unwrapping IDBRequest results) once the transaction commits.
async function secureTransaction(mode, fn) {
  const db = await openSecureDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SECURE_STORE_NAME, mode);
    const out = fn(tx.objectStore(SECURE_STORE_NAME));
    tx.oncomplete = () => resolve(typeof out === 'function' ? out() : out instanceof IDBRequest ? out.result : out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function secureGet(key) {
  return secureTransaction('readonly', store => store.get(key));
}

function secureSet(key, value) {
  return secureTransaction('readwrite', store => { store.put(value, key); });
}

function secureDelete(key) {
  return secureTransaction('readwrite', store => { store.delete(key); });
}

// Returns { key: value } for every key starting with `prefix`.
function secureGetByPrefix(prefix) {
  return secureTransaction('readonly', store => {
    const range = IDBKeyRange.bound(prefix, prefix + '\uFFFF');
    const keys = store.getAllKeys(range);
    const values = store.getAll(range);
    return () => Object.fromEntries(keys.result.map((k, i) => [k, values.result[i]]));
  });
}
