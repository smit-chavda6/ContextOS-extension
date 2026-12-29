// The logo and "ContextOS" name, shared so every page sets them the same way.
export default function Wordmark({ theme = 'light', className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <img src={theme === 'dark' ? '/logo.png' : '/logo-light.png'} alt="" className="w-6 h-6 object-contain select-none" />
      <span className="display text-[22px] leading-none tracking-[-0.03em] text-[var(--text-main)]">ContextOS</span>
    </span>
  );
}
