// Shared setup for the browser tests: a static server rooted at the repo and
// a headless Chrome driven over the DevTools protocol.
import { spawn } from 'child_process';
import { createServer } from 'http';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { extname, join } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const PORT = 8765;
const DEBUG_PORT = 9333;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium'
  ];
  return candidates.find((p) => p && existsSync(p));
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };

function contentScripts() {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  return manifest.content_scripts.find((cs) => cs.js.some((f) => f.endsWith('content.js'))).js;
}

// /harness.html: widget harness with the manifest's content scripts.
// /popup/popup.html: the real popup with the chrome.* stub loaded first.
export function startServer() {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let html = null;
    if (path === '/harness.html') {
      html = readFileSync(join(ROOT, 'tests/browser/harness.html'), 'utf8')
        .replace('<!--CONTENT_SCRIPTS-->', contentScripts().map((s) => `<script src="/${s}"></script>`).join('\n'));
    } else if (path === '/popup/popup.html') {
      html = readFileSync(join(ROOT, 'popup/popup.html'), 'utf8')
        .replace('<head>', '<head>\n  <script src="/tests/browser/popup-stub.js"></script>');
    }
    if (html !== null) {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(html);
    }
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

export async function launch(chromePath, { width = 1200, height = 800 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'contextos-chrome-'));
  const args = ['--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`, 'about:blank'];
  if (process.env.CI) args.push('--no-sandbox');
  const chrome = spawn(chromePath, args, { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json()).find((t) => t.type === 'page'); } catch {}
    if (!page) await sleep(250);
  }
  if (!page) throw new Error('Chrome did not start');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(`${expr}\n${r.result.exceptionDetails.exception?.description}`);
    return r.result.result.value;
  };
  const click = async (x, y) => {
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  };
  const key = async (k) => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: k === 'Escape' ? 27 : 0 });
  };
  const center = (js) => evaluate(`(() => { const el = ${js}; if (!el) throw new Error('not found: ${js.replace(/'/g, '')}'); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const clickEl = async (js) => click(...(await center(js)));
  const navigate = async (url, settleMs = 2000) => {
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}${url}` });
    await sleep(settleMs);
  };

  // Saved only when SCREENSHOT_DIR is set (for eyeballing layout changes)
  const screenshot = async (name) => {
    if (!process.env.SCREENSHOT_DIR) return;
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(process.env.SCREENSHOT_DIR, name), Buffer.from(r.result.data, 'base64'));
  };

  await send('Runtime.enable');
  await send('Page.enable');

  const close = async () => {
    ws.close();
    chrome.kill();
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  };
  return { send, evaluate, click, clickEl, key, center, navigate, screenshot, errors, close };
}

// Runs `body(check, browser)`, prints results, sets the exit code.
export async function runBrowserTest(body, options) {
  const chromePath = findChrome();
  if (!chromePath) {
    console.log('SKIP: Chrome not found (set CHROME_PATH)');
    return;
  }
  const server = await startServer();
  const browser = await launch(chromePath, options);
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
  try {
    await body(check, browser);
    check('no page errors', browser.errors.length === 0, browser.errors.join(' | '));
  } catch (e) {
    check('test run', false, e.stack);
  } finally {
    await browser.close();
    server.close();
  }
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (failed) process.exitCode = 1;
}
