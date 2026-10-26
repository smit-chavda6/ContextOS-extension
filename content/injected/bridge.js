(function() {
  const originalFetch = window.fetch;
  let activeOrgId = null;
  let cachedUsage = null;
  let cachedConversation = null;
  
  function getOrgIdFromCookie() {
    try {
      return document.cookie
        .split('; ')
        .find((row) => row.startsWith('lastActiveOrg='))
        ?.split('=')[1] || null;
    } catch (e) {
      return null;
    }
  }

  function toAbsoluteUrl(input) {
    if (typeof input === 'string') {
      if (input.startsWith('/')) return `https://claude.ai${input}`;
      return input;
    }
    if (input && typeof input === 'object') {
      if (input instanceof URL) return input.href;
      if (input instanceof Request) return input.url;
    }
    return '';
  }

  async function triggerUsageFetch(orgId) {
    if (!orgId) return;
    try {
      const res = await originalFetch(`https://claude.ai/api/organizations/${orgId}/usage`, {
        method: 'GET',
        credentials: 'include'
      });
      const data = await res.json();
      cachedUsage = data;
      window.postMessage({ type: 'CONTEXTOS_CLAUDE_USAGE', data }, window.location.origin);
    } catch (e) {}
  }

  async function handleEventStream(response) {
    try {
      const cloned = response.clone();
      const reader = cloned.body?.getReader?.();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r\n|\r|\n/);
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (!raw) continue;
          try {
            const json = JSON.parse(raw);
            if (json?.type === 'message_limit' && json.message_limit) {
              cachedUsage = json.message_limit;
              window.postMessage({ type: 'CONTEXTOS_CLAUDE_USAGE', data: json.message_limit }, window.location.origin);
            }
          } catch (e) {}
        }
      }
    } catch (e) {}
  }

  // Listen for content script readiness ping
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    if (event.data && event.data.type === 'CONTEXTOS_CONTENT_SCRIPT_READY') {
      if (cachedUsage) {
        window.postMessage({ type: 'CONTEXTOS_CLAUDE_USAGE', data: cachedUsage }, window.location.origin);
      } else if (activeOrgId) {
        triggerUsageFetch(activeOrgId);
      } else {
        const cookieOrg = getOrgIdFromCookie();
        if (cookieOrg) {
          activeOrgId = cookieOrg;
          triggerUsageFetch(cookieOrg);
        }
      }
      
      if (cachedConversation) {
        window.postMessage({ type: 'CONTEXTOS_CLAUDE_CONVERSATION', data: cachedConversation }, window.location.origin);
      }
    }
  });

  window.fetch = async function(...args) {
    const rawUrl = args[0];
    const urlStr = toAbsoluteUrl(rawUrl);

    // Dynamic OrgId Discovery
    if (urlStr) {
      const orgMatch = urlStr.match(/\/api\/organizations\/([^/]+)/);
      if (orgMatch) {
        const orgId = orgMatch[1];
        if (orgId && orgId !== activeOrgId) {
          activeOrgId = orgId;
          triggerUsageFetch(orgId);
        }
      }
    }

    const response = await originalFetch(...args);
    
    if (response && urlStr) {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('event-stream')) {
        handleEventStream(response);
      }

      // 1. Intercept usage limits / quota data
      if (urlStr.includes('/api/organizations/') && urlStr.includes('/usage')) {
        try {
          const cloned = response.clone();
          cloned.json().then(data => {
            cachedUsage = data;
            window.postMessage({ type: 'CONTEXTOS_CLAUDE_USAGE', data }, window.location.origin);
          }).catch(() => {});
        } catch (e) {}
      }

      // 2. Intercept the open conversation's data. Only the conversation
      // resource itself (not sub-paths like /title or /completion) and only
      // for the chat in the URL: the app also prefetches other chats.
      const convoMatch = urlStr.match(/\/api\/organizations\/[^/]+\/chat_conversations\/([0-9a-f-]{36})(?:\?|$)/i);
      if (convoMatch && window.location.pathname.includes(convoMatch[1])) {
        try {
          const cloned = response.clone();
          cloned.json().then(data => {
            cachedConversation = data;
            window.postMessage({ type: 'CONTEXTOS_CLAUDE_CONVERSATION', data }, window.location.origin);
          }).catch(() => {});
        } catch (e) {}
      }
    }
    
    return response;
  };
})();
