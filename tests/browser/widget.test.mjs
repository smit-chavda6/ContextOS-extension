// Drives headless Chrome against a local page that loads the real content
// scripts (stubbed chrome.* APIs) under hostile host-page CSS. Run with
// `npm run test:browser`; set CHROME_PATH if Chrome isn't in a standard
// location.
import { runBrowserTest, sleep } from './cdp.mjs';

const R = `document.getElementById('contextos-root').shadowRoot`;
const MENU = `${R}.querySelector('#contextos-floating-ui > div')`;
const button = (text) => `[...${MENU}.querySelectorAll('button')].find(b => b.innerText.toUpperCase().includes(${JSON.stringify(text.toUpperCase())}))`;

await runBrowserTest(async (check, { evaluate, click, key, center, navigate }) => {
    await navigate('/harness.html', 2500);

    // utils/secure-store.js against real IndexedDB
    await evaluate(`new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = '/utils/secure-store.js'; s.onload = resolve; s.onerror = reject; document.head.appendChild(s); })`);
    const store = await evaluate(`(async () => {
      await secureSet('provider_keys', { openai: { apiKey: 'k' } });
      await secureSet('embedding:a', { model: 'm', vector: [1, 2] });
      await secureSet('embedding:b', { model: 'm', vector: [3] });
      await secureSet('other', 1);
      const keys = await secureGet('provider_keys');
      const byPrefix = await secureGetByPrefix('embedding:');
      await secureDelete('embedding:a');
      const afterDelete = await secureGetByPrefix('embedding:');
      const missing = await secureGet('nope');
      return { keys, byPrefix, afterDelete, missing: missing === undefined };
    })()`);
    check('secure store get/set', store.keys?.openai?.apiKey === 'k');
    check('secure store prefix scan', JSON.stringify(Object.keys(store.byPrefix).sort()) === '["embedding:a","embedding:b"]', JSON.stringify(store.byPrefix));
    check('secure store delete', JSON.stringify(Object.keys(store.afterDelete)) === '["embedding:b"]');
    check('secure store missing key is undefined', store.missing);


    check('widget mounted in shadow root', await evaluate(`!!${R}?.getElementById('contextos-floating-ui') && !document.querySelector('#contextos-floating-ui')`));
    check('no widget styles leaked into document', await evaluate(`!document.getElementById('contextos-styles')`));
    const btnBg = await evaluate(`getComputedStyle(${R}.querySelector('button')).backgroundColor`);
    check('host page button CSS does not reach widget', btnBg !== 'rgb(255, 0, 0)', btnBg);
    await evaluate('document.fonts.ready');
    await sleep(500);
    check('bundled fonts loaded', await evaluate(`document.fonts.check("12px 'ContextOS Inter'") && document.fonts.check("15px 'ContextOS Playfair'")`));
    check('logo set on first render', await evaluate(`${R}.getElementById('contextos-floating-logo').naturalWidth > 0`));
    check('token ring rendered', await evaluate(`${R}.getElementById('contextos-progress-ring-fill').getAttribute('stroke-dashoffset') !== '147.65'`));
    check('toggle has accessible name', await evaluate(`${R}.querySelector('#contextos-floating-toggle-wrapper button').getAttribute('aria-label') === 'ContextOS'`));

    const toggle = await center(`${R}.querySelector('#contextos-floating-toggle-wrapper button')`);
    await click(...toggle);
    await sleep(400);
    check('menu opens on toggle click', await evaluate(`${MENU}.style.display === 'block'`));
    check('toggle reports expanded state', await evaluate(`${R}.querySelector('#contextos-floating-toggle-wrapper button').getAttribute('aria-expanded') === 'true'`));
    check('inject tab lists all capsules', await evaluate(`${MENU}.innerText.includes('Alpha Project') && ${MENU}.innerText.toUpperCase().includes('OUTDATED')`));

    // Injecting from the menu shows progress on the clicked item
    await evaluate(`(() => { const o = chrome.storage.local.get; window.__origGet = o; chrome.storage.local.get = (k, cb) => { const p = new Promise(r => setTimeout(() => o(k, r), 500)); if (cb) p.then(cb); return p; }; })()`);
    await click(...(await center(`[...${MENU}.querySelectorAll('button')].find(b => b.innerText.includes('Alpha Project'))`)));
    await sleep(200);
    check('menu inject shows progress on the item', await evaluate(`(() => {
      const item = [...${MENU}.querySelectorAll('button[data-capsule]')].find(b => b.getAttribute('aria-busy') === 'true');
      const others = [...${MENU}.querySelectorAll('button[data-capsule]')].filter(b => b !== item);
      return !!item && item.textContent.includes('Injecting') && others.every(b => b.disabled);
    })()`));
    await sleep(600);
    check('menu inject shows success', await evaluate(`[...${MENU}.querySelectorAll('button[data-capsule]')].some(b => b.textContent.includes('Injected into the chat box'))`));
    await sleep(1000);
    check('menu closes after inject and the list is restored', await evaluate(`${MENU}.style.display === 'none' && [...${MENU}.querySelectorAll('button[data-capsule]')].every(b => !b.disabled)`));
    await evaluate(`chrome.storage.local.get = window.__origGet`);
    await click(...toggle);
    await sleep(300);

    // Escape closes the menu
    await key('Escape');
    await sleep(200);
    check('Escape closes menu', await evaluate(`${MENU}.style.display === 'none'`));
    await click(...toggle);
    await sleep(300);

    await click(...(await center(`[...${MENU}.querySelectorAll('[role=tab]')].find(b => b.innerText.toUpperCase().includes('EXTRACT'))`)));
    await sleep(400);
    check('clicking inside menu keeps it open', await evaluate(`${MENU}.style.display === 'block' && ${MENU}.innerText.toUpperCase().includes('EXTRACT STANDARD')`));

    await click(...(await center(button('Extract Standard'))));
    await sleep(150);
    const spinnerAnim = await evaluate(`(() => { const s = [...${MENU}.querySelectorAll('div')].find(d => d.style.animation.includes('contextos-spin')); return s ? getComputedStyle(s).animationName : null; })()`);
    check('spinner keyframes resolve inside shadow root', spinnerAnim === 'contextos-spin', String(spinnerAnim));
    await sleep(800);
    check('extraction result shown', await evaluate(`!!${MENU}.querySelector('#contextos-result-name') && ${MENU}.querySelector('#contextos-result-name').value === 'Harness Capsule'`));
    check('token usage shown', await evaluate(`${MENU}.innerText.includes('1,200')`));

    // rename before saving
    await evaluate(`(() => { const i = ${MENU}.querySelector('#contextos-result-name'); i.value = 'Renamed In Widget'; i.dispatchEvent(new Event('input')); })()`);
    await click(...(await center(button('Save to Library'))));
    await sleep(700);
    const saveMsg = await evaluate(`window.__sent.find(m => m.action === 'saveCapsule')`);
    check('rename applied to saved capsule', saveMsg?.capsule?.data?.projectName === 'Renamed In Widget', JSON.stringify(saveMsg?.capsule?.data?.projectName));
    const cardDisplay = await evaluate(`getComputedStyle(${MENU}.querySelector('.capsule-card')).display`);
    check('success card visible despite host display:none rule', cardDisplay !== 'none', cardDisplay);
    check('toast rendered inside shadow root', await evaluate(`!!${R}.getElementById('contextos-toast-container')`));
    check('host page div font does not leak into widget text', await evaluate(`getComputedStyle(${R}.getElementById('contextos-toast-container').querySelector('span')).fontFamily.includes('ContextOS Inter')`));
    check('toasts sit at the top center, clear of the menu', await evaluate(`(() => {
      const t = ${R}.getElementById('contextos-toast-container').getBoundingClientRect();
      const m = ${R}.getElementById('contextos-floating-ui').getBoundingClientRect();
      return t.top < 100 && (t.right <= m.left || t.left >= m.right || t.bottom <= m.top);
    })()`));

    await click(100, 400);
    await sleep(300);
    check('clicking outside closes menu', await evaluate(`${MENU}.style.display === 'none'`));

    await evaluate(`chrome.storage.local.set({ contextos_theme: 'light' })`);
    await sleep(200);
    check('light theme applied', await evaluate(`document.getElementById('contextos-root').dataset.theme === 'light' && getComputedStyle(${R}.getElementById('contextos-floating-ui')).getPropertyValue('--bg').trim() === '#fafafa'`));
    check('logo swapped for light theme', await evaluate(`${R}.getElementById('contextos-floating-logo').src.endsWith('logo-light.png')`));

    await click(...(await center(`document.querySelector('.ql-editor')`)));
    await sleep(300);
    check('input counter shown', await evaluate(`(() => { const c = ${R}.getElementById('contextos-input-counter'); return !!c && c.style.display === 'block' && getComputedStyle(c).position === 'fixed'; })()`));

    await evaluate(`(() => { window.__muts = 0; new MutationObserver(m => window.__muts += m.length).observe(document.body, { childList: true, subtree: true, characterData: true }); })()`);
    await evaluate(`chrome.storage.local.set({ contextos_theme: 'dark' })`);
    await click(...toggle); await sleep(300); await click(...toggle); await sleep(300);
    check('widget updates invisible to page MutationObserver', (await evaluate('window.__muts')) === 0);

    // widget side + hide settings
    await evaluate(`chrome.storage.local.set({ contextos_widget_side: 'left' })`);
    await sleep(200);
    check('widget moves to the left side', await evaluate(`(() => { const s = ${R}.getElementById('contextos-floating-ui').style; return s.left === '24px' && s.right === 'auto'; })()`));
    await evaluate(`chrome.storage.local.set({ contextos_hidden_platforms: ['gemini'] })`);
    await sleep(200);
    check('widget hides for a hidden platform', await evaluate(`getComputedStyle(document.getElementById('contextos-root')).display === 'none'`));

    // ── Injection into different kinds of chat inputs ──
    const inject = await evaluate(`(async () => {
      const nl = String.fromCharCode(10);
      const text = ['## Context for this conversation', '', '**Project:** Demo', '- Goal one', '---'].join(nl);
      const results = {};
      const box = document.querySelector('.ql-editor');

      // 1. normal contenteditable with a draft: context goes first, draft kept
      box.textContent = 'my draft';
      results.normal = await injectText(text);
      results.normalText = box.innerText;

      // 2. editor that ignores typed input but handles paste (like some rich editors)
      const picky = document.createElement('div');
      picky.className = 'ql-editor picky';
      picky.contentEditable = 'true';
      picky.addEventListener('beforeinput', e => e.preventDefault());
      picky.addEventListener('paste', e => { e.preventDefault(); picky.textContent += e.clipboardData.getData('text/plain'); });
      box.replaceWith(picky);
      results.picky = await injectText(text);
      results.pickyGotPaste = picky.textContent.includes('Project:** Demo');
      picky.replaceWith(box);

      // 3. plain textarea input
      const ta = document.createElement('textarea');
      ta.value = 'draft';
      box.replaceWith(ta);
      const origDetect = detectPlatform;
      results.textarea = (await insertIntoEditor(ta, text)).ok;
      results.textareaValue = ta.value;
      ta.replaceWith(box);
      return results;
    })()`);
    check('inject into a contenteditable puts context before the draft', inject.normal.success && inject.normalText.startsWith('## Context') && inject.normalText.trim().endsWith('my draft'), JSON.stringify(inject.normal));
    check('inject falls back to paste when typing is ignored', inject.picky.success && inject.pickyGotPaste, JSON.stringify(inject.picky));
    check('inject into a textarea', inject.textarea === true && inject.textareaValue.startsWith('## Context') && inject.textareaValue.endsWith('draft'));

    // Pages that keep a second, hidden chat input (ChatGPT keeps one for
    // "new chat") must not receive the context
    const target = await evaluate(`(async () => {
      const box = document.querySelector('.ql-editor');
      box.textContent = '';
      const results = {};
      const hiddenStyles = {
        'visibility hidden': 'visibility:hidden',
        'transparent': 'opacity:0',
        'off-screen': 'position:fixed; left:-5000px; top:0; width:400px; height:60px',
        'covered by the page': 'position:fixed; left:20px; top:20px; width:300px; height:40px'
      };
      for (const [label, css] of Object.entries(hiddenStyles)) {
        const decoy = document.createElement('div');
        decoy.className = 'ql-editor';
        decoy.contentEditable = 'true';
        decoy.style.cssText = css + '; min-height:40px;';
        document.body.insertBefore(decoy, document.body.firstChild); // first in the page
        let cover = null;
        if (label === 'covered by the page') {
          cover = document.createElement('div');
          cover.style.cssText = 'position:fixed; left:0; top:0; width:400px; height:100px; background:#333; z-index:5';
          document.body.appendChild(cover);
        }
        box.textContent = '';
        await injectText('## Context for this conversation' + String.fromCharCode(10) + 'Project ' + label);
        results[label] = { visibleGotIt: box.textContent.includes('Project ' + label), decoyEmpty: decoy.textContent === '' };
        decoy.remove();
        cover && cover.remove();
      }

      // The input the user clicked into wins over other visible ones
      const second = document.createElement('div');
      second.className = 'ql-editor';
      second.contentEditable = 'true';
      second.style.cssText = 'min-height:40px; border:1px solid #999';
      document.querySelector('main').appendChild(second);
      box.textContent = '';
      second.focus();
      await injectText('## Context for this conversation' + String.fromCharCode(10) + 'Focused project');
      results.focused = { focusedGotIt: second.textContent.includes('Focused project'), otherEmpty: box.textContent === '' };
      second.remove();
      box.textContent = '';
      return results;
    })()`);
    for (const [label, r] of Object.entries(target)) {
      const ok = label === 'focused' ? r.focusedGotIt && r.otherEmpty : r.visibleGotIt && r.decoyEmpty;
      check(`inject targets the input on screen (hidden one: ${label})`, ok, JSON.stringify(r));
    }

    // Hyphens, underscores and markdown must not confuse the "did it land" check
    const markdownHeavy = await evaluate(`(async () => {
      const nl = String.fromCharCode(10);
      const text = ['## Context for this conversation', '**Project:** offline-first Recipe_Planner', '- Use **bold** sparingly', '- Avoid co-located state', 'const merge_list = a - b;'].join(nl);
      const box = document.querySelector('.ql-editor');
      box.textContent = '';
      const logs = [];
      const info = console.info;
      console.info = (...a) => logs.push(a.join(' '));
      const res = await injectText(text);
      console.info = info;
      return { res, firstTry: logs.some(l => l.includes('typed: kept') && !l.includes('→')), copies: box.textContent.split('offline-first').length - 1 };
    })()`);
    check('markdown-heavy context lands on the first try, once', markdownHeavy.res.success && markdownHeavy.firstTry && markdownHeavy.copies === 1, JSON.stringify(markdownHeavy));

    // Rich editors that undo changes they don't accept, like ChatGPT's
    const tricky = await evaluate(`(async () => {
      const nl = String.fromCharCode(10);
      const text = ['## Context for this conversation', '', '**Project:** Demo', '- Goal one', 'Now continuing from this context:'].join(nl);
      const box = document.querySelector('.ql-editor');
      const out = {};
      // Undoes any DOM change it didn't make itself; only accepts paste
      const makeReverting = (cls, acceptPaste) => {
        const ed = document.createElement('div');
        ed.className = cls;
        ed.contentEditable = 'true';
        ed.innerHTML = '<p><br></p>';
        let allowed = ed.innerHTML;
        const opts = { childList: true, subtree: true, characterData: true };
        const mo = new MutationObserver(() => {
          if (ed.innerHTML !== allowed) { mo.disconnect(); ed.innerHTML = allowed; mo.observe(ed, opts); }
        });
        mo.observe(ed, opts);
        ed.addEventListener('paste', e => {
          e.preventDefault();
          if (!acceptPaste) return;
          mo.disconnect();
          ed.textContent = e.clipboardData.getData('text/plain') + ed.textContent;
          allowed = ed.innerHTML;
          mo.observe(ed, opts);
        });
        return ed;
      };

      // 1. typed text is reverted, paste is accepted -> paste, one copy
      let ed = makeReverting('ql-editor', true);
      box.replaceWith(ed);
      out.reverting = await injectText(text);
      out.revertingCopies = ed.textContent.split('Context for this conversation').length - 1;

      // 2. one big insert is turned away, normal-sized typing works
      const lineEd = document.createElement('div');
      lineEd.className = 'ql-editor';
      lineEd.contentEditable = 'true';
      lineEd.addEventListener('beforeinput', e => { if (e.inputType === 'insertText' && (e.data || '').length > 60) e.preventDefault(); });
      ed.replaceWith(lineEd);
      out.lines = await injectText(text);
      out.linesText = lineEd.innerText;

      // 3. ProseMirror-like editor that accepts nothing -> honest failure
      ed = makeReverting('ql-editor ProseMirror', false);
      lineEd.replaceWith(ed);
      out.rejecting = await injectText(text);
      out.rejectingEmpty = !ed.textContent.includes('Context');

      ed.replaceWith(box);
      return out;
    })()`);
    check('reverted typing falls back to paste, one copy', tricky.reverting.success && tricky.revertingCopies === 1, JSON.stringify(tricky.reverting) + ' copies=' + tricky.revertingCopies);
    check('editor that refuses a big insert gets the text line by line', tricky.lines.success && tricky.linesText.includes('Now continuing from this context'), JSON.stringify(tricky.lines));
    check('no false success when the editor keeps nothing', tricky.rejecting.success === false && tricky.rejectingEmpty, JSON.stringify(tricky.rejecting));

    check('token estimate leaves out the draft', await evaluate(`(() => {
      const box = document.querySelector('.ql-editor');
      document.querySelector('main').appendChild(box);
      box.textContent = 'UNIQUEDRAFTWORD '.repeat(50);
      return !conversationTextForCount().includes('UNIQUEDRAFTWORD');
    })()`));

    // ── A widget left by an earlier copy is replaced ──
    const replaced = await evaluate(`(() => {
      document.getElementById('contextos-root').dataset.owner = 'old-copy';
      uiRoot = null;
      getUIRoot();
      const hosts = document.querySelectorAll('contextos-root');
      return hosts.length === 1 && hosts[0].dataset.owner === CONTEXTOS_INSTANCE;
    })()`);
    check('a dead widget from an earlier copy is replaced', replaced);

    // ── Extension reloaded without refreshing the tab: this copy shuts down ──
    await evaluate(`(() => {
      injectFloatingUI();
      const dead = () => { throw new Error('Extension context invalidated.'); };
      chrome.runtime.id = undefined;
      chrome.runtime.sendMessage = dead;
      chrome.storage.local.get = dead;
      chrome.storage.local.set = dead;
      document.querySelector('main').appendChild(document.createElement('p')); // page change → observer
    })()`);
    await sleep(1500);
    check('orphaned copy removes its widget', await evaluate(`!document.getElementById('contextos-root') && contextosStopped === true`));
    check('orphaned copy stops its page listeners', await evaluate(`contextosListeners.signal.aborted === true`));
});
