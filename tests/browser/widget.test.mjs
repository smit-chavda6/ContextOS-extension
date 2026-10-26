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
});
