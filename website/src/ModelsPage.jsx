import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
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
  Moon,
  Terminal,
  ArrowRight,
  Download,
  Layers,
  Shield,
  DollarSign,
  Clock
} from 'lucide-react';

const MODELS = [
  { id: 'gpt-4o', provider: 'OpenAI', name: 'GPT-4o', rating: 'excellent', speed: 'Fast (~3s)', cost: '$2.50 / $10 per 1M', jsonMode: true, contextWindow: '128K tokens', pros: ['Native JSON mode — zero preamble risk', 'Excellent instruction-following', 'Fastest flagship from OpenAI', 'Vision capability'], cons: ['Higher cost than mini variants', 'Overkill for simple extractions'], contextosVerdict: 'Top pick for deep-detail extractions. Best accuracy on complex multi-field capsules.', recommended: true, url: 'https://platform.openai.com/docs/models/gpt-4o' },
  { id: 'gpt-4o-mini', provider: 'OpenAI', name: 'GPT-4o mini', rating: 'excellent', speed: 'Very Fast (~1s)', cost: '$0.15 / $0.60 per 1M', jsonMode: true, contextWindow: '128K tokens', pros: ['Native JSON mode guaranteed', 'Extremely cheap for high-volume use', 'Sub-second latency', 'Reliable schema adherence'], cons: ['Slightly less nuanced on complex decisions'], contextosVerdict: 'Best overall value. Default recommendation for standard extractions. Reliable, fast, cheap.', recommended: true, url: 'https://platform.openai.com/docs/models/gpt-4o-mini' },
  { id: 'o3-mini', provider: 'OpenAI', name: 'o3-mini', rating: 'good', speed: 'Medium (~2-3s)', cost: '$1.10 / $4.40 per 1M', jsonMode: true, contextWindow: '200K tokens', pros: ['Strong reasoning for tricky chats', 'Native JSON mode', 'Large context'], cons: ['Slower due to reasoning overhead', 'Cost-inefficient for simple extractions'], contextosVerdict: 'Good for unusually complex conversations. Unnecessary overhead for standard use.', recommended: false, url: 'https://platform.openai.com/docs/models' },
  { id: 'claude-3-5-haiku', provider: 'Anthropic', name: 'Claude 3.5 Haiku', rating: 'excellent', speed: 'Very Fast (~1.5s)', cost: '$0.80 / $4 per 1M', jsonMode: true, contextWindow: '200K tokens', pros: ['Fastest Claude model', 'Native JSON output', 'Excellent at structured tasks', 'Best cost-performance in Anthropic lineup'], cons: ['Less powerful than Sonnet on ambiguous content'], contextosVerdict: 'Best Anthropic option for ContextOS. Fast, reliable JSON, massive context window.', recommended: true, url: 'https://docs.anthropic.com/en/docs/about-claude/models' },
  { id: 'claude-sonnet-4', provider: 'Anthropic', name: 'Claude Sonnet 4.5', rating: 'excellent', speed: 'Fast (~3-4s)', cost: '$3 / $15 per 1M', jsonMode: true, contextWindow: '200K tokens', pros: ['State-of-the-art reasoning', 'Excellent nuanced extraction', 'Native JSON mode', '200K context handles massive chats'], cons: ['Higher cost', 'Overkill for simple projects'], contextosVerdict: 'Premium choice for deep extractions from complex architectural discussions.', recommended: true, url: 'https://docs.anthropic.com/en/docs/about-claude/models' },
  { id: 'claude-opus-4', provider: 'Anthropic', name: 'Claude Opus 4', rating: 'good', speed: 'Slow (~8-12s)', cost: '$15 / $75 per 1M', jsonMode: true, contextWindow: '200K tokens', pros: ['Most powerful Claude model', 'Best for highly complex reasoning'], cons: ['Extremely expensive', 'Slow — poor UX for extension use', 'Cost-prohibitive for iterative extractions'], contextosVerdict: 'Not recommended for extension use. Cost and latency make it impractical. Use Sonnet instead.', recommended: false, url: 'https://docs.anthropic.com/en/docs/about-claude/models' },
  { id: 'gemini-2-5-flash', provider: 'Google', name: 'Gemini 2.5 Flash', rating: 'excellent', speed: 'Very Fast (~0.5s)', cost: '$0.15 / $0.60 per 1M', jsonMode: true, contextWindow: '1M tokens', pros: ['1M context window', 'Native JSON mode', 'Very cheap', 'Thinking mode available'], cons: ['Thinking mode adds cost', 'Occasional over-verbosity'], contextosVerdict: 'Exceptional value. Massive context for long chats. Recommended for Gemini users.', recommended: true, url: 'https://ai.google.dev/gemini-api/docs/models' },
  { id: 'gemini-2-5-pro', provider: 'Google', name: 'Gemini 2.5 Pro', rating: 'good', speed: 'Medium (~3s)', cost: '$1.25 / $10 per 1M', jsonMode: true, contextWindow: '1M tokens', pros: ['Best reasoning in Google lineup', '1M context', 'Native JSON'], cons: ['More expensive than Flash', 'Slower for simple tasks'], contextosVerdict: 'Use Flash instead unless you have unusually complex multi-session extractions.', recommended: false, url: 'https://ai.google.dev/gemini-api/docs/models' },
  { id: 'deepseek-chat', provider: 'DeepSeek', name: 'DeepSeek V3 (Chat)', rating: 'good', speed: 'Medium (~2s)', cost: '$0.27 / $1.10 per 1M', jsonMode: true, contextWindow: '64K tokens', pros: ['Very cheap', 'Capable JSON extraction', 'Good reasoning'], cons: ['Server rate limits common', 'Latency spikes to 10-15s under load', 'Smaller context'], contextosVerdict: 'Workable but unreliable under load. Expect occasional timeout errors.', recommended: false, url: 'https://platform.deepseek.com/docs' },
  { id: 'deepseek-r1', provider: 'DeepSeek', name: 'DeepSeek R1', rating: 'caution', speed: 'Slow (~15s)', cost: '$0.55 / $2.19 per 1M', jsonMode: false, contextWindow: '64K tokens', pros: ['Strong chain-of-thought reasoning', 'Very low cost'], cons: ['No native JSON mode', 'Preambles contaminate output', 'Parser failures on complex schemas'], contextosVerdict: 'Avoid for ContextOS. Reasoning output contaminates JSON responses and breaks the extension parser.', recommended: false, url: 'https://platform.deepseek.com/docs' },
  { id: 'perplexity-sonar', provider: 'Perplexity', name: 'Sonar (sonar)', rating: 'caution', speed: 'Medium (~3s)', cost: '$1 / $1 per 1M', jsonMode: false, contextWindow: '127K tokens', pros: ['Web search capability', 'Up-to-date knowledge'], cons: ['No JSON mode', 'Injects citations into output', 'Unreliable schema adherence'], contextosVerdict: 'Not suitable. Web search features add noise to extraction output. JSON compliance unreliable.', recommended: false, url: 'https://docs.perplexity.ai' },
  { id: 'openrouter-haiku', provider: 'OpenRouter', name: 'Claude 3.5 Haiku via OpenRouter', rating: 'good', speed: 'Fast (~2s)', cost: '~$0.80 / $4 + margin', jsonMode: true, contextWindow: '200K tokens', pros: ['Access to top models with one API key', 'No per-provider account needed', 'Good uptime failover'], cons: ['Slight cost premium', 'Routing latency varies'], contextosVerdict: 'Good for managing multiple models without multiple keys. Use direct Anthropic for best latency.', recommended: false, url: 'https://openrouter.ai/docs' },
  { id: 'llama-3-3-70b', provider: 'Ollama', name: 'Llama 3.3 70B (Local)', rating: 'good', speed: 'Slow (hardware-dependent)', cost: 'Free (local GPU)', jsonMode: true, contextWindow: '128K tokens', pros: ['Completely private', 'No API costs', 'Good JSON adherence on 70B'], cons: ['Requires powerful GPU (40GB+ VRAM)', 'Slow on CPU', 'Manual Ollama management'], contextosVerdict: 'Best local option if privacy is critical. Requires 40GB+ VRAM for comfortable speeds.', recommended: false, url: 'https://ollama.com' },
  { id: 'mistral-7b', provider: 'Ollama', name: 'Mistral 7B (Local)', rating: 'caution', speed: 'Medium (CPU feasible)', cost: 'Free (local CPU)', jsonMode: false, contextWindow: '32K tokens', pros: ['Runs on CPU', 'Fast for local model'], cons: ['No native JSON mode', 'Poor schema adherence', 'Small context window', 'Frequent preamble injection'], contextosVerdict: 'Too small for reliable extraction. Use Llama 3.3 70B at minimum.', recommended: false, url: 'https://ollama.com' },
  { id: 'azure-gpt-4o', provider: 'Azure', name: 'GPT-4o (Azure OpenAI)', rating: 'excellent', speed: 'Fast (~2s)', cost: 'Enterprise pricing', jsonMode: true, contextWindow: '128K tokens', pros: ['Enterprise SLA', 'Same model as OpenAI direct', 'Native JSON mode', 'VNet isolation available'], cons: ['Requires Azure subscription', 'Deployment management overhead'], contextosVerdict: 'Ideal for enterprise teams needing compliance. Same performance as OpenAI direct.', recommended: true, url: 'https://azure.microsoft.com/products/ai-services/openai-service' },
];

const PROVIDERS = ['All', 'OpenAI', 'Anthropic', 'Google', 'DeepSeek', 'Perplexity', 'OpenRouter', 'Ollama', 'Azure'];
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
              <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider border border-emerald-400/50 text-emerald-400 px-2 py-0.5 mb-2">
                <Star className="w-2.5 h-2.5" /> Recommended
              </span>
            )}
            <h3 className="font-editorial text-lg font-normal text-[var(--text-main)] leading-tight">{model.name}</h3>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">{model.provider}</span>
          </div>
          <span className={`text-[9px] font-mono uppercase tracking-wider px-2 py-1 border shrink-0 ${cfg.border} ${cfg.color} ${cfg.bg}`}>{cfg.label}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {[['Speed', model.speed], ['Context', model.contextWindow], ['JSON Mode', model.jsonMode ? 'Native ✓' : 'Not native ✗'], ['Cost', model.cost]].map(([label, val]) => (
            <div key={label} className="bg-[var(--bg)] border border-[var(--border)] p-2">
              <span className="text-[9px] font-mono uppercase tracking-wider text-[var(--text-muted)] block">{label}</span>
              <span className={`text-[11px] font-medium ${label === 'JSON Mode' ? (model.jsonMode ? 'text-emerald-400' : 'text-amber-400') : 'text-[var(--text-main)]'}`}>{val}</span>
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
                <span className="text-[9px] font-mono uppercase tracking-wider text-emerald-400 block mb-2">Pros</span>
                <ul className="space-y-1.5">{model.pros.map(p => <li key={p} className="flex items-start gap-2"><Check className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" /><span className="text-[11px] text-[var(--text-muted)]">{p}</span></li>)}</ul>
              </div>
              <div>
                <span className="text-[9px] font-mono uppercase tracking-wider text-red-400 block mb-2">Cons</span>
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

  // Page Loader states
  const [pageLoading, setPageLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStatus, setLoadStatus] = useState('BOOTSTRAPPING MODULES...');

  // Shutter theme switcher states
  const [shutterActive, setShutterActive] = useState(false);
  const [shutterPhase, setShutterPhase] = useState('covering'); // 'covering' | 'uncovering'
  const [shutterColor, setShutterColor] = useState('var(--text-main)');

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Page Load Progress Counter Simulation
  useEffect(() => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 8) + 4;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => setPageLoading(false), 500);
      }
      setLoadProgress(progress);

      if (progress < 25) {
        setLoadStatus('LOADING LLM DIRECTORY SCHEMA...');
      } else if (progress < 55) {
        setLoadStatus('ESTABLISHING SECURE CONTEXT ARCHIVE...');
      } else if (progress < 80) {
        setLoadStatus('RESOLVING MULTI-HOST SCRAPER PERMISSIONS...');
      } else {
        setLoadStatus('LLM MATRIX v1.2.0 ACTIVE.');
      }
    }, 60);

    return () => clearInterval(interval);
  }, []);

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
      if (q && !m.name.toLowerCase().includes(q) && !m.provider.toLowerCase().includes(q) && !m.contextosVerdict.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [providerFilter, ratingFilter, searchQuery, showOnlyRecommended]);

  const recommendedCount = MODELS.filter(m => m.recommended).length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-main)] flex flex-col font-sans selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)] relative overflow-hidden transition-colors duration-300">
      
      {/* 1. MINIMAL LOGO PAGE LOADER WITH SHUTTER EXIT */}
      <AnimatePresence>
        {pageLoading && (
          <motion.div
            key="page-loader"
            exit={{ opacity: 0, transition: { delay: 0.8, duration: 0.01 } }}
            className="fixed inset-0 z-50 flex pointer-events-auto bg-transparent"
          >
            {[0, 1, 2, 3].map((index) => (
              <motion.div
                key={`shutter-${index}`}
                initial={{ scaleY: 1 }}
                exit={{ scaleY: 0 }}
                style={{
                  originY: 1,
                  flex: 1,
                  height: '100%',
                  backgroundColor: 'var(--bg)',
                }}
                transition={{
                  duration: 0.5,
                  delay: index * 0.05 + 0.2,
                  ease: [0.76, 0, 0.24, 1]
                }}
              />
            ))}

            <motion.div
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="absolute inset-0 flex flex-col justify-center items-center p-8 select-none"
            >
              <div className="relative flex flex-col items-center">
                <div className="relative w-20 h-20 flex items-center justify-center mb-6">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                    className="absolute inset-0 rounded-full border-[1.5px] border-transparent border-t-[var(--text-main)] border-r-[var(--text-main)] opacity-70"
                  />
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                    className="absolute inset-[-8px] rounded-full border border-transparent border-b-[var(--text-muted)] border-l-[var(--text-muted)] opacity-30"
                  />
                  <img src={theme === 'dark' ? '/logo.png' : '/logo-light.png'} className="w-10 h-10 object-contain rounded-sm z-10" alt="Logo" />
                </div>

                <span className="font-editorial text-xl font-semibold tracking-tight text-[var(--text-main)] mb-4 glow-text">ContextOS.</span>

                <div className="flex items-center gap-2 font-mono text-[9px] text-[var(--text-muted)] uppercase tracking-widest border border-[var(--border)] px-3 py-1.5 rounded-sm bg-[var(--bg-card)]/50 backdrop-blur-sm">
                  <Terminal className="w-3 h-3 text-[var(--text-main)] animate-pulse" />
                  <span>{loadStatus}</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. DYNAMIC COLUMN SHUTTER TRANSITION WIPE */}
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
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300 opacity-60 hidden md:block"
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
            <span className="font-editorial text-2xl font-semibold tracking-tight glow-text cursor-default select-none">ContextOS.</span>
            <span className="hidden sm:inline-flex border border-[var(--border)] text-[var(--text-muted)] text-[9px] uppercase tracking-wider px-2.5 py-1 rounded-sm select-none">
              LLM Matrix v1.2.0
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

            <motion.a
              href="/contextos.zip"
              download
              whileHover={{ scale: 1.02, y: -0.5 }}
              whileTap={{ scale: 0.98 }}
              className="bg-[var(--text-main)] text-[var(--bg)] border border-[var(--text-main)] px-4 md:px-5 py-2 md:py-2.5 text-[10px] md:text-xs uppercase tracking-wider font-semibold hover:bg-transparent hover:text-[var(--text-main)] transition-all duration-300 flex items-center gap-2 shadow-[0_4px_20px_rgba(255,255,255,0.02)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download ZIP</span>
            </motion.a>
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
                Model Recommendations<br /><span className="italic font-normal premium-gradient-text">&amp; Performance Analysis</span>
              </motion.h1>
              
              <motion.p initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="text-[var(--text-muted)] text-xs md:text-sm leading-relaxed max-w-2xl mb-10">
                A comprehensive breakdown of {MODELS.length} models across {PROVIDERS.length - 1} providers — tested for JSON schema adherence, latency, cost, and compatibility with the ContextOS extraction pipeline. <strong className="text-[var(--text-main)]">{recommendedCount} models recommended</strong> for production use.
              </motion.p>
              
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} className="flex flex-wrap gap-4">
                {[[`${MODELS.length}`, 'Models Analysed'], [`${recommendedCount}`, 'Recommended'], [`${PROVIDERS.length - 1}`, 'Providers Covered'], ['JSON', 'Key Success Factor']].map(([num, label]) => (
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
                { icon: <Brain className="w-4 h-4 text-[var(--text-muted)]" />, title: 'Native JSON Mode', tag: 'Critical', tagColor: 'text-emerald-400 border-emerald-400/40', desc: 'The single most critical factor. Models without native JSON mode inject explanatory preambles that break the ContextOS parser. Only models with schema-constrained output are reliable.' },
                { icon: <Zap className="w-4 h-4 text-[var(--text-muted)]" />, title: 'Latency & Speed', tag: 'High Priority', tagColor: 'text-blue-400 border-blue-400/40', desc: 'Users wait at the popup for results. Models exceeding 8–10 seconds feel broken. Deep Detail mode adds overhead, so base speed matters significantly for user experience.' },
                { icon: <Globe className="w-4 h-4 text-[var(--text-muted)]" />, title: 'Schema Adherence', tag: 'High Priority', tagColor: 'text-blue-400 border-blue-400/40', desc: 'ContextOS sends a strict multi-field JSON schema: projectName, goals[], techStack[], constraints[], avoidList[], decisions[], summary. Models must populate all fields without hallucination.' },
              ].map(({ icon, title, desc, tag, tagColor }, i) => (
                <div key={title} className={`p-6 md:p-10 border-b md:border-b-0 border-[var(--border)] hover-glow transition-editorial ${i < 2 ? 'border-r' : ''}`}>
                  <div className="w-8 h-8 border border-[var(--border)] flex items-center justify-center mb-6">{icon}</div>
                  <div className="flex items-center gap-2 mb-3">
                    <h3 className="font-editorial text-xl font-normal text-[var(--text-main)]">{title}</h3>
                    <span className={`text-[8px] font-mono uppercase tracking-wider border px-1.5 py-0.5 ${tagColor}`}>{tag}</span>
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
                    <button key={p} onClick={() => setProviderFilter(p)} className={`text-[9px] font-mono uppercase tracking-wider px-3 py-1.5 border transition-all duration-200 ${providerFilter === p ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]' : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-focus)]'}`}>{p}</button>
                  ))}
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {RATINGS.map(r => (
                    <button key={r} onClick={() => setRatingFilter(r)} className={`text-[9px] font-mono uppercase tracking-wider px-3 py-1.5 border transition-all duration-200 ${ratingFilter === r ? 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)]' : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>{r === 'All' ? 'All Ratings' : RATING_CONFIG[r]?.label || r}</button>
                  ))}
                  <button onClick={() => setShowOnlyRecommended(v => !v)} className={`text-[9px] font-mono uppercase tracking-wider px-3 py-1.5 border transition-all duration-200 flex items-center gap-1.5 ${showOnlyRecommended ? 'bg-emerald-400 text-[var(--bg)] border-emerald-400' : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}><Star className="w-2.5 h-2.5" /> Recommended Only</button>
                </div>
              </div>
              <div className="mt-2.5 text-[9px] font-mono text-[var(--text-muted)] uppercase tracking-wider">{filtered.length} of {MODELS.length} models</div>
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
            <span className="font-editorial text-lg font-semibold tracking-tight text-[var(--text-main)] block mb-1">ContextOS.</span>
            <p className="text-[11px] text-[var(--text-muted)]">© {new Date().getFullYear()} ContextOS project. Open-source under MIT License.</p>
          </div>
          <div className="flex gap-8 text-[11px] font-mono text-[var(--text-muted)]">
            <Link to="/" className="hover:text-[var(--text-main)] transition-colors">← Homepage</Link>
            <span>v0.2.0</span>
            <span className="text-[var(--text-main)]">stable</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

