// In-memory stand-ins for the chrome.* APIs the extension uses. Storage
// callbacks fire asynchronously (with a small delay) so read-modify-write
// races in the code under test actually surface.

export function createStorage(initial = {}, { delayMs = 2 } = {}) {
  const data = structuredClone(initial);
  const listeners = [];
  const clone = (v) => (v === undefined ? v : structuredClone(v));
  const later = (fn) => new Promise((resolve) => setTimeout(() => resolve(fn()), delayMs));

  const local = {
    get(keys, cb) {
      const list = keys == null ? Object.keys(data) : typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
      const p = later(() => {
        const out = {};
        list.forEach((k) => { if (k in data) out[k] = clone(data[k]); });
        return out;
      });
      if (cb) p.then(cb);
      return p;
    },
    set(obj, cb) {
      const p = later(() => {
        const changes = {};
        for (const [k, v] of Object.entries(obj)) {
          changes[k] = { oldValue: data[k], newValue: clone(v) };
          data[k] = clone(v);
        }
        listeners.forEach((fn) => fn(changes, 'local'));
      });
      if (cb) p.then(cb);
      return p;
    },
    remove(keys, cb) {
      const p = later(() => { [].concat(keys).forEach((k) => delete data[k]); });
      if (cb) p.then(cb);
      return p;
    }
  };
  return { data, local, onChanged: { addListener: (fn) => listeners.push(fn) } };
}

// Map-backed replacement for utils/secure-store.js (IndexedDB isn't
// available in Node). Exposes the same global functions.
export function createSecureStoreSource() {
  return `
    const __secure = new Map();
    async function secureGet(key) { return __secure.has(key) ? structuredClone(__secure.get(key)) : undefined; }
    async function secureSet(key, value) { __secure.set(key, structuredClone(value)); }
    async function secureDelete(key) { __secure.delete(key); }
    async function secureGetByPrefix(prefix) {
      const out = {};
      for (const [k, v] of __secure) if (k.startsWith(prefix)) out[k] = structuredClone(v);
      return out;
    }
    globalThis.__secure = __secure;
  `;
}
