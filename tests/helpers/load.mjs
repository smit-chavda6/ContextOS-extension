// Loads extension scripts into Node VM contexts with stubbed browser APIs,
// mirroring how Chrome loads them (shared global scope per context).
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import vm from 'vm';
import { createStorage, createSecureStoreSource } from './chrome-stub.mjs';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const readSource = (path) => readFileSync(ROOT + path.replace(/^\//, ''), 'utf8');

const quietConsole = { ...console, warn() {}, error() {} };

// Plain JSON copy, so assertions don't trip over cross-realm prototypes
export const plain = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

export function jsonResponse(body, status = 200) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
}

// OpenAI-style chat completion response body
export function chatResponse(content, usage = { prompt_tokens: 10, completion_tokens: 5 }) {
  return jsonResponse({ choices: [{ message: { content } }], usage });
}

// Sets the active provider and its saved config (keys live in the secure store)
export async function configureProvider(bg, provider, config) {
  await bg.storage.local.set({ contextos_active_provider: provider });
  const keys = bg.secure.get('provider_keys') || {};
  bg.secure.set('provider_keys', { ...keys, [provider]: config });
}

export function loadBackground({ storage = createStorage(), fetch = async () => jsonResponse({}, 500) } = {}) {
  let listener;
  const ctx = {
    console: quietConsole, crypto, AbortSignal, setTimeout, clearTimeout, structuredClone, Response, URL,
    fetch: (...args) => ctx.__fetch(...args),
    __fetch: fetch,
    chrome: {
      runtime: {
        onMessage: { addListener(fn) { listener = fn; } },
        onInstalled: { addListener() {} },
        onStartup: { addListener() {} }
      },
      storage: { local: storage.local, onChanged: storage.onChanged }
    }
  };
  ctx.importScripts = (...paths) => paths.forEach((p) => {
    const src = p === '/utils/secure-store.js' ? createSecureStoreSource() : readSource(p);
    vm.runInContext(src, ctx, { filename: p });
  });
  vm.createContext(ctx);
  vm.runInContext(readSource('background/background.js'), ctx, { filename: 'background.js' });

  const send = (msg) => new Promise((resolve) => {
    const keepOpen = listener(msg, {}, (r) => resolve(plain(r)));
    if (keepOpen !== true) resolve(undefined);
  });
  return {
    ctx,
    storage,
    send,
    setFetch(fn) { ctx.__fetch = fn; },
    secure: ctx.__secure,
    get: (expr) => plain(vm.runInContext(expr, ctx)),
    raw: (expr) => vm.runInContext(expr, ctx)
  };
}

// Content scripts in manifest order, with the page/DOM pieces they touch
// at load time stubbed out.
export function loadContentScripts({ href, cookie = '', fetch, domMessages = [], storage = createStorage() }) {
  let listener;
  const manifest = JSON.parse(readSource('manifest.json'));
  const files = manifest.content_scripts.find((cs) => cs.js.some((f) => f.endsWith('content.js'))).js;
  const document = {
    readyState: 'loading', cookie, title: 'My Chat - Claude',
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
    addEventListener() {}, createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} })
  };
  const window = { location: new URL(href), addEventListener() {}, postMessage() {}, getSelection: () => null };
  const ctx = {
    console: quietConsole, AbortSignal, AbortController, URL, Response, setTimeout, clearTimeout, setInterval: () => 0, structuredClone,
    document, window, sessionStorage: { getItem: () => null, setItem() {} },
    fetch: (...args) => fetch(...args),
    chrome: {
      runtime: { id: 'test', getURL: (p) => '/' + p, onMessage: { addListener(fn) { listener = fn; } }, sendMessage() {} },
      storage: { local: storage.local, onChanged: storage.onChanged }
    }
  };
  vm.createContext(ctx);
  for (const file of files) vm.runInContext(readSource(file), ctx, { filename: file });
  // Replace the DOM extractors with fixed output after loading
  for (const name of ['extractClaude', 'extractChatGPT', 'extractGemini', 'extractDeepSeek']) {
    vm.runInContext(`${name} = () => (${JSON.stringify(domMessages)});`, ctx);
  }
  const send = (msg) => new Promise((resolve) => listener(msg, {}, (r) => resolve(plain(r))));
  return { ctx, send, get: (expr) => JSON.parse(JSON.stringify(vm.runInContext(expr, ctx))) };
}

// Classic scripts that only define functions (utils/*), loaded together
export function loadScripts(files, globals = {}) {
  const ctx = { console: quietConsole, structuredClone, URL, ...globals };
  vm.createContext(ctx);
  for (const file of files) vm.runInContext(readSource(file), ctx, { filename: file });
  return { ctx, get: (expr) => JSON.parse(JSON.stringify(vm.runInContext(expr, ctx))) };
}
