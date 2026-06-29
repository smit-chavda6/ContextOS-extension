
async function callAzure(messages) {
  const response = await new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({
      action: 'callLLM',
      messages: messages
    }, (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(result);
      }
    });
  });

  if (!response.success) {
    throw new Error(response.error || 'AI Extraction call failed');
  }

  // Keep compatibility with choices structure
  return response.data.choices[0].message.content;
}
