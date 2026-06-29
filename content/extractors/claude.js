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

  // ── Strategy 4: Walk the conversation container ──
  // Find the main scrollable container (usually the largest scrollable div)
  const scrollables = [];
  document.querySelectorAll('div, main, section').forEach(el => {
    if (el.scrollHeight > el.clientHeight + 50 && el.clientHeight > 200) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 300 && rect.height > 200) {
        scrollables.push({
          el,
          area: rect.width * rect.height,
          childCount: el.children.length
        });
      }
    }
  });
  
  // Sort by area (largest first) and pick the one with multiple children
  scrollables.sort((a, b) => b.area - a.area);
  
  for (const scrollable of scrollables) {
    if (scrollable.childCount < 2) continue;
    
    const container = scrollable.el;
    const children = Array.from(container.children);
    
    // Filter children that look like message blocks (have substantial text)
    const messageBlocks = children.filter(child => {
      const text = child.innerText.trim();
      return text && text.length > 10;
    });
    
    if (messageBlocks.length >= 2) {
      messageBlocks.forEach((block, i) => {
        const text = block.innerText.trim();
        const blockCls = (block.className || '').toLowerCase();
        const blockHtml = block.innerHTML.toLowerCase();
        
        // Try to detect role from the block's content/class
        let role;
        if (blockCls.includes('human') || blockCls.includes('user')) {
          role = 'user';
        } else if (blockCls.includes('assistant') || blockCls.includes('claude') || blockCls.includes('ai')) {
          role = 'assistant';
        } else if (block.querySelector('[class*="user"], [class*="human"]')) {
          role = 'user';
        } else if (block.querySelector('[class*="assistant"], [class*="claude"], [class*="prose"], [class*="markdown"]')) {
          role = 'assistant';
        } else {
          // Alternate: first message is user, then assistant, etc.
          role = i % 2 === 0 ? 'user' : 'assistant';
        }
        
        messages.push({ role, content: text });
      });
      
      if (messages.length > 0) return messages;
    }
  }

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
