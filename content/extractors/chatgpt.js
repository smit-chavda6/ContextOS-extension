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

  return messages;
}
