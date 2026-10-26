// Default model/endpoint per provider. Shared by the popup (script tag) and
// the background service worker (importScripts) so the two can't drift.
const PROVIDER_DEFAULTS = {
  openai: { model: 'gpt-4o-mini' },
  anthropic: { model: 'claude-haiku-5-5' },
  gemini: { model: 'gemini-flash-latest' },
  deepseek: { model: 'deepseek-chat' },
  ollama: { model: 'llama3', endpoint: 'http://localhost:11434/v1' },
  perplexity: { model: 'sonar' },
  openrouter: { model: 'meta-llama/llama-3-8b-instruct:free', endpoint: 'https://openrouter.ai/api/v1' },
  // 2024-10-21 is the first GA version that accepts max_completion_tokens.
  azure: { apiVersion: '2024-10-21' },
  custom: {}
};
