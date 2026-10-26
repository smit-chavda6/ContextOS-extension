import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Monitor, Check, Copy } from 'lucide-react';

// Chrome extensions only install on desktop browsers; on phones and tablets
// offer to copy the link instead of a download that can't be used.
export function useIsTouchDevice() {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    const mobileUa = navigator.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    setTouch(mobileUa || window.matchMedia('(hover: none) and (pointer: coarse)').matches);
  }, []);
  return touch;
}

const styles = {
  primary: 'bg-[var(--text-main)] text-[var(--bg)] border border-[var(--text-main)] hover:bg-transparent hover:text-[var(--text-main)]',
  secondary: 'border border-[var(--border)] text-[var(--text-main)] hover:bg-[var(--bg-hover)]'
};

export default function DownloadCta({ label = 'Download Extension (ZIP)', compact = false, variant = 'primary', className = '' }) {
  const touch = useIsTouchDevice();
  const [copied, setCopied] = useState(false);
  const size = compact ? 'px-4 md:px-5 py-2 md:py-2.5 text-[11px] md:text-xs' : 'px-6 py-4 text-xs';
  const base = `${styles[variant]} ${size} uppercase tracking-wider font-semibold transition-all duration-300 inline-flex items-center justify-center gap-2 cursor-pointer ${className}`;

  if (touch) {
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(window.location.origin + '/#install');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // clipboard blocked; the text below still explains what to do
      }
    };
    return (
      <div className={`flex flex-col gap-2 ${compact ? '' : 'w-full sm:w-auto'}`}>
        <button type="button" onClick={copy} className={base}>
          {copied ? <Check className="w-3.5 h-3.5" /> : (compact ? <Copy className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />)}
          <span>{copied ? 'Link copied' : compact ? 'Copy link' : 'Install on desktop Chrome'}</span>
        </button>
        {!compact && (
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            Chrome extensions install on desktop only. Tap to copy the link, then open it on your computer.
          </p>
        )}
      </div>
    );
  }

  return (
    <motion.a
      href="/contextos.zip"
      download
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={base}
    >
      <Download className="w-3.5 h-3.5" />
      <span>{label}</span>
    </motion.a>
  );
}
