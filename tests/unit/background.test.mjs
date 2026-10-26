import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBackground, jsonResponse, chatResponse } from '../helpers/load.mjs';
import { createStorage } from '../helpers/chrome-stub.mjs';

async function setup(provider, config, fetch) {
  const bg = loadBackground({ fetch });
  await configureProvider(bg, provider, config);
  return bg;
}

export async function configureProvider(bg, provider, config) {
  await bg.storage.local.set({ contextos_active_provider: provider, contextos_provider_keys: { [provider]: config } });
}

test('normalizeCapsule coerces model output to the schema', () => {
  const bg = loadBackground();
  const n = bg.get(`normalizeCapsule(${JSON.stringify({
    projectName: 'null', goals: 'Build X', techStack: null,
    decisions: [{ what: 'A', why: 'B' }, '', 3],
    codeVault: [{ code: 'x=1', language: 'py' }, { code: '' }, 'junk'],
    id: 'evil', embedding: [1]
  })})`);
  assert.equal(n.projectName, null);
  assert.deepEqual(n.goals, ['Build X']);
  assert.deepEqual(n.techStack, []);
  assert.deepEqual(n.decisions, ['A - B', '3']);
  assert.equal(n.codeVault.length, 1);
  assert.ok(!('id' in n) && !('embedding' in n));
});

test('concurrent saves, deletes and renames do not lose data', async () => {
  const bg = await setup('anthropic', { apiKey: 'k' });
  const saves = await Promise.all([1, 2, 3, 4, 5].map((i) => bg.send({
    action: 'saveCapsule',
    capsule: { platform: 'claude', data: { projectName: 'P' + i, id: 'evil', goals: 'g' } }
  })));
  assert.ok(saves.every((r) => r.success));
  const caps = bg.storage.data.contextos_capsules;
  assert.equal(caps.length, 5);
  assert.equal(new Set(caps.map((c) => c.id)).size, 5);
  assert.ok(caps.every((c) => c.id !== 'evil' && Array.isArray(c.goals)));

  const [a, b] = caps;
  const [d, u] = await Promise.all([
    bg.send({ action: 'deleteCapsule', id: a.id }),
    bg.send({ action: 'updateCapsule', id: b.id, changes: { projectName: 'Renamed', id: 'x' } })
  ]);
  assert.ok(d.success && u.success);
  assert.equal(bg.storage.data.contextos_capsules.length, 4);
  assert.equal(bg.storage.data.contextos_capsules.find((c) => c.id === b.id).projectName, 'Renamed');
  assert.equal((await bg.send({ action: 'updateCapsule', id: 'nope', changes: {} })).success, false);
});

test('HTTP errors keep status and body detail', async () => {
  const bg = loadBackground();
  bg.setFetch(async () => jsonResponse('<html>Bad Gateway</html>', 502));
  let r = await bg.send({ action: 'verifyLLM', provider: 'openai', config: { apiKey: 'k' } });
  assert.match(r.error, /OpenAI error 502: <html>Bad Gateway/);

  bg.setFetch(async () => jsonResponse({ error: 'model not found' }, 400));
  r = await bg.send({ action: 'verifyLLM', provider: 'ollama', config: {} });
  assert.match(r.error, /Ollama error 400: model not found/);

  bg.setFetch(async () => jsonResponse({ candidates: [] }));
  r = await bg.send({ action: 'verifyLLM', provider: 'gemini', config: { apiKey: 'k' } });
  assert.match(r.error, /unexpected response shape/);

  bg.setFetch(async () => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; });
  r = await bg.send({ action: 'verifyLLM', provider: 'openai', config: { apiKey: 'k' } });
  assert.match(r.error, /timed out after 30s/);
});

test('provider requests: Gemini key in header, Azure URL normalization, no OpenRouter referer', async () => {
  const bg = loadBackground();
  const P = bg.raw('PROVIDERS');
  assert.equal(P.gemini.url({ apiKey: 'K' }, 'm'), 'https://generativelanguage.googleapis.com/v1beta/models/m:generateContent');
  assert.equal(P.gemini.headers({ apiKey: 'K' })['x-goog-api-key'], 'K');
  assert.equal(
    P.azure.url({ endpoint: 'https://x.openai.azure.com/openai/deployments/old/chat/completions?api-version=1', deployment: 'd' }),
    'https://x.openai.azure.com/openai/deployments/d/chat/completions?api-version=2024-10-21'
  );
  assert.ok(!('HTTP-Referer' in P.openrouter.headers({ apiKey: 'k' })));
});

test('Azure embeddings use the embedding deployment, and are skipped without one', async () => {
  const calls = [];
  const bg = await setup('azure', { apiKey: 'k', endpoint: 'https://x.openai.azure.com/', deployment: 'gpt-chat' }, async (url) => {
    calls.push(url);
    return jsonResponse({ data: [{ embedding: [0.1, 0.2] }] });
  });
  let r = await bg.send({ action: 'generateEmbedding', text: 'hi' });
  assert.equal(r.success, false);
  assert.equal(calls.length, 0);

  await configureProvider(bg, 'azure', { apiKey: 'k', endpoint: 'https://x.openai.azure.com/', deployment: 'gpt-chat', embeddingDeployment: 'emb' });
  r = await bg.send({ action: 'generateEmbedding', text: 'hi' });
  assert.equal(r.success, true);
  assert.equal(calls[0], 'https://x.openai.azure.com/openai/deployments/emb/embeddings?api-version=2024-10-21');
});

test('custom provider works without a key and output is normalized', async () => {
  const bg = await setup('custom', { endpoint: 'http://localhost:1234/v1' },
    async () => chatResponse('{"projectName":"X","goals":"one"}'));
  const r = await bg.send({ action: 'extractContext', messages: [{ role: 'user', content: 'hello' }], chatTitle: 't', mode: 'normal' });
  assert.ok(r.success, r.error);
  assert.deepEqual(r.data.goals, ['one']);
});

test('splitIntoChunks respects message boundaries and slices oversized messages', () => {
  const bg = loadBackground();
  const chunks = bg.get(`splitIntoChunks(${JSON.stringify([
    { role: 'user', content: 'a'.repeat(30) },
    { role: 'assistant', content: 'b'.repeat(30) },
    { role: 'user', content: 'c'.repeat(100) }
  ])}, 50)`);
  assert.ok(chunks.every((c) => c.length <= 50));
  assert.ok(chunks[0].startsWith('USER: aaa') && !chunks[0].includes('ASSISTANT'));
});

function chunkingFetch(calls, { failMerge = false } = {}) {
  return async (url, opts) => {
    const body = JSON.parse(opts.body);
    const system = body.messages[0].content;
    const user = body.messages[1].content;
    calls.push({ system, user });
    if (system.startsWith('You merge')) {
      if (failMerge) return jsonResponse({ error: { message: 'boom' } }, 500);
      return chatResponse('{"projectName":"Merged","goals":["g1","g2"],"summary":"whole"}');
    }
    const part = (user.match(/part (\d+) of/) || [, '1'])[1];
    return chatResponse(JSON.stringify({ projectName: part === '1' ? 'Alpha' : null, goals: ['Goal ' + part, 'shared goal'], summary: 'S' + part, tone: 'tone' + part }));
  };
}

const longChat = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: String(i).padEnd(10000, '.') }));
const isMerge = (c) => c.system.startsWith('You merge');

test('short and 100k-char chats go out as a single request', async () => {
  const calls = [];
  const bg = await setup('openai', { apiKey: 'k' }, chunkingFetch(calls));
  let r = await bg.send({ action: 'extractContext', messages: [{ role: 'user', content: 'hello world' }], chatTitle: 'T', mode: 'normal' });
  assert.ok(r.success && calls.length === 1 && !calls[0].user.includes('part '));
  calls.length = 0;
  r = await bg.send({ action: 'extractContext', messages: [{ role: 'user', content: 'x'.repeat(100000) }], chatTitle: 'T', mode: 'normal' });
  assert.ok(r.success && calls.length === 1 && calls[0].user.length > 100000);
});

test('long chats are extracted in parts and merged', async () => {
  const calls = [];
  const bg = await setup('openai', { apiKey: 'k' }, chunkingFetch(calls));
  const r = await bg.send({ action: 'extractContext', messages: longChat, chatTitle: 'T', mode: 'normal' });
  assert.ok(r.success, r.error);
  assert.equal(calls.filter((c) => !isMerge(c)).length, 3);
  assert.equal(calls.filter(isMerge).length, 1);
  assert.equal(r.data.projectName, 'Merged');
});

test('merge failure falls back to a local merge', async () => {
  const bg = await setup('openai', { apiKey: 'k' }, chunkingFetch([], { failMerge: true }));
  const r = await bg.send({ action: 'extractContext', messages: longChat, chatTitle: 'T', mode: 'normal' });
  assert.ok(r.success, r.error);
  assert.equal(r.data.projectName, 'Alpha');
  assert.deepEqual(r.data.goals, ['Goal 1', 'shared goal', 'Goal 2', 'Goal 3']);
  assert.equal(r.data.tone, 'tone3');
});

test('small-context providers cap at 6 parts, keeping the first and latest', async () => {
  const calls = [];
  const bg = await setup('ollama', {}, chunkingFetch(calls));
  await bg.send({ action: 'extractContext', messages: longChat, chatTitle: 'T', mode: 'normal' });
  const parts = calls.filter((c) => !isMerge(c));
  assert.equal(parts.length, 6);
  assert.ok(parts[0].user.includes('USER: 0.'));
  assert.ok(parts.some((c) => c.user.includes('ASSISTANT: 29.')));
});

test('storage stub sanity: delayed async callbacks', async () => {
  const s = createStorage({ a: 1 });
  const got = await s.local.get('a');
  assert.deepEqual(got, { a: 1 });
});
