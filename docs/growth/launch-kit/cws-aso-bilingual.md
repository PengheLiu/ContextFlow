# ContextFlow Chrome Web Store ASO & Bilingual Metadata Kit (`Yellow Argon`-Safe)

> **Policy Origin & Zero-Tolerance Guardrail**:
> On 2026-12-12, ContextFlow `v1.1.7` was temporarily rejected under Chrome Web Store policy **Spam and Placement in the Store (Reference ID: `Yellow Argon`)** due to enumerating third-party local agent brand names in the store listing and screenshots. Removing third-party brand lists led to immediate same-day approval on 2026-12-14.
>
> **Strict Rule Applied Across ALL CWS Copy Below**:
> - **ZERO third-party brand enumeration** inside extension titles, short descriptions, full EN/ZH descriptions, or promo screenshots (no enumerating AI coding agent brands, LLM provider brands, or note-app brand lists).
> - Use natural, high-intent **functional category keywords** (*"local-first web highlighter"*, *"margin notes"*, *"offline reading library"*, *"Markdown export"*, *"local AI agents"*, *"local Markdown knowledge vault"*), and direct users to the official website for the full compatibility matrix.
> - **Hard CWS Limits**: Extension Name `<= 75 chars`, Short Description `<= 132 chars`, zero keyword clouds, zero fake claims, transparent privacy and unsigned-installer disclosures.

---

## 1. Ready-to-Use `_locales` Metadata Drafts (for `v1.2.0` Bilingual Packaging)

> Note: When enabling `_locales` in `manifest.json`, set `"default_locale": "en"`, `"name": "__MSG_extName__"`, `"description": "__MSG_extDesc__"`, and `"action": { "default_title": "__MSG_actionTitle__" }`. If you prefer a minimal brand-only name in the browser toolbar, use the `Brand-Only Alternative` shown beneath each JSON block.

### 1A. `_locales/en/messages.json`

- **`extName` length**: `66 chars` (limit: `75 chars`) — **PASS**
- **`extDesc` length**: `127 chars` (limit: `132 chars`) — **PASS**
- **Third-party brands inside strings**: `0` — **`Yellow Argon` PASS**

```json
{
  "extName": {
    "message": "ContextFlow: Local-First Web Highlighter, Margin Notes & AI Reader",
    "description": "Chrome Web Store listing title (<= 75 chars, zero third-party brands)"
  },
  "extDesc": {
    "message": "Zero-DOM web highlights, margin notes, offline reading library & Markdown export. Optionally pair local AI agents & vault sync.",
    "description": "Chrome Web Store short summary (<= 132 chars, zero third-party brands)"
  },
  "actionTitle": {
    "message": "ContextFlow: Toggle reading margin",
    "description": "Browser toolbar action tooltip"
  }
}
```

- **Brand-Only `extName` Alternative (`11 chars`)**: `"ContextFlow"` *(keep if you prefer an ultra-clean toolbar/listing header and want ASO keywords concentrated solely in `extDesc` and the full description).*

---

### 1B. `_locales/zh_CN/messages.json`

- **`extName` length**: `35 chars` (limit: `75 chars`) — **PASS**
- **`extDesc` length**: `65 chars` (limit: `132 chars`) — **PASS**
- **Third-party brands inside strings**: `0` — **`Yellow Argon` PASS**

```json
{
  "extName": {
    "message": "ContextFlow：本地优先网页高亮批注、离线阅读库与 AI 笔记",
    "description": "Chrome 应用商店中文标题（<= 75 字符，不含第三方品牌枚举）"
  },
  "extDesc": {
    "message": "零侵入网页高亮、原位图文批注、离线阅读库与 Markdown 导出；按需连接配套桌面端，接入本地 AI 助手并自动同步本地笔记库。",
    "description": "Chrome 应用商店中文简介（<= 132 字符，不含第三方品牌枚举）"
  },
  "actionTitle": {
    "message": "ContextFlow：开合阅读面板",
    "description": "浏览器工具栏图标悬停提示"
  }
}
```

- **Brand-Only `extName` Alternative (`11 chars`)**: `"ContextFlow"` *(matches the currently published `v1.1.7` title)*.

---

## 2. Full Chrome Web Store Description — English (`en`)

> **Compliance Check**:
> - Zero third-party brand enumeration (`Yellow Argon`-safe)
> - Matches actual `v1.1.7` / `v1.2.0` scope, permissions, and privacy boundaries
> - Paste directly into Chrome Web Store Developer Dashboard → **Store Listing** → **English (`en`)**

```text
Turn what you read into context you can reuse.

ContextFlow is an open-source (MIT), local-first browser reading workbench built for long articles, technical documentation, and web-based research papers. Highlight passages without mutating page layouts, write margin notes with pasted screenshots, search everything offline, and export clean Markdown — no account required. When you want deeper synthesis or automatic vault sync, optionally connect the companion desktop app to invoke your own local AI agents and keep every article synced to a single living Markdown file.

CORE WORKBENCH (Extension only — zero setup, no cloud account)
• Zero-DOM 4-Color Highlights: Rendered via the browser's native CSS Custom Highlight API, so complex modern web apps never break and highlights restore reliably on reload.
• Spatial Hairline Tether: Quiet by default; hovering a highlight or jumping to a note draws a subtle 1px dashed curve that routes around inline text to connect the passage and its margin card, switching to an off-screen directional pill when scrolled out of view.
• Hover Peek & Instant Recolor: Even with the sidebar collapsed, hover any highlight to preview notes, switch across 4 colors in one click, or trigger an explanation without re-selecting text.
• Edge Minimap & Keyboard Stepping: A right-edge annotation rail maps every highlight proportionally across long pages, highlights active viewport cards, and steps cleanly via Alt+[ and Alt+].
• Offline Reading Library & Markdown Export: Search across saved quotes, questions, and notes with live keyword highlighting; copy or download source-linked Markdown anytime.
• Portable Local Backup: Export unencrypted JSON backups up to 32 MB per file (including valid records, answer revisions, and local images) with validated additive restore that preserves existing notes.

OPTIONAL CAPABILITIES (Pair with the open-source Desktop Companion)
• Go Beyond Single-Page Q&A (Chat2Agent): Instead of isolated single-page summaries, invoke your own installed local AI coding agents, custom LLM APIs, or local models to stream inline explanations, overviews, and multi-turn follow-ups (retaining up to 5 answer revisions) using external research and an independently authorized local notes folder. See our website for the full list of supported local agents and model interfaces. (Translation requires a configured LLM; the extension does not bundle free AI credits.)
• Continuous Single-File Vault Sync: Automatically sync quotes, annotations, screenshots, Q&A, and source metadata to your local Markdown folder or supported local note apps — updating the same file per article instead of creating duplicate clips. Sync works standalone without configuring AI.
• One-Click Native Pairing: The standalone desktop app bundles its runtime (no terminal setup required). Open it, click "Connect Desktop" in the extension, and confirm "Allow" in the desktop prompt.

TRY IN 30 SECONDS
Open the interactive practice page at https://pengheliu.github.io/ContextFlow/en/demo.html, highlight any sentence, add a margin note, and click Download in the sidebar to export clean Markdown.

PRIVACY, PERMISSIONS & TRANSPARENCY
1. Local-first, no reading cloud account: Reading records stay in extension-private storage and your own local directories. No ads, no user tracking, no telemetry. API keys remain inside your local service and are never uploaded to the publisher.
2. Explicit permission boundaries: Your note write destination and your local agent read folder are authorized separately. Newly added local agents start in a restricted read-only Safe mode. You can pause or re-enable ContextFlow per page or site at any time.
3. Independent desktop installers: Standalone macOS and Windows desktop packages are distributed via our website and GitHub Releases and are currently unsigned/unnotarized. Please read the official download page guidance before opening and never disable OS security protections.
4. External AI data boundary: Local-first does not mean all AI requests run offline. When you enable an external model or web-enabled local agent, selected text, questions, and authorized note excerpts are sent to the service you configure under its terms and pricing.
5. Scope & diagnostics: Export sanitized diagnostics (without articles, URLs, or keys) when reporting issues. Chrome internal pages, the Chrome Web Store, Chrome's built-in PDF viewer, and local file:// pages are not supported.

Website & Full Compatibility Matrix: https://pengheliu.github.io/ContextFlow/en/
Desktop Companion Downloads: https://pengheliu.github.io/ContextFlow/download.html
Open Source Repository (MIT): https://github.com/PengheLiu/ContextFlow
```

---

## 3. Full Chrome Web Store Description — Simplified Chinese (`zh_CN`)

> **Compliance Check**:
> - Strictly **ZERO third-party brand enumeration** (even cleaner `Yellow Argon` profile than `v1.1.7`, directing users to the official website for supported note apps and local agents)
> - Matches verified permissions, 32 MB backup ceiling, and unsigned desktop disclosure
> - Paste directly into Chrome Web Store Developer Dashboard → **Store Listing** → **中文（简体）(`zh_CN`)**

```text
把阅读，变成可复用的上下文。

ContextFlow 是一款开源（MIT）、本地优先的浏览器深度阅读工作台。你可以在网页原文旁零侵入高亮、写批注、粘贴截图、离线检索阅读库并一键导出标准 Markdown，全程无需注册云端账号；当需要更深入的问答或笔记自动同步时，再按需连接开源配套桌面端，调用本机 AI 助手检索域外资料并结合个人笔记回答问题，把同一篇文章的思考持续同步回自己的本地笔记库。

核心功能（仅安装扩展即可使用，无需账号或桌面服务）：
• 零侵入四色高亮：基于浏览器标准 Highlight API 渲染，不修改原网页 DOM 结构，不破坏现代网页排版，刷新页面自动恢复标注。
• 空间化原位批注与 1px 避让连线：选中正文即可写下判断或粘贴截图；展开侧栏时，1px 极细虚线自动绕开正文字形，将原文锚点与侧栏卡片安静相连，滚出视口自动切换为方向提示胶囊。
• 收起侧栏也能速览换色：鼠标悬停正文高亮即可预览批注、四色即点即换；正文右缘配备批注热力标尺，支持 Alt+[ / Alt+] 快速巡览整篇标注。
• 跨文章离线阅读库与 Markdown 导出：按原文、问题或笔记全文检索并实时高亮定位，一键复制或下载带原文来源与图片的 Markdown。
• 可移植本地备份与恢复：支持导出单份上限 32 MB 的未加密 JSON 完整备份（含有效记录、历史回答与本地图片），导入前完整校验并采用补充恢复，不覆盖已有笔记。

按需扩展能力（可选连接开源配套桌面端）：
• 从单页问答升级为多源上下文问答（Chat2Agent）：不再局限于当前单页正文，就地调用本机已安装的本地 AI Agent、自有大模型接口或本地模型进行流式解释、速览与多轮追问，保留最多 5 个历史回答版本，并支持结合域外检索与独立授权的个人笔记目录作答（完整兼容工具列表请见产品官网；划词翻译需配置语言模型；扩展不内置免费模型额度）。
• 单文件持续增量同步本地笔记库：将原文摘录、批注、截图、AI 追问与来源自动同步至你的本地 Markdown 目录或常用本地笔记软件，同一篇文章持续更新同一份文件，告别反复切窗复制与重复剪藏；仅同步笔记无需配置 AI。
• 一键原生配对，免命令行折腾：桌面端内置运行环境，从官网下载并打开后，在扩展中点击「连接桌面端」，于桌面弹窗确认「允许连接」即可完成配对。

30 秒快速体验：
打开免配置练习页 https://pengheliu.github.io/ContextFlow/demo.html ，拖选一句正文点击「批注」，写下想法并在右侧栏底部点「下载」即可导出干净的 Markdown。

数据、隐私与边界说明：
1. 本地优先、无云端账号：阅读记录保存在扩展私有存储与你的本机目录中，不含广告、不追踪行为、不采集遥测；模型与笔记凭据仅由你的本机服务持有，绝不上传给扩展发布者。
2. 权限显式分离：笔记写入目录与本地 Agent 读取目录分别授权，新接入的本地 Agent 默认采用受限只读安全模式；可随时按单个页面或站点停用与恢复扩展。
3. 桌面客户端说明：桌面端通过官网与开源仓库独立分发，提供 macOS 与 Windows 安装包（当前未使用商业代码签名与系统公证），首次打开可能触发系统安全拦截，请按官网下载页指引通过系统官方流程放行，切勿关闭系统保护。
4. 外部模型数据边界：本地优先不代表所有 AI 请求离线处理；启用外部模型接口或联网 Agent 时，选中正文、提问及你明确授权读取的笔记片段会发送至你自行配置的服务，相关费用与隐私条款由你与对应服务方确定。
5. 脱敏诊断与支持范围：支持导出脱敏诊断信息（不含文章、网址与密钥）；暂不支持浏览器内部页、扩展商店页、内置 PDF 阅读器及本地文件页。

产品官网与兼容列表：https://pengheliu.github.io/ContextFlow/
桌面客户端下载：https://pengheliu.github.io/ContextFlow/download.html
开源代码仓库（MIT）：https://github.com/PengheLiu/ContextFlow
```

---

## 4. Chrome Web Store Global Promo Video — YouTube Upload Package

> **Why Upload `assets/promo/promo.mp4` to YouTube?**
> Chrome Web Store Developer Dashboard (**Store Listing → Graphic assets → Promotional video**) accepts a single YouTube URL, displaying a playable video card **ahead of all screenshots** on the store page. Uploading `assets/promo/promo.mp4` as **Public** both powers the CWS video slot AND captures organic YouTube search traffic!
>
> **Upload Checklist**:
> 1. Source file: `assets/promo/promo.mp4` (`1920×1080`, `30fps`, exact duration `01:29` / `89.03s`).
> 2. Custom thumbnail: `assets/promo/readme-video-cover.jpg`.
> 3. Visibility: **Public** (recommended for search discovery; CWS also accepts Unlisted if you prefer).
> 4. Closed captions: Upload English (`.srt`) + Simplified Chinese (`.srt`) subtitles so global CWS visitors understand the narration immediately.
> 5. Copy the resulting `https://www.youtube.com/watch?v=...` URL into Chrome Web Store Developer Dashboard → **Store Listing** → **Promotional video**.

### YouTube Video Title

- **Global Bilingual Primary (`86 chars` — limit `100 chars`, recommended for CWS global slot)**:
  ```text
  ContextFlow: Local-First Chrome Reading Workbench — From Chat2HTML to Chat2Agent (MIT)
  ```
- **Chinese-Primary Alternative (`59 chars`)**:
  ```text
  ContextFlow（开源本地优先 Chrome 阅读工作台）：从 Chat2HTML 升级为 Chat2Agent
  ```

### YouTube Description (with Verified Exact Chapters `00:00`–`01:29`)

```text
Turn what you read into reusable context. ContextFlow is an open-source (MIT), local-first Chrome reading workbench with an optional macOS/Windows desktop companion.

Install Chrome Extension (Free · Zero Setup · No Account):
https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm

Try the 30-Second Interactive Demo (EN / ZH):
• English: https://pengheliu.github.io/ContextFlow/en/demo.html
• 中文: https://pengheliu.github.io/ContextFlow/demo.html

Resources & Downloads:
• Website (EN): https://pengheliu.github.io/ContextFlow/en/
• Website (ZH): https://pengheliu.github.io/ContextFlow/
• Desktop Companion Downloads (macOS ARM64/Intel & Windows x64/ARM64, MIT): https://pengheliu.github.io/ContextFlow/download.html
• GitHub Source Code (MIT): https://github.com/PengheLiu/ContextFlow

What ContextFlow Solves:
1. Zero-DOM Spatial Reading — Highlights use the native CSS Custom Highlight API (no DOM mutation, never breaks modern web apps), paired with a 1px hairline Bézier tether that routes around inline text, hover-peek 4-color recoloring, an edge minimap rail, Alt+[/] keyboard navigation, an offline Reading Library, Markdown export, and 32 MB JSON backup.
2. From Chat2HTML to Chat2Agent — Stop settling for isolated single-page AI summaries. Optionally connect the desktop companion to invoke 8 local coding agents (Claude Code, Codex CLI, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi), BYOK APIs, or Ollama — pulling web search plus an independently authorized local notes folder into inline Q&A.
3. Seamless Single-File Vault Sync — Continuously sync quotes, margin annotations, screenshots, and Q&A into one living Markdown file per article in Obsidian, local Markdown folders, or SiYuan.

Chapters:
00:00 Reading papers, docs & long articles in Chrome
00:05 Pain Point 1: Copy-paste friction between browser & notes
00:13 Pain Point 2: Why single-page "Chat2HTML" plugins hit a wall
00:21 ContextFlow: Upgrading from Chat2HTML to Chat2Agent
00:29 Zero-DOM highlights & inline margin annotations
00:37 Hover peek, 4-color recolor & edge minimap rail
00:45 1px hairline Bézier tether routing around text
00:49 Inline Chat2Agent: Web search + authorized local notes
00:57 Desktop companion: 8 local agents, BYOK APIs & Ollama (macOS / Windows)
01:13 One-click continuous Markdown sync to your local vault
01:21 Open source (MIT), local-first & how to get started

---
中文简介：
ContextFlow 是一款开源（MIT）、本地优先的浏览器深度阅读工作台：
- 仅装扩展即可体验零 DOM 侵入四色高亮（CSS Custom Highlight API）、1px 避让字形空间虚线、收起侧栏悬停换色、边缘批注热力标尺、离线阅读库与 Markdown 导出；
- 按需连接开源配套桌面端（支持 macOS / Windows，独立未签名分发），一键接入 8 款本地 Agent、自有 API 或 Ollama，实现 Chat2Agent 域外检索与个人笔记串联，并将同一篇文章持续增量同步回 Obsidian、本地 Markdown 目录或思源笔记。

#ContextFlow #ChromeExtension #LocalFirst #OpenSource #Obsidian #Markdown #AIAgent #PKM
```

### YouTube Tags (`295 chars` — limit `500 chars`, copy-paste directly)

```text
ContextFlow,Chrome extension,web highlighter,local-first,open source,Chat2Agent,AI reading assistant,Obsidian sync,Markdown notes,PKM,margin notes,CSS Custom Highlight API,Claude Code,Codex CLI,OpenCode,Ollama,SiYuan,arXiv reader,research workflow,browser productivity,深度阅读,网页高亮插件,本地优先,开源工具,思源笔记
```

---

## 5. Pre-Submission `Yellow Argon` Self-Audit Checklist

Run this checklist before saving **any** change in Chrome Web Store Developer Dashboard:

- [ ] **Title (`extName`)**: `<= 75` characters; no list of third-party products or comma-stuffed buzzwords.
- [ ] **Short Description (`extDesc`)**: `<= 132` characters; single crisp value proposition; zero third-party brand names.
- [ ] **Full Description (EN & ZH)**: Zero third-party brand lists (agents, LLM providers, note apps); points to `https://pengheliu.github.io/ContextFlow/` for full compatibility details.
- [ ] **Store Screenshots & Promo Tiles (`440×280`, `1400×560`, `1280×800`)**: No logo walls or lists of third-party brand names baked into graphic banners.
- [ ] **Reviewer Test Instructions**: Keep concise and factual; reference `demo.html` and `download.html` without enumerating third-party tools.
- [ ] **Privacy Practices Tab**: Never tick *"Does not collect or use user data"*; keep declarations aligned with `https://pengheliu.github.io/ContextFlow/privacy.html` (website content, current page URL/title, local pairing & user-configured credentials).
