# ContextOS Privacy Policy

Last updated: October 26, 2026

ContextOS is a browser extension that extracts structured context (goals, decisions, tech stack, code snippets) from your AI chats and lets you reuse it in other chats. This policy explains what the extension does with your data. In short: **ContextOS has no server. Your data stays in your browser, except for what is sent to the AI provider you choose.**

## What the extension stores, and where

Everything is stored locally in your browser profile:

- **Saved contexts ("capsules")** and their version history, in the extension's local storage.
- **API keys, unsaved settings and search embeddings**, in the extension's own IndexedDB database. This storage is not accessible to the chat websites or to the extension's scripts that run on them.
- **Preferences** (theme, widget position, sites where the floating button is hidden, inject sections).

Nothing is synced to any ContextOS server; there isn't one. Uninstalling the extension deletes all of this data. You can also delete individual contexts from the Library at any time.

## What is sent to third parties

ContextOS only sends data when you ask it to, and only to the AI provider you configured in Settings (OpenAI, Anthropic, Google Gemini, DeepSeek, Perplexity, OpenRouter, Azure OpenAI, a local Ollama server, or a custom endpoint you enter):

- **When you extract context**, the conversation transcript and the chat's title are sent directly from your browser to that provider's API, using your own API key.
- **When you save or search contexts** with OpenAI or Azure OpenAI configured, a short text (project name, tech stack, summary, goals, or your search query) is sent to that provider to create an embedding for semantic search.
- **When you verify your settings**, a one-word test request is sent to the provider.

Your data is then handled under that provider's own privacy policy and terms. ContextOS does not receive a copy. If you use Ollama, requests go to the server you run yourself.

## Reading your chats

To extract a conversation, ContextOS reads it from the page you have open. On claude.ai and chatgpt.com it requests the conversation from the site itself, using your existing logged-in session, because that gives the complete history. These requests are made by your browser to the same website you are on; the data is only passed on to your AI provider when you extract.

On claude.ai, ContextOS also reads your message quota and timing information to show the usage indicators in the floating button. This information is displayed only and never leaves your browser.

These site features are not official, documented APIs. ContextOS falls back to reading the visible page if they change.

## Permissions

- **storage**: keep your contexts and settings.
- **activeTab** and **scripting**: run on the chat tab you are using when you click Extract or Inject from the popup.
- **downloads**: export a context or your library as a file.
- **Access to claude.ai, chatgpt.com, gemini.google.com and chat.deepseek.com**: show the floating button, read conversations and insert context into the chat box.
- **Access to \*.openai.azure.com**: send requests to your Azure OpenAI resource when you use it.

## Analytics and tracking

The extension contains no analytics, telemetry, advertising or tracking.

The ContextOS website (where you can download the extension) uses Vercel Web Analytics and Speed Insights to count page visits and measure performance. These do not use cookies. This applies to the website only, not to the extension.

The website's feedback form does not collect anything itself: it opens a pre-filled issue on GitHub, which you can review and submit there under GitHub's own privacy policy. (If the site owner enables email feedback, the form is sent through FormSubmit instead, and the form says so.)

## Imports and exports

Exported files (Markdown or JSON) are saved to your computer and contain your saved contexts. Treat them like any other personal file. Imported files are read locally and never uploaded.

## Children

ContextOS is not directed at children under 13 and does not knowingly collect any information from them.

## Changes

If this policy changes, the updated version will be published in the extension's repository and on the ContextOS website, with a new "Last updated" date.

## Contact

Questions or concerns: open an issue at [github.com/smit-chavda6/ContextOS-extension](https://github.com/smit-chavda6/ContextOS-extension/issues).
