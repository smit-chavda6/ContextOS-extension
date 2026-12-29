import { useEffect, useState } from 'react';

// Light or dark, shared by every page. The visitor's choice is remembered;
// without one the page follows the system setting. (A new key: the old site
// saved "dark" for everyone on every visit, so that value isn't a real choice.)
const KEY = 'contextos-theme';

function initialTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => {
    document.body.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#f4f4f3');
  }, [theme]);
  const toggle = () => setTheme(prev => {
    const next = prev === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch { /* storage blocked */ }
    return next;
  });
  return [theme, toggle];
}
