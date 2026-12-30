# Microsoft Edge Add-ons 上架全套资料包（可直接一键粘贴提交）

本文件面向 **Microsoft Partner Center → Microsoft Edge Add-ons**，用于将 ContextFlow 笺流零代码移植、15 分钟内完成提审上架。

> **核心分发红利**：Microsoft Edge 在中国桌面端份额极高，且 **Edge Add-ons 商店国内免梯子一键安装 + 自动更新**，同类竞品数量不到 Chrome 商店的 1/10；同一份 MV3 扩展包（`manifest_version: 3`，支持 `CSS.highlights`、`nativeMessaging`、`_locales/en` + `_locales/zh_CN`）可直接上传，无需额外维护独立代码分支。

---

## 0. 提审前 15 分钟操作清点（Partner Center Checklist）

1. **构建并核对上传包**：
   - 运行 `npm run build:store` 生成冻结 ZIP 包（当前对应源码 `v1.2.1`；若合并 Phase A 改进后发版，则上传升级版本号后的最新 ZIP）。
   - 核对包内包含 `manifest.json`（无 `key` 字段）、`_locales/en/messages.json`、`_locales/zh_CN/messages.json`、`privacy.html`、`options.html` 及 16/32/48/128 PNG 图标。
2. **上传路径**：登录 [Microsoft Partner Center — Edge Extensions](https://partner.microsoft.com/dashboard/microsoftedge/overview) → **Create new extension** → 上传 ZIP。
3. **Properties（属性页）**：
   - **Category（主类目）**：`Productivity`（效率工具）
   - **Website URL（官网地址）**：`https://pengheliu.github.io/ContextFlow/`（英文页：`https://pengheliu.github.io/ContextFlow/en/`）
   - **Support Contact / Support URL（支持网址）**：`https://github.com/PengheLiu/ContextFlow/issues`
   - **Privacy Policy URL（隐私政策）**：`https://pengheliu.github.io/ContextFlow/privacy.html`（英文页：`https://pengheliu.github.io/ContextFlow/en/privacy.html`）
   - **Availability（可见性）**：`Public`（公开可见，全部国家/地区）
4. **Store Listings（商店展示页）**：
   - 添加两套语言：**English (United States)**（`en-US`，默认回退）与 **Chinese (Simplified)**（`zh-CN`）。
   - 直接复制下方第 1、2 节文案，粘贴进对应字段。
   - **视觉素材上传**（尺寸与 Chrome 商店完全通用，使用新版实拍素材）：
     - 商店图标（Logo）：`300×300` PNG（或使用包内 `128×128` 图标高清导出）
     - 商店截图（Screenshots，1280×800 PNG，5 张）：`store/media/01-*.png` 至 `05-*.png`（英文 Listing 可上传 `store/media/en/` 英文组）
     - 小宣传图（Small promo tile，440×280 PNG）：`store/media/small-promo-440x280.png`
     - 大宣传图（Large promo tile，1400×560 PNG，可选）：若有则同步上传
     - YouTube 演示视频链接（可选）：上传 35 秒英文实机演示后填入
5. **Notes for certification（审核测试说明）**：直接复制第 3 节英文审核说明粘贴提交。

---

## 1. 简体中文商店资料（Chinese Simplified · `zh-CN`）

> **关于扩展名称的提示**：Edge Partner Center 默认会从扩展包 `_locales/zh_CN/messages.json` 读取 `extName`（`ContextFlow 笺流：网页高亮批注与本地 Markdown 笔记`，36 字符）；若后台允许单独编辑展示副标/标题，可使用下方推荐展示名，并务必在简短描述、完整描述与搜索词中填满 `Obsidian / 思源笔记 / Markdown / arXiv / 本地 AI` 高意图词。

### 推荐展示名称（Display Name，≤75 字符）

```text
ContextFlow 笺流：网页高亮批注直写 Obsidian 与思源笔记
```
*(38 字符；若 Partner Center 锁定读取 `manifest.json`，则自动显示 `ContextFlow 笺流：网页高亮批注与本地 Markdown 笔记`，36 字符)*

### 简短描述（Short Description，≤132 字符，实测 80 字符）

```text
别只收藏不看。划词批注，直接长进你的 Obsidian 与思源笔记：免账号四色高亮、原位图文批注、离线 KaTeX 公式、跨文章阅读库与本地 AI 对照旧笔记。
```

### 搜索词（Search Terms，最多 7 项，每项 ≤30 字符）

```text
网页高亮批注
Obsidian 网页批注
思源笔记
Markdown 笔记
arXiv 论文批注
本地 AI 阅读
离线阅读库
```

### 完整描述（Detailed Description，可直接整段粘贴）

```text
别只收藏不看。划词批注，直接长进你的 Obsidian。

收藏夹越存越满，是因为普通剪藏只留下了网页原文，没留住你读完那一刻的判断。ContextFlow 笺流是一款 MIT 开源免费、免账号的本地优先网页高亮与原位批注工具，专为技术长文、开发文档与 arXiv HTML 网页论文打造。

【装完扩展即用——免账号、免云端、免桌面端】
• 零侵入四色网页高亮：基于浏览器标准 CSS Custom Highlight API 渲染，不改写原网页 DOM，不破坏 React / Vue 站点或论文数学公式排版；重访页面自动恢复锚点定位。
• 沉浸式原位边栏批注与离线 KaTeX：拖选正文即可在原文旁写想法、渲染 LaTeX 数学公式或粘贴截图；展开侧栏以 1px 避让字形细虚线相连原文与卡片；收起侧栏也可悬停高亮速览与一键换色，配合右缘批注标尺与 Alt+[ / Alt+] 键盘巡览。
• 一键直达 Obsidian 与自由导出：无需桌面端即可通过 obsidian://new 一键发送到 Obsidian，随时复制或下载带原文来源的结构化 Markdown，或一键生成高清「笺流」阅读分享卡片 PNG。
• 跨文章离线阅读库：按原文、问题或批注全文检索并回跳原页；支持单份上限 32 MB 的本地 JSON 完整备份与增量补充恢复（不覆盖已有内容）。

【按需连接桌面端——解锁本地 AI 对照旧笔记与持续增量同步】
• 带着历史笔记的本地 AI 问答：不止围绕当前单页作答。连接免费桌面端（内置运行环境，无需 Node.js 或命令行）后，直接在原文旁调用你本机已安装的 Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi，或接入自有 API 与本地 Ollama / LM Studio，一键「对照我的笔记」在授权只读目录中比对旧观点，并保留最多 5 个历史回答版本。
• Obsidian 与思源笔记持续单文件同步：支持写入 Obsidian Vault、本地 Markdown 目录与思源笔记（本地 Kernel API 自动探活），同一篇文章隔周补充批注持续幂等更新同一份文档，避免重复剪藏副本；仅同步笔记无需配置 AI。

【60 秒上手体验】
打开互动练习页 https://pengheliu.github.io/ContextFlow/demo.html ，拖选一句正文点「批注」，写下你的想法，在侧栏底部点击「Obsidian」或「下载」即可体验完整闭环。

【隐私与边界说明】
• 本地优先、零遥测：阅读数据保存在浏览器私有存储与你自己的本机目录，无云端阅读账号、无广告、无数据追踪；写入目录与 AI 只读笔记目录分开授权，可按页面或整站随时停用。
• 外部模型与独立桌面端：仅在你主动发起 AI 请求时向自行配置的模型或助手发送选区与授权笔记片段（模型费用由对应服务商决定）；桌面客户端独立分发（macOS / Windows 安装包均未购商业代码签名，首次打开请查看官网下载页指引）。
• 支持范围：支持桌面端普通 HTTP/HTTPS 网页（论文推荐阅读 HTML 正文版）；暂不支持浏览器内部页面、内置 PDF 阅读器与本地 file:// 文件页。

官网与在线试玩：https://pengheliu.github.io/ContextFlow/
桌面端下载：https://pengheliu.github.io/ContextFlow/download.html
开源代码与反馈：https://github.com/PengheLiu/ContextFlow
```

---

## 2. English Store Listing（`en-US` · Default Fallback）

### Recommended Display Name (≤75 chars)

```text
ContextFlow: Highlight the Web Straight into Obsidian & Markdown
```
*(64 chars; if Partner Center locks display name to `manifest.json`, it automatically uses `ContextFlow: Web Highlighter & Markdown Notes`, 45 chars)*

### Short Description (≤132 chars — exact length: 127 chars)

```text
Stop hoarding unread clips. Highlight the web straight into Obsidian & Markdown—no account, offline library, optional local AI.
```

### Search Terms (7 items, each ≤30 chars)

```text
web highlighter
obsidian notes
markdown annotations
arxiv paper reader
local ai reader
siyuan notes
offline reading library
```

### Detailed Description (Copy-Paste Ready)

```text
Stop hoarding unread clips. Highlight the web straight into Obsidian.

Bookmarks gather dust because full-page clippers only archive raw text—never the judgment you had while reading. ContextFlow is a free, MIT open-source, no-account web highlighter and inline margin workbench built for technical articles, documentation, and arXiv HTML research papers.

WORKS IMMEDIATELY AFTER INSTALL (NO ACCOUNT, NO CLOUD, NO DESKTOP APP):
• Zero-DOM 4-color highlights: Powered by the standard CSS Custom Highlight API—never mutates page DOM or breaks complex apps or math formulas. Anchors restore automatically when you revisit an article.
• Immersive margin notes & offline KaTeX: Capture margin thoughts, LaTeX math rendered offline, and pasted screenshots right beside the text. Open the sidebar for 1px glyph-avoiding hairline tethers and a right-edge minimap (Alt+[ / Alt+]), or keep it closed and hover highlights to peek and recolor in one click.
• One-click Send to Obsidian, Markdown export & Quote Cards: Send clean notes straight to Obsidian via obsidian://new with zero desktop companion, copy/download source-linked Markdown, or export 2× HiDPI PNG Reading Quote Cards (Paper / Dark themes).
• Cross-article offline Reading Library: Full-text search across every annotated article with jump-back to source, plus up to 32 MB unencrypted local JSON backup and non-destructive additive restore.

OPTIONAL POWER-UPS (FREE LOCAL DESKTOP COMPANION — ZERO TERMINAL SETUP):
• Local AI agents grounded in your vault: Go beyond single-page chat sidebars. Pair the optional Desktop Companion to invoke local coding agents already on your machine—Claude Code, Codex, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi—plus BYOK APIs or local Ollama / LM Studio. Use one-click "Compare with my notes" across your authorized read-only vault and keep up to 5 answer revisions.
• Living single-file sync to Obsidian & SiYuan Notes: Idempotently update one Markdown file per article in your Obsidian vault or local folder, or sync natively to SiYuan Notes via its local Kernel API—revisiting an article weeks later updates the exact same note cleanly. Sync works independently without configuring AI.

TRY IN 60 SECONDS:
Open https://pengheliu.github.io/ContextFlow/en/demo.html, highlight a sentence, add a margin note, and click "Obsidian" or "Download" in the sidebar footer.

PRIVACY & SCOPE:
• Local-first & zero telemetry: Reading notes live in extension-private storage and your own folders. No sign-up, no ads, no tracking. Write destinations and optional AI read folders are authorized separately, with per-page and per-site disable controls.
• External AI & optional desktop installers: Passages and authorized note excerpts are sent only to the model or local agent you explicitly configure (provider billing applies; translation requires an LLM). Separate macOS/Windows desktop installers are currently unsigned—follow the official download page guidance without disabling OS protections.
• Supported pages: Standard desktop HTTP/HTTPS web pages (prefer HTML versions for academic papers). Browser internal pages, built-in PDF viewer, and local file:// pages are not supported.

Website & Zero-Install Sandbox: https://pengheliu.github.io/ContextFlow/en/
Desktop Companion Downloads: https://pengheliu.github.io/ContextFlow/en/download.html
Source Code & Support: https://github.com/PengheLiu/ContextFlow
```

---

## 3. Certification Notes（Partner Center 审核测试说明 · 直接粘贴）

> 在 Partner Center 的 **Notes for certification** 框内整段粘贴下方英文说明（账号/密码字段留空，因为扩展免登录即可测试全部核心功能）：

```text
No login, account, or desktop companion is required to test core functionality.

1. Core test flow (standalone extension):
   - Open https://pengheliu.github.io/ContextFlow/en/demo.html (or Chinese https://pengheliu.github.io/ContextFlow/demo.html).
   - Select any sentence in the article and click "Annotate" or pick a highlight color from the floating toolbar.
   - Write a margin note (optional: paste an image), reload the page, and verify highlights and annotations persist locally in extension IndexedDB.
   - Open the right-hand sidebar to verify: Markdown Copy / Download, Send to Obsidian (obsidian://new), Reading Quote Card PNG export, and full-text search + JSON backup inside "Reading Library".
   - Switch browser UI language between English and Simplified Chinese to verify bundled _locales/en and _locales/zh_CN localization.
   - Click the toolbar icon on an already-open standard http/https tab to verify on-demand injection via activeTab/scripting without reloading the page.

2. Permission justifications & no remote code:
   - storage: Saves per-site preferences, update check state, and optional local companion pairing credentials in extension-private TRUSTED_CONTEXTS storage (never chrome.storage.sync).
   - activeTab & scripting: Injects the bundled local app.js only when the user clicks the toolbar icon on a tab opened prior to installation.
   - alarms: Periodically fetches the static public version manifest at https://pengheliu.github.io/ContextFlow/updates.json (data only; no user info, URLs, or telemetry sent; no remote code executed).
   - nativeMessaging & http://127.0.0.1/*: Used strictly when the user explicitly pairs the optional local ContextFlow Desktop Companion (loopback only) for local AI queries and note sync. Core highlighting, library, and Markdown export work 100% offline without it.
   - Uninstall URL: Points to https://pengheliu.github.io/ContextFlow/feedback.html, a static zero-script page with no query parameters or identifiers.
   - Zero remote code: All scripts, localization files, Markdown parser, and KaTeX renderer are bundled inside the package.

3. Optional Desktop Companion test:
   - Independent installers (currently unsigned, open-source MIT) are published at https://pengheliu.github.io/ContextFlow/en/download.html if reviewers wish to verify local pairing ("Connect Desktop" -> local confirmation dialog).
```

---

## 4. 审核通过后的同步回填清单（Post-Approval Sync · 2026-12-30 已完成）

已于 **2026-12-30** 核实 Edge Add-ons `v1.2.2` 过审上线，正式商店链接为 `https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb`（Store ID：`0RDCKF19HDJ9`），已完成回填：

- [x] `store/index.html` & `store/en/index.html`：将首屏 `.release-notice` 与安装步骤中的「Edge 商店即将推出」/ `Edge Add-ons coming soon` 升级为真实直达链接。
- [x] `README.md` & `README.en.md`：将首屏与快速开始中的 `Edge 商店（即将上线）` / `Edge Add-ons (Coming Soon)` 替换为真实商店安装链接，并补充 Obsidian 官方插件入口。
- [x] `docs/UPDATES.md`：按仓库发布协作规范登记 Edge Add-ons 与 Obsidian 官方社区插件同步流程。
- [x] `docs/growth/metrics-log.md`：记录 Edge Add-ons 与 Obsidian 官方插件安装追踪数据。
