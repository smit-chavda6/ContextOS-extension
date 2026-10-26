// Capsule formatting shared by the popup and the content scripts: the
// injected text, which sections it includes, and token estimates.

const INJECT_SECTIONS = [
  { id: 'summary', label: 'Summary', default: false },
  { id: 'goals', label: 'Goals', default: true },
  { id: 'techStack', label: 'Tech stack', default: true },
  { id: 'constraints', label: 'Constraints', default: true },
  { id: 'decisions', label: 'Decisions', default: true },
  { id: 'avoidList', label: 'Avoid list', default: true },
  { id: 'openQuestions', label: 'Open questions', default: false },
  { id: 'tone', label: 'Tone', default: true },
  { id: 'deadline', label: 'Deadline', default: false },
  { id: 'codeVault', label: 'Code vault', default: true }
];
const DEFAULT_INJECT_SECTIONS = INJECT_SECTIONS.filter(s => s.default).map(s => s.id);
const INJECT_SECTIONS_KEY = 'contextos_inject_sections';

// Chat identity for "same conversation" checks: query string and hash
// don't change which chat a URL points to.
function normalizeSourceUrl(url) {
  try {
    const u = new URL(url);
    return (u.origin + u.pathname).replace(/\/$/, '');
  } catch (_) {
    return url || '';
  }
}

function findCapsuleForUrl(capsules, url) {
  const target = normalizeSourceUrl(url);
  if (!target) return null;
  return capsules.find(c => c.sourceUrl && normalizeSourceUrl(c.sourceUrl) === target) || null;
}

async function getInjectSections() {
  const { [INJECT_SECTIONS_KEY]: saved } = await chrome.storage.local.get(INJECT_SECTIONS_KEY);
  return Array.isArray(saved) ? saved : DEFAULT_INJECT_SECTIONS;
}

function formatCapsuleForInject(capsule, sections = DEFAULT_INJECT_SECTIONS) {
  const include = new Set(sections);
  const lines = [];
  const bullets = (title, items) => {
    if (!items?.length) return;
    lines.push(`**${title}:**`);
    items.forEach(item => lines.push(`- ${item}`));
    lines.push('');
  };
  const field = (title, value) => {
    if (!value) return;
    lines.push(`**${title}:** ${value}`);
    lines.push('');
  };

  lines.push('## Context for this conversation');
  lines.push('');
  field('Project', capsule.projectName);
  if (include.has('summary')) field('Summary', capsule.summary);
  if (include.has('goals')) bullets('Goals', capsule.goals);
  if (include.has('techStack') && capsule.techStack?.length) field('Tech stack', capsule.techStack.join(', '));
  if (include.has('constraints')) bullets('Constraints', capsule.constraints);
  if (include.has('decisions')) bullets('Previous decisions', capsule.decisions);
  if (include.has('avoidList')) bullets('Never suggest or use', capsule.avoidList);
  if (include.has('openQuestions')) bullets('Open questions', capsule.openQuestions);
  if (include.has('tone')) field('Tone', capsule.tone);
  if (include.has('deadline')) field('Deadline', capsule.deadline);
  if (include.has('codeVault') && capsule.codeVault?.length) {
    lines.push('**Code Vault (Reference):**');
    capsule.codeVault.forEach(cv => {
      lines.push(`\n_${cv.filename || 'Snippet'} (${cv.language})_`);
      lines.push('```' + (cv.language || ''));
      lines.push(cv.code);
      lines.push('```');
    });
    lines.push('');
  }
  lines.push('---');
  lines.push('');
  lines.push('Now continuing from this context:');
  lines.push('');
  return lines.join('\n');
}

// Rough cl100k-style token estimate (no tokenizer bundled); used for the
// on-page gauges and the inject preview, never for billing.
function estimateTokens(text) {
  if (!text) return 0;

  // Standard CL100K splitting regex matching words, numbers, unicode, punctuation, spaces
  const regex = /'s|'t|'re|'ve|'m|'ll|'d|[a-zA-Z0-9]+|[\u0080-\uFFFF]+|[^\s\w\u0080-\uFFFF]+|\s+/g;
  const matches = text.match(regex);
  if (!matches) return 0;

  let count = 0;
  for (const match of matches) {
    if (match.trim().length === 0) {
      count += Math.ceil(match.length / 4);
    } else if (/^[a-zA-Z]+$/.test(match)) {
      const len = match.length;
      if (len <= 4) {
        count += 1;
      } else {
        count += Math.ceil(len / 3.8);
      }
    } else if (/^[0-9]+$/.test(match)) {
      count += Math.ceil(match.length / 3);
    } else if (/^[\u0080-\uFFFF]+$/.test(match)) {
      count += Math.ceil(match.length * 1.5);
    } else {
      const len = match.length;
      if (len <= 2) {
        count += 1;
      } else {
        count += Math.ceil(len / 1.5);
      }
    }
  }
  return count;
}

// "1,200 in / 300 out tokens · 3 requests" from an extraction's usage
function formatUsage(usage) {
  if (!usage || !(usage.inputTokens || usage.outputTokens)) return '';
  const requests = usage.requests > 1 ? ` · ${usage.requests} requests` : '';
  return `${usage.inputTokens.toLocaleString()} in / ${usage.outputTokens.toLocaleString()} out tokens${requests}`;
}
