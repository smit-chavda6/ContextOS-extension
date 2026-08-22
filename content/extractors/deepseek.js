function extractDeepSeek() {
  let messages = [];

  // ── Strategy 1: Known hashed class markers (fast path; these are
  // build-tool-generated and WILL break on future DeepSeek deploys) ──
  const knownTurns = document.querySelectorAll('.dad65929, .f9bf27f8');
  if (knownTurns.length > 0) {
    knownTurns.forEach((turn, i) => {
      const content = turn.innerText.trim();
      if (content && content.length > 5) {
        messages.push({ role: i % 2 === 0 ? 'user' : 'assistant', content });
      }
    });
    if (messages.length > 0) return messages;
  }

  // ── Strategy 2: Semantic/attribute selectors more likely to survive a rebuild ──
  const semanticSelectors = [
    '[data-message-author-role]',
    '[class*="message-content"]',
    '[class*="_message_"]',
    '[class*="chat-message"]'
  ];
  const semanticTurns = document.querySelectorAll(semanticSelectors.join(', '));
  if (semanticTurns.length > 0) {
    semanticTurns.forEach((turn, i) => {
      const role = turn.getAttribute('data-message-author-role') || (i % 2 === 0 ? 'user' : 'assistant');
      const content = turn.innerText.trim();
      if (content && content.length > 5) {
        messages.push({ role, content });
      }
    });
    if (messages.length > 0) return messages;
  }

  // ── Strategy 3: Walk the main scrollable conversation container and
  // alternate its message-like children (same structural fallback used
  // for Claude, since it doesn't depend on any specific class name) ──
  const scrollables = [];
  document.querySelectorAll('div, main, section').forEach(el => {
    if (el.scrollHeight > el.clientHeight + 50 && el.clientHeight > 200) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 300 && rect.height > 200) {
        scrollables.push({ el, area: rect.width * rect.height, childCount: el.children.length });
      }
    }
  });
  scrollables.sort((a, b) => b.area - a.area);

  for (const scrollable of scrollables) {
    if (scrollable.childCount < 2) continue;

    const children = Array.from(scrollable.el.children);
    const messageBlocks = children.filter(child => {
      const text = child.innerText.trim();
      return text && text.length > 10;
    });

    if (messageBlocks.length >= 2) {
      messageBlocks.forEach((block, i) => {
        messages.push({
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: block.innerText.trim()
        });
      });
      if (messages.length > 0) return messages;
    }
  }

  return messages;
}
