// Loads the real popup (popup/popup.html) with a chrome.* stub
// (popup-stub.js) and exercises the library, inject, extract and settings
// flows.
import { runBrowserTest, sleep } from './cdp.mjs';

const $ = (sel) => `document.querySelector(${JSON.stringify(sel)})`;
const byText = (sel, text) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find(el => el.innerText.toUpperCase().includes(${JSON.stringify(text.toUpperCase())}))`;

await runBrowserTest(async (check, { evaluate, clickEl, navigate, screenshot }) => {
  await navigate('/popup/popup.html', 1500);

  // Settings loaded through the background (getSettings), configured → saved view
  check('settings loaded via background message', await evaluate(`window.__sent.some(m => m.action === 'getSettings')`));
  check('configured provider shows saved view', await evaluate(`!${$('#settings-saved-view')}.classList.contains('hidden') && ${$('#settings-edit-view')}.classList.contains('hidden')`));
  check('no provider keys read from chrome.storage', await evaluate(`!('contextos_provider_keys' in window.__store)`));

  await clickEl(`document.querySelector('.nav-tab[data-tab="settings"]')`);
  await sleep(200);
  await screenshot('popup-settings.png');

  // Widget settings
  check('widget platform toggles rendered', await evaluate(`document.querySelectorAll('#widget-platforms input').length === 4`));
  await evaluate(`(() => { const box = document.querySelectorAll('#widget-platforms input')[2]; box.click(); })()`);
  check('unchecking a platform hides the widget there', await evaluate(`JSON.stringify(window.__store.contextos_hidden_platforms) === '["gemini"]'`));
  await evaluate(`(() => { const s = ${$('#widget-side')}; s.value = 'left'; s.dispatchEvent(new Event('change')); })()`);
  check('position setting saved', await evaluate(`window.__store.contextos_widget_side === 'left'`));

  // Library
  await clickEl(`document.querySelector('.nav-tab[data-tab="contexts"]')`);
  await sleep(400);
  check('library lists capsules, most recent first', await evaluate(`[...document.querySelectorAll('.capsule-name')].map(e => e.textContent).join('|') === 'Fresh Project|Stale Project'`));

  await clickEl($('#btn-export-library'));
  await sleep(200);
  check('export all downloads a library file', await evaluate(`window.__downloads.length === 1 && /contextos-library-.*\\.json$/.test(window.__downloads[0].filename)`));

  // Import goes to the background
  await evaluate(`(async () => {
    const input = ${$('#import-library-file')};
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify({ format: 'contextos-library', capsules: [{ projectName: 'X' }] })], 'lib.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
  })()`);
  await sleep(300);
  check('import sends the parsed library to the background', await evaluate(`window.__sent.some(m => m.action === 'importCapsules' && m.library.capsules[0].projectName === 'X')`));
  check('import result reported', await evaluate(`${$('#custom-alert-message')}.textContent.includes('Imported 2 contexts') && ${$('#custom-alert-message')}.textContent.includes('1 skipped')`));
  await clickEl($('#btn-custom-alert-ok'));

  // Delete asks first; cancelling keeps the context
  await clickEl(`document.querySelector('.capsule-item[data-id="stale"] .btn-delete')`);
  await sleep(200);
  check('delete asks for confirmation', await evaluate(`!${$('#custom-confirm')}.classList.contains('hidden') && ${$('#custom-confirm-message')}.textContent.includes('Stale Project')`));
  await clickEl($('#btn-custom-confirm-cancel'));
  await sleep(200);
  check('cancelled delete sends nothing', await evaluate(`!window.__sent.some(m => m.action === 'deleteCapsule')`));

  // Empty search shows a message
  await evaluate(`(() => { const i = ${$('#search-contexts')}; i.value = 'zzzz-no-match'; i.dispatchEvent(new Event('input')); })()`);
  await sleep(100);
  check('no-match search shows a message', await evaluate(`!${$('#contexts-empty')}.classList.contains('hidden') && ${$('#contexts-empty')}.textContent.includes('No contexts match')`));
  await evaluate(`(() => { const i = ${$('#search-contexts')}; i.value = ''; i.dispatchEvent(new Event('input')); })()`);
  await sleep(300);

  // Search uses the background ranking
  await evaluate(`(() => { const i = ${$('#search-contexts')}; i.value = 'old'; i.dispatchEvent(new Event('input')); })()`);
  await sleep(700);
  check('search asks the background to rank', await evaluate(`window.__sent.some(m => m.action === 'searchCapsules' && m.query === 'old')`));
  check('ranked results shown', await evaluate(`[...document.querySelectorAll('.capsule-item')].filter(e => e.style.display !== 'none').map(e => e.dataset.id).join() === 'stale'`));
  await evaluate(`(() => { const i = ${$('#search-contexts')}; i.value = ''; i.dispatchEvent(new Event('input')); })()`);
  await sleep(300);

  // View: section picker + estimate
  await clickEl(`document.querySelector('.capsule-item[data-id="fresh"] .btn-view')`);
  await sleep(400);
  check('library toolbar hidden in single view', await evaluate(`${$('#tab-contexts .library-toolbar')}.classList.contains('hidden')`));
  check('section picker rendered', await evaluate(`document.querySelectorAll('#inject-section-list input').length === 10`));
  const before = await evaluate(`${$('#inject-estimate')}.textContent`);
  await evaluate(`(() => { const row = [...document.querySelectorAll('#inject-section-list label')].find(l => l.textContent === 'Open questions'); row.querySelector('input').click(); })()`);
  const after = await evaluate(`${$('#inject-estimate')}.textContent`);
  check('token estimate updates with sections', before !== after && /≈ \d/.test(after), `${before} → ${after}`);
  await screenshot('popup-view.png');
  check('section choice remembered', await evaluate(`window.__store.contextos_inject_sections.includes('openQuestions')`));

  // Slow the page's reply so the in-progress state can be checked
  await evaluate(`(() => { const o = chrome.tabs.sendMessage; chrome.tabs.sendMessage = async (id, m) => m.action === 'injectText' ? new Promise(r => setTimeout(() => r(o(id, m)), 600)) : o(id, m); })()`);
  await clickEl($('#btn-inject'));
  await sleep(250);
  check('inject shows progress', await evaluate(`${$('#btn-inject')}.classList.contains('is-busy') && ${$('#btn-inject')}.disabled && ${$('#btn-inject')}.textContent.includes('Injecting') && ${$('#inject-status')}.textContent.includes('Adding context to Claude')`));
  await sleep(600);
  check('inject shows success', await evaluate(`${$('#btn-inject')}.textContent.includes('Injected') && ${$('#inject-status')}.classList.contains('is-success')`));
  const injected = await evaluate(`window.__tabMessages.find(m => m.action === 'injectText')?.text || ''`);
  check('injected text uses selected sections', injected.includes('**Open questions:**') && injected.includes('Which DB?'));
  await sleep(1300);
  check('popup closes after inject', await evaluate(`window.__closed === true`));

  // A failed inject is shown inline and the button can be used again
  await evaluate(`(() => { window.__closed = false; chrome.tabs.sendMessage = async () => ({ success: false, error: 'Could not find the chat input on this page' }); })()`);
  await evaluate(`(() => { const b = ${$('#btn-inject')}; b.disabled = false; b.classList.remove('is-done'); })()`);
  await clickEl($('#btn-inject'));
  await sleep(300);
  check('inject failure shown inline', await evaluate(`${$('#inject-status')}.classList.contains('is-error') && ${$('#inject-status')}.textContent.includes('Could not find the chat input') && !${$('#btn-inject')}.disabled && window.__closed === false`));

  // Stale capsule: confirm before inject
  await evaluate(`window.__tabMessages.length = 0; window.__closed = false;`);
  await navigate('/popup/popup.html', 1200);
  await clickEl(`document.querySelector('.nav-tab[data-tab="contexts"]')`);
  await sleep(400);
  await clickEl(`document.querySelector('.capsule-item[data-id="stale"] .btn-view')`);
  await sleep(400);
  await clickEl($('#btn-inject'));
  await sleep(200);
  check('stale capsule asks for confirmation', await evaluate(`!${$('#custom-confirm')}.classList.contains('hidden')`));
  check('nothing injected before confirming', await evaluate(`!window.__tabMessages.some(m => m.action === 'injectText')`));
  await evaluate(`${$('#custom-confirm-check')}.checked = true`);
  await clickEl($('#btn-custom-confirm-ok'));
  await sleep(300);
  check('confirmed inject goes through', await evaluate(`window.__tabMessages.some(m => m.action === 'injectText')`));
  check('"don\'t warn again" remembered', await evaluate(`(window.__store.skipped_stale_capsules || []).includes('stale')`));

  // Loading screen: spinner animates, step text, cancel ignores a late result
  await navigate('/popup/popup.html', 1200);
  await evaluate(`(() => {
    const orig = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = (msg, cb) => msg.action === 'extractContext'
      ? setTimeout(() => cb({ success: true, data: { projectName: 'LATE' }, usage: {} }), 2500)
      : orig(msg, cb);
  })()`);
  await clickEl(`document.querySelector('.nav-tab[data-tab="extract"]')`);
  await sleep(200);
  await clickEl($('#btn-extract'));
  await sleep(600);
  check('loading screen shown', await evaluate(`!${$('#state-loading')}.classList.contains('hidden')`));
  check('spinner animates', await evaluate(`getComputedStyle(document.querySelector('#state-loading .spinner')).animationName === 'spin'`));
  check('loading shows the current step', await evaluate(`${$('#loading-step')}.textContent === 'Analyzing 1 message with OpenAI…'`));
  await sleep(1600);
  check('loading shows elapsed time', await evaluate(`/[0-9]+s elapsed/.test(${$('#loading-elapsed')}.textContent)`));
  await clickEl($('#btn-cancel-extract'));
  await sleep(1200);
  check('cancel returns to the start screen and ignores the late result', await evaluate(`!${$('#state-idle')}.classList.contains('hidden') && ${$('#state-result')}.classList.contains('hidden')`));

  // Extraction: usage shown, update existing offered for the same chat
  await navigate('/popup/popup.html', 1200);
  await clickEl(`document.querySelector('.nav-tab[data-tab="extract"]')`);
  await sleep(200);
  await clickEl($('#btn-extract'));
  await sleep(800);
  check('extraction result shows token usage', await evaluate(`${$('#result-preview')}.innerText.includes('5,000 in · 700 out · 2 calls')`));
  check('update-existing offered for a saved chat', await evaluate(`!${$('#btn-update-existing')}.classList.contains('hidden') && ${$('#btn-update-existing')}.textContent.includes('Fresh Project')`));
  check('save becomes "Save as New"', await evaluate(`${$('#btn-save-label')}.textContent === 'Save as New'`));
  await clickEl($('#btn-update-existing'));
  await sleep(300);
  check('update sends replaceId', await evaluate(`window.__sent.some(m => m.action === 'saveCapsule' && m.capsule.replaceId === 'fresh')`));
  check('saved state shown', await evaluate(`${$('#saved-summary')}.textContent.startsWith('Updated:')`));
  check('tabs stay visible after saving', await evaluate(`${$('.nav')}.getBoundingClientRect().top >= 0 && window.scrollY === 0`));
  await clickEl($('#btn-saved-library'));
  await sleep(400);
  check('"Open Library" goes to the library', await evaluate(`!${$('#tab-contexts')}.classList.contains('hidden')`));

  // Error state: one clean message and a way back
  await navigate('/popup/popup.html', 1200);
  await evaluate(`(() => { const o = chrome.runtime.sendMessage; chrome.runtime.sendMessage = (m, cb) => m.action === 'extractContext' ? setTimeout(() => cb({ success: false, error: 'Extraction failed: boom' }), 50) : o(m, cb); })()`);
  await clickEl(`document.querySelector('.nav-tab[data-tab="extract"]')`);
  await sleep(200);
  await clickEl($('#btn-extract'));
  await sleep(500);
  check('error message shown once', await evaluate(`${$('#error-message')}.textContent === 'Extraction failed: boom'`));
  await clickEl($('#btn-error-back'));
  await sleep(200);
  check('error Back returns to start', await evaluate(`!${$('#state-idle')}.classList.contains('hidden')`));
}, { width: 380, height: 640 });
