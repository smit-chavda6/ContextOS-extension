// Facts the site states about the extension, read from the extension's own
// files at build time so the site can't drift out of date again.
import manifest from '../../manifest.json';
import defaultsSource from '../../utils/defaults.js?raw';

export const VERSION = manifest.version;
export const REPO_URL = 'https://github.com/smit-chavda6/ContextOS-extension';
export const CHANGELOG_URL = `${REPO_URL}/blob/main/CHANGELOG.md`;
export const ISSUES_URL = `${REPO_URL}/issues/new`;

// Size of public/contextos.zip, injected by vite.config.js
// eslint-disable-next-line no-undef
export const ZIP_SIZE = typeof __ZIP_SIZE__ !== 'undefined' ? __ZIP_SIZE__ : '';

// Hosts the content scripts run on (manifest content_scripts matches)
export const CHAT_SITES = [...new Set(manifest.content_scripts.flatMap(cs => cs.matches))]
  .map(m => m.replace('https://', '').replace('/*', ''));

export const PERMISSIONS = manifest.permissions;

// { openai: 'gpt-4o-mini', ... } parsed from utils/defaults.js
export const DEFAULT_MODELS = Object.fromEntries(
  [...defaultsSource.matchAll(/^\s+(\w+): \{ model: '([^']+)'/gm)].map(m => [m[1], m[2]])
);

export const PROVIDERS = [
  { id: 'gemini', label: 'Google Gemini', cost: 'Free tier', key: 'https://aistudio.google.com/apikey' },
  { id: 'openai', label: 'OpenAI', cost: 'Paid', key: 'https://platform.openai.com/api-keys' },
  { id: 'anthropic', label: 'Anthropic', cost: 'Paid', key: 'https://console.anthropic.com/settings/keys' },
  { id: 'deepseek', label: 'DeepSeek', cost: 'Paid (low cost)', key: 'https://platform.deepseek.com/api_keys' },
  { id: 'ollama', label: 'Ollama', cost: 'Free (runs on your PC)', key: 'https://ollama.com/download' },
  { id: 'openrouter', label: 'OpenRouter', cost: 'Free & paid models', key: 'https://openrouter.ai/keys' },
  { id: 'perplexity', label: 'Perplexity', cost: 'Paid', key: 'https://www.perplexity.ai/settings/api' },
  { id: 'azure', label: 'Azure OpenAI', cost: 'Paid (enterprise)', key: 'https://portal.azure.com/' },
  { id: 'custom', label: 'Any OpenAI-compatible API', cost: 'Varies', key: null }
];
