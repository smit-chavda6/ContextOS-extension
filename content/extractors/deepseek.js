function extractDeepSeek() {
  const messages = [];
  
  const turns = document.querySelectorAll('.dad65929, .f9bf27f8');
  
  turns.forEach((turn, i) => {
    messages.push({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: turn.innerText.trim()
    });
  });

  return messages;
}
