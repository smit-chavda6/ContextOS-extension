import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBackground, loadScripts, configureProvider } from '../helpers/load.mjs';
import { createStorage } from '../helpers/chrome-stub.mjs';

async function setup(capsules = []) {
  const bg = loadBackground({ storage: createStorage({ contextos_capsules: capsules }) });
  await configureProvider(bg, 'anthropic', { apiKey: 'k' }); // no embeddings
  return bg;
}

test('re-extract with replaceId updates in place and keeps history', async () => {
  const bg = await setup();
  const first = await bg.send({ action: 'saveCapsule', capsule: { platform: 'claude', sourceUrl: 'https://claude.ai/chat/1', data: { projectName: 'V1', goals: ['a'] } } });
  const id = first.capsule.id;

  for (const v of ['V2', 'V3']) {
    const r = await bg.send({ action: 'saveCapsule', capsule: { platform: 'claude', sourceUrl: 'https://claude.ai/chat/1', replaceId: id, data: { projectName: v, goals: [v] } } });
    assert.ok(r.success && r.updated);
  }
  const caps = bg.storage.data.contextos_capsules;
  assert.equal(caps.length, 1);
  assert.equal(caps[0].id, id);
  assert.equal(caps[0].projectName, 'V3');
  assert.deepEqual(caps[0].history.map((h) => h.projectName), ['V2', 'V1']);
  assert.ok(caps[0].history.every((h) => !('history' in h) && !('id' in h)));
  assert.ok(caps[0].updatedAt >= caps[0].createdAt);
});

test('history is capped at 5 versions', async () => {
  const bg = await setup();
  const { capsule } = await bg.send({ action: 'saveCapsule', capsule: { platform: 'claude', data: { projectName: 'v0' } } });
  for (let i = 1; i <= 8; i++) {
    await bg.send({ action: 'saveCapsule', capsule: { platform: 'claude', replaceId: capsule.id, data: { projectName: 'v' + i } } });
  }
  const [c] = bg.storage.data.contextos_capsules;
  assert.equal(c.history.length, 5);
  assert.equal(c.history[0].projectName, 'v7');
});

test('unknown replaceId falls back to saving a new capsule', async () => {
  const bg = await setup();
  const r = await bg.send({ action: 'saveCapsule', capsule: { platform: 'claude', replaceId: 'gone', data: { projectName: 'X' } } });
  assert.ok(r.success && !r.updated);
  assert.equal(bg.storage.data.contextos_capsules.length, 1);
});

test('non-http source URLs are dropped', async () => {
  const bg = await setup();
  await bg.send({ action: 'saveCapsule', capsule: { platform: 'claude', sourceUrl: 'javascript:alert(1)', data: { projectName: 'X' } } });
  assert.equal(bg.storage.data.contextos_capsules[0].sourceUrl, '');
});

test('import validates, dedupes and re-ids clashes', async () => {
  const existing = { id: 'keep', createdAt: 1, updatedAt: 1, platform: 'claude', projectName: 'Same', goals: ['g'], techStack: [], constraints: [], decisions: [], avoidList: [], openQuestions: [], codeVault: [], summary: null, tone: null, deadline: null, sourceUrl: '' };
  const bg = await setup([existing]);
  const library = {
    format: 'contextos-library',
    capsules: [
      { ...existing },                                        // identical → skipped
      { ...existing, projectName: 'Changed' },                // same id, different → new id
      { id: 'fresh', projectName: 'Fresh', goals: 'one', sourceUrl: 'javascript:void(0)', createdAt: 5, embedding: [1] },
      'garbage',
      { projectName: null }
    ]
  };
  const r = await bg.send({ action: 'importCapsules', library });
  assert.ok(r.success, r.error);
  assert.equal(r.imported, 3);
  assert.equal(r.skipped, 2);

  const caps = bg.storage.data.contextos_capsules;
  assert.equal(caps.length, 4);
  const changed = caps.find((c) => c.projectName === 'Changed');
  assert.notEqual(changed.id, 'keep');
  const fresh = caps.find((c) => c.id === 'fresh');
  assert.deepEqual(fresh.goals, ['one']);
  assert.equal(fresh.sourceUrl, '');
  assert.equal(fresh.createdAt, 5);
  assert.ok(!('embedding' in fresh));
  assert.ok(caps.some((c) => c.projectName === 'Unnamed project'));
});

test('import rejects files that are not a library', async () => {
  const bg = await setup();
  const r = await bg.send({ action: 'importCapsules', library: { hello: 'world' } });
  assert.equal(r.success, false);
  assert.match(r.error, /Not a ContextOS library/);
  assert.equal((bg.storage.data.contextos_capsules || []).length, 0);
});

// ── utils/capsule-format.js ──
const fmt = loadScripts(['utils/capsule-format.js']);
const capsule = {
  projectName: 'P', summary: 'Sum', goals: ['G'], techStack: ['A', 'B'], constraints: ['C'], decisions: ['D'],
  avoidList: ['X'], openQuestions: ['Q?'], tone: 'terse', deadline: 'Friday',
  codeVault: [{ filename: 'a.js', language: 'js', code: 'x()' }]
};

test('default sections match the original inject format', () => {
  const text = fmt.ctx.formatCapsuleForInject(capsule);
  for (const part of ['**Project:** P', '**Goals:**', '- G', '**Tech stack:** A, B', '**Constraints:**', '**Previous decisions:**', '**Never suggest or use:**', '**Tone:** terse', '**Code Vault (Reference):**', 'Now continuing from this context:']) {
    assert.ok(text.includes(part), part);
  }
  for (const part of ['Summary', 'Open questions', 'Deadline']) assert.ok(!text.includes(part), part);
});

test('section selection controls the output; project is always included', () => {
  const text = fmt.ctx.formatCapsuleForInject(capsule, ['summary', 'openQuestions']);
  assert.ok(text.includes('**Project:** P') && text.includes('**Summary:** Sum') && text.includes('- Q?'));
  assert.ok(!text.includes('Goals') && !text.includes('Code Vault'));
});

test('findCapsuleForUrl ignores query string, hash and trailing slash', () => {
  const caps = [{ id: '1', sourceUrl: 'https://claude.ai/chat/abc' }, { id: '2', sourceUrl: '' }];
  assert.equal(fmt.ctx.findCapsuleForUrl(caps, 'https://claude.ai/chat/abc/?x=1#y').id, '1');
  assert.equal(fmt.ctx.findCapsuleForUrl(caps, 'https://claude.ai/chat/other'), null);
  assert.equal(fmt.ctx.findCapsuleForUrl(caps, ''), null);
});

test('formatUsage', () => {
  assert.equal(fmt.ctx.formatUsage({ inputTokens: 1200, outputTokens: 30, requests: 1 }), '1,200 in / 30 out tokens');
  assert.equal(fmt.ctx.formatUsage({ inputTokens: 5, outputTokens: 1, requests: 3 }), '5 in / 1 out tokens · 3 requests');
  assert.equal(fmt.ctx.formatUsage({ inputTokens: 0, outputTokens: 0 }), '');
  assert.equal(fmt.ctx.formatUsage(undefined), '');
});

test('estimateTokens is roughly proportional to text length', () => {
  assert.equal(fmt.ctx.estimateTokens(''), 0);
  const short = fmt.ctx.estimateTokens('hello world');
  const long = fmt.ctx.estimateTokens('hello world '.repeat(100));
  assert.ok(short > 0 && long > short * 50);
});

test('sample library fixture imports cleanly', async () => {
  const { readFileSync } = await import('fs');
  const library = JSON.parse(readFileSync(new URL('../fixtures/sample-library.json', import.meta.url), 'utf8'));
  const bg = await setup();
  const r = await bg.send({ action: 'importCapsules', library });
  assert.ok(r.success, r.error);
  assert.equal(r.imported, 3);
  assert.equal(r.skipped, 0);
});
