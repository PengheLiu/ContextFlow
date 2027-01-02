<div align="center">

<img src="./assets/mark.svg" alt="" width="64" height="64">

<h1>ContextFlow</h1>

<h3>Stop hoarding unread clips. Highlight the web straight into Obsidian.</h3>

<p>A free, MIT open-source, no-account web highlighter and inline margin workbench. <strong>v2.0.0 introduces Zero-Desktop Direct Mode</strong>: right inside the browser extension, capture zero-DOM 4-color highlights, pasted screenshots, and offline KaTeX math, sync living single-file notes directly into your local <strong>Obsidian / Markdown folder</strong> or <strong>SiYuan Notes (Kernel API)</strong>, automatically resurface related past notes offline with <strong>Vault Radar</strong>, and stream local <strong>Ollama / LM Studio</strong> or BYOK AI—with zero desktop app required. Optionally pair Desktop anytime to run 8 local CLI coding agents (Claude Code, Codex, and more) against your vault.</p>

<p>
  <a href="https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm"><strong>Add to Chrome · Free</strong></a>
  · <a href="https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb"><strong>Get for Edge · Free</strong></a>
  · <a href="https://community.obsidian.md/plugins/contextflow-reading"><strong>Obsidian Official Plugin</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/try.html">Try Interactive Sandbox</a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/">Website</a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/download.html">Desktop App</a>
  · <a href="./README.md">中文（笺流）</a>
</p>

<p><sub>MIT Open Source · No Account &amp; Zero Telemetry · Chrome / Edge / Arc / Brave · Obsidian &amp; SiYuan · 8 Local Agents</sub></p>

</div>

> **v2.0.0 Zero-Desktop Progressive Architecture**: ① **Extension only (`v2.0.0` live on Chrome Web Store; Edge Add-ons updating)** gives you zero-DOM highlights, inline margin notes, direct local Obsidian/Markdown folder sync, offline **Vault Radar** past-note resonance, direct SiYuan Kernel sync, direct local Ollama/BYOK streaming, and pairs with the official [Obsidian Community Plugin (`ContextFlow Reading`)](https://community.obsidian.md/plugins/contextflow-reading); ② **Optional Desktop Companion** adds 8 local CLI coding agents (Claude Code, Codex, etc.) grounded in your vault.

## Product Demo

<a href="https://pengheliu.github.io/ContextFlow/en/#promo-video">
  <img src="./assets/promo/readme-video-cover-en.jpg" alt="ContextFlow v1.2 Product Walkthrough (1:38): highlight the web straight into Obsidian, one-click Compare with my notes, 8 local agents in Safe Mode, and single-file Obsidian / SiYuan sync" width="100%">
</a>

<p align="center">
  <a href="https://pengheliu.github.io/ContextFlow/en/#promo-video"><strong>▶ Watch full walkthrough (1:38 · English Voiceover + Subtitles)</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/assets/promo-en.mp4">Open direct MP4</a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/try.html">Try 10-Second Interactive Sandbox →</a>
</p>

---

## Core Capabilities

### 1. Immersive Margin Workbench Beside the Live Page (Extension Only)
- **Zero-DOM 4-Color Highlights**: Powered by the standard CSS Custom Highlight API—never mutates host DOM or breaks React/Vue pages or arXiv HTML equations.
- **Inline Margin Notes + Offline KaTeX**: Write thoughts, render LaTeX math offline, or paste screenshots right next to the text, linked by an on-demand 1px glyph-avoiding spatial hairline tether.
- **Hover Peek & Keyboard Stepping**: Keep the sidebar closed—hover any highlight to peek or recolor in one click, and step through notes via the right-edge minimap or `Alt+[` / `Alt+]`.
- **Portable Output Out of the Box**: One-click `obsidian://new` handoff, copy/download clean source-linked Markdown, or render 2× PNG Reading Quote Cards.

<img src="./assets/readme/inline-annotation.png" alt="Actual extension UI: zero-intrusion highlights, spatial dashed tether, edge annotation minimap, and synchronized reading margin" width="100%">

### 2. Read With Local AI Grounded in Your Own Notes (Optional Desktop)
- **Go Beyond Single-Page Chat Sidebars**: Invoke your installed **Claude Code, Codex, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, or Pi**—plus BYOK APIs or local **Ollama / LM Studio**—right beside the passage with one-click **Compare with my notes** against your authorized read-only vault. [Product philosophy (Chinese) →](./docs/PRODUCT.md)
- **Multi-Turn Follow-Ups & Revisions**: Keep streaming explanations, up to 5 answer revisions, and your own notes in one structured record.

### 3. Continuous Living-File Sync + Offline Reading Library
- **One Living File per Article**: Revisit an essay weeks later, add notes or follow-ups, and idempotently update the exact same **Obsidian / local Markdown file** or **SiYuan Notes document (Kernel API)**—zero duplicate clips.
- **Cross-Article Offline Reading Library**: Full-text search across every passage, question, and note with source jump-back, plus up to **32 MB** unencrypted JSON backup and additive restore.

<img src="./assets/readme/reading-library.png" alt="Actual reading library with search, preview, export and backup" width="100%">

---

## Quick Start

### Start in 30 Seconds (Extension Only)

1. **Install**: Install free from the [Chrome Web Store](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm) or [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb) (works on Chrome, Edge, Arc, Brave, and Tabbit). Obsidian users can also install the official companion plugin [ContextFlow Reading](https://community.obsidian.md/plugins/contextflow-reading) directly from Obsidian Community Plugins for in-vault highlight review and daily reading flashbacks.
2. **Capture a thought**: Open any web article or the [interactive practice article](https://pengheliu.github.io/ContextFlow/en/demo.html), select a sentence, and click **Annotate** or choose a highlight color.
3. **Send straight to Obsidian**: Open the right-hand margin panel and click **Obsidian** or **Download** for clean source-linked Markdown.

### Add Local Agents & Continuous Sync (Optional Desktop)

1. Download **Desktop v1.2.0** (**macOS Apple Silicon / Intel** and **Windows x64 / ARM64**) from the [desktop download page](https://pengheliu.github.io/ContextFlow/en/download.html) (bundled runtime—no Node.js, Git, or terminal required). On macOS, you can also install via Homebrew: `brew tap pengheliu/tap && brew trust pengheliu/tap && brew install --cask pengheliu/tap/contextflow`.
2. Open the desktop app, click **Connect Desktop** in the extension's **Connection & Settings**, and approve **Allow** locally.
3. Enable a discovered local agent, model, **Obsidian vault, SiYuan workspace, or local Markdown folder**, then return to reading.

| Capability | Requirements |
| --- | --- |
| Highlights, inline annotations, offline KaTeX, screenshots, Quote Cards, `obsidian://new`, Markdown export, library | Browser extension only |
| Continuous single-file sync to Obsidian / Markdown / SiYuan | Desktop connection + destination folder (AI optional) |
| AI briefs, explanations, follow-ups & Compare with my notes | Desktop connection + your own LLM or local agent (read-only vault authorized separately) |
| Translation | Desktop connection + LLM configuration |

<details>
<summary><strong>Installation safety, version requirements & scope</strong></summary>

- **Extension requirement**: Desktop one-click connection requires **ContextFlow Chrome extension 1.1.0 or later**. Before downloading, open the extension's **Connection & Settings** and confirm **Connect Desktop** is available; if absent, continue highlighting, annotating, and exporting Markdown and do not uninstall the extension.
- **Independent installer note**: Current macOS (ARM64 / Intel, macOS 13.5+) and Windows (x64 / ARM64, Windows 10/11) installers are unsigned and unnotarized; SHA-256 verifies integrity only. On macOS, follow [Apple's official Open Anyway guide](https://support.apple.com/en-us/102445) without disabling Gatekeeper; on Windows SmartScreen, choose **More info → Run anyway**.
- **Backups & boundaries**: The extension reading library supports unencrypted JSON backups up to **32 MB** per file (excluding keys, settings, and external notes). Uninstalling the extension clears browser-stored records—export or back up regularly. See [Capabilities & limits (Chinese)](./docs/CAPABILITIES.md) and [Desktop validation scope](./docs/DESKTOP.md).
- **Advanced CLI path**: Node.js 22.13+ is required only for the standalone CLI companion—see [Getting started (Chinese)](./docs/GETTING_STARTED.md#高级兼容路径命令行服务). Full bilingual English & Chinese UI is included.

</details>

---

## Workflow Guides & Fair Comparisons

- [Obsidian Web Highlighter vs Web Clipper (2026)](https://pengheliu.github.io/ContextFlow/en/obsidian-web-highlighter.html) · [Claude Code & Obsidian Browser Reading](https://pengheliu.github.io/ContextFlow/en/claude-code-browser-reading-workflow.html) · [No-Account Chrome Web Highlighter](https://pengheliu.github.io/ContextFlow/en/chrome-web-highlighter-no-account.html) · [SiYuan Notes Web Highlighter & Kernel API Sync](https://pengheliu.github.io/ContextFlow/en/siyuan-web-highlighter.html) · [Free Open-Source Readwise & Glasp Alternative](https://pengheliu.github.io/ContextFlow/en/readwise-open-source-alternative.html) · [arXiv HTML Paper Highlighter & KaTeX Notes](https://pengheliu.github.io/ContextFlow/en/arxiv-html-paper-highlighter.html) · [Local AI, Ollama & Claude Code Web Reader](https://pengheliu.github.io/ContextFlow/en/local-ai-ollama-web-reader.html)

---

## Privacy Principles

- **Local-first, zero cloud account**: Reading records stay in extension-private storage and your own local folders—no ads, no telemetry.
- **Explicit permission boundaries**: Sync write targets and optional local agent read directories are authorized separately; new agents default to read-only Safe Mode.

[Privacy policy](https://pengheliu.github.io/ContextFlow/en/privacy.html) · [Feedback &amp; troubleshooting](https://pengheliu.github.io/ContextFlow/feedback.html#in-english) · [Getting started (Chinese)](./docs/GETTING_STARTED.md) · [Update guide (Chinese)](./docs/UPDATES.md) · [Architecture &amp; security](./DESIGN.md) · [Development guide](./docs/DEVELOPMENT.md) · [Releases](https://github.com/PengheLiu/ContextFlow/releases) · [MIT License](./LICENSE)

<sub>Current source candidate: v1.2.2; published Chrome Web Store release: v1.2.1; published desktop companion installers: v1.2.0.</sub>
