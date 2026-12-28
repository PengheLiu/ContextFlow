# ContextFlow Chrome Web Store Listing (English)

Source draft for the 1.2 line (current source version **1.2.2**; published Chrome Web Store version **1.2.1**; desktop companion **v1.2.0**). As of 2026-12-21, the published Chrome Web Store version is verified live as **1.2.1** (submitted 2026-12-20T13:32:32Z and published; SHA-256 `fb16c8029b2ac64f321aa2c4f89c567aaeef95b39f791b2c303a571889cdb94d`, with bilingual ASO titles/listings, GSC-verified official URL binding, and PLG updates live), and `product/release.json` plus `store/updates.json` are synced to **1.2.1**. The optional desktop companion (`v1.2.0`) is distributed separately from the website; the Chrome extension is reviewed and delivered through the Chrome Web Store.

## Name

ContextFlow: Web Highlighter & Markdown Notes

## Summary

Stop hoarding unread clips. Highlight the web into local Markdown notes—margin comments, offline library, optional local AI.

## Store URLs

- Homepage: https://pengheliu.github.io/ContextFlow/en/
- Practice Article: https://pengheliu.github.io/ContextFlow/en/demo.html
- Support: https://github.com/PengheLiu/ContextFlow/issues
- Privacy Policy: https://pengheliu.github.io/ContextFlow/en/privacy.html

## Detailed Description

Stop hoarding unread clips. Highlight the web straight into Obsidian.

Saved articles gather dust when you only store raw text without the thoughts they sparked. ContextFlow is a free, open-source, no-account web highlighter and inline margin workbench built for serious articles, technical docs, and HTML research papers—highlight any webpage without breaking its layout, write margin notes with offline KaTeX math and pasted screenshots, search your offline reading library, and send clean Markdown straight to Obsidian (`obsidian://new`) or download locally right after install.

Works immediately after install (no account, no cloud, no desktop app needed):
- Non-destructive 4-color highlights: Rendered via the standard CSS Custom Highlight API without mutating page DOM or breaking equations; anchors automatically restore when you revisit an article.
- Inline margin workbench & focus flow: Jot down thoughts or paste screenshots beside the passage; hover highlights to peek or recolor in one click; open the sidebar for 1px hairline tethers, a right-edge minimap, and keyboard stepping (`Alt+[` / `Alt+]`).
- One-click Send to Obsidian, Markdown export & Quote Cards: Send structured notes straight to Obsidian via `obsidian://new`, copy or download source-linked Markdown, or export crisp 2× PNG Reading Quote Cards (Paper / Dark themes).
- Offline Reading Library & local backup: Full-text search across every annotated article with match highlighting, plus up to 32 MB unencrypted JSON backup and non-destructive additive restore.

Optional power-ups (pair with the free Desktop Companion — no terminal setup):
- Local AI assistant grounded in your own notes: Go beyond the single webpage. Invoke your own installed local AI assistant, local model, or API key beside the passage for streaming explanations, article briefs, and follow-ups—including one-click "Compare with my notes" across your authorized read-only folder, with up to 5 saved answer revisions (translation requires an LLM; no bundled paid credits).
- Continuous single-file sync: Keep one living Markdown file updated in your Obsidian vault, local Markdown folder, or SiYuan Notes (local Kernel API) as you revisit an article—no duplicate clips. Note sync works independently without AI.
- One-click local pairing: Download and open Desktop Companion, click "Connect Desktop" in the extension, and approve locally.

Try in 60 seconds: Open https://pengheliu.github.io/ContextFlow/en/demo.html, highlight a sentence, add a margin note, and click "Obsidian" or "Download" at the bottom of the sidebar.

Privacy & scope:
- Local-first & zero tracking: Highlights stay in extension-private storage and your own folders—no cloud account, no ads, no telemetry. Write targets and optional AI read folders are authorized separately; disable per page or per site anytime.
- External AI & optional desktop app: When you actively invoke an external model or networked assistant, selected passages and authorized excerpts go only to your configured provider. Separate macOS/Windows desktop installers are currently unsigned—follow the download page instructions without disabling OS protections.
- Supported pages: Standard desktop HTTP/HTTPS web pages (prefer HTML editions for papers). Chrome internal pages (`chrome://`), Chrome Web Store, built-in PDF viewer, and local `file://` pages are not supported. Built-in sanitized diagnostics never include URLs, notes, or keys.

Website & Sandbox: https://pengheliu.github.io/ContextFlow/en/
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
