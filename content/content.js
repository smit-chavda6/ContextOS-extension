// Entry point: message handlers, theme/settings sync and widget bootstrap. Loaded
// last (see manifest.json); the other content/*.js files only define functions.

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  try {
    if (request.action === 'ping') {
      sendResponse({ success: true });
    } else if (request.action === 'extractChat') {
      extractChatFull()
        .then(sendResponse)
        .catch(err => sendResponse({ error: err.message, messages: [] }));
    } else if (request.action === 'injectText') {
      injectText(request.text)
        .then(sendResponse)
        .catch(err => sendResponse({ success: false, error: err.message }));
    }
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
  return true; 
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.contextos_theme) {
    setUITheme(changes.contextos_theme.newValue === 'light');
  }
  if (changes[WIDGET_SIDE_KEY] || changes[HIDDEN_PLATFORMS_KEY]) {
    applyWidgetSettings({
      side: changes[WIDGET_SIDE_KEY]?.newValue,
      hiddenPlatforms: changes[HIDDEN_PLATFORMS_KEY] ? (changes[HIDDEN_PLATFORMS_KEY].newValue || []) : undefined
    });
  }
});

if (document.readyState === 'complete') {
  injectFloatingUI();
} else {
  window.addEventListener('load', injectFloatingUI);
}
