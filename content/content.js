function detectPlatform() {
  const host = window.location.hostname;
  if (host.includes('claude.ai')) return 'claude';
  if (host.includes('chatgpt.com')) return 'chatgpt';
  if (host.includes('gemini.google.com')) return 'gemini';
  if (host.includes('deepseek.com')) return 'deepseek';
  return null;
}

function extractChat() {
  const platform = detectPlatform();
  if (!platform) return { error: 'Unsupported platform', messages: [] };

  let messages = [];

  try {
    if (platform === 'claude') messages = extractClaude();
    if (platform === 'chatgpt') messages = extractChatGPT();
    if (platform === 'gemini') messages = extractGemini();
    if (platform === 'deepseek') messages = extractDeepSeek();
  } catch (err) {
    return { error: err.message, messages: [] };
  }

  messages = messages.filter(m => m.content && m.content.length > 10);
  
  let chatTitle = document.title || '';
  chatTitle = chatTitle.replace(/\s*[-–|·]\s*(ChatGPT|Claude(\.ai)?|Gemini|Google Gemini|DeepSeek)\s*/gi, '').trim();

  return { platform, chatTitle, messages, url: window.location.href, extractedAt: Date.now() };
}

// ── Conversation data from the platforms' own APIs ──
// DOM scraping misses turns that are virtualized or not yet rendered and
// picks up UI text ("Copy", "Edit"). The JSON the web apps load has the
// whole active branch with real roles. These endpoints are undocumented,
// so any failure falls back to DOM extraction. Requests are same-origin
// with the user's existing session and never leave the page.

const API_FETCH_TIMEOUT_MS = 10000;

function getConversationIdFromUrl(pattern) {
  const match = window.location.pathname.match(pattern);
  return match ? match[1] : null;
}

async function fetchSameOriginJson(path, headers = {}) {
  const res = await fetch(`${window.location.origin}${path}`, {
    credentials: 'include',
    headers,
    signal: AbortSignal.timeout(API_FETCH_TIMEOUT_MS)
  });
  if (!res.ok) throw new Error(`${path.split('?')[0]} returned ${res.status}`);
  return res.json();
}

// Follows parent links back from the current leaf, so edited/regenerated
// branches that aren't on screen are left out.
function walkBranch(nodesById, leafId, getParentId) {
  const chain = [];
  const seen = new Set();
  let id = leafId;
  while (id && nodesById.has(id) && !seen.has(id)) {
    seen.add(id);
    const node = nodesById.get(id);
    chain.push(node);
    id = getParentId(node);
  }
  return chain.reverse();
}

function claudeMessageText(message) {
  if (Array.isArray(message.content)) {
    const text = message.content
      .filter(block => block && block.type === 'text' && typeof block.text === 'string')
      .map(block => block.text)
      .join('\n\n')
      .trim();
    if (text) return text;
  }
  return typeof message.text === 'string' ? message.text.trim() : '';
}

async function fetchClaudeConversation() {
  const convoId = getConversationIdFromUrl(/\/chat\/([0-9a-f-]{36})/i);
  const orgId = document.cookie.split('; ').find(row => row.startsWith('lastActiveOrg='))?.split('=')[1];
  if (!convoId || !orgId) return null;

  const data = await fetchSameOriginJson(
    `/api/organizations/${orgId}/chat_conversations/${convoId}?tree=True&rendering_mode=messages&render_all_tools=true`
  );
  const list = Array.isArray(data.chat_messages) ? data.chat_messages : [];
  if (list.length === 0) return null;

  const byId = new Map(list.map(m => [m.uuid, m]));
  const ordered = data.current_leaf_message_uuid && byId.has(data.current_leaf_message_uuid)
    ? walkBranch(byId, data.current_leaf_message_uuid, m => m.parent_message_uuid)
    : [...list].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

  return ordered
    .map(m => ({ role: m.sender === 'human' ? 'user' : 'assistant', content: claudeMessageText(m) }))
    .filter(m => m.content);
}

function chatgptMessageText(message) {
  const type = message.content?.content_type;
  if (type !== 'text' && type !== 'multimodal_text') return '';
  const parts = message.content.parts;
  if (!Array.isArray(parts)) return '';
  return parts.filter(p => typeof p === 'string').join('\n').trim();
}

async function fetchChatGPTConversation() {
  const convoId = getConversationIdFromUrl(/\/c\/([0-9a-f-]{36})/i);
  if (!convoId) return null;

  const session = await fetchSameOriginJson('/api/auth/session');
  if (!session?.accessToken) return null;
  const data = await fetchSameOriginJson(`/backend-api/conversation/${convoId}`, {
    Authorization: `Bearer ${session.accessToken}`
  });

  const byId = new Map(Object.entries(data.mapping || {}));
  if (!data.current_node || !byId.has(data.current_node)) return null;

  return walkBranch(byId, data.current_node, node => node.parent)
    .map(node => node.message)
    .filter(msg => msg
      && (msg.author?.role === 'user' || msg.author?.role === 'assistant')
      && (!msg.recipient || msg.recipient === 'all') // skip tool calls
      && !msg.metadata?.is_visually_hidden_from_conversation)
    .map(msg => ({ role: msg.author.role, content: chatgptMessageText(msg) }))
    .filter(m => m.content);
}

const API_EXTRACTORS = {
  claude: fetchClaudeConversation,
  chatgpt: fetchChatGPTConversation
};

// Used when building a capsule (not by the live token counter, which stays
// on the cheap synchronous DOM read).
async function extractChatFull() {
  const domResult = extractChat();
  const apiExtractor = API_EXTRACTORS[domResult.platform];
  if (!apiExtractor) return domResult;

  try {
    const messages = await apiExtractor();
    if (messages && messages.length > 0) {
      const { error, ...rest } = domResult;
      return { ...rest, messages, source: 'api' };
    }
  } catch (err) {
    console.warn('[ContextOS] API extraction failed, using page content instead:', err.message);
  }
  return { ...domResult, source: 'dom' };
}

// Claude (ProseMirror), ChatGPT, and Gemini (Quill) all wrap their input
// box in a framework-controlled rich-text editor with its own internal
// document model. Overwriting .innerText directly and firing a synthetic
// Event('input') doesn't reliably reach that internal model — these
// editors listen for real edit-command events. execCommand('insertText')
// dispatches genuine beforeinput/input events that the editor is built to
// intercept and sync from, so it's tried first; the raw overwrite is kept
// as an automatic fallback if execCommand is unavailable or fails.
function insertTextIntoContentEditable(editor, text) {
  editor.focus();

  // Collapse the caret to the start so the inserted text lands before
  // whatever the user already typed (matching the previous "text +
  // existing" prepend behavior).
  const startRange = document.createRange();
  startRange.selectNodeContents(editor);
  startRange.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(startRange);

  let inserted = false;
  try {
    inserted = document.execCommand('insertText', false, text);
  } catch (e) {
    inserted = false;
  }

  if (!inserted) {
    const existing = editor.innerText;
    editor.innerText = text + existing;
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Leave the caret at the end so the user can keep typing after the
  // injected context instead of in the middle of it.
  const endRange = document.createRange();
  endRange.selectNodeContents(editor);
  endRange.collapse(false);
  const endSel = window.getSelection();
  endSel.removeAllRanges();
  endSel.addRange(endRange);
}

function injectClaude(text) {
  const editor = document.querySelector('[contenteditable="true"][data-testid="chat-input"]')
    || document.querySelector('.ProseMirror')
    || document.querySelector('[contenteditable="true"]');
  if (!editor) return { success: false, error: 'Could not find Claude input' };
  insertTextIntoContentEditable(editor, text);
  return { success: true };
}

function injectChatGPT(text) {
  const editor = document.querySelector('#prompt-textarea')
    || document.querySelector('[contenteditable="true"]');
  if (!editor) return { success: false, error: 'Could not find ChatGPT input' };
  insertTextIntoContentEditable(editor, text);
  return { success: true };
}

function injectGemini(text) {
  const editor = document.querySelector('.ql-editor')
    || document.querySelector('[contenteditable="true"]');
  if (!editor) return { success: false, error: 'Could not find Gemini input' };
  insertTextIntoContentEditable(editor, text);
  return { success: true };
}

function injectDeepSeek(text) {
  const textarea = document.querySelector('textarea');
  if (!textarea) return { success: false, error: 'Could not find DeepSeek input' };
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype, 'value'
  ).set;
  nativeInputValueSetter.call(textarea, text + textarea.value);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  return { success: true };
}

function safeSendMessage(message, callback) {
  if (!chrome.runtime || !chrome.runtime.id) {
    alert("Extension reloaded. Please refresh the page to continue using ContextOS.");
    return;
  }
  try {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        if (callback) callback({ success: false, error: chrome.runtime.lastError.message });
        return;
      }
      if (callback) callback(response);
    });
  } catch (err) {
    alert("Extension reloaded. Please refresh the page to continue using ContextOS.");
  }
}

function injectText(text) {
  const platform = detectPlatform();
  if (platform === 'claude') return injectClaude(text);
  if (platform === 'chatgpt') return injectChatGPT(text);
  if (platform === 'gemini') return injectGemini(text);
  if (platform === 'deepseek') return injectDeepSeek(text);
  return { success: false, error: 'Unsupported platform' };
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

// The widget lives in a shadow root so host-page CSS can't restyle it, its
// class names can't leak into the page, and its own DOM churn (timers,
// tooltips, toasts) doesn't trigger the page MutationObserver below.
let uiRoot = null;

function getUIRoot() {
  if (uiRoot) return uiRoot;
  let host = document.getElementById('contextos-root');
  if (!host) {
    host = document.createElement('div');
    host.id = 'contextos-root';
    document.body.appendChild(host);
  }
  uiRoot = host.shadowRoot || host.attachShadow({ mode: 'open' });
  applyContextOSStyles(uiRoot);
  return uiRoot;
}

function uiEl(id) {
  return uiRoot ? uiRoot.getElementById(id) : null;
}

// @font-face is ignored inside shadow roots, so the bundled fonts are
// registered on the document under ContextOS-specific family names that
// can't collide with the host page's own fonts.
function registerContextOSFonts() {
  if (!document.fonts || !chrome.runtime.getURL) return;
  const faces = [
    ['ContextOS Inter', 'fonts/inter-latin.woff2', { weight: '300 600' }],
    ['ContextOS Playfair', 'fonts/playfair-latin.woff2', { weight: '400 600' }],
    ['ContextOS Playfair', 'fonts/playfair-italic-latin.woff2', { weight: '400', style: 'italic' }]
  ];
  faces.forEach(([family, file, descriptors]) => {
    const face = new FontFace(family, `url(${chrome.runtime.getURL(file)}) format('woff2')`, descriptors);
    document.fonts.add(face);
    face.load().catch(() => {}); // system fonts in the stack take over
  });
}

function applyContextOSStyles(root) {
  if (root.getElementById('contextos-styles')) return;
  registerContextOSFonts();
  const style = document.createElement('style');
  style.id = 'contextos-styles';
  style.textContent = `
    :host {
      all: initial;
      --bg: #050505;
      --bg-card: #0a0a0a;
      --bg-hover: #171717;
      --text-main: #f5f5f5;
      --text-muted: #737373;
      --border: #262626;
      --danger: #ef4444;
      --warning: #f59e0b;
    }
    :host([data-theme="light"]) {
      --bg: #fafafa;
      --bg-card: #ffffff;
      --bg-hover: #f0f0f0;
      --text-main: #171717;
      --text-muted: #737373;
      --border: #e5e5e5;
      --warning: #d97706;
    }
    * {
      box-sizing: border-box;
    }
    *::-webkit-scrollbar { width: 4px; }
    *::-webkit-scrollbar-track { background: transparent; }
    *::-webkit-scrollbar-thumb { background: var(--border); }
    @keyframes contextos-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes contexts-fade-in {
      from { opacity: 0; transform: scale(0.96); }
      to { opacity: 0.98; transform: scale(1); }
    }
  `;
  root.appendChild(style);
}

function setUITheme(isLight) {
  const host = document.getElementById('contextos-root');
  if (host) host.dataset.theme = isLight ? 'light' : 'dark';
  const container = uiEl('contextos-floating-ui');
  if (container) container.classList.toggle('light', isLight);
  const logoImg = uiEl('contextos-floating-logo');
  if (logoImg && chrome.runtime.getURL) {
    logoImg.src = chrome.runtime.getURL(isLight ? 'icons/logo-light.png' : 'icons/logo.png');
  }
}

function getEditorElement() {
  const platform = detectPlatform();
  if (platform === 'claude') return document.querySelector('[contenteditable="true"][data-testid="chat-input"]') || document.querySelector('.ProseMirror');
  if (platform === 'chatgpt') return document.querySelector('#prompt-textarea');
  if (platform === 'gemini') return document.querySelector('.ql-editor');
  if (platform === 'deepseek') return document.querySelector('textarea');
  return null;
}

function injectFloatingUI() {
  // The popup can inject this script into any tab via activeTab; only show
  // the widget on supported chat sites.
  if (!detectPlatform()) return;
  const root = getUIRoot();
  if (uiEl('contextos-floating-ui')) return;

  const container = document.createElement('div');
  container.id = 'contextos-floating-ui';
  container.style.cssText = `
    position: fixed;
    z-index: 999999;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 12px;
    font-family: 'ContextOS Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    bottom: 24px;
    right: 24px;
  `;

  const logoImg = document.createElement('img');
  logoImg.id = 'contextos-floating-logo';
  logoImg.style.cssText = 'width: 20px; height: 20px; object-fit: contain; transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);';
  logoImg.alt = "ContextOS";
  
  const toggleBtn = document.createElement('button');
  toggleBtn.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 8px 24px rgba(0,0,0,0.15);
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    outline: none;
    padding: 0;
  `;
  toggleBtn.appendChild(logoImg);
  
  toggleBtn.onmouseover = () => {
    toggleBtn.style.background = 'var(--bg-hover)';
    toggleBtn.style.transform = 'scale(1.06)';
    toggleBtn.style.borderColor = 'var(--text-main)';
    logoImg.style.transform = 'rotate(15deg)';
  };
  toggleBtn.onmouseout = () => {
    toggleBtn.style.background = 'var(--bg-card)';
    toggleBtn.style.transform = 'scale(1)';
    toggleBtn.style.borderColor = 'var(--border)';
    logoImg.style.transform = 'rotate(0deg)';
  };
  toggleBtn.onmousedown = () => {
    toggleBtn.style.transform = 'scale(0.94)';
  };
  toggleBtn.onmouseup = () => {
    toggleBtn.style.transform = 'scale(1.06)';
  };
  
  const menu = document.createElement('div');
  menu.style.cssText = `
    display: none;
    background: var(--bg);
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0;
    width: 320px;
    max-height: 400px;
    overflow-y: auto;
    box-shadow: 0 20px 40px rgba(0,0,0,0.5);
  `;
  
  toggleBtn.onclick = () => {
    if (menu.style.display === 'none') {
      menu.style.display = 'block';
      renderFloatingMenu(menu, 'inject');
    } else {
      menu.style.display = 'none';
    }
  };

  document.addEventListener('click', (event) => {
    if (menu.style.display !== 'block') return;
    const path = event.composedPath();
    if (!path.includes(menu) && !path.includes(toggleBtn)) {
      menu.style.display = 'none';
    }
  });

  container.appendChild(menu);
  
  // Progress Ring & Tooltip Wrapper
  const wrapper = document.createElement('div');
  wrapper.id = 'contextos-floating-toggle-wrapper';
  wrapper.style.cssText = `
    position: relative;
    width: 52px;
    height: 52px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
  `;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", "52");
  svg.setAttribute("height", "52");
  svg.style.cssText = `
    position: absolute;
    transform: rotate(-90deg);
    pointer-events: none;
    overflow: visible;
    top: 0;
    left: 0;
  `;
  
  const trackCircle = document.createElementNS(svgNS, "circle");
  trackCircle.setAttribute("cx", "26");
  trackCircle.setAttribute("cy", "26");
  trackCircle.setAttribute("r", "23.5");
  trackCircle.setAttribute("stroke", "var(--border)");
  trackCircle.setAttribute("stroke-width", "2.5");
  trackCircle.setAttribute("fill", "none");
  trackCircle.setAttribute("opacity", "0.2");
  
  const progressCircle = document.createElementNS(svgNS, "circle");
  progressCircle.id = 'contextos-progress-ring-fill';
  progressCircle.setAttribute("cx", "26");
  progressCircle.setAttribute("cy", "26");
  progressCircle.setAttribute("r", "23.5");
  progressCircle.setAttribute("stroke", "#10b981");
  progressCircle.setAttribute("stroke-width", "2.5");
  progressCircle.setAttribute("fill", "none");
  progressCircle.setAttribute("stroke-dasharray", "147.65");
  progressCircle.setAttribute("stroke-dashoffset", "147.65");
  progressCircle.setAttribute("stroke-linecap", "round");
  progressCircle.style.cssText = "transition: stroke-dashoffset 0.35s ease, stroke 0.35s ease;";
  
  svg.appendChild(trackCircle);
  svg.appendChild(progressCircle);
  
  const tooltip = document.createElement('div');
  tooltip.id = 'contextos-token-tooltip';
  tooltip.style.cssText = `
    position: absolute;
    bottom: 60px;
    right: 0;
    background: var(--bg-card);
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 11px;
    white-space: nowrap;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s, transform 0.2s;
    transform: translateY(5px);
    z-index: 100000;
  `;
  
  wrapper.appendChild(svg);
  wrapper.appendChild(toggleBtn);
  wrapper.appendChild(tooltip);
  
  wrapper.onmouseover = () => {
    tooltip.style.opacity = '1';
    tooltip.style.transform = 'translateY(0)';
  };
  wrapper.onmouseout = () => {
    tooltip.style.opacity = '0';
    tooltip.style.transform = 'translateY(5px)';
  };

  container.appendChild(wrapper);
  root.appendChild(container);

  // After mounting, so the logo/container lookups in setUITheme resolve
  chrome.storage.local.get(['contextos_theme'], (result) => {
    setUITheme(result.contextos_theme === 'light');
  });

  // Initialize features
  setTimeout(() => {
    updateTokenTracking();
    startMessageObserver();
    setupInputListener();
    setupBridgeListener();
  }, 1000);
}

function renderFloatingMenu(menu, activeTab) {
  // Build tab bar
  const tabBar = document.createElement('div');
  tabBar.style.cssText = `
    display: flex;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    background: var(--bg);
    z-index: 10;
  `;

  const tabs = [
    { id: 'inject', label: 'Inject', icon: '<svg style="width:12px;height:12px;margin-right:6px;vertical-align:middle;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>' },
    { id: 'extract', label: 'Extract', icon: '<svg style="width:12px;height:12px;margin-right:6px;vertical-align:middle;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>' }
  ];

  tabs.forEach(tab => {
    const tabBtn = document.createElement('button');
    tabBtn.innerHTML = tab.icon + tab.label;
    const isActive = tab.id === activeTab;
    tabBtn.style.cssText = `
      flex: 1;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 6px;
      background: transparent;
      border: none;
      color: ${isActive ? 'var(--text-main)' : 'var(--text-muted)'};
      font-family: inherit;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
      padding: 14px 12px;
      cursor: pointer;
      font-weight: 500;
      transition: color 0.2s;
      border-bottom: 2px solid ${isActive ? 'var(--text-main)' : 'transparent'};
      outline: none !important;
      box-sizing: border-box !important;
    `;
    tabBtn.onmouseover = () => { if (tab.id !== activeTab) tabBtn.style.color = 'var(--text-main)'; };
    tabBtn.onmouseout = () => { if (tab.id !== activeTab) tabBtn.style.color = 'var(--text-muted)'; };
    tabBtn.onclick = () => renderFloatingMenu(menu, tab.id);
    tabBar.appendChild(tabBtn);
  });

  menu.innerHTML = '';
  menu.appendChild(tabBar);

  const content = document.createElement('div');
  content.style.cssText = 'padding: 20px;';
  menu.appendChild(content);

  if (activeTab === 'inject') {
    loadFloatingContexts(content);
  } else {
    loadFloatingExtraction(content);
  }
  
  if (detectPlatform() === 'claude') {
    updateClaudeUsageUI();
  }
}

function loadFloatingContexts(container) {
  container.innerHTML = '<div style="color:var(--text-main); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Loading...</div>';
  
  if (!chrome.storage || !chrome.storage.local) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Extension reloaded. Please refresh the page.</div>';
    return;
  }

  try {
    chrome.storage.local.get(['contextos_capsules', 'skipped_stale_capsules'], (result) => {
      if (chrome.runtime.lastError) {
        container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Error loading contexts.</div>';
        return;
      }
      
      const capsules = (result && result['contextos_capsules']) || [];
      const skippedStaleCapsules = (result && result['skipped_stale_capsules']) || [];
      
      if (capsules.length === 0) {
        container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">No contexts saved.</div>';
        return;
      }
      
      container.innerHTML = '<div style="color:var(--text-muted); font-size:10px; margin-bottom:16px; font-weight:500; text-transform:uppercase; letter-spacing:1px; border-bottom:1px solid var(--border); padding-bottom:8px;">Select Context to Inject</div>';
    capsules.sort((a,b) => b.createdAt - a.createdAt).slice(0,5).forEach(c => {
      const btn = document.createElement('button');
      const ageDays = Math.floor((Date.now() - c.createdAt) / (1000 * 60 * 60 * 24));
      const isStale = ageDays > 30;
      const isSkippedForThisCapsule = skippedStaleCapsules.includes(c.id);
      
      const staleIcon = isStale ? `<svg style="width:14px; height:14px; margin-right:8px; flex-shrink:0; color:var(--warning);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v4M12 16h.01M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0z"/></svg>` : '';
      const staleBadge = isStale ? `<span style="font-size: 8px; border: 1px solid var(--warning); color: var(--warning); padding: 1px 5px; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 2px; font-family: 'ContextOS Inter', -apple-system, sans-serif; font-weight: 600; margin-left: 8px; display: inline-block; vertical-align: middle;">Outdated</span>` : '';

      const techPreview = escapeHtml((c.techStack || [])
        .slice(0, 3)
        .map(t => t.length > 35 ? t.slice(0, 35) + '...' : t)
        .join(' / '));

      btn.innerHTML = `
        <div style="font-family:'ContextOS Playfair', 'Georgia', 'Cambria', 'Times New Roman', Times, serif; font-size:15px; color:var(--text-main); margin-bottom:8px; text-align:left; display:flex; align-items:center; justify-content:flex-start; flex-wrap:wrap; gap:4px;">
          ${staleIcon} ${escapeHtml(c.projectName || 'Unnamed Archive')} ${staleBadge}
        </div>
        <div style="font-size:10px; color:var(--text-muted); text-align:left; text-transform:uppercase; letter-spacing:0.5px;">${techPreview || 'No tech stack'}</div>
      `;
      btn.style.cssText = `
        display: block;
        width: 100%;
        background: transparent;
        border: 1px solid var(--border);
        border-radius: 0;
        padding: 16px;
        margin-bottom: 12px;
        cursor: pointer;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        box-sizing: border-box !important;
        text-align: left !important;
        outline: none !important;
      `;
      btn.onmouseover = () => { btn.style.background = 'var(--bg-hover)'; };
      btn.onmouseout = () => { btn.style.background = 'transparent'; };
      
      btn.onclick = () => {
        const menuEl = uiEl('contextos-floating-ui')?.querySelector('div');
        if (isStale && !isSkippedForThisCapsule) {
          if (menuEl) {
            showFloatingConfirm(
              menuEl,
              'This context is over 30 days old and might contain outdated decisions. Inject anyway?',
              (skipChecked) => {
                if (skipChecked && c.id) {
                  chrome.storage.local.get(['skipped_stale_capsules'], (r) => {
                    const list = r.skipped_stale_capsules || [];
                    if (!list.includes(c.id)) {
                      list.push(c.id);
                      chrome.storage.local.set({ skipped_stale_capsules: list });
                    }
                  });
                }
                const text = formatCapsuleForInject(c);
                const injectRes = injectText(text);
                if (injectRes && injectRes.success) {
                  showFloatingToast('Context injected successfully');
                } else {
                  showFloatingToast('Failed to inject context');
                }
                menuEl.style.display = 'none';
              }
            );
          }
        } else {
          const text = formatCapsuleForInject(c);
          const injectRes = injectText(text);
          if (injectRes && injectRes.success) {
            showFloatingToast('Context injected successfully');
          } else {
            showFloatingToast('Failed to inject context');
          }
          if (menuEl) menuEl.style.display = 'none';
        }
      };
      container.appendChild(btn);
    });
  });
  } catch (err) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Error loading contexts.</div>';
  }
}

function loadFloatingExtraction(container) {
  const platform = detectPlatform();
  
  if (!platform) {
    container.innerHTML = `
      <div style="text-align:center; padding:20px 0;">
        <svg style="width:24px; height:24px; color:var(--text-muted); margin-bottom:12px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <div style="color:var(--text-muted); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Unsupported platform</div>
        <div style="color:var(--text-muted); font-size:10px; margin-top:8px;">Navigate to a supported AI chat to extract.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div style="color:var(--text-muted); font-size:10px; margin-bottom:16px; font-weight:500; text-transform:uppercase; letter-spacing:1px; border-bottom:1px solid var(--border); padding-bottom:8px;">
      Extract from ${platform.charAt(0).toUpperCase() + platform.slice(1)}
    </div>
    <div style="color:var(--text-muted); font-size:11px; margin-bottom:16px; line-height:1.5;">
      Extract context from the current conversation and save it to your library.
    </div>
  `;

  // Standard extract button
  const btnStandard = document.createElement('button');
  btnStandard.innerHTML = `
    <svg style="width:14px; height:14px; vertical-align:middle; margin-right:8px; flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
    Extract Standard
  `;
  btnStandard.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: var(--text-main);
    color: var(--bg-card);
    border: none;
    border-radius: 6px;
    padding: 14px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 10px;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnStandard.onmouseover = () => { btnStandard.style.opacity = '0.9'; };
  btnStandard.onmouseout = () => { btnStandard.style.opacity = '1'; };
  btnStandard.onclick = () => runFloatingExtraction(container, 'normal');

  // Deep extract button
  const btnDeep = document.createElement('button');
  btnDeep.innerHTML = `
    <svg style="width:14px; height:14px; vertical-align:middle; margin-right:8px; flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
    Extract Deep Detail
  `;
  btnDeep.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 14px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnDeep.onmouseover = () => { btnDeep.style.background = 'var(--bg-hover)'; };
  btnDeep.onmouseout = () => { btnDeep.style.background = 'transparent'; };
  btnDeep.onclick = () => runFloatingExtraction(container, 'deep');

  container.appendChild(btnStandard);
  container.appendChild(btnDeep);
}

async function runFloatingExtraction(container, mode) {
  // Show loading state
  container.innerHTML = `
    <div style="text-align:center; padding:30px 0;">
      <div style="
        width: 28px; height: 28px; margin: 0 auto 16px;
        border: 2px solid var(--border);
        border-top: 2px solid var(--text-main);
        border-radius: 50%;
        animation: contextos-spin 0.8s linear infinite;
      "></div>
      <div style="color:var(--text-main); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Analyzing${mode === 'deep' ? ' deeply' : ''}...</div>
      <div style="color:var(--text-muted); font-size:10px; margin-top:8px;">Extracting context from conversation</div>
    </div>
  `;

  // Extract chat messages
  const chatResult = await extractChatFull();
  
  if (chatResult.error || !chatResult.messages || chatResult.messages.length === 0) {
    showFloatingExtractionError(container, chatResult.error || 'Could not read the chat. Make sure you have an active conversation.', mode);
    return;
  }

  // Send to background for AI processing
  safeSendMessage({
    action: 'extractContext',
    messages: chatResult.messages,
    chatTitle: chatResult.chatTitle,
    mode: mode
  }, (response) => {
    if (!response || !response.success) {
      showFloatingExtractionError(container, response?.error || 'Extraction failed. Please try again.', mode);
      return;
    }
    const name = response.data.projectName;
    if (!name || name === 'null' || name === 'Unknown') {
      response.data.projectName = chatResult.chatTitle || 'Unnamed Archive';
    }
    showFloatingExtractionResult(container, response.data, detectPlatform(), mode);
  });
}

function showFloatingExtractionError(container, message, mode) {
  container.innerHTML = `
    <div style="text-align:center; padding:16px 0;">
      <svg style="width:24px; height:24px; color:var(--danger); margin-bottom:12px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <div style="color:var(--danger); font-size:11px; margin-bottom:16px; line-height:1.5;">${escapeHtml(message)}</div>
    </div>
  `;

  const btnRetry = document.createElement('button');
  btnRetry.textContent = 'Try Again';
  btnRetry.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 8px;
    transition: all 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnRetry.onmouseover = () => { btnRetry.style.background = 'var(--bg-hover)'; };
  btnRetry.onmouseout = () => { btnRetry.style.background = 'transparent'; };
  btnRetry.onclick = () => runFloatingExtraction(container, mode);

  const btnBack = document.createElement('button');
  btnBack.textContent = '← Back';
  btnBack.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-muted);
    border: none;
    padding: 8px 16px;
    cursor: pointer;
    font-family: inherit;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 1px;
    transition: color 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnBack.onmouseover = () => { btnBack.style.color = 'var(--text-main)'; };
  btnBack.onmouseout = () => { btnBack.style.color = 'var(--text-muted)'; };
  btnBack.onclick = () => loadFloatingExtraction(container);

  container.appendChild(btnRetry);
  container.appendChild(btnBack);
}

function showFloatingExtractionResult(container, data, platform, mode) {
  container.innerHTML = '';

  // Result header
  const header = document.createElement('div');
  header.style.cssText = 'color:var(--text-muted); font-size:10px; margin-bottom:16px; font-weight:500; text-transform:uppercase; letter-spacing:1px; border-bottom:1px solid var(--border); padding-bottom:8px;';
  header.textContent = 'Extraction Complete';
  container.appendChild(header);

  // Result preview fields
  const fields = [
    { label: 'Project', value: escapeHtml(data.projectName || 'Unknown') },
    { label: 'Tech Stack', value: escapeHtml((data.techStack || []).join(', ') || 'None detected') },
    { label: 'Goals', value: `${(data.goals || []).length} found` },
    { label: 'Decisions', value: `${(data.decisions || []).length} found` }
  ];

  fields.forEach(f => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--border);';
    row.innerHTML = `
      <span style="color:var(--text-muted); font-size:10px; text-transform:uppercase; letter-spacing:0.5px; font-weight:500;">${f.label}</span>
      <span style="color:var(--text-main); font-size:11px; text-align:right; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${f.value}</span>
    `;
    container.appendChild(row);
  });

  // Summary
  if (data.summary) {
    const summaryBlock = document.createElement('div');
    summaryBlock.style.cssText = 'margin-top:12px; padding:12px; background:var(--bg-card); border:1px solid var(--border); border-radius:6px;';
    summaryBlock.innerHTML = `
      <div style="color:var(--text-muted); font-size:9px; text-transform:uppercase; letter-spacing:1px; margin-bottom:6px; font-weight:500;">Summary</div>
      <div style="color:var(--text-muted); font-size:11px; line-height:1.5;">${escapeHtml(data.summary)}</div>
    `;
    container.appendChild(summaryBlock);
  }

  // Spacer
  const spacer = document.createElement('div');
  spacer.style.cssText = 'height:16px;';
  container.appendChild(spacer);

  // Save button
  const btnSave = document.createElement('button');
  btnSave.innerHTML = `
    <svg style="width:14px; height:14px; vertical-align:middle; margin-right:8px; flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
    Save to Library
  `;
  btnSave.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: var(--text-main);
    color: var(--bg-card);
    border: none;
    border-radius: 0;
    padding: 14px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 10px;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnSave.onmouseover = () => { btnSave.style.opacity = '0.9'; };
  btnSave.onmouseout = () => { btnSave.style.opacity = '1'; };
  btnSave.onclick = () => {
    btnSave.disabled = true;
    btnSave.style.opacity = '0.5';
    btnSave.innerHTML = 'Saving...';
    safeSendMessage({
      action: 'saveCapsule',
      capsule: { platform: platform, sourceUrl: window.location.href, data: data }
    }, (response) => {
      if (response && response.success) {
        showFloatingToast('Context saved to library');
        container.innerHTML = `
          <style>
            @keyframes draw-check {
              100% { stroke-dashoffset: 0; }
            }
            @keyframes fade-in-up {
              0% { opacity: 0; transform: translateY(15px); }
              100% { opacity: 1; transform: translateY(0); }
            }
            .success-container {
              display: flex;
              flex-direction: column;
              align-items: center;
              padding: 10px 0;
              background: radial-gradient(circle at top, rgba(255, 255, 255, 0.03) 0%, transparent 80%);
              border-radius: 0;
              animation: fade-in-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
              box-sizing: border-box;
            }
            .success-icon-wrapper {
              position: relative;
              display: flex;
              align-items: center;
              justify-content: center;
              width: 48px;
              height: 48px;
              border-radius: 0;
              background: transparent;
              border: 1px solid var(--border);
              margin-bottom: 20px;
            }
            .success-circle-svg {
              width: 24px;
              height: 24px;
            }
            .success-circle-svg polyline {
              stroke-dasharray: 50;
              stroke-dashoffset: 50;
              stroke: var(--text-main);
              stroke-width: 1.5;
              fill: none;
              stroke-linecap: round;
              stroke-linejoin: round;
              animation: draw-check 0.5s 0.2s cubic-bezier(0.4, 0, 0.2, 1) forwards;
            }
            .success-title {
              font-family: 'ContextOS Inter', sans-serif;
              font-weight: 600;
              font-size: 11px;
              color: var(--text-muted);
              text-transform: uppercase;
              letter-spacing: 2px;
              margin-bottom: 8px;
              opacity: 0;
              animation: fade-in-up 0.5s 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .success-subtitle {
              font-family: 'ContextOS Playfair', 'Georgia', serif;
              font-style: italic;
              font-size: 18px;
              color: var(--text-main);
              margin-bottom: 24px;
              text-align: center;
              opacity: 0;
              animation: fade-in-up 0.5s 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .capsule-card {
              width: 100%;
              background: rgba(255, 255, 255, 0.015);
              border: 1px solid var(--border);
              border-radius: 0;
              padding: 16px;
              margin-bottom: 24px;
              box-sizing: border-box;
              opacity: 0;
              animation: fade-in-up 0.5s 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
              text-align: left;
            }
            .capsule-header {
              font-size: 10px;
              font-weight: 500;
              color: var(--text-muted);
              text-transform: uppercase;
              letter-spacing: 0.5px;
              margin-bottom: 12px;
              display: flex;
              align-items: center;
              justify-content: space-between;
            }
            .capsule-title {
              font-size: 13px;
              font-weight: 500;
              color: var(--text-main);
              margin-bottom: 12px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .capsule-badge {
              font-size: 9px;
              font-weight: 600;
              color: var(--text-main);
              background: transparent;
              border: 1px solid var(--text-main);
              padding: 2px 6px;
              border-radius: 0;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .capsule-divider {
              height: 1px;
              background: var(--border);
              margin: 12px 0;
            }
            .capsule-details {
              display: flex;
              flex-direction: column;
              gap: 8px;
            }
            .detail-row {
              display: flex;
              justify-content: space-between;
              font-size: 11px;
            }
            .detail-label {
              color: var(--text-muted);
            }
            .detail-value {
              color: var(--text-main);
              font-weight: 500;
              max-width: 140px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
            .success-actions {
              width: 100%;
              display: flex;
              flex-direction: column;
              gap: 10px;
              opacity: 0;
              animation: fade-in-up 0.5s 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .success-btn-primary {
              width: 100%;
              background: var(--text-main);
              color: var(--bg-card);
              border: none;
              border-radius: 0;
              padding: 13px 16px;
              font-size: 11px;
              font-weight: 600;
              text-transform: uppercase;
              letter-spacing: 1px;
              cursor: pointer;
              transition: all 0.2s ease;
              box-sizing: border-box;
              text-align: center;
              font-family: inherit;
            }
            .success-btn-primary:hover {
              opacity: 0.9;
              transform: translateY(-0.5px);
            }
            .success-btn-secondary {
              width: 100%;
              background: transparent;
              color: var(--text-muted);
              border: 1px solid var(--border);
              border-radius: 0;
              padding: 12px 16px;
              font-size: 11px;
              font-weight: 500;
              text-transform: uppercase;
              letter-spacing: 1px;
              cursor: pointer;
              transition: all 0.2s ease;
              box-sizing: border-box;
              text-align: center;
              font-family: inherit;
            }
            .success-btn-secondary:hover {
              color: var(--text-main);
              background: var(--bg-hover);
              border-color: var(--text-main);
            }
          </style>
          <div class="success-container">
            <div class="success-icon-wrapper">
              <svg class="success-circle-svg" viewBox="0 0 24 24" fill="none">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </div>
            <div class="success-title">Stored in Archive</div>
            <div class="success-subtitle">Context Saved</div>
            
            <div class="capsule-card">
              <div class="capsule-header">
                <span>Capsule Details</span>
                <span class="capsule-badge">SAVED</span>
              </div>
              <div class="capsule-title">${escapeHtml(data.projectName || 'Unnamed Context')}</div>
              <div class="capsule-divider"></div>
              <div class="capsule-details">
                <div class="detail-row">
                  <span class="detail-label">Tech Stack</span>
                  <span class="detail-value">${escapeHtml((data.techStack || []).join(', ') || 'General')}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">Key Goals</span>
                  <span class="detail-value">${(data.goals || []).length} items extracted</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">Platform</span>
                  <span class="detail-value" style="text-transform: capitalize;">${platform}</span>
                </div>
              </div>
            </div>
            
            <div class="success-actions">
              <button class="success-btn-primary" id="success-view-library">View Library</button>
              <button class="success-btn-secondary" id="success-close">Dismiss</button>
            </div>
          </div>
        `;

        // Attach action handlers
        const btnViewLibrary = container.querySelector('#success-view-library');
        if (btnViewLibrary) {
          btnViewLibrary.onclick = () => {
            renderFloatingMenu(container.parentElement, 'inject');
          };
        }

        const btnDismiss = container.querySelector('#success-close');
        if (btnDismiss) {
          btnDismiss.onclick = () => {
            container.parentElement.style.display = 'none';
          };
        }
      } else {
        btnSave.disabled = false;
        btnSave.style.opacity = '1';
        btnSave.innerHTML = 'Save Failed — Retry';
        showFloatingToast('Failed to save context');
      }
    });
  };

  // Re-extract button
  const btnReextract = document.createElement('button');
  btnReextract.textContent = 'Re-extract';
  btnReextract.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 8px;
    transition: all 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnReextract.onmouseover = () => { btnReextract.style.background = 'var(--bg-hover)'; };
  btnReextract.onmouseout = () => { btnReextract.style.background = 'transparent'; };
  btnReextract.onclick = () => runFloatingExtraction(container, mode);

  container.appendChild(btnSave);
  container.appendChild(btnReextract);
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  try {
    if (request.action === 'ping') {
      sendResponse({ success: true });
    } else if (request.action === 'extractChat') {
      extractChatFull()
        .then(sendResponse)
        .catch(err => sendResponse({ error: err.message, messages: [] }));
    } else if (request.action === 'injectText') {
      const result = injectText(request.text);
      sendResponse(result);
    }
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
  return true; 
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.contextos_theme) {
    setUITheme(changes.contextos_theme.newValue === 'light');
  }
});

if (document.readyState === 'complete') {
  injectFloatingUI();
} else {
  window.addEventListener('load', injectFloatingUI);
}

function showFloatingConfirm(menu, message, onConfirm, onCancel) {
  const overlay = document.createElement('div');
  overlay.id = 'contextos-confirm-overlay';
  overlay.style.cssText = `
    position: absolute;
    inset: 0;
    background: var(--bg);
    opacity: 0.98;
    z-index: 100;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 24px;
    text-align: center;
    border-radius: 8px;
    box-sizing: border-box;
    animation: contexts-fade-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  `;

  overlay.innerHTML = `
    <svg style="width: 28px; height: 28px; color: var(--warning); margin-bottom: 16px; flex-shrink: 0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01"/></svg>
    <div style="font-size: 13px; color: var(--text-main); font-weight: 500; line-height: 1.5; margin-bottom: 16px; font-family: inherit;">
      ${message}
    </div>
    <label style="display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 11px; color: var(--text-muted); cursor: pointer; margin-bottom: 20px; user-select: none;">
      <input type="checkbox" id="contextos-skip-warning" style="cursor: pointer; margin: 0; accent-color: var(--text-main);" />
      <span>Don't show this warning again</span>
    </label>
  `;

  const btnContainer = document.createElement('div');
  btnContainer.style.cssText = 'display: flex; gap: 10px; width: 100%; box-sizing: border-box;';

  const btnConfirm = document.createElement('button');
  btnConfirm.textContent = 'Inject Anyway';
  btnConfirm.style.cssText = `
    flex: 1;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: var(--text-main);
    color: var(--bg-card);
    border: none;
    border-radius: 6px;
    padding: 12px 14px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 600;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    transition: opacity 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnConfirm.onmouseover = () => { btnConfirm.style.opacity = '0.9'; };
  btnConfirm.onmouseout = () => { btnConfirm.style.opacity = '1'; };
  btnConfirm.onclick = () => {
    const skipCheckbox = uiEl('contextos-skip-warning');
    const skipChecked = skipCheckbox ? skipCheckbox.checked : false;
    overlay.remove();
    onConfirm(skipChecked);
  };

  const btnCancel = document.createElement('button');
  btnCancel.textContent = 'Cancel';
  btnCancel.style.cssText = `
    flex: 1;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: transparent;
    color: var(--text-muted);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 14px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    transition: all 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnCancel.onmouseover = () => {
    btnCancel.style.background = 'var(--bg-hover)';
    btnCancel.style.color = 'var(--text-main)';
  };
  btnCancel.onmouseout = () => {
    btnCancel.style.background = 'transparent';
    btnCancel.style.color = 'var(--text-muted)';
  };
  btnCancel.onclick = () => {
    overlay.remove();
    if (onCancel) onCancel();
  };

  btnContainer.appendChild(btnCancel);
  btnContainer.appendChild(btnConfirm);
  overlay.appendChild(btnContainer);
  menu.appendChild(overlay);
}

function showFloatingToast(message) {
  let toastContainer = uiEl('contextos-toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'contextos-toast-container';
    toastContainer.style.cssText = `
      position: fixed;
      bottom: 84px;
      right: 24px;
      z-index: 9999999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    `;
    getUIRoot().appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.style.cssText = `
    background: var(--bg-card, #0a0a0a);
    color: var(--text-main, #f5f5f5);
    border: 1px solid var(--border, #262626);
    border-radius: 6px;
    padding: 12px 18px;
    font-family: 'ContextOS Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 12px;
    font-weight: 500;
    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    gap: 10px;
    transform: translateY(20px);
    opacity: 0;
    transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    pointer-events: auto;
  `;
  
  const floatingUI = uiEl('contextos-floating-ui');
  if (floatingUI && floatingUI.classList.contains('light')) {
    toast.style.background = '#ffffff';
    toast.style.color = '#171717';
    toast.style.borderColor = '#e5e5e5';
  }

  toast.innerHTML = `
    <svg style="width: 14px; height: 14px; color: #10b981; flex-shrink: 0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
    <span>${message}</span>
  `;

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
  }, 10);

  setTimeout(() => {
    toast.style.transform = 'translateY(-20px)';
    toast.style.opacity = '0';
    setTimeout(() => {
      toast.remove();
    }, 350);
  }, 2800);
}

// ── Tier 1 Features: Token Estimator, Counter, and Archiver ──

const PLATFORM_LIMITS = {
  chatgpt: 128000,
  claude: 200000,
  gemini: 1000000,
  deepseek: 64000
};

function estimateTokens(text) {
  if (!text) return 0;
  
  // Standard CL100K splitting regex matching words, numbers, unicode, punctuation, spaces
  const regex = /'s|'t|'re|'ve|'m|'ll|'d|[a-zA-Z0-9]+|[\u0080-\uFFFF]+|[^\s\w\u0080-\uFFFF]+|\s+/g;
  const matches = text.match(regex);
  if (!matches) return 0;

  let count = 0;
  for (const match of matches) {
    if (match.trim().length === 0) {
      count += Math.ceil(match.length / 4);
    } else if (/^[a-zA-Z]+$/.test(match)) {
      const len = match.length;
      if (len <= 4) {
        count += 1;
      } else {
        count += Math.ceil(len / 3.8);
      }
    } else if (/^[0-9]+$/.test(match)) {
      count += Math.ceil(match.length / 3);
    } else if (/^[\u0080-\uFFFF]+$/.test(match)) {
      count += Math.ceil(match.length * 1.5);
    } else {
      const len = match.length;
      if (len <= 2) {
        count += 1;
      } else {
        count += Math.ceil(len / 1.5);
      }
    }
  }
  return count;
}

let apiConversationTokens = null;
let claudePromptCacheUntil = null;
let lastTokenCount = 0;

// recount: false skips re-reading the conversation (a full DOM scan) and
// only re-renders the ring/tooltip/badges from the last count. The 1s
// timer tick uses that; real recounts come from DOM mutations or API data.
function updateTokenTracking({ recount = true } = {}) {
  const platform = detectPlatform();

  if (recount) {
    if (platform === 'claude' && apiConversationTokens !== null) {
      lastTokenCount = apiConversationTokens;
    } else {
      const chatResult = extractChat();
      let totalText = '';
      if (chatResult && chatResult.messages) {
        totalText = chatResult.messages.map(m => m.content).join(' ');
      }
      lastTokenCount = estimateTokens(totalText);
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
    let html = `<div style="font-weight: 600; margin-bottom: 2px;">Context: ${tokenCount.toLocaleString()} / ${limit.toLocaleString()} tokens (${percent.toFixed(1)}%)</div>`;
    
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
      
      html += `<div style="font-weight: 500; border-top: 1px solid var(--border); margin-top: 4px; padding-top: 4px; color: ${cacheTimerText ? '#10b981' : 'var(--text-muted)'};">Prompt Cache: ${cacheTimerText ? `Active (Expires in ${cacheTimerText})` : 'Inactive'}</div>`;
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
    right: 24px;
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
    
    const menuEl = uiEl('contextos-floating-ui')?.querySelector('div');
    if (menuEl) {
      menuEl.style.display = 'block';
      renderFloatingMenu(menuEl, 'extract');
    }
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
  document.addEventListener('input', (e) => {
    const editor = getEditorElement();
    if (editor && (e.target === editor || editor.contains(e.target))) {
      updateInputCounter();
    }
  });

  document.addEventListener('focusin', (e) => {
    const editor = getEditorElement();
    if (editor && (e.target === editor || editor.contains(e.target))) {
      updateInputCounter();
    }
  });
  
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
  });

  // Scroll (captured from every scrollable element) and resize only need to
  // move a visible counter, at most once per frame.
  window.addEventListener('resize', scheduleCounterReposition);
  window.addEventListener('scroll', scheduleCounterReposition, true);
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

function startMessageObserver() {
  const observer = new MutationObserver((mutations) => {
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
  
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });
}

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
      <span style="font-weight: 500;">Prompt Cache:</span>
      <span style="font-weight: 600; color: ${cacheTimerText ? '#10b981' : 'var(--text-muted)'};">${cacheTimerText ? `Active (${cacheTimerText})` : 'Inactive'}</span>
    </div>
  `;
}

function setupBridgeListener() {
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    
    if (event.data && event.data.type === 'CONTEXTOS_CLAUDE_USAGE') {
      claudeUsageMetrics = event.data.data;
      updateClaudeUsageUI();
      updateTokenTracking({ recount: false }); // Refresh tooltip and badge
    } else if (event.data && event.data.type === 'CONTEXTOS_CLAUDE_CONVERSATION') {
      updateClaudeTokenTrackingFromApi(event.data.data);
    }
  });

  // Track URL changes in SPAs to reset/recalculate, and tick cache timer
  let lastUrl = window.location.href;
  setInterval(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      apiConversationTokens = null; // Clear cached API tokens for the new chat!
      claudePromptCacheUntil = null; // Reset cache timer for the new chat!
      setTimeout(() => {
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
