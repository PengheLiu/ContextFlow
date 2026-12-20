# ContextFlow Chrome Web Store ASO & Bilingual Metadata Kit (`v1.2.0` / `v1.2.1` · `Yellow Argon`-Safe)

> **Policy Origin & Zero-Tolerance Guardrail**:
> On 2026-12-12, ContextFlow `v1.1.7` was temporarily rejected under Chrome Web Store policy **Spam and Placement in the Store (Reference ID: `Yellow Argon`)** due to enumerating third-party local agent brand names in the store listing and screenshots. Removing third-party brand lists led to immediate same-day approval on 2026-12-14, and `v1.2.0` (bilingual `_locales`, Option A「朱笺引流」brand icon, SiYuan Notes parity) was approved and published on 2026-12-19.
>
> **Strict Rule Enforced Across ALL CWS Metadata & Copy (and Automated in `test/store-build.test.mjs` + `test/i18n.test.mjs`)**:
> - **ZERO third-party brand names** inside `extName` or `extDescription` (`en` and `zh_CN`) — no note apps, no AI agents, no LLM providers, no competitors.
> - **ZERO third-party AI agent / LLM brand lists, competitor names, or retired jargon** inside full Chrome Web Store descriptions (`store/LISTING.en.md`, `store/LISTING.zh-CN.md`) or promo screenshots. In the full description body, only natural functional mentions of direct note integrations (`Obsidian` via `obsidian://new` & vault sync; `SiYuan Notes` / `思源笔记` via local Kernel API) are allowed; direct readers to the official website for the full local AI / model compatibility matrix.
> - **Hard CWS Limits**: Extension Name `<= 75 chars`, Short Description (`extDescription`) `<= 132 chars`, zero keyword clouds, zero fake claims, transparent privacy and unsigned-installer disclosures.

---

## 1. Active `_locales` Metadata (`v1.2.0` / `v1.2.1` ASO Baseline)

> Note: `manifest.json` uses `"default_locale": "en"`, `"name": "__MSG_extName__"`, `"description": "__MSG_extDescription__"`, and `"action": { "default_title": "__MSG_actionTitle__" }`. `test/store-build.test.mjs` enforces 100% verbatim sync between `_locales/*/messages.json` and `store/LISTING.*.md`, exact character limits, and zero third-party brand leakage.

### 1A. `extension/_locales/en/messages.json`

- **`extName` length**: `62 chars` (limit: `75 chars`) — **PASS**
- **`extDescription` length**: `124 chars` (limit: `132 chars`) — **PASS**
- **Third-party brands inside strings**: `0` — **`Yellow Argon` PASS**

```json
{
  "extName": {
    "message": "ContextFlow: Web Highlighter, Markdown Notes & Local AI Reader",
    "description": "Extension name shown in Chrome Web Store and Chrome Extensions."
  },
  "extDescription": {
    "message": "Highlight & annotate web pages with margin notes, offline reading library & Markdown export. Optional local AI & vault sync.",
    "description": "Short summary shown in Chrome Web Store search and extension details."
  },
  "actionTitle": {
    "message": "ContextFlow: Toggle Reading Margin",
    "description": "Tooltip for the browser toolbar icon."
  }
}
```

---

### 1B. `extension/_locales/zh_CN/messages.json`

- **`extName` length**: `42 chars` (limit: `75 chars`) — **PASS**
- **`extDescription` length**: `99 chars` (limit: `132 chars`) — **PASS**
- **Third-party brands inside strings**: `0` — **`Yellow Argon` PASS**

```json
{
  "extName": {
    "message": "ContextFlow 笺流：网页高亮批注、Markdown 笔记与本地 AI 阅读",
    "description": "Chrome 商店与扩展管理页中显示的扩展名称。"
  },
  "extDescription": {
    "message": "开源免费的本地优先网页高亮与划线批注工具：零侵入四色标记、原位图文批注、离线阅读库与 Markdown 导出；可选连接桌面端，调用本地 AI 助手对照历史笔记，并将阅读记录持续增量同步到本地知识库。",
    "description": "Chrome 商店搜索与扩展详情展示的简介。"
  },
  "actionTitle": {
    "message": "ContextFlow 笺流：开合阅读边栏",
    "description": "浏览器工具栏图标的悬浮提示。"
  }
}
```

---

## 2. Full Chrome Web Store Description — English (`en`)

> **Compliance Check (`store/LISTING.en.md` Mirror)**:
> - Zero third-party AI agent / LLM brand lists, zero competitor names (`Yellow Argon`-safe)
> - Front-loaded high-intent keywords: `web highlighter`, `annotate web pages`, `margin annotation`, `technical docs`, `HTML research papers`, `Markdown notes`
> - Direct functional mentions limited strictly to `Obsidian` (`obsidian://new` & vault sync) and `SiYuan Notes` (local Kernel API)
> - EN Store URLs:
>   - Homepage: `https://pengheliu.github.io/ContextFlow/en/`
>   - Practice Article: `https://pengheliu.github.io/ContextFlow/en/demo.html`
>   - Desktop Companion: `https://pengheliu.github.io/ContextFlow/en/download.html`
>   - Privacy Policy: `https://pengheliu.github.io/ContextFlow/en/privacy.html`
>   - Support: `https://github.com/PengheLiu/ContextFlow/issues`
> - Paste directly into Chrome Web Store Developer Dashboard → **Store Listing** → **English (`en`)**

```text
Highlight & annotate web pages beside the original text—turning deep reading into clean Markdown notes you own.

ContextFlow is an open-source, local-first web highlighter and margin annotation workbench built for long-form articles, technical docs, and HTML research papers. Highlight and annotate web pages directly beside the passage, write inline margin notes with pasted screenshots, search your offline reading library, and export clean Markdown notes right after install—including one-click Send to Obsidian via `obsidian://new` with zero account or desktop app required. Optionally pair with the local Desktop Companion to query your own local AI assistant against your authorized local notes and continuously update a single Markdown note per article in your Obsidian vault, local Markdown folder, or SiYuan Notes (via local Kernel API). Complements full-page bookmarking tools: archivers save raw pages, while ContextFlow captures your ongoing reading thoughts.

Core features (work immediately after install — no account, no cloud, no desktop app required):
- Non-destructive 4-color highlights: Rendered via the standard CSS Custom Highlight API without mutating page DOM or breaking layouts; anchors automatically restore when you revisit an article.
- Inline margin annotation & reading sidebar: Select text to jot down thoughts or paste screenshots right beside the passage. Hover highlights to preview and recolor in place; expand the sidebar to review notes in reading order with keyboard stepping (Alt+[ and Alt+]).
- One-click Send to Obsidian & Markdown notes export: Copy or download clean Markdown with source links and images offline, or send straight to Obsidian via `obsidian://new` with zero desktop companion required.
- Shareable editorial Reading Quote Cards: Turn any highlight and margin note into a crisp 2× HiDPI PNG card (Paper / Dark themes) rendered locally on HTML5 Canvas — copy to clipboard or download PNG.
- Offline Reading Library & local backup: Full-text search across every annotated article with match highlighting, plus up to 32 MB unencrypted JSON backup and additive restore (preserving existing records and images).

Optional capabilities (when paired with the ContextFlow Desktop Companion):
- Local AI assistant with your own notes: Go beyond the single webpage. Invoke your own installed local AI assistant, local model, or personal API key right beside the passage for streaming explanations, article briefs, and follow-up questions—including one-click "Compare with my notes" across your authorized note directory, keeping up to 5 saved answer revisions. See our official website for the full list of compatible local assistants and model interfaces. Translation requires a configured LLM; ContextFlow does not bundle paid model credits.
- Continuous single-file vault sync: Keep one clean Markdown document per article updated in your Obsidian vault, local Markdown folder, or SiYuan Notes (via local Kernel API) as you revisit and add thoughts—no duplicate copies. Note sync works independently without configuring AI.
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
Privacy Policy: https://pengheliu.github.io/ContextFlow/en/privacy.html
```

---

## 3. Full Chrome Web Store Description — Simplified Chinese (`zh_CN`)

> **Compliance Check (`store/LISTING.zh-CN.md` Mirror)**:
> - Zero third-party AI agent / LLM brand lists, zero competitor names (`Yellow Argon`-safe)
> - Front-loaded high-intent keywords: `网页高亮`, `原位批注`, `划线批注`, `技术文档`, `网页论文`, `Markdown 笔记`
> - Direct functional mentions limited strictly to `Obsidian` (`obsidian://new` 与目录同步) and `思源笔记` (本地 Kernel API 同步)
> - ZH Store URLs:
>   - 产品官网：`https://pengheliu.github.io/ContextFlow/`
>   - 练习文章：`https://pengheliu.github.io/ContextFlow/demo.html`
>   - 桌面客户端：`https://pengheliu.github.io/ContextFlow/download.html`
>   - 隐私政策：`https://pengheliu.github.io/ContextFlow/privacy.html`
>   - 问题反馈：`https://github.com/PengheLiu/ContextFlow/issues`
> - Paste directly into Chrome Web Store Developer Dashboard → **Store Listing** → **中文（简体）(`zh_CN`)**

```text
在网页原文旁完成网页高亮与划线批注，把深度阅读沉淀为你自己的 Markdown 笔记。

ContextFlow 笺流是一款开源免费的本地优先网页高亮与原位批注工作台，专为长文阅读、技术文档与网页论文打造。无需注册账号或上传云端，装完扩展即可在网页原文旁零侵入四色高亮、原位划线批注、粘贴截图，随时在离线阅读库中检索回顾，并将结构化 Markdown 笔记一键发送到 Obsidian（通过 obsidian://new）或下载留存；可选连接配套桌面端后，还能在原文旁调用你自己的本地 AI 助手检索历史笔记对照追问，并将同一篇文章的持续阅读增量写回 Obsidian、本地 Markdown 目录或思源笔记（通过本地 Kernel API）。与全文存档类工具共存互补：前者负责留存原始网页，笺流负责沉淀你自己的思考过程。

核心功能（仅安装扩展即可使用，无需注册账号或桌面端）：
- 零侵入四色网页高亮：基于标准 CSS Custom Highlight API 渲染，不破坏原网页排版，刷新或再次访问页面自动恢复锚点定位。
- 原位划线批注与空间阅读边栏：选中正文即可在原文旁写下想法或粘贴截图；悬停高亮随时换色回看；展开侧栏以极细连线与边缘标尺快速巡览，支持 Alt+[ / Alt+] 快捷键步进。
- 一键导出 Markdown 笔记与分享：支持复制或下载带来源链接与图片的 Markdown，无需桌面端即可通过 obsidian://new 一键发送到 Obsidian，或把精彩摘录与批注渲染为高分辨率阅读分享卡片 PNG。
- 跨文章离线阅读库：按原文、问题或笔记全文检索并高亮匹配，支持导出单份上限 32 MB 的未加密 JSON 完整备份（含有效记录、历史回答与图片），校验后增量补充恢复，不覆盖已有内容。

按需扩展能力（可选连接配套桌面端）：
- 带着历史笔记的本地 AI 问答：不再局限于当前单页正文，可在原文旁就地调用你本机已安装的本地 AI 助手、自有模型 API 或本地模型进行流式解释、文章速览与多轮追问，一键「对照我的笔记」检索授权目录中的相关概念与观点冲突，并保留最多 5 个历史回答版本（完整兼容工具列表见官网；划词翻译需配置 LLM；扩展不内置免费模型额度）。
- 持续单文件增量同步：将原文摘录、批注、AI 追问与来源同步至 Obsidian、本地 Markdown 目录或思源笔记（本地 Kernel API），同一篇文章反复回读持续更新同一份文档，避免重复副本；仅同步笔记无需配置 AI。
- 一键本地配对、免命令行配置：桌面客户端内置运行环境，从官网下载并打开后，在扩展点击「连接桌面端」，于桌面弹窗确认「允许连接」即可完成配对。

首次体验：打开练习页 https://pengheliu.github.io/ContextFlow/demo.html ，拖选一句正文点「批注」，写下想法并在右侧栏底部点「下载」即可导出 Markdown。

使用前请了解：
1. 本地优先、无云端账号：阅读记录保存在扩展私有存储与你自己的本机目录，不含广告或遥测；模型密钥仅由你自己的本地服务持有，不上传给扩展发布者。
2. 权限显式分离：笔记写入目录与本地 Agent 读取目录分别授权，新接入的本地 Agent 默认采用受限只读模式；可按页面或站点随时停用与恢复。
3. 桌面客户端说明：桌面客户端独立分发，提供 macOS 与 Windows 安装包（均未使用 Developer ID 签名、未通过 Apple 公证），首次打开可能触发系统拦截提示，请先阅读官网下载页指引，切勿关闭系统保护。
4. 数据处理边界：本地优先不代表所有请求离线处理；启用外部模型或联网 Agent 时，选中内容、问题及授权读取的笔记会发送至你自行配置的服务，相关费用和隐私规则由你与对应服务方确定。
5. 脱敏诊断与适用范围：支持导出脱敏诊断信息（不含文章、网址或密钥）；暂不支持 Chrome 内部页面、Chrome Web Store、内置 PDF 阅读器及本地文件页面。

产品官网与演示：https://pengheliu.github.io/ContextFlow/
桌面端下载：https://pengheliu.github.io/ContextFlow/download.html
隐私政策：https://pengheliu.github.io/ContextFlow/privacy.html
```

---

## 4. Chrome Web Store Global Promo Video — YouTube Upload Package (`1:38` EN / `1:41` ZH)

> **Why Upload the `v1.2` Product Walkthrough to YouTube?**
> Chrome Web Store Developer Dashboard (**Store Listing → Graphic assets → Promotional video**) accepts a single YouTube URL, displaying a playable video card **ahead of all screenshots** on the store page. Use the **English `1:38` walkthrough (`assets/promo/promo-en.mp4`)** for the primary global CWS video slot, and upload the **Chinese `1:41` walkthrough (`assets/promo/promo.mp4`)** for Chinese channels / playlists.
>
> **Upload Checklist**:
> 1. **English Primary (CWS Global Slot)**: `assets/promo/promo-en.mp4` (`1920×1080`, `30fps`, duration **`1:38`**, English voiceover + subtitles) · Thumbnail: `assets/promo/readme-video-cover-en.jpg`.
> 2. **Chinese Version**: `assets/promo/promo.mp4` (`1920×1080`, `30fps`, duration **`1:41`**, Chinese voiceover + subtitles) · Thumbnail: `assets/promo/readme-video-cover.jpg`.
> 3. Visibility: **Public** (recommended for search discovery; CWS also accepts Unlisted if preferred).
> 4. Closed captions: Verify English and Simplified Chinese captions so global CWS visitors understand the walkthrough immediately.
> 5. Paste the resulting `https://www.youtube.com/watch?v=...` URL into Chrome Web Store Developer Dashboard → **Store Listing** → **Promotional video**.

### YouTube Video Title

- **English Primary for CWS Global Slot (`72 chars` — limit `100 chars`)**:
  ```text
  ContextFlow: Local-First Web Highlighter, Margin Notes & Local AI Reader
  ```
- **Chinese Version (`54 chars`)**:
  ```text
  ContextFlow 笺流：开源本地优先网页高亮批注、Markdown 笔记与本地 AI 阅读（1:41）
  ```

### YouTube Description (EN `1:38` Primary / ZH `1:41` Summary)

```text
Highlight & annotate web pages beside the original text—turning deep reading into clean Markdown notes you own. ContextFlow is an open-source (MIT), local-first Chrome web highlighter & margin annotation workbench with an optional macOS/Windows desktop companion.

Install Chrome Extension (Free · Open Source · No Account):
https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm

Try the 60-Second Interactive Demo (EN / ZH):
• English: https://pengheliu.github.io/ContextFlow/en/demo.html
• 中文: https://pengheliu.github.io/ContextFlow/demo.html

Resources, Privacy & Downloads:
• Website & Full Compatibility Matrix (EN): https://pengheliu.github.io/ContextFlow/en/
• Website (ZH): https://pengheliu.github.io/ContextFlow/
• Desktop Companion Downloads (EN — macOS ARM64/Intel & Windows x64/ARM64): https://pengheliu.github.io/ContextFlow/en/download.html
• Desktop Companion Downloads (ZH): https://pengheliu.github.io/ContextFlow/download.html
• Privacy Policy (EN): https://pengheliu.github.io/ContextFlow/en/privacy.html
• Privacy Policy (ZH): https://pengheliu.github.io/ContextFlow/privacy.html
• GitHub Source Code (MIT): https://github.com/PengheLiu/ContextFlow

What ContextFlow v1.2 Delivers (1:38 EN / 1:41 ZH Walkthrough):
1. Non-Destructive Web Highlighter & Inline Margin Notes — Built on the native CSS Custom Highlight API (zero DOM mutation), with 4-color highlights, pasted screenshots, hover-peek recoloring, 1px spatial hairline tether, edge minimap rail, Alt+[/] keyboard navigation, shareable 2× PNG Reading Quote Cards, offline Reading Library, one-click Send to Obsidian (`obsidian://new`), and 32 MB portable JSON backup.
2. Local AI Assistant with Your Own Notes — Optionally pair the open-source Desktop Companion to invoke your own local AI assistant, local model, or personal API key right beside the passage, including one-click "Compare with my notes" over an independently authorized read-only notes directory (see website for the full list of supported local assistants and model interfaces).
3. Continuous Single-File Vault Sync — Keep one living Markdown file per article continuously updated in your Obsidian vault, local Markdown folder, or SiYuan Notes (via local Kernel API) without duplicate copies.

---
中文简介（1:41 实机演示）：
ContextFlow 笺流是一款开源（MIT）、本地优先的浏览器网页高亮与原位批注工作台：
- 仅装扩展即可体验零侵入四色网页高亮（CSS Custom Highlight API）、原位图文批注、1px 空间连线、悬停换色、边缘标尺、高分辨率阅读分享卡片、离线阅读库、Markdown 导出与免桌面端一键发送到 Obsidian（obsidian://new）；
- 按需连接开源配套桌面端（支持 macOS / Windows 四端独立安装包），一键调用你自己的本地 AI 助手对照历史笔记，并将同一篇文章的持续阅读增量写回 Obsidian、本地 Markdown 目录或思源笔记（本地 Kernel API）。

#ContextFlow #ChromeExtension #WebHighlighter #LocalFirst #OpenSource #Obsidian #SiYuan #Markdown #PKM
```

### YouTube Tags (`270 chars` — limit `500 chars`, copy-paste directly)

```text
ContextFlow,Chrome extension,web highlighter,annotate web pages,margin notes,local-first,open source,Markdown notes,Obsidian sync,SiYuan Notes,offline reading library,local AI reader,CSS Custom Highlight API,research workflow,technical docs,深度阅读,网页高亮,划线批注,本地优先,开源工具,思源笔记
```

---

## 5. Pre-Submission `Yellow Argon` Self-Audit Checklist

Run `export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin && node --test test/i18n.test.mjs && node test/store-build.test.mjs` and verify every item below before saving **any** change in Chrome Web Store Developer Dashboard:

- [ ] **Title (`extName`)**: `<= 75` characters (`en`: 62, `zh_CN`: 42); **zero** third-party brand names or comma-stuffed buzzwords.
- [ ] **Short Description (`extDescription`)**: `<= 132` characters (`en`: 124, `zh_CN`: 99); crisp value proposition; **zero** third-party brand names.
- [ ] **Full Description (EN & ZH)**: **Zero** third-party AI agent / LLM brand lists, **zero** competitor names, **zero** retired jargon; points to `https://pengheliu.github.io/ContextFlow/en/` and `https://pengheliu.github.io/ContextFlow/` for full compatibility details.
- [ ] **Store Screenshots & Promo Tiles (`440×280`, `1400×560`, `1280×800`)**: No logo walls or lists of third-party brand names baked into graphic banners.
- [ ] **Promotional Video**: `1:38` English walkthrough (`assets/promo/promo-en.mp4`) linked in CWS global slot; `1:41` Chinese walkthrough (`assets/promo/promo.mp4`) synced on Chinese channels.
- [ ] **Reviewer Test Instructions**: Keep concise and factual; reference `demo.html` and `download.html` without enumerating third-party tools.
- [ ] **Privacy Practices Tab**: Never tick *"Does not collect or use user data"*; keep declarations aligned with `https://pengheliu.github.io/ContextFlow/en/privacy.html` (EN) and `https://pengheliu.github.io/ContextFlow/privacy.html` (ZH) — website content, current page URL/title, local pairing & user-configured credentials.
