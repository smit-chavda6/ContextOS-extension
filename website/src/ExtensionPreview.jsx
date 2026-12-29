// The extension as it looks in Chrome: the toolbar popup and the floating
// button on a chat page, drawn with the extension's own styles
// (extension-ui.css) and its real labels. Everything here is a demo: nothing
// is read from or sent to any site.
import { useState } from 'react';
import './extension-ui.css';
import { Section } from './Sections.jsx';
import { DEFAULT_MODELS } from './siteInfo.js';

const Bolt = () => <svg className="ext-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></svg>;
const Book = () => <svg className="ext-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg>;
const Disk = () => <svg className="ext-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>;
const Tick = ({ size = 24 }) => <svg style={{ width: size, height: size, display: 'block', margin: '0 auto 12px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="20 6 9 17 4 12" /></svg>;
const Send = () => <svg style={{ width: 12, height: 12 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>;

const EXTRACTED = {
  projectName: 'Recipe sharing app',
  techStack: ['Next.js', 'SQLite'],
  goals: 3,
  decisions: 2,
  summary: 'A small recipe site where people save recipes and share them with a link, built to run cheaply on one server.'
};

const LIBRARY = [
  { id: 'a', name: 'Thesis data analysis', platform: 'ChatGPT', age: '2 hours ago', tags: ['Python', 'pandas', 'Jupyter'] },
  { id: 'b', name: 'Bakery order form', platform: 'Gemini', age: 'Yesterday', tags: ['Google Forms', 'Sheets'] }
];

function Popup({ light }) {
  const [tab, setTab] = useState('extract');
  const [state, setState] = useState('idle'); // idle | loading | result | saved
  const [library, setLibrary] = useState(LIBRARY);
  const [query, setQuery] = useState('');
  const [provider, setProvider] = useState('gemini');
  const [key, setKey] = useState('');
  const [status, setStatus] = useState(null); // null | 'checking' | 'ok' | 'error'

  const extract = () => { setState('loading'); setTimeout(() => setState('result'), 1400); };
  const save = () => {
    setLibrary(l => [{ id: 'new', name: EXTRACTED.projectName, platform: 'Claude', age: 'Just now', tags: EXTRACTED.techStack }, ...l.filter(c => c.id !== 'new')]);
    setState('saved');
  };
  const verify = () => {
    setStatus('checking');
    setTimeout(() => setStatus(key.trim().length >= 8 || provider === 'ollama' ? 'ok' : 'error'), 900);
  };
  const shown = library.filter(c => `${c.name} ${c.platform} ${c.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className={`ext ext-popup${light ? ' light' : ''}`}>
      <div className="ext-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <img src={light ? '/logo-light.png' : '/logo.png'} alt="" style={{ width: 20, height: 20, objectFit: 'contain' }} />
          <span className="ext-logo">ContextOS.</span>
        </div>
        <span className="ext-badge">Claude</span>
      </div>
      <div className="ext-nav" role="tablist" aria-label="Popup tabs">
        {[['extract', 'Extraction'], ['contexts', `Library (${library.length})`], ['settings', 'Settings']].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className="ext-tab" onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div className="ext-body">
        {tab === 'extract' && state === 'idle' && (
          <div className="ext-state">
            <p className="ext-hint">Extract working memory and index it into the archive.</p>
            <button type="button" className="ext-btn primary" onClick={extract}><Bolt /> Extract Standard</button>
            <button type="button" className="ext-btn" onClick={extract}><Book /> Extract Deep Detail</button>
          </div>
        )}
        {tab === 'extract' && state === 'loading' && (
          <div className="ext-state" role="status">
            <div className="ext-loading">
              <div className="ext-spinner" aria-hidden="true" />
              <div className="ext-loading-title">Extracting context</div>
              <div className="ext-loading-step">Reading the conversation…</div>
            </div>
          </div>
        )}
        {tab === 'extract' && state === 'result' && (
          <div className="ext-state">
            <div className="ext-result">
              <div className="ext-field"><span className="ext-label">Project</span><span>{EXTRACTED.projectName}</span></div>
              <div className="ext-field"><span className="ext-label">Stack</span><span>{EXTRACTED.techStack.join(', ')}</span></div>
              <div className="ext-field"><span className="ext-label">Goals</span><span>{EXTRACTED.goals}</span></div>
              <div className="ext-field"><span className="ext-label">Decisions</span><span>{EXTRACTED.decisions}</span></div>
              <p className="ext-summary">{EXTRACTED.summary}</p>
            </div>
            <button type="button" className="ext-btn primary" onClick={save}><Disk /> Save to Library</button>
            <button type="button" className="ext-btn" onClick={extract}>Re-extract</button>
          </div>
        )}
        {tab === 'extract' && state === 'saved' && (
          <div className="ext-state">
            <div className="ext-success">
              <Tick />
              <p className="ext-success-text">Context securely stored.</p>
              <div className="ext-success-title">{EXTRACTED.projectName}</div>
            </div>
            <button type="button" className="ext-btn primary" onClick={() => { setTab('contexts'); setState('idle'); }}>Open Library</button>
            <button type="button" className="ext-btn" onClick={() => setState('idle')}>Done</button>
          </div>
        )}

        {tab === 'contexts' && (
          <div className="ext-state" style={{ gap: 0 }}>
            <div className="ext-search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input className="ext-input" placeholder="Search archive..." aria-label="Search archive" value={query} onChange={e => setQuery(e.target.value)} />
            </div>
            <div className="ext-toolbar">
              <button type="button" className="ext-btn small">Export all</button>
              <button type="button" className="ext-btn small">Import</button>
            </div>
            {shown.length === 0 && <p className="ext-hint" style={{ textAlign: 'center', padding: '24px 8px', fontSize: 12 }}>No contexts match your search.</p>}
            {shown.map(c => (
              <div key={c.id} className="ext-capsule">
                <div className="ext-capsule-top">
                  <span className="ext-capsule-name">{c.name}</span>
                  <span className="ext-capsule-platform">{c.platform}</span>
                </div>
                <div className="ext-capsule-meta">{c.age}</div>
                <div className="ext-tags">{c.tags.map(t => <span key={t} className="ext-tag">{t}</span>)}</div>
                <div className="ext-actions">
                  <button type="button" className="ext-btn primary small">Inject</button>
                  <button type="button" className="ext-btn small">View</button>
                  <button type="button" className="ext-btn small" onClick={() => setLibrary(l => l.filter(x => x.id !== c.id))}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'settings' && (
          <div className="ext-state">
            <div className="ext-form">
              <div className="ext-group">
                <label htmlFor="ext-provider">API Provider</label>
                <select id="ext-provider" className="ext-input" value={provider} onChange={e => { setProvider(e.target.value); setStatus(null); }}>
                  <option value="gemini">Gemini (Pro/Flash)</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic (Claude)</option>
                  <option value="deepseek">DeepSeek</option>
                  <option value="ollama">Ollama (Local Offline)</option>
                </select>
              </div>
              {provider !== 'ollama' && (
                <div className="ext-group">
                  <label htmlFor="ext-key">API Key</label>
                  <input id="ext-key" type="password" className="ext-input" placeholder="Enter API Key" value={key} onChange={e => { setKey(e.target.value); setStatus(null); }} />
                </div>
              )}
              <div className="ext-group">
                <label htmlFor="ext-model">Model Name</label>
                <input id="ext-model" className="ext-input" readOnly value={DEFAULT_MODELS[provider] || ''} />
              </div>
              <button type="button" className="ext-btn primary" style={{ marginTop: 10 }} onClick={verify}>Verify &amp; Save Settings</button>
              <p className={`ext-status${status === 'ok' ? ' ok' : status === 'error' ? ' error' : ''}`} role="status">
                {status === 'checking' && 'Verifying…'}
                {status === 'ok' && 'Settings saved successfully!'}
                {status === 'error' && 'This demo needs a key of at least 8 characters. Nothing you type here is saved or sent.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FloatingButton({ light }) {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState('inject');
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);
  const r = 23.5, c = 2 * Math.PI * r, used = 0.64;

  const inject = (name) => {
    if (busy) return;
    setBusy(name);
    setTimeout(() => { setBusy(null); setToast('Context injected. Review it, then send.'); }, 900);
    setTimeout(() => setToast(null), 3200);
  };

  return (
    <div className={`ext ext-widget${light ? ' light' : ''}`} style={{ background: 'transparent' }}>
      {open && (
        <div className="ext-panel" role="dialog" aria-label="ContextOS">
          <div className="ext-panel-tabs" role="tablist">
            {[['inject', 'Inject', <Send key="i" />], ['extract', 'Extract', <span key="e" style={{ display: 'flex', width: 12, height: 12 }}><Bolt /></span>]].map(([id, label, icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className="ext-panel-tab" onClick={() => setTab(id)}>{icon}{label}</button>
            ))}
          </div>
          <div className="ext-panel-body">
            {tab === 'inject' ? (
              <>
                {LIBRARY.map(item => (
                  <button key={item.id} type="button" className="ext-item" disabled={!!busy} onClick={() => inject(item.name)}>
                    <div className="ext-item-name">{item.name}{busy === item.name && <span className="ext-spinner" style={{ width: 12, height: 12, margin: 0, borderWidth: 2 }} />}</div>
                    <div className="ext-item-sub">{item.tags.join(' / ')}</div>
                  </button>
                ))}
                {toast && <p className="ext-toast" role="status">{toast}</p>}
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button type="button" className="ext-btn primary"><Bolt /> Extract Standard</button>
                <button type="button" className="ext-btn"><Book /> Extract Deep Detail</button>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 20px 12px' }}>
            <button type="button" onClick={() => setOpen(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: 10, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>Hide on this site</button>
          </div>
        </div>
      )}
      <div className="ext-fab">
        <svg width="52" height="52" aria-hidden="true">
          <circle cx="26" cy="26" r={r} stroke="var(--border)" strokeWidth="2.5" fill="none" opacity="0.2" />
          <circle cx="26" cy="26" r={r} stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - used)} />
        </svg>
        <button type="button" aria-label="ContextOS" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <img src={light ? '/logo-light.png' : '/logo.png'} alt="" />
        </button>
      </div>
    </div>
  );
}

export default function ExtensionPreview({ theme }) {
  const light = theme !== 'dark';
  return (
    <Section
      id="extension"
      title="What you get"
      intro="The popup from the Chrome toolbar, and the button ContextOS adds to each chat page. Both follow the light or dark theme. Try them: this is a demo, nothing is saved or sent."
    >
      <div className="grid gap-10 md:grid-cols-2 items-end">
        <figure>
          <Popup light={light} />
          <figcaption className="mt-3 text-[15px] text-[var(--text-muted)]">The toolbar popup: extract, library and settings.</figcaption>
        </figure>
        <figure>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 sm:p-6 flex flex-col">
            <div aria-hidden="true" className="space-y-2.5 mb-8">
              <div className="h-3 w-4/5 rounded bg-[var(--bg-hover)]" />
              <div className="h-3 w-3/5 rounded bg-[var(--bg-hover)]" />
              <div className="h-3 w-2/3 rounded bg-[var(--bg-hover)]" />
            </div>
            <FloatingButton light={light} />
          </div>
          <figcaption className="mt-3 text-[15px] text-[var(--text-muted)]">The floating button on a chat page. The green ring shows how full the chat is.</figcaption>
        </figure>
      </div>
    </Section>
  );
}
