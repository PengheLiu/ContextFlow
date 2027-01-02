# ContextFlow 笺流 v2.0.0 — Wave-3 Vertical Community Launch Pack

> **Prepared**: `2027-01-02` · **Status**: Drafted for Founder Review & Publishing (`OPERATING_SYSTEM.md` Guardrail #4: public forum/social posts require explicit founder sign-off).
> **Verified Live Links (`2027-01-02`)**:
> - **Chrome Web Store (`v2.0.0` LIVE)**: `https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm`
> - **Microsoft Edge Add-ons (`1.2.2` LIVE, `2.0.0` in review — 国内免梯子直装)**: `https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb`
> - **Obsidian Official Community Plugin (`contextflow-reading` `v1.0.2` LIVE, Desktop + Mobile)**: `https://community.obsidian.md/plugins/contextflow-reading`
> - **GitHub (MIT)**: `https://github.com/PengheLiu/ContextFlow` · Plugin repo: `https://github.com/PengheLiu/obsidian-contextflow-reading`
> - **Interactive Zero-Install Sandbox**: ZH `https://pengheliu.github.io/ContextFlow/try.html` · EN `https://pengheliu.github.io/ContextFlow/en/try.html`
> - **Website**: ZH `https://pengheliu.github.io/ContextFlow/` · EN `https://pengheliu.github.io/ContextFlow/en/`

---

## Launch Order & Pacing (Highest ROI First)

| Priority | Channel | Language | Primary Hook (`v2.0.0`) | Publishing Notes |
| :---: | --- | :---: | --- | --- |
| **1** | **Obsidian Official Forum** (`forum.obsidian.md` → `Share & showcase`) + **Obsidian 中文论坛** (`forum-zh.obsidian.md` → `经验分享`) | EN + ZH | Official community plugin (`contextflow-reading`) + zero-desktop Chrome/Edge folder sync + offline Vault Radar | Zero self-promo friction in `Share & showcase`; highest intent audience (`32` organic Obsidian downloads already). |
| **2** | **Reddit `r/ObsidianMD`** | EN | Honest indie showcase: official plugin + zero-desktop web highlighter that surfaces old Obsidian notes offline while reading | Disclose author upfront, no marketing fluff, no UTM on GitHub/store links; space 48–72h before posting to any other subreddit. |
| **3** | **思源笔记链滴社区** (`ld246.com` → `思源笔记`) | ZH | **100% 思源优先叙事**：v2.0.0 免装桌面端直连思源 Kernel API（`127.0.0.1:6806`）单文档幂等同步 + Edge 国内免梯子直装 | 独立思源视角（不把思源当 Obsidian 附带项）；附真实高亮与同步截图。 |
| **4** | **V2EX** (`/go/create` 分享创造) | ZH | 坦诚开源复盘 + MV3 硬核工程实现（砍掉桌面端强制门槛、Offscreen BM25 离线检索、CSS Highlight API、DNR 回环隔离） | 严格发在 `/go/create`；无二维码/群号；坦诚说明 Edge 2.0.0 审核中及可选桌面端未签名现状。 |

---

## 1A. Obsidian Official Forum — `Share & showcase` (English)

- **Target URL**: `https://forum.obsidian.md/c/share-showcase/9`
- **Suggested Title**:
  `ContextFlow v2.0 + ContextFlow Reading (Official Plugin): Zero-desktop web highlighter with continuous single-file vault sync & offline Vault Radar`
- **Screenshots to attach**: `assets/readme/inline-annotation.png` and `store/media/en/04-seamless-obsidian-sync.png`

```markdown
Hi everyone — I'm the author of **ContextFlow** (MIT open source, zero accounts, zero telemetry), and I'd like to share our **v2.0 browser extension** alongside the newly approved official Obsidian community plugin, **ContextFlow Reading**.

### Why build this if Obsidian Web Clipper already exists?

I use Obsidian Web Clipper too—it's awesome when you want to clip and archive an entire webpage once.

Where my own workflow kept breaking was **active deep reading** across long essays, technical docs, and arXiv HTML papers:
1. I don't want to save 100% of an article—I want to highlight 4 passages, write margin thoughts next to them, come back three days later to add 2 more, and have **the exact same Markdown file** in my vault update cleanly without overwriting my own notes or creating duplicate clips.
2. While reading something new, my existing Obsidian notes just sit silently in the vault—I often forget I already read a closely related paper six months ago.
3. Later, inside Obsidian, I want to click a highlight and jump straight back to that exact sentence on the live web page.

### What's new in ContextFlow v2.0 (No desktop app required)

In v1.x, continuous folder sync required running a separate desktop companion app. In **v2.0**, the browser extension handles the full local-first Obsidian loop on its own:

- **Zero-DOM web highlights & spatial margin notes**: Built on the browser's `CSS Custom Highlight API` (never injects `<span>` tags into React/Vue/arXiv pages) with a 1px Bézier tether that routes around text lines.
- **Direct local vault folder sync (no desktop app)**: Bind your local Obsidian folder (e.g. `ContextFlow/`) directly from extension settings via the browser File System Access API. Every article syncs idempotently to a single Markdown file, preserving any custom sections you write yourself.
- **Offline Vault Radar**: Builds a local bilingual BM25 index inside the extension's Offscreen Document over your authorized vault folder. When you open a new article, relevant past notes from your own vault surface automatically in the sidebar—zero cloud upload, zero embedding API calls.
- **Optional local AI (Ollama / LM Studio / BYOK)**: Stream explanations, overviews, or "compare with my vault notes" directly against local Ollama or your own HTTPS provider. (If you also want local CLI agents like Claude Code / Codex / OpenCode beside webpages, the optional open-source desktop companion still supports 8 CLI agents in Safe Mode.)

### Closing the loop inside Obsidian: `ContextFlow Reading` (Official Community Plugin)

You can install **ContextFlow Reading** (`v1.0.2`, Desktop + Mobile) directly from **Settings → Community plugins → Browse**:
- **Daily Reading Flashbacks**: Deterministically resurfaces high-signal highlights and margin notes each day (and inserts a formatted callout with wikilink into your Daily Note via command palette).
- **Exact passage jump-back**: Uses browser Text Fragment links (`#:~:text=...`) so clicking a highlight opens the source page and scrolls straight to that exact sentence.
- **Instant reading library & fuzzy switcher**: Search across all synced web highlights and margin notes right in Obsidian's right sidebar.

### Links

- **Obsidian Community Plugin**: https://community.obsidian.md/plugins/contextflow-reading
- **Chrome Web Store (v2.0.0 live — works on Chrome, Arc, Brave)**: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- **Microsoft Edge Add-ons** *(v1.2.2 live, v2.0.0 currently in review)*: https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb
- **Try in browser without installing**: https://pengheliu.github.io/ContextFlow/en/try.html?utm_source=obsidian_forum&utm_medium=post&utm_campaign=v2_0_0
- **Source code (MIT)**: https://github.com/PengheLiu/ContextFlow & https://github.com/PengheLiu/obsidian-contextflow-reading

Would love any feedback from fellow Obsidian readers—especially on Markdown frontmatter conventions, Vault Radar recall quality, or edge cases on sites you read often!
```

---

## 1B. Obsidian 中文论坛 — `经验分享` (中文)

- **Target URL**: `https://forum-zh.obsidian.md/`
- **建议标题**:
  `【开源分享】ContextFlow 笺流 v2.0 + Obsidian 官方插件上线：免装桌面端直写本地库、离线旧笔记共鸣与原位回跳`
- **建议配图**: `assets/readme/inline-annotation.png`、`store/media/04-seamless-obsidian-sync.png`

```markdown
大家好，我是开源项目 **ContextFlow 笺流**（MIT 协议、免账号、零遥测）的作者。这次带来两个刚落地的更新：**Chrome 扩展 v2.0.0 正式上线**，以及配套插件 **ContextFlow Reading** 已经上架 **Obsidian 官方社区插件市场**（支持桌面端与移动端）。

### 和 Obsidian Web Clipper 的区别是什么？

Web Clipper 非常适合「整篇剪藏归档」，两者完全可以共存。ContextFlow 笺流解决的是**精读长文、技术文档和论文**时另外三个痛点：

1. **同一篇文章跨天批注、单文件持续更新**：我不希望只剪藏一次，也不希望每次补批注都生成重复文件。在 v2.0 中，**不需要安装任何桌面端**，在浏览器扩展设置里直接通过 File System Access 绑定本地 Obsidian 目录（如 `ContextFlow/`），之后无论隔几天回到同一网页补高亮、写批注还是贴截图，都会幂等更新到同一份 `.md` 文件里，你在笔记里手写的章节不会被覆盖。
2. **离线 Vault Radar（读新文章时自动浮现相关旧笔记）**：以前记进库的笔记很容易沉睡。v2.0 在浏览器离屏进程中为授权笔记目录建立纯本地中英双语 BM25 索引，打开新网页时侧栏会自动浮现你过去写过的相关旧笔记，全程不上传云端、不花任何向量 API 费用。
3. **在 Obsidian 里一键精准回跳网页原句**：安装官方社区插件 **ContextFlow Reading** 后，除了每天自动浮现「今日阅读回响」并支持一键插入日记，每条高亮和批注都带有浏览器文本片段锚点（`#:~:text=...`），点一下直接跳回原网页对应那句话。

### 其他细节

- **零 DOM 侵入高亮**：基于浏览器原生 `CSS Custom Highlight API`，不往网页里塞 `<span>`，避免在知乎、GitHub、arXiv HTML、React/Vue 文档站破坏排版；侧栏采用 1px 避让字形的贝塞尔虚线连接原文与批注卡。
- **按需直连本地 AI**：同样免桌面端即可直连本机 Ollama / LM Studio 或自有 HTTPS 模型做流式解释、速览、翻译与「对照我的笔记」；如果你习惯用 Claude Code / Codex / OpenCode 等本地 CLI Agent，也保留了可选的开源桌面端支持 8 款 CLI Agent（默认 Safe 只读隔离）。

### 体验与下载入口

- **Obsidian 官方社区插件**：在 Obsidian「设置 → 第三方插件 → 社区插件市场」搜索 `ContextFlow Reading`，或访问 https://community.obsidian.md/plugins/contextflow-reading
- **Chrome 应用商店（v2.0.0 已上线）**：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- **Microsoft Edge 商店（国内免梯子直装，v2.0.0 审核同步中）**：https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb
- **免安装在线沙盒试玩**：https://pengheliu.github.io/ContextFlow/try.html?utm_source=obsidian_forum_zh&utm_medium=post&utm_campaign=v2_0_0
- **开源仓库（MIT）**：https://github.com/PengheLiu/ContextFlow

非常欢迎大家试用并拍砖，特别是关于 Markdown Frontmatter 字段习惯、中文检索召回效果，或者你常看的网站有没有高亮兼容问题，直接回帖告诉我，我都会跟进修复！
```

---

## 2. Reddit `r/ObsidianMD` — Showcase (English)

- **Target URL**: `https://www.reddit.com/r/ObsidianMD/submit`
- **Flair**: `Showcase` (or `Plugin`)
- **Compliance Checklist**: Honest self-disclosure as author; 100% free & MIT open source; zero paywall / zero account / zero telemetry; zero UTM params on store/GitHub links; do NOT cross-post to another subreddit for 48–72h.
- **Suggested Title**:
  `[Open Source] I built a zero-desktop Chrome/Edge web highlighter + official Obsidian plugin that continuously syncs margin notes to one file per article and surfaces related old vault notes offline`

```markdown
Hey r/ObsidianMD — I'm the developer of **ContextFlow** (MIT open source, free, zero cloud account, zero telemetry). After seeing how many people bounced when continuous Obsidian sync required installing an unsigned desktop companion, I rebuilt the extension for **v2.0** so the browser extension handles the local Obsidian loop on its own—and just got the companion plugin (**ContextFlow Reading**) live in the official Obsidian Community Plugins directory.

### What it does differently from Obsidian Web Clipper

Obsidian Web Clipper is great for one-shot full-page archiving. ContextFlow is built for **in-margin deep reading** (long technical articles, docs, arXiv HTML papers):

- **Zero-DOM highlights**: Uses the native `CSS Custom Highlight API` instead of injecting `<span>` wrappers, so it doesn't break React/Vue/LaTeX layouts.
- **Continuous single-file sync (no desktop app)**: Grant a local Obsidian subfolder (default `ContextFlow/`) via the browser File System Access API. Come back to an article a week later, add 2 highlights and a margin note, and it idempotently updates the **same** `.md` file while leaving your own custom sections untouched.
- **Offline "Vault Radar"**: Indexes your bound Markdown folder locally in an Offscreen Document (BM25, millisecond lookup across 1,000+ notes, zero cloud upload). When you read a new web page, related old notes from your vault appear in the margin sidebar.
- **Official Obsidian Plugin (`ContextFlow Reading`, Desktop + Mobile)**: Gives you daily reading flashbacks (insertable into Daily Notes), a filterable reading sidebar, and one-click Text Fragment (`#:~:text=...`) links that jump right back to the exact highlighted sentence in the browser.
- **Optional local AI**: Works 100% without AI, or connects directly to local Ollama / LM Studio / BYOK HTTPS endpoints for streaming explanations and "compare with my notes". (An optional open-source desktop companion still exists only if you want local CLI agents like Claude Code / Codex / OpenCode.)

### Links

- **Official Obsidian Plugin**: https://community.obsidian.md/plugins/contextflow-reading
- **Chrome Web Store (v2.0.0 — Chrome / Arc / Brave)**: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- **Microsoft Edge Add-ons** *(v1.2.2 live, v2.0.0 currently in Microsoft review)*: https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb
- **Try the UI without installing anything**: https://pengheliu.github.io/ContextFlow/en/try.html
- **GitHub (MIT)**: https://github.com/PengheLiu/ContextFlow & https://github.com/PengheLiu/obsidian-contextflow-reading

Honest caveats before you try it:
- Browser File System Access requires re-confirming folder read/write permission after a full browser restart (standard Chromium security prompt—one click in the sidebar).
- Firefox isn't supported yet (Chromium MV3 + File System Access + Offscreen API).

Happy to answer any questions about the architecture, Markdown format, or privacy model!
```

---

## 3. 思源笔记链滴社区 (`ld246.com`) — 思源笔记节点 (中文)

- **Target URL**: `https://ld246.com/`（选择「思源笔记」相关节点发布）
- **核心策略**：**100% 从思源笔记用户痛点切入**，彻底改掉此前把思源当附带说明的写法；突出 **v2.0.0 免装桌面端直连思源 Kernel API + Edge 国内免梯子直装 + 单文档持续幂等同步**。
- **建议标题**:
  `【开源分享】ContextFlow 笺流 v2.0：免装桌面端直连思源笔记 Kernel API，网页零侵入高亮批注单文档持续增量同步（支持 Edge 免梯子直装）`
- **建议配图**: `assets/readme/inline-annotation.png`（实机网页高亮批注）、思源直连配置/同步效果截图

```markdown
各位思源社区的朋友好，我是 MIT 开源项目 **ContextFlow 笺流** 的开发者。

之前有思源用户反馈：希望看长文章、技术文档或论文时，能在原网页旁直接高亮、写批注、留截图，并且自动沉淀进思源笔记——但又不想为了同步专门常驻一个额外的桌面客户端，也不想每次补批注都在思源里多出一堆重复文档。

刚刚发布的 **v2.0.0** 专门把**桌面端前置门槛彻底砍掉了**，现在**只装一个浏览器扩展**就能跑通完整的思源深度阅读工作流：

### 针对思源笔记的 v2.0.0 核心特性

1. **免装桌面端，浏览器扩展直连本机思源 Kernel API**：
   - 在扩展设置中填入思源本地地址（默认 `http://127.0.0.1:6806`）与 API Token，点击探测即可自动拉取你的思源笔记本列表并选择目标笔记本与父路径。
   - 通过 MV3 仅限本扩展的会话级回环规则与本地直连通信，**全程只在 `127.0.0.1` 本机完成，零云端中转、零账号、零遥测**。
2. **同一篇文章跨天补批注，单文档幂等增量同步**：
   - 每篇文章按文档 ID（`siyuanDocId`）持续追踪，你今天划了 3 句、下周回到同一网页又补了 2 条批注和 1 张截图，点击「同步思源」都会幂等更新到同一篇思源文档中，不会反复生成重复剪藏。
   - 支持保存高亮原文、个人批注、KaTeX 公式、粘贴截图与 AI 解释，并自动保留原文链接便于回溯。
3. **零 DOM 侵入网页高亮 + 1px 避让字形连线**：
   - 基于浏览器原生 `CSS Custom Highlight API` 实现四色高亮，不往网页 DOM 塞 `<span>`，在知乎、微信公众号、GitHub、arXiv HTML、React/Vue 技术文档站都不会破坏原排版。
   - 侧栏展开时用 1px 贝塞尔虚线绕开同行文字连接原文与批注卡，支持悬停换色、边缘热力标尺与快捷键巡览。
4. **纯同步可零 AI 使用，也支持免桌面端直连 Ollama / 自有模型**：
   - 不配任何 AI 也能完整使用高亮、批注、截图和思源同步；如果需要 AI 辅助，可直接连本机 Ollama / LM Studio 或自有 OpenAI-compatible / Anthropic / Gemini 接口流式提问。

### 安装与试用（支持国内免梯子）

- **Chrome 应用商店（v2.0.0 正式版已上线）**：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- **Microsoft Edge Add-ons 商店（国内免梯子直装，目前公开 1.2.2，v2.0.0 正在微软商店审核中）**：https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb
- **GitHub Release 离线包（v2.0.0 ZIP + SHA-256）**：https://github.com/PengheLiu/ContextFlow/releases/tag/v2.0.0
- **免安装在线沙盒体验**：https://pengheliu.github.io/ContextFlow/try.html?utm_source=ld246&utm_medium=post&utm_campaign=v2_0_0
- **开源仓库（MIT）**：https://github.com/PengheLiu/ContextFlow

如果思源小伙伴在笔记本路径、块结构格式、自定义属性（如 `custom-*` 属性挂接）或特定中文网站兼容性上有建议，非常欢迎在下面留言，我会持续按思源社区的习惯打磨适配！
```

---

## 4. V2EX (`/go/create` 分享创造) — 开源工程复盘贴 (中文)

- **Target URL**: `https://www.v2ex.com/new/create`
- **合规红线**：发在 `/go/create`（分享创造），禁止放公众号二维码/拉群/夸张营销词；发布后 10 分钟内注意节点和排版，诚实披露限制。
- **建议标题**:
  `做了一款免装桌面端的本地优先网页精读工作台 v2.0（零侵入高亮 + 浏览器离屏旧笔记检索 + Obsidian/思源直连，MIT 开源）`

```markdown
前段时间在这里（以及其他地方）断断续续打磨一个自己重度使用的开源 Chrome 扩展 **ContextFlow 笺流**（MIT 开源、免账号、零遥测）。

1.x 阶段最大的教训特别真实：用户装完扩展后，一看到「想持续同步本地 Obsidian / 思源或连本地 Ollama，还得先去下载一个未签名的 macOS/Windows 桌面端」，90% 的人在这一步就直接流失了——Chrome 商店长期停在个位数活跃用户。

于是这周把架构大动了一次，发了 **v2.0.0**（Chrome 商店已一次过审上线，配套的 **Obsidian 官方社区插件** 也过审上线了，上线几天零宣传自然跑了 30+ 下载）。核心思路就一条：**把桌面端从「必选项」降回「可选项」，浏览器扩展自己把本地闭环跑通。**

### 几个偏工程向的实现细节，和 V 友交流下

1. **零 DOM 侵入高亮（`CSS Custom Highlight API`）**：
   早期的划词插件喜欢往宿主网页里硬插 `<span>`，遇到 React/Vue 水合、知乎/微信公众号、arXiv HTML 数学公式经常破版甚至触发站点重新渲染把高亮抹掉。这里全程用原生 `CSS.highlights` + `Range` 注册渲染四色高亮，不改原页面 DOM 树；侧栏展开时用 SVG 1px 贝塞尔曲线按几何避让同行字形连到对应批注卡。
2. **免桌面端单文件持续幂等同步（File System Access + 思源 Kernel API）**：
   - **Obsidian / 本地 Markdown**：在扩展设置页直接授权一个本地目录句柄存进 IndexedDB，同一篇文章按稳定标识持续幂等更新同一份 `.md` 文件，你在文件里自己手写的章节保持原样不动。
   - **思源笔记**：直连本机 `127.0.0.1:6806` Kernel API，按 `siyuanDocId` 增量更新同一篇文档。
3. **浏览器离屏进程跑离线双语 BM25（Vault Radar）**：
   痛点是「笔记记进 Obsidian 之后再也想不起来」。v2.0 在 MV3 Offscreen Document 里扫描你授权的本地 Markdown 目录，建了一个纯本地中英双语 BM25 倒排索引（实测千篇笔记毫秒级检索）。平时逛技术博客或读论文时，侧栏会自动浮现你以前写过的相关旧笔记，全程零云端上传、也不用折腾本地 Embedding 模型。
4. **直连本机 Ollama / 自有 API + 最小权限收紧**：
   为了免桌面端直连本机 Ollama（`127.0.0.1:11434`）又不让用户手工改 `OLLAMA_ORIGINS`，用了 `declarativeNetRequest` 动态会话规则且严格把 `initiatorDomains` 锁定在当前扩展自身，并把 `localhost` 与外部 API 域名全部放进 `optional_host_permissions` 按需弹窗授权；原来的 `nativeMessaging` 也迁进 `optional_permissions`，装扩展不再弹 scary warning。
   （如果你确实想在网页旁直接调本机 **Claude Code / Codex / OpenCode / Kimi Code** 等 8 款 CLI Agent，依然可以按需选配开源桌面端，默认 Safe 只读目录隔离。）

### 坦诚交代目前的局限

- 浏览器重启后，Chromium 出于安全机制需要点一下侧栏按钮重新确认本地目录的 File System Access 读写句柄（一次点击即可恢复）。
- 仅支持 Chromium 内核浏览器（Chrome / Edge / Arc / Brave），暂不支持 Firefox。
- Microsoft Edge 商店目前公开版是 `1.2.2`，`2.0.0` 已提交正在微软审核中；可选桌面端仍是 `v1.2.0` 未签名独立安装包（SHA-256 校验公开，不装桌面端完全不影响 v2.0 全部核心功能）。

### 传送门

- **免安装在线互动沙盒**（30 秒能看出交互细节）：https://pengheliu.github.io/ContextFlow/try.html?utm_source=v2ex&utm_medium=post&utm_campaign=v2_0_0
- **Chrome 商店（v2.0.0 已上线）**：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- **Edge 商店（国内免梯子）**：https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb
- **Obsidian 官方社区插件**（支持桌面与移动端每日阅读回响 + Text Fragment 原句回跳）：https://community.obsidian.md/plugins/contextflow-reading
- **GitHub（MIT）**：https://github.com/PengheLiu/ContextFlow

欢迎拍砖！特别是 MV3 File System Access 持久化、离屏 BM25 中文分词召回，或者你们常用但高亮容易失效的站点，评论区报给我我来修。
```

---

## Execution & Attribution Notes

- **Before Posting**: Confirm whether Edge Add-ons `v2.0.0` has cleared review (if yes, update the Edge parenthetical from *"v2.0.0 审核中"* to *"v2.0.0 已上线"*).
- **24–48h Post-Wave Check**: Run `node tools/growth-pulse.mjs --append --note "Wave-3 v2.0.0 launch (<channels>)"` and check GitHub 14d Referrers + Obsidian plugin download delta + Chrome Web Store user delta.
