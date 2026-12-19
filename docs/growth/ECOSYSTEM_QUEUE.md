# ContextFlow 笺流 — Verified Ecosystem & Community Distribution Queue (v1.2.0)

> **Audit Date**: `2026-12-19 UTC` (Verified live via `gh` CLI, HTTP 200 link probes, and web rules checks)
> **Release Scope**: **ContextFlow 笺流 `v1.2.0`** — MIT open source, **Option A「朱笺引流」icon** rolled out across all surfaces, **full bilingual EN + ZH live on Chrome Web Store** (`English, 中文（中国）`, 723 symmetric keys), **full SiYuan Notes parity** (Kernel API auto-probe + dynamic footer switch `同步思源 / 同步 Obsidian / 同步本地`), **zero-companion `obsidian://new` handoff**, **2× editorial quote cards**, **hardened Safe Mode** (isolated `CODEX_HOME` + immediate revocation), **95.5% pass rate across 22 major reading sites**, and live zero-install interactive sandboxes (`try.html` & `/en/try.html`).
> **Execution Discipline**: **DO NOT spam, mass-PR, or violate automation bans.** Nothing in this queue has been submitted yet; every item below is explicitly tagged by execution mode (`gh CLI Ready Now`, `Human GitHub Web UI Only`, `Browser Login Required`, `Hold Until Gate`, or `Skip`).

---

## 1. Live Baseline & Critical Audit Corrections (`2026-12-19`)

### 1.1 Live Baseline Snapshot (Verified `2026-12-19`)
| Surface | Live Metric | Strategic Implication |
| --- | --- | --- |
| **Chrome Web Store** | **`v1.2.0` LIVE** (`English, 中文（中国）`), **4 active users**, **0 ratings** | Bilingual product gate is now **UNLOCKED**! Primary bottleneck is cold-start social proof (`0` ratings, `4` stars). |
| **GitHub Repo** | **4 stars**, 0 forks, 1 open issue, **19 topics** (incl. `siyuan`, `siyuan-note`, `opencode`, `ollama`), created `2026-08-20` (**121 days old**) | Passes all 14-day / 30-day repo-age gates; **does NOT yet pass 25-star gates** (e.g., `awesome-opencode`). |
| **GitHub Traffic (14d)** | **1 view / 1 unique**, 0 referrers | Clean zero baseline — every Wave 1 hit will show up directly in `tools/growth-snapshot.mjs`. |
| **GitHub Releases (`v1.2.0`)** | 4 desktop packages LIVE (`mac-arm64`, `mac-x64`, `win-x64`, `win-arm64`) + SHA-256 | Unsigned/unnotarized independent installers — must be disclosed candidly in every post. |
| **Public Website & Media** | All 11 Pages URLs + all 10 raw GitHub screenshots verified **HTTP 200** | Zero dead links; ready for immediate submission. |

### 1.2 Critical Live Corrections vs. Earlier `launch-kit` Drafts
| Target | Earlier Assumption | Live Verified Truth (`2026-12-19`) | Action Taken in Queue |
| --- | --- | --- | --- |
| **`hesreallyhim/awesome-claude-code`** (`60,339★`) | Issue Form recommended | `CONTRIBUTING.md` **explicitly bans `gh` CLI & PRs** (*"not possible using `gh` CLI... risk being restricted from interacting with this repository temporarily"*); requires human Web UI submission + unchecked 6th honeypot box. | Tagged **`Human GitHub Web UI Only`** — **NEVER run via `gh` CLI**. |
| **`ruanyf/weekly`** (`110,557★`) | Generic open issue | Issue 424 published `2026-12-18` (latest issue `#15408`). Pinned `#14058` (`谁在招人`) is **strictly for job posts** — never submit tools there! Tool pitches are regular new GitHub Issues (`【开源自荐】`, no template). | Clean **`gh CLI Ready Now`** targeting Issue 425 (Fri `2026-12-25`). |
| **`kmaasrud/awesome-obsidian`** (`9,604★`) | Wave 1 PR target | **STALE / UNMAINTAINED**: last push `2024-04-06`, last merged PR `2023-11-17` (>2.5 years dead). | **Demoted to Skip**; replaced by actively maintained **`thebigby10/awesome-obsidian`** (`178★`, merged PRs `#40`/`#41` on `2026-12-19`). |
| **`ridsuteri/Awesome-Chrome-Extensions`** (`223★`) | Candidate Chrome list | **STALE**: no merged PRs since `2022-10-01`. | **Skipped**; replaced by actively maintained **`xyNNN/awesome-chrome`** (`134★`, merged PRs `#344`/`#345` on `2026-12-19`). |
| **`alantriesagain/awesome-local-first`** (`124★`) | Not previously tracked | **NEW ACTIVE FIND**: merged 5 PRs on `2026-12-16` including Chrome-to-Obsidian local-first tools; `CONTRIBUTING.md` Rule #1 asks contributors to **star repo first**. | Added to **Wave 1 (`gh CLI Ready Now`)**. |
| **`awesome-mcp-*`** (`punkpeye/awesome-mcp-servers`, `awesome-mcp-clients`, `yzfly/Awesome-MCP-ZH`) | Candidate awesome repos | **OUT OF SCOPE**: ContextFlow is **not** an MCP server or MCP client (it invokes local CLI agents via Native Messaging and strips `mcp_servers` in Safe Mode). | **Excluded** — never spam out-of-scope lists. |
| **`awesome-opencode/awesome-opencode`** (`11,366★`) | Wave 1/2 PR | **HARD 25-STAR GATE** (auto-closed if `< 25★`; currently `4★`) + new `PR #1027` rule requiring explicit OpenCode V1/V2 support note in description. | **Held for Wave 3** until `PengheLiu/ContextFlow >= 25★`. |
| **Product Version & Positioning** | `v1.1.7`, EN UI pending, `1:29` film | **`v1.2.0` LIVE on CWS (`English + 中文（中国）`)**, Option A「朱笺引流」icon, full SiYuan parity, zero-companion `obsidian://new`, `try.html` sandbox, `1:41` ZH / `1:38` EN films, isolated `CODEX_HOME` Safe Mode. | **All ready-to-submit copy upgraded to `v1.2.0`.** |

---

## 2. Master Execution & Compliance Matrix

> **Duplicate Check Verified (`2026-12-19`)**: Confirmed `0` existing issues and `0` PRs mentioning `ContextFlow` across `ruanyf/weekly`, `521xueweihan/HelloGitHub` (+ `hellogithub.com`), `thebigby10/awesome-obsidian`, `xyNNN/awesome-chrome`, `alantriesagain/awesome-local-first`, `alexanderop/awesome-local-first`, `PKM-er/awesome-obsidian-zh`, `hesreallyhim/awesome-claude-code`, `siyuan-note/awesome-siyuan`, `RoggeOhta/awesome-codex-cli`, and `awesome-opencode/awesome-opencode`.

| Wave | Priority | Channel / Repo | Live Health (`2026-12-19`) | Execution Mode | Target Entry & Rule Gate | Est. ROI |
| --- | --- | --- | --- | --- | --- | --- |
| **Wave 1** | **P0** | **`ruanyf/weekly`** (阮一峰科技爱好者周刊) | `110,557★` · pushed `2026-12-18` (Issue 424) | **`gh CLI Ready Now`** | New Issue (`#15409+`). Objective 250–300字 + real UI screenshots. **Do NOT post in `#14058` 谁在招人.** | **Very High** (CN dev spike: 50–300+ ★ if picked) |
| **Wave 1** | **P0** | **`521xueweihan/HelloGitHub`** | `196,387★` · active issues daily (`#5123`) | **`gh CLI Ready Now`** *(or Web UI Form)* | `submit-cn.yaml` format (`--assignee 521xueweihan`). Original desc strictly `32–256` chars (verified `248`). Self-nomination star gate is optional (`#271`). | **Very High** (Evergreen CN monthly feature) |
| **Wave 1** | **P0** | **`hesreallyhim/awesome-claude-code`** | `60,339★` · pushed `2026-12-19` | **`Human GitHub Web UI Only`** | `?template=recommend-resource.yml`. **NO `gh` CLI / NO PR!** Passes 14-day active-dev gate. **Leave 6th honeypot box UNCHECKED.** | **Very High** (Global Claude Code + Obsidian devs) |
| **Wave 1** | **P0** | **`thebigby10/awesome-obsidian`** | `178★` · merged PR `#41` **`2026-12-19`** | **`gh CLI Ready Now`** | PR to `README.md` → `## External Companion Apps, Launchers & Mobile` (alphabetical before `Drafts`). Replaces dead `kmaasrud/awesome-obsidian`. | **High** (Fast merge, active Obsidian discovery) |
| **Wave 1** | **P1** | **`xyNNN/awesome-chrome`** | `134★` · merged PR `#345` **`2026-12-19`** | **`gh CLI Ready Now`** | PR to `README.md` → end of `## Productivity` (nested bullets, 1 commit, period at end, no trailing spaces). | **Medium-High** (Same-day merge velocity) |
| **Wave 1** | **P1** | **`alantriesagain/awesome-local-first`** | `124★` · merged PR `#145` `2026-12-16` | **`gh CLI Ready Now`** | **Star repo first** (Rule #1), then PR to `### Productivity & Knowledge Management` (alphabetical between `Clippy Vision` & `Cozy`). | **Medium-High** (Strong local-first PKM fit) |
| **Wave 1** | **P1** | **`PKM-er/awesome-obsidian-zh`** | `809★` · pushed **`2026-12-19`** | **`gh CLI Ready Now`** (Issue first) | Auto-indexes Obsidian `.js` plugins → **open Issue first** asking maintainer whether external Chrome companion fits `GUIDE.md` or `README.md`. | **High** (Top CN Obsidian index) |
| **Wave 1B** | **P2** | **`alexanderop/awesome-local-first`** | `253★` · pushed `2026-10-03` | **`gh CLI Ready Now`** | PR to `**Knowledge Management & Notes**` (en-dash `–` + `[Website]` format; 5+ PRs waiting in queue). | **Medium** |
| **Wave 1B** | **P2** | **`siyuan-note/awesome-siyuan`** | `145★` · pushed `2024-07-24` | **`gh CLI Ready Now`** | Official `siyuan-note` org repo (slow merge cadence, 0 open PRs). Clean low-effort PR to `### 相关项目`. | **Low-Medium** (Official org credibility) |
| **Wave 1B** | **P2** | **`RoggeOhta/awesome-codex-cli`** | `609★` · pushed `2026-09-06` | **`gh CLI Ready Now`** | Batched quarterly merges (`#831` queue). Clean PR to `## Cross-Agent Tools` with `shields.io` badge. | **Medium** (Delayed merge) |
| **Wave 2** | **P0** | **SiYuan 链滴社区 (`ld246.com`)** | Active official SiYuan forum | **`Browser Login Required`** | Post in `思源笔记` / 周边生态 node. Lead with v1.2.0 full SiYuan parity + Kernel API + `siyuanBlockId` single-doc sync + GIF/screenshots. | **High** (Zero-competition SiYuan niche, fast reviews) |
| **Wave 2** | **P0** | **V2EX (`/go/create` 分享创造)** | Active CN indie dev hub | **`Browser Login Required`** | Founder engineering write-up; strictly share (never `/go/promotions`); zero QR/hype; 10-min node move window; candid unsigned caveat. | **Very High** (Fastest CN stars + CWS installs) |
| **Wave 2** | **P0** | **Obsidian Official Forum (`forum.obsidian.md` & `forum-zh.obsidian.md`)** | Active official Obsidian forums | **`Browser Login Required`** | `Share & showcase` (EN) + `经验分享` (ZH). Complementary to Web Clipper, zero-companion `obsidian://new`, EN UI live. | **High** (Global + CN PKM early adopters) |
| **Wave 2** | **P1** | **少数派 Matrix (`sspai.com`)** | Active CN productivity media | **`Browser Login Required`** | Methodology-first essay; strict 中西文半角空格 + 「直角引号」; 首发 required if pitching 编辑部精选; zero 软文 tone. | **High** (High-LTV PKM readers) |
| **Wave 2** | **P1** | **掘金 (`juejin.cn`)** | Active CN frontend/AI dev hub | **`Browser Login Required`** | Hardcore engineering deep-dive optimizing for 收藏 & 完读率; GitHub/Demo links OK; zero personal WeChat/QR. | **Medium-High** (Frontend + AI Agent devs) |
| **Wave 3** | **P1** | **`awesome-opencode/awesome-opencode`** | `11,366★` · merged PR `#1150` `2026-12-17` | **`Hold Until ≥ 25★`** → `gh CLI` | PR adding `data/projects/contextflow.yaml` ONLY (never edit `README.md`; include OpenCode V1/V2 note). Auto-closes `< 25★`. | **High** (11k+ OpenCode devs) |
| **Wave 3** | **P0** | **Show HN (`news.ycombinator.com/submit`)** | Global dev flagship | **`Hold Until Gate`** → Browser Login | Wait for `≥ 25★` & `≥ 5` CWS ratings. Tue–Thu `08:30–10:30 AM ET` (`13:30–15:30 UTC`). Link to GitHub repo + zero-signup `en/try.html`. | **Very High** (Global inflection point) |
| **Wave 3** | **P0** | **Product Hunt (`producthunt.com`)** | Global launch flagship | **`Hold Until Gate`** → Browser Login | Wait for `≥ 10` CWS ratings, EN YouTube `1:38` embed on CWS, aged Maker account. Tue–Thu **`12:01 AM PST`** (check DST). | **Very High** (Sustained global installs) |

---

## 3. Canonical Links, Verified Media & UTM Attribution Policy

### 3.1 UTM Attribution Discipline (Zero-Telemetry Respect + Clean Tracking)
- **NEVER append `?utm_*` to**:
  1. **Awesome-list PRs** (`README.md` / YAML entries — automated awesome linters and maintainers treat query strings as tracking/affiliate spam).
  2. **GitHub repository URLs** (`https://github.com/PengheLiu/ContextFlow` — GitHub's built-in 14-day Referrers API tracks inbound sources automatically without query strings).
  3. **Chrome Web Store URLs** (`https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm`).
  4. **Show HN primary submission URL** (HN strips or penalizes tracking parameters; keep primary submission clean `https://github.com/PengheLiu/ContextFlow`).
- **USE clean standardized UTMs ONLY on GitHub Pages website / sandbox / demo / download CTAs** in community posts, forums, articles, and Product Hunt:
  - Pattern: `?utm_source=<channel>&utm_medium=<medium>&utm_campaign=v1_2_0`
  - Example channels: `ruanyf_weekly`, `hellogithub`, `ld246`, `v2ex`, `obsidian_forum`, `obsidian_forum_zh`, `sspai`, `juejin`, `show_hn`, `producthunt`.

### 3.2 Verified HTTP 200 Assets (`2026-12-19`)
| Asset | Verified Canonical URL |
| --- | --- |
| GitHub Repo (MIT) | `https://github.com/PengheLiu/ContextFlow` |
| Chrome Web Store (`v1.2.0` EN+ZH LIVE) | `https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm` |
| Website (ZH / EN) | `https://pengheliu.github.io/ContextFlow/` · `https://pengheliu.github.io/ContextFlow/en/` |
| Zero-Install Sandbox (ZH / EN) | `https://pengheliu.github.io/ContextFlow/try.html` · `https://pengheliu.github.io/ContextFlow/en/try.html` |
| Interactive Practice Folio (ZH / EN) | `https://pengheliu.github.io/ContextFlow/demo.html` · `https://pengheliu.github.io/ContextFlow/en/demo.html` |
| Promo Video Anchor (ZH `1:41` / EN `1:38`) | `https://pengheliu.github.io/ContextFlow/#promo-video` · `https://pengheliu.github.io/ContextFlow/en/#promo-video` |
| Desktop Downloads (`v1.2.0`, 4 platforms, unsigned) | `https://pengheliu.github.io/ContextFlow/download.html` · `https://pengheliu.github.io/ContextFlow/en/download.html` |
| Comparison Guide (vs Web Clipper / Readwise) | `https://pengheliu.github.io/ContextFlow/obsidian-web-highlighter.html` · `https://pengheliu.github.io/ContextFlow/en/obsidian-web-highlighter.html` |
| Real UI Screenshot (Inline Annotation) | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/readme/inline-annotation.png` |
| Real UI Screenshot (Reading Library) | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/readme/reading-library.png` |
| ZH Store Cards (Spatial / Chat2Agent / Sync) | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png` · `02-chat2agent.png` · `04-seamless-obsidian-sync.png` |
| EN Store Cards (Spatial / Chat2Agent / Sync) | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/en/01-spatial-reading.png` · `02-chat2agent.png` · `04-seamless-obsidian-sync.png` |

---

## 4. Wave 1 — Immediate High-ROI GitHub Queue (Days 1–3)

### Part 1A · Executable Cleanly via `gh` CLI Right Now *(Ready to Run on Approval)*

---

#### W1-1. `ruanyf/weekly` (阮一峰《科技爱好者周刊》) — `gh CLI Ready Now`

- **Live Verified Status**: `110,557★`, Issue 424 published Fri `2026-12-18`, latest submission `#15408`. No `.github/ISSUE_TEMPLATE` or `CONTRIBUTING.md`.
- **Optimal Submission Window**: Submit **Sun–Tue (`2026-12-20` to `2026-12-22`)** ahead of Issue 425 (Fri `2026-12-25`) editorial freeze (Issue 424 picked `#15199`, `#15085`, `#15021`, `#14965` submitted Mon–Thu).
- **Rule Guardrail**: Open a **new Issue**; **NEVER** comment inside pinned `#14058` (`谁在招人`). Keep under ~300 Chinese chars, strictly factual, attach real UI screenshots (not marketing flyers).
- **Command (`gh` CLI)**: `gh issue create -R ruanyf/weekly --title "..." --body-file -`

**Issue Title:**
```text
【开源自荐】ContextFlow 笺流：本地优先的 Chrome 深度阅读工作台（零侵入高亮 + 8 款本地 Agent + Obsidian/思源同步）
```

**Issue Body (~285 Chinese chars, ready to submit):**
```markdown
**ContextFlow 笺流**（`v1.2.0`，MIT 开源、中英双语）是一个本地优先的 Chrome 阅读工作台，与 Obsidian Web Clipper 共存互补，解决长文与论文阅读中「批注破版、网页 AI 困在单页 HTML、读完还要手工整理」的痛点。

1. **零 DOM 侵入高亮与原位批注**：基于 `CSS Custom Highlight API` 实现四色高亮（不改宿主页面 DOM），悬停或跳转时以 1px 避让字形虚线连接原文与侧栏卡片；装扩展即可导出 Markdown、2× 金句卡片或免桌面端一键直发 Obsidian（`obsidian://new`）。
2. **从 Chat2HTML 升级为 Chat2Agent**：按需连接桌面端后，自动发现并安全隔离调用本机 **Claude Code、Codex、OpenCode、Kimi Code** 等 8 款本地 Agent 或 Ollama，支持一键「对照我的笔记」与「查证域外资料」，读取目录与写入目录严格分离且默认 Safe 档。
3. **单文件持续增量同步**：无云账号、无遥测，支持离线阅读库、32 MB JSON 备份，并将同一篇文章的批注与问答持续增量写回 **Obsidian、本地 Markdown 目录或思源笔记**。

- GitHub（MIT）：https://github.com/PengheLiu/ContextFlow
- Chrome 商店（v1.2.0 中英双语）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 免安装在线试玩：https://pengheliu.github.io/ContextFlow/try.html?utm_source=ruanyf_weekly&utm_medium=issue&utm_campaign=v1_2_0
- 官网与 1:41 演示视频：https://pengheliu.github.io/ContextFlow/?utm_source=ruanyf_weekly&utm_medium=issue&utm_campaign=v1_2_0#promo-video

![ContextFlow 笺流真实阅读界面：零侵入高亮、1px 空间连线与边缘热力标尺](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/readme/inline-annotation.png)

![ContextFlow 笺流 Chat2Agent：对照本地笔记库与域外检索](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)
```

---

#### W1-2. `521xueweihan/HelloGitHub` — `gh CLI Ready Now` *(or Web UI Form)*

- **Live Verified Status**: `196,387★`, actively accepting submissions (`#5123` on `2026-12-19`), **verified ContextFlow is NOT listed** on GitHub or `hellogithub.com`.
- **Rule Verification (`#271` + `submit-cn.yaml`)**:
  - Must include full docs (README intro, features, quickstart, changelog `docs/RELEASE_1_2_0.md`, MIT LICENSE) — **all verified present**.
  - Self-nomination star count is **optional** per `#271` (`对于自荐项目 star 可以是可选标准`), whereas commit Insights activity is mandatory (**verified active through `2026-12-19`**).
  - `项目描述` must be **original, non-copy-pasted**, strictly **`32–256` characters** (verified below at **`248 chars`**).
  - No GitHub Actions bots rejecting `gh` CLI; `gh issue create -R 521xueweihan/HelloGitHub --assignee 521xueweihan --title "..." --body-file -` matches exact rendered `submit-cn.yaml` headings (or paste into `https://github.com/521xueweihan/HelloGitHub/issues/new?template=submit-cn.yaml`).

**Issue Title:**
```text
[开源推荐] ContextFlow 笺流：本地优先的网页原位批注与本地 Agent 阅读工作台
```

**Issue Body (Exact `submit-cn.yaml` field mapping):**
```markdown
### 项目地址

https://github.com/PengheLiu/ContextFlow

### 类别

JS

### 项目标题

本地优先的网页原位批注与本地 Agent 阅读工作台

### 项目描述

ContextFlow 笺流是 MIT 开源、本地优先的双语浏览器深度阅读工作台（Chrome 扩展 + 可选桌面端）。仅装扩展即可基于 CSS Custom Highlight API 零侵入四色高亮、原位批注、导出金句卡与直发 Obsidian；按需连上桌面端后，可安全隔离调用本机 Claude Code、Codex、OpenCode 等 8 款 Agent 或 Ollama，结合域外搜索与授权笔记库作答，并将同一文章持续增量同步回 Obsidian、本地 Markdown 或思源笔记。

### 亮点

1. **零 DOM 侵入高亮 + 1px 避让字形连线**：不在原网页塞入 `<span>`，避免破坏 React/Vue 排版（实测 22 个热门阅读站通过率 95.5%）；展开侧栏以 1px 贝塞尔虚线绕开同行文字连接原文与卡片，附带悬停换色、边缘热力标尺与 `Alt+[` / `Alt+]` 巡览，并支持免桌面端一键直发 Obsidian（`obsidian://new`）与 2× 阅读金句分享卡。
2. **从 Chat2HTML 升级为 Chat2Agent**：突破只能围绕单页 HTML 问答的局限，实测适配 Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi 等 8 款本地 Agent 及 Ollama / 自有 API，提供一键「对照我的笔记」「查证域外资料」与 Obsidian `[[wikilink]]` 溯源。
3. **纵深权限隔离与数据主权**：MIT 开源、无云账号、无遥测；密钥绝不进浏览器扩展，笔记写入目录与 Agent 读取目录严格分离；v1.2.0 为 Codex 启用白名单清洗的隔离 `CODEX_HOME` 与全 Agent Safe 档加固，撤销授权立即生效；支持单份最高 32 MB 本地 JSON 备份。

### 截图或演示视频

- 官网与 1:41 演示视频：https://pengheliu.github.io/ContextFlow/?utm_source=hellogithub&utm_medium=issue&utm_campaign=v1_2_0#promo-video
- 免安装在线试玩：https://pengheliu.github.io/ContextFlow/try.html?utm_source=hellogithub&utm_medium=issue&utm_campaign=v1_2_0
- Chrome 商店（v1.2.0 中英双语）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm

![ContextFlow 笺流真实阅读界面](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/readme/inline-annotation.png)

![Chat2Agent 本地知识库与域外检索](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)

![单文件持续增量同步 Obsidian 与思源笔记](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png)
```

---

#### W1-3. `thebigby10/awesome-obsidian` — `gh CLI Ready Now` *(Replaces Dead `kmaasrud/awesome-obsidian`)*

- **Live Verified Status**: `178★`, pushed **`2026-12-19`**, merged PRs `#40` (`Add PackReady to external companion apps`) & `#41` today!
- **Target File & Section**: `README.md` → `## External Companion Apps, Launchers & Mobile`
- **Placement**: Alphabetical order right **before** `* **[Drafts](https://getdrafts.com/)**` (matching live `* **[Name](URL)**` syntax in `README.md`!).
- **Rule Guardrail**: 1 item per PR, canonical direct link (no UTMs!), 1 factual sentence starting with capital letter and ending with period, no promotional hype, fill `.github/PULL_REQUEST_TEMPLATE.md` checklist.

**Exact Markdown Line to Insert:**
```markdown
* **[ContextFlow](https://github.com/PengheLiu/ContextFlow)** — Open-source (MIT), local-first Chrome reading workbench with zero-DOM CSS highlights, direct `obsidian://new` handoff, continuous single-file vault sync, and optional local coding agent Q&A over an authorized read-only notes folder.
```

**PR Title:**
```text
Add ContextFlow to External Companion Apps
```

**PR Body:**
```markdown
## What are you adding or changing?

Adding [ContextFlow](https://github.com/PengheLiu/ContextFlow) (MIT open source, Chrome extension + optional macOS/Windows desktop companion) to `## External Companion Apps, Launchers & Mobile` in alphabetical order.

It complements Obsidian Web Clipper by focusing on active in-page marginalia (zero-DOM CSS Custom Highlight API, 1px glyph-avoiding spatial tether), direct `obsidian://new` handoff without a companion app, continuous single-file Markdown sync into local vaults via the optional companion, and optional read-only vault retrieval for local CLI agents (Claude Code, Codex, OpenCode, Ollama, etc.).

- GitHub: https://github.com/PengheLiu/ContextFlow
- Chrome Web Store (v1.2.0): https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- Interactive Sandbox: https://pengheliu.github.io/ContextFlow/en/try.html

## Checklist

- [x] The item is not already in the list.
- [x] It is in the most relevant category.
- [x] The link works and points to the official source.
- [x] The project is not archived and has been updated in the last 12 months.
- [x] The description is one factual sentence, starts with a capital letter and ends with a period.
- [x] I read [CONTRIBUTING.md](../CONTRIBUTING.md).
```

---

#### W1-4. `xyNNN/awesome-chrome` — `gh CLI Ready Now` *(Replaces Dead `ridsuteri/Awesome-Chrome-Extensions`)*

- **Live Verified Status**: `134★`, pushed **`2026-12-19`**, merged PRs `#344` & `#345` today!
- **Target File & Section**: `README.md` → end of `## Productivity` (immediately before `## Search Tools`, matching merged PR `#344`).
- **Rule Guardrail**: Bold name (not linked), description on same line ending with period `.`, each link on a 2-space indented nested bullet (`Website`, `Source`, `Chrome Web Store`), all links verified HTTP 200 (no UTMs!), single commit, no trailing whitespace.

**Exact Markdown Lines to Insert:**
```markdown
* **ContextFlow** - Open-source (MIT), local-first reading workbench with zero-DOM CSS highlights, 1px glyph-avoiding spatial tethers, offline Reading Library, direct Obsidian/Markdown/SiYuan sync, and optional local coding agent Q&A.
  * Website: [pengheliu.github.io/ContextFlow/en/](https://pengheliu.github.io/ContextFlow/en/)
  * Source: [GitHub](https://github.com/PengheLiu/ContextFlow)
  * Chrome Web Store: [Chrome Web Store](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm)
```

**PR Title:**
```text
Add ContextFlow to Productivity
```

**PR Body:**
```markdown
Adds **ContextFlow** (v1.2.0, MIT open source, bilingual English & Chinese) to `## Productivity`.

- Local-first web reading workbench using the CSS Custom Highlight API (zero DOM mutation), on-demand 1px glyph-avoiding spatial tethers, offline Reading Library, Markdown export, direct `obsidian://new` handoff, and optional local desktop companion for continuous Obsidian/SiYuan/Markdown sync and local CLI agent Q&A.
- Verified all three links return HTTP 200 and Chrome Web Store listing is live (`v1.2.0`).
- Single commit, matches nested-bullet format in `CONTRIBUTING.md`, no trailing whitespace.
```

---

#### W1-5. `alantriesagain/awesome-local-first` — `gh CLI Ready Now`

- **Live Verified Status**: `124★`, pushed `2026-12-16`, merged 5 PRs on `2026-12-16` (directly lists Chrome-to-Obsidian local-first extensions like `KeepThread` and `Bookmark Health Master`).
- **Pre-PR Requirement (`CONTRIBUTING.md` Rule #1)**: **Star the repo first!**
  ```bash
  gh api -X PUT /user/starred/alantriesagain/awesome-local-first
  ```
- **Target File & Section**: `README.md` → `## Applications` → `### Productivity & Knowledge Management`
- **Placement**: Alphabetical order right **between** `- [**Clippy Vision**]...` and `- [**Cozy**]...`.
- **Rule Guardrail**: `- [**Name**](URL) - Description` (hyphen separator, do NOT repeat name in description, 1–2 factual sentences, state MIT license, disclose author affiliation in PR body, no UTMs!).

**Exact Markdown Line to Insert:**
```markdown
- [**ContextFlow**](https://github.com/PengheLiu/ContextFlow) - Local-first Chrome reading workbench and optional macOS/Windows companion for zero-DOM web highlighting (CSS Custom Highlight API), margin notes, and an offline IndexedDB Reading Library with 32 MB JSON backup and direct `obsidian://new` handoff. Optionally syncs each article continuously to plain `.md` files in Obsidian, local folders, or SiYuan Notes, and invokes local CLI agents or Ollama with strictly separated read/write folder permissions and no cloud account or telemetry. Open source (MIT).
```

**PR Title:**
```text
Add ContextFlow to Productivity & Knowledge Management
```

**PR Body:**
```markdown
Adds **ContextFlow** to `## Applications` → `### Productivity & Knowledge Management` in alphabetical order.

- **Affiliation disclosure**: I am the author/maintainer of ContextFlow.
- **Why it is genuinely local-first**:
  - 100% MIT open source; no cloud account, no backend server, no telemetry.
  - Core highlighting (CSS Custom Highlight API), margin notes, pasted images, searchable Reading Library, Markdown export, 2× quote cards, `obsidian://new` handoff, and 32 MB JSON backup/restore all run completely offline inside browser-private IndexedDB.
  - Optional desktop companion keeps SQLite storage and any API keys strictly on disk (`127.0.0.1` via explicit Native Messaging approval), continuously syncs each article to plain local Markdown files (Obsidian / local folder / SiYuan Notes), and supports local Ollama/LM Studio or local coding agents with read-only Safe Mode isolation.
- **Verified live links**: Repo (`https://github.com/PengheLiu/ContextFlow`), Chrome Web Store `v1.2.0` (`https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm`), English site & sandbox (`https://pengheliu.github.io/ContextFlow/en/`).
```

---

#### W1-6. `PKM-er/awesome-obsidian-zh` — `gh CLI Ready Now` *(Issue First — Respects Auto-Indexed Scope)*

- **Live Verified Status**: `809★`, pushed **`2026-12-19`**, actively maintained.
- **Rule Guardrail**: Main table auto-indexes Obsidian `.js` community plugins from the Obsidian marketplace via script. ContextFlow is an **external Chrome extension + desktop companion**, so open a polite **GitHub Issue first** (`gh issue create -R PKM-er/awesome-obsidian-zh`) to ask where maintainers prefer external ecosystem tools (`GUIDE.md` vs `README.md`).

**Issue Title:**
```text
[生态工具咨询] ContextFlow 笺流：开源本地优先 Chrome 阅读工作台，支持免桌面端直发 Obsidian 与单文件增量同步
```

**Issue Body:**
```markdown
维护者你好，感谢长期维护这份高质量的中文 Obsidian 资源与 AI Agent 插件索引！

阅读了 `CONTRIBUTING.md` 后了解到主表由脚本自动同步 Obsidian 社区市场内的 `.js` 插件，因此先提 Issue 咨询：**开源外部 Chrome 扩展 + 本地桌面同步工具**是否适合收录在 `GUIDE.md`（外围工具 / 社区资源）或 `README.md` 的合适分类？

### 项目概况（v1.2.0 · MIT 开源）
- **项目名称**：ContextFlow 笺流（原生中文 + 完整英文双语，本地优先、无云账号、无遥测）
- **GitHub 仓库**：https://github.com/PengheLiu/ContextFlow
- **Chrome 商店（v1.2.0 已上线）**：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- **免安装在线试玩**：https://pengheliu.github.io/ContextFlow/try.html?utm_source=awesome_obsidian_zh&utm_medium=issue&utm_campaign=v1_2_0
- **官网与 1:41 演示视频**：https://pengheliu.github.io/ContextFlow/?utm_source=awesome_obsidian_zh&utm_medium=issue&utm_campaign=v1_2_0#promo-video
- **与 Obsidian 工作流的互补方式**（定位为与官方 Web Clipper 共存互补）：
  1. **仅装扩展（零配置）**：基于 CSS Custom Highlight API 零 DOM 侵入四色高亮、1px 避让字形空间连线、离线阅读库、2× 金句卡片，支持**免桌面端通过 `obsidian://new` 一键直发 Obsidian**。
  2. **可选桌面配套端**：自动识别 Obsidian 已登记 Vault，将同一篇文章的高亮、批注、截图与追问**持续增量写回同一份 `.md` 文件**（仅同步无需配置 AI）；并支持安全隔离调用本机 8 款本地 Agent（Claude Code、Codex、OpenCode 等）或 Ollama 一键「对照我的笔记」，输出带 `[[wikilink]]` 溯源的回答（写入目录与只读笔记目录严格分离）。

如果符合本仓库定位，烦请告知建议放哪个文件与位置，我再按规范提交对应 PR。谢谢！
```

---

#### W1-7. Wave 1B Secondary `gh` CLI PRs *(Batch After Top 6)*

| Repo | Target File & Exact Insertion | PR Title & Key Rule |
| --- | --- | --- |
| **`alexanderop/awesome-local-first`** (`253★`, pushed `2026-10-03`) | `README.md` → `### Example Applications` → `**Knowledge Management & Notes**` (after `Screenpipe`):<br>`- [ContextFlow](https://github.com/PengheLiu/ContextFlow) – Open-source (MIT), local-first Chrome reading workbench and optional desktop companion. Stores zero-DOM highlights, margin notes, and a searchable Reading Library offline in IndexedDB (with 32 MB JSON backup and direct obsidian://new handoff), syncs each article continuously to plain .md files in Obsidian, local folders, or SiYuan Notes, and optionally bridges 8 local AI agents or Ollama with isolated Safe Mode and separated read/write permissions. [Website](https://pengheliu.github.io/ContextFlow/en/)` | `Add ContextFlow to Example Applications (Knowledge Management & Notes)` · En-dash `–` + `[Website]` format; no UTMs. |
| **`siyuan-note/awesome-siyuan`** (`145★`, official org repo, slow cadence, last push `2024-07-24`) | `README.md` → `## 中文` → `### 相关项目` (append at end):<br>`* [PengheLiu/ContextFlow: 笺流 — 开源本地优先 Chrome 阅读工作台（v1.2.0），支持零 DOM 侵入高亮批注、8 款本地 Agent 安全隔离追问与单文档持续增量同步思源笔记](https://github.com/PengheLiu/ContextFlow)` | `Add ContextFlow 笺流 to 相关项目` · Exact `* [Owner/Repo: 描述](URL)` bullet format; no UTMs. |
| **`RoggeOhta/awesome-codex-cli`** (`609★`, batched quarterly merges, last push `2026-09-06`) | `README.md` → `## Cross-Agent Tools` (pick ONE section only):<br>`- [PengheLiu/ContextFlow](https://github.com/PengheLiu/ContextFlow) - Local-first Chrome reading workbench and desktop companion (MIT, v1.2.0) invoking local Codex CLI in isolated `CODEX_HOME` Safe Mode (plus Claude Code, OpenCode, and 5 other local agents) beside zero-DOM web highlights with authorized local notes retrieval and Obsidian/SiYuan/Markdown sync. ![GitHub stars](https://img.shields.io/github/stars/PengheLiu/ContextFlow?style=flat-square)` | `Add PengheLiu/ContextFlow to Cross-Agent Tools` · Single section only; include `flat-square` stars badge; no UTMs. |

---

### Part 1B · Human GitHub Web UI ONLY *(NEVER Submit via `gh` CLI!)*

#### W1-8. `hesreallyhim/awesome-claude-code` (`60,339★`) — `Human GitHub Web UI Only`

> **CRITICAL COMPLIANCE WARNING (Verified `CONTRIBUTING.md` `2026-12-19`)**:
> 1. **NEVER open a PR and NEVER use `gh issue create`!** Upstream explicitly warns: *"It is **not** possible to submit a resource recommendation using the `gh` CLI... ALL RECOMMENDATIONS MUST BE MADE USING THE WEB UI ISSUE FORM TEMPLATE, OR YOU RISK BEING RESTRICTED FROM INTERACTING WITH THIS REPOSITORY TEMPORARILY."*
> 2. **Eligibility Verified**: ContextFlow meets condition `(a) >= 14 days of active development since first commit` (created `2026-08-20`, active commits through `2026-12-19`).
> 3. **HONEYPOT WARNING**: Leave the **6th (very last) checkbox** (`Do not check the following box - leave it unchecked...`) **UNCHECKED**, or the automated validator rejects the issue immediately.
> 4. **Style Verified**: One line, `10–500` chars, zero emojis, zero second-person ("you/your"), factual non-promotional tone.

- **Exact Submission URL**: `https://github.com/hesreallyhim/awesome-claude-code/issues/new?template=recommend-resource.yml`

| Form Field | Exact Value to Enter |
| --- | --- |
| **Title** | `[Resource]: ContextFlow` |
| **Display Name** | `ContextFlow` |
| **Category** | `Documentation, Knowledge & Learning > Obsidian` |
| **Link** | `https://github.com/PengheLiu/ContextFlow` |
| **Author Name** | `PengheLiu` |
| **Author Link** | `https://github.com/PengheLiu` |

**`Description` Field (Verified `418 chars` — strictly `10–500`, one line, zero emojis, zero "you/your"):**
```text
MIT-licensed, local-first Chrome reading workbench and optional desktop companion that invokes local Claude Code directly beside zero-DOM web highlights and arXiv HTML papers. Supports one-click comparison against an independently authorized Obsidian or Markdown notes folder in hardened read-only Safe mode, external web verification, and continuous single-file sync back to Obsidian, local Markdown, or SiYuan Notes.
```

**`Checklist` Boxes:**
- `[x]` I have visited this repo before with my own eyes, and I have confirmed that this resource is sufficiently distinct from any existing resource *(Verified: existing 5 Obsidian entries are `agentcairn`, `Bedrock`, `claude-obsidian`, `Librarian`, `vir` — none is a zero-DOM Chrome reading workbench)*
- `[x]` All links are working and publicly accessible
- `[x]` This resource is specific to Claude Code *(First-class tested Claude Code discovery, streaming Q&A, Safe read-only vault mode)*
- `[x]` I have read the CONTRIBUTING.md
- `[x]` I promise I actually did these things and not doing so is shameful and lazy
- `[ ]` **LEAVE UNCHECKED!** (`Do not check the following box - leave it unchecked...`)

---

## 5. Wave 2 — High-Intent China & Global PKM / Developer Communities (Days 4–10 · Browser Login Required)

> **Sequencing Goal**: Convert high-intent PKM & developer communities first to cross **`25+` GitHub stars** (unlocking `awesome-opencode`) and **`5–10` authentic Chrome Web Store reviews** before launching Show HN and Product Hunt in Wave 3. Space posts 24–48 hours apart so you can answer every comment thoroughly.

---

### W2-1. SiYuan Notes Official Community · 链滴社区 (`ld246.com`) — `Browser Login Required`

- **Target Node**: `思源笔记` / 周边生态（切勿发到公告或纯问答节点）
- **Verified Norms**: Title with `【开源自荐】`, explain real pain point, attach screenshots/GIF, include GitHub MIT link, respond warmly to block/sync feedback.
- **v1.2.0 Hook**: Full SiYuan Notes parity (`Kernel API` auto-probing + dynamic footer switch `同步思源` + `urlKey` normalization + `siyuanBlockId` single-doc incremental sync + Option A「朱笺引流」brand refresh).

**Title:**
```text
【开源自荐】ContextFlow 笺流 v1.2.0：零 DOM 侵入网页高亮批注 + 同一篇文章持续增量同步思源笔记（支持 8 款本地 Agent）
```

**Post Body (Ready to Paste):**
```markdown
用思源笔记做网页精读沉淀时，我之前一直卡在一个流程断层上：普通剪藏插件只能一次性把整篇网页塞进思源；过两天回到原网页补两条批注、贴一张截图或查个概念，重新剪藏往往又多出一篇重复文档，最后还得手动拼接。

为了打通「浏览器深度阅读 → 思源笔记」，我写了 MIT 开源、本地优先的 Chrome 阅读工作台 **ContextFlow 笺流**。刚发布的 **`v1.2.0`**（Chrome 商店中英双语版与四端桌面端已全部上线）把**思源笔记全面兼容**和全新的「朱笺引流」视觉体系做完整了，来链滴社区向同好汇报并求建议。

### 针对思源笔记用户的核心体验（v1.2.0）

1. **思源 Kernel API 自动探活 + 扩展底栏动态切换「同步思源」**
   - 连接桌面端配置好思源目标后，扩展底栏会自动切换显示「**同步思源**」（同时支持 Obsidian 与本地 Markdown 目录按需切换）。
   - 内置 `urlKey` 归一化（自动去除 `utm_*`、`fbclid`、hash 等参数，arXiv `/abs/` 与 `/html/` 归并）并维护 `siyuanBlockId`：**同一篇文章分多次追加高亮、原位批注、粘贴截图或 AI 追问，持续幂等更新同一份思源文档**，不再制造重复剪藏。
2. **思源 Token 绝不进浏览器扩展**
   - 思源 Token、本地服务凭据与 API Key 只保存在本机桌面服务中，绝不写入扩展侧；浏览器与桌面端通过 MV3 Native Messaging 一次性弹窗确认配对，校验精确扩展 Origin 白名单 + `X-ContextFlow: 1` 预检头。
3. **零 DOM 侵入高亮 + 1px 避让字形空间连线**
   - 基于 `CSS Custom Highlight API` 渲染四色高亮，不往宿主页面插 `<span>`，不破坏 React/Vue 排版（实测 22 个主流阅读站通过率 95.5%，已修复少数派与 arXiv 侧栏遮挡）；
   - 展开侧栏以 1px 虚线自动绕开同行文字连接原文与卡片；支持收起侧栏悬停换色、右缘热力标尺、`Alt+[` / `Alt+]` 键盘巡览、2× 阅读金句分享卡片，以及「上次读到这里」离开 6 小时后回跳轻条。
4. **按需开启 Chat2Agent（仅同步思源无需配置 AI）**
   - 只用思源同步的话完全不需要配置任何大模型；
   - 需要追问时，桌面端可一键启用本机已发现的 **Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi**（或 Ollama / 自有 API），提供一键「**对照我的笔记**」「**查证域外资料**」「**通俗解释**」。**写入目标与 Agent 只读笔记目录严格分离**，v1.2.0 为全 Agent 加固 Safe 档隔离，撤销或切换笔记目录立即生效。

### 坦诚说明当前边界

- **基础阅读免桌面端**：只装 Chrome 扩展即可零配置高亮、写批注、用离线阅读库检索、导出 Markdown 与 2× 金句卡片（无账号、无遥测，支持 32 MB JSON 本地备份）。
- **桌面端未购商业签名**：`v1.2.0` 提供 macOS（ARM64 / Intel）与 Windows（x64 / ARM64）四端独立安装包（内置运行环境，免装 Node/终端）与 SHA-256 校验，但个人开源项目尚未购买商业签名 / Apple 公证，首次启动需按系统官方「仍要打开 / 仍要运行」放行（切勿关闭 Gatekeeper）；源码完全 MIT 开源，可直接审查或自行构建。
- **暂不支持 Chrome 内置 PDF 阅读器**：MV3 限制无法注入内置 PDF viewer，论文推荐使用 arXiv `/html/` 页面。

### 体验入口

- 免安装在线试玩（20 秒体验原位批注与 1px 连线）：https://pengheliu.github.io/ContextFlow/try.html?utm_source=ld246&utm_medium=community&utm_campaign=v1_2_0
- Chrome 商店安装（v1.2.0 已公开）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 官网 & 1:41 演示视频：https://pengheliu.github.io/ContextFlow/?utm_source=ld246&utm_medium=community&utm_campaign=v1_2_0#promo-video
- 桌面端下载（v1.2.0 四端安装包）：https://pengheliu.github.io/ContextFlow/download.html?utm_source=ld246&utm_medium=community&utm_campaign=v1_2_0
- GitHub 源码（MIT）：https://github.com/PengheLiu/ContextFlow

![ContextFlow 笺流真实阅读界面](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/readme/inline-annotation.png)

![单文件持续增量同步](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png)

欢迎思源社区的朋友试用拍砖！特别想听听大家对思源文档块结构、属性/标签排版以及增量同步细节的真实建议。
```

---

### W2-2. V2EX (`/go/create` 分享创造) — `Browser Login Required`

- **Target Node**: `https://www.v2ex.com/go/create`（分享创造）
- **Verified Rules**: Strictly developer sharing (engineering tradeoffs, caveats, MIT source) so mods never move it to `/go/promotions`; 10-minute self-move window if needed; zero QR codes/WeChat groups/hype; do not repost the same project repeatedly.

**Title:**
```text
做了个 MIT 开源本地优先 Chrome 阅读工作台 ContextFlow 笺流（v1.2.0）：零侵入高亮、隔离 Safe 档调用本机 8 款 Agent，持续同步 Obsidian / 思源
```

**Post Body (Ready to Paste):**
```markdown
做这个项目是因为自己日常读技术长文和 arXiv HTML 论文时，一直有两个很具体的别扭点：

1. **高亮和笔记库割裂**：传统高亮插件往页面里塞 `<span>`，在 React/Vue 站点动辄破版或刷新就丢；读完还要切去 Obsidian / 思源复制粘贴，过两天回看补两条批注又会多出一份重复剪藏。
2. **大多数网页 AI 侧栏停留在「Chat2HTML」**：只把当前单页正文塞进 prompt 孤立总结。真正有价值的追问——比如「这个结论和我半年以前在笔记里记的架构判断哪里冲突？」「外部有没有更新的基准数据？」——单页 AI 根本答不上来。

所以做了 MIT 开源、本地优先的 **ContextFlow 笺流**（Chrome 扩展 + 可选桌面端），刚刚把 **`v1.2.0`** 推完了全端（Chrome 商店已审核上线 v1.2.0 中英双语版、四端桌面安装包与官网在线试玩页均已同步），来 `/go/create` 分享一下架构取舍和这一版踩过的工程坑。

### 做了什么（刻意拆成两层，按需启用）

**第一层：仅装 Chrome 扩展（零配置、免账号、无遥测）**
- **零 DOM 侵入高亮**：在 MV3 `ISOLATED` world 里用 `CSS Custom Highlight API` 渲染四色高亮，不往宿主页面插任何节点；命中检测通过 `caretPositionFromPoint` + 单遍归一化文本索引 + W3C 三层锚点降级（`TextPosition → TextQuote → 上下文打分 fuzzy → 显式 orphan`）完成。`v1.2.0` 修掉了高频 DOM 变动 400ms 防抖饿死与 41 万字零批注页 CPU 10.3× 放大的问题，22 个主流阅读站通过率 95.5%（也修了少数派 375px 与 arXiv 49px 的 Push 侧栏遮挡）。
- **克制的空间交互**：常态零干扰；悬停或跳转瞬间在 Shadow DOM 里画一条 1px 避让字形贝塞尔虚线（行中选区先贴行间空白绕出正文列再拐向侧栏）；支持收起侧栏悬停换色、右缘热力标尺、`Alt+[` / `Alt+]` 键盘巡览、2× 批注金句分享卡片、离线阅读库 + 32 MB JSON 本地备份，以及**免桌面端一键直发 Obsidian（`obsidian://new`）**。

**第二层：可选桌面配套端（Chat2Agent + 单文件持续同步）**
- **8 款本地 Agent 实测适配**：自动探测并一键启用本机已装的 **Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi**，以及 Ollama / LM Studio 和自有 OpenAI/Anthropic 兼容 API。阅读浮层提供一键「对照我的笔记」「查证域外资料」「通俗解释」，引用旧笔记时输出 Obsidian `[[wikilink]]`。
- **v1.2.0 Safe 档纵深隔离加固**：把网页内容交给本地 Coding Agent 必须锁死安全边界——密钥绝不进扩展；扩展仅通过 MV3 Native Messaging 一次性桌面弹窗确认配对，后端校验精确 `chrome-extension://<id>` Origin + `X-ContextFlow: 1` 预检头；**笔记写入目录与 Agent 只读目录严格分开授权**。这一版针对 Codex Safe 档（`app-server` 与 `exec` 双路径）启用了由 ContextFlow 托管的隔离 `CODEX_HOME`（白名单清洗 `config.toml`，剥离全局 `AGENTS.md`、`mcp_servers`、记忆、插件与 Hooks，仅软链 `auth.json`），固定空临时工作目录；撤销或更换笔记目录后立即生效，且自动排除同步目录与本文自身记录防止自我引用。
- **单文件持续增量同步**：支持 **Obsidian、本地 Markdown 目录与思源笔记（v1.2.0 补齐 Kernel API 探活与扩展底栏动态切换）**，同一篇文章后续追加批注或问答持续更新同一份文件。仅同步笔记完全无需配置 AI。

### 坦诚说清楚当前限制

- **桌面端安装包未购商业签名**：`v1.2.0` 提供 macOS（ARM64 / Intel）与 Windows（x64 / ARM64）独立安装包（内置运行环境，免终端命令）和 SHA-256 校验，但个人开源项目目前没买 Apple Developer ID / Windows 签名证书，首次打开需按系统官方「仍要打开 / 仍要运行」放行（切勿关闭 Gatekeeper）；介意未签名二进制可直接审源码自行构建或走 Node.js 22.13+ CLI 路径。
- **暂不支持 Chrome 内置 PDF 阅读器**：MV3 内容脚本无法注入内置 PDF viewer，论文推荐用 arXiv `/html/` 页。
- **本地优先 ≠ AI 完全离线**：不连桌面端或仅用 Ollama 时全程本地；如果接入云端模型或联网 Agent，选区、提问与授权读取的笔记片段会发往你自己配置的服务商。

### 体验与源码

- 免安装在线试玩（不用装扩展就能体验选区、1px 连线与导出）：https://pengheliu.github.io/ContextFlow/try.html?utm_source=v2ex&utm_medium=create&utm_campaign=v1_2_0
- Chrome 商店（v1.2.0 中英双语已过审）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 官网 & 1:41 演示视频：https://pengheliu.github.io/ContextFlow/?utm_source=v2ex&utm_medium=create&utm_campaign=v1_2_0#promo-video
- 桌面端下载（v1.2.0 四端）：https://pengheliu.github.io/ContextFlow/download.html?utm_source=v2ex&utm_medium=create&utm_campaign=v1_2_0
- GitHub 源码（MIT）：https://github.com/PengheLiu/ContextFlow

![ContextFlow 笺流真实阅读界面](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/readme/inline-annotation.png)

![Chat2Agent 与 8 款本地 Agent](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)

欢迎各位 V 友拍砖，尤其是对 `CSS.highlights` 在奇葩排版站点上的边界 case，以及浏览器调用本地 Coding Agent 时的权限隔离设计，非常想听听大家的看法。
```

---

### W2-3. Obsidian Official Forums (`forum.obsidian.md` + `forum-zh.obsidian.md`) — `Browser Login Required`

- **EN Target**: `https://forum.obsidian.md/c/share-showcase/` · Tags: `browser-extension`, `open-source`, `local-first`, `web-clipper`
- **ZH Target**: `https://forum-zh.obsidian.md/` · Category: `经验分享` / 周边工具 *(adapt EN copy below or use updated `v1.2.0` Chinese version highlighting Option A「笺流」, zero-companion `obsidian://new`, and `[[wikilink]]` vault comparisons)*
- **Verified Rules**: Present completed functional work, disclose external companion + security/privacy boundaries clearly, link public MIT repo, complement (never disparage) official Obsidian Web Clipper.

**EN Title (`forum.obsidian.md` · `Share & showcase`):**
```text
ContextFlow v1.2.0 (MIT, Open Source) — Zero-DOM Chrome marginalia, direct obsidian://new handoff, single-file vault sync & Safe-Mode local-agent vault comparison
```

**EN Post Body (Ready to Paste):**
```markdown
Hi everyone,

I'd like to share **ContextFlow v1.2.0**, an MIT-licensed, local-first Chrome reading workbench (now with full bilingual English + Chinese UI live on the Chrome Web Store) designed to work **alongside** Obsidian Web Clipper rather than replace it.

### How it complements Obsidian Web Clipper

Official Obsidian Web Clipper is unbeatable when you want a lightweight, zero-dependency snapshot of an entire article. ContextFlow focuses on a different part of the loop — **active marginalia while reading live technical posts/papers, and revisiting the same article incrementally**:

1. **Extension-Only Tier (Zero setup, no account, no desktop app required)**
   - **Zero-DOM 4-color highlights** powered by the browser's **CSS Custom Highlight API** (never injects `<span>` tags or breaks React/Vue layouts; tested at 95.5% pass rate across 22 major reading sites).
   - **On-demand 1px glyph-avoiding Bézier tether** connecting the highlighted passage to its margin card (routing along the baseline gutter around inline prose instead of slicing across text), plus off-screen directional pills (`↑` / `↓`), hover-peek recoloring when collapsed, edge minimap rail (`Alt+[` / `Alt+]`), and a "Resume where you left off" bar when returning after ≥6 hours.
   - **Direct `obsidian://new` handoff** straight from the extension (zero companion app needed), source-linked Markdown export, 2× editorial quote cards, offline Reading Library with jump-back to original passage, and 32 MB local JSON backup/restore.

2. **Optional Desktop Companion Tier (Continuous single-file sync + Safe-Mode local agents)**
   - **Continuous single-file sync**: Picks from Obsidian's registered vaults (never scans your whole disk) and normalizes article URLs (`utm_*`, hashes, arXiv `/abs/` vs `/html/`) so revisiting an article days later updates the **same `.md` file in place** instead of creating duplicate clips. (Also supports plain Markdown folders and full **SiYuan Notes** parity. No AI setup required if you only want sync.)
   - **One-click "Compare with my notes" (`Chat2Agent`)**: Invokes local agents you already run (**Claude Code, Codex CLI, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, Pi**), BYOK APIs, or local **Ollama / LM Studio** — returning answers with Obsidian `[[wikilink]]` references.
   - **Hardened Safe Mode & permission separation**: Sync write folder and agent read folder are authorized independently. In v1.2.0, Codex Safe Mode runs with an isolated whitelist-sanitized `CODEX_HOME` (stripping global `AGENTS.md`, `mcp_servers`, hooks, and plugins) in an empty temp working dir, and revoking or switching vault read access takes effect immediately across all 8 agents.

### Screenshots

![ContextFlow spatial reading workbench](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/en/01-spatial-reading.png)

![Continuous Obsidian Markdown sync](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/en/04-seamless-obsidian-sync.png)

### Transparent Caveats
- **Unsigned desktop installers**: Standalone macOS (ARM64/Intel) and Windows (x64/ARM64) companion installers ship with bundled runtime and SHA-256 hashes, but are currently unsigned/unnotarized (follow Apple's official "Open Anyway" flow without disabling Gatekeeper, or build from MIT source). Again, you do **not** need the desktop app for highlighting, Markdown export, or `obsidian://new` handoff.
- **No Chrome built-in PDF viewer**: MV3 blocks content scripts in Chrome's PDF viewer; use arXiv `/html/` for papers.
- **Local-first ≠ offline AI**: Core reading, library, and sync stay local with no telemetry; if you configure a cloud LLM or web-searching agent, selected passages and explicitly authorized note snippets go to the provider you chose.

### Links
- Try the zero-install web sandbox first (20s): https://pengheliu.github.io/ContextFlow/en/try.html?utm_source=obsidian_forum&utm_medium=showcase&utm_campaign=v1_2_0
- Chrome Web Store (v1.2.0 EN + ZH): https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- Website & 1:38 English walkthrough film: https://pengheliu.github.io/ContextFlow/en/?utm_source=obsidian_forum&utm_medium=showcase&utm_campaign=v1_2_0#promo-video
- Compare vs Obsidian Web Clipper & Readwise: https://pengheliu.github.io/ContextFlow/en/obsidian-web-highlighter.html?utm_source=obsidian_forum&utm_medium=showcase&utm_campaign=v1_2_0
- GitHub (MIT): https://github.com/PengheLiu/ContextFlow

Feedback from Obsidian power users — especially on incremental Markdown structure, frontmatter conventions, and `[[wikilink]]` citation ergonomics — is very welcome!
```

---

### W2-4. 少数派 Matrix (`sspai.com`) — `Browser Login Required`

- **Verified Rules (`少数派风格指南` & Matrix 审核红线)**:
  1. **严禁纯通告/软文口吻**：方法论与深度阅读反思占 ≥70%，工具作为验证这套理念的开源实践自然出场，开头/文末坦诚披露开发者身份与局限。
  2. **严格排版**：中西文与数字间加半角空格（如 `v1.2.0`、`8 款`），引号统一用直角引号「」，段落不首行缩进。
  3. **首发策略**：若投稿「编辑部精选」（冲首页推荐），须**先在少数派发布**（首发或个人渠道发布未超一周），再发其他长文平台；若选择社区直接发布则无首发限制。
- **Draft Action**: Use the complete 1,950-word essay in `docs/growth/launch-kit/china-wave.md` (Section 6: *《从 Chat2HTML 到 Chat2Agent：重新设计深度阅读与个人知识库的连接方式》*) and apply these **4 mandatory `v1.2.0` upgrades** before posting:
  1. Update brand name to **ContextFlow 笺流（`v1.2.0`）** and open with explicit **「与 Obsidian Web Clipper 共存互补」** framing (Web Clipper 负责快速归档，笺流负责精读批注与持续演进).
  2. Add **zero-companion `obsidian://new` 直发** + **2× 阅读金句卡片** + **一键「对照我的笔记」带 `[[wikilink]]` 溯源** in Section 三.
  3. Mention **v1.2.0 Safe 档纵深隔离**（独立授权只读目录、撤销立即生效）and **思源笔记全面兼容**.
  4. Replace footer links with UTM-tagged `v1.2.0` entry points:
     - 免安装在线试玩：`https://pengheliu.github.io/ContextFlow/try.html?utm_source=sspai&utm_medium=matrix&utm_campaign=v1_2_0`
     - 官网 1:41 演示：`https://pengheliu.github.io/ContextFlow/?utm_source=sspai&utm_medium=matrix&utm_campaign=v1_2_0#promo-video`
     - Chrome 商店：`https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm`
     - GitHub（MIT）：`https://github.com/PengheLiu/ContextFlow`

---

### W2-5. 稀土掘金 (`juejin.cn`) — `Browser Login Required`

- **Target Category & Tags**: 前端 / 人工智能 · Tags: `Chrome扩展` `前端架构` `CSS` `AI Agent` `开源`
- **Verified Algorithm & Policy**:
  - Ranking prioritizes **收藏量 (Bookmarks)** and **完读率** — lead with concrete engineering code/architecture and benchmarks (not feature lists).
  - **Green light** for GitHub repo, online sandbox (`try.html`), and official docs links.
  - **Strict red line**: ZERO personal WeChat IDs, QR codes, external commercial groups, or "like/follow to unlock" prompts.
- **Draft Action**: Expand Section 7 of `docs/growth/launch-kit/china-wave.md` with **three high-bookmark `v1.2.0` engineering additions**:
  1. **Performance post-mortem**: How we eliminated the 400ms high-frequency DOM debounce starvation and **10.3× CPU amplification on 417k-char zero-annotation pages** (reaching **95.5% pass rate across 22 real reading sites** and fixing sspai 375px / arXiv 49px Push sidebar occlusion).
  2. **Hardened Agent Sandboxing (`Safe Mode`)**: Designing an isolated `CODEX_HOME` (whitelist-sanitized `config.toml`, stripping `mcp_servers`, global `AGENTS.md`, memory, plugins, and hooks, empty temp cwd, immediate revocation + self-reference exclusion) so untrusted webpage text cannot pivot into local tool abuse.
  3. **Retention Loop via Text Fragments**: Combining W3C 3-tier anchor fallback with browser Text Fragment jump-back and 6-hour resume detection.
  - UTM Sandbox CTA: `https://pengheliu.github.io/ContextFlow/try.html?utm_source=juejin&utm_medium=article&utm_campaign=v1_2_0`
  - UTM Video CTA: `https://pengheliu.github.io/ContextFlow/?utm_source=juejin&utm_medium=article&utm_campaign=v1_2_0#promo-video`

---

## 6. Wave 3 — High-Leverage Global Launches & Gated Directories (Days 11–21)

### Pre-Flight Readiness Gate (Check ALL Before Firing Wave 3)
- [ ] **GitHub Stars ≥ 25** (hard automated gate for `awesome-opencode`; ideal `≥ 40–50` before Show HN / Product Hunt).
- [ ] **Chrome Web Store Authentic Ratings ≥ 5–10 (`≥ 4.8★`)** (eliminates `0 ratings` trust cliff on CWS landing).
- [ ] **English `1:38` Promo Film (`assets/promo/promo-en.mp4`)** uploaded to YouTube and embedded in the Chrome Web Store video slot.
- [ ] **Zero unresolved P0 bugs** from Wave 1–2 early adopters across Chrome, macOS, Windows, Obsidian, and SiYuan.

---

### W3-1. `awesome-opencode/awesome-opencode` (`11,366★`) — `Hold Until ≥ 25★` → `gh CLI`

- **Live Verified Status**: `11,366★`, pushed `2026-12-17` (merged PR `#1150` `docs: add feega to projects`).
- **Hard Gates (`contributing.md` verified `2026-12-19`)**:
  1. **≥ 25 GitHub stars** AND ≥ 30 days old (currently `4★`, 121 days old → **WAIT until `≥ 25★`**!).
  2. **NEVER edit `README.md`** (auto-generated from `data/projects/*.yaml`).
  3. **Version note (`PR #1027`)**: Explicitly state OpenCode CLI version support in `description`.
  4. **Tagline ≤ 120 chars** (verified below at **`110 chars`**).

**Exact File to Create: `data/projects/contextflow.yaml`**
```yaml
name: ContextFlow
repo: https://github.com/PengheLiu/ContextFlow
tagline: Local-first Chrome reading workbench invoking local OpenCode beside web highlights with Obsidian & SiYuan sync
description: Open-source (MIT) Chrome reading workbench and optional macOS/Windows desktop companion (v1.2.0) that moves browser reading from isolated single-page Chat2HTML to Chat2Agent. Auto-discovers and invokes local OpenCode CLI (supporting current OpenCode CLI workflows alongside Claude Code, Codex, and 5 other local agents) directly beside zero-DOM CSS highlights in hardened read-only Safe Mode—combining external research with an independently authorized local notes folder, then continuously syncing annotations to one living Markdown file in Obsidian, a local folder, or SiYuan Notes.
```

**PR Title**: `docs: add contextflow to projects`

---

### W3-2. Show HN (`news.ycombinator.com/submit`) — `Hold Until Gate` → Browser Login

- **Verified Official Rules (`news.ycombinator.com/showhn.html`)**:
  - Must be something **you made** that readers can **actually try out without forced signup/email** (ContextFlow passes cleanly: zero-install **`en/try.html` sandbox** + zero-signup CWS `v1.2.0` + MIT source!).
  - Do NOT submit a pure landing/waitlist page; submit the **GitHub repo (`https://github.com/PengheLiu/ContextFlow`)** directly (clean URL, no UTMs!).
  - Title strictly `<= 80` chars, starts with `Show HN:`, zero exclamation marks, zero hype words.
- **Optimal Timing Window**: **Tuesday–Thursday, `08:30–10:30 AM US Eastern` (`13:30–15:30 UTC`)**. Post the Minute-1 Technical Founder Comment immediately and stay online for 4–6 hours answering every engineering/security question candidly.

**Title Candidates (Character-Count Verified `<= 80`):**
1. **Recommended (`76 chars`)**: `Show HN: ContextFlow – Local-first Chrome reader connecting local CLI agents`
2. **Engineering (`78 chars`)**: `Show HN: ContextFlow – Zero-DOM highlights, local coding agents, Obsidian sync`

**Minute-1 Technical Founder Comment (Updated to `v1.2.0`):**
```markdown
Hi HN, I built ContextFlow (v1.2.0, MIT) — a local-first Chrome reading workbench (extension + optional desktop companion) for people reading long engineering posts, docs, and arXiv HTML papers.

You can try the spatial highlighting and 1px tether in ~20 seconds with zero install or signup on the browser sandbox: https://pengheliu.github.io/ContextFlow/en/try.html?utm_source=show_hn&utm_medium=comment&utm_campaign=v1_2_0

**Why I built it:**
Most browser AI extensions are stuck in "Chat2HTML": they scrape the current DOM and run an isolated single-page Q&A. That fails on the questions that actually matter while reading — *"How does this contradict the notes I wrote six months ago?"* or *"Has a newer paper invalidated this claim?"* Meanwhile, DOM-injecting highlighters (`<span>` wrappers) break React/Vue layouts, and notes still require copy-pasting into Obsidian or SiYuan.

**Architecture across two strict boundaries:**

1. **Extension only (zero setup, no account, no telemetry, bilingual EN + ZH):**
   - **Zero-DOM highlights via CSS Custom Highlight API**: Runs entirely in MV3's default `ISOLATED` world (verified via visual probe extension to paint identically to `<mark>`, avoiding any `MAIN`-world bridge). Hit-testing uses `caretPositionFromPoint` against resolved `Range` objects.
   - **Scale & anchor resilience**: Tested on 417k-char arXiv `/html/` papers (recently fixed a 400ms high-frequency DOM debounce starvation bug and a 10.3x CPU amplification on zero-annotation long pages; currently 95.5% pass rate across 22 major reading sites). Single-pass normalized text index + W3C-style 3-tier fallback (`TextPosition` -> `TextQuote` -> context-scored fuzzy -> explicit `orphan` badge).
   - **1px glyph-avoiding Bézier tether**: Invisible by default; on hover/jump, a `pointer-events: none` Shadow DOM SVG routes mid-line highlights horizontally along the baseline gutter out past the text column before curving to the margin card, switching to directional pills (`↑`/`↓`) off-screen. Also ships hover-peek 4-color recolor, edge minimap (`Alt+[` / `Alt+]`), direct `obsidian://new` handoff (no desktop app required), 2x quote cards, offline IndexedDB Reading Library with Text Fragment jump-back, and 32 MB JSON backup.

2. **Optional desktop companion (Chat2Agent + continuous single-file sync):**
   - **8 local CLI agents + Ollama/BYOK**: Auto-discovers **Claude Code, Codex CLI, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, and Pi** plus BYOK APIs and Ollama/LM Studio, with one-click "Compare with my notes" (returning Obsidian `[[wikilink]]` citations) and external web verification.
   - **Hardened Safe Mode & zero secrets in extension**: API keys and vault tokens never enter Chrome. Extension talks to `127.0.0.1` only from the Service Worker after a short-lived MV3 Native Messaging handshake requiring an explicit desktop "Allow" click (raced against disconnect/65s timeout), exact `chrome-extension://<id>` Origin validation, and `X-ContextFlow: 1` preflight. Sync destination and agent read folder are authorized separately; Codex Safe Mode runs inside a ContextFlow-managed isolated `CODEX_HOME` (whitelist-sanitized `config.toml`, stripping global `AGENTS.md`, `mcp_servers`, hooks, and plugins) in an empty temp cwd, with immediate revocation on folder change and self-reference exclusion.
   - **Continuous single-file sync**: Updates the *same* article file in **Obsidian, a local Markdown folder, or SiYuan Notes** (Kernel API auto-probe + `siyuanBlockId`) instead of generating duplicate clips.

**Honest caveats:**
- **Unsigned desktop installers**: macOS (ARM64/Intel) and Windows (x64/ARM64) installers are currently unsigned/unnotarized (SHA-256 hashes published; macOS requires Apple's official "Open Anyway" flow — never disable Gatekeeper). Everything is MIT and buildable from source, and the core Chrome extension works standalone including `obsidian://new` handoff.
- **No Chrome built-in PDF viewer**: MV3 blocks content scripts in Chrome's PDF viewer; use arXiv `/html/` for papers.
- **Local-first != offline AI**: Core reading, library, and sync stay local with zero telemetry; if you wire up a cloud LLM or web-searching agent, selected passages and explicitly authorized note snippets go to your chosen provider.

Chrome Web Store (v1.2.0): https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
Website & 1:38 walkthrough: https://pengheliu.github.io/ContextFlow/en/?utm_source=show_hn&utm_medium=comment&utm_campaign=v1_2_0#promo-video

I'd especially appreciate HN's critique on:
1. Edge cases with `CSS.highlights` + `caretPositionFromPoint` on heavy Shadow DOM or virtualized readers.
2. Prompt-injection / read-only vault sandboxing patterns when combining untrusted webpage text with local coding agents.
3. Sustainable code-signing paths for solo MIT desktop apps without enterprise CA overhead.
```

---

### W3-3. Product Hunt Optimal Timing Checklist & `v1.2.0` Listing — `Hold Until Gate` → Browser Login

- **Verified Optimal Timing Window**:
  - **Day**: **Tuesday, Wednesday, or Thursday** (peak organic traffic; avoid Mon noise, Fri drop-off, and major US holidays — e.g., **DO NOT launch Dec 24–Jan 2**; target **Tue Jan 5 – Thu Jan 14, 2027** after Wave 1–2 momentum!).
  - **Exact Time**: **`12:01 AM PST`** (UTC-8 in winter; double-check Pacific Time conversion because PH resets daily leaderboard at midnight PT and does not auto-shift to your local timezone).
- **Verified Pre-Launch & 24-Hour Checklist**:
  - [ ] **Account readiness**: Maker profile aged, complete bio/avatar/links, active commenting for ≥1–2 weeks before launch (cold accounts trigger anti-spam filters).
  - [ ] **Assets ready**:
    - Logo: `240×240` Option A「朱笺引流」icon.
    - Gallery: 5 English slides (`store/media/en/01-spatial-reading.png` through `05-reading-library-privacy.png`) + `<60s` YouTube EN video cut as Slot #1.
    - Main CTA URL: `https://pengheliu.github.io/ContextFlow/en/?utm_source=producthunt&utm_medium=launch&utm_campaign=v1_2_0`
  - [ ] **Hour 0 (`12:01 AM PST`)**: Verify homepage listing live → immediately post pinned Maker Comment below.
  - [ ] **Hours 1–8**: Share with early GitHub/V2EX/Obsidian/SiYuan testers asking for **honest feedback & questions** (**strict PH rule: NEVER ask directly for upvotes or send direct upvote links**).
  - [ ] **Hours 9–24**: Post X launch thread + respond to every single PH comment within 15–30 minutes; stagger updates across EU and US West Coast hours until `11:59 PM PST`.

**Verified Listing Metadata (`v1.2.0`):**
- **Name**: `ContextFlow`
- **Tagline (`59/60 chars`)**: `Local-first Chrome reader with local AI agents & vault sync`
- **Short Description (`257/260 chars`)**:
  ```text
  Read the web with your notes and local AI beside every passage. Zero-DOM CSS highlights, 1px glyph-avoiding tether, 8 local agents (Claude Code, Codex, OpenCode & more) in Safe Mode, and continuous sync to Obsidian, SiYuan Notes & Markdown. MIT open source.
  ```
- **Topics**: `Chrome Extensions`, `Productivity`, `Open Source`, `Artificial Intelligence`
- **Pricing**: `Free` (MIT Open Source)

**12:01 AM PST Maker Comment (Updated to `v1.2.0`):**
```markdown
Hey Product Hunt 👋 I'm Penghe, the indie builder behind ContextFlow (v1.2.0, MIT open source).

I built ContextFlow to work alongside Obsidian Web Clipper because deep web reading kept breaking in two places:
1. Highlighter extensions inject `<span>` tags that wreck React/Vue pages or trap notes in yet another cloud account.
2. Browser AI sidebars are almost all "Chat2HTML" — trapped inside a single webpage, unable to check external sources or compare against the notes already sitting in your local vault.

So ContextFlow splits into two clean layers:
- **Start in 20 seconds with just the Chrome extension** (no signup, no telemetry, bilingual EN + ZH): zero-DOM 4-color highlights (CSS Custom Highlight API), a 1px Bézier tether routing *around* inline text, hover-peek recolor, edge minimap (`Alt+[` / `Alt+]`), direct `obsidian://new` handoff, 2x quote cards, offline Reading Library, and 32 MB JSON backup.
- **Optionally pair the open-source desktop companion** (macOS ARM64/Intel & Windows x64/ARM64): invoke 8 local coding agents (**Claude Code, Codex, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, Pi**), BYOK APIs, or local Ollama in hardened read-only Safe Mode (isolated `CODEX_HOME`, separated read/write directories) to click "Compare with my notes" — then continuously sync each article to *one living file* in **Obsidian, SiYuan Notes, or local Markdown**.

**Two quick notes on transparency:**
- 100% MIT open source, no cloud account, no bundled AI subscription (use your own local agents/Ollama/keys).
- Standalone desktop installers are currently unsigned/unnotarized (SHA-256 verified, MIT source buildable). You don't need the desktop app at all to highlight, export Markdown, or send straight to Obsidian via `obsidian://new`.

Try the zero-install sandbox right in your browser (20s): https://pengheliu.github.io/ContextFlow/en/try.html?utm_source=producthunt&utm_medium=maker_comment&utm_campaign=v1_2_0

Would love to hear how you currently connect web reading with your local notes — hanging out here all day!
```

---

## 7. Audit Trail: Explicitly Skipped / Out-of-Scope Targets (Zero-Spam Proof)

| Repository / Thread | Live Finding (`2026-12-19`) | Why Skipped / Deferred |
| --- | --- | --- |
| **`kmaasrud/awesome-obsidian`** (`9,604★`) | Last push `2024-04-06`; last merged PR `2023-11-17`. | Effectively unmaintained (>2.5 yrs); replaced by active `thebigby10/awesome-obsidian`. |
| **`ridsuteri/Awesome-Chrome-Extensions`** (`223★`) | Last push `2024-05-11`; last merged PR `2022-10-01`. | Abandoned; replaced by active `xyNNN/awesome-chrome`. |
| **`punkpeye/awesome-mcp-servers`** (`99k★`), **`awesome-mcp-clients`** (`6.7k★`), **`yzfly/Awesome-MCP-ZH`** (`7.9k★`) | Active, strictly MCP servers/clients. | **Out of scope**: ContextFlow is neither an MCP server nor MCP client (in fact strips `mcp_servers` in Safe Mode). Submitting would be spam. |
| **`omgits0mar/awesome-claude-code-extensions`** (`6★`) | `0` merged PRs, last push `2026-07-28`. | Negligible traffic/ROI compared to `hesreallyhim/awesome-claude-code` (`60.3k★`). |
| **`rohitg00/awesome-claude-code-toolkit`** (`2,914★`) | Last push `2026-05-12`; primarily in-repo skills/plugins/agents. | Poor scope fit for an external Chrome extension + desktop workbench; stalled >7 months. |
| **`ruanyf/weekly#14058` (`谁在招人`)** | Monthly developer hiring thread. | Strictly for job postings — never post software self-recommendations inside it. |
