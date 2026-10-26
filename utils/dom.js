function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Last-resort chat extraction shared by extractors that don't otherwise
// have a fallback: finds the largest scrollable container on the page and
// treats its children as alternating user/assistant turns. Used when a
// platform's specific selectors (class names, data attributes) find
// nothing, so extraction degrades gracefully instead of returning empty.
// `detectRole(block, index)` can override the default alternation.
function extractAlternatingConversationFallback(detectRole = (block, i) => (i % 2 === 0 ? 'user' : 'assistant')) {
  const messages = [];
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
    const messageBlocks = children.filter(child => child.innerText.trim().length > 10);

    if (messageBlocks.length >= 2) {
      messageBlocks.forEach((block, i) => {
        messages.push({
          role: detectRole(block, i),
          content: block.innerText.trim()
        });
      });
      if (messages.length > 0) return messages;
    }
  }

  return messages;
}
