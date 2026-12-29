// Header and footer shared by every page
import { useState } from 'react';
import { Sun, Moon, Menu, X } from 'lucide-react';
import DownloadCta from './DownloadCta.jsx';
import Wordmark from './Wordmark.jsx';
import { VERSION, REPO_URL, CHANGELOG_URL } from './siteInfo.js';

const NAV = [
  ['/#how-it-works', 'How it works'],
  ['/#install', 'Install'],
  ['/models', 'Models'],
  ['/#faq', 'Questions'],
  ['/#feedback', 'Feedback']
];

export function ThemeButton({ theme, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
      className="w-9 h-9 rounded-lg border border-[var(--border)] hover:border-[var(--border-focus)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)]"
    >
      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

export function SiteHeader({ theme, onToggle }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-[var(--bg)]/90 backdrop-blur border-b border-[var(--border)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-6">
        <a href="/" aria-label="ContextOS home" onClick={() => setOpen(false)}><Wordmark theme={theme} /></a>
        <nav className="hidden md:flex items-center gap-6 text-[15px] text-[var(--text-muted)] ml-4" aria-label="Main">
          {NAV.map(([href, text]) => <a key={href} href={href} className="hover:text-[var(--text-main)]">{text}</a>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeButton theme={theme} onToggle={onToggle} />
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label="Menu"
            className="md:hidden w-9 h-9 rounded-lg border border-[var(--border)] flex items-center justify-center"
          >
            {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <div className="hidden sm:block"><DownloadCta compact label="Download" /></div>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Main" className="md:hidden border-t border-[var(--border)] bg-[var(--bg)] px-4 py-2 flex flex-col text-[17px]">
          {NAV.map(([href, text]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="py-3 border-b border-[var(--border)] last:border-0">{text}</a>
          ))}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row gap-4 sm:items-center justify-between text-[15px] text-[var(--text-muted)]">
        <p>ContextOS {VERSION}. Made by smit-chavda6.</p>
        <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
          <a href="/privacy" className="hover:text-[var(--text-main)]">Privacy</a>
          <a href="/models" className="hover:text-[var(--text-main)]">Models</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-[var(--text-main)]">GitHub</a>
          <a href={CHANGELOG_URL} target="_blank" rel="noreferrer" className="hover:text-[var(--text-main)]">Changelog</a>
        </nav>
      </div>
    </footer>
  );
}
