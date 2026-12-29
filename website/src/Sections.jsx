// Home page sections, below the hero.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Check, Loader2, RefreshCw } from 'lucide-react';
import DownloadCta from './DownloadCta.jsx';
import { buttonStyles } from './styles.js';
import { VERSION, CHANGELOG_URL, DEFAULT_MODELS, REPO_URL, ISSUES_URL } from './siteInfo.js';

const link = 'underline decoration-[var(--border-focus)] underline-offset-[3px] hover:decoration-[var(--text-main)]';

// Heading on the left, content on the right on wide screens; stacked on phones
export function Section({ id, title, intro, children }) {
  return (
    <section id={id} className="border-t border-[var(--border)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
        <div>
          <h2 className="display text-[36px] md:text-[46px]">{title}</h2>
          {intro && <p className="mt-4 text-[17px] leading-[1.55] text-[var(--text-muted)] max-w-sm">{intro}</p>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    ['Extract', 'Open a chat on Claude, ChatGPT, Gemini or DeepSeek and click Extract. ContextOS reads the whole conversation and your AI model picks out the project, goals, decisions, tech stack, code and open questions.'],
    ['Save', 'The result goes into your library, in this browser. Extract the same chat again later to update it; the last five versions are kept.'],
    ['Add to a new chat', 'Start a new chat, pick a saved context and click Inject. It is typed into the message box for you to check and send. Choose which sections to include and see the token count first.']
  ];
  return (
    <Section id="how-it-works" title="How it works" intro="Three steps. You can do them from the toolbar popup or from the button ContextOS adds to the chat page.">
      <ol className="space-y-10">
        {steps.map(([title, text], i) => (
          <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-x-4">
            <span className="display text-[34px] leading-none text-[var(--text-muted)]" aria-hidden="true">{i + 1}</span>
            <div>
              <h3 className="text-[22px] font-semibold leading-tight">{title}</h3>
              <p className="mt-2 text-[17px] leading-[1.6] text-[var(--text-muted)] max-w-[60ch]">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function OnThePage() {
  const items = [
    ['Context gauge', 'A ring on the button estimates how full the chat\u2019s context window is, and suggests saving when it passes 80%.'],
    ['Claude limits', 'On Claude, see how much of your message quota is left, when it resets, and roughly how long the prompt cache lasts.'],
    ['Out of the way', 'Hide the button on any site, move it to the left or right, close it with Esc. It works with screen readers.'],
    ['Back to the source', 'Every saved context keeps a link to the chat it came from.']
  ];
  return (
    <Section id="on-the-page" title="On the chat page" intro="ContextOS adds one small button to the corner of each supported chat site.">
      <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {items.map(([t, d]) => (
          <div key={t}>
            <dt className="text-[19px] font-semibold">{t}</dt>
            <dd className="mt-1 text-[17px] leading-[1.6] text-[var(--text-muted)] max-w-[52ch]">{d}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

export function Privacy() {
  return (
    <Section id="privacy" title="Privacy" intro="There is no ContextOS account and no ContextOS server.">
      <div className="grid gap-px rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2">
        <div className="bg-[var(--bg-card)] p-6">
          <h3 className="text-[19px] font-semibold">Stays in your browser</h3>
          <p className="mt-2 text-[16px] leading-[1.6] text-[var(--text-muted)]">Your library of saved contexts, your settings and your API keys. Keys are kept in storage the chat pages cannot read.</p>
        </div>
        <div className="bg-[var(--bg-card)] p-6">
          <h3 className="text-[19px] font-semibold">Sent to the AI provider you choose</h3>
          <p className="mt-2 text-[16px] leading-[1.6] text-[var(--text-muted)]">The chat you extract, only when you click Extract, using your own key. With Ollama it never leaves your computer.</p>
        </div>
      </div>
      <p className="mt-5 text-[16px] text-[var(--text-muted)]">
        Details are in the <Link to="/privacy" className={link}>privacy policy</Link>. The code is <a href={REPO_URL} target="_blank" rel="noreferrer" className={link}>on GitHub</a>.
      </p>
    </Section>
  );
}

const WHATS_NEW = [
  ['Full chat history', 'On Claude and ChatGPT the whole conversation is read, including messages you have scrolled past, and only the branch you are on.'],
  ['Long chats', 'Conversations too long for one request are processed in parts and merged into one context.'],
  ['Update with history', 'Extract a saved chat again to update it; the last five versions are kept.'],
  ['Choose what to inject', 'Pick the sections to include and see a token estimate first.'],
  ['Export and import', 'Back up your whole library as a JSON file and restore it on another computer.'],
  ['Better search', 'Exact matches always show; with OpenAI or Azure, search also finds related contexts by meaning.'],
  ['Reliable inject', 'Inject checks the text really landed in the chat box you are looking at.'],
  ['Token usage', 'See how many tokens each extraction used.']
];

export function WhatsNew() {
  return (
    <Section id="whats-new" title={`New in ${VERSION}`} intro={<>Everything that changed is in the <a href={CHANGELOG_URL} target="_blank" rel="noreferrer" className={link}>changelog</a>.</>}>
      <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {WHATS_NEW.map(([t, d]) => (
          <div key={t}>
            <dt className="text-[17px] font-semibold">{t}</dt>
            <dd className="mt-1 text-[16px] leading-[1.55] text-[var(--text-muted)]">{d}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

export function FreeKeyGuide() {
  const strong = 'font-semibold text-[var(--text-main)]';
  return (
    <Section id="free-key" title="Use it for free" intro={<>ContextOS needs an AI model to read your chats. Paid providers work too: the <Link to="/models" className={link}>model guide</Link> lists them all.</>}>
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <h3 className="text-[22px] font-semibold">A free Gemini key</h3>
          <p className="mt-1 text-[16px] text-[var(--text-muted)]">The easiest way to start.</p>
          <ol className="mt-4 space-y-2.5 text-[16px] leading-[1.55] text-[var(--text-muted)] list-decimal pl-5 marker:text-[var(--text-main)]">
            <li>Go to <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className={link}>aistudio.google.com/apikey</a> and sign in with Google. No card needed.</li>
            <li>Click <span className={strong}>Create API key</span> and copy it.</li>
            <li>In ContextOS, open <span className={strong}>Settings</span>, choose <span className={strong}>Gemini</span> and paste the key. Keep the model as <code className="code">{DEFAULT_MODELS.gemini}</code>.</li>
            <li>Click <span className={strong}>Verify &amp; Save</span>.</li>
          </ol>
          <p className="mt-4 text-[15px] leading-[1.55] text-[var(--text-muted)]">The free tier allows a few requests a minute; if you see error 429, wait a minute. Google may use free-tier requests to improve its products, so avoid sensitive chats.</p>
        </div>
        <div>
          <h3 className="text-[22px] font-semibold">Ollama on your computer</h3>
          <p className="mt-1 text-[16px] text-[var(--text-muted)]">The most private: nothing leaves your PC.</p>
          <ol className="mt-4 space-y-2.5 text-[16px] leading-[1.55] text-[var(--text-muted)] list-decimal pl-5 marker:text-[var(--text-main)]">
            <li>Install Ollama from <a href="https://ollama.com/download" target="_blank" rel="noreferrer" className={link}>ollama.com/download</a>.</li>
            <li>Download a model: <code className="code">ollama pull llama3.2</code></li>
            <li>Start it so the extension can connect. In PowerShell: <code className="code">$env:OLLAMA_ORIGINS=&quot;chrome-extension://*&quot;; ollama serve</code></li>
            <li>In ContextOS, open <span className={strong}>Settings</span>, choose <span className={strong}>Ollama</span>, model <code className="code">llama3.2</code>, endpoint <code className="code">http://localhost:11434/v1</code>, then <span className={strong}>Verify &amp; Save</span>.</li>
          </ol>
          <p className="mt-4 text-[15px] leading-[1.55] text-[var(--text-muted)]">Needs about 8 GB of RAM. Bigger models give better results.</p>
        </div>
      </div>
    </Section>
  );
}

function ExtensionsPageDrawing() {
  const tag = 'inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--mark)] text-[var(--mark-ink)] text-[13px] font-bold';
  return (
    <figure className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden">
      <div aria-hidden="true" className="p-5 space-y-5 select-none">
        <div className="rounded-full border border-[var(--border)] px-4 h-9 flex items-center text-[14px] text-[var(--text-muted)]">chrome://extensions</div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <span className={tag}>4</span>
            <span className="h-8 px-3 rounded-md bg-[var(--text-main)] text-[var(--bg)] text-[14px] font-semibold flex items-center">Load unpacked</span>
          </span>
          <span className="flex items-center gap-2 text-[14px]">
            Developer mode
            <span className="relative w-9 h-5 rounded-full bg-[var(--accent)]"><span className="absolute right-0.5 top-0.5 w-4 h-4 rounded-full bg-white" /></span>
            <span className={tag}>3</span>
          </span>
        </div>
        <div className="rounded-xl border border-[var(--border)] p-4 flex items-center gap-3">
          <img src="/logo-light.png" alt="" className="w-8 h-8 object-contain dark:hidden" />
          <img src="/logo.png" alt="" className="w-8 h-8 object-contain hidden dark:block" />
          <div className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">ContextOS <span className="font-normal text-[var(--text-muted)]">{VERSION}</span></span>
            <span className="block text-[13px] text-[var(--text-muted)] truncate">Extract and reuse context across AI platforms</span>
          </div>
          <RefreshCw className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
        </div>
      </div>
      <figcaption className="px-5 py-3 border-t border-[var(--border)] text-[14px] text-[var(--text-muted)]">
        Steps 3 and 4 on the extensions page. After an update, the reload button on the ContextOS card loads the new version.
      </figcaption>
    </figure>
  );
}

export function Install() {
  return (
    <Section id="install" title="Install" intro="ContextOS is not on the Chrome Web Store yet, so you load it yourself. It takes about a minute.">
      <ol className="space-y-5 text-[17px] leading-[1.55] list-decimal pl-6 marker:font-semibold max-w-[62ch]">
        <li><span className="font-semibold">Download</span> <code className="code">contextos.zip</code> and unzip it into a folder you will keep, such as Documents.</li>
        <li><span className="font-semibold">Open</span> <code className="code">chrome://extensions</code> in Chrome (Edge, Brave and Opera work the same way, though they are not tested yet).</li>
        <li><span className="font-semibold">Turn on Developer mode</span>, top right.</li>
        <li><span className="font-semibold">Click Load unpacked</span>, top left, and choose the folder that has <code className="code">manifest.json</code> in it.</li>
        <li><span className="font-semibold">Pin ContextOS</span> from the puzzle-piece menu so it stays on the toolbar.</li>
      </ol>
      <div className="mt-8"><DownloadCta /></div>
      <div className="mt-12 grid gap-8 md:grid-cols-2 items-start">
        <ExtensionsPageDrawing />
        <div>
          <h3 className="text-[20px] font-semibold">Updating</h3>
          <p className="mt-2 text-[16px] leading-[1.6] text-[var(--text-muted)]">
            Unzip the new <code className="code">contextos.zip</code> over your old folder, click reload on the ContextOS card in <code className="code">chrome://extensions</code>, then refresh any chat tabs that were open. Your saved contexts and settings are kept.
          </p>
        </div>
      </div>
    </Section>
  );
}

const FAQ = [
  ['Is my data sent anywhere?', 'Only when you extract: the chat is sent from your browser to the AI provider you configured, using your own key. Your library and keys stay in your browser, and there is no ContextOS server.'],
  ['Do I need to pay?', 'No. Use a free Gemini key from Google AI Studio, or run a model on your own computer with Ollama. Paid providers such as OpenAI and Anthropic work too.'],
  ['Which model should I use?', `Start with Gemini (${DEFAULT_MODELS.gemini}) on a free key. For long, technical chats a larger paid model such as Claude Sonnet does better. The model guide lists the exact IDs to paste.`],
  ['Does it work in Firefox or Safari?', 'No. It works in Chrome, and should work in other Chromium browsers such as Edge, Brave and Opera, which load unpacked extensions the same way.'],
  ['The floating button vanished or says "refresh the page".', 'This happens after the extension is reloaded or updated: Chrome does not refresh tabs that were already open. Refresh the chat tab once.'],
  ['Inject did not show up in the chat.', 'Click into the chat box first, then inject again. If it still fails, press F12, open the Console, and include the line starting with [ContextOS] inject in a bug report.'],
  ['How do I back up or move my library?', 'In the extension, Library, Export all saves a JSON file. Import it on another computer from Library, Import.'],
  ['Will it be on the Chrome Web Store?', 'That is planned. Until then, install from the ZIP; updates are a quick unzip and reload.']
];

export function Faq() {
  return (
    <Section id="faq" title="Questions">
      <div className="border-t border-[var(--border)]">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group border-b border-[var(--border)]">
            <summary className="flex items-center justify-between gap-4 cursor-pointer list-none py-4 text-[18px] font-medium hover:text-[var(--accent)]">
              <span>{q}</span>
              <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="pb-5 -mt-1 text-[16px] leading-[1.6] text-[var(--text-muted)] max-w-[62ch]">{a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

// Feedback goes to a FormSubmit alias when VITE_FEEDBACK_ENDPOINT is set
// (e.g. https://formsubmit.co/ajax/<alias>); otherwise it opens a
// pre-filled GitHub issue. No email address is shipped in the site.
const FEEDBACK_ENDPOINT = import.meta.env.VITE_FEEDBACK_ENDPOINT || '';

const field = 'w-full rounded-lg bg-[var(--bg-card)] border border-[var(--border)] px-3.5 py-3 text-[16px] text-[var(--text-main)] outline-none focus:border-[var(--text-main)] transition-colors';
const fieldLabel = 'block text-[15px] font-medium mb-1.5';

export function Feedback() {
  const [type, setType] = useState('Bug report');
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'sending' | 'sent' | 'error'

  const send = async (e) => {
    e.preventDefault();
    const body = [message.trim(), '', '---', `ContextOS version: ${VERSION}`, `Browser: ${navigator.userAgent}`].join('\n');

    if (!FEEDBACK_ENDPOINT) {
      const url = `${ISSUES_URL}?title=${encodeURIComponent(`[${type}] ${title.trim()}`)}&body=${encodeURIComponent(body.slice(0, 6000))}`;
      window.open(url, '_blank', 'noopener');
      setStatus('sent');
      setTimeout(() => setStatus('idle'), 6000);
      return;
    }

    setStatus('sending');
    try {
      const response = await fetch(FEEDBACK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ type, title, email, message: body, _subject: `ContextOS feedback: [${type}] ${title}` })
      });
      if (!response.ok) throw new Error(String(response.status));
      setStatus('sent');
      setTitle(''); setEmail(''); setMessage('');
    } catch {
      setStatus('error');
    }
    setTimeout(() => setStatus('idle'), 5000);
  };

  return (
    <Section
      id="feedback"
      title="Report a bug or suggest something"
      intro={FEEDBACK_ENDPOINT
        ? 'Add your email if you would like a reply.'
        : <>This opens a pre-filled GitHub issue, so you can follow the fix. You need a free GitHub account. <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className={link}>See open issues</a>.</>}
    >
      <form onSubmit={send} className="space-y-5 max-w-2xl">
        <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
          <div>
            <label htmlFor="feedback-type" className={fieldLabel}>Type</label>
            <select id="feedback-type" value={type} onChange={e => setType(e.target.value)} className={field}>
              <option>Bug report</option>
              <option>Feature idea</option>
              <option>Question</option>
            </select>
          </div>
          <div>
            <label htmlFor="feedback-title" className={fieldLabel}>Title</label>
            <input id="feedback-title" required value={title} onChange={e => setTitle(e.target.value)} placeholder="Inject doesn't work on ChatGPT" className={field} />
          </div>
        </div>
        {FEEDBACK_ENDPOINT && (
          <div>
            <label htmlFor="feedback-email" className={fieldLabel}>Your email <span className="font-normal text-[var(--text-muted)]">(optional, for a reply)</span></label>
            <input id="feedback-email" type="email" value={email} onChange={e => setEmail(e.target.value)} className={field} />
          </div>
        )}
        <div>
          <label htmlFor="feedback-message" className={fieldLabel}>What happened</label>
          <textarea
            id="feedback-message" rows="5" required value={message} onChange={e => setMessage(e.target.value)}
            placeholder="Which site, what you did, and what you expected. For inject problems, include the [ContextOS] line from the page console (F12)."
            className={`${field} resize-y`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={status === 'sending'} className={`${buttonStyles.primary} h-12 px-6 rounded-lg font-semibold inline-flex items-center gap-2 disabled:opacity-60`}>
            {status === 'sending' && <Loader2 className="w-4 h-4 animate-spin" />}
            {FEEDBACK_ENDPOINT ? (status === 'sending' ? 'Sending' : 'Send feedback') : 'Continue on GitHub'}
          </button>
          <p role="status" className="text-[15px]">
            {status === 'sent' && <span className="inline-flex items-center gap-1.5 text-[var(--ok)]"><Check className="w-4 h-4" />{FEEDBACK_ENDPOINT ? 'Sent. Thank you.' : 'Opened on GitHub. Submit it there.'}</span>}
            {status === 'error' && <span className="text-[var(--danger)]">Not sent. Check your connection and try again.</span>}
          </p>
        </div>
      </form>
    </Section>
  );
}
