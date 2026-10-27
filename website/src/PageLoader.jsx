import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { VERSION } from './siteInfo.js';

// First-visit loader in the site's editorial style. It waits for the real
// page load and web fonts (so the hero doesn't flash in fallback fonts),
// shows for at least MIN_MS so it doesn't flicker, and never blocks for
// more than MAX_MS. Shown once per browser tab session.
// Deliberately not the hero layout: a centred wordmark on a "print sheet"
// with crop marks, so the reveal into the page reads as a change of scene.
const MIN_MS = 1300;
const MAX_MS = 2600;
const SEEN_KEY = 'contextos-loader-seen';
const EASE = [0.76, 0, 0.24, 1];
const NAME = 'ContextOS';
const SITES = ['Claude', 'ChatGPT', 'Gemini', 'DeepSeek'];

// Dev only: /?loader=hold keeps the loader on screen to work on its design
const HOLD = import.meta.env.DEV && new URLSearchParams(window.location.search).get('loader') === 'hold';

function alreadySeen() {
  if (HOLD) return false;
  try { return sessionStorage.getItem(SEEN_KEY) === '1'; } catch { return false; }
}

function pageReady() {
  const loaded = document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise(r => window.addEventListener('load', r, { once: true }));
  const fonts = document.fonts?.ready ?? Promise.resolve();
  return Promise.all([loaded, fonts]);
}

// An L-shaped crop mark for one corner of the sheet
function CropMark({ corner, color }) {
  const pos = {
    tl: 'top-6 left-6 border-t border-l',
    tr: 'top-6 right-6 border-t border-r',
    bl: 'bottom-6 left-6 border-b border-l',
    br: 'bottom-6 right-6 border-b border-r',
  }[corner];
  return (
    <motion.span
      className={`absolute w-4 h-4 ${pos}`}
      style={{ borderColor: color }}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: EASE }}
    />
  );
}

export default function PageLoader() {
  const [visible, setVisible] = useState(() => !alreadySeen());
  const [ready, setReady] = useState(false);
  const [activeSite, setActiveSite] = useState(-1);

  useEffect(() => {
    if (!visible || HOLD) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setReady(true);
      // Let the progress line complete before the curtain lifts
      setTimeout(() => setVisible(false), 350);
      try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* private mode */ }
    };
    const minDelay = new Promise(r => setTimeout(r, MIN_MS));
    Promise.all([pageReady(), minDelay]).then(finish);
    const cap = setTimeout(finish, MAX_MS);
    return () => clearTimeout(cap);
  }, [visible]);

  // Light the supported chat sites one after another
  useEffect(() => {
    if (!visible) return;
    const timers = SITES.map((_, i) => setTimeout(() => setActiveSite(i), 650 + i * 160));
    return () => timers.forEach(clearTimeout);
  }, [visible]);

  let light = false;
  try { light = localStorage.getItem('theme') === 'light'; } catch { /* storage blocked */ }
  // Same values as the --bg / --text-main / --text-muted / --border tokens
  const bg = light ? '#fafafa' : '#050505';
  const fg = light ? '#171717' : '#f5f5f5';
  const muted = light ? '#5c5c5c' : '#8c8c8c';
  const line = light ? '#e5e5e5' : '#222222';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="page-loader"
          role="status"
          aria-label="Loading ContextOS"
          className="fixed inset-0 z-[60] select-none overflow-hidden"
          style={{ backgroundColor: bg }}
          exit={{ y: '-100%' }}
          transition={{ duration: 0.75, delay: 0.3, ease: EASE }}
        >
          <div className="noise-grain absolute inset-0 pointer-events-none opacity-70" />

          {/* Same outer frame lines as the page */}
          <div className="relative h-full max-w-7xl mx-auto" style={{ borderLeft: `1px solid ${line}`, borderRight: `1px solid ${line}` }}>
            {['tl', 'tr', 'bl', 'br'].map(c => <CropMark key={c} corner={c} color={muted} />)}

            {/* Corner captions */}
            <motion.div
              className="absolute top-6 inset-x-14 flex justify-between font-mono text-[10px] uppercase tracking-[0.2em]"
              style={{ color: muted }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
            >
              <span>Context capsules</span>
              <span>v{VERSION}</span>
            </motion.div>

            <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
              <motion.img
                src={light ? '/logo-light.png' : '/logo.png'}
                alt=""
                className="w-10 h-10 md:w-12 md:h-12 object-contain mb-6"
                initial={{ opacity: 0, y: 10, rotate: -8 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.6, ease: EASE }}
              />

              {/* Wordmark, letter by letter */}
              <h2
                aria-hidden="true"
                className="font-editorial font-medium tracking-[-0.03em] leading-none text-6xl sm:text-7xl md:text-8xl flex overflow-hidden pb-[0.1em]"
                style={{ color: fg }}
              >
                {[...NAME].map((ch, i) => (
                  <motion.span
                    key={i}
                    className="inline-block"
                    initial={{ y: '105%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '-105%' }}
                    transition={{ duration: 0.7, delay: 0.1 + i * 0.04, ease: EASE }}
                  >
                    {ch}
                  </motion.span>
                ))}
                <motion.span
                  className="inline-block"
                  style={{ color: muted }}
                  initial={{ y: '105%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '-105%' }}
                  transition={{ duration: 0.7, delay: 0.1 + NAME.length * 0.04, ease: EASE }}
                >
                  .
                </motion.span>
              </h2>

              <motion.span
                className="font-editorial italic text-base md:text-lg mt-4"
                style={{ color: muted }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, delay: 0.55 }}
              >
                your AI chats, remembered
              </motion.span>

              {/* Supported chat sites light up in turn */}
              <div className="mt-10 flex flex-wrap justify-center items-center gap-x-3 gap-y-2 font-mono text-[10px] uppercase tracking-[0.2em]">
                {SITES.map((site, i) => (
                  <span key={site} className="flex items-center gap-3">
                    <motion.span
                      animate={{ color: activeSite >= i ? fg : line }}
                      transition={{ duration: 0.3 }}
                      style={{ color: line }}
                    >
                      {site}
                    </motion.span>
                    {i < SITES.length - 1 && <span style={{ color: line }}>/</span>}
                  </span>
                ))}
              </div>
            </div>

            {/* Status and progress, centred under the sheet */}
            <div className="absolute bottom-6 inset-x-14 flex flex-col items-center gap-3">
              <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: muted }}>
                <motion.span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: ready ? '#34d399' : fg }}
                  animate={ready ? { opacity: 1 } : { opacity: [1, 0.25, 1] }}
                  transition={ready ? { duration: 0.2 } : { duration: 1, repeat: Infinity }}
                />
                {ready ? 'Ready' : 'Loading'}
              </span>
              <div className="h-px w-40 md:w-56 overflow-hidden" style={{ backgroundColor: line }}>
                <motion.div
                  className="h-full"
                  style={{ originX: 0.5, backgroundColor: fg }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: ready ? 1 : 0.8 }}
                  transition={ready ? { duration: 0.3, ease: 'easeOut' } : { duration: MAX_MS / 1000, ease: [0.1, 0.6, 0.3, 1] }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
