<div align="center">

<img src="./assets/mark.svg" alt="" width="64" height="64">

<h1>ContextFlow</h1>

<h3>Read the web with your notes and local AI beside every passage.</h3>

<p>A local-first <strong>Web Reading Workbench for Local Knowledge &amp; Local Agents</strong>—designed to work alongside web clippers, not replace them. Annotate inline with zero setup, optionally call local coding agents (Claude Code, Codex, and 6 more) against your own notes and external sources, and sync evolving notes continuously back to <strong>Obsidian, SiYuan Notes (via local Kernel API), or local Markdown folders</strong>.</p>

<p>
  <a href="https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm"><strong>Add to Chrome · Free</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/try.html"><strong>Try Interactive Sandbox</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/#promo-video"><strong>Watch Demo (1:38)</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/">Website</a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/download.html">Desktop app</a>
  · <a href="./README.md">中文（笺流）</a>
</p>

<p><sub>Open Source · Local-First · Complementary to Web Clippers · 8 Local Agents · Continuous Sync to Obsidian, SiYuan Notes &amp; Markdown</sub></p>

</div>

> **Two progressive tiers, zero bloat.** Install the Chrome extension to start highlighting, annotating inline, and exporting Markdown immediately; connect the optional desktop companion whenever you want local AI agents grounded in your notes or continuous single-document sync to **Obsidian, SiYuan Notes, or local Markdown**—no terminal setup required.

## Product Demo

<a href="https://pengheliu.github.io/ContextFlow/en/#promo-video">
  <img src="./assets/promo/readme-video-cover-en.jpg" alt="ContextFlow v1.2 Product Film (1:38): complementing Obsidian Web Clipper with inline margin notes, one-click Compare with my notes, 8 local agents in read-only Safe Mode, and single-file Obsidian sync" width="100%">
</a>

<p align="center">
  <a href="https://pengheliu.github.io/ContextFlow/en/#promo-video"><strong>▶ Watch the full walkthrough on the website (1:38 · English Voiceover + Subtitles)</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/assets/promo-en.mp4">Open direct MP4</a>
</p>

<p align="center"><sub>Walks through ContextFlow v1.2: how it complements Obsidian Web Clipper, zero-account inline highlights &amp; Obsidian handoff, one-click Compare with my notes, 8 local coding agents (Claude Code, Codex, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi) in Safe Mode, single-file incremental Obsidian sync, and offline Reading Library jump-back.</sub></p>

---

## Why ContextFlow?

### 1. A Deep-Reading Workbench Built to Complement Web Clippers
- **Zero-DOM Highlights**: Powered by the CSS Custom Highlight API—never mutates host page DOM or breaks React/Vue layouts.
- **On-Demand Spatial Bézier Tether**: Quiet by default; hovering or jumping draws a color-matched dashed curve from the highlighted passage straight to its margin card, switching to an off-screen directional pill (`↑` / `↓`) when scrolled out of view.
- **Hover Peek & Instant Recolor**: Hover any mark while the sidebar is closed to peek at notes, switch across 4 colors in one click, or launch AI explain without re-selecting text.
- **Edge Minimap & Keyboard Stepping**: A slender right-edge rail maps every highlight and AI lookup proportionally across the article and steps cleanly via `Alt+[` / `Alt+]`.

<img src="./assets/readme/inline-annotation.png" alt="Actual extension UI: zero-intrusion highlights, spatial dashed tether, edge annotation minimap, and synchronized reading margin" width="100%">

<p align="center"><sub>Actual reading workspace: zero-DOM highlights, on-demand spatial Bézier tether, edge minimap rail, and synchronized margin cards.</sub></p>

### 2. Bring Your Local Knowledge Vault & Local Agents Beside the Prose (Optional Desktop)
- **Go Beyond Single-Page Chat Sidebars**: Ordinary page-chat extensions trap reasoning inside one page's DOM. With the optional Desktop app connected, ContextFlow calls your local coding agent right beside the text—combining the current passage, external web search, and your explicitly authorized local notes. [Product philosophy (Chinese) →](./docs/PRODUCT.md)
- **8 Local Agents Verified End-to-End**: One-click activation for discovered **Codex, Claude Code, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi**, plus OpenAI/Anthropic-compatible APIs and local **Ollama / LM Studio**.
- **Inline Streaming Explanations, Translations & Briefs**: Keep AI answers, up to 5 revision snapshots, and your own multimodal follow-ups in one record.

### 3. Continuous Single-File Sync Back to Your Local Vault
- **Cross-Article Reading Library**: Search across saved passages, questions, and notes with instant keyword highlighting—offline and account-free.
- **Work Alongside Web Clippers**: Web clippers excel at fast full-page archival snapshots; ContextFlow handles ongoing marginalia and continuous sync—updating one living `.md` file per article in **Obsidian or a local Markdown folder**, or continuously updating one document in **SiYuan Notes via its local Kernel API**, plus source-linked Markdown export directly from the extension anytime.

<img src="./assets/readme/reading-library.png" alt="Actual reading library with search, preview, export and backup" width="100%">

---

## Quick start

### Basic reading (Extension only, zero setup)

1. **Install**: Click **Add to Chrome** on the [Chrome Web Store](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm).
2. **Capture a thought**: Open any web article or the [interactive practice folio](https://pengheliu.github.io/ContextFlow/en/demo.html), select a sentence, and click **Annotate** or pick a highlight color.
3. **Export**: Open the right-hand margin panel and click **Download** for source-linked Markdown.

### Add AI & note sync (Optional desktop app)

1. Download **Desktop v1.2.0** (**macOS Apple Silicon / Intel** and **Windows x64 / ARM64**) from the [desktop download page](https://pengheliu.github.io/ContextFlow/en/download.html) (bundled runtime—no Node.js, Git, or terminal needed). On macOS, developers can also install via [Homebrew Tap](https://github.com/PengheLiu/homebrew-tap): `brew tap pengheliu/tap && brew trust pengheliu/tap && brew install --cask pengheliu/tap/contextflow`.
2. Open the desktop app, click **Connect Desktop** in the extension's **Connection & Settings**, and confirm **Allow** in the desktop prompt.
3. Enable a discovered local agent, model, Obsidian vault, or SiYuan workspace in one click and return to reading.

| Capability | Requirements |
| --- | --- |
| Highlights, inline annotations, hover recolor, pasted images, Markdown export, library | Chrome extension only |
| Sync to Obsidian / Markdown / SiYuan | Desktop connection + destination folder (AI optional) |
| AI overviews, explanations & follow-ups | Desktop connection + your own LLM or local agent |
| Translation | Desktop connection + LLM configuration |
| Answers grounded in personal notes | Supported local agent + separately authorized notes folder |

<details>
<summary><strong>Installation safety, version requirements & scope</strong></summary>

- **Extension requirement**: Desktop one-click connection requires **ContextFlow Chrome extension 1.1.0 or later**. Before downloading, open the extension's **Connection & Settings** and confirm **Connect Desktop** is available; if absent, continue highlighting, annotating, and exporting Markdown and do not uninstall the extension.
- **Independent installer note**: Current macOS (ARM64 / Intel, macOS 13.5+) and Windows (x64 / ARM64, Windows 10/11) installers are unsigned and unnotarized; SHA-256 verifies integrity only. On macOS, follow [Apple's official Open Anyway guide](https://support.apple.com/en-us/102445) without disabling Gatekeeper; on Windows SmartScreen, choose **More info → Run anyway**.
- **Backups & boundaries**: The extension reading library supports unencrypted JSON backups up to **32 MB** per file (excluding keys, settings, and external notes). Uninstalling the extension clears browser-stored records—export or back up regularly. See [Capabilities & limits (Chinese)](./docs/CAPABILITIES.md) and [Desktop validation scope](./docs/DESKTOP.md).
- **Advanced CLI path**: Node.js 22.13+ is required only for the standalone CLI companion—see [Getting started (Chinese)](./docs/GETTING_STARTED.md#高级兼容路径命令行服务). Full bilingual English & Chinese UI is live in extension v1.2.0.

</details>

---

## Workflow guides & comparisons

- [Obsidian Web Highlighter vs Web Clipper](https://pengheliu.github.io/ContextFlow/en/obsidian-web-highlighter.html) · [Claude Code & Obsidian Browser Reading](https://pengheliu.github.io/ContextFlow/en/claude-code-browser-reading-workflow.html) · [No-Account Chrome Web Highlighter](https://pengheliu.github.io/ContextFlow/en/chrome-web-highlighter-no-account.html) · [SiYuan Notes Web Highlighter & Kernel API Sync](https://pengheliu.github.io/ContextFlow/en/siyuan-web-highlighter.html) · [Free Open-Source Readwise & Glasp Alternative](https://pengheliu.github.io/ContextFlow/en/readwise-open-source-alternative.html) · [arXiv HTML Paper Highlighter & KaTeX Notes](https://pengheliu.github.io/ContextFlow/en/arxiv-html-paper-highlighter.html) · [Local AI, Ollama & Claude Code Web Reader](https://pengheliu.github.io/ContextFlow/en/local-ai-ollama-web-reader.html)

---

## Privacy & local boundaries

- **Local-first, no reading cloud account**: Browser records stay in extension-private storage and optional local service storage—no telemetry, no ads.
- **Explicit permissions**: Note sync destinations and agent read directories are configured separately; new agents default to Safe mode, and AI requests go only to services you configure.

[Privacy policy](https://pengheliu.github.io/ContextFlow/en/privacy.html) · [Feedback &amp; troubleshooting](https://pengheliu.github.io/ContextFlow/feedback.html#in-english) · [Getting started (Chinese)](./docs/GETTING_STARTED.md) · [Update guide (Chinese)](./docs/UPDATES.md) · [Architecture &amp; security](./DESIGN.md) · [Development guide](./docs/DEVELOPMENT.md) · [Releases](https://github.com/PengheLiu/ContextFlow/releases) · [MIT License](./LICENSE)

<sub>Current source &amp; Chrome Web Store release: v1.2.1; published desktop companion installers: v1.2.0.</sub>
