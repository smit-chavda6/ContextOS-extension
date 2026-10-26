import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBackground, jsonResponse, configureProvider } from '../helpers/load.mjs';
import { createStorage } from '../helpers/chrome-stub.mjs';

const settle = () => new Promise((r) => setTimeout(r, 50));

test('legacy keys, draft and embeddings move out of chrome.storage.local', async () => {
  const storage = createStorage({
    contextos_active_provider: 'openai',
    contextos_provider_keys: { openai: { apiKey: 'sk-legacy' } },
    contextos_settings_draft: { provider: 'gemini', config: { apiKey: 'half' } },
    contextos_capsules: [
      { id: 'c1', projectName: 'One', embedding: [1, 0, 0] },
      { id: 'c2', projectName: 'Two' }
    ]
  });
  const bg = loadBackground({ storage });
  await bg.raw('storageReady');
  await settle();

  assert.ok(!('contextos_provider_keys' in storage.data));
  assert.ok(!('contextos_settings_draft' in storage.data));
  assert.ok(storage.data.contextos_capsules.every((c) => !('embedding' in c)));
  assert.deepEqual(bg.secure.get('provider_keys'), { openai: { apiKey: 'sk-legacy' } });
  assert.deepEqual(bg.secure.get('embedding:c1'), { model: null, vector: [1, 0, 0] });

  const settings = await bg.send({ action: 'getSettings' });
  assert.equal(settings.activeProvider, 'openai');
  assert.equal(settings.providerKeys.openai.apiKey, 'sk-legacy');
  assert.equal(settings.draft.provider, 'gemini');
});

test('settings messages: save clears the draft and activates the provider', async () => {
  const bg = loadBackground();
  await bg.send({ action: 'saveSettingsDraft', draft: { provider: 'anthropic', config: { apiKey: 'sk-ant-partial' } } });
  assert.equal((await bg.send({ action: 'getSettings' })).draft.provider, 'anthropic');

  const saved = await bg.send({ action: 'saveProviderConfig', provider: 'anthropic', config: { apiKey: 'sk-ant-full' } });
  assert.equal(saved.providerKeys.anthropic.apiKey, 'sk-ant-full');
  const settings = await bg.send({ action: 'getSettings' });
  assert.equal(settings.activeProvider, 'anthropic');
  assert.equal(settings.draft, null);
  // Keys never land in chrome.storage.local
  assert.ok(!JSON.stringify(bg.storage.data).includes('sk-ant'));
});

function embeddingFetch(vectorFor) {
  return async (url, opts) => {
    if (url.includes('/embeddings')) {
      const { input } = JSON.parse(opts.body);
      return jsonResponse({ data: [{ embedding: vectorFor(input) }] });
    }
    return jsonResponse({}, 500);
  };
}

test('saving stores the embedding with its model; deleting removes it', async () => {
  const bg = loadBackground({ fetch: embeddingFetch(() => [0.5, 0.5]) });
  await configureProvider(bg, 'openai', { apiKey: 'k' });
  const { capsule } = await bg.send({ action: 'saveCapsule', capsule: { platform: 'claude', data: { projectName: 'Vec', goals: ['x'] } } });
  assert.ok(!('embedding' in capsule));
  assert.deepEqual(bg.secure.get('embedding:' + capsule.id), { model: 'openai:text-embedding-3-small', vector: [0.5, 0.5] });

  await bg.send({ action: 'deleteCapsule', id: capsule.id });
  assert.equal(bg.secure.get('embedding:' + capsule.id), undefined);
});

async function seededSearch(provider, config, fetch) {
  const storage = createStorage({
    contextos_capsules: [
      { id: 'name', projectName: 'Kubernetes Migration', techStack: [], goals: [] },
      { id: 'body', projectName: 'Infra', summary: 'Moving services to kubernetes clusters', techStack: [], goals: [] },
      { id: 'semantic', projectName: 'Container Orchestration', techStack: [], goals: [] },
      { id: 'other-model', projectName: 'Unrelated', techStack: [], goals: [] },
      { id: 'legacy', projectName: 'Old Vectors', techStack: [], goals: [] },
      { id: 'miss', projectName: 'Cooking Blog', techStack: [], goals: [] }
    ]
  });
  const bg = loadBackground({ storage, fetch });
  await bg.raw('storageReady');
  await configureProvider(bg, provider, config);
  bg.secure.set('embedding:name', { model: 'openai:text-embedding-3-small', vector: [0, 1] });   // dissimilar
  bg.secure.set('embedding:semantic', { model: 'openai:text-embedding-3-small', vector: [1, 0] }); // similar
  bg.secure.set('embedding:other-model', { model: 'azure:emb', vector: [1, 0] });                 // wrong space
  bg.secure.set('embedding:legacy', { model: null, vector: [0.9, 0.1] });                          // same dims
  bg.secure.set('embedding:miss', { model: 'openai:text-embedding-3-small', vector: [0, 1] });
  return bg;
}

test('search: exact name match is never hidden by a low similarity score', async () => {
  const bg = await seededSearch('openai', { apiKey: 'k' }, embeddingFetch(() => [1, 0]));
  const { results, semantic } = await bg.send({ action: 'searchCapsules', query: 'kubernetes' });
  assert.equal(semantic, true);
  const ids = results.map((r) => r.id);
  assert.equal(ids[0], 'name');                 // keyword name match = 1
  assert.ok(ids.includes('body'));              // phrase in summary
  assert.ok(ids.includes('semantic'));          // cosine 1.0
  assert.ok(ids.includes('legacy'));            // legacy vector, same dimensions
  assert.ok(!ids.includes('other-model'));      // different embedding model ignored
  assert.ok(!ids.includes('miss'));
  assert.ok(results.every((r) => Number.isFinite(r.score)));
});

test('search: keyword-only when the provider has no embeddings', async () => {
  const bg = await seededSearch('anthropic', { apiKey: 'k' }, async () => { throw new Error('no network expected'); });
  const { results, semantic } = await bg.send({ action: 'searchCapsules', query: 'kubernetes migration' });
  assert.equal(semantic, false);
  assert.deepEqual(results.map((r) => r.id), ['name']);
});

test('search: multi-word query matches when all words appear', async () => {
  const bg = await seededSearch('anthropic', { apiKey: 'k' });
  const { results } = await bg.send({ action: 'searchCapsules', query: 'clusters services' });
  assert.deepEqual(results.map((r) => r.id), ['body']);
});
