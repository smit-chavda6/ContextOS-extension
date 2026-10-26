// Loads the unpacked extension into headless Chrome the way "Load unpacked"
// does (DevTools Extensions.loadUnpacked), then checks the service worker
// and the real popup page run without errors. Catches manifest/encoding
// problems that only Chrome's extension loader reports.
import { spawn } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { ROOT, findChrome, sleep } from './cdp.mjs';

// DevTools protocol over --remote-debugging-pipe (fd 3 in, fd 4 out,
// NUL-terminated JSON), required for Extensions.loadUnpacked.
function connectPipe(chrome) {
  let id = 0;
  let buffer = '';
  const pending = new Map();
  const listeners = [];
  chrome.stdio[4].on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let end;
    while ((end = buffer.indexOf('\0')) !== -1) {
      const msg = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      listeners.forEach((fn) => fn(msg));
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve) => {
    const i = ++id;
    pending.set(i, resolve);
    chrome.stdio[3].write(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  return { send, onEvent: (fn) => listeners.push(fn) };
}

async function main() {
  const chromePath = findChrome();
  if (!chromePath) {
    console.log('SKIP: Chrome not found (set CHROME_PATH)');
    return;
  }
  const profile = mkdtempSync(join(tmpdir(), 'contextos-ext-'));
  const args = ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profile}`, 'about:blank'];
  if (process.env.CI) args.push('--no-sandbox');
  const chrome = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const { send, onEvent } = connectPipe(chrome);

  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
  const evaluate = async (sessionId, expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description } : { value: r.result?.result?.value };
  };

  try {
    await sleep(1000);
    const loaded = await send('Extensions.loadUnpacked', { path: ROOT.replace(/[\\/]$/, '') });
    check('Chrome accepts the unpacked extension', loaded.result?.id, loaded.error?.message || '');
    const extId = loaded.result?.id;

    if (extId) {
      let worker;
      for (let i = 0; i < 40 && !worker; i++) {
        await sleep(250);
        const { result } = await send('Target.getTargets');
        worker = result.targetInfos.find((t) => t.type === 'service_worker' && t.url === `chrome-extension://${extId}/background/background.js`);
      }
      check('service worker starts', worker);

      if (worker) {
        const { result: { sessionId } } = await send('Target.attachToTarget', { targetId: worker.targetId, flatten: true });
        const version = await evaluate(sessionId, 'chrome.runtime.getManifest().version');
        check('manifest readable from the worker', version.value, version.value || version.error);
        const store = await evaluate(sessionId, `storageReady.then(() => secureGet('provider_keys')).then(v => v === undefined ? 'empty' : 'set')`);
        check('worker scripts loaded (secure store usable)', store.value === 'empty', store.value || store.error);
      }

      // Open the real popup page in a tab and watch for script errors
      const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
      const { result: { sessionId: pageSession } } = await send('Target.attachToTarget', { targetId, flatten: true });
      const errors = [];
      onEvent((msg) => {
        if (msg.sessionId === pageSession && msg.method === 'Runtime.exceptionThrown') {
          errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
        }
      });
      await send('Runtime.enable', {}, pageSession);
      await send('Page.navigate', { url: `chrome-extension://${extId}/popup/popup.html` }, pageSession);
      await sleep(2000);
      const rendered = await evaluate(pageSession, `document.querySelectorAll('#widget-platforms input').length`);
      check('popup page runs', rendered.value === 4, String(rendered.value ?? rendered.error));
      const settings = await evaluate(pageSession, `!document.getElementById('settings-edit-view').classList.contains('hidden')`);
      check('fresh install opens settings (no key yet)', settings.value === true);
      check('no popup errors', errors.length === 0, errors.join(' | '));
    }
  } catch (e) {
    check('test run', false, e.stack);
  } finally {
    chrome.kill();
    await sleep(500);
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }

  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (failed) process.exitCode = 1;
}

main();
