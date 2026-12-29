import { useState, useMemo, useEffect } from 'react';
import { Search, ChevronDown, ExternalLink } from 'lucide-react';
import { SiteHeader, SiteFooter } from './SiteChrome.jsx';
import { useTheme } from './theme.js';
import { DEFAULT_MODELS } from './siteInfo.js';

// Model IDs marked as defaults come from the extension (utils/defaults.js).
// Notes describe how ContextOS calls each API and what was verified in
// testing; no prices or speed claims, which change too often to keep right.
const D = DEFAULT_MODELS;
const MODELS = [
  { id: 'gemini-default', provider: 'Google', name: 'Gemini 3.5 Flash', modelId: D.gemini, isDefault: true, rating: 'excellent', cost: 'Free tier', json: 'Native (JSON response type)', key: 'aistudio.google.com/apikey', recommended: true, url: 'https://ai.google.dev/gemini-api/docs/models',
    pros: ['Free API key from Google AI Studio, no card needed', 'Native JSON output', 'Verified with a new free key: ~2s to verify, ~10s for an extraction'],
    cons: ['Free tier has per-minute limits (error 429: wait a minute)', 'Can be briefly busy (error 503)', 'On the free tier Google may use requests to improve its products', 'Google now routes this ID to Gemini 3.6 Flash'],
    contextosVerdict: 'Best way to start for free. The extension default for Gemini.' },
  { id: 'gemini-38', provider: 'Google', name: 'Gemini 3.8 Flash', modelId: 'gemini-3.8-flash', rating: 'good', cost: 'Free tier', json: 'Native (JSON response type)', key: 'aistudio.google.com/apikey', url: 'https://ai.google.dev/gemini-api/docs/models',
    pros: ['Newest Flash model, on the free tier', 'Google\'s pick for new projects'],
    cons: ['Not yet tested with ContextOS', 'Same free-tier rate limits as other Flash models'],
    contextosVerdict: 'Set it as the model in Settings to try the newest free Gemini.' },
  { id: 'gemini-4-argon', provider: 'Google', name: 'Gemini 4 Argon', modelId: 'gemini-4-argon', rating: 'good', cost: 'Paid (no free tier)', json: 'Native (JSON response type)', key: 'aistudio.google.com/apikey', url: 'https://ai.google.dev/gemini-api/docs/models',
    pros: ['Google\'s most capable model'],
    cons: ['Not available on the free tier', 'Not yet tested with ContextOS', 'More than an extraction needs'],
    contextosVerdict: 'Only if you already pay for Gemini; Flash is enough for extraction.' },
  { id: 'gemini-lite', provider: 'Google', name: 'Gemini 3.5 Flash-Lite', modelId: 'gemini-3.5-flash-lite', rating: 'good', cost: 'Free tier', json: 'Native (JSON response type)', key: 'aistudio.google.com/apikey', url: 'https://ai.google.dev/gemini-api/docs/models',
    pros: ['Free tier', 'Correct JSON in testing'],
    cons: ['Was noticeably slower than 3.5 Flash in testing'],
    contextosVerdict: 'Works; use it if 3.5 Flash is rate-limited.' },
  { id: 'gemini-25', provider: 'Google', name: 'Gemini 2.5 Flash / Flash-Lite', modelId: 'gemini-2.5-flash', rating: 'caution', cost: 'Free tier', json: 'Native', key: 'aistudio.google.com/apikey', url: 'https://ai.google.dev/gemini-api/docs/models',
    pros: ['Still works for older API keys'],
    cons: ['New API keys get "no longer available to new users" (verified)'],
    contextosVerdict: 'Avoid on new keys. Use Gemini 3.5 Flash-Lite or 3.8 Flash.' },
  { id: 'anthropic-default', provider: 'Anthropic', name: 'Claude Haiku 5.5', modelId: D.anthropic, isDefault: true, rating: 'excellent', cost: 'Paid', json: 'By instruction (no JSON mode)', key: 'console.anthropic.com', recommended: true, url: 'https://platform.claude.com/docs/en/about-claude/models/overview',
    pros: ['Fast and low-cost Claude model', 'Follows the "JSON only" instruction well', 'Large context window for long chats'],
    cons: ['Paid API (separate from a Claude.ai subscription)'],
    contextosVerdict: 'The extension default for Anthropic; a good everyday choice.' },
  { id: 'anthropic-sonnet', provider: 'Anthropic', name: 'Claude Sonnet 5.5', modelId: 'claude-sonnet-5-5', rating: 'good', cost: 'Paid (higher)', json: 'By instruction (no JSON mode)', key: 'console.anthropic.com', url: 'https://platform.claude.com/docs/en/about-claude/models/overview',
    pros: ['More thorough results for "Deep Detail" extractions'],
    cons: ['Costs more than Haiku per extraction'],
    contextosVerdict: 'Worth it for complex architecture discussions.' },
  { id: 'anthropic-opus', provider: 'Anthropic', name: 'Claude Opus 5.5', modelId: 'claude-opus-5-5', rating: 'good', cost: 'Paid (high)', json: 'By instruction (no JSON mode)', key: 'console.anthropic.com', url: 'https://platform.claude.com/docs/en/about-claude/models/overview',
    pros: ['Anthropic\'s recommended model for most demanding work', '1M-token context window for very long chats'],
    cons: ['About twice the price of Sonnet 5.5', 'Not yet tested with ContextOS'],
    contextosVerdict: 'Only for very long or complex chats; Haiku or Sonnet is usually enough.' },
  { id: 'anthropic-fable', provider: 'Anthropic', name: 'Claude Fable 5.1', modelId: 'claude-fable-5-1', rating: 'caution', cost: 'Paid (highest)', json: 'By instruction (no JSON mode)', key: 'console.anthropic.com', url: 'https://platform.claude.com/docs/en/about-claude/models/overview',
    pros: ['Anthropic\'s most capable model'],
    cons: ['Highest price and slowest of the Claude models', 'Built for long reasoning tasks, not extraction', 'Not yet tested with ContextOS'],
    contextosVerdict: 'Overkill for extraction. Use Haiku or Sonnet.' },
  { id: 'openai-default', provider: 'OpenAI', name: 'GPT-6 Luna', modelId: D.openai, isDefault: true, rating: 'good', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.openai.com/api-keys', recommended: true, url: 'https://developers.openai.com/api/docs/models',
    pros: ['OpenAI\'s low-cost model and the official GPT-4o mini replacement', 'Native JSON mode', 'Enables semantic search in the library (OpenAI embeddings)'],
    cons: ['Not yet tested with a live key', 'Paid API (separate from a ChatGPT subscription)'],
    contextosVerdict: 'The extension default for OpenAI. Reasoning models are handled automatically.' },
  { id: 'openai-sol', provider: 'OpenAI', name: 'GPT-6.1 Sol', modelId: 'gpt-6.1-sol', rating: 'good', cost: 'Paid (higher)', json: 'Native (JSON mode)', key: 'platform.openai.com/api-keys', url: 'https://developers.openai.com/api/docs/models',
    pros: ['Near-flagship quality for deeper extractions'],
    cons: ['Costs more than Luna', 'Not yet tested with ContextOS'],
    contextosVerdict: 'For "Deep Detail" extractions of complex chats.' },
  { id: 'openai-4o-mini', provider: 'OpenAI', name: 'GPT-4o mini', modelId: 'gpt-4o-mini', rating: 'caution', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.openai.com/api-keys', url: 'https://developers.openai.com/api/docs/models',
    pros: ['Tested with ContextOS (the previous default)'],
    cons: ['Deprecated: OpenAI removes it from the API on January 14, 2027'],
    contextosVerdict: 'Still works until then. If you saved it in Settings, switch to gpt-6-luna.' },
  { id: 'deepseek-default', provider: 'DeepSeek', name: 'DeepSeek V4.1 Flash', modelId: D.deepseek, isDefault: true, rating: 'good', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.deepseek.com', recommended: true, url: 'https://api-docs.deepseek.com/',
    pros: ['DeepSeek\'s current main model ID', 'Very low cost', 'Native JSON mode'],
    cons: ['Not yet tested with a live key', 'Can be slow or rate-limited at busy times'],
    contextosVerdict: 'The extension default for DeepSeek. A cheap option that returns clean JSON.' },
  { id: 'deepseek-pro', provider: 'DeepSeek', name: 'DeepSeek V4 Pro', modelId: 'deepseek-v4-pro', rating: 'good', cost: 'Paid', json: 'Native (JSON mode)', key: 'platform.deepseek.com', url: 'https://api-docs.deepseek.com/',
    pros: ['DeepSeek\'s larger model for harder chats', 'Native JSON mode'],
    cons: ['Costs more than Flash', 'Not yet tested with ContextOS'],
    contextosVerdict: 'Only if Flash misses details.' },
  { id: 'deepseek-chat', provider: 'DeepSeek', name: 'DeepSeek Chat (old ID)', modelId: 'deepseek-chat', rating: 'caution', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.deepseek.com', url: 'https://api-docs.deepseek.com/',
    pros: ['Nothing to do: ContextOS switches it to deepseek-flash automatically'],
    cons: ['DeepSeek scheduled this ID to be discontinued on July 24, 2026'],
    contextosVerdict: 'Retired. Saved settings using it now call deepseek-flash.' },
  { id: 'ollama-default', provider: 'Ollama', name: 'Llama 3 (local)', modelId: D.ollama, isDefault: true, rating: 'good', cost: 'Free (your PC)', json: 'By instruction', key: 'No key: ollama.com/download', url: 'https://ollama.com/library',
    pros: ['Free and fully private: nothing leaves your computer', 'No account needed'],
    cons: ['Needs a reasonably fast PC; small models are less precise', 'Long chats are processed in smaller parts', 'Start Ollama with OLLAMA_ORIGINS=chrome-extension://* so the extension can reach it'],
    contextosVerdict: 'Best for privacy. Larger local models give better results.' },
  { id: 'openrouter-default', provider: 'OpenRouter', name: 'OpenRouter (free models)', modelId: D.openrouter, isDefault: true, rating: 'caution', cost: 'Free & paid models', json: 'By instruction', key: 'openrouter.ai/keys', url: 'https://openrouter.ai/models',
    pros: ['One key for many models, including free ones', 'Saved settings using the removed Llama 3 8B free model switch to the new default automatically'],
    cons: ['Free models change often; check the model ID still exists', 'Small free models are less precise; long chats are split into parts'],
    contextosVerdict: 'Handy for trying many models. Prefer a larger model for real work.' },
  { id: 'azure-default', provider: 'Azure', name: 'Azure OpenAI deployment', modelId: 'your deployment name', rating: 'good', cost: 'Paid (enterprise)', json: 'Native (JSON mode)', key: 'portal.azure.com', url: 'https://learn.microsoft.com/azure/ai-services/openai/',
    pros: ['Your organisation\'s own OpenAI deployment', 'Semantic search with an embedding deployment'],
    cons: ['Needs endpoint, deployment name and (for search) an embedding deployment'],
    contextosVerdict: 'For teams that already use Azure.' },
  { id: 'perplexity-default', provider: 'Perplexity', name: 'Perplexity Sonar', modelId: D.perplexity, isDefault: true, rating: 'caution', cost: 'Paid', json: 'By instruction', key: 'perplexity.ai/settings/api', url: 'https://docs.perplexity.ai/',
    pros: ['Works if it is the only key you have'],
    cons: ['A web-search model: may add citations to the output'],
    contextosVerdict: 'Not recommended for extraction.' },
  { id: 'custom', provider: 'Custom', name: 'Any OpenAI-compatible API', modelId: 'set in Settings', rating: 'good', cost: 'Varies', json: 'By instruction', key: 'Optional', url: null,
    pros: ['LM Studio, vLLM, LiteLLM and similar servers', 'API key optional'],
    cons: ['Quality depends on the model you run', 'Long chats are processed in smaller parts'],
    contextosVerdict: 'Use it for self-hosted or other compatible providers.' },
];

const PROVIDERS = ['All', 'Google', 'Anthropic', 'OpenAI', 'DeepSeek', 'Ollama', 'OpenRouter', 'Azure', 'Perplexity', 'Custom'];
const RATING = {
  excellent: { label: 'Excellent', color: 'var(--ok)' },
  good: { label: 'Good', color: 'var(--accent)' },
  caution: { label: 'Use with care', color: 'var(--warn)' },
};

const CRITERIA = [
  ['Clean JSON output', 'ContextOS asks the model for JSON. Models with a native JSON mode (Gemini, OpenAI, DeepSeek, Azure) return it reliably. Others follow the instruction, and the extension repairs JSON wrapped in extra text, so most models work.'],
  ['Speed', 'You wait while the model reads the chat. Long chats are split into parts and processed two at a time, so a faster model matters most on long conversations.'],
  ['Filling every field', 'Every saved context has the same fields: project, goals, tech stack, constraints, decisions, things to avoid, open questions, code and a summary. Larger models fill them more completely and invent less.']
];

function ModelRow({ model }) {
  const [open, setOpen] = useState(false);
  const rating = RATING[model.rating];
  return (
    <li className="border-b border-[var(--border)]">
      <div className="py-5 grid gap-x-6 gap-y-3 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] md:items-start">
        <div>
          <h3 className="text-[19px] font-semibold leading-tight">
            {model.recommended ? <span className="mark">{model.name}</span> : model.name}
          </h3>
          <p className="mt-1 text-[15px] text-[var(--text-muted)]">{model.provider}{model.recommended ? ', recommended' : ''}</p>
        </div>
        <div className="min-w-0">
          <p className="text-[16px] leading-[1.55]">{model.contextosVerdict}</p>
          <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-[var(--text-muted)]">
            <div className="flex gap-1.5"><dt>Model ID</dt><dd><code className="code text-[var(--text-main)]">{model.modelId}</code>{model.isDefault ? ' (default)' : ''}</dd></div>
            <div className="flex gap-1.5"><dt>Cost</dt><dd className="text-[var(--text-main)]">{model.cost}</dd></div>
            <div className="flex gap-1.5"><dt>JSON</dt><dd className="text-[var(--text-main)]">{model.json}</dd></div>
          </dl>
        </div>
        <div className="flex md:flex-col md:items-end gap-3 justify-between">
          <span className="inline-flex items-center gap-2 text-[15px] font-medium whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: rating.color }} aria-hidden="true" />
            {rating.label}
          </span>
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            className="inline-flex items-center gap-1 text-[15px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            {open ? 'Hide details' : 'Pros and cons'}
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>
      {open && (
        <div className="pb-6 grid gap-6 sm:grid-cols-2 md:pl-[calc(15rem+1.5rem)] text-[15px] leading-[1.55]">
          <div>
            <h4 className="font-semibold">Good</h4>
            <ul className="mt-1.5 space-y-1 list-disc pl-5 text-[var(--text-muted)]">{model.pros.map(p => <li key={p}>{p}</li>)}</ul>
          </div>
          <div>
            <h4 className="font-semibold">Watch out for</h4>
            <ul className="mt-1.5 space-y-1 list-disc pl-5 text-[var(--text-muted)]">{model.cons.map(c => <li key={c}>{c}</li>)}</ul>
          </div>
          <p className="sm:col-span-2 text-[var(--text-muted)]">
            API key: {model.key}.
            {model.url && <> <a href={model.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-[3px] hover:text-[var(--text-main)]">Provider docs <ExternalLink className="w-3.5 h-3.5" /></a></>}
          </p>
        </div>
      )}
    </li>
  );
}

export default function ModelsPage() {
  const [theme, toggleTheme] = useTheme();
  const [provider, setProvider] = useState('All');
  const [query, setQuery] = useState('');
  const [onlyRecommended, setOnlyRecommended] = useState(false);

  useEffect(() => { document.title = 'Which AI model to use with ContextOS'; }, []);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return MODELS.filter(m => {
      if (provider !== 'All' && m.provider !== provider) return false;
      if (onlyRecommended && !m.recommended) return false;
      if (q && ![m.name, m.provider, m.modelId, m.contextosVerdict].some(t => t.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [provider, query, onlyRecommended]);

  const reset = () => { setProvider('All'); setQuery(''); setOnlyRecommended(false); };
  const control = 'h-11 rounded-lg bg-[var(--bg-card)] border border-[var(--border)] text-[16px] outline-none focus:border-[var(--text-main)]';

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-main)]">
      <a href="#main" className="skip-link">Skip to content</a>
      <SiteHeader theme={theme} onToggle={toggleTheme} />

      <main id="main" className="max-w-6xl mx-auto px-4 sm:px-6">
        <section className="pt-12 md:pt-16 pb-12">
          <h1 className="display text-[42px] sm:text-[56px] lg:text-[68px] max-w-[18ch]">Which AI model should you use?</h1>
          <p className="mt-6 text-[19px] leading-[1.5] text-[var(--text-muted)] max-w-[56ch]">
            ContextOS uses your own API key to read your chats. Start free with <strong className="text-[var(--text-main)] font-semibold">Gemini 3.5 Flash</strong> (a free key, no card) or run a model on your computer with Ollama. Each entry below has the exact model ID to paste into Settings.
          </p>
        </section>

        <section aria-labelledby="criteria" className="pb-14 grid gap-8 md:grid-cols-3">
          <h2 id="criteria" className="sr-only">What makes a model work well</h2>
          {CRITERIA.map(([t, d]) => (
            <div key={t}>
              <h3 className="text-[19px] font-semibold">{t}</h3>
              <p className="mt-1.5 text-[16px] leading-[1.6] text-[var(--text-muted)]">{d}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="models-heading" className="pb-20">
          <h2 id="models-heading" className="display text-[34px] md:text-[42px]">All models</h2>
          <div className="mt-6 sticky top-16 z-30 bg-[var(--bg)] py-3 border-b border-[var(--border)] flex flex-wrap items-center gap-3">
            <label className="relative flex-1 min-w-[14rem] max-w-sm">
              <span className="sr-only">Search models</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
              <input type="search" placeholder="Search models" value={query} onChange={e => setQuery(e.target.value)} className={`${control} w-full pl-9 pr-3`} />
            </label>
            <label className="flex items-center gap-2">
              <span className="sr-only">Provider</span>
              <select value={provider} onChange={e => setProvider(e.target.value)} className={`${control} pl-3`}>
                {PROVIDERS.map(p => <option key={p} value={p}>{p === 'All' ? 'All providers' : p}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-[16px] cursor-pointer">
              <input type="checkbox" checked={onlyRecommended} onChange={e => setOnlyRecommended(e.target.checked)} className="w-4 h-4 accent-[var(--text-main)]" />
              Recommended only
            </label>
            <span className="ml-auto text-[15px] text-[var(--text-muted)]" role="status">{filtered.length} of {MODELS.length}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-16">
              <p className="text-[17px]">No models match these filters.</p>
              <button type="button" onClick={reset} className="mt-3 underline underline-offset-[3px]">Show all models</button>
            </div>
          ) : (
            <ul>{filtered.map(m => <ModelRow key={m.id} model={m} />)}</ul>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
