import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load.mjs';

// Just enough DOM for the structural fallback: one large scrollable
// container whose children are message blocks.
function fakeDocument(blocks) {
  const block = ({ text, className = '', hasUserChild = false }) => ({
    innerText: text,
    className,
    querySelector: (sel) => (hasUserChild && sel.includes('user') ? {} : null)
  });
  const container = {
    scrollHeight: 2000, clientHeight: 600,
    getBoundingClientRect: () => ({ width: 800, height: 600 }),
    children: blocks.map(block)
  };
  return { querySelectorAll: (sel) => (sel === 'div, main, section' ? [container] : []) };
}

const blocks = [
  { text: 'A first message long enough' },
  { text: 'Second block that is a reply', className: 'font-claude-message' },
  { text: 'Third block written by the user', hasUserChild: true },
  { text: 'Fourth block with no hints at all' }
];

test('shared fallback alternates roles by default', () => {
  const { ctx } = loadScripts(['utils/dom.js'], { document: fakeDocument(blocks) });
  assert.deepEqual([...ctx.extractAlternatingConversationFallback().map((m) => m.role)], ['user', 'assistant', 'user', 'assistant']);
});

test('Claude passes its own role detection to the shared fallback', () => {
  const { ctx } = loadScripts(['utils/dom.js', 'content/extractors/claude.js'], {
    document: fakeDocument([{ text: 'Reply shown first, by Claude', className: 'claude-turn' }, ...blocks.slice(2)])
  });
  const roles = [...ctx.extractAlternatingConversationFallback(ctx.detectClaudeRole).map((m) => m.role)];
  // class hint, descendant hint, then plain alternation by position (index 2 → user)
  assert.deepEqual(roles, ['assistant', 'user', 'user']);
});
