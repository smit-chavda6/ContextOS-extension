import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadContentScripts, jsonResponse } from '../helpers/load.mjs';

const ID = '11111111-2222-3333-4444-555555555555';
const DOM = [{ role: 'user', content: 'dom message one' }, { role: 'assistant', content: 'dom message two' }];

function routeFetch(routes, log = []) {
  return async (url, opts) => {
    log.push({ url, opts });
    const handler = routes[new URL(url).pathname];
    return handler ? jsonResponse(handler(opts)) : jsonResponse('nf', 404);
  };
}

const asText = (messages) => messages.map((m) => `${m.role}:${m.content}`);

test('Claude: follows the current branch and reads text blocks', async () => {
  const log = [];
  const cs = loadContentScripts({
    href: `https://claude.ai/chat/${ID}`,
    cookie: 'foo=1; lastActiveOrg=org-9',
    domMessages: DOM,
    fetch: routeFetch({
      [`/api/organizations/org-9/chat_conversations/${ID}`]: () => ({
        current_leaf_message_uuid: 'm4',
        chat_messages: [
          { uuid: 'm1', parent_message_uuid: '00000000-0000-4000-8000-000000000000', sender: 'human', content: [{ type: 'text', text: 'Build a CLI' }] },
          { uuid: 'm2', parent_message_uuid: 'm1', sender: 'assistant', content: [{ type: 'thinking', thinking: 'hmm' }, { type: 'text', text: 'Sure.' }] },
          { uuid: 'm3-old', parent_message_uuid: 'm2', sender: 'human', text: 'ABANDONED EDIT' },
          { uuid: 'm3', parent_message_uuid: 'm2', sender: 'human', text: 'Use Rust' },
          { uuid: 'm4', parent_message_uuid: 'm3', sender: 'assistant', content: [{ type: 'text', text: 'OK, Rust.' }] }
        ]
      })
    }, log)
  });
  const result = await cs.send({ action: 'extractChat' });
  assert.equal(result.source, 'api');
  assert.deepEqual(asText(result.messages), ['user:Build a CLI', 'assistant:Sure.', 'user:Use Rust', 'assistant:OK, Rust.']);
  assert.equal(log[0].opts.credentials, 'include');
  assert.equal(result.chatTitle, 'My Chat');
});

test('ChatGPT: current_node branch, drops system/tool/hidden messages', async () => {
  const cs = loadContentScripts({
    href: `https://chatgpt.com/g/g-p-abc/c/${ID}`,
    domMessages: DOM,
    fetch: routeFetch({
      '/api/auth/session': () => ({ accessToken: 'tok' }),
      [`/backend-api/conversation/${ID}`]: (opts) => {
        assert.equal(opts.headers.Authorization, 'Bearer tok');
        return {
          current_node: 'n5',
          mapping: {
            root: { parent: null, message: null },
            n0: { parent: 'root', message: { author: { role: 'system' }, content: { content_type: 'text', parts: ['sys'] } } },
            n1: { parent: 'n0', message: { author: { role: 'user' }, content: { content_type: 'text', parts: ['Plan a trip'] } } },
            n2: { parent: 'n1', message: { author: { role: 'assistant' }, recipient: 'web', content: { content_type: 'code', text: 'search()' } } },
            n3: { parent: 'n2', message: { author: { role: 'assistant' }, recipient: 'all', metadata: { is_visually_hidden_from_conversation: true }, content: { content_type: 'text', parts: ['hidden'] } } },
            n4: { parent: 'n3', message: { author: { role: 'assistant' }, recipient: 'all', content: { content_type: 'multimodal_text', parts: [{ asset: 1 }, 'Here is a plan'] } } },
            'n4-alt': { parent: 'n3', message: { author: { role: 'assistant' }, content: { content_type: 'text', parts: ['OTHER BRANCH'] } } },
            n5: { parent: 'n4', message: { author: { role: 'user' }, content: { content_type: 'text', parts: ['Thanks'] } } }
          }
        };
      }
    })
  });
  const result = await cs.send({ action: 'extractChat' });
  assert.equal(result.source, 'api');
  assert.deepEqual(asText(result.messages), ['user:Plan a trip', 'assistant:Here is a plan', 'user:Thanks']);
});

test('API failure falls back to the DOM', async () => {
  const cs = loadContentScripts({ href: `https://chatgpt.com/c/${ID}`, domMessages: DOM, fetch: routeFetch({}) });
  const result = await cs.send({ action: 'extractChat' });
  assert.equal(result.source, 'dom');
  assert.equal(result.messages.length, 2);
});

test('Gemini has no API extractor: DOM only, no requests', async () => {
  const log = [];
  const cs = loadContentScripts({ href: 'https://gemini.google.com/app/abc', domMessages: DOM, fetch: routeFetch({}, log) });
  const result = await cs.send({ action: 'extractChat' });
  assert.equal(result.messages.length, 2);
  assert.equal(log.length, 0);
});
