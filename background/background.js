const NORMAL_PROMPT = `You are a context extraction system. Read this AI conversation and extract structured context.

Return ONLY a valid JSON object. No explanation before or after. No markdown code blocks. Just raw JSON.

The JSON must follow this exact structure:
{
  "projectName": "string or null",
  "goals": ["array of strings, each a clear goal"],
  "techStack": ["array of strings, each a technology or tool mentioned"],
  "constraints": ["array of strings, each a rule or constraint mentioned"],
  "decisions": ["array of strings, each a decision that was made"],
  "avoidList": ["array of strings, each something explicitly rejected or avoided"],
  "openQuestions": ["array of strings, each an unresolved question"],
  "codeVault": [{"filename": "string or null", "language": "string (e.g. javascript)", "code": "exact working code snippet", "description": "short description"}],
  "tone": "string describing writing or communication style, or null",
  "deadline": "string if any deadline mentioned, or null",
  "summary": "2 sentence max summary of what this conversation was about"
}

Rules:
- Only include things explicitly stated in the conversation (except for "projectName" which can be inferred/generated based on context if not explicitly mentioned)
- For "projectName": If a project name is not explicitly mentioned, generate a short, highly relevant, and catchy project name based on the context of the conversation and the chat title (do not return null or "Unnamed project" if you can infer one).
- Do not infer or assume anything not said for other fields
- If a field has no relevant content, return an empty array or null
- For "codeVault": Only extract final, non-trivial, and essential code snippets (max 3 snippets, keep them concise, and do not copy huge boilerplate or unchanged code files) to optimize extraction speed.`;

const DEEP_PROMPT = `You are a context extraction system designed for DEEP, highly comprehensive analysis. Read this AI conversation and extract extremely detailed structured context.

Return ONLY a valid JSON object. No explanation before or after. No markdown code blocks. Just raw JSON.

The JSON must follow this exact structure:
{
  "projectName": "string or null",
  "goals": ["array of strings, capturing both high-level goals and granular micro-goals in exhaustive detail"],
  "techStack": ["array of strings, including all tools, versions, frameworks, and architecture choices mentioned"],
  "constraints": ["array of strings, detailing every technical, business, structural, or stylistic constraint"],
  "decisions": ["array of strings, comprehensively detailing every decision, rationale, and technical approach agreed upon"],
  "avoidList": ["array of strings, listing everything explicitly rejected, avoided, or cautioned against with reasons"],
  "openQuestions": ["array of strings, exhaustively listing all unresolved questions, blockers, or potential future work"],
  "codeVault": [{"filename": "string or null", "language": "string", "code": "exact working code snippet", "description": "detailed description of what this code does"}],
  "tone": "string describing the precise tone, communication style, and formatting preferences, or null",
  "deadline": "string if any timeline, roadmap, or deadline mentioned, or null",
  "summary": "A comprehensive, highly detailed paragraph summarizing the entire context, current state of the project, and key takeaways"
}

Rules:
- Be as exhaustive and detailed as possible. Extract every useful piece of context.
- For "projectName": If a project name is not explicitly mentioned, generate a short, highly relevant, and catchy project name based on the context of the conversation and the chat title (do not return null or "Unnamed project" if you can infer one).
- Write multiple detailed sentences for array items if necessary to preserve full technical nuance.
- For "codeVault": Capture final working snippets or reference configurations (max 5 snippets, keep them focused, and do not copy huge boilerplate or duplicate code files) to optimize extraction speed.
- If a field has no relevant content, return an empty array or null.`;

const STORAGE_KEY = 'contextos_capsules';

// Unified callLLM function supporting all active providers
async function callLLM(messages) {
  const config = await new Promise((resolve) => {
    chrome.storage.local.get([
      'contextos_active_provider',
      'contextos_provider_keys'
    ], (result) => {
      resolve(result);
    });
  });

  const activeProvider = config.contextos_active_provider || 'openai';
  const keys = config.contextos_provider_keys || {};

  const providerConfig = keys[activeProvider];
  if (!providerConfig) {
    throw new Error(`Configuration for ${activeProvider} is missing. Please configure it in Settings.`);
  }

  const requiresKey = ['openai', 'anthropic', 'gemini', 'deepseek', 'perplexity', 'openrouter', 'azure', 'custom'];
  if (requiresKey.includes(activeProvider) && !providerConfig.apiKey) {
    throw new Error(`API Key for ${activeProvider} is not configured. Please enter your API Key in the Settings tab.`);
  }

  let model = providerConfig.model || '';

  if (activeProvider === 'openai') {
    if (!model) model = 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1,
        max_completion_tokens: 4000
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'OpenAI API error');
    return data.choices[0].message.content;
  }

  if (activeProvider === 'anthropic') {
    if (!model) model = 'claude-3-5-sonnet-20240620';
    const systemMessage = messages.find(m => m.role === 'system');
    const userMessages = messages.filter(m => m.role !== 'system');
    
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': providerConfig.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model,
        max_tokens: 4000,
        system: systemMessage ? systemMessage.content : undefined,
        messages: userMessages.map(m => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content
        }))
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Anthropic API error');
    return data.content[0].text;
  }

  if (activeProvider === 'gemini') {
    if (!model) model = 'gemini-1.5-flash';
    const systemMessage = messages.find(m => m.role === 'system');
    const userMessage = messages.find(m => m.role === 'user');
    const promptText = (systemMessage ? `${systemMessage.content}\n\n` : '') + (userMessage ? userMessage.content : '');

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${providerConfig.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: promptText }]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
          maxOutputTokens: 4000
        }
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Gemini API error');
    return data.candidates[0].content.parts[0].text;
  }

  if (activeProvider === 'deepseek') {
    if (!model) model = 'deepseek-chat';
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1,
        max_tokens: 4000
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'DeepSeek API error');
    return data.choices[0].message.content;
  }

  if (activeProvider === 'ollama') {
    const endpoint = providerConfig.endpoint || 'http://localhost:11434/v1';
    const cleanUrl = endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint;
    const url = `${cleanUrl}/chat/completions`;
    if (!model) model = 'llama3';

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Ollama API error');
    return data.choices[0].message.content;
  }

  if (activeProvider === 'perplexity') {
    if (!model) model = 'sonar';
    const res = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Perplexity API error');
    return data.choices[0].message.content;
  }

  if (activeProvider === 'openrouter') {
    if (!model) model = 'meta-llama/llama-3-8b-instruct:free';
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`,
        'HTTP-Referer': 'https://contextos.ai',
        'X-Title': 'ContextOS'
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'OpenRouter API error');
    return data.choices[0].message.content;
  }

  if (activeProvider === 'azure') {
    const endpoint = providerConfig.endpoint;
    const deployment = providerConfig.deployment;
    const apiVersion = providerConfig.apiVersion || '2024-12-01-preview';
    if (!endpoint || !deployment) {
      throw new Error('Azure endpoint and deployment name are required.');
    }
    return callAzureLLM(messages, {
      endpoint,
      deployment,
      apiKey: providerConfig.apiKey,
      apiVersion
    });
  }

  if (activeProvider === 'custom') {
    const endpoint = providerConfig.endpoint;
    if (!endpoint) throw new Error('Endpoint URL is required for custom OpenAI-compatible provider.');
    const cleanUrl = endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint;
    const url = cleanUrl.endsWith('/chat/completions') ? cleanUrl : `${cleanUrl}/chat/completions`;

    const headers = { 'Content-Type': 'application/json' };
    if (providerConfig.apiKey) {
      headers['Authorization'] = `Bearer ${providerConfig.apiKey}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Custom API error');
    return data.choices[0].message.content;
  }

  throw new Error(`Unknown active provider: ${activeProvider}`);
}

async function callAzureLLM(messages, azureConfig) {
  const cleanUrl = azureConfig.endpoint.endsWith('/') ? azureConfig.endpoint.slice(0, -1) : azureConfig.endpoint;
  const url = `${cleanUrl}/openai/deployments/${azureConfig.deployment}/chat/completions?api-version=${azureConfig.apiVersion}`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': azureConfig.apiKey
    },
    body: JSON.stringify({
      messages,
      max_completion_tokens: 4000,
      temperature: 0.1
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Azure API error');
  return data.choices[0].message.content;
}

// Dynamic embedding generation
async function callEmbeddingLLM(text) {
  const config = await new Promise((resolve) => {
    chrome.storage.local.get([
      'contextos_active_provider',
      'contextos_provider_keys'
    ], resolve);
  });

  const activeProvider = config.contextos_active_provider || 'default';
  const keys = config.contextos_provider_keys || {};
  const providerConfig = keys[activeProvider];

  if (activeProvider === 'openai' && providerConfig?.apiKey) {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: text
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'OpenAI Embedding error');
    return data.data[0].embedding;
  }

  if (activeProvider === 'azure' && providerConfig?.apiKey && providerConfig?.endpoint) {
    const cleanUrl = providerConfig.endpoint.endsWith('/') ? providerConfig.endpoint.slice(0, -1) : providerConfig.endpoint;
    const deployment = providerConfig.deployment || 'text-embedding-3-small';
    const apiVersion = providerConfig.apiVersion || '2024-12-01-preview';
    const url = `${cleanUrl}/openai/deployments/${deployment}/embeddings?api-version=${apiVersion}`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': providerConfig.apiKey
      },
      body: JSON.stringify({
        input: text
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Azure Embedding error');
    return data.data[0].embedding;
  }



  return null;
}

async function verifyLLM(provider, providerConfig) {
  const messages = [{ role: 'user', content: 'Say OK' }];
  let model = providerConfig.model || '';

  if (provider === 'openai') {
    if (!model) model = 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        max_completion_tokens: 5,
        temperature: 0
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'OpenAI verify failed');
    return true;
  }

  if (provider === 'anthropic') {
    if (!model) model = 'claude-3-5-sonnet-20240620';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': providerConfig.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model,
        max_tokens: 5,
        messages: [{ role: 'user', content: 'Say OK' }]
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Anthropic verify failed');
    return true;
  }

  if (provider === 'gemini') {
    if (!model) model = 'gemini-1.5-flash';
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${providerConfig.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Say OK' }] }],
        generationConfig: { maxOutputTokens: 5, temperature: 0 }
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Gemini verify failed');
    return true;
  }

  if (provider === 'deepseek') {
    if (!model) model = 'deepseek-chat';
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 5,
        temperature: 0
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'DeepSeek verify failed');
    return true;
  }

  if (provider === 'ollama') {
    const endpoint = providerConfig.endpoint || 'http://localhost:11434/v1';
    const cleanUrl = endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint;
    const url = `${cleanUrl}/chat/completions`;
    if (!model) model = 'llama3';

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 5,
        temperature: 0
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Ollama verify failed');
    return true;
  }

  if (provider === 'perplexity') {
    if (!model) model = 'sonar';
    const res = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 5
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Perplexity verify failed');
    return true;
  }

  if (provider === 'openrouter') {
    if (!model) model = 'meta-llama/llama-3-8b-instruct:free';
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${providerConfig.apiKey}`,
        'HTTP-Referer': 'https://contextos.ai',
        'X-Title': 'ContextOS'
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 5
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'OpenRouter verify failed');
    return true;
  }

  if (provider === 'azure') {
    const endpoint = providerConfig.endpoint;
    const deployment = providerConfig.deployment;
    const apiVersion = providerConfig.apiVersion || '2024-12-01-preview';
    if (!endpoint || !deployment) {
      throw new Error('Azure endpoint and deployment name are required.');
    }
    const cleanUrl = endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint;
    const url = `${cleanUrl}/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': providerConfig.apiKey
      },
      body: JSON.stringify({
        messages,
        max_completion_tokens: 5,
        temperature: 0
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Azure verify failed');
    return true;
  }

  if (provider === 'custom') {
    const endpoint = providerConfig.endpoint;
    if (!endpoint) throw new Error('Endpoint URL is required.');
    const cleanUrl = endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint;
    const url = cleanUrl.endsWith('/chat/completions') ? cleanUrl : `${cleanUrl}/chat/completions`;

    const headers = { 'Content-Type': 'application/json' };
    if (providerConfig.apiKey) {
      headers['Authorization'] = `Bearer ${providerConfig.apiKey}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 5
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Custom verify failed');
    return true;
  }

  throw new Error(`Unknown active provider: ${provider}`);
}
function showErrorNotification(title, message) {
  if (typeof chrome !== 'undefined' && chrome.notifications) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: '/icons/icon128.png',
      title: title || 'ContextOS Alert',
      message: message || 'An error occurred.',
      priority: 2
    });
  }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'verifyLLM') {
    verifyLLM(request.provider, request.config)
      .then(() => sendResponse({ success: true }))
      .catch(err => {
        showErrorNotification('Settings Verification Failed', err.message);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }

  if (request.action === 'callLLM') {
    callLLM(request.messages)
      .then(content => {
        sendResponse({
          success: true,
          data: {
            choices: [
              {
                message: {
                  content: content
                }
              }
            ]
          }
        });
      })
      .catch(err => {
        showErrorNotification('API Call Failed', err.message);
        sendResponse({ success: false, error: err.message });
      });
    
    return true; 
  }

  if (request.action === 'extractContext') {
    const { messages, chatTitle, mode } = request;
    const conversationText = messages
      .map(m => `${m.role.toUpperCase()}: ${m.content}`)
      .join('\n\n');
    const charLimit = mode === 'deep' ? 32000 : 8000;
    const truncated = conversationText.slice(-charLimit);
    const prompt = mode === 'deep' ? DEEP_PROMPT : NORMAL_PROMPT;

    const aiMessages = [
      { role: 'system', content: prompt },
      { role: 'user', content: `Chat Page Title: "${chatTitle || ''}"\n\nExtract context from this conversation:\n\n${truncated}` }
    ];

    callLLM(aiMessages)
      .then(rawResponse => {
        const cleaned = rawResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        sendResponse({ success: true, data: parsed });
      })
      .catch(err => {
        showErrorNotification('Context Extraction Failed', err.message);
        sendResponse({ success: false, error: 'Extraction failed: ' + err.message });
      });

    return true;
  }

  if (request.action === 'generateEmbedding') {
    callEmbeddingLLM(request.text)
      .then(embedding => {
        if (!embedding) {
          sendResponse({ success: false, error: 'Embedding could not be generated' });
        } else {
          sendResponse({ success: true, embedding });
        }
      })
      .catch(err => sendResponse({ success: false, error: err.message }));

    return true;
  }

  if (request.action === 'saveCapsule') {
    const capsuleData = request.capsule;
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      const capsules = result[STORAGE_KEY] || [];
      const newCapsule = {
        id: Date.now().toString(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        platform: capsuleData.platform,
        projectName: capsuleData.data?.projectName || 'Unnamed project',
        sourceUrl: capsuleData.sourceUrl || '',
        ...capsuleData.data
      };
      capsules.push(newCapsule);
      chrome.storage.local.set({ [STORAGE_KEY]: capsules }, () => {
        if (chrome.runtime.lastError) {
          sendResponse({ success: false, error: chrome.runtime.lastError.message });
        } else {
          sendResponse({ success: true, capsule: newCapsule });
        }
      });
    });
    return true;
  }
});
