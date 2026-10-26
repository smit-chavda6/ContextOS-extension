function extractClaude() {
  let messages = [];

  // ── Strategy 1: data-testid based selectors (multiple known variants) ──
  const testIdSelectors = [
    '[data-testid="human-turn"]',
    '[data-testid="ai-turn"]',
    '[data-testid="user-human-turn"]',
    '[data-testid="chat-message-text"]',
    '[data-testid="user-message"]',
    '[data-testid="assistant-message"]',
    '[data-testid="conversation-turn-human"]',
    '[data-testid="conversation-turn-assistant"]'
  ];
  
  const testIdTurns = document.querySelectorAll(testIdSelectors.join(', '));
  if (testIdTurns.length > 0) {
    testIdTurns.forEach((turn, i) => {
      const tid = (turn.getAttribute('data-testid') || '').toLowerCase();
      let role = i % 2 === 0 ? 'user' : 'assistant';
      if (tid.includes('human') || tid.includes('user')) role = 'user';
      else if (tid.includes('ai') || tid.includes('assistant')) role = 'assistant';
      const content = turn.innerText.trim();
      if (content && content.length > 5) {
        messages.push({ role, content });
      }
    });
    if (messages.length > 0) return messages;
  }

  // ── Strategy 2: Class-name pattern matching (partial class names) ──
  const allElements = document.querySelectorAll('div, article, section');
  const humanPatterns = ['human', 'user-message', 'user_message', 'human-turn', 'human_turn', 'UserMessage'];
  const aiPatterns = ['assistant', 'claude', 'ai-turn', 'ai_turn', 'response', 'AssistantMessage', 'model-response'];
  
  const humanEls = [];
  const aiEls = [];
  
  allElements.forEach(el => {
    const cls = el.className || '';
    if (typeof cls !== 'string') return;
    const clsLower = cls.toLowerCase();
    
    if (humanPatterns.some(p => clsLower.includes(p.toLowerCase()))) {
      humanEls.push(el);
    } else if (aiPatterns.some(p => clsLower.includes(p.toLowerCase()))) {
      aiEls.push(el);
    }
  });
  
  if (humanEls.length > 0 || aiEls.length > 0) {
    // Interleave human and AI messages
    const maxLen = Math.max(humanEls.length, aiEls.length);
    for (let i = 0; i < maxLen; i++) {
      if (humanEls[i]) {
        const text = humanEls[i].innerText.trim();
        if (text && text.length > 5) messages.push({ role: 'user', content: text });
      }
      if (aiEls[i]) {
        const text = aiEls[i].innerText.trim();
        if (text && text.length > 5) messages.push({ role: 'assistant', content: text });
      }
    }
    if (messages.length > 0) return messages;
  }

  // ── Strategy 3: Find contenteditable (input area) and prose/rendered areas ──
  const proseElements = document.querySelectorAll(
    '.prose, [class*="prose"], [class*="markdown"], [class*="rendered"], ' +
    '.font-claude-message, .font-user-message'
  );
  
  if (proseElements.length > 0) {
    proseElements.forEach((el, i) => {
      const text = el.innerText.trim();
      if (text && text.length > 5) {
        const cls = (el.className || '').toLowerCase();
        const isUser = cls.includes('user');
        messages.push({ role: isUser ? 'user' : 'assistant', content: text });
      }
    });
    if (messages.length > 0) return messages;
  }

  // ── Strategy 4: Walk the main scrollable conversation container ──
  messages = extractAlternatingConversationFallback(detectClaudeRole);
  if (messages.length > 0) return messages;

  // ── Strategy 5: Ultimate fallback - grab all large visible text blocks ──
  const allBlocks = document.querySelectorAll(
    'div[class], article, section, [role="presentation"], [role="article"], ' +
    '[class*="turn"], [class*="Turn"], [class*="message"], [class*="Message"], ' +
    '[class*="chat"], [class*="Chat"], [class*="conversation"], [class*="Conversation"]'
  );
  
  const seen = new Set();
  const candidates = [];
  
  allBlocks.forEach(el => {
    const text = el.innerText.trim();
    // Must have meaningful text and not be a container for other candidates
    if (!text || text.length < 20) return;
    
    // Dedup: skip if we've already captured this text (parent/child overlap)
    const textKey = text.substring(0, 100);
    if (seen.has(textKey)) return;
    
    // Check this isn't a huge container (like the entire page)
    if (text.length > 50000) return;
    
    // Check it doesn't contain too many candidate-like children
    const candidateChildren = el.querySelectorAll('[class*="message"], [class*="turn"], [class*="Message"], [class*="Turn"]');
    if (candidateChildren.length > 2) return;
    
    seen.add(textKey);
    candidates.push(el);
  });
  
  if (candidates.length >= 2) {
    candidates.forEach((el, i) => {
      const text = el.innerText.trim();
      messages.push({
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: text
      });
    });
    if (messages.length > 0) return messages;
  }

  return messages;
}

// Role for a message block found by the structural fallback: class names
// first, then descendants, then plain alternation.
function detectClaudeRole(block, i) {
  const cls = (typeof block.className === 'string' ? block.className : '').toLowerCase();
  if (cls.includes('human') || cls.includes('user')) return 'user';
  if (cls.includes('assistant') || cls.includes('claude') || cls.includes('ai')) return 'assistant';
  if (block.querySelector('[class*="user"], [class*="human"]')) return 'user';
  if (block.querySelector('[class*="assistant"], [class*="claude"], [class*="prose"], [class*="markdown"]')) return 'assistant';
  return i % 2 === 0 ? 'user' : 'assistant';
}
