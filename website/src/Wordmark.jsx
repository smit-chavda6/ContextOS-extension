// The "ContextOS." wordmark, shared so every page sets it the same way.
// Medium weight reads cleaner than semibold in Playfair at small sizes, and
// the muted full stop keeps the editorial touch without competing with the name.
export default function Wordmark({ className = '' }) {
  return (
    <span className={`wordmark font-editorial font-medium tracking-[-0.02em] text-[var(--text-main)] ${className}`}>
      ContextOS<span className="text-[var(--text-muted)]">.</span>
    </span>
  );
}
