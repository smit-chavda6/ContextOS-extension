function extractGemini() {
  const messages = [];
  
  const userTurns = document.querySelectorAll('.query-text');
  const aiTurns = document.querySelectorAll('.model-response-text');

  const maxLen = Math.max(userTurns.length, aiTurns.length);
  
  for (let i = 0; i < maxLen; i++) {
    if (userTurns[i]) {
      messages.push({ role: 'user', content: userTurns[i].innerText.trim() });
    }
    if (aiTurns[i]) {
      messages.push({ role: 'assistant', content: aiTurns[i].innerText.trim() });
    }
  }

  return messages;
}
