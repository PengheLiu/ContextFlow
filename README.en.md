<div align="center">

<img src="./assets/mark.svg" alt="" width="64" height="64">

<h1>ContextFlow</h1>

<h3>Highlight the web. Think with local AI. Sync to Obsidian.</h3>

<p>Turn what you read into reusable context. Move from Chat2HTML to Chat2Agent: zero-DOM web highlights with a 1px spatial tether, inline Q&amp;A via 8 local coding agents that search beyond the page &amp; connect your local notes, and continuous single-file sync back to Obsidian, Markdown, or SiYuan.</p>

<p>
  <a href="https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm"><strong>Install from Chrome Web Store</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/try.html"><strong>Try Interactive Sandbox</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/#promo-video"><strong>Watch Film (1:29)</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/">Website</a>
  · <a href="https://pengheliu.github.io/ContextFlow/en/download.html">Desktop app</a>
  · <a href="./README.md">中文</a>
</p>

<p><sub>Open source · Local-first · Chat2Agent · 8 Local Agents · Seamless Obsidian / Markdown / SiYuan Sync</sub></p>

</div>

> **Read in the extension. Connect your tools through the desktop app.** Start immediately with highlights, inline annotations, and Markdown export. Connect the desktop app only when you want AI or note sync—no terminal setup required.

## Product Film

<a href="https://pengheliu.github.io/ContextFlow/en/#promo-video">
  <img src="./assets/promo/readme-video-cover.jpg" alt="ContextFlow 1:29 Product Film: From Chat2HTML to Chat2Agent, spatial 1px tether, 8 local agents, and seamless Obsidian sync" width="100%">
</a>

<p align="center">
  <a href="https://pengheliu.github.io/ContextFlow/en/#promo-video"><strong>▶ Watch the full film on the website (1:29 · Voiceover + Subtitles)</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/assets/promo.mp4">Open direct MP4</a>
</p>

<p align="center"><sub>Walks through deep-reading friction, the Chat2HTML → Chat2Agent shift, all 8 local agents (Claude Code, Codex, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi), and one-click Obsidian sync.</sub></p>

---

## Why ContextFlow?

### 1. Spatial Reading & Margin Interaction
- **Zero-DOM Highlights**: Powered by the CSS Custom Highlight API—never mutates host page DOM or breaks React/Vue layouts.
- **On-Demand Spatial Bézier Tether**: Quiet by default; hovering or jumping draws a color-matched dashed curve from the highlighted passage straight to its margin card, switching to an off-screen directional pill (`↑` / `↓`) when scrolled out of view.
- **Hover Peek & Instant Recolor**: Hover any mark while the sidebar is closed to peek at notes, switch across 4 colors in one click, or launch AI explain without re-selecting text.
- **Edge Minimap & Keyboard Stepping**: A slender right-edge rail maps every highlight and AI lookup proportionally across the article, syncs active viewport cards, and steps cleanly via `Alt+[` / `Alt+]`.

<img src="./assets/readme/inline-annotation.png" alt="Actual extension UI: zero-intrusion highlights, spatial dashed tether, edge annotation minimap, and synchronized reading margin" width="100%">

<p align="center"><sub>Actual reading workspace: zero-DOM highlights, on-demand spatial Bézier tether, edge minimap rail, and live viewport reading sync.</sub></p>

### 2. From Chat2HTML to Chat2Agent
- **Go Beyond Single-Page HTML Q&A**: Traditional page-chat extensions are trapped inside the current DOM. ContextFlow upgrades reading to **Chat2Agent**—tapping your local agent's web search and local vault retrieval to synthesize the current article with external research and your own past notes. [Product philosophy (Chinese) →](./docs/PRODUCT.md)
- **8 Local Agents Verified End-to-End**: One-click activation for discovered **Codex, Claude Code, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi**, plus OpenAI/Anthropic-compatible APIs and local **Ollama / LM Studio**.
- **Inline Streaming Explanations, Translations & Briefs**: Keep AI answers, up to 5 revision snapshots, and your own multimodal follow-ups in one record.

### 3. Seamless Sync to Your Local Knowledge Vault
- **Cross-Article Reading Library**: Search across saved passages, questions, and notes with instant keyword highlighting—offline and account-free.
- **Zero-Friction Vault Sync & Markdown Export**: Skip manual copy-paste formatting—sync directly into **Obsidian, a local Markdown folder, or SiYuan** (continuously updating one file per article), or copy/download source-linked Markdown anytime.

<img src="./assets/readme/reading-library.png" alt="Actual reading library with search, preview, export and backup" width="100%">

---

## Quick start

### Basic reading (Extension only, zero setup)

1. **Install**: Click **Add to Chrome** on the [Chrome Web Store](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm).
2. **Capture a thought**: Open any web article or the [practice folio](https://pengheliu.github.io/ContextFlow/en/demo.html), select a sentence, and click **批注** (Annotate) or pick a highlight color.
3. **Export**: Open the right-hand margin panel and click **下载** (Download) for source-linked Markdown.

### Add AI & note sync (Optional desktop app)

1. Download **Desktop v1.1.7** (**macOS Apple Silicon / Intel** and **Windows x64 / ARM64**) from the [desktop download page](https://pengheliu.github.io/ContextFlow/en/download.html) (bundled runtime—no Node.js, Git, or terminal needed).
2. Open the desktop app, click **连接桌面端** in the extension's **连接与设置**, and confirm **允许连接** in the desktop prompt.
3. Enable a discovered local agent, model, or Obsidian vault in one click and return to reading.

| Capability | Requirements |
| --- | --- |
| Highlights, inline annotations, hover recolor, pasted images, Markdown export, library | Chrome extension only |
| Sync to Obsidian / Markdown / SiYuan | Desktop connection + destination folder (AI optional) |
| AI overviews, explanations & follow-ups | Desktop connection + your own LLM or local agent |
| Translation | Desktop connection + LLM configuration |
| Answers grounded in personal notes | Supported local agent + separately authorized notes folder |

<details>
<summary><strong>Installation safety, version requirements & scope</strong></summary>

- **Extension requirement**: Desktop one-click connection requires **ContextFlow Chrome extension 1.1.0 or later**. Before downloading, open the extension's **连接与设置** and confirm **连接桌面端** is available; if absent, continue highlighting, annotating, and exporting Markdown and do not uninstall the extension.
- **Independent installer note**: Current macOS (ARM64 / Intel, macOS 13.5+) and Windows (x64 / ARM64, Windows 10/11) installers are unsigned and unnotarized; SHA-256 verifies integrity only. On macOS, follow [Apple's official Open Anyway guide](https://support.apple.com/en-us/102445) without disabling Gatekeeper; on Windows SmartScreen, choose **More info → Run anyway**.
- **Backups & boundaries**: The extension reading library supports unencrypted JSON backups up to **32 MB** per file (excluding keys, settings, and external notes). Uninstalling the extension clears browser-stored records—export or back up regularly. See [Capabilities & limits (Chinese)](./docs/CAPABILITIES.md) and [Desktop validation scope](./docs/DESKTOP.md).
- **Advanced CLI path**: Node.js 22.13+ is required only for the standalone CLI companion—see [Getting started (Chinese)](./docs/GETTING_STARTED.md#高级兼容路径命令行服务). Interface copy is primarily in Chinese.

</details>

---

## Privacy & local boundaries

- **Local-first, no reading cloud account**: Browser records stay in extension-private storage and optional local service storage—no telemetry, no ads.
- **Explicit permissions**: Note sync destinations and agent read directories are configured separately; new agents default to Safe mode, and AI requests go only to services you configure.

[Privacy policy](https://pengheliu.github.io/ContextFlow/privacy.html) · [Compare vs Obsidian Web Clipper &amp; Readwise](https://pengheliu.github.io/ContextFlow/en/obsidian-web-highlighter.html) · [Getting started (Chinese)](./docs/GETTING_STARTED.md) · [Update guide (Chinese)](./docs/UPDATES.md) · [Architecture & security](./DESIGN.md) · [Development guide](./docs/DEVELOPMENT.md) · [Releases](https://github.com/PengheLiu/ContextFlow/releases) · [Report an issue](https://github.com/PengheLiu/ContextFlow/issues) · [MIT License](./LICENSE)

<sub>Current source and desktop download: v1.1.7. Check the Chrome Web Store listing for the published extension version.</sub>
