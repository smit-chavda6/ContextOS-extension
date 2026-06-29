# ContextOS — Extract & Reuse AI Context

ContextOS is a developer-focused Chrome Extension designed to extract structural context (active goals, technical stacks, decisions, and code snippets) from chat threads (Claude, ChatGPT, Gemini, DeepSeek) and inject it into new sessions. 

Additionally, it includes real-time token tracking capacity gauges, Claude prompt caching monitors, and multiple API credentials settings.

> [!TIP]
> **Quick Install:** **[Download ContextOS Extension (ZIP)](https://github.com/smit-chavda6/ContextOS-extension/raw/main/website/public/contextos.zip)**

---

## Key Features

* **Multi-Platform Scrapers:** Intelligently reads and structures DOM threads on ChatGPT, Claude, Google Gemini, and DeepSeek.
* **Interactive Floating UI:** Inline circular gauge showing active token usage percentages and an expandable panel to inject or save contexts.
* **Claude quota & cache tracking:** Exposes Claude message quota bars and prompt cache window timers in real-time.
* **Secure credentials engine:** Directly configures custom API key providers (OpenAI, Anthropic, Gemini, DeepSeek, Ollama) inside the settings dashboard.
* **Original Thread Navigation:** Saves original thread URL metadata to redirect you back to source chat sessions.
* **Aesthetic Zero-Radius Design:** Features a flat, sharp-cornered, dark editorial layout styled to match premium code editors.

---

## Repository Structure

```text
├── content/               # DOM scrapers and inline floating UI logic
├── background/            # Background service workers and storage relays
├── popup/                 # Chrome extension popup dashboard UI
├── utils/                 # Context parser utilities and LLM client engines
├── icons/                 # Extension logo assets (16x16, 48x48, 128x128)
├── website/               # Promotional landing page & benchmarks directory (React + Vite)
├── manifest.json          # Chrome Extension Manifest v3 schema configuration
├── pack-extension.js      # Automatic packaging script for Chrome zip distribution
└── README.md              # Main documentation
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

## Packaging for Distribution

To bundle the extension source files into a clean `contextos.zip` archive for Chrome Web Store uploads:

1. Run the packing utility at the root:
   ```bash
   node pack-extension.js
   ```
   *(Or run `npm run build` in the `website` directory, which packs the extension and builds the production bundle in one step.)*

---

## License
MIT License. Free to use, adapt, and distribute.
