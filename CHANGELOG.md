# Changelog

## Unreleased

### Changed
- **New default models.** OpenAI: `gpt-6-luna` (OpenAI is removing `gpt-4o-mini` on January 14, 2027). DeepSeek: `deepseek-flash` (`deepseek-chat` was discontinued). OpenRouter: `google/gemma-4-31b-it:free` (the Llama 3 8B free model was removed).
- Saved settings that still use `deepseek-chat` or the removed OpenRouter model now call the replacement automatically.

## 0.3.0

### New
- **Full chat history on Claude and ChatGPT.** Extraction reads the conversation from the site's own data (the whole history, only the branch you are on) and falls back to the page if that fails.
- **Long chats.** Conversations too long for one request are processed in parts and merged into one context.
- **Update with version history.** Re-extracting a saved chat offers "Update" (keeps the last 5 versions) or "Save as new".
- **Choose what to inject.** Pick the sections to include, with a live token estimate; the choice is remembered.
- **Library export and import** as a JSON file.
- **Better search.** Keyword matches always show; with OpenAI or Azure embeddings, related contexts are found by meaning too.
- **Token usage** shown after each extraction.
- **Floating button:** hide it per site, move it left or right, close it with Esc, screen reader support; inject progress on the clicked item.
- **Popup:** progress for extraction (step and elapsed time, Cancel) and for inject; confirmation before deleting; "Open Library" after saving.
- Gemini, OpenAI, Anthropic, DeepSeek, OpenRouter, Perplexity, Azure OpenAI, Ollama and any OpenAI-compatible API.

### Fixed
- Inject on ChatGPT went into the hidden "new chat" box; it now targets the chat box on screen.
- Inject could report success while the chat box stayed empty, or report a partial insert for text with hyphens or code; it now checks the text really landed.
- Pages could slow down or freeze after the extension was reloaded; old copies now shut themselves down.
- The extension failed to load with "isn't UTF-8 encoded".
- Gemini's default model hung for new API keys (now `gemini-3.5-flash`); Verify works with "thinking" models.
- Models that reject `temperature` (OpenAI reasoning models) are retried automatically.
- Chat sites can no longer restyle the floating button; it no longer covers the chat or overlaps its own menu.
- Many popup fixes: a spinner that actually spins, readable errors, tabs that stay visible, no "None" in empty sections.

### Security and privacy
- API keys and search data are kept in storage that chat pages cannot read.
- Settings are only applied after they are verified or explicitly saved.
- Fonts are bundled; the extension makes no requests other than to the chat sites and your chosen AI provider.
- Removed the `notifications` permission.

## 0.2.0
- First public version: extract context from Claude, ChatGPT, Gemini and DeepSeek, save it to a local library, inject it into new chats; floating button with token gauge and Claude quota display.
