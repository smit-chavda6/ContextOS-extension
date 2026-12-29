import { useEffect } from 'react';
import { SiteHeader, SiteFooter } from './SiteChrome.jsx';
import { useTheme } from './theme.js';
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
    else if (match[2]) parts.push(<code key={key} className="code text-[var(--text-main)]">{match[2]}</code>);
    else parts.push(<a key={key} href={match[4]} className="underline underline-offset-[3px] hover:text-[var(--text-main)]" target="_blank" rel="noreferrer">{match[3]}</a>);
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
      return <h1 key={key} className="display text-[42px] md:text-[56px] text-[var(--text-main)] mb-4">{block.slice(2)}</h1>;
    }
    if (block.startsWith('## ')) {
      return <h2 key={key} className="text-[24px] font-semibold text-[var(--text-main)] mt-12 mb-3">{block.slice(3)}</h2>;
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
  const [theme, toggleTheme] = useTheme();
  useEffect(() => { document.title = 'Privacy policy for ContextOS'; }, []);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-muted)]">
      <a href="#main" className="skip-link">Skip to content</a>
      <SiteHeader theme={theme} onToggle={toggleTheme} />
      <main id="main" className="max-w-[68ch] mx-auto px-4 sm:px-6 py-14 md:py-20 text-[17px] leading-[1.65]">
        {renderPolicy(policy)}
      </main>
      <SiteFooter />
    </div>
  );
}
