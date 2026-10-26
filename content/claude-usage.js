// Claude-only: message quota and prompt cache data relayed from
// content/injected/bridge.js.

let claudeUsageMetrics = null;

function updateClaudeUsageUI() {
  const menu = uiRoot?.querySelector('#contextos-floating-ui div');
  if (!menu) return;

  let metricsPanel = uiEl('contextos-claude-metrics');
  if (!metricsPanel) {
    metricsPanel = document.createElement('div');
    metricsPanel.id = 'contextos-claude-metrics';
    metricsPanel.style.cssText = `
      padding: 12px 20px;
      background: var(--bg-hover);
      border-top: 1px solid var(--border);
      font-family: inherit;
      font-size: 11px;
      color: var(--text-main);
    `;
    menu.appendChild(metricsPanel);
  }

  if (!claudeUsageMetrics) {
    metricsPanel.innerHTML = `
      <div style="font-weight: 600; margin-bottom: 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: var(--text-muted);">
        Claude Message Quota
      </div>
      <div style="color: var(--text-muted); font-size: 10px; font-style: italic;">
        Waiting for Claude API request... (Send a message or reload the page)
      </div>
    `;
    return;
  }

  const usage = extractClaudeUsage(claudeUsageMetrics);
  const remaining = usage.remaining;
  const resetsAtStr = usage.resetsAt;
  const utilization = usage.utilization ?? 0;
  
  let resetText = 'N/A';
  if (resetsAtStr) {
    const resetsAt = new Date(resetsAtStr);
    const timeDiff = Math.max(0, resetsAt.getTime() - Date.now());
    const hours = Math.floor(timeDiff / (1000 * 60 * 60));
    const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
    resetText = `in ${hours}h ${minutes}m`;
  }

  const remainingPercent = Math.max(0, 100 - utilization);
  
  let cacheTimerText = '';
  if (claudePromptCacheUntil && Date.now() < claudePromptCacheUntil) {
    const msLeft = claudePromptCacheUntil - Date.now();
    const secLeft = Math.max(0, Math.ceil(msLeft / 1000));
    const min = Math.floor(secLeft / 60);
    const sec = secLeft % 60;
    cacheTimerText = `${min}:${sec.toString().padStart(2, '0')}`;
  }
  
  metricsPanel.innerHTML = `
    <div style="font-weight: 600; margin-bottom: 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: var(--text-muted);">
      Claude Message Quota
    </div>
    <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-weight: 500;">
      <span>Remaining Quota:</span>
      <span>${escapeHtml(remaining)} left</span>
    </div>
    <div style="width: 100%; height: 4px; background: var(--border); border-radius: 2px; margin-bottom: 8px; overflow: hidden;">
      <div style="width: ${remainingPercent}%; height: 100%; background: ${remainingPercent < 15 ? 'var(--danger)' : 'var(--text-main)'}; transition: width 0.3s ease;"></div>
    </div>
    <div style="display: flex; justify-content: space-between; font-size: 10px; color: var(--text-muted); margin-bottom: 8px;">
      <span>Resets ${resetText}</span>
      <span>${remainingPercent.toFixed(0)}% Left</span>
    </div>
    <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
      <span style="font-weight: 500;" title="Estimated from the last message time (assumes a 5-minute cache window)">Prompt Cache (est.):</span>
      <span style="font-weight: 600; color: ${cacheTimerText ? '#10b981' : 'var(--text-muted)'};">${cacheTimerText ? `Active (${cacheTimerText})` : 'Inactive'}</span>
    </div>
  `;
}

function setupBridgeListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window || teardownIfOrphaned()) return;
    
    if (event.data && event.data.type === 'CONTEXTOS_CLAUDE_USAGE') {
      claudeUsageMetrics = event.data.data;
      updateClaudeUsageUI();
      updateTokenTracking({ recount: false }); // Refresh tooltip and badge
    } else if (event.data && event.data.type === 'CONTEXTOS_CLAUDE_CONVERSATION') {
      updateClaudeTokenTrackingFromApi(event.data.data);
    }
  }, { signal: contextosListeners.signal });

  // Track URL changes in SPAs to reset/recalculate, and tick cache timer
  let lastUrl = window.location.href;
  const tick = setInterval(() => {
    if (teardownIfOrphaned()) return;
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      apiConversationTokens = null; // Clear cached API tokens for the new chat!
      claudePromptCacheUntil = null; // Reset cache timer for the new chat!
      setTimeout(() => {
        startMessageObserver();
        updateTokenTracking();
        updateInputCounter();
      }, 500); // 500ms delay to let messages render
    }

    // Tick the countdown timers every second without re-scanning the chat;
    // the quota panel is only rebuilt while the menu is open.
    if (detectPlatform() === 'claude') {
      const menu = uiRoot?.querySelector('#contextos-floating-ui > div');
      if (menu && menu.style.display === 'block') updateClaudeUsageUI();
      updateTokenTracking({ recount: false });
    }
  }, 1000);
  onContextosTeardown(() => clearInterval(tick));

  // Ping bridge script that we are ready to receive cached data
  window.postMessage({ type: 'CONTEXTOS_CONTENT_SCRIPT_READY' }, window.location.origin);
}

function updateClaudeTokenTrackingFromApi(convoData) {
  let totalText = '';
  let messagesList = [];

  if (convoData && convoData.chat_messages) {
    messagesList = convoData.chat_messages;
    totalText = messagesList.map(m => m.text || '').join(' ');
  } else if (convoData && convoData.messages) {
    messagesList = convoData.messages;
    totalText = messagesList.map(m => m.text || m.content || '').join(' ');
  } else if (typeof convoData === 'object') {
    const texts = [];
    const findTexts = (obj) => {
      if (!obj) return;
      if (typeof obj === 'string') {
        if (obj.length > 20) texts.push(obj);
        return;
      }
      if (typeof obj === 'object') {
        for (const k in obj) {
          if (k === 'text' && typeof obj[k] === 'string') {
            texts.push(obj[k]);
          } else {
            findTexts(obj[k]);
          }
        }
      }
    };
    findTexts(convoData);
    totalText = texts.join(' ');
  }

  // Calculate Prompt Cache Timer (5 minutes TTL from last message)
  if (messagesList && messagesList.length > 0) {
    const lastMsg = messagesList[messagesList.length - 1];
    if (lastMsg) {
      const timeStr = lastMsg.created_at || lastMsg.updated_at;
      if (timeStr) {
        const lastMsgTime = Date.parse(timeStr);
        if (!isNaN(lastMsgTime)) {
          claudePromptCacheUntil = lastMsgTime + 5 * 60 * 1000;
        }
      }
    }
  }

  apiConversationTokens = estimateTokens(totalText);
  updateTokenTracking(); // Recalculate using this exact value!
}

function extractClaudeUsage(data) {
  if (!data) return { remaining: 'N/A', limit: 'N/A', resetsAt: null, utilization: null };

  // Case A: /usage endpoint response
  if (data.five_hour && typeof data.five_hour.utilization === 'number') {
    const w = data.five_hour;
    const remainingPercent = Math.max(0, 100 - w.utilization);
    return {
      remaining: `${remainingPercent.toFixed(1)}%`,
      limit: '100%',
      resetsAt: w.resets_at,
      utilization: w.utilization
    };
  }

  // Case B: SSE message_limit payload
  if (data.windows && data.windows['5h']) {
    const w = data.windows['5h'];
    const utilization = typeof w.utilization === 'number' ? w.utilization * 100 : 0;
    const remainingPercent = Math.max(0, 100 - utilization);
    const resetsAt = typeof w.resets_at === 'number'
      ? new Date(w.resets_at * 1000).toISOString()
      : null;
    return {
      remaining: `${remainingPercent.toFixed(1)}%`,
      limit: '100%',
      resetsAt: resetsAt,
      utilization: utilization
    };
  }

  // Fallback scanner
  let remaining = 'N/A';
  let limit = 'N/A';
  let resetsAt = null;
  let utilization = null;

  const searchObj = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    
    for (const key in obj) {
      const val = obj[key];
      const lowerKey = key.toLowerCase();
      
      if (lowerKey === 'utilization' && typeof val === 'number') {
        utilization = val;
      }
      if (lowerKey.includes('remaining') && (typeof val === 'number' || typeof val === 'string')) {
        remaining = val;
      }
      if (lowerKey.includes('limit') && (typeof val === 'number' || typeof val === 'string')) {
        limit = val;
      }
      if (lowerKey.includes('reset') && val) {
        resetsAt = val;
      }
      
      if (val && typeof val === 'object') {
        searchObj(val);
      }
    }
  };

  searchObj(data);

  if (utilization !== null && remaining === 'N/A') {
    const remainingPercent = Math.max(0, 100 - (utilization > 1 ? utilization : utilization * 100));
    remaining = `${remainingPercent.toFixed(1)}%`;
    limit = '100%';
  }

  return { remaining, limit, resetsAt, utilization };
}
