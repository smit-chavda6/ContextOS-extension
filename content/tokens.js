// Token estimate ring, input token counter, archive suggestion and the page
// MutationObserver that keeps them current.

// ── Tier 1 Features: Token Estimator, Counter, and Archiver ──

const PLATFORM_LIMITS = {
  chatgpt: 128000,
  claude: 200000,
  gemini: 1000000,
  deepseek: 64000
};

let apiConversationTokens = null;

let claudePromptCacheUntil = null;

let lastTokenCount = 0;

// recount: false skips re-reading the conversation (a full DOM scan) and
// only re-renders the ring/tooltip/badges from the last count. The 1s
// timer tick uses that; real recounts come from DOM mutations or API data.
// Text of the chat area for the token estimate. Uses textContent (no
// layout pass, unlike innerText or running the message extractors) and
// leaves out the user's own draft in the composer.
function conversationTextForCount() {
  const root = document.querySelector('main') || document.body;
  let text = root.textContent || '';
  const editor = getEditorElement();
  if (editor && root.contains(editor)) {
    const draft = editor.value ?? editor.textContent ?? '';
    if (draft) text = text.replace(draft, '');
  }
  return text;
}

function updateTokenTracking({ recount = true } = {}) {
  const platform = detectPlatform();

  if (recount) {
    if (platform === 'claude' && apiConversationTokens !== null) {
      lastTokenCount = apiConversationTokens;
    } else {
      lastTokenCount = estimateTokens(conversationTextForCount());
    }
  }
  const tokenCount = lastTokenCount;

  const limit = PLATFORM_LIMITS[platform] || 100000;
  const percent = Math.min(100, Math.max(0, (tokenCount / limit) * 100));

  const fillCircle = uiEl('contextos-progress-ring-fill');
  if (fillCircle) {
    const circ = 2 * Math.PI * 23.5; // ~147.65
    const offset = circ - (percent / 100) * circ;
    fillCircle.setAttribute('stroke-dashoffset', offset);
    
    // Color thresholds
    if (percent >= 80) {
      fillCircle.setAttribute('stroke', '#ef4444'); // Red/Danger
      showArchiveSuggestion();
    } else if (percent >= 60) {
      fillCircle.setAttribute('stroke', '#f59e0b'); // Amber/Warning
    } else {
      fillCircle.setAttribute('stroke', '#10b981'); // Green/Success
    }
  }

  // Update rich tooltip
  const tooltipEl = uiEl('contextos-token-tooltip');
  if (tooltipEl) {
    let html = `<div style="font-weight: 600; margin-bottom: 2px;">Context: ~${tokenCount.toLocaleString()} / ${limit.toLocaleString()} tokens (${percent.toFixed(1)}%, estimated)</div>`;
    
    if (platform === 'claude') {
      if (claudeUsageMetrics) {
        const usage = extractClaudeUsage(claudeUsageMetrics);
        const remaining = usage.remaining;
        const resetsAtStr = usage.resetsAt;
        
        let resetText = 'N/A';
        if (resetsAtStr) {
          const resetsAt = new Date(resetsAtStr);
          const timeDiff = Math.max(0, resetsAt.getTime() - Date.now());
          const hours = Math.floor(timeDiff / (1000 * 60 * 60));
          const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
          resetText = `${hours}h ${minutes}m`;
        }
        
        html += `<div style="font-weight: 500; border-top: 1px solid var(--border); margin-top: 4px; padding-top: 4px; color: var(--warning, #f59e0b);">Remaining Quota: ${escapeHtml(remaining)} (Reset in ${resetText})</div>`;
      }
      
      let cacheTimerText = '';
      if (claudePromptCacheUntil && Date.now() < claudePromptCacheUntil) {
        const msLeft = claudePromptCacheUntil - Date.now();
        const secLeft = Math.max(0, Math.ceil(msLeft / 1000));
        const min = Math.floor(secLeft / 60);
        const sec = secLeft % 60;
        cacheTimerText = `${min}:${sec.toString().padStart(2, '0')}`;
      }
      
      html += `<div style="font-weight: 500; border-top: 1px solid var(--border); margin-top: 4px; padding-top: 4px; color: ${cacheTimerText ? '#10b981' : 'var(--text-muted)'};">Prompt Cache (est.): ${cacheTimerText ? `Active (Expires in ${cacheTimerText})` : 'Inactive'}</div>`;
    }
    
    tooltipEl.innerHTML = html;
  }

  // Update Badges
  const wrapper = uiEl('contextos-floating-toggle-wrapper');
  if (wrapper) {
    if (platform === 'claude') {
      // 1. Quota Badge
      if (claudeUsageMetrics) {
        let badge = uiEl('contextos-claude-quota-badge');
        if (!badge) {
          badge = document.createElement('div');
          badge.id = 'contextos-claude-quota-badge';
          badge.style.cssText = `
            position: absolute;
            top: -4px;
            left: -4px;
            background: var(--bg-card);
            color: var(--text-main);
            border: 1px solid var(--border);
            border-radius: 10px;
            padding: 2px 6px;
            font-size: 9px;
            font-weight: bold;
            z-index: 10000;
            box-shadow: 0 2px 6px rgba(0,0,0,0.15);
            transition: all 0.3s ease;
            font-family: 'ContextOS Inter', sans-serif;
          `;
          wrapper.appendChild(badge);
        }

        const usage = extractClaudeUsage(claudeUsageMetrics);
        const remainingPercent = Math.max(0, 100 - (usage.utilization ?? 0));
        badge.textContent = `${remainingPercent.toFixed(0)}%`;

        if (remainingPercent < 10) {
          badge.style.background = '#ef4444';
          badge.style.color = '#ffffff';
          badge.style.borderColor = '#ef4444';
        } else if (remainingPercent < 30) {
          badge.style.background = '#f59e0b';
          badge.style.color = '#ffffff';
          badge.style.borderColor = '#f59e0b';
        } else {
          badge.style.background = 'var(--bg-card)';
          badge.style.color = 'var(--text-main)';
          badge.style.borderColor = 'var(--border)';
        }
      } else {
        const badge = uiEl('contextos-claude-quota-badge');
        if (badge) badge.remove();
      }

      // 2. Cache Timer Badge
      let cacheBadge = uiEl('contextos-claude-cache-badge');
      let cacheTimerText = '';
      if (claudePromptCacheUntil && Date.now() < claudePromptCacheUntil) {
        const msLeft = claudePromptCacheUntil - Date.now();
        const secLeft = Math.max(0, Math.ceil(msLeft / 1000));
        const min = Math.floor(secLeft / 60);
        const sec = secLeft % 60;
        cacheTimerText = `${min}:${sec.toString().padStart(2, '0')}`;
      }

      if (cacheTimerText) {
        if (!cacheBadge) {
          cacheBadge = document.createElement('div');
          cacheBadge.id = 'contextos-claude-cache-badge';
          cacheBadge.style.cssText = `
            position: absolute;
            bottom: -4px;
            right: -4px;
            background: #10b981;
            color: #ffffff;
            border: 1px solid #10b981;
            border-radius: 10px;
            padding: 2px 5px;
            font-size: 8px;
            font-weight: bold;
            z-index: 10000;
            box-shadow: 0 2px 6px rgba(0,0,0,0.15);
            transition: all 0.3s ease;
            font-family: 'ContextOS Inter', sans-serif;
            line-height: 1;
            pointer-events: none;
          `;
          wrapper.appendChild(cacheBadge);
        }
        cacheBadge.textContent = cacheTimerText;
        cacheBadge.style.display = 'block';
      } else {
        if (cacheBadge) cacheBadge.remove();
      }
    } else {
      // Remove badges if not on Claude
      const badge = uiEl('contextos-claude-quota-badge');
      if (badge) badge.remove();
      const cacheBadge = uiEl('contextos-claude-cache-badge');
      if (cacheBadge) cacheBadge.remove();
    }
  }
}

function showArchiveSuggestion() {
  const chatId = window.location.pathname;
  const sessionKey = 'contextos_suggested_archive_' + chatId;
  if (sessionStorage.getItem(sessionKey)) return;

  sessionStorage.setItem(sessionKey, 'true');

  const card = document.createElement('div');
  card.id = 'contextos-archive-suggestion';
  card.style.cssText = `
    position: fixed;
    bottom: 90px;
    ${widgetSide}: 24px;
    width: 320px;
    background: var(--bg-card, #0a0a0a);
    color: var(--text-main, #f5f5f5);
    border: 1px solid var(--border, #262626);
    border-radius: 8px;
    padding: 16px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.25);
    z-index: 999999;
    font-family: inherit;
    display: flex;
    flex-direction: column;
    gap: 12px;
    opacity: 0;
    transform: translateY(20px);
    transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  `;
  
  const floatingUI = uiEl('contextos-floating-ui');
  if (floatingUI && floatingUI.classList.contains('light')) {
    card.style.background = '#ffffff';
    card.style.color = '#171717';
    card.style.borderColor = '#e5e5e5';
  }

  card.innerHTML = `
    <div style="display: flex; align-items: flex-start; gap: 10px;">
      <svg style="width: 18px; height: 18px; color: var(--warning, #f59e0b); flex-shrink: 0; margin-top: 1px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01"/></svg>
      <div style="font-size: 12px; font-weight: 500; line-height: 1.4;">
        Context window is heavily loaded. Archive this session to save context and keep responses fast?
      </div>
    </div>
    <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px;">
      <button id="contextos-suggestion-dismiss" style="
        background: transparent;
        color: var(--text-muted, #737373);
        border: none;
        padding: 6px 12px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        border-radius: 4px;
        outline: none;
      ">Dismiss</button>
      <button id="contextos-suggestion-archive" style="
        background: var(--text-main, #f5f5f5);
        color: var(--bg-card, #0a0a0a);
        border: none;
        padding: 6px 12px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        border-radius: 4px;
        outline: none;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      ">Archive Now</button>
    </div>
  `;

  getUIRoot().appendChild(card);

  setTimeout(() => {
    card.style.opacity = '1';
    card.style.transform = 'translateY(0)';
  }, 50);

  const dismissBtn = card.querySelector('#contextos-suggestion-dismiss');
  dismissBtn.onclick = () => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(20px)';
    setTimeout(() => card.remove(), 350);
  };
  dismissBtn.onmouseover = () => { dismissBtn.style.color = 'var(--text-main)'; };
  dismissBtn.onmouseout = () => { dismissBtn.style.color = 'var(--text-muted)'; };

  const archiveBtn = card.querySelector('#contextos-suggestion-archive');
  archiveBtn.onclick = () => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(20px)';
    setTimeout(() => card.remove(), 350);
    
    openFloatingMenu('extract');
  };
  archiveBtn.onmouseover = () => { archiveBtn.style.opacity = '0.9'; };
  archiveBtn.onmouseout = () => { archiveBtn.style.opacity = '1'; };
}

function updateInputCounter() {
  const editor = getEditorElement();
  if (!editor) {
    removeInputCounter();
    return;
  }

  const text = editor.value || editor.innerText || '';
  const tokenCount = estimateTokens(text);

  let counter = uiEl('contextos-input-counter');
  if (!counter) {
    counter = document.createElement('div');
    counter.id = 'contextos-input-counter';
    counter.style.cssText = `
      position: fixed;
      font-size: 10px;
      color: var(--text-muted, #737373);
      pointer-events: none;
      z-index: 10000;
      font-family: 'ContextOS Inter', sans-serif;
      transition: opacity 0.2s;
      opacity: 0.8;
      background: transparent;
      padding: 2px 6px;
    `;
    getUIRoot().appendChild(counter);
  }

  if (text.trim().length === 0) {
    counter.style.display = 'none';
    return;
  } else {
    counter.style.display = 'block';
  }

  counter.textContent = `${tokenCount.toLocaleString()} token${tokenCount === 1 ? '' : 's'}`;
  positionInputCounter(counter, editor);
}

function positionInputCounter(counter, editor) {
  const rect = editor.getBoundingClientRect();
  const isDeepSeek = detectPlatform() === 'deepseek';
  counter.style.top = `${rect.bottom - (isDeepSeek ? 20 : 22)}px`;
  counter.style.left = `${rect.right - (isDeepSeek ? 80 : 90)}px`;
}

function removeInputCounter() {
  const counter = uiEl('contextos-input-counter');
  if (counter) counter.remove();
}

function setupInputListener() {
  const listenerOptions = { signal: contextosListeners.signal };
  document.addEventListener('input', (e) => {
    const editor = getEditorElement();
    if (editor && (e.target === editor || editor.contains(e.target))) {
      updateInputCounter();
    }
  }, listenerOptions);

  document.addEventListener('focusin', (e) => {
    const editor = getEditorElement();
    if (editor && (e.target === editor || editor.contains(e.target))) {
      updateInputCounter();
    }
  }, listenerOptions);
  
  document.addEventListener('focusout', (e) => {
    const editor = getEditorElement();
    if (editor && (e.target === editor || editor.contains(e.target))) {
      setTimeout(() => {
        const active = document.activeElement;
        const currentEditor = getEditorElement();
        if (!currentEditor || active !== currentEditor) {
          removeInputCounter();
        }
      }, 200);
    }
  }, listenerOptions);

  // Scroll (captured from every scrollable element) and resize only need to
  // move a visible counter, at most once per frame.
  window.addEventListener('resize', scheduleCounterReposition, listenerOptions);
  window.addEventListener('scroll', scheduleCounterReposition, { ...listenerOptions, capture: true });
}

let counterRepositionFrame = null;

function scheduleCounterReposition() {
  if (counterRepositionFrame) return;
  const counter = uiEl('contextos-input-counter');
  if (!counter || counter.style.display === 'none') return;
  counterRepositionFrame = requestAnimationFrame(() => {
    counterRepositionFrame = null;
    const editor = getEditorElement();
    if (editor) positionInputCounter(counter, editor);
  });
}

let updateTimeout = null;

function triggerTokenUpdate() {
  if (updateTimeout) clearTimeout(updateTimeout);
  updateTimeout = setTimeout(() => {
    updateTokenTracking();
  }, 1000);
}

let messageObserver = null;
let observedRoot = null;

// Watches the conversation area (<main> on all supported sites) rather than
// the whole body, so sidebar/menu churn doesn't trigger recounts. Called
// again after SPA navigation in case the app replaced <main>.
function startMessageObserver() {
  const target = document.querySelector('main') || document.body;
  if (messageObserver && observedRoot === target && target.isConnected) return;
  if (messageObserver) messageObserver.disconnect();
  observedRoot = target;

  const observer = new MutationObserver((mutations) => {
    if (teardownIfOrphaned()) return;
    let shouldUpdate = false;
    const editor = getEditorElement();
    for (const mutation of mutations) {
      if (editor && (mutation.target === editor || editor.contains(mutation.target))) {
        continue; // Skip user input modifications
      }
      if (mutation.addedNodes.length > 0 || mutation.type === 'characterData') {
        shouldUpdate = true;
        break;
      }
    }
    if (shouldUpdate) {
      triggerTokenUpdate();
    }
  });
  
  observer.observe(target, {
    childList: true,
    subtree: true,
    characterData: true
  });
  messageObserver = observer;
}

onContextosTeardown(() => {
  if (messageObserver) messageObserver.disconnect();
  clearTimeout(updateTimeout);
});
