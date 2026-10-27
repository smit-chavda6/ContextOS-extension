// Custom Alert Override
window.alert = function(message) {
  const alertEl = document.getElementById('custom-alert');
  const titleEl = document.getElementById('custom-alert-title');
  const msgEl = document.getElementById('custom-alert-message');
  if (alertEl && titleEl && msgEl) {
    titleEl.textContent = 'ContextOS Alert';
    msgEl.textContent = message;
    alertEl.classList.remove('hidden');
  } else {
    console.warn("Custom alert modal not ready, fallback to native:", message);
  }
};

// Promise-based confirm dialog; resolves { ok, checked }.
function showConfirm(message, { checkboxLabel = '', confirmLabel = 'Continue' } = {}) {
  const overlay = document.getElementById('custom-confirm');
  document.getElementById('custom-confirm-message').textContent = message;
  document.getElementById('custom-confirm-check-row').classList.toggle('hidden', !checkboxLabel);
  document.getElementById('custom-confirm-check-label').textContent = checkboxLabel;
  const check = document.getElementById('custom-confirm-check');
  check.checked = false;
  const okBtn = document.getElementById('btn-custom-confirm-ok');
  const cancelBtn = document.getElementById('btn-custom-confirm-cancel');
  okBtn.textContent = confirmLabel;
  overlay.classList.remove('hidden');
  okBtn.focus();
  return new Promise(resolve => {
    const done = (ok) => {
      overlay.classList.add('hidden');
      okBtn.onclick = cancelBtn.onclick = overlay.onkeydown = null;
      resolve({ ok, checked: check.checked });
    };
    okBtn.onclick = () => done(true);
    cancelBtn.onclick = () => done(false);
    overlay.onkeydown = (e) => { if (e.key === 'Escape') done(false); };
  });
}

let currentExtraction = null;
let lastMode = 'normal';

// Initialize Theme synchronously
const initTheme = () => {
  const savedTheme = localStorage.getItem('contextos_theme');
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  if (savedTheme === 'light' || (!savedTheme && prefersLight)) {
    document.body.classList.add('light');
    chrome.storage.local.set({ contextos_theme: 'light' });
  } else {
    document.body.classList.remove('light');
    chrome.storage.local.set({ contextos_theme: 'dark' });
  }
};
initTheme();

async function ensureContentScript(tabId) {
  // A tab that's still loading gets its content scripts from the manifest
  // shortly; injecting them now as well would run two copies.
  for (let i = 0; i < 12; i++) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab || tab.status !== 'loading') break;
    await new Promise(r => setTimeout(r, 250));
  }
  try {
    await chrome.tabs.sendMessage(tabId, { action: 'ping' });
    return true;
  } catch (e) {
    try {
      // Same files, same order as the manifest's content script entry
      const { js } = chrome.runtime.getManifest().content_scripts.find(cs => cs.js.includes('content/content.js'));
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: js
      });
      await new Promise(r => setTimeout(r, 100));
      return true;
    } catch (err) {
      return false;
    }
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const okBtn = document.getElementById('btn-custom-alert-ok');
  if (okBtn) {
    okBtn.addEventListener('click', () => {
      const alertEl = document.getElementById('custom-alert');
      if (alertEl) alertEl.classList.add('hidden');
    });
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url || '';
  
  const platforms = {
    'claude.ai': 'Claude',
    'chatgpt.com': 'ChatGPT',
    'gemini.google.com': 'Gemini',
    'deepseek.com': 'DeepSeek'
  };

  const badge = document.getElementById('platform-badge');
  const matched = Object.entries(platforms).find(([domain]) => url.includes(domain));
  
  if (matched) {
    badge.textContent = matched[1];
    badge.classList.add('badge-active');
  } else {
    badge.textContent = 'Unsupported';
    badge.classList.add('badge-inactive');
    document.getElementById('btn-extract').disabled = true;
    document.getElementById('btn-extract-deep').disabled = true;
  }

  // Set initial logo source
  const isLightInitial = document.body.classList.contains('light');
  const logoEl = document.getElementById('popup-logo');
  if (logoEl) {
    logoEl.src = isLightInitial ? '../icons/logo-light.png' : '../icons/logo.png';
  }

  // Theme Toggle Listener
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      document.body.classList.toggle('light');
      const isLight = document.body.classList.contains('light');
      localStorage.setItem('contextos_theme', isLight ? 'light' : 'dark');
      chrome.storage.local.set({ contextos_theme: isLight ? 'light' : 'dark' });
      
      const currentLogo = document.getElementById('popup-logo');
      if (currentLogo) {
        currentLogo.src = isLight ? '../icons/logo-light.png' : '../icons/logo.png';
      }
    });
  }

  // Settings Tab Initialization
  const providerFields = {
    default: [],
    openai: ['key', 'model'],
    anthropic: ['key', 'model'],
    gemini: ['key', 'model'],
    deepseek: ['key', 'model'],
    ollama: ['model', 'endpoint'],
    perplexity: ['key', 'model'],
    openrouter: ['key', 'model'],
    azure: ['key', 'endpoint', 'azure-deployment', 'azure-embedding', 'azure-version'],
    custom: ['key', 'model', 'endpoint']
  };
  const ALL_FIELDS = ['key', 'model', 'endpoint', 'azure-deployment', 'azure-embedding', 'azure-version'];

  // Saved keys as last loaded from the background worker
  let cachedProviderKeys = {};

  const providerSelect = document.getElementById('settings-provider');
  const keyInput = document.getElementById('settings-key');
  const modelInput = document.getElementById('settings-model');
  const endpointInput = document.getElementById('settings-endpoint');
  const azureDeploymentInput = document.getElementById('settings-azure-deployment');
  const azureEmbeddingInput = document.getElementById('settings-azure-embedding');
  const azureVersionInput = document.getElementById('settings-azure-version');
  const saveBtn = document.getElementById('btn-save-settings');
  const statusEl = document.getElementById('settings-status');

  const btnEditSettings = document.getElementById('btn-edit-settings');
  const btnSaveAnyway = document.getElementById('btn-save-anyway');
  const btnEditKeyError = document.getElementById('btn-edit-key-error');
  const saveActions = document.getElementById('settings-save-actions');

  function updateSettingsFieldsVisibility(provider) {
    ALL_FIELDS.forEach(f => document.getElementById(`group-${f}`)?.classList.add('hidden'));
    (providerFields[provider] || []).forEach(f => {
      document.getElementById(`group-${f}`)?.classList.remove('hidden');
    });
  }

  function readConfigFromInputs() {
    return {
      apiKey: keyInput ? keyInput.value.trim() : '',
      model: modelInput ? modelInput.value.trim() : '',
      endpoint: endpointInput ? endpointInput.value.trim() : '',
      deployment: azureDeploymentInput ? azureDeploymentInput.value.trim() : '',
      embeddingDeployment: azureEmbeddingInput ? azureEmbeddingInput.value.trim() : '',
      apiVersion: azureVersionInput ? azureVersionInput.value.trim() : ''
    };
  }

  // Fills the form from a saved config, or with the provider's defaults
  // when there is none.
  function fillInputs(provider, config) {
    const c = config || {};
    const defaults = config ? {} : (PROVIDER_DEFAULTS[provider] || {});
    if (keyInput) keyInput.value = c.apiKey || '';
    if (modelInput) modelInput.value = currentModel(provider, c.model) || defaults.model || '';
    if (endpointInput) endpointInput.value = c.endpoint || defaults.endpoint || '';
    if (azureDeploymentInput) azureDeploymentInput.value = c.deployment || '';
    if (azureEmbeddingInput) azureEmbeddingInput.value = c.embeddingDeployment || '';
    if (azureVersionInput) azureVersionInput.value = c.apiVersion || defaults.apiVersion || '';
  }

  // Unsaved edits are kept as a draft, separate from the saved keys, so a
  // half-typed or unverified key never becomes the active configuration.
  let draftTimer = null;
  function saveDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      sendBackgroundMessage({ action: 'saveSettingsDraft', draft: { provider: providerSelect.value, config: readConfigFromInputs() } })
        .catch(err => console.error('Saving settings draft failed', err));
    }, 250);
  }

  // Settings View helpers
  function refreshSettingsUI(activeProvider, providerKeys) {
    const savedView = document.getElementById('settings-saved-view');
    const editView = document.getElementById('settings-edit-view');
    const savedProviderDisp = document.getElementById('saved-provider-display');
    const savedModelDisp = document.getElementById('saved-model-display');

    if (!savedView || !editView) return;

    if (isProviderConfigured(activeProvider, providerKeys)) {
      if (savedProviderDisp) savedProviderDisp.textContent = providerLabel(activeProvider);
      const modelName = currentModel(activeProvider, providerKeys[activeProvider].model) || PROVIDER_DEFAULTS[activeProvider]?.model;
      if (savedModelDisp) savedModelDisp.textContent = modelName || 'Standard model';
      savedView.classList.remove('hidden');
      editView.classList.add('hidden');
    } else {
      savedView.classList.add('hidden');
      editView.classList.remove('hidden');
    }
  }

  async function saveProviderConfig(provider, config) {
    clearTimeout(draftTimer);
    try {
      const { providerKeys } = await sendBackgroundMessage({ action: 'saveProviderConfig', provider, config }, 'Failed to save settings');
      cachedProviderKeys = providerKeys;
      setTimeout(() => {
        if (statusEl) statusEl.classList.add('hidden');
        refreshSettingsUI(provider, providerKeys);
      }, 1000);
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = err.message;
        statusEl.style.color = 'var(--danger)';
        statusEl.classList.remove('hidden');
      }
    }
  }

  if (btnEditSettings) {
    btnEditSettings.addEventListener('click', () => {
      const savedView = document.getElementById('settings-saved-view');
      const editView = document.getElementById('settings-edit-view');
      if (savedView && editView) {
        savedView.classList.add('hidden');
        editView.classList.remove('hidden');
      }
    });
  }

  if (btnEditKeyError) {
    btnEditKeyError.addEventListener('click', () => {
      if (saveActions) saveActions.classList.add('hidden');
      if (statusEl) statusEl.classList.add('hidden');
    });
  }

  if (btnSaveAnyway && providerSelect) {
    btnSaveAnyway.addEventListener('click', () => {
      if (saveActions) saveActions.classList.add('hidden');
      if (statusEl) {
        statusEl.classList.remove('is-error');
        statusEl.textContent = 'Saved!';
        statusEl.style.color = '#10b981';
        statusEl.classList.remove('hidden');
      }
      saveProviderConfig(providerSelect.value, readConfigFromInputs());
    });
  }

  if (providerSelect && saveBtn) {
    // Load saved configuration, then any unsaved draft on top of it
    sendBackgroundMessage({ action: 'getSettings' }, 'Failed to load settings').then(({ activeProvider, providerKeys, draft }) => {
      cachedProviderKeys = providerKeys;

      if (draft && providerFields[draft.provider]) {
        providerSelect.value = draft.provider;
        updateSettingsFieldsVisibility(draft.provider);
        fillInputs(draft.provider, draft.config);
      } else {
        providerSelect.value = activeProvider;
        updateSettingsFieldsVisibility(activeProvider);
        fillInputs(activeProvider, providerKeys[activeProvider]);
      }

      // Refresh Saved / Edit view split
      refreshSettingsUI(activeProvider, providerKeys);

      // Redirect new users directly to settings if not configured
      if (!isProviderConfigured(activeProvider, providerKeys)) {
        switchTab('settings');
      }
    }).catch(err => alert(err.message));

    providerSelect.addEventListener('change', (e) => {
      const provider = e.target.value;
      updateSettingsFieldsVisibility(provider);

      const providerKeys = cachedProviderKeys;
      fillInputs(provider, providerKeys[provider]);

      // A provider that was already saved becomes active again right away;
      // an unconfigured one only becomes active once it's verified/saved.
      if (isProviderConfigured(provider, providerKeys)) {
        clearTimeout(draftTimer);
        sendBackgroundMessage({ action: 'setActiveProvider', provider })
          .then(() => refreshSettingsUI(provider, providerKeys))
          .catch(err => alert(err.message));
      } else {
        saveDraft();
      }
    });

    // Keep typed values across popup close, without activating them
    [keyInput, modelInput, endpointInput, azureDeploymentInput, azureEmbeddingInput, azureVersionInput].forEach(inputEl => {
      if (inputEl) inputEl.addEventListener('input', saveDraft);
    });

    saveBtn.addEventListener('click', () => {
      const provider = providerSelect.value;
      const config = readConfigFromInputs();

      if (statusEl) {
        statusEl.classList.remove('is-error');
        statusEl.textContent = 'Verifying credentials... Please wait.';
        statusEl.style.color = 'var(--text-muted)';
        statusEl.classList.remove('hidden');
      }
      saveBtn.disabled = true;
      saveBtn.textContent = 'Verifying...';
      if (saveActions) saveActions.classList.add('hidden');

      chrome.runtime.sendMessage({
        action: 'verifyLLM',
        provider,
        config
      }, (response) => {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Verify & Save Settings';

        if (chrome.runtime.lastError || !response || !response.success) {
          const errMsg = (response && response.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || 'Validation failed';
          if (statusEl) {
            statusEl.textContent = 'Validation failed: ' + errMsg;
            statusEl.style.color = 'var(--danger)';
            statusEl.classList.add('is-error');
          }
          if (saveActions) saveActions.classList.remove('hidden');
        } else {
          if (statusEl) {
            statusEl.textContent = 'Key Verified & Saved!';
            statusEl.style.color = '#10b981';
          }
          saveProviderConfig(provider, config);
        }
      });
    });
  }
});

// Ollama runs keyless; custom OpenAI-compatible endpoints may too.
function isProviderConfigured(provider, providerKeys) {
  const config = providerKeys[provider];
  if (!config) return false;
  if (provider === 'ollama' || provider === 'custom') return !!(config.apiKey || config.endpoint);
  return !!config.apiKey;
}

function switchTab(tabId) {
  document.querySelectorAll('.nav-tab').forEach(t => {
    if (t.dataset.tab === tabId) {
      t.classList.add('active');
    } else {
      t.classList.remove('active');
    }
  });
  document.querySelectorAll('.tab-content').forEach(t => {
    if (t.id === `tab-${tabId}`) {
      t.classList.remove('hidden');
    } else {
      t.classList.add('hidden');
    }
  });
  window.scrollTo(0, 0);
  if (tabId === 'contexts') loadContextsList();
}

document.querySelectorAll('.nav-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    if (tab.dataset.tab !== 'settings') {
      sendBackgroundMessage({ action: 'getSettings' }).then(({ activeProvider, providerKeys }) => {
        if (!isProviderConfigured(activeProvider, providerKeys)) {
          alert("Please configure and verify your API settings first.");
          switchTab('settings');
        } else {
          switchTab(tab.dataset.tab);
        }
      }).catch(err => alert(err.message));
    } else {
      switchTab(tab.dataset.tab);
    }
  });
});

let searchTimeout = null;
let searchSeq = 0;
document.getElementById('search-contexts').addEventListener('input', (e) => {
  const query = e.target.value.trim();

  if (searchTimeout) clearTimeout(searchTimeout);

  if (!query) {
    // Re-sort by date if query cleared
    loadContextsList();
    return;
  }

  // Instant text filter while the ranked search runs
  const lower = query.toLowerCase();
  let shown = 0;
  document.querySelectorAll('.capsule-item').forEach(el => {
    const match = el.innerText.toLowerCase().includes(lower);
    el.style.display = match ? 'block' : 'none';
    if (match) shown++;
  });
  setLibraryEmptyMessage(shown === 0 ? 'No contexts match your search.' : '');

  // Debounced ranked search (keyword + semantic when the provider supports embeddings)
  const seq = ++searchSeq;
  searchTimeout = setTimeout(async () => {
    try {
      const { results } = await sendBackgroundMessage({ action: 'searchCapsules', query }, 'Search failed');
      if (seq !== searchSeq) return; // a newer query is in flight

      const list = document.getElementById('contexts-list');
      const items = Array.from(list.querySelectorAll('.capsule-item'));
      items.forEach(el => { el.style.display = 'none'; });
      results.forEach(r => {
        const el = items.find(i => i.dataset.id === r.id);
        if (el) {
          el.style.display = 'block';
          list.appendChild(el);
        }
      });
      setLibraryEmptyMessage(results.length === 0 ? 'No contexts match your search.' : '');
    } catch (err) {
      console.error('Search failed', err);
    }
  }, 400);
});

document.getElementById('btn-extract').addEventListener('click', () => extractContext('normal'));
document.getElementById('btn-extract-deep').addEventListener('click', () => extractContext('deep'));
document.getElementById('btn-retry').addEventListener('click', () => extractContext(lastMode));
document.getElementById('btn-retry-error').addEventListener('click', () => extractContext(lastMode));

// ── Extraction loading screen: current step, elapsed time, cancel ──
let loadingTimer = null;
let extractionRun = 0; // bumped by Cancel so a late result is ignored

function providerLabel(id) {
  const option = document.querySelector(`#settings-provider option[value="${id}"]`);
  return option ? option.textContent.split(' (')[0] : 'the AI provider';
}

function setLoadingStep(text) {
  document.getElementById('loading-step').textContent = text;
}

function showLoading(mode) {
  document.getElementById('loading-title').textContent = mode === 'deep' ? 'Deep extraction' : 'Extracting context';
  setLoadingStep('Reading the conversation…');
  const elapsedEl = document.getElementById('loading-elapsed');
  elapsedEl.textContent = '';
  const started = Date.now();
  clearInterval(loadingTimer);
  loadingTimer = setInterval(() => {
    const seconds = Math.floor((Date.now() - started) / 1000);
    elapsedEl.textContent = seconds >= 2 ? `${seconds}s elapsed` : '';
  }, 1000);
  showState('loading');
}

document.getElementById('btn-cancel-extract').addEventListener('click', () => {
  // The request already sent keeps running in the background; its result is dropped.
  extractionRun++;
  showState('idle');
});

async function extractContext(mode = 'normal') {
  if (typeof mode !== 'string') mode = lastMode;
  lastMode = mode;
  const run = ++extractionRun;
  const cancelled = () => run !== extractionRun;

  showLoading(mode);

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) throw new Error("Could not detect active tab.");
    
    const canInject = await ensureContentScript(tab.id);
    if (!canInject) throw new Error("Cannot run on this page. Navigate to a supported AI chat.");

    const chatResult = await chrome.tabs.sendMessage(tab.id, { action: 'extractChat' }).catch(err => ({
      error: 'Communication failed: ' + err.message,
      messages: []
    }));
    if (cancelled()) return;

    if (chatResult.error || !chatResult.messages || chatResult.messages.length === 0) {
      showError(chatResult.error || 'Could not read the chat. Make sure you have an active conversation on this page.');
      return;
    }

    const { contextos_active_provider: provider } = await chrome.storage.local.get('contextos_active_provider');
    const count = chatResult.messages.length;
    setLoadingStep(`Analyzing ${count} message${count === 1 ? '' : 's'} with ${providerLabel(provider || 'openai')}…`);

    const extracted = await new Promise((resolve) => {
      chrome.runtime.sendMessage({
        action: 'extractContext',
        messages: chatResult.messages,
        chatTitle: chatResult.chatTitle,
        mode: mode
      }, (response) => {
        if (chrome.runtime.lastError) {
          resolve({ success: false, error: chrome.runtime.lastError.message });
        } else {
          resolve(response || { success: false, error: 'No response from background script.' });
        }
      });
    });

    if (cancelled()) return;

    if (!extracted.success) {
      showError(extracted.error || 'AI extraction failed.');
      return;
    }

    if (!extracted.data.projectName || extracted.data.projectName === 'null' || extracted.data.projectName === 'Unknown') {
      extracted.data.projectName = chatResult.chatTitle || 'Unnamed Archive';
    }

    currentExtraction = {
      platform: chatResult.platform,
      data: extracted.data,
      extractedAt: Date.now(),
      sourceUrl: chatResult.url || tab.url || ''
    };

    const existing = findCapsuleForUrl(await getAllCapsules(), currentExtraction.sourceUrl);
    showResult(extracted.data, extracted.usage, existing);

  } catch (err) {
    if (!cancelled()) showError(err.message || 'Something went wrong.');
  }
}

async function saveCurrentExtraction(replaceId) {
  if (!currentExtraction) return;
  try {
    await saveCapsule({ ...currentExtraction, replaceId });
    showState('saved');
    document.getElementById('saved-summary').textContent =
      (replaceId ? 'Updated: ' : '') + (currentExtraction.data.projectName || 'Context saved');
  } catch (err) {
    showError('Failed to save: ' + err.message);
  }
}

document.getElementById('btn-save').addEventListener('click', () => saveCurrentExtraction(null));
document.getElementById('btn-update-existing').addEventListener('click', (e) => saveCurrentExtraction(e.currentTarget.dataset.id));

function showResult(data, usage, existing) {
  const preview = document.getElementById('result-preview');
  preview.innerHTML = `
    <div class="field">
      <span class="label">Project</span>
      <input type="text" id="edit-project-name" value="${escapeHtml(data.projectName || 'Unknown')}" title="Edit Project Name"
             class="inline-edit-input" style="border-bottom-style:solid; color:var(--text-main); text-align:right; font-size:13px; width:150px;">
    </div>
    <div class="field"><span class="label">Goals</span><span>${(data.goals || []).length} found</span></div>
    <div class="field"><span class="label">Tech stack</span><span>${escapeHtml((data.techStack || []).join(', ') || 'None')}</span></div>
    <div class="field"><span class="label">Decisions</span><span>${(data.decisions || []).length} found</span></div>
    ${formatUsage(usage) ? `<div class="field"><span class="label">Tokens</span><span>${escapeHtml(formatUsage(usage))}</span></div>` : ''}
    <div class="field summary"><span>${escapeHtml(data.summary || '')}</span></div>
  `;

  // Same chat saved before: offer to update it (keeps version history)
  const updateBtn = document.getElementById('btn-update-existing');
  const saveBtn = document.getElementById('btn-save');
  updateBtn.classList.toggle('hidden', !existing);
  if (existing) {
    updateBtn.dataset.id = existing.id;
    updateBtn.textContent = `Update "${existing.projectName || 'saved context'}"`;
  }
  saveBtn.className = existing ? 'btn-secondary' : 'btn-primary';
  document.getElementById('btn-save-label').textContent = existing ? 'Save as New' : 'Save to Library';
  
  document.getElementById('edit-project-name').addEventListener('input', (e) => {
    if (currentExtraction) {
      currentExtraction.data.projectName = e.target.value;
    }
  });

  showState('result');
}

function showError(message) {
  document.getElementById('error-message').textContent = message;
  showState('error');
}

function showState(name) {
  if (name !== 'loading') clearInterval(loadingTimer);
  window.scrollTo(0, 0);
  ['idle', 'loading', 'result', 'error', 'saved'].forEach(s => {
    const el = document.getElementById(`state-${s}`);
    if (el) el.classList.toggle('hidden', s !== name);
  });
}

function setLibraryEmptyMessage(text) {
  const empty = document.getElementById('contexts-empty');
  empty.textContent = text;
  empty.classList.toggle('hidden', !text);
}

// The search box and import/export toolbar belong to the list view only
function setLibraryChromeVisible(visible) {
  document.querySelector('#tab-contexts .search-container').classList.toggle('hidden', !visible);
  document.querySelector('#tab-contexts .library-toolbar').classList.toggle('hidden', !visible);
}

async function loadContextsList() {
  setLibraryChromeVisible(true);
  const capsules = await getAllCapsules();
  const list = document.getElementById('contexts-list');
  const empty = document.getElementById('contexts-empty');

  if (capsules.length === 0) {
    list.innerHTML = '';
    setLibraryEmptyMessage('No saved contexts yet. Extract one from a chat, or import a library file.');
    return;
  }

  setLibraryEmptyMessage('');
  list.innerHTML = capsules.sort((a,b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)).map((c, i) => `
    <div class="capsule-item animated" style="animation-delay: ${i * 0.05}s" data-id="${escapeHtml(c.id)}">
      <div class="capsule-item-top">
        <span class="capsule-name">${escapeHtml(c.projectName || 'Unnamed')}</span>
        <div style="display: flex; align-items: center; gap: 6px;">
          <span class="capsule-platform">${escapeHtml(c.platform)}</span>
          ${c.sourceUrl ? `
            <span class="btn-source-icon" data-url="${escapeHtml(c.sourceUrl)}" style="cursor: pointer; display: inline-flex; align-items: center; color: var(--text-muted); opacity: 0.7; transition: opacity 0.2s;" title="Open original chat thread">
              <svg style="width: 11px; height: 11px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                <polyline points="15 3 21 3 21 9"/>
                <line x1="10" y1="14" x2="21" y2="3"/>
              </svg>
            </span>
          ` : ''}
        </div>
      </div>
      <div class="capsule-meta">${new Date(c.createdAt).toLocaleDateString()}</div>
      <div class="capsule-tags">
        ${(c.techStack || []).slice(0, 4).map(t => {
          const cleanTag = t.length > 25 ? t.slice(0, 25) + '...' : t;
          return `<span class="tag">${escapeHtml(cleanTag)}</span>`;
        }).join('')}
      </div>
      <div class="capsule-actions">
        <button class="btn-secondary btn-view" data-id="${c.id}">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          View
        </button>
        <button class="btn-danger btn-delete" data-id="${c.id}">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
          Delete
        </button>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('.btn-view').forEach(btn => {
    btn.addEventListener('click', () => viewContext(btn.dataset.id));
  });

  list.querySelectorAll('.btn-source-icon').forEach(icon => {
    icon.addEventListener('click', (e) => {
      e.stopPropagation();
      chrome.tabs.create({ url: icon.dataset.url });
    });
  });

  list.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const name = btn.closest('.capsule-item')?.querySelector('.capsule-name')?.textContent || 'this context';
      const { ok } = await showConfirm(`Delete "${name}"? This can't be undone.`, { confirmLabel: 'Delete' });
      if (!ok) return;
      try {
        await deleteCapsule(btn.dataset.id);
      } catch (err) {
        alert('Delete failed: ' + err.message);
      }
      loadContextsList();
    });
  });
}

// Capsule detail sections; empty ones are left out
function detailSections(c) {
  const block = (label, inner) => `
    <div class="detail-block fade-in">
      <div class="detail-label">${label}</div>
      ${inner}
    </div>`;
  const text = (label, value) => value ? block(label, `<div class="detail-val">${escapeHtml(value)}</div>`) : '';
  const list = (label, items) => items?.length ? block(label, `<ul>${items.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`) : '';
  const vault = c.codeVault?.length ? block('Code Vault', c.codeVault.map(cv => `
        <div class="code-vault-block">
          <div class="code-vault-header">
            <span>${escapeHtml(cv.filename || 'Snippet')}</span>
            <span>${escapeHtml(cv.language || 'Code')}</span>
          </div>
          <pre class="code-vault-pre"><code>${escapeHtml(cv.code)}</code></pre>
        </div>`).join('')) : '';
  return [
    text('Executive Summary', c.summary),
    text('Technology Stack', (c.techStack || []).join(' / ')),
    list('Strategic Goals', c.goals),
    list('Architectural Decisions', c.decisions),
    list('Constraints', c.constraints),
    list('Avoid', c.avoidList),
    list('Open Questions', c.openQuestions),
    text('Tone', c.tone),
    text('Deadline', c.deadline),
    vault
  ].join('');
}

async function viewContext(id) {
  const capsules = await getAllCapsules();
  const c = capsules.find(x => x.id === id);
  if (!c) return;
  setLibraryChromeVisible(false);

  const ageDays = Math.floor((Date.now() - (c.updatedAt || c.createdAt)) / (1000 * 60 * 60 * 24));
  const stalenessWarning = ageDays > 30 ? 
    `<div class="warning-banner fade-in">
       <svg class="warning-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
       Archive is ${ageDays} days old. Verify dependencies before injecting.
     </div>` 
    : '';

  const list = document.getElementById('contexts-list');
  list.innerHTML = `
    <div style="display: flex; gap: 6px; margin-bottom: 24px;" class="fade-in">
      <button id="btn-back" class="btn-secondary" style="flex: 1; padding: 10px 2px; font-size: 10px; gap: 4px;">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:12px; height:12px;"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
        Back
      </button>
      ${c.sourceUrl ? `
      <button id="btn-source-link" class="btn-secondary" style="flex: 1; padding: 10px 2px; font-size: 10px; gap: 4px;">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:12px; height:12px;">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
          <polyline points="15 3 21 3 21 9"/>
          <line x1="10" y1="14" x2="21" y2="3"/>
        </svg>
        Link
      </button>
      ` : ''}
      <button id="btn-export" class="btn-secondary" style="flex: 1; padding: 10px 2px; font-size: 10px; gap: 4px;">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:12px; height:12px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        MD
      </button>
      <button id="btn-export-json" class="btn-secondary" style="flex: 1; padding: 10px 2px; font-size: 10px; gap: 4px;">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:12px; height:12px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        JSON
      </button>
    </div>
    ${stalenessWarning}
    ${c.history?.length ? `<p class="hint" style="margin: 0 0 12px;">Updated ${new Date(c.updatedAt).toLocaleDateString()} · ${c.history.length} previous version${c.history.length === 1 ? '' : 's'} kept (included in JSON export)</p>` : ''}
    <div class="inject-sections">
      <div class="detail-label">Include when injecting</div>
      <div id="inject-section-list" class="checkbox-list"></div>
      <div id="inject-estimate" class="inject-estimate"></div>
    </div>
    <button id="btn-inject" class="btn-primary" data-id="${c.id}">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      Inject Context
    </button>
    <p id="inject-status" class="inject-status" role="status" aria-live="polite"></p>
    
    <div class="detail-block fade-in" style="animation-delay: 0.1s;">
      <div class="detail-label">Project Identity</div>
      <input type="text" id="view-project-name" value="${escapeHtml(c.projectName || 'Unknown')}" title="Rename Project"
             class="inline-edit-input" style="color:var(--text-main); font-family:'Playfair Display', serif; font-size:16px; width:100%; padding-bottom:4px;">
    </div>
    ${detailSections(c)}
  `;

  document.getElementById('btn-back').addEventListener('click', loadContextsList);

  if (c.sourceUrl) {
    const btnSource = document.getElementById('btn-source-link');
    if (btnSource) {
      btnSource.addEventListener('click', () => {
        chrome.tabs.create({ url: c.sourceUrl });
      });
    }
  }

  document.getElementById('view-project-name').addEventListener('change', async (e) => {
    try {
      const updated = await updateCapsule(id, { projectName: e.target.value });
      c.projectName = updated.projectName; // update local ref
    } catch (err) {
      alert('Rename failed: ' + err.message);
    }
  });

  // Section picker (remembered across capsules) with a live token estimate
  const selected = new Set(await getInjectSections());
  const sectionList = document.getElementById('inject-section-list');
  const updateEstimate = () => {
    const tokens = estimateTokens(formatCapsuleForInject(c, [...selected]));
    document.getElementById('inject-estimate').textContent = `≈ ${tokens.toLocaleString()} tokens`;
  };
  INJECT_SECTIONS.forEach(section => {
    const row = document.createElement('label');
    row.className = 'checkbox-row';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = selected.has(section.id);
    box.addEventListener('change', () => {
      if (box.checked) selected.add(section.id); else selected.delete(section.id);
      chrome.storage.local.set({ [INJECT_SECTIONS_KEY]: [...selected] });
      updateEstimate();
    });
    row.append(box, document.createTextNode(section.label));
    sectionList.appendChild(row);
  });
  updateEstimate();

  document.getElementById('btn-export').addEventListener('click', () => {
    const md = formatCapsuleForInject(c, INJECT_SECTIONS.map(s => s.id));
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    chrome.downloads.download({ url, filename: `${(c.projectName || 'context').replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md` });
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const json = JSON.stringify(c, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    chrome.downloads.download({ url, filename: `${(c.projectName || 'context').replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json` });
  });

  document.getElementById('btn-inject').addEventListener('click', async () => {
    // Same stale-context warning as the floating widget (shared opt-out list)
    if (ageDays > 30) {
      const { skipped_stale_capsules: skippedList = [] } = await chrome.storage.local.get('skipped_stale_capsules');
      if (!skippedList.includes(c.id)) {
        const { ok, checked } = await showConfirm(
          'This context is over 30 days old and might contain outdated decisions. Inject anyway?',
          { checkboxLabel: "Don't warn again for this context", confirmLabel: 'Inject anyway' }
        );
        if (!ok) return;
        if (checked) await chrome.storage.local.set({ skipped_stale_capsules: [...skippedList, c.id] });
      }
    }
    const formatted = formatCapsuleForInject(c, [...selected]);
    const injectBtn = document.getElementById('btn-inject');
    const status = document.getElementById('inject-status');
    const idleLabel = injectBtn.innerHTML;
    const setStatus = (text, kind = '') => {
      status.textContent = text;
      status.className = `inject-status ${kind}`.trim();
    };
    const fail = (message) => {
      injectBtn.disabled = false;
      injectBtn.classList.remove('is-busy', 'is-done');
      injectBtn.innerHTML = idleLabel;
      setStatus(message, 'is-error');
    };

    injectBtn.disabled = true;
    injectBtn.classList.add('is-busy');
    injectBtn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span> Injecting…';
    setStatus('Connecting to the chat tab…');

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) return fail('Could not detect the active tab.');

    const canInject = await ensureContentScript(tab.id);
    if (!canInject) return fail('Open a Claude, ChatGPT, Gemini or DeepSeek chat in this tab, then try again.');

    const site = document.getElementById('platform-badge').textContent;
    setStatus(`Adding context to ${site && site !== 'Unsupported' ? site : 'the chat'}…`);
    const result = await chrome.tabs.sendMessage(tab.id, {
      action: 'injectText',
      text: formatted
    }).catch(err => ({ success: false, error: 'Could not reach the page: ' + err.message }));

    if (!result.success) return fail(result.error || 'Inject failed.');

    injectBtn.classList.remove('is-busy');
    injectBtn.classList.add('is-done');
    injectBtn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Injected';
    setStatus('Added to the chat box. Review it, then press send.', 'is-success');
    setTimeout(() => window.close(), 350);
  });
}

// ── Library export / import ──
document.getElementById('btn-export-library').addEventListener('click', async () => {
  const capsules = await getAllCapsules();
  const library = { format: 'contextos-library', version: 1, exportedAt: new Date().toISOString(), capsules };
  const url = URL.createObjectURL(new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' }));
  chrome.downloads.download({ url, filename: `contextos-library-${new Date().toISOString().slice(0, 10)}.json` });
});

document.getElementById('btn-import-library').addEventListener('click', () => {
  document.getElementById('import-library-file').click();
});

document.getElementById('import-library-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const library = JSON.parse(await file.text());
    const { imported, skipped } = await sendBackgroundMessage({ action: 'importCapsules', library }, 'Import failed');
    alert(`Imported ${imported} context${imported === 1 ? '' : 's'}` + (skipped ? ` (${skipped} skipped as duplicates or invalid).` : '.'));
    loadContextsList();
  } catch (err) {
    alert('Import failed: ' + (err instanceof SyntaxError ? 'the file is not valid JSON.' : err.message));
  }
});

// ── Floating button settings ──
const WIDGET_PLATFORMS = [['claude', 'Claude'], ['chatgpt', 'ChatGPT'], ['gemini', 'Gemini'], ['deepseek', 'DeepSeek']];

chrome.storage.local.get(['contextos_hidden_platforms', 'contextos_widget_side'], (res) => {
  const hidden = new Set(res.contextos_hidden_platforms || []);
  const listEl = document.getElementById('widget-platforms');
  WIDGET_PLATFORMS.forEach(([id, label]) => {
    const row = document.createElement('label');
    row.className = 'checkbox-row';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = !hidden.has(id);
    box.addEventListener('change', () => {
      if (box.checked) hidden.delete(id); else hidden.add(id);
      chrome.storage.local.set({ contextos_hidden_platforms: [...hidden] });
    });
    row.append(box, document.createTextNode(label));
    listEl.appendChild(row);
  });

  const sideSelect = document.getElementById('widget-side');
  sideSelect.value = res.contextos_widget_side === 'left' ? 'left' : 'right';
  sideSelect.addEventListener('change', () => chrome.storage.local.set({ contextos_widget_side: sideSelect.value }));
});

// ── Saved / error state actions ──
document.getElementById('btn-saved-library').addEventListener('click', () => switchTab('contexts'));
document.getElementById('btn-saved-done').addEventListener('click', () => showState('idle'));
document.getElementById('btn-error-back').addEventListener('click', () => showState('idle'));

// Sticky tab bar sits right under the sticky header
document.documentElement.style.setProperty('--header-height', `${document.querySelector('.header').offsetHeight}px`);
