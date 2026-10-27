import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBackground, jsonResponse, chatResponse, configureProvider } from '../helpers/load.mjs';

const CHAT = [{ role: 'user', content: 'hello there' }];

test('model rejecting temperature: retried once without it, then remembered', async () => {
  const bodies = [];
  const bg = loadBackground({
    fetch: async (url, opts) => {
      const body = JSON.parse(opts.body);
      bodies.push(body);
      if ('temperature' in body) {
        return jsonResponse({ error: { message: "Unsupported parameter: 'temperature' is not supported with this model." } }, 400);
      }
      return chatResponse('{"projectName":"R"}');
    }
  });
  await configureProvider(bg, 'openai', { apiKey: 'k', model: 'o4-mini' });

  let r = await bg.send({ action: 'extractContext', messages: CHAT, chatTitle: '', mode: 'normal' });
  assert.ok(r.success, r.error);
  assert.equal(bodies.length, 2);
  assert.ok('temperature' in bodies[0] && !('temperature' in bodies[1]));
  assert.equal(bodies[1].response_format.type, 'json_object'); // other params kept

  bodies.length = 0;
  r = await bg.send({ action: 'extractContext', messages: CHAT, chatTitle: '', mode: 'normal' });
  assert.ok(r.success);
  assert.equal(bodies.length, 1, 'second call skips temperature up front');
  assert.ok(!('temperature' in bodies[0]));
});

test('other 400 errors are not retried', async () => {
  let calls = 0;
  const bg = loadBackground({ fetch: async () => { calls++; return jsonResponse({ error: { message: 'Invalid API key' } }, 400); } });
  await configureProvider(bg, 'openai', { apiKey: 'k' });
  const r = await bg.send({ action: 'extractContext', messages: CHAT, chatTitle: '', mode: 'normal' });
  assert.equal(r.success, false);
  assert.match(r.error, /Invalid API key/);
  assert.equal(calls, 1);
});

test('readUsage understands OpenAI, Anthropic and Gemini shapes', () => {
  const bg = loadBackground();
  assert.deepEqual(bg.get(`readUsage({ usage: { prompt_tokens: 7, completion_tokens: 3 } })`), { inputTokens: 7, outputTokens: 3 });
  assert.deepEqual(bg.get(`readUsage({ usage: { input_tokens: 11, output_tokens: 4 } })`), { inputTokens: 11, outputTokens: 4 });
  assert.deepEqual(bg.get(`readUsage({ usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 6 } })`), { inputTokens: 20, outputTokens: 6 });
  assert.deepEqual(bg.get(`readUsage({})`), { inputTokens: 0, outputTokens: 0 });
});

test('extraction reports usage summed across part and merge requests', async () => {
  const bg = loadBackground({
    fetch: async (url, opts) => {
      const system = JSON.parse(opts.body).messages[0].content;
      return chatResponse(system.startsWith('You merge') ? '{"projectName":"M"}' : '{"projectName":"P"}', { prompt_tokens: 100, completion_tokens: 10 });
    }
  });
  await configureProvider(bg, 'openai', { apiKey: 'k' });
  const longChat = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(10000) }));
  const r = await bg.send({ action: 'extractContext', messages: longChat, chatTitle: '', mode: 'normal' });
  assert.ok(r.success, r.error);
  assert.deepEqual(r.usage, { inputTokens: 400, outputTokens: 40, requests: 4 }); // 3 parts + merge
});

test('failures no longer raise OS notifications', async () => {
  const bg = loadBackground({ fetch: async () => jsonResponse({ error: { message: 'nope' } }, 401) });
  bg.ctx.chrome.notifications = { create() { throw new Error('should not notify'); } };
  const r = await bg.send({ action: 'verifyLLM', provider: 'openai', config: { apiKey: 'k' } });
  assert.equal(r.success, false);
});

test('verify succeeds when a thinking model returns no text within the tiny budget', async () => {
  const bg = loadBackground({
    // Gemini 2.5+ shape when maxOutputTokens is used up by thinking
    fetch: async () => jsonResponse({ candidates: [{ finishReason: 'MAX_TOKENS', content: { role: 'model' } }], usageMetadata: { promptTokenCount: 3 } })
  });
  const r = await bg.send({ action: 'verifyLLM', provider: 'gemini', config: { apiKey: 'k' } });
  assert.equal(r.success, true, r.error);
});

test('verify still fails on a rejected key', async () => {
  const bg = loadBackground({ fetch: async () => jsonResponse({ error: { message: 'API key not valid' } }, 400) });
  const r = await bg.send({ action: 'verifyLLM', provider: 'gemini', config: { apiKey: 'bad' } });
  assert.equal(r.success, false);
  assert.match(r.error, /API key not valid/);
});

test('retired model IDs saved in settings call their replacement', async () => {
  const models = [];
  const bg = loadBackground({
    fetch: async (url, opts) => { models.push(JSON.parse(opts.body).model); return chatResponse('{"projectName":"R"}'); }
  });
  await configureProvider(bg, 'deepseek', { apiKey: 'k', model: 'deepseek-chat' });
  const r = await bg.send({ action: 'extractContext', messages: CHAT, chatTitle: '', mode: 'normal' });
  assert.ok(r.success, r.error);
  assert.deepEqual(models, ['deepseek-flash']);

  assert.equal(bg.get(`currentModel('openrouter', 'meta-llama/llama-3-8b-instruct:free')`), 'google/gemma-4-31b-it:free');
  assert.equal(bg.get(`currentModel('openai', 'gpt-4o-mini')`), 'gpt-4o-mini', 'deprecated but still served: left alone');
  assert.equal(bg.get(`currentModel('deepseek', undefined)`), undefined);
});
