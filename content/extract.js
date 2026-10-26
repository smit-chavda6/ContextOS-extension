// Reading the conversation: platform detection, DOM extractors (content/extractors/*)
// and the platforms' own conversation APIs.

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

  return { platform, chatTitle: getChatTitle(), messages, url: window.location.href, extractedAt: Date.now() };
}

function getChatTitle() {
  return (document.title || '').replace(/\s*[-–|·]\s*(ChatGPT|Claude(\.ai)?|Gemini|Google Gemini|DeepSeek)\s*/gi, '').trim();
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
// The site's own data is tried first; the page is only scanned (the
// expensive part on long chats) when that fails.
async function extractChatFull() {
  const platform = detectPlatform();
  const apiExtractor = API_EXTRACTORS[platform];
  if (!apiExtractor) return extractChat();

  try {
    const messages = await apiExtractor();
    if (messages && messages.length > 0) {
      return { platform, chatTitle: getChatTitle(), messages, url: window.location.href, extractedAt: Date.now(), source: 'api' };
    }
  } catch (err) {
    console.warn('[ContextOS] API extraction failed, using page content instead:', err.message);
  }
  return { ...extractChat(), source: 'dom' };
}
