// The hero: a chat on one site, the parts ContextOS keeps highlighted one by
// one as they land on a saved-context card, then that context added to a new
// chat on another site. It plays once on load and again on request; with
// reduced motion it shows the finished state straight away.
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';

// Each message is a list of parts: plain strings, or [field, text] pairs that
// get highlighted and copied to the card under that field.
const SAMPLES = [
  {
    id: 'recipes',
    from: { name: 'Claude', host: 'claude.ai' },
    to: { name: 'ChatGPT', host: 'chatgpt.com' },
    project: 'Recipe sharing app',
    messages: [
      { role: 'user', parts: ['I want people to ', ['goals', 'save recipes and share them with a link'], '. Nothing fancy, it has to run on a cheap server.'] },
      { role: 'ai', parts: ['Then keep it simple: ', ['stack', 'Next.js with SQLite'], ' on one small box. For links, ', ['decisions', 'use short random IDs instead of exposing database IDs'], '.'] },
      { role: 'user', parts: ['Makes sense. ', ['decisions', 'No user accounts for now'], ', just an edit link.'] },
      { role: 'ai', parts: ['Fine for a first version. ', ['open', 'Still to decide: how to stop spam on public recipes'], '.'] }
    ]
  },
  {
    id: 'thesis',
    from: { name: 'ChatGPT', host: 'chatgpt.com' },
    to: { name: 'Gemini', host: 'gemini.google.com' },
    project: 'Thesis data analysis',
    messages: [
      { role: 'user', parts: ['My thesis compares ', ['goals', 'sleep hours and exam scores across 300 students'], '. I only know a bit of Python.'] },
      { role: 'ai', parts: ['Use ', ['stack', 'pandas and a Jupyter notebook'], '. ', ['decisions', 'Drop the 12 rows with missing sleep data'], ' and say so in your methods section.'] },
      { role: 'user', parts: ['My supervisor wants ', ['decisions', 'Spearman correlation, not Pearson'], '.'] },
      { role: 'ai', parts: ['Good, the data is skewed anyway. ', ['open', 'Still open: whether to split results by year group'], '.'] }
    ]
  },
  {
    id: 'shop',
    from: { name: 'Gemini', host: 'gemini.google.com' },
    to: { name: 'DeepSeek', host: 'chat.deepseek.com' },
    project: 'Bakery order form',
    messages: [
      { role: 'user', parts: ['I run a small bakery. I need ', ['goals', 'an order form for cakes, with pickup dates'], '.'] },
      { role: 'ai', parts: ['A ', ['stack', 'Google Form feeding a Google Sheet'], ' is enough. ', ['decisions', 'Block pickup dates less than two days away'], ' so you have time to bake.'] },
      { role: 'user', parts: ['Yes, and ', ['decisions', 'customers pay in the shop, not online'], '.'] },
      { role: 'ai', parts: ['Then the form only needs contact details. ', ['open', 'Still open: sending a reminder the day before pickup'], '.'] }
    ]
  }
];

const FIELDS = [
  ['goals', 'Goals'],
  ['stack', 'Tech stack'],
  ['decisions', 'Decisions'],
  ['open', 'Open questions']
];

const STEP_MS = 650;

// All highlighted parts of a sample, in reading order
function marksOf(sample) {
  return sample.messages.flatMap(m => m.parts.filter(p => Array.isArray(p)));
}

// The text ContextOS puts in the chat box (same layout as utils/capsule-format.js)
function injectedText(sample) {
  const marks = marksOf(sample);
  const pick = f => marks.filter(([field]) => field === f).map(([, t]) => t);
  const cap = t => t[0].toUpperCase() + t.slice(1);
  return [
    '## Context for this conversation',
    '',
    `**Project:** ${sample.project}`,
    '',
    '**Goals:**', ...pick('goals').map(t => `- ${cap(t)}`),
    '',
    `**Tech stack:** ${pick('stack').join(', ')}`,
    '',
    '**Previous decisions:**', ...pick('decisions').map(t => `- ${cap(t)}`),
    '',
    'Now continuing from this context:'
  ].join('\n');
}

function SiteBar({ site, label }) {
  return (
    <div className="flex items-center gap-2 px-4 h-10 border-b border-[var(--border)] text-[13px] text-[var(--text-muted)]">
      <span className="flex gap-1" aria-hidden="true">
        <span className="w-2 h-2 rounded-full bg-[var(--border)]" />
        <span className="w-2 h-2 rounded-full bg-[var(--border)]" />
        <span className="w-2 h-2 rounded-full bg-[var(--border)]" />
      </span>
      <span className="ml-2 truncate">{site.host}</span>
      <span className="ml-auto shrink-0">{label}</span>
    </div>
  );
}

export default function HeroDemo() {
  const reduce = useReducedMotion();
  const [sampleIndex, setSampleIndex] = useState(0);
  const [run, setRun] = useState(0);
  const sample = SAMPLES[sampleIndex];
  const marks = marksOf(sample);
  const total = marks.length + 1; // every highlight, then the inject
  const [played, setPlayed] = useState(0);
  // With reduced motion everything is shown at once
  const step = reduce ? total : played;

  const play = (index) => { setSampleIndex(index); setPlayed(0); setRun(r => r + 1); };

  useEffect(() => {
    if (reduce) return;
    const timers = Array.from({ length: total }, (_, i) =>
      setTimeout(() => setPlayed(i + 1), 900 + i * STEP_MS + (i === total - 1 ? 400 : 0)));
    return () => timers.forEach(clearTimeout);
  }, [sampleIndex, run, reduce, total]);

  const shown = Math.min(step, marks.length);
  const injected = step >= total;
  let markNo = 0;

  return (
    <div>
      <div className="grid gap-4 lg:gap-5 md:grid-cols-2 lg:grid-cols-[1.25fr_0.9fr_1fr] items-start">
        {/* The old chat */}
        <figure className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden">
          <SiteBar site={sample.from} label="Your long chat" />
          <div className="p-4 md:p-5 space-y-3 text-[15px] leading-[1.5]">
            {sample.messages.map((m, i) => (
              <p
                key={`${sample.id}-${i}`}
                className={m.role === 'user'
                  ? 'ml-8 rounded-xl rounded-br-sm bg-[var(--bg-hover)] px-3.5 py-2.5'
                  : 'mr-4 px-1'}
              >
                <span className="sr-only">{m.role === 'user' ? 'You: ' : `${sample.from.name}: `}</span>
                {m.parts.map((p, j) => {
                  if (!Array.isArray(p)) return <span key={j}>{p}</span>;
                  const lit = markNo++ < shown;
                  return (
                    <span
                      key={j}
                      className="mark transition-[background-size] duration-500 ease-out"
                      style={{ backgroundSize: lit ? '100% 78%' : '0% 78%', color: lit ? undefined : 'inherit' }}
                    >
                      {p[1]}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
        </figure>

        {/* The saved context */}
        <figure aria-label="Saved context" className="rounded-md border border-[var(--border)] bg-[var(--bg-card)] shadow-[0_1px_0_var(--border),0_12px_24px_-16px_rgba(0,0,0,0.3)] lg:mt-10">
          <div className="px-4 pt-3.5 pb-3 border-b border-dashed border-[var(--border)]">
            <span className="block text-[13px] text-[var(--text-muted)]">Saved context</span>
            <span className="block text-[17px] font-semibold leading-tight mt-0.5">{sample.project}</span>
          </div>
          <dl className="px-4 py-3 space-y-3 text-[14px] leading-snug min-h-[248px]">
            {FIELDS.map(([field, label]) => {
              const items = marks.slice(0, shown).filter(([f]) => f === field);
              return (
                <div key={field}>
                  <dt className="font-semibold text-[13px] text-[var(--text-muted)]">{label}</dt>
                  {items.length === 0
                    ? <dd className="h-4 mt-1 w-2/3 rounded bg-[var(--bg-hover)]" aria-hidden="true" />
                    : items.map(([, t]) => <dd key={t} className="mt-0.5">{t[0].toUpperCase() + t.slice(1)}</dd>)}
                </div>
              );
            })}
          </dl>
        </figure>

        {/* The new chat */}
        <figure className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden md:col-span-2 lg:col-span-1 lg:mt-20">
          <SiteBar site={sample.to} label="New chat" />
          <div className="p-4 md:p-5">
            <p className="text-[15px] text-[var(--text-muted)] mb-3">
              {injected ? 'Context added. Review it, then send.' : `What can I help with?`}
            </p>
            <div
              className={`rounded-xl border px-3.5 py-3 text-[13px] leading-[1.45] whitespace-pre-wrap transition-colors duration-500 ${injected ? 'border-[var(--accent)] text-[var(--text-main)]' : 'border-[var(--border)] text-[var(--text-muted)]'}`}
              style={{ minHeight: 120 }}
            >
              {injected ? injectedText(sample) : 'Message ' + sample.to.name}
            </div>
          </div>
        </figure>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-[15px]">
        <span className="text-[var(--text-muted)]">Try another chat:</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Example chats">
          {SAMPLES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={i === sampleIndex}
              onClick={() => play(i)}
              className={`h-9 px-3.5 rounded-full border transition-colors ${i === sampleIndex
                ? 'border-[var(--text-main)] bg-[var(--text-main)] text-[var(--bg)]'
                : 'border-[var(--border)] hover:border-[var(--border-focus)]'}`}
            >
              {s.project}
            </button>
          ))}
        </div>
        {!reduce && (
          <button
            type="button"
            onClick={() => play(sampleIndex)}
            className="inline-flex items-center gap-1.5 h-9 px-2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <RotateCcw className="w-4 h-4" /> Play again
          </button>
        )}
      </div>
      <p className="mt-3 text-[14px] text-[var(--text-muted)] max-w-2xl">
        An example. The extension picks these out with the AI model you choose, from the whole conversation, however long it is.
      </p>
    </div>
  );
}
