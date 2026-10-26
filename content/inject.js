// Writing text into each platform's chat input.

function isVisible(el) {
  return !!el && el.offsetParent !== null && el.getBoundingClientRect().height > 0;
}

// The visible chat input for the current platform, or a generic fallback
// (first visible contenteditable or textarea) if the site changed its markup.
function getEditorElement() {
  const platform = detectPlatform();
  const known = {
    claude: '[contenteditable="true"][data-testid="chat-input"], div.ProseMirror[contenteditable="true"]',
    chatgpt: '#prompt-textarea[contenteditable="true"], div.ProseMirror[contenteditable="true"], #prompt-textarea',
    gemini: '.ql-editor',
    deepseek: 'textarea'
  }[platform];
  if (known) {
    // A site can keep hidden fallback inputs around; use the one on screen
    const matches = [...document.querySelectorAll(known)];
    const editor = matches.find(isVisible) || matches[0];
    if (editor) return editor;
  }
  if (!platform) return null;
  return [...document.querySelectorAll('[contenteditable="true"], textarea')].find(isVisible) || null;
}

function editorText(editor) {
  return editor.value ?? editor.textContent ?? '';
}

// Caret at the start or end of the editor's first/last text block (not
// between blocks at the root, where rich editors may reject typed input).
function setCaret(editor, atStart) {
  let node = editor;
  while (true) {
    const child = atStart ? node.firstElementChild : node.lastElementChild;
    if (!child || child.tagName === 'BR' || child.isContentEditable === false) break;
    node = child;
  }
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(atStart);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

const wait = (ms) => new Promise(r => setTimeout(r, ms));

// Text compared without whitespace or markdown markers: editors turn line
// breaks into blocks and may turn "## " / "- " / "**" into formatting.
function contentChars(text) {
  return text.replace(/[\s#*_`>|-]/g, '');
}

const insertStrategies = {
  // One genuine edit (single undo step); most editors accept it
  async typed(editor, text) {
    setCaret(editor, true);
    document.execCommand('insertText', false, text);
  },
  // Editors parse a paste in one transaction
  async paste(editor, text) {
    setCaret(editor, true);
    const data = new DataTransfer();
    data.setData('text/plain', text);
    editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  },
  // Line by line, like typing; for editors that reject one large insert
  // (can trigger markdown auto-formatting, so it comes after paste)
  async lines(editor, text) {
    setCaret(editor, true);
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      if (line) document.execCommand('insertText', false, line);
      if (i < lines.length - 1) document.execCommand('insertParagraph');
    });
  },
  // Last resort for simple contenteditables; ProseMirror always reverts it
  async raw(editor, text) {
    editor.textContent = text + editor.textContent;
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }
};

async function insertIntoEditor(editor, text) {
  if (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT') {
    const proto = editor.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(editor, text + editor.value);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.focus();
    editor.setSelectionRange(editor.value.length, editor.value.length);
    return { ok: true, method: 'textarea' };
  }

  const started = performance.now();
  const before = contentChars(editorText(editor)).length;
  const expected = contentChars(text).length;
  const added = () => contentChars(editorText(editor)).length - before;
  const kept = () => added() >= expected * 0.85;

  // ProseMirror (Claude, ChatGPT) syncs a change into its model shortly
  // after it happens and silently undoes changes it rejects, so a success
  // there is confirmed once more after a short pause. Other editors are
  // checked immediately.
  const proseMirror = editor.classList.contains('ProseMirror');
  const names = proseMirror ? ['typed', 'paste', 'lines'] : ['typed', 'paste', 'lines', 'raw'];
  const tried = [];
  editor.focus();

  for (const name of names) {
    try {
      await insertStrategies[name](editor, text);
    } catch (e) {
      // try the next one
    }
    if (!kept()) await wait(40); // some editors apply input asynchronously
    if (kept() && proseMirror) await wait(80);

    if (kept()) {
      tried.push(`${name}: kept`);
      setCaret(editor, false);
      console.info(`[ContextOS] inject: ${tried.join(' → ')} (${Math.round(performance.now() - started)}ms)`);
      return { ok: true, method: name };
    }
    // Part of the text went in: stop rather than add a second copy on top
    if (added() > expected * 0.05) {
      tried.push(`${name}: partial (${added()}/${expected})`);
      console.warn('[ContextOS] inject:', tried.join(' → '));
      return { ok: false, partial: true };
    }
    tried.push(`${name}: not kept`);
  }
  console.warn('[ContextOS] inject:', tried.join(' → '));
  return { ok: false };
}

async function injectText(text) {
  if (!detectPlatform()) return { success: false, error: 'Unsupported platform' };
  const editor = getEditorElement();
  if (!editor) return { success: false, error: 'Could not find the chat input on this page' };
  const result = await insertIntoEditor(editor, text);
  if (result.ok) return { success: true };
  return {
    success: false,
    error: result.partial
      ? 'Only part of the context was added. Clear the chat box and try again.'
      : 'The chat input did not accept the text. Click into the chat box and try again.'
  };
}
