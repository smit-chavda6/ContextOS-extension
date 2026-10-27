import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Trash2,
  Eye,
  Check,
  Loader2,
  Globe,
  Cpu,
  Layers,
  ArrowRight,
  X,
  RefreshCw,
  Code,
  Info,
  Shield,
  Flame,
  Terminal,
  Play,
  Sun,
  Moon,
  Menu,
  AlertTriangle
} from 'lucide-react';
import DownloadCta from './DownloadCta.jsx';
import Wordmark from './Wordmark.jsx';
import { HowItWorks, WhatsNew, FreeKeyGuide, Faq } from './Sections.jsx';
import { VERSION, ZIP_SIZE, REPO_URL, CHANGELOG_URL, ISSUES_URL, PERMISSIONS, CHAT_SITES } from './siteInfo.js';

// Feedback goes to a FormSubmit alias when VITE_FEEDBACK_ENDPOINT is set
// (e.g. https://formsubmit.co/ajax/<alias>); otherwise it opens a
// pre-filled GitHub issue. No email address is shipped in the site.
const FEEDBACK_ENDPOINT = import.meta.env.VITE_FEEDBACK_ENDPOINT || '';

const MOCK_PLATFORMS = {
  claude: {
    name: 'Claude',
    url: 'https://claude.ai/chat/c5d8a-9f2b',
    chatTitle: 'ContextOS Web App Setup',
    transcript: [
      { role: 'user', content: 'We need to build a landing page for ContextOS. Use React, Vite, and Tailwind CSS. The color scheme should match popup.css (dark editorial theme).' },
      { role: 'assistant', content: 'We should create a clean layout with #050505 background, #262626 borders, and Playfair Display font. Let\'s initialize it using `@tailwindcss/vite` plugin.' }
    ],
    extracted: {
      projectName: 'ContextOS Web App',
      goals: ['Build dark editorial landing page', 'Integrate interactive popup simulator', 'Provide zip packaging download'],
      techStack: ['React', 'Vite', 'Tailwind v4', 'CSS Variables'],
      decisions: ['Use Playfair Display font for editorial style', 'Power zip downloading via PowerShell script'],
      summary: 'Configuring a dark editorial landing page for ContextOS extension utilizing React, Vite, and Tailwind CSS v4, including a self-packing ZIP utility.'
    }
  },
  chatgpt: {
    name: 'ChatGPT',
    url: 'https://chatgpt.com/c/8e3a1-7c9b',
    chatTitle: 'Rust Web Audio Synth',
    transcript: [
      { role: 'user', content: 'How do I implement a custom synthesizer in Rust compiling to WebAssembly? I want to hook it to Web Audio API.' },
      { role: 'assistant', content: 'You can write a Rust library using `wasm-bindgen` and `web-sys` to generate audio samples on a worker thread using `AudioWorkletProcessor`.' }
    ],
    extracted: {
      projectName: 'Rust Web Audio Synth',
      goals: ['Build custom synthesizer in Rust', 'Compile Rust to WebAssembly', 'Hook synth to Web Audio API'],
      techStack: ['Rust', 'WebAssembly', 'wasm-bindgen', 'Web Audio API'],
      decisions: ['Use AudioWorkletProcessor for low-latency synthesis', 'Perform mathematical generation in WebAssembly'],
      summary: 'Designing a low-latency audio synthesizer using WebAssembly and Rust, communicating with Chrome\'s Web Audio API using AudioWorkletProcessor.'
    }
  },
  gemini: {
    name: 'Gemini',
    url: 'https://gemini.google.com/app/2b3a-5d6e',
    chatTitle: 'FastAPI Backend Schema',
    transcript: [
      { role: 'user', content: 'Help me set up a FastAPI project with PostgreSQL. Let\'s include async migrations using Alembic and Pydantic v2 schemas.' },
      { role: 'assistant', content: 'Here is the setup. We will use `asyncpg` as the driver, SQLModel for ORM mapping, and Alembic for managing migrations.' }
    ],
    extracted: {
      projectName: 'FastAPI Backend Schema',
      goals: ['Set up FastAPI backend', 'Map PostgreSQL schemas using SQLModel', 'Configure Alembic async migrations'],
      techStack: ['Python', 'FastAPI', 'SQLModel', 'PostgreSQL', 'Alembic'],
      decisions: ['Use asyncpg driver for non-blocking I/O', 'Use SQLModel to unify Pydantic and SQLAlchemy models'],
      summary: 'Setting up an asynchronous API backend using Python\'s FastAPI framework and SQLModel ORM, integrating Alembic for PostgreSQL migrations.'
    }
  },
  deepseek: {
    name: 'DeepSeek',
    url: 'https://chat.deepseek.com/c/3a4b-9e8f',
    chatTitle: 'Kubernetes CI/CD Pipeline',
    transcript: [
      { role: 'user', content: 'I need a GitHub Actions workflow to build our Docker images, push to GHCR, and deploy to a Kubernetes cluster using Kustomize.' },
      { role: 'assistant', content: 'I will write the YAML configuration. It will use OIDC for AWS authentication, build with Buildx caching, and update image tags in git using Kustomize edit.' }
    ],
    extracted: {
      projectName: 'K8s CI/CD Pipeline',
      goals: ['Configure GitHub Actions workflow', 'Push Docker images to GHCR', 'Deploy to Kubernetes using Kustomize'],
      techStack: ['Kubernetes', 'Kustomize', 'Docker Buildx', 'GitHub Actions', 'AWS OIDC'],
      decisions: ['Use AWS OIDC to avoid credentials', 'Leverage Buildx cache configuration'],
      summary: 'Building a secure, cached multi-stage CI/CD pipeline using GitHub Actions to compile Docker images and deploy via Kustomize.'
    }
  }
};

const entranceContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08
    }
  }
};

const entranceItem = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 15 } }
};

function App() {
  // Theme Manager: 'dark' | 'light'
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') || 'dark';
    }
    return 'dark';
  });

  // Custom Alert State
  const [customAlert, setCustomAlert] = useState(null);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Other pages change the tab title; put it back when returning home
  useEffect(() => { document.title = 'ContextOS — Extract & Reuse AI Context'; }, []);
  const [selectedPlatform, setSelectedPlatform] = useState('claude');
  const [simulatorTab, setSimulatorTab] = useState('extract'); // 'extract' | 'contexts'
  const [extractionState, setExtractionState] = useState('idle'); // 'idle' | 'loading' | 'result' | 'saved'
  const [currentExtraction, setCurrentExtraction] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingCapsule, setViewingCapsule] = useState(null);
  const [visibleMessages, setVisibleMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Shutter theme switcher states
  const [shutterActive, setShutterActive] = useState(false);
  const [shutterPhase, setShutterPhase] = useState('covering'); // 'covering' | 'uncovering'
  const [shutterColor, setShutterColor] = useState('var(--text-main)');

  // Sync Theme State with Body class & LocalStorage
  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light');
    } else {
      document.body.classList.remove('light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Simulated extension popup library list
  const [library, setLibrary] = useState([
    {
      id: '1',
      projectName: 'ContextOS Web App',
      platform: 'Claude',
      techStack: ['React', 'Vite', 'Tailwind v4'],
      goals: ['Build dark editorial landing page', 'Integrate interactive popup simulator'],
      decisions: ['Use Playfair Display font'],
      summary: 'Configuring a dark editorial landing page for ContextOS extension.',
      createdAt: Date.now() - 1000 * 60 * 60 * 2
    },
    {
      id: '2',
      projectName: 'Rust Web Audio Synth',
      platform: 'ChatGPT',
      techStack: ['Rust', 'WebAssembly', 'Web Audio API'],
      goals: ['Build custom synthesizer in Rust'],
      decisions: ['Use AudioWorkletProcessor'],
      summary: 'Designing a low-latency audio synthesizer using WebAssembly and Rust.',
      createdAt: Date.now() - 1000 * 60 * 60 * 24
    }
  ]);

  // Track Mouse Move for Radial Gradient Ambient Glow
  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Update simulator when platform changes
  useEffect(() => {
    setExtractionState('idle');
    setCurrentExtraction(null);
  }, [selectedPlatform]);

  const activePlatform = MOCK_PLATFORMS[selectedPlatform];

  // Character Streaming Simulation for Active Code Transcript Scraper
  useEffect(() => {
    setVisibleMessages([]);
    setIsStreaming(true);
    let currentMsgs = [];
    const transcript = activePlatform.transcript;

    // Staggered trigger for User query
    let userTimeout = setTimeout(() => {
      currentMsgs.push({ role: 'user', content: transcript[0].content });
      setVisibleMessages([...currentMsgs]);

      // Staggered trigger for Assistant typed stream
      let assistantTimeout = setTimeout(() => {
        currentMsgs.push({ role: 'assistant', content: '' });
        setVisibleMessages([...currentMsgs]);

        let assistantContent = transcript[1].content;
        let charIndex = 0;
        let interval = setInterval(() => {
          if (charIndex < assistantContent.length) {
            currentMsgs[1] = { role: 'assistant', content: assistantContent.substring(0, charIndex + 2) };
            setVisibleMessages([...currentMsgs]);
            charIndex += 2;
          } else {
            clearInterval(interval);
            setIsStreaming(false);
          }
        }, 12);

        return () => clearInterval(interval);
      }, 700);

      return () => clearTimeout(assistantTimeout);
    }, 150);

    return () => {
      clearTimeout(userTimeout);
    };
  }, [selectedPlatform]);

  // Handle simulated extraction
  const handleExtract = (type) => {
    setExtractionState('loading');
    setTimeout(() => {
      const data = { ...activePlatform.extracted };
      if (type === 'deep') {
        data.goals = [...data.goals, 'Index internal helper functions', 'Map secondary dependencies'];
      }
      setCurrentExtraction({
        platform: activePlatform.name,
        data: data,
        createdAt: Date.now()
      });
      setExtractionState('result');
    }, 1100);
  };

  // Handle saving to mock library
  const handleSave = () => {
    if (!currentExtraction) return;
    const newCapsule = {
      id: Math.random().toString(36).substring(2, 9),
      projectName: currentExtraction.data.projectName,
      platform: currentExtraction.platform,
      techStack: currentExtraction.data.techStack,
      goals: currentExtraction.data.goals,
      decisions: currentExtraction.data.decisions,
      summary: currentExtraction.data.summary,
      createdAt: currentExtraction.createdAt
    };
    setLibrary([newCapsule, ...library]);
    setExtractionState('saved');
    setTimeout(() => {
      setSimulatorTab('contexts');
      setExtractionState('idle');
      setCurrentExtraction(null);
    }, 1300);
  };

  // Handle capsule deletion
  const handleDeleteCapsule = (id, e) => {
    e.stopPropagation();
    setLibrary(library.filter(c => c.id !== id));
    if (viewingCapsule && viewingCapsule.id === id) {
      setViewingCapsule(null);
    }
  };

  // Filter library capsules based on search
  const filteredLibrary = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return library.filter(c => {
      return (
        c.projectName.toLowerCase().includes(query) ||
        c.platform.toLowerCase().includes(query) ||
        c.techStack.some(t => t.toLowerCase().includes(query)) ||
        c.summary.toLowerCase().includes(query)
      );
    });
  }, [library, searchQuery]);

  // Trigger Dynamic Theme Switch with Column Shutter Wipe Overlay
  const triggerThemeChange = () => {
    // Capture the primary text color (which the shutter will paint on cover)
    const currentTextMain = getComputedStyle(document.documentElement).getPropertyValue('--text-main').trim();
    setShutterColor(currentTextMain);

    setShutterPhase('covering');
    setShutterActive(true);

    // Swap theme state halfway through curtain transition when fully covered
    setTimeout(() => {
      setTheme(prev => prev === 'dark' ? 'light' : 'dark');
      setShutterPhase('uncovering');
    }, 450);

    // Terminate shutter unmount
    setTimeout(() => {
      setShutterActive(false);
    }, 950);
  };

  // Simulated extension settings tab states
  const [activeProvider, setActiveProvider] = useState('default');
  const [apiKey, setApiKey] = useState('');
  const [validationState, setValidationState] = useState('idle'); // 'idle' | 'validating' | 'valid' | 'invalid'

  const handleSaveSettings = () => {
    setValidationState('validating');
    setTimeout(() => {
      if (activeProvider !== 'default' && apiKey.trim().length < 8) {
        setValidationState('invalid');
      } else {
        setValidationState('valid');
        setTimeout(() => setValidationState('idle'), 1500);
      }
    }, 1000);
  };

  // Floating UI Simulator states
  const [floatOpen, setFloatOpen] = useState(true);
  const [floatTab, setFloatTab] = useState('inject'); // 'inject' | 'extract'
  const [floatState, setFloatState] = useState('idle'); // 'idle' | 'loading' | 'result' | 'saved'
  const [floatToast, setFloatToast] = useState(null);

  const handleFloatExtract = (mode) => {
    setFloatState('loading');
    setTimeout(() => {
      setFloatState('result');
    }, 1100);
  };

  const handleFloatSave = () => {
    setFloatState('saved');
    setFloatToast('Context saved to library');
    setTimeout(() => {
      setFloatToast(null);
      setFloatTab('inject');
      setFloatState('idle');
    }, 1500);
  };

  // Floating button demo: progress on the clicked item, like the extension
  const [floatInjecting, setFloatInjecting] = useState(null); // { name, done }
  const handleFloatInject = (name) => {
    if (floatInjecting) return;
    setFloatInjecting({ name, done: false });
    setTimeout(() => setFloatInjecting({ name, done: true }), 700);
    setTimeout(() => {
      setFloatToast('Context injected. Review it, then send.');
      setFloatInjecting(null);
    }, 1100);
    // The demo toast lives inside the panel, so close the panel after it
    setTimeout(() => {
      setFloatToast(null);
      setFloatOpen(false);
    }, 2600);
  };

  // Popup demo: choose sections to inject, then inject with progress
  const SIM_SECTIONS = [['goals', 'Goals'], ['decisions', 'Decisions'], ['techStack', 'Tech stack'], ['summary', 'Summary']];
  const [simSections, setSimSections] = useState(['goals', 'decisions', 'techStack']);
  const [simInjectState, setSimInjectState] = useState('idle'); // 'idle' | 'busy' | 'done'
  const simTokenEstimate = (capsule) => {
    if (!capsule) return 0;
    const parts = [capsule.projectName];
    simSections.forEach(id => parts.push([].concat(capsule[id] || []).join(' ')));
    return Math.round(parts.join(' ').split(/\s+/).filter(Boolean).length * 1.35) + 12;
  };
  const handleSimInject = () => {
    if (simInjectState !== 'idle') return;
    setSimInjectState('busy');
    setTimeout(() => setSimInjectState('done'), 800);
    setTimeout(() => {
      setSimInjectState('idle');
      setViewingCapsule(null);
    }, 1800);
  };

  // Feedback form states
  const [feedbackType, setFeedbackType] = useState('Bug report');
  const [feedbackTitle, setFeedbackTitle] = useState('');
  const [feedbackEmail, setFeedbackEmail] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState('idle'); // 'idle' | 'sending' | 'sent' | 'error'

  const handleSendFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackTitle.trim() || !feedbackMessage.trim()) {
      setCustomAlert({ title: "Incomplete Form", message: "Please add a short title and the details." });
      return;
    }
    const body = [
      feedbackMessage.trim(),
      '',
      '---',
      `ContextOS version: ${VERSION}`,
      `Browser: ${navigator.userAgent}`
    ].join('\n');

    if (!FEEDBACK_ENDPOINT) {
      const url = `${ISSUES_URL}?title=${encodeURIComponent(`[${feedbackType}] ${feedbackTitle.trim()}`)}&body=${encodeURIComponent(body.slice(0, 6000))}`;
      window.open(url, '_blank', 'noopener');
      setFeedbackStatus('sent');
      setTimeout(() => setFeedbackStatus('idle'), 6000);
      return;
    }

    setFeedbackStatus('sending');
    try {
      const response = await fetch(FEEDBACK_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          type: feedbackType,
          title: feedbackTitle,
          email: feedbackEmail,
          message: body,
          _subject: `ContextOS feedback: [${feedbackType}] ${feedbackTitle}`
        })
      });
      if (!response.ok) throw new Error(String(response.status));
      setFeedbackStatus('sent');
      setFeedbackTitle('');
      setFeedbackEmail('');
      setFeedbackMessage('');
    } catch {
      setFeedbackStatus('error');
    }
    setTimeout(() => setFeedbackStatus('idle'), 5000);
  };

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

      <a href="#main" className="skip-link">Skip to content</a>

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
            {/* Already on the home page, so go back to the top instead of reloading */}
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                setMobileNavOpen(false);
                window.history.replaceState(null, '', '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="ContextOS home"
              className="flex items-center gap-2.5"
            >
              <img src={theme === 'dark' ? '/logo.png' : '/logo-light.png'} className="w-[26px] h-[26px] object-contain select-none" alt="" />
              <Wordmark className="text-2xl leading-none glow-text select-none" />
            </a>
            <span className="hidden sm:inline-flex border border-[var(--border)] text-[var(--text-muted)] font-mono text-[10px] uppercase tracking-[0.15em] px-2 py-1 select-none">
              Extension v{VERSION}
            </span>
          </div>

          <div className="flex items-center gap-3 md:gap-6">
            <nav className="hidden md:flex items-center gap-8 text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium select-none">
              <a href="#simulator" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Simulator</a>
              <a href="#features" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Features</a>
              <a href="/models" className="hover:text-[var(--text-main)] transition-colors transition-editorial">AI Models</a>
              <a href="#install" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Install</a>
              <a href="#faq" className="hover:text-[var(--text-main)] transition-colors transition-editorial">FAQ</a>
              <a href="#feedback" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Feedback</a>
            </nav>

            <button
              type="button"
              onClick={() => setMobileNavOpen(open => !open)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              aria-label="Menu"
              className="md:hidden border border-[var(--border)] p-2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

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

<div className="hidden sm:block"><DownloadCta compact label="Download ZIP" /></div>
          </div>
          {mobileNavOpen && (
            <nav id="mobile-nav" className="md:hidden absolute left-0 right-0 top-full bg-[var(--bg)] border-b border-[var(--border)] flex flex-col text-sm uppercase tracking-wider text-[var(--text-muted)]">
              {[['#how-it-works', 'How it works'], ['#simulator', 'Simulator'], ['#features', 'Features'], ['/models', 'AI models'], ['#free-key', 'Free API key'], ['#install', 'Install'], ['#faq', 'FAQ'], ['#feedback', 'Feedback']].map(([href, text]) => (
                <a key={href} href={href} onClick={() => setMobileNavOpen(false)} className="px-6 py-4 border-t border-[var(--border)] hover:text-[var(--text-main)]">{text}</a>
              ))}
            </nav>
          )}
        </header>

        {/* HERO SECTION */}
        <main id="main" className="flex-grow">

          {/* Main Hero grid layout */}
          <section className="grid grid-cols-1 lg:grid-cols-12 border-b border-[var(--border)] relative">

            {/* Ambient subtle glow light */}
            <div className="absolute top-[20%] left-[10%] w-[350px] h-[350px] rounded-full bg-white/[0.015] blur-[80px] pointer-events-none"></div>

            {/* LEFT COLUMN: Landing Copy */}
            <motion.div
              initial="hidden"
              animate="show"
              variants={entranceContainer}
              className="lg:col-span-7 flex flex-col justify-center p-6 md:p-12 lg:p-16 border-r border-[var(--border)] lg:border-b-0 border-b relative z-20"
            >
              <motion.div
                variants={entranceItem}
                className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)] mb-6"
              >
                <span className="w-1.5 h-1.5 bg-[var(--text-main)] rounded-full inline-block animate-pulse"></span>
                <span>[01/11] Scraper Simulator</span>
              </motion.div>

              <motion.h1
                variants={entranceItem}
                className="text-4xl md:text-5xl lg:text-7xl font-editorial font-light tracking-tight leading-[1.08] mb-6 glow-text text-[var(--text-main)] select-none"
              >
                Extract working memory. <br />
                <span className="italic font-normal premium-gradient-text">Reuse context instantly.</span>
              </motion.h1>

              <motion.p
                variants={entranceItem}
                className="text-[var(--text-muted)] text-sm md:text-base leading-relaxed max-w-xl mb-10 transition-editorial"
              >
                ContextOS is a developer's browser extension that captures conversation history, active project goals, decision matrices, and technical stacks from AI chats, indexing them into a queryable local archive. Keep your context intact across chat sessions.
              </motion.p>

              <motion.div
                variants={entranceItem}
                className="flex flex-col sm:flex-row gap-4 mb-10"
              >
<DownloadCta />

                <motion.a
                  href="#install"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="border border-[var(--border)] hover:border-[var(--border-focus)] hover:bg-[var(--bg-hover)]/40 px-8 py-4 text-xs uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all duration-300 text-center flex items-center justify-center gap-2 cursor-pointer transition-editorial"
                >
                  <span>Installation Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.a>
              </motion.div>

              {/* Monospace Metadata grid */}
              <motion.div
                variants={entranceItem}
                className="font-mono text-[10px] text-[var(--text-muted)] grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[var(--border)] pt-8"
              >
                <div className="hover:text-[var(--text-main)] transition-colors duration-300">
                  <span className="block text-[var(--text-muted)]/60 mb-1">MANIFEST VERSION</span>
                  <span>v{VERSION} · Manifest V3</span>
                </div>
                <div className="hover:text-[var(--text-main)] transition-colors duration-300">
                  <span className="block text-[var(--text-muted)]/60 mb-1">DOWNLOAD SIZE</span>
                  <span>{ZIP_SIZE || 'Under 1 MB'}</span>
                </div>
                <div className="hover:text-[var(--text-main)] transition-colors duration-300">
                  <span className="block text-[var(--text-muted)]/60 mb-1">DATA STORAGE</span>
                  <span>In your browser only</span>
                </div>
                <div className="hover:text-[var(--text-main)] transition-colors duration-300">
                  <span className="block text-[var(--text-muted)]/60 mb-1">PERMISSIONS</span>
                  <span>{PERMISSIONS.length} + {CHAT_SITES.length} chat sites</span>
                </div>
              </motion.div>
            </motion.div>

            {/* RIGHT COLUMN: Interactive Popup Simulator */}
            <div id="simulator" className="lg:col-span-5 flex flex-col justify-start p-6 md:p-12 lg:p-16 bg-[var(--bg-card)]/40 relative">
              <div className="absolute top-[50%] right-[10%] w-[250px] h-[250px] rounded-full bg-white/[0.01] blur-[70px] pointer-events-none"></div>

              {/* Platform selector buttons */}
              <div className="mb-6 flex flex-col gap-2 relative z-25">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">1. Select Simulated Host App:</span>
                <div className="grid grid-cols-4 border border-[var(--border)] p-1 bg-[var(--bg)] rounded-sm">
                  {Object.keys(MOCK_PLATFORMS).map((key) => (
                    <button
                      key={key}
                      onClick={() => setSelectedPlatform(key)}
                      className={`py-1.5 text-[10px] font-mono uppercase tracking-wider transition-all duration-300 ${selectedPlatform === key
                          ? 'bg-[var(--bg-hover)] text-[var(--text-main)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                    >
                      {MOCK_PLATFORMS[key].name}
                    </button>
                  ))}
                </div>
              </div>

              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-2 block select-none">2. Click extension icon or simulate below:</span>

              {/* Chrome Mock Window Frame */}
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.15, type: 'spring', stiffness: 70 }}
                className="w-full border border-[var(--border)] bg-[var(--bg)] rounded-sm overflow-hidden flex flex-col relative z-20 shadow-[0_20px_50px_rgba(0,0,0,0.05)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.8)] hover:border-[var(--border-focus)] transition-all duration-505"
              >

                {/* Simulated Chrome Toolbar */}
                <div className="bg-[var(--bg-card)] border-b border-[var(--border)] px-4 py-3 flex items-center gap-3 select-none">
                  {/* Window dots */}
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--border)]"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--border)]"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--border)]"></span>
                  </div>

                  {/* URL Address Bar */}
                  <div className="flex-grow bg-[var(--bg)] border border-[var(--border)] rounded-sm py-1 px-3 text-[10px] font-mono text-[var(--text-muted)] flex items-center justify-between overflow-hidden">
                    <span className="truncate">{activePlatform.url}</span>
                    <span className="text-[7.5px] border border-[var(--border)] px-1 text-[var(--text-main)] bg-[var(--bg-card)] rounded-sm">SECURE</span>
                  </div>

                  {/* Chrome Extension Toolbar Icon */}
                  <div className="flex items-center gap-2">
                    <button
                      className="p-1 hover:bg-[var(--bg-hover)] rounded transition-colors relative cursor-default"
                      title="ContextOS Extension"
                    >
                      <Layers className="w-4 h-4 text-[var(--text-main)]" />
                      <span className="absolute bottom-0 right-0 w-1.5 h-1.5 bg-green-500 rounded-full border border-[var(--bg)]"></span>
                    </button>
                  </div>
                </div>

                {/* Simulated Popup Dashboard */}
                <div className="bg-[var(--bg)] p-5 w-full min-h-[440px] flex flex-col border-t border-[var(--border)] relative">

                  {/* Header */}
                  <div className="flex justify-between items-center pb-4 border-b border-[var(--border)] mb-4 select-none">
                    <span className="font-editorial text-lg font-semibold tracking-tight text-[var(--text-main)]">ContextOS.</span>
                    <span className="text-[10px] px-2 py-0.5 border border-[var(--border)] font-mono tracking-wider uppercase text-[var(--text-main)] rounded-sm bg-[var(--bg-card)]">
                      {activePlatform.name}
                    </span>
                  </div>

                  {/* Tab Selector buttons */}
                  <div className="flex border-b border-[var(--border)] mb-4 relative select-none">
                    <button
                      onClick={() => setSimulatorTab('extract')}
                      className={`flex-1 py-2 text-[10px] uppercase tracking-wider font-semibold transition-all relative ${simulatorTab === 'extract' ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                    >
                      Extraction
                      {simulatorTab === 'extract' && (
                        <motion.div
                          layoutId="activeTabUnderline"
                          className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--text-main)]"
                          transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                        />
                      )}
                    </button>
                    <button
                      onClick={() => setSimulatorTab('contexts')}
                      className={`flex-1 py-2 text-[10px] uppercase tracking-wider font-semibold transition-all relative ${simulatorTab === 'contexts' ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                    >
                      Library ({library.length})
                      {simulatorTab === 'contexts' && (
                        <motion.div
                          layoutId="activeTabUnderline"
                          className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--text-main)]"
                          transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                        />
                      )}
                    </button>
                    <button
                      onClick={() => setSimulatorTab('settings')}
                      className={`flex-1 py-2 text-[10px] uppercase tracking-wider font-semibold transition-all relative ${simulatorTab === 'settings' ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                    >
                      Settings
                      {simulatorTab === 'settings' && (
                        <motion.div
                          layoutId="activeTabUnderline"
                          className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--text-main)]"
                          transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                        />
                      )}
                    </button>
                  </div>

                  {/* Animation Container */}
                  <div className="flex-grow flex flex-col justify-between">
                    <AnimatePresence mode="wait">

                      {/* Extraction Tab */}
                      {simulatorTab === 'extract' && (
                        <motion.div
                          key="tab-extract"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{ duration: 0.2 }}
                          className="flex-grow flex flex-col justify-between"
                        >
                          {extractionState === 'idle' && (
                            <div className="flex-grow flex flex-col justify-center py-6 text-center">
                              <p className="text-xs text-[var(--text-muted)] mb-6 leading-relaxed select-none">
                                Extract working memory and index it into the archive.
                              </p>
                              <div className="flex flex-col gap-3">
                                <motion.button
                                  onClick={() => handleExtract('normal')}
                                  whileHover={{ scale: 1.01 }}
                                  whileTap={{ scale: 0.99 }}
                                  className="w-full py-3 text-xs uppercase tracking-wider font-semibold bg-[var(--text-main)] text-[var(--bg)] hover:bg-transparent hover:text-[var(--text-main)] border border-[var(--text-main)] transition-all cursor-pointer flex items-center justify-center gap-2 hover-glow-button"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Extract Standard</span>
                                </motion.button>
                                <motion.button
                                  onClick={() => handleExtract('deep')}
                                  whileHover={{ scale: 1.01 }}
                                  whileTap={{ scale: 0.99 }}
                                  className="w-full py-3 text-xs uppercase tracking-wider font-semibold bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)] border border-[var(--border)] transition-all cursor-pointer flex items-center justify-center gap-2"
                                >
                                  <Cpu className="w-3 h-3" />
                                  <span>Extract Deep Detail</span>
                                </motion.button>
                              </div>
                            </div>
                          )}

                          {extractionState === 'loading' && (
                            <motion.div
                              key="loading"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="flex-grow flex flex-col justify-center items-center py-8 text-center"
                            >
                              <Loader2 className="w-8 h-8 text-[var(--text-main)] animate-spin mb-4" />
                              <p className="text-xs text-[var(--text-muted)] font-mono">Analyzing conversation architecture...</p>
                            </motion.div>
                          )}

                          {extractionState === 'result' && currentExtraction && (
                            <motion.div
                              key="result"
                              initial={{ opacity: 0, scale: 0.98 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0 }}
                              className="flex-grow flex flex-col justify-between"
                            >
                              <div className="space-y-4">
                                {/* Project Name input */}
                                <div className="flex justify-between items-center border-b border-[var(--border)] pb-2">
                                  <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] select-none">Project</span>
                                  <input
                                    type="text"
                                    value={currentExtraction.data.projectName}
                                    onChange={(e) => {
                                      setCurrentExtraction({
                                        ...currentExtraction,
                                        data: { ...currentExtraction.data, projectName: e.target.value }
                                      });
                                    }}
                                    className="bg-transparent text-[var(--text-main)] text-xs font-medium text-right border-none outline-none focus:ring-0 p-0 max-w-[160px] border-b border-transparent focus:border-[var(--border-focus)]"
                                    title="Edit Project Name"
                                  />
                                </div>

                                {/* Goals */}
                                <div className="flex justify-between items-center border-b border-[var(--border)] pb-2 select-none">
                                  <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Goals Identified</span>
                                  <span className="text-xs text-[var(--text-main)]">{currentExtraction.data.goals.length} found</span>
                                </div>

                                {/* Stack */}
                                <div className="flex justify-between items-center border-b border-[var(--border)] pb-2 select-none">
                                  <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Tech Stack</span>
                                  <span className="text-xs text-[var(--text-main)] truncate max-w-[180px]">{currentExtraction.data.techStack.join(', ')}</span>
                                </div>

                                {/* Extracted Summary Card */}
                                <div className="border border-[var(--border)] p-3 bg-[var(--bg-card)] rounded-sm">
                                  <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">Extracted Summary</span>
                                  <p className="text-xs text-[var(--text-main)] font-editorial italic leading-relaxed">
                                    {currentExtraction.data.summary}
                                  </p>
                                </div>
                              </div>

                              <div className="flex gap-2.5 pt-4">
                                <motion.button
                                  onClick={handleSave}
                                  whileHover={{ scale: 1.01 }}
                                  whileTap={{ scale: 0.99 }}
                                  className="flex-1 py-3 text-[10px] uppercase tracking-wider font-semibold bg-[var(--text-main)] text-[var(--bg)] hover:bg-transparent hover:text-[var(--text-main)] border border-[var(--text-main)] transition-all cursor-pointer flex items-center justify-center gap-1.5 hover-glow-button"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save to Library</span>
                                </motion.button>
                                <button
                                  onClick={() => setExtractionState('idle')}
                                  className="py-3 px-4 text-[10px] uppercase tracking-wider font-semibold bg-transparent text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border)] transition-all cursor-pointer"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </motion.div>
                          )}

                          {extractionState === 'saved' && (
                            <motion.div
                              key="saved"
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="flex-grow flex flex-col justify-center items-center py-8 text-center"
                            >
                              <div className="w-10 h-10 rounded-full border border-[var(--text-main)] flex items-center justify-center mb-4 relative">
                                <Check className="w-5 h-5 text-[var(--text-main)]" />
                                <span className="absolute inset-0 rounded-full border border-[var(--text-main)] animate-ping opacity-25"></span>
                              </div>
                              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-mono">Context Securely Stored</p>
                              <span className="text-sm font-editorial italic text-[var(--text-main)] mt-2 block">
                                {currentExtraction?.data.projectName}
                              </span>
                            </motion.div>
                          )}
                        </motion.div>
                      )}

                      {/* Library Tab */}
                      {simulatorTab === 'contexts' && (
                        <motion.div
                          key="tab-contexts"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{ duration: 0.2 }}
                          className="flex-grow flex flex-col justify-between"
                        >
                          <div className="flex-grow flex flex-col">

                            {/* Search bar */}
                            <div className="relative mb-3.5 select-none">
                              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--text-muted)]" />
                              <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search archive..."
                                className="w-full bg-transparent border border-[var(--border)] py-1.5 pl-8 pr-4 text-xs text-[var(--text-main)] rounded-sm focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                              />
                            </div>

                            {/* Capsule Items Scroll View */}
                            <div className="space-y-2.5 overflow-y-auto max-h-[240px] pr-1">
                              {filteredLibrary.length === 0 ? (
                                <p className="text-center text-[var(--text-muted)] py-8 text-xs italic select-none">No contexts found matching search.</p>
                              ) : (
                                filteredLibrary.map((c, i) => (
                                  <motion.div
                                    key={c.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.3, delay: i * 0.04 }}
                                    onClick={() => setViewingCapsule(c)}
                                    className="border border-[var(--border)] p-3 hover:bg-[var(--bg-hover)]/40 transition-all duration-300 cursor-pointer group rounded-sm hover:border-[var(--border-focus)]"
                                  >
                                    <div className="flex justify-between items-start mb-1.5">
                                      <span className="font-editorial text-sm font-medium text-[var(--text-main)] group-hover:text-white truncate max-w-[150px]">{c.projectName}</span>
                                      <div className="flex items-center gap-1 shrink-0 select-none">
                                        <span className="text-[10px] border border-[var(--border)] px-1 py-0.2 font-mono uppercase text-[var(--text-muted)] rounded-sm bg-[var(--bg)]">{c.platform}</span>
                                        <span className="text-[10px] border border-[var(--border)] px-1 py-0.2 font-mono text-[var(--text-muted)] rounded-sm bg-[var(--bg)]" title="Thread link captured">🔗</span>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap gap-1 mb-2">
                                      {c.techStack.map((t, idx) => (
                                        <span key={idx} className="text-[10px] px-1.5 py-0.5 border border-[var(--border)] text-[var(--text-muted)] font-mono rounded-sm">{t}</span>
                                      ))}
                                    </div>

                                    <div className="flex justify-between items-center text-[10px] font-mono text-[var(--text-muted)]">
                                      <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                                      <div className="flex gap-2">
                                        <button
                                          className="text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1 transition-colors"
                                          onClick={(e) => { e.stopPropagation(); setViewingCapsule(c); }}
                                          title="View Capsule Details"
                                        >
                                          <Eye className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          className="text-[var(--text-muted)] hover:text-[var(--danger)] flex items-center gap-1 transition-colors"
                                          onClick={(e) => handleDeleteCapsule(c.id, e)}
                                          title="Delete Context"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </motion.div>
                                ))
                              )}
                            </div>

                          </div>
                        </motion.div>
                      )}

                      {/* Settings Tab */}
                      {simulatorTab === 'settings' && (
                        <motion.div
                          key="tab-settings"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{ duration: 0.2 }}
                          className="flex-grow flex flex-col justify-between"
                        >
                          <div className="space-y-4 text-left">
                            <div>
                              <label className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">API Provider</label>
                              <select
                                value={activeProvider}
                                onChange={(e) => {
                                  setActiveProvider(e.target.value);
                                  setApiKey('');
                                  setValidationState('idle');
                                }}
                                className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-2 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono"
                              >
                                <option value="default">Built-in (Azure OpenAI)</option>
                                <option value="openai">OpenAI (Direct API)</option>
                                <option value="anthropic">Anthropic (Claude)</option>
                                <option value="gemini">Google Gemini</option>
                                <option value="deepseek">DeepSeek API</option>
                                <option value="ollama">Ollama (Local Offline)</option>
                              </select>
                            </div>

                            {activeProvider !== 'default' && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                className="space-y-3"
                              >
                                {activeProvider !== 'ollama' && (
                                  <div>
                                    <label className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">API Key</label>
                                    <input
                                      type="password"
                                      value={apiKey}
                                      onChange={(e) => setApiKey(e.target.value)}
                                      placeholder="sk-..."
                                      className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-2 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono"
                                    />
                                  </div>
                                )}

                                {activeProvider === 'ollama' && (
                                  <div>
                                    <label className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">Ollama URL</label>
                                    <input
                                      type="text"
                                      defaultValue="http://localhost:11434/v1/chat/completions"
                                      className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-2 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono font-semibold"
                                    />
                                  </div>
                                )}

                                <div>
                                  <label className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">Custom Model Target</label>
                                  <input
                                    type="text"
                                    placeholder={
                                      activeProvider === 'openai' ? 'gpt-4o-mini' :
                                      activeProvider === 'anthropic' ? 'claude-haiku-5-5' :
                                      activeProvider === 'gemini' ? 'gemini-3.5-flash' :
                                      activeProvider === 'deepseek' ? 'deepseek-chat' : 'llama3'
                                    }
                                    className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-2 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono"
                                  />
                                </div>
                              </motion.div>
                            )}

                            <div className="pt-2 text-[10px] font-mono text-[var(--text-muted)] leading-relaxed select-none">
                              Credentials are saved locally in the browser's sandbox environment. 
                            </div>
                          </div>

                          <div className="pt-4">
                            <motion.button
                              onClick={handleSaveSettings}
                              disabled={validationState === 'validating'}
                              className="w-full py-3 text-xs uppercase tracking-wider font-semibold bg-[var(--text-main)] text-[var(--bg)] border border-[var(--text-main)] hover:bg-transparent hover:text-[var(--text-main)] transition-all cursor-pointer flex items-center justify-center gap-2 hover-glow-button"
                            >
                              {validationState === 'idle' && (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save Configuration</span>
                                </>
                              )}
                              {validationState === 'validating' && (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Verifying API Key...</span>
                                </>
                              )}
                              {validationState === 'valid' && (
                                <>
                                  <Check className="w-3.5 h-3.5 text-green-400" />
                                  <span className="text-green-400">Settings Verified & Saved</span>
                                </>
                              )}
                              {validationState === 'invalid' && (
                                <>
                                  <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                                  <span className="text-red-400">Key Invalid (Min 8 Chars)</span>
                                </>
                              )}
                            </motion.button>
                          </div>
                        </motion.div>
                      )}

                    </AnimatePresence>
                  </div>

                  {/* Detailed Preview Modal overlay inside Simulator frame */}
                  <AnimatePresence>
                    {viewingCapsule && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                        className="absolute inset-0 bg-[var(--bg)]/98 border-t border-[var(--border)] p-5 flex flex-col justify-between z-30"
                      >
                        <div className="overflow-y-auto pr-1">
                          <div className="flex justify-between items-center pb-2 border-b border-[var(--border)] mb-4">
                            <span className="font-editorial text-base text-[var(--text-main)] truncate max-w-[200px]">{viewingCapsule.projectName}</span>
                            <button
                              onClick={() => setViewingCapsule(null)}
                              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="space-y-4 text-left select-text">
                            <div className="border border-[var(--border)] p-3 select-none">
                              <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-2">Include when injecting</span>
                              <div className="grid grid-cols-2 gap-1.5">
                                {SIM_SECTIONS.map(([id, text]) => (
                                  <label key={id} className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={simSections.includes(id)}
                                      onChange={() => setSimSections(cur => cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id])}
                                      className="accent-[var(--text-main)]"
                                    />
                                    {text}
                                  </label>
                                ))}
                              </div>
                              <span className="text-[10px] text-[var(--text-muted)] block mt-2">≈ {simTokenEstimate(viewingCapsule)} tokens</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">Goals Identified</span>
                              <ul className="list-disc list-inside text-xs text-[var(--text-main)] space-y-1">
                                {viewingCapsule.goals.map((g, idx) => (
                                  <li key={idx} className="truncate">{g}</li>
                                ))}
                              </ul>
                            </div>

                            <div>
                              <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">Architecture Decisions</span>
                              <ul className="list-disc list-inside text-xs text-[var(--text-main)] space-y-1">
                                {viewingCapsule.decisions.map((d, idx) => (
                                  <li key={idx} className="truncate">{d}</li>
                                ))}
                              </ul>
                            </div>

                            <div>
                              <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1 select-none">Summary snapshot</span>
                              <p className="text-xs text-[var(--text-muted)] font-editorial italic leading-relaxed">
                                {viewingCapsule.summary}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2 mt-4 select-none">
                          <button
                            onClick={() => {
                              setCustomAlert({ title: "Demo Mode", message: "In the actual browser extension, this button opens the original chat thread." });
                            }}
                            className="flex-grow flex items-center justify-center gap-1.5 py-2.5 text-[10px] uppercase tracking-wider font-semibold border border-[var(--border)] hover:bg-[var(--bg-hover)] text-[var(--text-main)] transition-all duration-300 rounded-sm cursor-pointer"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>Open Thread</span>
                          </button>
                          <button
                            onClick={handleSimInject}
                            aria-live="polite"
                            className="flex-grow inline-flex items-center justify-center gap-1.5 py-2.5 text-[10px] uppercase tracking-wider font-semibold bg-[var(--text-main)] text-[var(--bg)] border border-[var(--text-main)] hover:bg-transparent hover:text-[var(--text-main)] transition-all duration-300 rounded-sm cursor-pointer"
                          >
                            {simInjectState === 'busy' && <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Injecting…</span></>}
                            {simInjectState === 'done' && <><Check className="w-3.5 h-3.5" /><span>Injected</span></>}
                            {simInjectState === 'idle' && <span>Inject Context</span>}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                </div>

              </motion.div>
            </div>

          </section>

          <HowItWorks number="[02/11]" />

          {/* SIMULATED WORKSPACE DETAILED CODE TRANSCRIPT PANEL (Awwwards Style) */}
          <section id="core-engine" className="border-b border-[var(--border)] grid grid-cols-1 lg:grid-cols-12 relative">

            {/* Left box (Platform details & info) */}
            <div className="lg:col-span-4 p-6 md:p-12 lg:p-16 border-r border-[var(--border)] flex flex-col justify-between relative z-20">
              <div>
                <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block">[03/11] Core Engine</span>
                <h2 className="text-3xl font-editorial font-light tracking-tight mb-6">
                  Intelligent <br />
                  Multi-platform Parsing
                </h2>
                <p className="text-[var(--text-muted)] text-sm leading-relaxed mb-8">
                  The extension's background listeners observe structured DOM mutations on top AI platforms. The extractor parses the active thread content, formatting goals and tools.
                </p>
              </div>

              {/* Staggered selector items */}
              <div className="space-y-3">
                {Object.entries(MOCK_PLATFORMS).map(([key, item]) => (
                  <button
                    key={key}
                    onClick={() => setSelectedPlatform(key)}
                    className={`w-full flex items-center justify-between p-4 border transition-all duration-500 text-left rounded-sm relative overflow-hidden ${selectedPlatform === key
                        ? 'border-[var(--text-main)] bg-[var(--bg-card)]'
                        : 'border-[var(--border)] hover:border-[var(--border-focus)] bg-transparent'
                      }`}
                  >
                    <span className="text-xs uppercase font-mono tracking-wider">{item.name} Scraper</span>
                    <div className="flex items-center gap-2">
                      {selectedPlatform === key && (
                        <span className="text-[10px] font-mono text-green-400 bg-green-500/10 px-1 py-0.2 rounded-sm border border-green-500/20 animate-pulse">ACTIVE</span>
                      )}
                      <span className={`w-1.5 h-1.5 rounded-full ${selectedPlatform === key ? 'bg-[var(--text-main)]' : 'bg-[var(--border)]'}`}></span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right box: Dynamic Live Scraping Output */}
            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 bg-[var(--bg-card)]/10 relative z-10">

              {/* Simulated chat console */}
              <div className="p-6 md:p-10 border-r border-[var(--border)] flex flex-col justify-between bg-[var(--bg)]/20">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">DOM TRANSLATION TRANSCRIPT</span>
                    {isStreaming && (
                      <span className="flex items-center gap-1.5 text-[10px] font-mono text-white/50">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        <span>Streaming...</span>
                      </span>
                    )}
                  </div>
                  <div className="space-y-4">
                    {visibleMessages.map((msg, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                        className="border border-[var(--border)] p-4 bg-[var(--bg)] rounded-sm shadow-[0_5px_15px_rgba(0,0,0,0.03)] dark:shadow-[0_5px_15px_rgba(0,0,0,0.3)]"
                      >
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] block mb-1.5 select-none">
                          {msg.role === 'user' ? 'USER REQUEST' : 'AI RESPONSE'}
                        </span>
                        <p className="text-xs text-[var(--text-main)] leading-relaxed font-mono whitespace-pre-wrap">
                          {msg.content}
                          {msg.role === 'assistant' && isStreaming && (
                            <span className="inline-block w-1.5 h-3.5 bg-[var(--text-main)] ml-1 animate-pulse"></span>
                          )}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="pt-6 font-mono text-[10px] text-[var(--text-muted)] flex items-center gap-2 select-none">
                  <Terminal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>DOM Scraping Module: Active Scrapers Connected</span>
                </div>
              </div>

              {/* Extracted JSON Output */}
              <div className="p-6 md:p-10 flex flex-col justify-between bg-[var(--bg-card)]/30">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] block mb-4 select-none">EXTRACTED STRUCTURAL CAPSULE (SYNCING)</span>
                  <motion.pre
                    key={selectedPlatform}
                    initial={{ opacity: 0, scale: 0.99 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.4 }}
                    className="font-mono text-[11px] text-[var(--text-muted)] bg-[var(--bg)] border border-[var(--border)] p-4 rounded-sm overflow-x-auto shadow-inner"
                  >
                    <span className="text-[var(--text-muted)]">{`{`}</span>
                    <br />
                    <span className="text-[var(--text-main)]">&nbsp;&nbsp;"projectName"</span>: <span className="text-green-500">"{activePlatform.extracted.projectName}"</span>,
                    <br />
                    <span className="text-[var(--text-main)]">&nbsp;&nbsp;"goals"</span>: [
                    {activePlatform.extracted.goals.map((g, i) => (
                      <span key={i} className="block text-green-500">&nbsp;&nbsp;&nbsp;&nbsp;"{g}"{i < activePlatform.extracted.goals.length - 1 ? ',' : ''}</span>
                    ))}
                    &nbsp;&nbsp;],
                    <br />
                    <span className="text-[var(--text-main)]">&nbsp;&nbsp;"techStack"</span>: [
                    <span className="text-green-500">&nbsp;&nbsp;&nbsp;&nbsp;"{activePlatform.extracted.techStack.join('", "')}"</span>
                    &nbsp;&nbsp;],
                    <br />
                    <span className="text-[var(--text-main)]">&nbsp;&nbsp;"summary"</span>: <span className="text-[var(--text-muted)] font-editorial italic">"{activePlatform.extracted.summary}"</span>
                    <br />
                    <span className="text-[var(--text-muted)]">{`}`}</span>
                  </motion.pre>
                </div>

                <div className="pt-6 font-mono text-[10px] text-[var(--text-muted)] flex items-center gap-2 select-none">
                  <Code className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Output Schema: local sync capsule structure</span>
                </div>
              </div>

            </div>
          </section>

          {/* FLOATING UI & TOKEN TRACKING SECTION */}
          <section className="border-b border-[var(--border)] p-6 md:p-12 lg:p-16 relative bg-[var(--bg-card)]/10">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block text-center">[04/11] Floating UI & Token Tracking</span>
            <h2 className="text-3xl md:text-4xl font-editorial font-light tracking-tight mb-12 text-center text-[var(--text-main)] select-none">
              In-Context Intelligence
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 max-w-6xl mx-auto items-center">
              {/* Left Side: Descriptions */}
              <div className="lg:col-span-7 space-y-6">
                <p className="text-xs md:text-sm text-[var(--text-muted)] leading-relaxed">
                  ContextOS embeds a lightweight, non-intrusive floating action panel directly into your active chat windows. Scrape, analyze, and save session contexts without ever opening your extension toolbar popup.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="border border-[var(--border)] p-5 rounded-sm hover-glow transition-editorial">
                    <span className="font-mono text-[10px] text-emerald-400 block mb-2 font-semibold">01 / REAL-TIME TOKEN PROGRESS</span>
                    <h4 className="font-editorial text-lg text-[var(--text-main)] mb-2">Circular Context Gauge</h4>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      Tracks active conversation size against the host model's limits (ChatGPT: 128k, Claude: 200k, Gemini: 1M) via a radial progress ring.
                    </p>
                  </div>

                  <div className="border border-[var(--border)] p-5 rounded-sm hover-glow transition-editorial">
                    <span className="font-mono text-[10px] text-blue-400 block mb-2 font-semibold">02 / CLAUDE METRIC MONITOR</span>
                    <h4 className="font-editorial text-lg text-[var(--text-main)] mb-2">Prompt Cache & Quotas</h4>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      Specifically intercepts and exposes Claude prompt cache window timers and remaining message quota percentages in real-time.
                    </p>
                  </div>

                  <div className="border border-[var(--border)] p-5 rounded-sm hover-glow transition-editorial">
                    <span className="font-mono text-[10px] text-amber-400 block mb-2 font-semibold">03 / CONGESTION ALERT ENGINE</span>
                    <h4 className="font-editorial text-lg text-[var(--text-main)] mb-2">Smart Archiving Prompts</h4>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      Warns you when a conversation is nearing 80% capacity, suggesting capsule creation to keep model response times fast.
                    </p>
                  </div>

                  <div className="border border-[var(--border)] p-5 rounded-sm hover-glow transition-editorial">
                    <span className="font-mono text-[10px] text-purple-400 block mb-2 font-semibold">04 / ZERO-RADIUS DESIGN</span>
                    <h4 className="font-editorial text-lg text-[var(--text-main)] mb-2">Monochrome Aesthetic</h4>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      Features a completely flat, sharp-cornered design styled to match the editorial aesthetics of modern code bases.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Side: Interactive Mockup representing Floating UI */}
              <div className="lg:col-span-5 flex justify-center">
                {/* Simulated chat container panel */}
                <div className="w-full max-w-[360px] h-[480px] border border-[var(--border)] bg-[var(--bg-card)]/50 relative overflow-hidden flex flex-col justify-between p-4 rounded-sm shadow-2xl">
                  {/* Chat window Header */}
                  <div className="border-b border-[var(--border)] pb-3 mb-3 flex items-center justify-between select-none">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-red-500 rounded-none inline-block"></span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Claude Chat Sandbox</span>
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">c5d8a-9f2b</span>
                  </div>

                  {/* Chat messages canvas (simulated) */}
                  <div className="flex-grow space-y-3 overflow-y-auto pr-1 select-none text-left">
                    <div className="border border-[var(--border)] p-3 bg-[var(--bg)]/40 rounded-none opacity-50">
                      <span className="text-[7px] font-mono text-[var(--text-muted)] block mb-1">USER</span>
                      <div className="h-2 w-3/4 bg-[var(--border)] mb-1"></div>
                      <div className="h-2 w-1/2 bg-[var(--border)]"></div>
                    </div>
                    <div className="border border-[var(--border)] p-3 bg-[var(--bg)] rounded-none opacity-80">
                      <span className="text-[7px] font-mono text-[var(--text-muted)] block mb-1">CLAUDE</span>
                      <div className="h-2 w-5/6 bg-[var(--border)] mb-1"></div>
                      <div className="h-2 w-4/5 bg-[var(--border)] mb-1"></div>
                      <div className="h-2 w-2/3 bg-[var(--border)]"></div>
                    </div>
                  </div>

                  {/* Absolute positioning wrapper for the Floating UI Panel */}
                  <AnimatePresence>
                    {floatOpen && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 15 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 15 }}
                        transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                        className="absolute bottom-[80px] right-[20px] w-[320px] max-h-[360px] border border-[var(--border)] bg-[var(--bg)] shadow-2xl flex flex-col z-30 font-sans text-left select-none overflow-y-auto"
                      >
                        {/* Tab selectors */}
                        <div className="flex border-b border-[var(--border)] sticky top-0 bg-[var(--bg)] z-10">
                          <button
                            onClick={() => {
                              setFloatTab('inject');
                              setFloatState('idle');
                            }}
                            className={`flex-grow py-3 text-[10px] uppercase font-mono tracking-wider font-semibold transition-all border-b-2 ${
                              floatTab === 'inject' ? 'text-[var(--text-main)] border-[var(--text-main)]' : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-main)]'
                            }`}
                          >
                            Inject
                          </button>
                          <button
                            onClick={() => {
                              setFloatTab('extract');
                              setFloatState('idle');
                            }}
                            className={`flex-grow py-3 text-[10px] uppercase font-mono tracking-wider font-semibold transition-all border-b-2 ${
                              floatTab === 'extract' ? 'text-[var(--text-main)] border-[var(--text-main)]' : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-main)]'
                            }`}
                          >
                            Extract
                          </button>
                        </div>

                        {/* Card body */}
                        <div className="p-4 flex-grow">
                          <AnimatePresence mode="wait">
                            {/* Inject tab content */}
                            {floatTab === 'inject' && (
                              <motion.div
                                key="float-inject"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="space-y-3"
                              >
                                <div className="text-[10px] font-mono uppercase text-[var(--text-muted)] tracking-wider border-b border-[var(--border)] pb-2 mb-2">Select Context to Inject</div>
                                
                                <button
                                  onClick={() => handleFloatInject('ContextOS Web App')}
                                  className="w-full text-left p-3 border border-[var(--border)] bg-[var(--bg-card)]/50 hover:bg-[var(--bg-hover)] transition-all flex flex-col rounded-none cursor-pointer"
                                >
                                  {floatInjecting?.name === 'ContextOS Web App' ? (
                                    <span className="flex items-center gap-2 text-xs text-[var(--text-main)] min-h-[34px]">
                                      {floatInjecting.done ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                      {floatInjecting.done ? 'Injected into the chat box' : 'Injecting “ContextOS Web App”…'}
                                    </span>
                                  ) : (
                                    <>
                                      <span className="font-editorial text-sm font-medium text-[var(--text-main)] mb-1">ContextOS Web App</span>
                                      <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider">React / Vite / Tailwind</span>
                                    </>
                                  )}
                                </button>
                                
                                <button
                                  onClick={() => handleFloatInject('Rust Web Audio Synth')}
                                  className="w-full text-left p-3 border border-[var(--border)] bg-[var(--bg-card)]/50 hover:bg-[var(--bg-hover)] transition-all flex flex-col rounded-none cursor-pointer"
                                >
                                  {floatInjecting?.name === 'Rust Web Audio Synth' ? (
                                    <span className="flex items-center gap-2 text-xs text-[var(--text-main)] min-h-[34px]">
                                      {floatInjecting.done ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                      {floatInjecting.done ? 'Injected into the chat box' : 'Injecting “Rust Web Audio Synth”…'}
                                    </span>
                                  ) : (
                                    <>
                                      <span className="font-editorial text-sm font-medium text-[var(--text-main)] mb-1">Rust Web Audio Synth</span>
                                      <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider">Rust / WebAssembly</span>
                                    </>
                                  )}
                                </button>
                              </motion.div>
                            )}

                            {/* Extract tab content */}
                            {floatTab === 'extract' && (
                              <motion.div
                                key="float-extract"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="space-y-3"
                              >
                                {floatState === 'idle' && (
                                  <div className="py-2 text-center">
                                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)] tracking-wider border-b border-[var(--border)] pb-2 mb-3 text-left">Extract from Claude</div>
                                    <p className="text-[11px] text-[var(--text-muted)] mb-5 leading-relaxed text-left">
                                      Extract context from the current conversation and save it to your library.
                                    </p>
                                    <div className="flex flex-col gap-2">
                                      <button
                                        onClick={() => handleFloatExtract('normal')}
                                        className="w-full py-2.5 text-[10px] font-mono uppercase tracking-wider text-[var(--bg)] bg-[var(--text-main)] hover:opacity-90 font-semibold cursor-pointer border border-[var(--text-main)]"
                                      >
                                        Extract Standard
                                      </button>
                                      <button
                                        onClick={() => handleFloatExtract('deep')}
                                        className="w-full py-2.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-main)] bg-transparent border border-[var(--border)] hover:bg-[var(--bg-hover)] cursor-pointer"
                                      >
                                        Extract Deep Detail
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {floatState === 'loading' && (
                                  <div className="py-8 text-center flex flex-col items-center justify-center">
                                    <Loader2 className="w-6 h-6 animate-spin text-[var(--text-main)] mb-3" />
                                    <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">Analyzing conversation...</span>
                                  </div>
                                )}

                                {floatState === 'result' && (
                                  <motion.div
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="space-y-3 text-left"
                                  >
                                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)] tracking-wider border-b border-[var(--border)] pb-1.5 flex justify-between">
                                      <span>Extraction Complete</span>
                                      <span className="text-green-400 font-semibold">SUCCESS</span>
                                    </div>
                                    <div className="space-y-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                                      <div className="flex justify-between border-b border-[var(--border)] pb-1">
                                        <span>PROJECT:</span>
                                        <span className="text-[var(--text-main)]">ContextOS Web App</span>
                                      </div>
                                      <div className="flex justify-between border-b border-[var(--border)] pb-1">
                                        <span>STACK:</span>
                                        <span className="text-[var(--text-main)]">React, Vite, Tailwind</span>
                                      </div>
                                      <div className="flex justify-between border-b border-[var(--border)] pb-1">
                                        <span>GOALS:</span>
                                        <span className="text-[var(--text-main)]">3 found</span>
                                      </div>
                                    </div>
                                    <div className="border border-[var(--border)] p-2.5 bg-[var(--bg-card)] text-[10px] text-[var(--text-muted)] leading-relaxed font-editorial italic">
                                      "Configuring dark editorial landing page for ContextOS extension..."
                                    </div>
                                    <div className="pt-2">
                                      <button
                                        onClick={handleFloatSave}
                                        className="w-full py-2.5 text-[10px] font-mono uppercase tracking-wider text-[var(--bg)] bg-[var(--text-main)] hover:opacity-90 font-semibold cursor-pointer border border-[var(--text-main)]"
                                      >
                                        Save to Library
                                      </button>
                                    </div>
                                  </motion.div>
                                )}

                                {floatState === 'saved' && (
                                  <div className="py-8 text-center flex flex-col items-center justify-center">
                                    <div className="w-8 h-8 rounded-none border border-[var(--text-main)] flex items-center justify-center mb-3">
                                      <Check className="w-4 h-4 text-[var(--text-main)]" />
                                    </div>
                                    <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] tracking-wider">Context Securely Saved</span>
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Quota & Caching metrics panel */}
                        <div className="p-4 border-t border-[var(--border)] bg-[var(--bg-card)]/80 text-[10px]">
                          <div className="font-mono text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 font-semibold">Claude Message Quota</div>
                          <div className="flex justify-between font-medium mb-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                            <span>Remaining Quota:</span>
                            <span>85% Left</span>
                          </div>
                          <div className="w-full h-1 bg-[var(--border)] mb-3 overflow-hidden rounded-none">
                            <div className="w-[85%] h-full bg-[var(--text-main)]"></div>
                          </div>
                          <div className="flex justify-between text-[10px] font-mono text-[var(--text-muted)] mb-2">
                            <span>Resets in 4h 12m</span>
                          </div>
                          <div className="border-t border-[var(--border)] pt-2.5 flex justify-between items-center text-[10px] font-mono">
                            <span className="text-[var(--text-muted)] font-semibold">PROMPT CACHE:</span>
                            <span className="text-green-400 font-bold">Active (2:45)</span>
                          </div>
                        </div>

                        {/* Interactive local Toast notifications inside panel */}
                        <AnimatePresence>
                          {floatToast && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              className="absolute bottom-4 left-4 right-4 bg-emerald-500 text-[var(--bg)] px-3 py-2 text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 z-40 font-semibold"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{floatToast}</span>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Simulated Prompt Textarea & Toggle Button row */}
                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 mt-3 select-none">
                    <div className="flex-grow bg-[var(--bg)] border border-[var(--border)] py-1.5 px-3 text-[10px] text-[var(--text-muted)] font-mono flex items-center justify-between overflow-hidden">
                      <span>Ask Claude...</span>
                    </div>

                    {/* Circular toggle trigger button (with SVG progress meter) */}
                    <div className="relative w-12 h-12 flex items-center justify-center shrink-0 ml-3">
                      <svg className="absolute inset-0 w-full h-full transform -rotate-90 pointer-events-none overflow-visible">
                        <circle cx="24" cy="24" r="21" stroke="var(--border)" strokeWidth="2" fill="transparent" opacity="0.3" />
                        <circle cx="24" cy="24" r="21" stroke="#10b981" strokeWidth="2" fill="transparent" 
                                strokeDasharray="131.95" strokeDashoffset="34.3" strokeLinecap="square" />
                      </svg>
                      
                      <button
                        onClick={() => setFloatOpen(prev => !prev)}
                        className={`w-9 h-9 rounded-full border border-[var(--border)] flex items-center justify-center transition-all bg-[var(--bg)] hover:bg-[var(--bg-hover)] cursor-pointer z-10`}
                        title="Toggle ContextOS Floating Panel"
                      >
                        <img src={theme === 'dark' ? '/logo.png' : '/logo-light.png'} className="w-4 h-4 object-contain rounded-sm" alt="ContextOS Logo" />
                      </button>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          </section>

          {/* GRID DETAILS PANEL */}
          <section id="features" className="border-b border-[var(--border)] p-6 md:p-12 lg:p-16 relative">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block text-center">[05/11] Feature Matrix</span>
            <h2 className="text-3xl md:text-4xl font-editorial font-light tracking-tight mb-12 text-center text-[var(--text-main)] select-none">
              Everything in the extension
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-l border-t border-[var(--border)]">
              <div className="p-6 md:p-10 border-r border-b border-[var(--border)] hover:bg-[var(--bg-hover)]/40 transition-colors duration-300 text-left">
                <div className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center mb-6">
                  <Cpu className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
                <h3 className="font-editorial text-xl font-normal mb-3 text-[var(--text-main)]">Architectural Isolation</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Runs only on Claude, ChatGPT, Gemini and DeepSeek. There is no ContextOS server: your library stays in your browser, and a chat is sent only to the AI provider you pick, when you extract it.
                </p>
              </div>

              <div className="p-6 md:p-10 border-r border-b border-[var(--border)] hover:bg-[var(--bg-hover)]/40 transition-colors duration-300 text-left">
                <div className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center mb-6">
                  <Shield className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
                <h3 className="font-editorial text-xl font-normal mb-3 text-[var(--text-main)]">Secure Credentials Engine</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Bring your own key for Gemini (free tier), OpenAI, Anthropic, DeepSeek, OpenRouter, Perplexity, Azure, a local Ollama or any OpenAI-compatible API. Keys are kept in extension-only storage that chat pages can't read.
                </p>
              </div>

              <div className="p-6 md:p-10 border-r border-b border-[var(--border)] hover:bg-[var(--bg-hover)]/40 transition-colors duration-300 text-left">
                <div className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center mb-6">
                  <Flame className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
                <h3 className="font-editorial text-xl font-normal mb-3 text-[var(--text-main)]">Capacity & Alert Monitors</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  A ring on the floating button estimates how full the chat's context window is and suggests saving the session when it passes 80%.
                </p>
              </div>

              <div className="p-6 md:p-10 border-r border-b border-[var(--border)] hover:bg-[var(--bg-hover)]/40 transition-colors duration-300 text-left">
                <div className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center mb-6">
                  <RefreshCw className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
                <h3 className="font-editorial text-xl font-normal mb-3 text-[var(--text-main)]">Quota & Cache Trackers</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  On Claude, shows your remaining message quota and when it resets, plus an estimate of the prompt-cache window, right on the floating button.
                </p>
              </div>

              <div className="p-6 md:p-10 border-r border-b border-[var(--border)] hover:bg-[var(--bg-hover)]/40 transition-colors duration-300 text-left">
                <div className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center mb-6">
                  <Globe className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
                <h3 className="font-editorial text-xl font-normal mb-3 text-[var(--text-main)]">Source Thread Navigation</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Every context captures the original conversation URL. Quickly navigate back to source chat threads directly from your archive list or detail views.
                </p>
              </div>

              <div className="p-6 md:p-10 border-r border-b border-[var(--border)] hover:bg-[var(--bg-hover)]/40 transition-colors duration-300 text-left">
                <div className="w-8 h-8 rounded-full border border-[var(--border)] flex items-center justify-center mb-6">
                  <Code className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
                <h3 className="font-editorial text-xl font-normal mb-3 text-[var(--text-main)]">Library Versions & Export</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Re-extract a chat to update its saved context (previous versions are kept), choose which sections to inject, and export or import your whole library as JSON.
                </p>
              </div>
            </div>
          </section>

          <WhatsNew number="[06/11]" />

          {/* MODEL DIRECTORY SECTION */}
          <section className="p-6 md:p-12 lg:p-16 border-b border-[var(--border)] relative bg-[var(--bg-card)]/10 text-center flex flex-col items-center">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block">[07/11] Model Guide</span>
            <h2 className="text-3xl md:text-4xl font-editorial font-light tracking-tight mb-6 text-[var(--text-main)] select-none">
              Which AI model should you use?
            </h2>
            <p className="text-xs md:text-sm text-[var(--text-muted)] leading-relaxed max-w-2xl mb-8">
              Which provider and model to use, the exact model ID to paste into Settings, and which options are free.
            </p>
            <a href="/models" className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] border border-[var(--border)] px-5 py-3 hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)] transition-all duration-200">
              Open the model guide
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </section>

          <FreeKeyGuide number="[08/11]" />

          {/* INSTALLATION GUIDE SECTION */}
          <section id="install" className="p-6 md:p-12 lg:p-16 border-b border-[var(--border)] relative">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block text-center">[09/11] Install</span>
            <h2 className="text-3xl md:text-4xl font-editorial font-light tracking-tight mb-12 text-center text-[var(--text-main)] select-none">
              Chrome Unpacked Installation Guide
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-6">

              {/* Step 1 */}
              <motion.div
                whileHover={{ y: -4, borderColor: 'var(--border-focus)' }}
                className="border border-[var(--border)] p-6 bg-[var(--bg-card)]/30 flex flex-col justify-between rounded-sm transition-editorial"
              >
                <div>
                  <span className="font-mono text-2xl font-light text-[var(--text-muted)] block mb-4">01.</span>
                  <h4 className="text-xs uppercase tracking-wider font-semibold mb-2 text-[var(--text-main)]">Download ZIP</h4>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Click the download CTA button on the top header of this page to download <code className="text-[var(--text-main)] bg-[var(--bg-hover)] px-1.5 py-0.5 border border-[var(--border)] rounded-sm text-[10px]">contextos.zip</code>.
                  </p>
                </div>
                <div className="pt-6">
                  <a href="/contextos.zip" download className="text-[10px] uppercase tracking-wider text-[var(--text-main)] hover:text-[var(--text-muted)] transition-colors flex items-center gap-1 cursor-pointer">
                    <span>Download file</span>
                    <ArrowRight className="w-3 h-3" />
                  </a>
                </div>
              </motion.div>

              {/* Step 2 */}
              <motion.div
                whileHover={{ y: -4, borderColor: 'var(--border-focus)' }}
                className="border border-[var(--border)] p-6 bg-[var(--bg-card)]/30 flex flex-col justify-between rounded-sm transition-editorial"
              >
                <div>
                  <span className="font-mono text-2xl font-light text-[var(--text-muted)] block mb-4">02.</span>
                  <h4 className="text-xs uppercase tracking-wider font-semibold mb-2 text-[var(--text-main)]">Extract Archive</h4>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Locate the zip on your device and extract its contents into a dedicated folder (e.g., <code className="text-[var(--text-main)] bg-[var(--bg-hover)] px-1.5 py-0.5 border border-[var(--border)] rounded-sm text-[10px]">/contextos-extension/</code>).
                  </p>
                </div>
              </motion.div>

              {/* Step 3 */}
              <motion.div
                whileHover={{ y: -4, borderColor: 'var(--border-focus)' }}
                className="border border-[var(--border)] p-6 bg-[var(--bg-card)]/30 flex flex-col justify-between rounded-sm transition-editorial"
              >
                <div>
                  <span className="font-mono text-2xl font-light text-[var(--text-muted)] block mb-4">03.</span>
                  <h4 className="text-xs uppercase tracking-wider font-semibold mb-2 text-[var(--text-main)]">Open Extensions</h4>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Open Google Chrome and navigate to the extension portal by typing <code className="text-[var(--text-main)] bg-[var(--bg-hover)] px-1.5 py-0.5 border border-[var(--border)] rounded-sm text-[10px]">chrome://extensions/</code> in the URL.
                  </p>
                </div>
              </motion.div>

              {/* Step 4 */}
              <motion.div
                whileHover={{ y: -4, borderColor: 'var(--border-focus)' }}
                className="border border-[var(--border)] p-6 bg-[var(--bg-card)]/30 flex flex-col justify-between rounded-sm transition-editorial"
              >
                <div>
                  <span className="font-mono text-2xl font-light text-[var(--text-muted)] block mb-4">04.</span>
                  <h4 className="text-xs uppercase tracking-wider font-semibold mb-2 text-[var(--text-main)]">Developer Mode</h4>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    In the top-right corner of the Extensions dashboard, toggle the <strong className="text-[var(--text-main)] font-medium">Developer Mode</strong> switch to <strong className="text-[var(--text-main)] font-medium">ON</strong>.
                  </p>
                </div>
              </motion.div>

              {/* Step 5 */}
              <motion.div
                whileHover={{ y: -4, borderColor: 'var(--border-focus)' }}
                className="border border-[var(--border)] p-6 bg-[var(--bg-card)]/30 flex flex-col justify-between rounded-sm transition-editorial"
              >
                <div>
                  <span className="font-mono text-2xl font-light text-[var(--text-muted)] block mb-4">05.</span>
                  <h4 className="text-xs uppercase tracking-wider font-semibold mb-2 text-[var(--text-main)]">Load Unpacked</h4>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Click the <strong className="text-[var(--text-main)] font-medium">Load unpacked</strong> button in the top left, and select the extracted extension folder root.
                  </p>
                </div>
                <div className="pt-6 font-mono text-[10px] text-[var(--text-muted)] flex items-center gap-1.5 select-none">
                  <Globe className="w-3.5 h-3.5 text-green-500 animate-pulse" />
                  <span>Extension synced successfully</span>
                </div>
              </motion.div>

            </div>

            {/* Drawn mockups of chrome://extensions instead of screenshots */}
            <div className="max-w-6xl mx-auto mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              <figure className="flex flex-col border border-[var(--border)] bg-[var(--bg-card)]/30">
                <div aria-hidden="true" className="flex-grow flex flex-col justify-center gap-5 p-5 md:p-6 border-b border-[var(--border)] select-none">
                  <div className="flex items-center gap-2 px-3 py-2 border border-[var(--border)] font-mono text-[11px] text-[var(--text-muted)]">
                    <Globe className="w-3.5 h-3.5" />
                    <span>chrome://extensions</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-editorial text-lg text-[var(--text-main)]">Extensions</span>
                    <span className="flex items-center gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">Developer mode</span>
                      <span className="relative w-8 h-4 rounded-full bg-[var(--text-main)]">
                        <span className="absolute right-0.5 top-0.5 w-3 h-3 rounded-full bg-[var(--bg)]" />
                      </span>
                      <span className="w-5 h-5 flex items-center justify-center border border-[var(--text-main)] font-mono text-[10px] text-[var(--text-main)]">4</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-5 h-5 flex items-center justify-center border border-[var(--text-main)] font-mono text-[10px] text-[var(--text-main)]">5</span>
                    <span className="px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold bg-[var(--text-main)] text-[var(--bg)]">Load unpacked</span>
                    <span className="px-3 py-1.5 text-[10px] uppercase tracking-wider border border-[var(--border)] text-[var(--text-muted)]">Pack extension</span>
                    <span className="px-3 py-1.5 text-[10px] uppercase tracking-wider border border-[var(--border)] text-[var(--text-muted)]">Update</span>
                  </div>
                </div>
                <figcaption className="text-[13px] text-[var(--text-muted)] p-4">Steps 4 and 5 on <code className="font-mono text-[12px] text-[var(--text-main)]">chrome://extensions</code>: switch on <strong className="text-[var(--text-main)]">Developer mode</strong> (top right), then click <strong className="text-[var(--text-main)]">Load unpacked</strong> (top left).</figcaption>
              </figure>
              <figure className="flex flex-col border border-[var(--border)] bg-[var(--bg-card)]/30">
                <div aria-hidden="true" className="flex-grow flex flex-col justify-center p-5 md:p-6 border-b border-[var(--border)] select-none">
                  <div className="border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="flex items-start gap-3">
                      <span className="w-9 h-9 flex-shrink-0 flex items-center justify-center border border-[var(--border)]">
                        <Layers className="w-4 h-4 text-[var(--text-main)]" />
                      </span>
                      <div className="min-w-0">
                        <span className="block text-sm text-[var(--text-main)]">ContextOS <span className="font-mono text-[11px] text-[var(--text-muted)] ml-1">{VERSION}</span></span>
                        <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">Extract and reuse context across AI platforms</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-5">
                      <span className="flex gap-2">
                        <span className="px-2.5 py-1 text-[10px] uppercase tracking-wider border border-[var(--border)] text-[var(--text-muted)]">Details</span>
                        <span className="px-2.5 py-1 text-[10px] uppercase tracking-wider border border-[var(--border)] text-[var(--text-muted)]">Remove</span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="w-6 h-6 flex items-center justify-center border border-[var(--text-main)]">
                          <RefreshCw className="w-3 h-3 text-[var(--text-main)]" />
                        </span>
                        <span className="relative w-8 h-4 rounded-full bg-[var(--text-main)]">
                          <span className="absolute right-0.5 top-0.5 w-3 h-3 rounded-full bg-[var(--bg)]" />
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
                <figcaption className="text-[13px] text-[var(--text-muted)] p-4">Installed. The <strong className="text-[var(--text-main)]">↻</strong> button reloads it after an update.</figcaption>
              </figure>
            </div>

            <div className="max-w-6xl mx-auto mt-8 border border-[var(--border)] p-6 md:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              <div>
                <h3 className="font-editorial text-2xl font-light text-[var(--text-main)] mb-2">Updating to a new version</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">Your saved contexts and settings are kept.</p>
              </div>
              <ol className="md:col-span-2 space-y-2 text-sm text-[var(--text-muted)] leading-relaxed list-decimal pl-5">
                <li>Download the new <code className="font-mono text-[12px] text-[var(--text-main)]">contextos.zip</code> and extract it over your existing ContextOS folder (replace the files).</li>
                <li>Open <code className="font-mono text-[12px] text-[var(--text-main)]">chrome://extensions</code> and click the reload <strong className="text-[var(--text-main)]">↻</strong> button on ContextOS.</li>
                <li>Refresh any Claude, ChatGPT, Gemini or DeepSeek tabs that were already open.</li>
              </ol>
            </div>
          </section>

          <Faq number="[10/11]" />

          {/* FEEDBACK CHANNEL SECTION */}
          <section id="feedback" className="p-6 md:p-12 lg:p-16 border-b border-[var(--border)] relative bg-[var(--bg-card)]/10">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block text-center">[11/11] Feedback</span>
            <h2 className="text-3xl md:text-4xl font-editorial font-light tracking-tight mb-12 text-center text-[var(--text-main)] select-none">
              Direct Feedback Pipeline
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 max-w-5xl mx-auto items-start">
              
              {/* Left Column: Context */}
              <div className="lg:col-span-5 space-y-6 text-left">
                <h3 className="font-editorial text-2xl font-light text-[var(--text-main)]">
                  Have feedback or <br />
                  found a bug?
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {FEEDBACK_ENDPOINT
                    ? 'Send a bug report, an idea or a question. Add your email if you would like a reply.'
                    : 'Send a bug report, an idea or a question. It opens as a pre-filled GitHub issue (a free GitHub account is needed), so you can follow the fix.'}
                </p>
                <div className="pt-4 border-t border-[var(--border)] font-mono text-[11px] text-[var(--text-muted)] space-y-2">
                  <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-[var(--text-main)] transition-colors">
                    <ArrowRight className="w-3 h-3" />
                    <span>Browse existing issues</span>
                  </a>
                  <a href={CHANGELOG_URL} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-[var(--text-main)] transition-colors">
                    <ArrowRight className="w-3 h-3" />
                    <span>Read the changelog</span>
                  </a>
                </div>
              </div>

              {/* Right Column: Interactive Form */}
              <form onSubmit={handleSendFeedback} className="lg:col-span-7 space-y-4 text-left">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="feedback-type" className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Type</label>
                    <select
                      id="feedback-type"
                      value={feedbackType}
                      onChange={(e) => setFeedbackType(e.target.value)}
                      className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-3 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono"
                    >
                      <option>Bug report</option>
                      <option>Feature idea</option>
                      <option>Question</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="feedback-title" className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Title (required)</label>
                    <input
                      id="feedback-title"
                      type="text"
                      placeholder="e.g. Inject doesn't work on ChatGPT"
                      required
                      value={feedbackTitle}
                      onChange={(e) => setFeedbackTitle(e.target.value)}
                      className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-3 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono"
                    />
                  </div>
                </div>

                {FEEDBACK_ENDPOINT && (
                  <div>
                    <label htmlFor="feedback-email" className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Your email (optional, for a reply)</label>
                    <input
                      id="feedback-email"
                      type="email"
                      placeholder="e.g. alex@example.com"
                      value={feedbackEmail}
                      onChange={(e) => setFeedbackEmail(e.target.value)}
                      className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-3 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="feedback-message" className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Details (required)</label>
                  <textarea
                    id="feedback-message"
                    rows="5"
                    placeholder="What happened, on which site, and what you expected. For inject problems, include the [ContextOS] line from the page console (F12)."
                    required
                    value={feedbackMessage}
                    onChange={(e) => setFeedbackMessage(e.target.value)}
                    className="w-full bg-[var(--bg-card)] border border-[var(--border)] p-3 text-xs text-[var(--text-main)] rounded-none outline-none focus:border-[var(--border-focus)] transition-colors font-mono resize-none"
                  ></textarea>
                </div>

                <div className="pt-2">
                  <motion.button
                    type="submit"
                    disabled={feedbackStatus === 'sending'}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    className={`w-full py-3.5 text-xs uppercase tracking-wider font-semibold border transition-all cursor-pointer flex items-center justify-center gap-2 hover-glow-button ${
                      feedbackStatus === 'sent' 
                        ? 'bg-green-500/10 border-green-500 text-green-400' 
                        : feedbackStatus === 'error'
                        ? 'bg-red-500/10 border-red-500 text-red-400'
                        : 'bg-[var(--text-main)] text-[var(--bg)] border-[var(--text-main)] hover:bg-transparent hover:text-[var(--text-main)]'
                    }`}
                  >
                    {feedbackStatus === 'sending' && (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending…</span>
                      </>
                    )}
                    {feedbackStatus === 'sent' && (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{FEEDBACK_ENDPOINT ? 'Sent. Thank you!' : 'Opened on GitHub. Submit it there. Thank you!'}</span>
                      </>
                    )}
                    {feedbackStatus === 'error' && (
                      <>
                        <X className="w-3.5 h-3.5" />
                        <span>Couldn't send. Click to retry</span>
                      </>
                    )}
                    {feedbackStatus === 'idle' && (
                      <span>{FEEDBACK_ENDPOINT ? 'Send Feedback' : 'Continue on GitHub'}</span>
                    )}
                  </motion.button>
                </div>
              </form>

            </div>
          </section>

        </main>

        {/* FOOTER */}
        <footer className="px-6 md:px-12 py-10 border-t border-[var(--border)] flex flex-col md:flex-row justify-between items-center gap-6 select-none">
          <div className="flex flex-col gap-1.5 md:items-start text-center md:text-left">
            <div className="flex items-center gap-2 mb-1">
              <img src={theme === 'dark' ? '/logo.png' : '/logo-light.png'} className="w-5 h-5 object-contain rounded-sm select-none" alt="ContextOS Logo" />
              <Wordmark className="text-lg" />
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              © {new Date().getFullYear()} ContextOS. Built with care by smit-chavda6.
            </p>
          </div>

          <div className="flex gap-8 text-[11px] font-mono text-[var(--text-muted)]">
            <a href="/privacy" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Privacy</a>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-[var(--text-main)] transition-colors transition-editorial">GitHub</a>
            <a href={CHANGELOG_URL} target="_blank" rel="noreferrer" className="hover:text-[var(--text-main)] transition-colors transition-editorial">Changelog</a>
            <span>v{VERSION}</span>
          </div>
        </footer>

      </div>

      {/* 3. CUSTOM BEAUTIFUL ALERT MODAL */}
      <AnimatePresence>
        {customAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop with blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCustomAlert(null)}
              className="absolute inset-0 bg-[#050505]/70 backdrop-blur-md"
            />

            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="relative w-full max-w-md border border-[var(--border)] bg-[var(--bg)] p-6 rounded-sm shadow-[0_25px_50px_-12px_rgba(0,0,0,0.8)] z-10 flex flex-col gap-4 overflow-hidden"
            >
              {/* Decorative Subtle Corner Line decoration to feel premium */}
              <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-[var(--text-main)]"></div>
              <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[var(--text-main)]"></div>
              <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[var(--text-main)]"></div>
              <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[var(--text-main)]"></div>

              {/* Noise grain overlay inside modal to match premium style */}
              <div className="noise-grain absolute inset-0 pointer-events-none opacity-40 z-0"></div>

              <div className="relative z-10">
                {/* Header */}
                <div className="flex items-center gap-3 pb-3 border-b border-[var(--border)] mb-3">
                  <div className="w-6 h-6 rounded-full border border-[var(--border)] flex items-center justify-center shrink-0">
                    <Info className="w-3.5 h-3.5 text-[var(--text-main)]" />
                  </div>
                  <span className="font-editorial text-sm font-semibold tracking-tight text-[var(--text-main)]">{customAlert.title}</span>
                </div>

                {/* Content */}
                <p className="text-xs text-[var(--text-muted)] leading-relaxed font-sans mb-5">
                  {customAlert.message}
                </p>

                {/* Actions */}
                <div className="flex justify-end select-none">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setCustomAlert(null)}
                    className="px-6 py-2 text-[10px] uppercase tracking-wider font-semibold bg-[var(--text-main)] text-[var(--bg)] border border-[var(--text-main)] hover:bg-transparent hover:text-[var(--text-main)] transition-all duration-300 rounded-sm cursor-pointer"
                  >
                    OK
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
