function extractChatGPT() {
  const messages = [];
  
  const turns = document.querySelectorAll('[data-message-author-role]');
  
  turns.forEach(turn => {
    const role = turn.getAttribute('data-message-author-role');
    const content = turn.innerText.trim();
    if (content.length > 0) {
      messages.push({ role, content });
    }
  });

  if (messages.length > 0) return messages;

  // Fallback: [data-message-author-role] is the only selector this relies
  // on. If ChatGPT ever renames or removes it, degrade to the same
  // structural heuristic used for Claude/DeepSeek instead of returning
  // nothing.
  return extractAlternatingConversationFallback();
}
