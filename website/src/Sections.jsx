// Home page sections: how it works, what's new, free API keys, FAQ.
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Library, Send, ShieldCheck, ChevronDown } from 'lucide-react';
import { VERSION, CHANGELOG_URL, DEFAULT_MODELS } from './siteInfo.js';

const label = 'font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4 block text-center';
const heading = 'text-3xl md:text-4xl font-editorial font-light tracking-tight mb-12 text-center text-[var(--text-main)]';
const card = 'border border-[var(--border)] bg-[var(--bg-card)]/30 p-6 md:p-8';
const code = 'font-mono text-[12px] bg-[var(--bg-card)] border border-[var(--border)] px-1.5 py-0.5 text-[var(--text-main)] break-all';

export function HowItWorks({ number }) {
  const steps = [
    { icon: Download, title: 'Extract', text: 'Open a chat on Claude, ChatGPT, Gemini or DeepSeek and click Extract. ContextOS reads the whole conversation and has your AI model pull out the project, goals, decisions, tech stack, code and open questions.' },
    { icon: Library, title: 'Save', text: 'The result goes into your library, in this browser. Re-extract the same chat later to update it; earlier versions are kept.' },
    { icon: Send, title: 'Inject', text: 'In a new chat, pick a saved context and inject it. It is added to the chat box, so the new chat starts with everything it needs. Choose which sections to include.' }
  ];
  return (
    <section id="how-it-works" className="p-6 md:p-12 lg:p-16 border-b border-[var(--border)]">
      <span className={label}>{number} How It Works</span>
      <h2 className={heading}>Three steps, any chat</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 border border-[var(--border)] max-w-6xl mx-auto">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className={`p-6 md:p-10 ${i < 2 ? 'border-b md:border-b-0 md:border-r border-[var(--border)]' : ''}`}>
            <div className="flex items-center gap-3 mb-5">
              <span className="font-mono text-xs text-[var(--text-muted)]">0{i + 1}</span>
              <Icon className="w-4 h-4 text-[var(--text-main)]" />
            </div>
            <h3 className="font-editorial text-2xl font-light text-[var(--text-main)] mb-3">{title}</h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">{text}</p>
          </div>
        ))}
      </div>
      <div className="max-w-6xl mx-auto mt-6 flex items-start gap-3 border border-[var(--border)] p-5 text-sm text-[var(--text-muted)] leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-[var(--text-main)] shrink-0 mt-0.5" />
        <p>
          No account and no ContextOS server. Your library and API keys stay in your browser; a chat is sent only to the AI provider you choose, when you extract it.{' '}
          <Link to="/privacy" className="underline hover:text-[var(--text-main)]">Privacy policy</Link>
        </p>
      </div>
    </section>
  );
}

const WHATS_NEW = [
  ['Full chat history', 'On Claude and ChatGPT the whole conversation is read, including messages you have scrolled past, and only the branch you are on.'],
  ['Long chats', 'Conversations too long for one request are processed in parts and merged into one context.'],
  ['Update with history', 'Re-extract a saved chat to update it in place; the last five versions are kept.'],
  ['Choose what to inject', 'Pick the sections to include and see a token estimate before injecting.'],
  ['Export & import', 'Back up your whole library as a JSON file and restore it on another computer.'],
  ['Better search', 'Exact matches always show; with OpenAI or Azure, search also finds related contexts by meaning.'],
  ['Reliable inject', 'Inject checks the text really landed, and targets the chat box you are looking at (fixes ChatGPT).'],
  ['Floating button', 'Hide it per site, move it left or right, close it with Esc; works with screen readers.'],
  ['Token usage', 'See how many tokens each extraction used.'],
  ['Safer keys', 'API keys are kept in storage the chat pages cannot read.']
];

export function WhatsNew({ number }) {
  return (
    <section id="whats-new" className="p-6 md:p-12 lg:p-16 border-b border-[var(--border)]">
      <span className={label}>{number} Release Notes</span>
      <h2 className={heading}>What&apos;s new in v{VERSION}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px bg-[var(--border)] border border-[var(--border)] max-w-6xl mx-auto">
        {WHATS_NEW.map(([title, text]) => (
          <div key={title} className="bg-[var(--bg)] p-5">
            <h3 className="text-sm font-semibold text-[var(--text-main)] mb-2">{title}</h3>
            <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">{text}</p>
          </div>
        ))}
      </div>
      <div className="text-center mt-8">
        <a href={CHANGELOG_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] border border-[var(--border)] px-5 py-3 hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)] transition-colors">
          Full changelog <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </section>
  );
}

export function FreeKeyGuide({ number }) {
  return (
    <section id="free-key" className="p-6 md:p-12 lg:p-16 border-b border-[var(--border)]">
      <span className={label}>{number} Get Started Free</span>
      <h2 className={heading}>No paid API? Two free ways in</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl mx-auto">
        <div className={card}>
          <span className="text-[10px] font-mono uppercase tracking-wider border border-emerald-400/50 text-emerald-400 px-2 py-0.5">Easiest</span>
          <h3 className="font-editorial text-2xl font-light text-[var(--text-main)] mt-4 mb-4">Google Gemini (free key)</h3>
          <ol className="space-y-3 text-sm text-[var(--text-muted)] leading-relaxed list-decimal pl-5">
            <li>Go to <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="underline text-[var(--text-main)]">aistudio.google.com/apikey</a> and sign in with Google. No card needed.</li>
            <li>Click <strong className="text-[var(--text-main)]">Create API key</strong> and copy it.</li>
            <li>In ContextOS: <strong className="text-[var(--text-main)]">Settings</strong> → provider <strong className="text-[var(--text-main)]">Gemini</strong> → paste the key. Leave the model as <code className={code}>{DEFAULT_MODELS.gemini}</code>.</li>
            <li>Click <strong className="text-[var(--text-main)]">Verify &amp; Save</strong>.</li>
          </ol>
          <p className="text-[13px] text-[var(--text-muted)] leading-relaxed mt-5 border-t border-[var(--border)] pt-4">
            The free tier has a per-minute limit: if you see error 429, wait a minute. On the free tier Google may use requests to improve its products, so avoid sensitive chats.
          </p>
        </div>
        <div className={card}>
          <span className="text-[10px] font-mono uppercase tracking-wider border border-[var(--border)] text-[var(--text-muted)] px-2 py-0.5">Most private</span>
          <h3 className="font-editorial text-2xl font-light text-[var(--text-main)] mt-4 mb-4">Ollama (runs on your computer)</h3>
          <ol className="space-y-3 text-sm text-[var(--text-muted)] leading-relaxed list-decimal pl-5">
            <li>Install Ollama from <a href="https://ollama.com/download" target="_blank" rel="noreferrer" className="underline text-[var(--text-main)]">ollama.com/download</a>.</li>
            <li>Download a model: <code className={code}>ollama pull llama3.2</code></li>
            <li>Start it so the extension can connect. PowerShell: <code className={code}>$env:OLLAMA_ORIGINS=&quot;chrome-extension://*&quot;; ollama serve</code></li>
            <li>In ContextOS: <strong className="text-[var(--text-main)]">Settings</strong> → <strong className="text-[var(--text-main)]">Ollama</strong>, model <code className={code}>llama3.2</code>, endpoint <code className={code}>http://localhost:11434/v1</code> → <strong className="text-[var(--text-main)]">Verify &amp; Save</strong>.</li>
          </ol>
          <p className="text-[13px] text-[var(--text-muted)] leading-relaxed mt-5 border-t border-[var(--border)] pt-4">
            Nothing leaves your computer. Needs a reasonably fast PC (about 8 GB of RAM); bigger models give better results.
          </p>
        </div>
      </div>
      <div className="text-center mt-8">
        <Link to="/models" className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] border border-[var(--border)] px-5 py-3 hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)] transition-colors">
          Compare all providers and models <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </section>
  );
}

const FAQ = [
  ['Is my data sent anywhere?', 'Only when you extract: the chat is sent from your browser to the AI provider you configured, using your own key. Your library and keys stay in your browser, and there is no ContextOS server. See the privacy policy for details.'],
  ['Do I need to pay?', 'No. Use a free Gemini key from Google AI Studio, or run a model on your own computer with Ollama. Paid providers (OpenAI, Anthropic and others) work too.'],
  ['Which model should I use?', `Start with Gemini (${DEFAULT_MODELS.gemini}) on a free key. For the best results on long, technical chats, a larger paid model such as Claude Sonnet helps. The models page lists the exact IDs to paste.`],
  ['Does it work in Edge, Brave or Opera?', 'These browsers are built on Chromium and can load an unpacked extension the same way (look for Developer mode on their extensions page). They are not officially tested yet. Firefox and Safari are not supported.'],
  ['The floating button vanished or says "refresh the page".', 'This happens after the extension is reloaded or updated: Chrome does not refresh tabs that were already open. Refresh the chat tab once.'],
  ['Inject did not show up in the chat.', 'Click into the chat box first, then inject again. If it still fails, press F12, open the Console, and include the line starting with [ContextOS] inject in a bug report.'],
  ['How do I back up or move my library?', 'In the extension: Library → Export all saves a JSON file. Import it on another computer with Library → Import.'],
  ['Will it be on the Chrome Web Store?', 'That is planned. Until then, install from the ZIP as shown in the guide below; updates are a quick replace-and-reload.']
];

export function Faq({ number }) {
  return (
    <section id="faq" className="p-6 md:p-12 lg:p-16 border-b border-[var(--border)]">
      <span className={label}>{number} FAQ</span>
      <h2 className={heading}>Questions</h2>
      <div className="max-w-3xl mx-auto border border-[var(--border)] divide-y divide-[var(--border)]">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex items-center justify-between gap-4 cursor-pointer list-none p-5 text-sm font-medium text-[var(--text-main)] hover:bg-[var(--bg-hover)] transition-colors">
              <span>{q}</span>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="px-5 pb-5 text-sm text-[var(--text-muted)] leading-relaxed">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
