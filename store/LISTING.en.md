# ContextFlow Chrome Web Store Listing (English)

Source draft for the 2.0 line (current source version **2.0.0**; published Chrome Web Store version **2.0.0** verified live on 2027-01-02, updated Dec 31, 2026; Microsoft Edge Add-ons live with **2.0.0** submitted; official Obsidian Community Plugin **1.0.2** live; optional desktop companion **v1.2.0**). `product/release.json` and `store/updates.json` are synced to **2.0.0**. Version **2.0.0** introduces Zero-Desktop Direct Mode (direct local folder sync, offline Vault Radar, direct local/BYOK AI streaming, direct SiYuan Kernel sync, and optional `nativeMessaging`). The optional desktop companion (`v1.2.0`) is distributed separately from the website.

## Name

ContextFlow: Web Highlighter & Markdown Notes

## Summary

Stop hoarding unread clips. Highlight web pages into local Markdown notes—margin comments, offline vault radar & direct AI.

## Store URLs

- Homepage: https://pengheliu.github.io/ContextFlow/en/
- Practice Article: https://pengheliu.github.io/ContextFlow/en/demo.html
- Support: https://github.com/PengheLiu/ContextFlow/issues
- Privacy Policy: https://pengheliu.github.io/ContextFlow/en/privacy.html

## Detailed Description

Stop hoarding unread clips. Highlight the web straight into Obsidian.

Saved articles gather dust when you only store raw text without the thoughts they sparked. ContextFlow 2.0 is a free, open-source, no-account web highlighter and inline margin workbench built for serious articles, technical docs, and HTML research papers—now with Zero-Desktop Direct Mode so you can sync living Markdown notes straight into your local Obsidian vault, automatically resurface related past notes offline with Vault Radar, and stream local or BYOK AI right inside the browser with no desktop companion required.

Zero-Desktop Direct Mode (no account, no cloud, no desktop app needed):
- Non-destructive 4-color highlights & inline margin notes: Rendered via the standard CSS Custom Highlight API without mutating page DOM or breaking equations; write notes with offline KaTeX math and pasted screenshots beside the text, linked by 1px hairline tethers, hover peek/recolor, and a right-edge minimap (`Alt+[` / `Alt+]`).
- Direct living-file sync to Obsidian, local Markdown & SiYuan Notes: Pick your Obsidian vault or local Markdown folder right in extension settings to idempotently update one living Markdown note per article across weeks of reading—plus direct local SiYuan Kernel API sync, one-click `obsidian://new` handoff, Markdown export, and 2× PNG Reading Quote Cards.
- Offline Vault Radar (resurface past notes while reading): Builds a fast local bilingual BM25 index inside your browser (1,000 notes indexed in milliseconds) and quietly surfaces related notes from your own vault beside any live webpage—100% offline with zero cloud uploads.
- Direct local AI & BYOK streaming: Auto-detect local loopback AI servers or authorize your own HTTPS model endpoint on demand for streaming explanations, summaries, translation, follow-ups, and one-click "Compare with my notes" grounded in your vault (no bundled paid credits).
- Offline Reading Library & local backup: Full-text search across every annotated article with match highlighting, plus up to 32 MB unencrypted JSON backup and non-destructive additive restore.

Optional power-up (Desktop Companion — zero terminal setup):
- Need to invoke local CLI coding assistants already installed on your machine? Optionally pair the free Desktop Companion anytime via on-demand native messaging authorization.

Try in 60 seconds: Open https://pengheliu.github.io/ContextFlow/en/demo.html, highlight a sentence, add a margin note, or open extension Settings to bind your local Markdown folder in 3 clicks.

Privacy & scope:
- Local-first & zero tracking: Highlights, local folder handles, and the offline Vault Radar index stay in extension-private storage and your chosen folder—no cloud account, no ads, no telemetry. Disable per page or per site anytime.
- Least-privilege & on-demand access: External AI domains and optional desktop native messaging are requested strictly on demand inside user clicks. API keys remain inside extension-private trusted contexts and are never exposed to web pages. When you actively invoke an external model, passages and authorized excerpts go only to your configured provider.
- Supported pages: Standard desktop HTTP/HTTPS web pages (prefer HTML editions for papers). Browser internal pages, extension web stores, built-in PDF viewer, and local `file://` pages are not supported. Optional standalone desktop installers are currently unsigned—see the download page for transparent OS guidance.

Website & Sandbox: https://pengheliu.github.io/ContextFlow/en/
Desktop Companion: https://pengheliu.github.io/ContextFlow/en/download.html

## Single Purpose

Help readers highlight web pages, write inline margin annotations, optionally explain or summarize passages via their own local AI service, and export or sync clean Markdown notes to their personal note system.

## Permission Justifications

- `storage`: Stores per-site UI preferences, Zero-Desktop Direct configuration, and optional local companion pairing credentials in extension-private `TRUSTED_CONTEXTS` storage (never Chrome Sync). Reading notes, folder handles, and the offline Vault Radar cache are stored locally in extension IndexedDB.
- `offscreen`: Runs local File System Access directory reads/writes and offline Vault Radar BM25 indexing inside an extension offscreen page after the user explicitly selects their local Obsidian/Markdown folder, without blocking reading tabs.
- `declarativeNetRequestWithHostAccess`: Installs session rules strictly scoped to `initiatorDomains: [chrome.runtime.id]` to strip the `Origin` header only on loopback ports (`11434`, `1234`, `6806`) so the extension can communicate directly with the user's own local AI or SiYuan Kernel server without affecting any web pages or external origins.
- `optional_permissions: ["nativeMessaging"]`: Requested strictly on demand only when the user explicitly clicks to connect the optional local Desktop Companion for pairing approval; never requested at install time.
- `optional_host_permissions`: Requested one specific domain at a time inside a user click gesture only when the user configures a BYOK HTTPS model API or `localhost` endpoint; never requested broadly.
- `alarms`: Periodically checks the public static version manifest on GitHub Pages so users can see when updates are available. Never refreshes open reading tabs.
- `activeTab` & `scripting`: When the user clicks the toolbar icon on a tab opened prior to installing the extension, injects the reading sidebar on demand without forcing a page reload that would lose reading position.
- `https://pengheliu.github.io/ContextFlow/*`: Reads the public static release metadata JSON only; transmits no articles, notes, credentials, or identifiers, and loads no remote code.
- `http://127.0.0.1/*`: Communicates solely with the user's own loopback `127.0.0.1` local AI server, SiYuan Kernel, or optional Desktop Companion.
- HTTP/HTTPS content script: Restores saved highlights, handles text selection, and renders the Shadow DOM reading margin on standard web pages, with per-page and per-site disable controls.
