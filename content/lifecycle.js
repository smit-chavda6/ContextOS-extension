// Shutdown handling shared by the other content scripts (loaded first).

// Chrome doesn't remove content scripts from open tabs when the extension
// is reloaded or updated: the old copy keeps running but can no longer
// reach the extension (chrome.* calls throw). It has to stop its timers,
// observers and listeners and remove its widget, or the page keeps doing
// work for nothing and shows a widget whose buttons can't work.
const CONTEXTOS_INSTANCE = Math.random().toString(36).slice(2);
const contextosListeners = new AbortController(); // signal for every page listener
const contextosCleanup = [];
let contextosStopped = false;

function onContextosTeardown(fn) {
  contextosCleanup.push(fn);
}

function extensionAlive() {
  try {
    return !!chrome.runtime?.id;
  } catch (e) {
    return false;
  }
}

// Returns true (and shuts this copy down) once the extension context is gone
function teardownIfOrphaned() {
  if (contextosStopped) return true;
  if (extensionAlive()) return false;
  contextosStopped = true;
  contextosListeners.abort();
  contextosCleanup.forEach(fn => { try { fn(); } catch (e) { /* keep tearing down */ } });
  const host = document.getElementById('contextos-root');
  if (host && host.dataset.owner === CONTEXTOS_INSTANCE) host.remove();
  return true;
}
