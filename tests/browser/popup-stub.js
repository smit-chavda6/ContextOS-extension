// chrome.* stub for loading popup/popup.html in a plain browser tab. The
// test reads window.__sent / window.__downloads / window.__store to check
// what the popup did.
(function () {
  const DAY = 864e5;
  const store = {
    contextos_theme: 'dark',
    contextos_active_provider: 'openai',
    contextos_capsules: [
      { id: 'fresh', createdAt: Date.now() - DAY, updatedAt: Date.now() - DAY, platform: 'claude', sourceUrl: 'https://claude.ai/chat/abc', projectName: 'Fresh Project', summary: 'A fresh summary', techStack: ['Rust'], goals: ['Ship it'], decisions: ['Use Tokio'], constraints: [], avoidList: [], openQuestions: ['Which DB?'], codeVault: [] },
      { id: 'stale', createdAt: Date.now() - 45 * DAY, platform: 'chatgpt', sourceUrl: 'https://chatgpt.com/c/old', projectName: 'Stale Project', summary: '', techStack: ['Go'], goals: ['Old goal'], decisions: [], constraints: [], avoidList: [], openQuestions: [], codeVault: [] }
    ]
  };
  const listeners = [];
  window.__store = store;
  window.__sent = [];
  window.__downloads = [];
  window.__tabMessages = [];

  const reply = (msg) => {
    switch (msg.action) {
      case 'getSettings': return { success: true, activeProvider: 'openai', providerKeys: { openai: { apiKey: 'sk-test' } }, draft: null };
      case 'searchCapsules': return { success: true, results: [{ id: 'stale', score: 0.9 }], semantic: false };
      case 'extractContext': return { success: true, data: { projectName: 'Fresh Project v2', techStack: ['Rust'], goals: ['a'], decisions: [], summary: 's' }, usage: { inputTokens: 5000, outputTokens: 700, requests: 2 } };
      case 'saveCapsule': return { success: true, capsule: { id: msg.capsule.replaceId || 'new' } };
      case 'importCapsules': return { success: true, imported: 2, skipped: 1 };
      default: return { success: true };
    }
  };

  const get = (keys, cb) => {
    const out = {};
    [].concat(keys).forEach(k => { if (k in store) out[k] = structuredClone(store[k]); });
    const p = Promise.resolve(out);
    if (cb) p.then(cb);
    return p;
  };
  const set = (obj, cb) => {
    const changes = {};
    for (const [k, v] of Object.entries(obj)) { changes[k] = { oldValue: store[k], newValue: v }; store[k] = structuredClone(v); }
    listeners.forEach(fn => fn(changes, 'local'));
    const p = Promise.resolve();
    if (cb) p.then(cb);
    return p;
  };

  window.chrome = {
    runtime: {
      id: 'test',
      lastError: null,
      getURL: p => '/' + p,
      getManifest: () => ({ content_scripts: [{ js: ['content/content.js'] }] }),
      sendMessage: (msg, cb) => { window.__sent.push(msg); setTimeout(() => cb && cb(reply(msg)), 50); },
      onMessage: { addListener() {} }
    },
    storage: { local: { get, set, remove: (k, cb) => { [].concat(k).forEach(x => delete store[x]); cb && cb(); } }, onChanged: { addListener: fn => listeners.push(fn) } },
    tabs: {
      query: async () => [{ id: 7, url: 'https://claude.ai/chat/abc?ref=x' }],
      get: async (id) => ({ id, status: 'complete', url: 'https://claude.ai/chat/abc?ref=x' }),
      sendMessage: async (tabId, msg) => {
        window.__tabMessages.push(msg);
        if (msg.action === 'extractChat') return { platform: 'claude', chatTitle: 'Chat', url: 'https://claude.ai/chat/abc', messages: [{ role: 'user', content: 'hello hello' }] };
        return { success: true };
      },
      create: () => {}
    },
    scripting: { executeScript: async () => {} },
    downloads: { download: (opts) => window.__downloads.push(opts) }
  };
  window.close = () => { window.__closed = true; };
})();
