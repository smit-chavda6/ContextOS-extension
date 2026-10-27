import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import DownloadCta from './DownloadCta.jsx';
import Wordmark from './Wordmark.jsx';
import { DEFAULT_MODELS, VERSION } from './siteInfo.js';
import {
  Search,
  Check,
  X,
  Zap,
  Globe,
  Brain,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Star,
  AlertTriangle,
  Cpu,
  Sun,
  Moon
} from 'lucide-react';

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
  { id: 'openai-default', provider: 'OpenAI', name: 'GPT-4o mini', modelId: D.openai, isDefault: true, rating: 'caution', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.openai.com/api-keys', url: 'https://developers.openai.com/api/docs/models',
    pros: ['Native JSON mode', 'Enables semantic search in the library (OpenAI embeddings)'],
    cons: ['Deprecated: OpenAI removes it from the API on January 14, 2027', 'Paid API (separate from a ChatGPT subscription)'],
    contextosVerdict: 'Still the extension default for OpenAI, but switch to GPT-6 Luna in Settings.' },
  { id: 'openai-luna', provider: 'OpenAI', name: 'GPT-6 Luna', modelId: 'gpt-6-luna', rating: 'good', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.openai.com/api-keys', recommended: true, url: 'https://developers.openai.com/api/docs/models',
    pros: ['OpenAI\'s low-cost model and the official GPT-4o mini replacement', 'Semantic search still uses OpenAI embeddings'],
    cons: ['Not yet tested with ContextOS', 'Paid API (separate from a ChatGPT subscription)'],
    contextosVerdict: 'The OpenAI model to use now. Set it as the model in Settings.' },
  { id: 'openai-sol', provider: 'OpenAI', name: 'GPT-6.1 Sol', modelId: 'gpt-6.1-sol', rating: 'good', cost: 'Paid (higher)', json: 'Native (JSON mode)', key: 'platform.openai.com/api-keys', url: 'https://developers.openai.com/api/docs/models',
    pros: ['Near-flagship quality for deeper extractions'],
    cons: ['Costs more than Luna', 'Not yet tested with ContextOS'],
    contextosVerdict: 'For "Deep Detail" extractions of complex chats.' },
  { id: 'deepseek-default', provider: 'DeepSeek', name: 'DeepSeek Chat', modelId: D.deepseek, isDefault: true, rating: 'caution', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.deepseek.com', url: 'https://api-docs.deepseek.com/',
    pros: ['Very low cost', 'Native JSON mode'],
    cons: ['DeepSeek scheduled this ID to be discontinued on July 24, 2026', 'If it fails, switch to deepseek-flash'],
    contextosVerdict: 'Old ID. Set the model to deepseek-flash in Settings.' },
  { id: 'deepseek-flash', provider: 'DeepSeek', name: 'DeepSeek V4.1 Flash', modelId: 'deepseek-flash', rating: 'good', cost: 'Paid (low cost)', json: 'Native (JSON mode)', key: 'platform.deepseek.com', recommended: true, url: 'https://api-docs.deepseek.com/',
    pros: ['DeepSeek\'s current main model ID', 'Very low cost', 'Native JSON mode'],
    cons: ['Not yet tested with ContextOS', 'Can be slow or rate-limited at busy times'],
    contextosVerdict: 'The DeepSeek model to use now. A cheap option that returns clean JSON.' },
  { id: 'deepseek-pro', provider: 'DeepSeek', name: 'DeepSeek V4 Pro', modelId: 'deepseek-v4-pro', rating: 'good', cost: 'Paid', json: 'Native (JSON mode)', key: 'platform.deepseek.com', url: 'https://api-docs.deepseek.com/',
    pros: ['DeepSeek\'s larger model for harder chats', 'Native JSON mode'],
    cons: ['Costs more than Flash', 'Not yet tested with ContextOS'],
    contextosVerdict: 'Only if Flash misses details.' },
  { id: 'ollama-default', provider: 'Ollama', name: 'Llama 3 (local)', modelId: D.ollama, isDefault: true, rating: 'good', cost: 'Free (your PC)', json: 'By instruction', key: 'No key: ollama.com/download', url: 'https://ollama.com/library',
    pros: ['Free and fully private: nothing leaves your computer', 'No account needed'],
    cons: ['Needs a reasonably fast PC; small models are less precise', 'Long chats are processed in smaller parts', 'Start Ollama with OLLAMA_ORIGINS=chrome-extension://* so the extension can reach it'],
    contextosVerdict: 'Best for privacy. Larger local models give better results.' },
  { id: 'openrouter-default', provider: 'OpenRouter', name: 'OpenRouter (free models)', modelId: D.openrouter, isDefault: true, rating: 'caution', cost: 'Free & paid models', json: 'By instruction', key: 'openrouter.ai/keys', url: 'https://openrouter.ai/models',
    pros: ['One key for many models, including free ones'],
    cons: ['The default free model has been removed from OpenRouter; pick a current ":free" model such as google/gemma-4-31b-it:free', 'Free models change often; check the model ID still exists', 'Small free models are less precise; long chats are split into parts'],
    contextosVerdict: 'Handy for trying many models. Set a current model ID in Settings.' },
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
const RATINGS = ['All', 'excellent', 'good', 'caution'];
const RATING_CONFIG = {
  excellent: { label: 'Excellent', color: 'text-emerald-400', border: 'border-emerald-400/30', bg: 'bg-emerald-400/5' },
  good: { label: 'Good', color: 'text-blue-400', border: 'border-blue-400/30', bg: 'bg-blue-400/5' },
  caution: { label: 'Caution', color: 'text-amber-400', border: 'border-amber-400/30', bg: 'bg-amber-400/5' },
};

const entranceContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05
    }
  }
};

const entranceItem = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 15 } }
};

function ModelCard({ model, index }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = RATING_CONFIG[model.rating];
  return (
    <motion.div
      variants={entranceItem}
      className={`border ${model.recommended ? 'border-emerald-400/40 shadow-[0_0_20px_-8px_rgba(52,211,153,0.15)]' : 'border-[var(--border)]'} bg-[var(--bg-card)] flex flex-col transition-all duration-300`}
    >
      <div className="p-6 flex-1">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            {model.recommended && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider border border-emerald-400/50 text-emerald-400 px-2 py-0.5 mb-2">
                <Star className="w-2.5 h-2.5" /> Recommended
              </span>
            )}
            <h3 className="font-editorial text-lg font-normal text-[var(--text-main)] leading-tight">{model.name}</h3>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">{model.provider}</span>
          </div>
          <span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-1 border shrink-0 ${cfg.border} ${cfg.color} ${cfg.bg}`}>{cfg.label}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {[['Model ID', model.modelId + (model.isDefault ? ' (default)' : '')], ['Cost', model.cost], ['JSON output', model.json], ['API key', model.key]].map(([label, val]) => (
            <div key={label} className="bg-[var(--bg)] border border-[var(--border)] p-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] block">{label}</span>
              <span className={`text-[11px] font-medium ${label === 'JSON output' ? (model.json.startsWith('Native') ? 'text-emerald-400' : 'text-amber-400') : label === 'Model ID' ? 'font-mono [overflow-wrap:anywhere]' : 'text-[var(--text-main)]'}`}>{val}</span>
            </div>
          ))}
        </div>
        <div className={`border ${cfg.border} ${cfg.bg} p-3`}>
          <div className="flex items-start gap-2">
            {model.recommended ? <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /> : model.rating === 'caution' ? <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" /> : <Cpu className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />}
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{model.contextosVerdict}</p>
          </div>
        </div>
      </div>
      <button onClick={() => setExpanded(e => !e)} className="border-t border-[var(--border)] px-6 py-3 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)] transition-colors w-full">
        <span>{expanded ? 'Hide Details' : 'Pros & Cons'}</span>
        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden border-t border-[var(--border)]">
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 block mb-2">Pros</span>
                <ul className="space-y-1.5">{model.pros.map(p => <li key={p} className="flex items-start gap-2"><Check className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" /><span className="text-[11px] text-[var(--text-muted)]">{p}</span></li>)}</ul>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-red-400 block mb-2">Cons</span>
                <ul className="space-y-1.5">{model.cons.map(c => <li key={c} className="flex items-start gap-2"><X className="w-3 h-3 text-red-400 shrink-0 mt-0.5" /><span className="text-[11px] text-[var(--text-muted)]">{c}</span></li>)}</ul>
              </div>
            </div>
            {model.url && <div className="px-6 pb-4"><a href={model.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[10px] font-mono text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"><ExternalLink className="w-3 h-3" /> Official Docs</a></div>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function ModelsPage() {
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') || 'dark';
    }
    return 'dark';
  });

  const [providerFilter, setProviderFilter] = useState('All');
  const [ratingFilter, setRatingFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showOnlyRecommended, setShowOnlyRecommended] = useState(false);

  // Shutter theme switcher states
  const [shutterActive, setShutterActive] = useState(false);
  const [shutterPhase, setShutterPhase] = useState('covering'); // 'covering' | 'uncovering'
  const [shutterColor, setShutterColor] = useState('var(--text-main)');

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => { document.title = 'Which AI model? · ContextOS'; }, []);

  // Sync Theme State with Body class & LocalStorage
  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light');
    } else {
      document.body.classList.remove('light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Track Mouse Move for Radial Gradient Ambient Glow
  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Trigger Dynamic Theme Switch with Column Shutter Wipe Overlay
  const triggerThemeChange = () => {
    const currentTextMain = getComputedStyle(document.documentElement).getPropertyValue('--text-main').trim();
    setShutterColor(currentTextMain);

    setShutterPhase('covering');
    setShutterActive(true);

    setTimeout(() => {
      setTheme(prev => prev === 'dark' ? 'light' : 'dark');
      setShutterPhase('uncovering');
    }, 450);

    setTimeout(() => {
      setShutterActive(false);
    }, 950);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return MODELS.filter(m => {
      if (providerFilter !== 'All' && m.provider !== providerFilter) return false;
      if (ratingFilter !== 'All' && m.rating !== ratingFilter) return false;
      if (showOnlyRecommended && !m.recommended) return false;
      if (q && ![m.name, m.provider, m.modelId, m.contextosVerdict].some(t => t.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [providerFilter, ratingFilter, searchQuery, showOnlyRecommended]);

  const recommendedCount = MODELS.filter(m => m.recommended).length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-main)] flex flex-col font-sans selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)] relative overflow-x-clip transition-colors duration-300">
      

      {shutterActive && (
        <div className="fixed inset-0 z-50 pointer-events-none flex">
          {[0, 1, 2, 3].map((index) => (
            <motion.div
              key={index}
              initial={{ scaleY: 0 }}
              animate={shutterPhase === 'covering' ? { scaleY: 1 } : { scaleY: 0 }}
              style={{
                originY: shutterPhase === 'covering' ? 0 : 1,
                flex: 1,
                height: '100%',
                backgroundColor: shutterColor,
              }}
              transition={{
                duration: 0.38,
                delay: index * 0.04,
                ease: [0.76, 0, 0.24, 1]
              }}
            />
          ))}
        </div>
      )}

      {/* Premium Texture & Background Overlays */}
      <div className="noise-grain absolute inset-0 pointer-events-none z-10 opacity-70"></div>

      {/* Dynamic Cursor ambient glow */}
      <div
        className="cursor-glow pointer-events-none fixed inset-0 z-0 transition-opacity duration-300 opacity-60 hidden md:block"
        style={{
          background: `radial-gradient(circle 500px at ${mousePos.x}px ${mousePos.y}px, var(--glow-color), transparent 80%)`
        }}
      />

      {/* Outer Layout Frame Lines (Awwwards Style) */}
      <div className="max-w-7xl mx-auto w-full border-x border-[var(--border)] flex-grow flex flex-col min-h-screen relative z-10 bg-transparent">

        {/* HEADER */}
        <header className="flex justify-between items-center px-6 md:px-12 py-6 border-b border-[var(--border)] sticky top-0 bg-[var(--bg)]/85 backdrop-blur-md z-40">
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-2 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors text-xs font-mono uppercase tracking-wider">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
              Back
            </Link>
            <span className="text-[var(--border)]">|</span>
            <Link to="/" aria-label="ContextOS home" className="flex items-center gap-2.5">
              <img src={theme === 'dark' ? '/logo.png' : '/logo-light.png'} className="w-[26px] h-[26px] object-contain select-none" alt="" />
              <Wordmark className="text-2xl leading-none glow-text select-none" />
            </Link>
            <span className="hidden sm:inline-flex border border-[var(--border)] text-[var(--text-muted)] font-mono text-[10px] uppercase tracking-[0.15em] px-2 py-1 select-none">
              Model Guide
            </span>
          </div>

          <div className="flex items-center gap-6">
            <nav className="hidden md:flex items-center gap-8 text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium select-none">
              <a href="#criteria" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Criteria</a>
              <a href="#database" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Database</a>
            </nav>

            {/* Theme Toggle Button */}
            <motion.button
              onClick={triggerThemeChange}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="border border-[var(--border)] hover:border-[var(--border-focus)] p-2 hover:bg-[var(--bg-hover)]/40 rounded-sm text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all cursor-pointer flex items-center justify-center"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </motion.button>

            <DownloadCta compact label="Download ZIP" />
          </div>
        </header>

        <main className="flex-grow">
          {/* HERO */}
          <section className="relative border-b border-[var(--border)] p-6 md:p-12 lg:p-20 overflow-hidden">
            <div className="radial-grid-bg absolute inset-0 pointer-events-none opacity-40" />
            <div className="absolute top-[20%] left-[15%] w-[400px] h-[400px] rounded-full bg-white/[0.012] blur-[100px] pointer-events-none" />
            
            <div className="relative z-10 max-w-4xl">
              <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)] mb-6">
                <span className="w-1.5 h-1.5 bg-[var(--text-main)] rounded-full inline-block animate-pulse" />
                <span>[01/03] Matrix Overview</span>
              </motion.div>
              
              <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.6, type: 'spring', stiffness: 90 }} className="text-4xl md:text-6xl font-editorial font-light tracking-tight leading-[1.08] mb-6 glow-text text-[var(--text-main)] select-none">
                Which AI model<br /><span className="italic font-normal premium-gradient-text">should you use?</span>
              </motion.h1>
              
              <motion.p initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="text-[var(--text-muted)] text-xs md:text-sm leading-relaxed max-w-2xl mb-10">
                {MODELS.length} options across {PROVIDERS.length - 1} providers, with the exact model ID to paste into the extension's Settings. Start free with <strong className="text-[var(--text-main)]">Gemini 3.5 Flash</strong> (free key, no card) or run a model locally with Ollama.
              </motion.p>
              
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} className="flex flex-wrap gap-4">
                {[[`${MODELS.length}`, 'Options'], [`${recommendedCount}`, 'Recommended'], [`${MODELS.filter(m => m.cost.startsWith('Free')).length}`, 'Free options'], [`${PROVIDERS.length - 1}`, 'Providers']].map(([num, label]) => (
                  <div key={label} className="border border-[var(--border)] bg-[var(--bg-card)] px-5 py-3">
                    <span className="font-editorial text-2xl font-light text-[var(--text-main)] block">{num}</span>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">{label}</span>
                  </div>
                ))}
              </motion.div>
            </div>
          </section>

          {/* WHAT MATTERS */}
          <section id="criteria" className="border-b border-[var(--border)] p-6 md:p-12 lg:p-16">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block text-center">[02/03] Selection Criteria</span>
            <h2 className="text-3xl md:text-4xl font-editorial font-light tracking-tight mb-12 text-center text-[var(--text-main)] select-none">
              What makes a model work<br /><span className="italic">with ContextOS</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 border border-[var(--border)]">
              {[
                { icon: <Brain className="w-4 h-4 text-[var(--text-muted)]" />, title: 'Clean JSON output', tag: 'Important', tagColor: 'text-emerald-400 border-emerald-400/40', desc: 'ContextOS asks the model for JSON. Models with a native JSON mode (Gemini, OpenAI, DeepSeek, Azure) return it reliably; the others follow the instruction, and the extension recovers JSON wrapped in extra text and repairs odd field types, so most models work.' },
                { icon: <Zap className="w-4 h-4 text-[var(--text-muted)]" />, title: 'Speed', tag: 'Comfort', tagColor: 'text-blue-400 border-blue-400/40', desc: 'You wait while the model reads the chat. Long chats are split into parts and processed two at a time, so a faster model makes a big difference on long conversations. Deep Detail asks for more output and takes longer.' },
                { icon: <Globe className="w-4 h-4 text-[var(--text-muted)]" />, title: 'Filling every field', tag: 'Quality', tagColor: 'text-blue-400 border-blue-400/40', desc: 'Every saved context has the same fields: project, goals, tech stack, constraints, decisions, things to avoid, open questions, code and a summary. Larger models fill them more completely and invent less.' },
              ].map(({ icon, title, desc, tag, tagColor }, i) => (
                <div key={title} className={`p-6 md:p-10 border-b md:border-b-0 border-[var(--border)] hover-glow transition-editorial ${i < 2 ? 'border-r' : ''}`}>
                  <div className="w-8 h-8 border border-[var(--border)] flex items-center justify-center mb-6">{icon}</div>
                  <div className="flex items-center gap-2 mb-3">
                    <h3 className="font-editorial text-xl font-normal text-[var(--text-main)]">{title}</h3>
                    <span className={`text-[10px] font-mono uppercase tracking-wider border px-1.5 py-0.5 ${tagColor}`}>{tag}</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* MODEL GRID */}
          <section id="database" className="border-b border-[var(--border)] relative">
            <div className="sticky top-[69px] z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md px-6 md:px-12 py-4">
              <div className="flex flex-col md:flex-row gap-4 items-start md:items-center flex-wrap">
                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <input type="text" placeholder="Search models..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full bg-[var(--bg-card)] border border-[var(--border)] pl-9 pr-4 py-2 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-focus)] font-mono" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PROVIDERS.map(p => (
                    <button key={p} onClick={() => setProviderFilter(p)} className={`text-[10px] font-mono uppercase tracking-wider px-3 py-1.5 border transition-all duration-200 ${providerFilter === p ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]' : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-focus)]'}`}>{p}</button>
                  ))}
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {RATINGS.map(r => (
                    <button key={r} onClick={() => setRatingFilter(r)} className={`text-[10px] font-mono uppercase tracking-wider px-3 py-1.5 border transition-all duration-200 ${ratingFilter === r ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]' : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>{r === 'All' ? 'All Ratings' : RATING_CONFIG[r]?.label || r}</button>
                  ))}
                  <button onClick={() => setShowOnlyRecommended(v => !v)} className={`text-[10px] font-mono uppercase tracking-wider px-3 py-1.5 border transition-all duration-200 flex items-center gap-1.5 ${showOnlyRecommended ? 'bg-emerald-400 text-[var(--bg)] border-emerald-400' : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}><Star className="w-2.5 h-2.5" /> Recommended Only</button>
                </div>
              </div>
              <div className="mt-2.5 text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider">{filtered.length} of {MODELS.length} models</div>
            </div>

            <div className="px-6 md:px-12 pt-10 pb-4">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] block">[03/03] Model Database</span>
            </div>

            <div className="px-6 md:px-12 pb-16">
              {filtered.length === 0 ? (
                <div className="text-center py-24 border border-[var(--border)] bg-[var(--bg-card)]">
                  <Search className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-4" />
                  <p className="text-sm text-[var(--text-muted)]">No models match your filters.</p>
                  <button onClick={() => { setProviderFilter('All'); setRatingFilter('All'); setSearchQuery(''); setShowOnlyRecommended(false); }} className="mt-4 text-[10px] font-mono uppercase tracking-wider border border-[var(--border)] px-4 py-2 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">Clear Filters</button>
                </div>
              ) : (
                <motion.div
                  variants={entranceContainer}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                >
                  {filtered.map((model, i) => <ModelCard key={model.id} model={model} index={i} />)}
                </motion.div>
              )}
            </div>
          </section>

        </main>

        {/* FOOTER */}
        <footer className="px-6 md:px-12 py-10 border-t border-[var(--border)] flex flex-col md:flex-row justify-between items-center gap-6 select-none">
          <div>
            <Wordmark className="text-lg block mb-1" />
            <p className="text-[11px] text-[var(--text-muted)]">© {new Date().getFullYear()} ContextOS. Built with care by smit-chavda6.</p>
          </div>
          <div className="flex gap-8 text-[11px] font-mono text-[var(--text-muted)]">
            <Link to="/" className="hover:text-[var(--text-main)] transition-colors">← Homepage</Link>
            <a href="/privacy" className="hover:text-[var(--text-main)] transition-colors">Privacy</a>
            <span>v{VERSION}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

