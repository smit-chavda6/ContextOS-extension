// Writing text into each platform's chat input.

// The visible chat input for the current platform, or a generic fallback
// (first visible contenteditable or textarea) if the site changed its markup.
function getEditorElement() {
  const platform = detectPlatform();
  const known = {
    claude: '[contenteditable="true"][data-testid="chat-input"], div.ProseMirror[contenteditable="true"]',
    chatgpt: '#prompt-textarea',
    gemini: '.ql-editor',
    deepseek: 'textarea'
  }[platform];
  const editor = known && document.querySelector(known);
  if (editor) return editor;
  if (!platform) return null;
  const visible = (el) => el.offsetParent !== null && el.getBoundingClientRect().height > 0;
  return [...document.querySelectorAll('[contenteditable="true"], textarea')].find(visible) || null;
}

function editorTextLength(editor) {
  return (editor.value ?? editor.textContent ?? '').length;
}

function setCaret(editor, atStart) {
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(atStart);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

// Claude and ChatGPT (ProseMirror) and Gemini (Quill) keep their own
// document model, so the text has to arrive through events the editor
// handles; writing to the DOM directly gets reverted or ignored. Each
// strategy is checked by whether the editor's text actually grew, and the
// next one is tried only if it didn't:
//   1. execCommand('insertText') — a genuine edit, one undo step
//   2. a synthetic paste — editors parse it in one transaction
//   3. raw DOM write + input event — last resort
// The context goes before any draft the user already typed.
function insertIntoEditor(editor, text) {
  if (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT') {
    const proto = editor.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(editor, text + editor.value);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.focus();
    editor.setSelectionRange(editor.value.length, editor.value.length);
    return true;
  }

  const before = editorTextLength(editor);
  // Line breaks become block boundaries, so compare against the text
  // without them
  const expected = text.replace(/\n/g, '').length;
  const landed = () => editorTextLength(editor) - before >= expected * 0.9;

  editor.focus();
  setCaret(editor, true);
  try {
    document.execCommand('insertText', false, text);
  } catch (e) {
    // fall through to the next strategy
  }

  if (!landed()) {
    setCaret(editor, true);
    const data = new DataTransfer();
    data.setData('text/plain', text);
    editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }

  if (!landed()) {
    editor.textContent = text + editor.textContent;
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Leave the caret at the end so the user can keep typing after the context
  setCaret(editor, false);
  return landed();
}

function injectText(text) {
  if (!detectPlatform()) return { success: false, error: 'Unsupported platform' };
  const editor = getEditorElement();
  if (!editor) return { success: false, error: 'Could not find the chat input on this page' };
  return insertIntoEditor(editor, text)
    ? { success: true }
    : { success: false, error: 'The chat input did not accept the text. Try clicking into the chat box first.' };
}
