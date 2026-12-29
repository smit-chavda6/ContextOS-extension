import { useEffect, useState } from 'react';
import { Download, Check, Copy } from 'lucide-react';
import { buttonStyles } from './styles.js';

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

export default function DownloadCta({ label = 'Download for Chrome', compact = false, variant = 'primary', className = '' }) {
  const touch = useIsTouchDevice();
  const [copied, setCopied] = useState(false);
  const size = compact ? 'h-9 px-4 text-[14px]' : 'h-12 px-6 text-[16px]';
  const base = `${buttonStyles[variant]} ${size} rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${className}`;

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
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Link copied' : compact ? 'Copy link' : 'Copy link for your computer'}</span>
        </button>
        {!compact && (
          <p className="text-[14px] text-[var(--text-muted)] leading-snug max-w-xs">
            Chrome extensions install on a computer only. Copy the link and open it there.
          </p>
        )}
      </div>
    );
  }

  return (
    <a href="/contextos.zip" download className={base}>
      <Download className="w-4 h-4" />
      <span>{label}</span>
    </a>
  );
}
