import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Wordmark from './Wordmark.jsx';
import { ArrowRight } from 'lucide-react';
// Single source of truth: the policy lives in the repo root (PRIVACY.md)
import policy from '../../PRIVACY.md?raw';

// Inline markdown used by the policy: **bold**, `code`, [text](url), \* escapes
function renderInline(text, keyPrefix) {
  const parts = [];
  const pattern = /\*\*(.+?)\*\*|`(.+?)`|\[(.+?)\]\((.+?)\)/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${match.index}`;
    if (match[1]) parts.push(<strong key={key} className="text-[var(--text-main)] font-semibold">{match[1]}</strong>);
    else if (match[2]) parts.push(<code key={key} className="font-mono text-[12px]">{match[2]}</code>);
    else parts.push(<a key={key} href={match[4]} className="underline hover:text-[var(--text-main)]" target="_blank" rel="noreferrer">{match[3]}</a>);
    last = pattern.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((p) => (typeof p === 'string' ? p.replace(/\\\*/g, '*') : p));
}

// Block-level markdown used by the policy: #/## headings, paragraphs, "- " lists
function renderPolicy(markdown) {
  const blocks = markdown.trim().split(/\n\s*\n/);
  return blocks.map((block, i) => {
    const key = `b${i}`;
    if (block.startsWith('# ')) {
      return <h1 key={key} className="font-editorial text-4xl md:text-5xl text-[var(--text-main)] mb-2">{block.slice(2)}</h1>;
    }
    if (block.startsWith('## ')) {
      return <h2 key={key} className="font-editorial text-2xl text-[var(--text-main)] mt-10 mb-3">{block.slice(3)}</h2>;
    }
    const lines = block.split('\n');
    if (lines.every((l) => l.startsWith('- '))) {
      return (
        <ul key={key} className="list-disc pl-5 space-y-2 mb-4">
          {lines.map((l, j) => <li key={j}>{renderInline(l.slice(2), `${key}-${j}`)}</li>)}
        </ul>
      );
    }
    return <p key={key} className="mb-4 leading-relaxed">{renderInline(lines.join(' '), key)}</p>;
  });
}

export default function PrivacyPage() {
  useEffect(() => {
    const theme = localStorage.getItem('theme') || 'dark';
    document.body.classList.toggle('light', theme === 'light');
    document.title = 'Privacy Policy · ContextOS';
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-muted)]">
      <header className="px-6 md:px-12 py-6 border-b border-[var(--border)] flex justify-between items-center">
        <Link to="/" aria-label="ContextOS home"><Wordmark className="text-lg" /></Link>
        <Link to="/" className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider hover:text-[var(--text-main)]">
          Home <ArrowRight className="w-3 h-3" />
        </Link>
      </header>
      <main className="max-w-2xl mx-auto px-6 py-16 text-[14px]">
        {renderPolicy(policy)}
      </main>
    </div>
  );
}
