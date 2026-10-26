# ContextOS — Extract & Reuse AI Context

ContextOS is a developer-focused Chrome Extension designed to extract structural context (active goals, technical stacks, decisions, and code snippets) from chat threads (Claude, ChatGPT, Gemini, DeepSeek) and inject it into new sessions. 

Additionally, it includes real-time token tracking capacity gauges, Claude prompt caching monitors, and multiple API credentials settings.

> [!TIP]
> **Quick Install:** **[Download ContextOS Extension (ZIP)](https://github.com/smit-chavda6/ContextOS-extension/raw/main/website/public/contextos.zip)**

---

## Key Features

* **Full-history extraction:** On Claude and ChatGPT, reads the conversation from the site's own data (complete history, correct roles, active branch only); falls back to reading the page, which is also how Gemini and DeepSeek are read.
* **Long chats:** Conversations too long for one request are split into parts, extracted separately and merged.
* **Library:** Rename, search (keyword + semantic with OpenAI/Azure embeddings), update a saved chat in place with version history, export/import the whole library as JSON.
* **Inject what you need:** Choose which sections go into the injected context, with a live token estimate.
* **Floating button:** Inject and extract from the chat page, approximate context-window gauge, Claude quota and prompt-cache indicators. Can be hidden per site or moved to the left.
* **Bring your own provider:** OpenAI, Anthropic, Gemini, DeepSeek, Perplexity, OpenRouter, Azure OpenAI, Ollama or any OpenAI-compatible endpoint. Keys are stored in extension-only storage that chat pages can't reach, and token usage is shown after each extraction.

See the **[Privacy Policy](PRIVACY.md)** for exactly what is stored and what is sent where.

---

## Repository Structure

```text
├── background/            # Service worker: provider calls, extraction, capsule storage, search
├── content/               # Content scripts (loaded in manifest order)
│   ├── extractors/        #   Per-platform DOM extractors
│   ├── injected/          #   Claude page bridge (quota/conversation data)
│   ├── extract.js         #   Conversation reading (site APIs + DOM fallback)
│   ├── inject.js          #   Writing into each platform's chat input
│   ├── widget.js          #   Floating widget (shadow DOM)
│   ├── tokens.js          #   Token gauge, input counter, page observer
│   ├── claude-usage.js    #   Claude quota / prompt-cache display
│   └── content.js         #   Entry point
├── popup/                 # Extension popup (extract, library, settings)
├── utils/                 # Shared helpers (formatting, storage, extension-only key store)
├── fonts/, icons/         # Bundled fonts (OFL) and logos
├── tests/                 # Unit tests (Node) and browser tests (headless Chrome)
├── website/               # Landing page, models guide and privacy page (React + Vite)
├── manifest.json          # Chrome Extension Manifest V3
├── pack-extension.js      # Builds website/public/contextos.zip
└── PRIVACY.md             # Privacy policy (also served at /privacy on the website)
```

---

## Installation & Setup

### 1. Load the Chrome Extension Unpacked
1. **[Download the contextos.zip file](https://github.com/smit-chavda6/ContextOS-extension/raw/main/website/public/contextos.zip)**.
2. Extract the downloaded ZIP archive to a folder on your machine.
3. Open Google Chrome and navigate to `chrome://extensions/`.
4. Toggle on **Developer mode** in the top-right corner.
5. Click **Load unpacked** in the top-left corner.
6. Select the extracted folder (which contains the `manifest.json` file).
7. ContextOS will be successfully loaded into your Chrome toolbar!

### 2. Launch the website & models registry locally
The website folder is a React + Vite application that features a scraper simulator, an interactive floating UI sandbox, and a complete LLM benchmark database.

1. Navigate to the website folder:
   ```bash
   cd website
   ```
2. Install the frontend dependencies:
   ```bash
   npm install
   ```
3. Start the local development server:
   ```bash
   npm run dev
   ```
4. Open your browser to `http://localhost:5173/` to view the unified landing page!

---

## Development & Testing

The extension has no build step: edit the files and reload it in `chrome://extensions`. Tests need Node 22+.

```bash
npm test               # unit tests (Node test runner, real extension scripts with stubbed chrome.* APIs)
npm run test:browser   # widget and popup in headless Chrome (set CHROME_PATH if Chrome isn't found)
```

Both run in CI on every push and pull request (`.github/workflows/test.yml`).

---

## Packaging for Distribution

To bundle the extension source files into a clean `contextos.zip` archive for Chrome Web Store uploads:

1. Run the packing utility at the root:
   ```bash
   npm run pack
   ```
   *(Or run `npm run build` in the `website` directory, which packs the extension and builds the production bundle in one step.)*

---

## License
MIT License. Free to use, adapt, and distribute.
