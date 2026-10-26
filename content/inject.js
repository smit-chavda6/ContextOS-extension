// Writing text into each platform's chat input.

// Claude (ProseMirror), ChatGPT, and Gemini (Quill) all wrap their input
// box in a framework-controlled rich-text editor with its own internal
// document model. Overwriting .innerText directly and firing a synthetic
// Event('input') doesn't reliably reach that internal model — these
// editors listen for real edit-command events. execCommand('insertText')
// dispatches genuine beforeinput/input events that the editor is built to
// intercept and sync from, so it's tried first; the raw overwrite is kept
// as an automatic fallback if execCommand is unavailable or fails.
function insertTextIntoContentEditable(editor, text) {
  editor.focus();

  // Collapse the caret to the start so the inserted text lands before
  // whatever the user already typed (matching the previous "text +
  // existing" prepend behavior).
  const startRange = document.createRange();
  startRange.selectNodeContents(editor);
  startRange.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(startRange);

  let inserted = false;
  try {
    inserted = document.execCommand('insertText', false, text);
  } catch (e) {
    inserted = false;
  }

  if (!inserted) {
    const existing = editor.innerText;
    editor.innerText = text + existing;
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Leave the caret at the end so the user can keep typing after the
  // injected context instead of in the middle of it.
  const endRange = document.createRange();
  endRange.selectNodeContents(editor);
  endRange.collapse(false);
  const endSel = window.getSelection();
  endSel.removeAllRanges();
  endSel.addRange(endRange);
}

function injectClaude(text) {
  const editor = document.querySelector('[contenteditable="true"][data-testid="chat-input"]')
    || document.querySelector('.ProseMirror')
    || document.querySelector('[contenteditable="true"]');
  if (!editor) return { success: false, error: 'Could not find Claude input' };
  insertTextIntoContentEditable(editor, text);
  return { success: true };
}

function injectChatGPT(text) {
  const editor = document.querySelector('#prompt-textarea')
    || document.querySelector('[contenteditable="true"]');
  if (!editor) return { success: false, error: 'Could not find ChatGPT input' };
  insertTextIntoContentEditable(editor, text);
  return { success: true };
}

function injectGemini(text) {
  const editor = document.querySelector('.ql-editor')
    || document.querySelector('[contenteditable="true"]');
  if (!editor) return { success: false, error: 'Could not find Gemini input' };
  insertTextIntoContentEditable(editor, text);
  return { success: true };
}

function injectDeepSeek(text) {
  const textarea = document.querySelector('textarea');
  if (!textarea) return { success: false, error: 'Could not find DeepSeek input' };
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype, 'value'
  ).set;
  nativeInputValueSetter.call(textarea, text + textarea.value);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  return { success: true };
}

function injectText(text) {
  const platform = detectPlatform();
  if (platform === 'claude') return injectClaude(text);
  if (platform === 'chatgpt') return injectChatGPT(text);
  if (platform === 'gemini') return injectGemini(text);
  if (platform === 'deepseek') return injectDeepSeek(text);
  return { success: false, error: 'Unsupported platform' };
}

function getEditorElement() {
  const platform = detectPlatform();
  if (platform === 'claude') return document.querySelector('[contenteditable="true"][data-testid="chat-input"]') || document.querySelector('.ProseMirror');
  if (platform === 'chatgpt') return document.querySelector('#prompt-textarea');
  if (platform === 'gemini') return document.querySelector('.ql-editor');
  if (platform === 'deepseek') return document.querySelector('textarea');
  return null;
}
