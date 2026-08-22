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
  try {
    await chrome.tabs.sendMessage(tabId, { action: 'ping' });
    return true;
  } catch (e) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: [
          "utils/dom.js",
          "content/extractors/claude.js",
          "content/extractors/chatgpt.js",
          "content/extractors/gemini.js",
          "content/extractors/deepseek.js",
          "content/content.js"
        ]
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
    azure: ['key', 'endpoint', 'azure-deployment', 'azure-version'],
    custom: ['key', 'model', 'endpoint']
  };

  function updateSettingsFieldsVisibility(provider) {
    document.getElementById('group-key').classList.add('hidden');
    document.getElementById('group-model').classList.add('hidden');
    document.getElementById('group-endpoint').classList.add('hidden');
    document.getElementById('group-azure-deployment').classList.add('hidden');
    document.getElementById('group-azure-version').classList.add('hidden');

    const activeFields = providerFields[provider] || [];
    activeFields.forEach(f => {
      const el = document.getElementById(`group-${f}`);
      if (el) el.classList.remove('hidden');
    });
  }

  function setDefaultPlaceholders(provider) {
    const defaults = {
      openai: { model: 'gpt-4o-mini' },
      anthropic: { model: 'claude-3-5-sonnet-20240620' },
      gemini: { model: 'gemini-1.5-flash' },
      deepseek: { model: 'deepseek-chat' },
      ollama: { model: 'llama3', endpoint: 'http://localhost:11434/v1' },
      perplexity: { model: 'sonar' },
      openrouter: { model: 'meta-llama/llama-3-8b-instruct:free', endpoint: 'https://openrouter.ai/api/v1' },
      azure: { apiVersion: '2024-02-15-preview' },
      custom: {}
    };
    const keyInput = document.getElementById('settings-key');
    const modelInput = document.getElementById('settings-model');
    const endpointInput = document.getElementById('settings-endpoint');
    const azureDeploymentInput = document.getElementById('settings-azure-deployment');
    const azureVersionInput = document.getElementById('settings-azure-version');

    if (defaults[provider]) {
      if (defaults[provider].model && modelInput) modelInput.value = defaults[provider].model;
      if (defaults[provider].endpoint && endpointInput) endpointInput.value = defaults[provider].endpoint;
      if (defaults[provider].apiVersion && azureVersionInput) azureVersionInput.value = defaults[provider].apiVersion;
    }
  }


  // Settings View helpers
  function refreshSettingsUI(activeProvider, providerKeys) {
    const savedView = document.getElementById('settings-saved-view');
    const editView = document.getElementById('settings-edit-view');
    const savedProviderDisp = document.getElementById('saved-provider-display');
    const savedModelDisp = document.getElementById('saved-model-display');

    if (!savedView || !editView) return;

    const hasConfig = providerKeys[activeProvider] && 
                      (providerKeys[activeProvider].apiKey || 
                       (activeProvider === 'ollama' && providerKeys[activeProvider].endpoint));

    if (hasConfig) {
      if (savedProviderDisp) savedProviderDisp.textContent = activeProvider;
      let modelName = providerKeys[activeProvider].model;
      if (!modelName) {
        if (activeProvider === 'openai') modelName = 'gpt-4o-mini';
        else if (activeProvider === 'anthropic') modelName = 'claude-3-5-sonnet-20240620';
        else if (activeProvider === 'gemini') modelName = 'gemini-1.5-flash';
        else if (activeProvider === 'deepseek') modelName = 'deepseek-chat';
        else if (activeProvider === 'ollama') modelName = 'llama3';
        else if (activeProvider === 'perplexity') modelName = 'sonar';
        else if (activeProvider === 'openrouter') modelName = 'meta-llama/llama-3-8b-instruct:free';
      }
      if (savedModelDisp) savedModelDisp.textContent = modelName || 'Standard model';
      savedView.classList.remove('hidden');
      editView.classList.add('hidden');
    } else {
      savedView.classList.add('hidden');
      editView.classList.remove('hidden');
    }
  }

  const providerSelect = document.getElementById('settings-provider');
  const keyInput = document.getElementById('settings-key');
  const modelInput = document.getElementById('settings-model');
  const endpointInput = document.getElementById('settings-endpoint');
  const azureDeploymentInput = document.getElementById('settings-azure-deployment');
  const azureVersionInput = document.getElementById('settings-azure-version');
  const saveBtn = document.getElementById('btn-save-settings');
  const statusEl = document.getElementById('settings-status');

  const btnEditSettings = document.getElementById('btn-edit-settings');
  const btnSaveAnyway = document.getElementById('btn-save-anyway');
  const btnEditKeyError = document.getElementById('btn-edit-key-error');
  const saveActions = document.getElementById('settings-save-actions');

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
      const provider = providerSelect.value;
      const config = {
        apiKey: keyInput ? keyInput.value.trim() : '',
        model: modelInput ? modelInput.value.trim() : '',
        endpoint: endpointInput ? endpointInput.value.trim() : '',
        deployment: azureDeploymentInput ? azureDeploymentInput.value.trim() : '',
        apiVersion: azureVersionInput ? azureVersionInput.value.trim() : ''
      };

      if (saveActions) saveActions.classList.add('hidden');
      if (statusEl) {
        statusEl.textContent = 'Saved!';
        statusEl.style.color = '#10b981';
        statusEl.classList.remove('hidden');
      }

      chrome.storage.local.get(['contextos_provider_keys'], (res) => {
        const providerKeys = res.contextos_provider_keys || {};
        providerKeys[provider] = config;
        
        chrome.storage.local.set({
          contextos_active_provider: provider,
          contextos_provider_keys: providerKeys
        }, () => {
          setTimeout(() => {
            if (statusEl) statusEl.classList.add('hidden');
            refreshSettingsUI(provider, providerKeys);
          }, 1000);
        });
      });
    });
  }

  if (providerSelect && saveBtn) {
    // Load saved configurations
    chrome.storage.local.get(['contextos_active_provider', 'contextos_provider_keys'], (res) => {
      let activeProvider = res.contextos_active_provider || 'openai';
      if (activeProvider === 'default') activeProvider = 'openai';
      const providerKeys = res.contextos_provider_keys || {};

      providerSelect.value = activeProvider;
      updateSettingsFieldsVisibility(activeProvider);

      if (providerKeys[activeProvider]) {
        const config = providerKeys[activeProvider];
        if (keyInput) keyInput.value = config.apiKey || '';
        if (modelInput) modelInput.value = config.model || '';
        if (endpointInput) endpointInput.value = config.endpoint || '';
        if (azureDeploymentInput) azureDeploymentInput.value = config.deployment || '';
        if (azureVersionInput) azureVersionInput.value = config.apiVersion || '';
      } else {
        if (keyInput) keyInput.value = '';
        if (modelInput) modelInput.value = '';
        if (endpointInput) endpointInput.value = '';
        if (azureDeploymentInput) azureDeploymentInput.value = '';
        if (azureVersionInput) azureVersionInput.value = '';
        setDefaultPlaceholders(activeProvider);
      }

      // Refresh Saved / Edit view split
      refreshSettingsUI(activeProvider, providerKeys);

      // Redirect new users directly to settings if not configured
      const hasConfig = providerKeys[activeProvider] && 
                        (providerKeys[activeProvider].apiKey || 
                         (activeProvider === 'ollama' && providerKeys[activeProvider].endpoint));
      if (!hasConfig) {
        switchTab('settings');
      }
    });

    providerSelect.addEventListener('change', (e) => {
      const provider = e.target.value;
      updateSettingsFieldsVisibility(provider);
      
      chrome.storage.local.get(['contextos_provider_keys'], (res) => {
        const providerKeys = res.contextos_provider_keys || {};
        if (providerKeys[provider]) {
          const config = providerKeys[provider];
          if (keyInput) keyInput.value = config.apiKey || '';
          if (modelInput) modelInput.value = config.model || '';
          if (endpointInput) endpointInput.value = config.endpoint || '';
          if (azureDeploymentInput) azureDeploymentInput.value = config.deployment || '';
          if (azureVersionInput) azureVersionInput.value = config.apiVersion || '';
        } else {
          if (keyInput) keyInput.value = '';
          if (modelInput) modelInput.value = '';
          if (endpointInput) endpointInput.value = '';
          if (azureDeploymentInput) azureDeploymentInput.value = '';
          if (azureVersionInput) azureVersionInput.value = '';
          setDefaultPlaceholders(provider);
        }

        // Auto-save the active provider immediately on change
        chrome.storage.local.set({
          contextos_active_provider: provider
        }, () => {
          // Toggle Saved vs Edit view immediately on tab change
          refreshSettingsUI(provider, providerKeys);
        });
      });
    });

    // Auto-save input details dynamically as they type to prevent loss when popup closes
    const inputsToWatch = [keyInput, modelInput, endpointInput, azureDeploymentInput, azureVersionInput];
    inputsToWatch.forEach(inputEl => {
      if (inputEl) {
        inputEl.addEventListener('input', () => {
          const provider = providerSelect.value;
          chrome.storage.local.get(['contextos_provider_keys'], (res) => {
            const providerKeys = res.contextos_provider_keys || {};
            providerKeys[provider] = {
              apiKey: keyInput ? keyInput.value : '',
              model: modelInput ? modelInput.value.trim() : '',
              endpoint: endpointInput ? endpointInput.value.trim() : '',
              deployment: azureDeploymentInput ? azureDeploymentInput.value.trim() : '',
              apiVersion: azureVersionInput ? azureVersionInput.value.trim() : ''
            };
            chrome.storage.local.set({
              contextos_active_provider: provider,
              contextos_provider_keys: providerKeys
            });
          });
        });
      }
    });

    saveBtn.addEventListener('click', () => {
      const provider = providerSelect.value;
      const config = {
        apiKey: keyInput ? keyInput.value.trim() : '',
        model: modelInput ? modelInput.value.trim() : '',
        endpoint: endpointInput ? endpointInput.value.trim() : '',
        deployment: azureDeploymentInput ? azureDeploymentInput.value.trim() : '',
        apiVersion: azureVersionInput ? azureVersionInput.value.trim() : ''
      };

      if (statusEl) {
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
          }
          if (saveActions) saveActions.classList.remove('hidden');
        } else {
          if (statusEl) {
            statusEl.textContent = 'Key Verified & Saved!';
            statusEl.style.color = '#10b981';
          }
          
          chrome.storage.local.get(['contextos_provider_keys'], (res) => {
            const providerKeys = res.contextos_provider_keys || {};
            providerKeys[provider] = config;
            
            chrome.storage.local.set({
              contextos_active_provider: provider,
              contextos_provider_keys: providerKeys
            }, () => {
              setTimeout(() => {
                if (statusEl) statusEl.classList.add('hidden');
                refreshSettingsUI(provider, providerKeys);
              }, 1000);
            });
          });
        }
      });
    });
  }
});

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
  if (tabId === 'contexts') loadContextsList();
}

document.querySelectorAll('.nav-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    if (tab.dataset.tab !== 'settings') {
      chrome.storage.local.get(['contextos_active_provider', 'contextos_provider_keys'], (res) => {
        const activeProvider = res.contextos_active_provider || 'openai';
        const providerKeys = res.contextos_provider_keys || {};
        const hasConfig = providerKeys[activeProvider] && 
                          (providerKeys[activeProvider].apiKey || 
                           (activeProvider === 'ollama' && providerKeys[activeProvider].endpoint));
        
        if (!hasConfig) {
          alert("Please configure and verify your API settings first.");
          switchTab('settings');
        } else {
          switchTab(tab.dataset.tab);
        }
      });
    } else {
      switchTab(tab.dataset.tab);
    }
  });
});

function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

let searchTimeout = null;
document.getElementById('search-contexts').addEventListener('input', (e) => {
  const query = e.target.value.trim().toLowerCase();
  
  if (searchTimeout) clearTimeout(searchTimeout);
  
  if (!query) {
    document.querySelectorAll('.capsule-item').forEach(el => {
      el.style.display = 'block';
    });
    // Re-sort by date if query cleared
    loadContextsList();
    return;
  }

  // Fast initial text search
  document.querySelectorAll('.capsule-item').forEach(el => {
    const text = el.innerText.toLowerCase();
    el.style.display = text.includes(query) ? 'block' : 'none';
  });

  // Debounced Semantic Search
  searchTimeout = setTimeout(async () => {
    try {
      const res = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'generateEmbedding', text: query }, resolve);
      });
      
      if (res && res.success && res.embedding) {
        const queryEmbedding = res.embedding;
        const capsules = await getAllCapsules();
        
        const scores = capsules.map(c => {
          let score = 0;
          if (c.embedding && c.embedding.length > 0) {
            score = cosineSimilarity(queryEmbedding, c.embedding);
          } else {
            const text = (c.projectName + ' ' + (c.summary||'')).toLowerCase();
            score = text.includes(query) ? 0.3 : 0;
          }
          return { id: c.id, score };
        });

        const threshold = 0.25; 
        const validScores = scores.filter(s => s.score > threshold).sort((a,b) => b.score - a.score);
        
        const list = document.getElementById('contexts-list');
        const items = Array.from(list.querySelectorAll('.capsule-item'));
        
        items.forEach(el => el.style.display = 'none');
        
        validScores.forEach(s => {
          const el = items.find(i => i.dataset.id === s.id);
          if (el) {
            el.style.display = 'block';
            list.appendChild(el);
          }
        });
        
        document.getElementById('contexts-empty').classList.toggle('hidden', validScores.length > 0);
      }
    } catch (err) {
      console.error('Semantic search failed', err);
    }
  }, 500);
});

document.getElementById('btn-extract').addEventListener('click', () => extractContext('normal'));
document.getElementById('btn-extract-deep').addEventListener('click', () => extractContext('deep'));
document.getElementById('btn-retry').addEventListener('click', () => extractContext(lastMode));
document.getElementById('btn-retry-error').addEventListener('click', () => extractContext(lastMode));

async function extractContext(mode = 'normal') {
  if (typeof mode !== 'string') mode = lastMode;
  lastMode = mode;
  
  showState('loading');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) throw new Error("Could not detect active tab.");
    
    const canInject = await ensureContentScript(tab.id);
    if (!canInject) throw new Error("Cannot run on this page. Navigate to a supported AI chat.");

    const chatResult = await chrome.tabs.sendMessage(tab.id, { action: 'extractChat' }).catch(err => ({
      error: 'Communication failed: ' + err.message,
      messages: []
    }));
    
    if (chatResult.error || !chatResult.messages || chatResult.messages.length === 0) {
      showError(chatResult.error || 'Could not read the chat. Make sure you have an active conversation on this page.');
      return;
    }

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

    if (!extracted.success) {
      showError('AI extraction failed. ' + extracted.error);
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

    showResult(extracted.data);

  } catch (err) {
    showError(err.message || 'Something went wrong.');
  }
}

document.getElementById('btn-save').addEventListener('click', async () => {
  if (!currentExtraction) return;
  
  try {
    await saveCapsule(currentExtraction);
    showState('saved');
    document.getElementById('saved-summary').textContent = 
      currentExtraction.data.projectName || 'Context saved';
  } catch (err) {
    showError('Failed to save: ' + err.message);
  }
});

function showResult(data) {
  const preview = document.getElementById('result-preview');
  preview.innerHTML = `
    <div class="field">
      <span class="label">Project</span>
      <input type="text" id="edit-project-name" value="${escapeHtml(data.projectName || 'Unknown')}" title="Edit Project Name"
             style="background:transparent; border:none; border-bottom:1px solid #333; color:white; text-align:right; font-family:inherit; font-size:13px; width:150px; outline:none; transition: border-color 0.2s;"
             onfocus="this.style.borderColor='#6366f1'" onblur="this.style.borderColor='#333'">
    </div>
    <div class="field"><span class="label">Goals</span><span>${(data.goals || []).length} found</span></div>
    <div class="field"><span class="label">Tech stack</span><span>${escapeHtml((data.techStack || []).join(', ') || 'None')}</span></div>
    <div class="field"><span class="label">Decisions</span><span>${(data.decisions || []).length} found</span></div>
    <div class="field summary"><span>${escapeHtml(data.summary || '')}</span></div>
  `;
  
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
  ['idle', 'loading', 'result', 'error', 'saved'].forEach(s => {
    const el = document.getElementById(`state-${s}`);
    if (el) el.classList.toggle('hidden', s !== name);
  });
}

async function loadContextsList() {
  const capsules = await getAllCapsules();
  const list = document.getElementById('contexts-list');
  const empty = document.getElementById('contexts-empty');

  if (capsules.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  list.innerHTML = capsules.sort((a,b) => b.createdAt - a.createdAt).map((c, i) => `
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
      await deleteCapsule(btn.dataset.id);
      loadContextsList();
    });
  });
}

function formatCapsuleForInject(capsule) {
  const lines = [];
  lines.push('## Context for this conversation');
  lines.push('');
  if (capsule.projectName) { lines.push(`**Project:** ${capsule.projectName}`); lines.push(''); }
  if (capsule.goals?.length > 0) { lines.push('**Goals:**'); capsule.goals.forEach(g => lines.push(`- ${g}`)); lines.push(''); }
  if (capsule.techStack?.length > 0) { lines.push(`**Tech stack:** ${capsule.techStack.join(', ')}`); lines.push(''); }
  if (capsule.constraints?.length > 0) { lines.push('**Constraints:**'); capsule.constraints.forEach(c => lines.push(`- ${c}`)); lines.push(''); }
  if (capsule.decisions?.length > 0) { lines.push('**Previous decisions:**'); capsule.decisions.forEach(d => lines.push(`- ${d}`)); lines.push(''); }
  if (capsule.avoidList?.length > 0) { lines.push('**Never suggest or use:**'); capsule.avoidList.forEach(a => lines.push(`- ${a}`)); lines.push(''); }
  if (capsule.tone) { lines.push(`**Tone:** ${capsule.tone}`); lines.push(''); }
  
  if (capsule.codeVault?.length > 0) {
    lines.push('**Code Vault (Reference):**');
    capsule.codeVault.forEach(cv => {
      lines.push(`\n_${cv.filename || 'Snippet'} (${cv.language})_`);
      lines.push('```' + (cv.language || ''));
      lines.push(cv.code);
      lines.push('```');
    });
    lines.push('');
  }
  
  lines.push('---');
  lines.push('');
  lines.push('Now continuing from this context:');
  lines.push('');
  return lines.join('\n');
}

async function viewContext(id) {
  const capsules = await getAllCapsules();
  const c = capsules.find(x => x.id === id);
  if (!c) return;

  const ageDays = Math.floor((Date.now() - c.createdAt) / (1000 * 60 * 60 * 24));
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
    <button id="btn-inject" class="btn-primary" data-id="${c.id}" style="margin-bottom: 24px;">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      Inject Context
    </button>
    
    <div class="detail-block fade-in" style="animation-delay: 0.1s;">
      <div class="detail-label">Project Identity</div>
      <input type="text" id="view-project-name" value="${escapeHtml(c.projectName || 'Unknown')}" title="Rename Project"
             style="background:transparent; border:none; border-bottom:1px dashed #333; color:var(--text-main); font-family:'Playfair Display', serif; font-size:16px; width:100%; outline:none; transition: border-color 0.2s; padding-bottom:4px;"
             onfocus="this.style.borderColor='#6366f1'" onblur="this.style.borderColor='#333'">
    </div>
    <div class="detail-block fade-in" style="animation-delay: 0.15s;">
      <div class="detail-label">Executive Summary</div>
      <div class="detail-val" style="font-family:'Inter', sans-serif;">${escapeHtml(c.summary || 'None')}</div>
    </div>
    <div class="detail-block fade-in" style="animation-delay: 0.2s;">
      <div class="detail-label">Technology Stack</div>
      <div class="detail-val" style="font-family:'Inter', sans-serif;">${escapeHtml((c.techStack || []).join(' / ') || 'None')}</div>
    </div>
    ${(c.codeVault && c.codeVault.length > 0) ? `
    <div class="detail-block fade-in" style="animation-delay: 0.25s;">
      <div class="detail-label">Code Vault</div>
      ${c.codeVault.map(cv => `
        <div class="code-vault-block">
          <div class="code-vault-header">
            <span>${escapeHtml(cv.filename || 'Snippet')}</span>
            <span>${escapeHtml(cv.language || 'Code')}</span>
          </div>
          <pre class="code-vault-pre"><code>${escapeHtml(cv.code)}</code></pre>
        </div>
      `).join('')}
    </div>` : ''}
    <div class="detail-block fade-in" style="animation-delay: 0.3s;">
      <div class="detail-label">Strategic Goals</div>
      <ul>${(c.goals || []).map(g => `<li>${escapeHtml(g)}</li>`).join('')}</ul>
    </div>
    <div class="detail-block fade-in" style="animation-delay: 0.35s;">
      <div class="detail-label">Architectural Decisions</div>
      <ul>${(c.decisions || []).map(d => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
    </div>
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
    const caps = await getAllCapsules();
    const idx = caps.findIndex(x => x.id === id);
    if (idx !== -1) {
      caps[idx].projectName = e.target.value;
      await chrome.storage.local.set({ contextos_capsules: caps });
      c.projectName = e.target.value; // update local ref
    }
  });

  document.getElementById('btn-export').addEventListener('click', () => {
    const md = formatCapsuleForInject(c);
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
    const formatted = formatCapsuleForInject(c);
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || !tab.id) {
      alert('Could not detect active tab.');
      return;
    }

    const canInject = await ensureContentScript(tab.id);
    if (!canInject) {
      alert('Cannot inject into this page. Navigate to a supported AI chat.');
      return;
    }

    const result = await chrome.tabs.sendMessage(tab.id, {
      action: 'injectText',
      text: formatted
    }).catch(err => ({ success: false, error: 'Communication failed: ' + err.message }));

    if (result.success) {
      window.close();
    } else {
      alert('Inject failed: ' + result.error);
    }
  });
}
