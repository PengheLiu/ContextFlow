# ContextFlow Chrome Web Store Listing (English)

Source draft for the 1.2 line (current source version **1.2.0**; desktop companion **v1.2.0**). As of 2026-12-19, the published Chrome Web Store version is verified as **1.1.7**; extension **1.2.0** (with the refreshed Option A brand icon, SiYuan Notes parity, and refreshed store visuals) was resubmitted for Chrome Web Store review on 2026-12-19 09:36 (UTC+8, status: Pending review, auto-publish on approval enabled). The optional desktop companion is distributed separately from the website; the Chrome extension is reviewed and delivered through the Chrome Web Store.

## Name

ContextFlow: Annotate Web Pages with Your Local Notes & AI Agent

## Summary

Local-first web reading workbench: inline margin notes & Markdown export, plus optional local AI agent with your own notes.

## Store URLs

- Homepage: https://pengheliu.github.io/ContextFlow/en/
- Practice Article: https://pengheliu.github.io/ContextFlow/en/demo.html
- Support: https://github.com/PengheLiu/ContextFlow/issues
- Privacy Policy: https://pengheliu.github.io/ContextFlow/privacy.html

## Detailed Description

Annotate web pages beside the original text—with your own local notes and AI agent.

ContextFlow is an open-source, local-first web reading workbench built for personal knowledge bases and local AI agents. Highlight passages directly on web articles, write inline margin notes with pasted screenshots, and export clean Markdown right after install. Optionally pair with the local Desktop Companion to query your own local AI agent against your authorized local notes and continuously update a single Markdown note per article. Complements web clippers: clippers archive whole pages, while ContextFlow captures your ongoing reading thoughts.

Core features (work immediately after install — no account, no cloud, no desktop app required):
- Non-destructive 4-color highlights: Rendered via the standard CSS Custom Highlight API without mutating page DOM or breaking layouts; anchors automatically restore when you revisit an article.
- Inline margin notes & reading sidebar: Select text to jot down thoughts or paste screenshots right beside the passage. Hover highlights to preview and recolor in place; expand the sidebar to review notes in reading order with keyboard stepping (Alt+[ and Alt+]).
- One-click Send to Obsidian & Markdown export: Copy or download clean Markdown with source links and images offline, or send straight to Obsidian via `obsidian://new` with zero desktop companion required.
- Shareable editorial Reading Quote Cards: Turn any highlight and margin note into a crisp 2× HiDPI PNG card (Paper / Dark themes) rendered locally on HTML5 Canvas — copy to clipboard or download PNG.
- Offline Reading Library & local backup: Full-text search across every annotated article with match highlighting, plus up to 32 MB unencrypted JSON backup and additive restore (preserving existing records and images).

Optional capabilities (when paired with the ContextFlow Desktop Companion):
- Local AI agent with your own notes: Go beyond the single webpage. Invoke your own installed local AI agent, local model, or personal API key right beside the passage for streaming explanations, article briefs, and follow-up questions—including one-click "Compare with my notes" across your authorized note directory, keeping up to 5 saved answer revisions. Translation requires a configured LLM; ContextFlow does not bundle paid model credits.
- Continuous single-file vault sync: Keep one clean Markdown document per article updated in your Obsidian vault, local Markdown folder, or SiYuan notebook as you revisit and add thoughts—no duplicate copies. Note sync works independently without configuring AI.
- One-click local pairing: Download and open the Desktop Companion, click "Connect Desktop" in the extension, and approve the connection prompt locally — no terminal setup required.

Try it in 60 seconds: Open the interactive practice article at https://pengheliu.github.io/ContextFlow/en/demo.html, highlight a sentence, add a margin note, and click "Obsidian" or "Download" at the bottom of the sidebar.

Good to know before using:
1. Local-first & zero telemetry: Reading notes stay in extension private storage and your own local folders. No ads, no user accounts, no tracking. Model credentials live only in your local service and are never sent to the extension author.
2. Explicit permission boundaries: Note write folders and optional local AI read directories are authorized separately, with read-only defaults for newly connected assistants. Disable or re-enable ContextFlow per page or per site at any time.
3. Desktop companion installers: macOS and Windows desktop installers are distributed separately and are currently unsigned (not Apple notarized / no commercial code signing certificate). Review the download page guidance before opening and never disable OS security protections.
4. External AI traffic boundary: Local-first does not mean third-party cloud models run offline. When you actively invoke an external model or networked assistant, the selected passage, your question, and authorized note excerpts are sent to the provider you configured under their terms and privacy policy.
5. Scope & diagnostics: Sanitized local diagnostics contain counts and versions only (never URLs, passages, notes, or keys). Chrome internal pages (`chrome://`), Chrome Web Store pages, built-in PDF viewers, and local `file://` pages are not supported.

Website & Guide: https://pengheliu.github.io/ContextFlow/en/
Desktop Companion: https://pengheliu.github.io/ContextFlow/en/download.html

## Single Purpose

Help readers highlight web pages, write inline margin annotations, optionally explain or summarize passages via their own local AI service, and export or sync clean Markdown notes to their personal note system.

## Permission Justifications

- `storage`: Stores per-site UI preferences, local review milestone state, and local companion pairing credentials in extension-private `TRUSTED_CONTEXTS` storage. Reading notes are stored locally in extension IndexedDB.
- `nativeMessaging`: Initiated only when the user explicitly clicks to connect an installed local ContextFlow Desktop Companion for pairing approval. Not used for arbitrary command execution, browsing history access, or scanning other browser profiles.
- `alarms`: Periodically checks the public static version manifest on GitHub Pages so users can see when updates are available. Never refreshes open reading tabs.
- `activeTab` & `scripting`: When the user clicks the toolbar icon on a tab opened prior to installing the extension, injects the reading sidebar on demand without forcing a page reload that would lose reading position.
- `https://pengheliu.github.io/ContextFlow/*`: Reads the public static release metadata JSON only; transmits no articles, notes, credentials, or identifiers, and loads no remote code.
- `http://127.0.0.1/*`: Communicates solely with the user's own local loopback ContextFlow service for pairing verification, streaming AI responses, and note sync.
- HTTP/HTTPS content script: Restores saved highlights, handles text selection, and renders the Shadow DOM reading margin on standard web pages, with per-page and per-site disable controls.
