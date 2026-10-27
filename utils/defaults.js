// Default model/endpoint per provider. Shared by the popup (script tag) and
// the background service worker (importScripts) so the two can't drift.
const PROVIDER_DEFAULTS = {
  openai: { model: 'gpt-6-luna' },
  anthropic: { model: 'claude-haiku-5-5' },
  gemini: { model: 'gemini-3.5-flash' },
  deepseek: { model: 'deepseek-flash' },
  ollama: { model: 'llama3', endpoint: 'http://localhost:11434/v1' },
  perplexity: { model: 'sonar' },
  openrouter: { model: 'google/gemma-4-31b-it:free', endpoint: 'https://openrouter.ai/api/v1' },
  // 2024-10-21 is the first GA version that accepts max_completion_tokens.
  azure: { apiVersion: '2024-10-21' },
  custom: {}
};

// Model IDs the provider has shut down, mapped to their replacement. Older
// versions saved the default model into settings, so without this those
// users would keep calling a model that no longer exists.
const RETIRED_MODELS = {
  deepseek: { 'deepseek-chat': 'deepseek-flash' },
  openrouter: { 'meta-llama/llama-3-8b-instruct:free': 'google/gemma-4-31b-it:free' }
};

function currentModel(provider, model) {
  return RETIRED_MODELS[provider]?.[model] || model;
}
