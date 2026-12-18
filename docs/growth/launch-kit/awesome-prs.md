# ContextFlow Awesome-List Submission Kit (8 Curated Repositories)

> **Verified Live Formats**: Every section heading, table column, YAML schema, Issue Form field, and eligibility gate below was verified directly against the upstream repository's `README.md`, `CONTRIBUTING.md`, and `.github/ISSUE_TEMPLATE/` files.
> **Submission Discipline**: Never mass-submit identical copy-paste PRs; respect automated gates (star thresholds, form-only repos, generated catalogs) so every submission has the highest merge/approval rate.

---

## Eligibility & Submission Matrix (Check Before Submitting)

| # | Repository | Submission Method | Target Location | Pre-Submission Gate / Gotcha |
| --- | --- | --- | --- | --- |
| 1 | `kmaasrud/awesome-obsidian` | Pull Request | `README.md` → `## Browser extensions` (table) | Keep alphabetical order (insert before `Markdownload`) |
| 2 | `siyuan-note/awesome-siyuan` | Pull Request | `README.md` → `## 中文` → `### 相关项目` | Match `* [Owner/Repo: 简介](URL)` bullet format |
| 3 | `hesreallyhim/awesome-claude-code` | **Web UI Issue Form ONLY (NO PR!)** | `recommend-resource.yml` | >= 14 days active dev OR >= 100 stars (14-day rule met); **DO NOT check the honeypot last checkbox!** |
| 4 | `omgits0mar/awesome-claude-code-extensions` | **Web UI Issue Form** (fastest) or PR (`research/claude-native.json` + `make all`) | `add-project.yml` or `research/claude-native.json` | **NEVER hand-edit `catalog/` or `README.md`**; disclose bundled companion & local execution honestly |
| 5 | `awesome-opencode/awesome-opencode` | Pull Request (YAML file) | `data/projects/contextflow.yaml` | **NEVER edit `README.md`** (auto-generated); requires **>= 25 GitHub stars**, **>= 30 days old**, and documented OpenCode setup |
| 6 | `RoggeOhta/awesome-codex-cli` | Pull Request | `README.md` → `## Cross-Agent Tools` (or `## GUI & Desktop Apps`) | Pick **one** section only; include `img.shields.io` stars badge matching neighbors |
| 7 | `alexanderop/awesome-local-first` | Pull Request | `README.md` → `### Example Applications` → `**Knowledge Management & Notes**` | Match `- [Name](URL) – Description [Website](URL)` format |
| 8 | `PKM-er/awesome-obsidian-zh` | **GitHub Issue first** (recommended) | `GUIDE.md` or `### 数据同步与集成` / `### 思维导图与阅读` | Repo auto-indexes Obsidian `.js` community plugins; ask maintainers via Issue where an external Chrome companion belongs |

---

## 1. `kmaasrud/awesome-obsidian`

- **Repository**: `https://github.com/kmaasrud/awesome-obsidian`
- **Target File & Section**: `README.md` → `# External Tools` → `## Browser extensions`
- **Placement**: Insert alphabetically right **before** `| [Markdownload]...` (matching the existing 3-column table format: `Name | Description | Author`).

### Exact Markdown Line to Insert

```markdown
| [ContextFlow](https://github.com/PengheLiu/ContextFlow) | Open-source, local-first Chrome reading workbench with zero-DOM CSS highlights, inline marginalia, optional local AI agents, and continuous single-file Markdown sync to Obsidian vaults. | [PengheLiu](https://github.com/PengheLiu) |
```

### PR Title

```text
Add ContextFlow to Browser extensions
```

### PR Body

```markdown
Adds [ContextFlow](https://github.com/PengheLiu/ContextFlow) to `# External Tools` → `## Browser extensions` in alphabetical order.

- **License**: MIT (open source)
- **What it does**: Local-first Chrome extension (+ optional macOS/Windows desktop companion) for zero-DOM web highlighting (CSS Custom Highlight API), spatial margin annotations, and continuous single-file Markdown sync directly into local Obsidian vaults (updating one file per article instead of creating duplicate clips).
- **Live links verified**:
  - GitHub: https://github.com/PengheLiu/ContextFlow
  - Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
  - Website: https://pengheliu.github.io/ContextFlow/
```

---

## 2. `siyuan-note/awesome-siyuan`

- **Repository**: `https://github.com/siyuan-note/awesome-siyuan`
- **Target File & Section**: `README.md` → `## 中文` → `### 相关项目`
- **Placement**: Append at the end of `### 相关项目` (exact format `* [Owner/Repo: 描述](URL)`).

### Exact Markdown Line to Insert

```markdown
* [PengheLiu/ContextFlow: 开源本地优先 Chrome 阅读工作台，支持零 DOM 侵入网页高亮批注、本地 Agent 追问与单文档持续增量同步到思源笔记](https://github.com/PengheLiu/ContextFlow)
```

### PR Title

```text
Add ContextFlow to 相关项目
```

### PR Body

```markdown
在 `## 中文` → `### 相关项目` 下新增开源项目 [ContextFlow](https://github.com/PengheLiu/ContextFlow)（MIT 协议）。

- **简介**：本地优先的 Chrome 深度阅读工作台（浏览器扩展 + 可选桌面配套端），基于 CSS Custom Highlight API 实现零 DOM 侵入网页四色高亮与原位批注，连接桌面端后支持将同一篇文章的高亮、批注与 AI 问答持续增量同步到同一份思源笔记文档（无需配置 AI 即可仅使用同步），同时支持按需调用本地 Agent 或自有模型。
- **公开入口**：
  - GitHub：https://github.com/PengheLiu/ContextFlow
  - Chrome 商店：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
  - 官网与演示：https://pengheliu.github.io/ContextFlow/
```

---

## 3. `hesreallyhim/awesome-claude-code`

> **CRITICAL — DO NOT OPEN A PULL REQUEST!**
> `hesreallyhim/awesome-claude-code` rejects direct README PRs and runs an automated validator strictly on its **GitHub Web UI Issue Form**.
>
> - **Submission URL**: `https://github.com/hesreallyhim/awesome-claude-code/issues/new?template=recommend-resource.yml`
> - **Eligibility check**: Requires either `(a) >= 14 days of active development since first commit` OR `(b) >= 100 stars`. ContextFlow satisfies `(a)` (active commits since August 2026).
> - **HONEYPOT WARNING**: Leave the **very last checkbox** (`Do not check the following box - leave it unchecked...`) **UNCHECKED**, or the validator will reject the submission automatically.

### Exact Web UI Issue Form Field Answers

| Form Field | Exact Value to Enter |
| --- | --- |
| **Title** | `[Resource]: ContextFlow` |
| **Display Name** | `ContextFlow` |
| **Category** (dropdown) | `Documentation, Knowledge & Learning > Obsidian` *(Alternative if maintainer prefers: `Alternative Clients`)* |
| **Link** | `https://github.com/PengheLiu/ContextFlow` |
| **Author Name** | `PengheLiu` |
| **Author Link** | `https://github.com/PengheLiu` |

### `Description` Field (`431 chars` — strictly `10–500` chars, descriptive, non-promotional, zero "you/your")

```text
An MIT-licensed, local-first Chrome reading workbench and optional desktop companion that invokes local Claude Code directly beside highlighted web passages and arXiv HTML papers. Pairs browser zero-DOM CSS highlights with Claude Code in Safe read-only mode to search beyond the current page, query an independently authorized Obsidian/Markdown notes folder, and continuously sync annotations back to one Markdown file per article.
```

### `Checklist` Field Instructions

- `[x]` I have visited this repo before with my own eyes, and I have confirmed that this resource is sufficiently distinct from any existing resource
- `[x]` All links are working and publicly accessible
- `[x]` This resource is specific to Claude Code *(Note: ContextFlow includes native, tested Claude Code CLI discovery, streaming session management, and Safe read-only vault authorization)*
- `[x]` I have read the CONTRIBUTING.md
- `[x]` I promise I actually did these things and not doing so is shameful and lazy
- `[ ]` **LEAVE UNCHECKED!** (`Do not check the following box - leave it unchecked. By checking this box, I admit that I am not reading any of these statements.`)

---

## 4. `omgits0mar/awesome-claude-code-extensions`

> **Upstream Rules (`CONTRIBUTING.md`)**:
> - **Path A (Fastest & Recommended)**: Submit via the Web UI Issue Form (`https://github.com/omgits0mar/awesome-claude-code-extensions/issues/new?template=add-project.yml`).
> - **Path B (Pull Request)**: Edit `research/claude-native.json`, update its SHA-256 and `checked_at` in `research/manifest.json`, and run `make all`. **NEVER hand-edit `catalog/by-kind/tools-interfaces.md`, `catalog/catalog.json`, or `README.md`.**

### Path A · Web UI Issue Form (`add-project.yml`)

| Form Field | Exact Value to Enter |
| --- | --- |
| **Title** | `[Add]: ContextFlow` |
| **Project name** | `ContextFlow` |
| **Canonical GitHub URL** | `https://github.com/PengheLiu/ContextFlow` |
| **Artifact kind** (dropdown) | `Interface or monitoring tool` |
| **Supported clients and standards** (checkboxes) | Check **`Claude Code`** and **`Codex`** *(leave `Agent Skills` and `MCP` unchecked)* |
| **License and license-file URL** | `MIT — https://github.com/PengheLiu/ContextFlow/blob/main/LICENSE` |

**`One-sentence factual description`:**
```text
Local-first Chrome reading workbench and optional desktop companion that invokes local Claude Code and Codex CLI beside web highlights with independently authorized vault retrieval and continuous Obsidian/Markdown sync.
```

**`Compatibility and installation evidence`:**
```markdown
- Claude Code & Codex CLI discovery, connection verification, streaming Q&A, and setup guide: https://github.com/PengheLiu/ContextFlow/blob/main/README.en.md
- Tested release notes covering Claude Code & Codex CLI end-to-end verification: https://github.com/PengheLiu/ContextFlow/blob/main/docs/RELEASE_1_1_7.md
- Architecture and security boundaries (`Native Messaging`, Safe read-only mode, separate read/write directories): https://github.com/PengheLiu/ContextFlow/blob/main/DESIGN.md
- Chrome Web Store listing: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- Desktop downloads (macOS ARM64/Intel & Windows x64/ARM64, unsigned MIT): https://pengheliu.github.io/ContextFlow/download.html
```

**`Security-relevant behavior` (check honestly per repo transparency policy):**
- `[ ]` Runs automatic lifecycle hooks
- `[x]` Executes shell commands or downloads code *(Explain in follow-up note if asked: invokes user-selected local CLI agents via local desktop companion; ships optional standalone unsigned Electron/Node desktop installers on GitHub Releases)*
- `[x]` Uses broad filesystem, browser, cloud, or production credentials *(Explain: Chrome extension uses `nativeMessaging` + localhost pairing; local companion reads only explicitly user-authorized notes folder and writes only to separately authorized sync destination; Safe mode is default)*
- `[ ]` Exposes destructive or externally visible actions
- `[ ]` None of the above is documented

**`Disclosure`:**
- `[x]` I am an author, maintainer, sponsor, or otherwise affiliated with this project.
- `[x]` I have read the contribution and security requirements.

### Path B · Pull Request Workflow (If Submitting PR Directly)

1. Add the following object to `research/claude-native.json` (verify surrounding schema fields in the live repo before running `make all`):
   ```json
   {
     "name": "ContextFlow",
     "url": "https://github.com/PengheLiu/ContextFlow",
     "kind": "tools-interfaces",
     "compatibility": ["claude-code", "codex"],
     "license": "MIT",
     "description": "Local-first Chrome reading workbench and optional desktop companion that invokes local Claude Code and Codex CLI beside web highlights with independently authorized vault retrieval and Obsidian/Markdown sync."
   }
   ```
2. Update `research/manifest.json` SHA-256 (`shasum -a 256 research/claude-native.json`) and `checked_at`, then run `make all`.
3. **PR Title**: `Add ContextFlow (Chrome reading workbench for Claude Code & Codex)`

---

## 5. `awesome-opencode/awesome-opencode`

> **CRITICAL UPSTREAM RULES (`contributing.md`)**:
> 1. **DO NOT edit `README.md` directly** — `README.md` is auto-generated from YAML files under `data/`.
> 2. **Traction Gate (WAIT UNTIL MET)**: Upstream enforces **at least 25 GitHub stars** AND **repo age >= 30 days** (PRs failing any check are auto-closed). Check current star count on `PengheLiu/ContextFlow` before opening this PR!
> 3. **Relevance Gate**: Make sure OpenCode setup/support is clearly documented in the repo README/docs (already present in `README.md`, `README.en.md`, and `docs/RELEASE_1_1_7.md`).

### Exact File to Create: `data/projects/contextflow.yaml`

*(Tagline verified at `101 chars` — strictly `<= 120 chars`)*

```yaml
name: ContextFlow
repo: https://github.com/PengheLiu/ContextFlow
tagline: Local-first Chrome reading workbench invoking local OpenCode beside web highlights with Obsidian sync
description: Open-source (MIT) Chrome reading workbench and optional macOS/Windows desktop companion that moves browser reading from isolated single-page Chat2HTML to Chat2Agent. Auto-discovers and invokes local OpenCode (alongside Claude Code, Codex, and other local agents) directly from zero-DOM CSS highlights so reading Q&A can pull external research and query an independently authorized local notes folder, then continuously sync annotations to one living Markdown file in Obsidian, a local folder, or SiYuan.
```

### Git Commands

```bash
git checkout -b add-contextflow
# save the YAML above to data/projects/contextflow.yaml
git add data/projects/contextflow.yaml
git commit -m "docs: add contextflow to projects"
git push origin add-contextflow
```

### PR Title

```text
docs: add ContextFlow to projects
```

### PR Body

```markdown
Adds `data/projects/contextflow.yaml` (following `contributing.md`; `README.md` untouched).

- **Relevance**: ContextFlow includes first-class OpenCode local CLI auto-discovery, connection verification, streaming Q&A, and follow-up sessions via its optional desktop companion (`docs/RELEASE_1_1_7.md` & `README.en.md`).
- **License**: MIT
- **Links**:
  - GitHub: https://github.com/PengheLiu/ContextFlow
  - Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
  - Website: https://pengheliu.github.io/ContextFlow/
```

---

## 6. `RoggeOhta/awesome-codex-cli`

- **Repository**: `https://github.com/RoggeOhta/awesome-codex-cli`
- **Target File & Section**: Pick **ONE** section (do not duplicate across both):
  - **Primary Recommended**: `README.md` → `## Cross-Agent Tools`
  - **Alternative**: `README.md` → `## GUI & Desktop Apps`
- **Style Note**: Match the exact neighbor format (`- [Owner/Repo](URL) - Description. ![GitHub stars](https://img.shields.io/github/stars/Owner/Repo?style=flat-square)`).

### Exact Markdown Line to Insert

```markdown
- [PengheLiu/ContextFlow](https://github.com/PengheLiu/ContextFlow) - Local-first Chrome reading workbench and desktop companion (MIT) invoking local Codex CLI (plus Claude Code, OpenCode, and 5 other local agents) beside zero-DOM web highlights with authorized local notes retrieval and Obsidian/Markdown sync. ![GitHub stars](https://img.shields.io/github/stars/PengheLiu/ContextFlow?style=flat-square)
```

### PR Title

```text
Add PengheLiu/ContextFlow to Cross-Agent Tools
```

### PR Body

```markdown
Adds [PengheLiu/ContextFlow](https://github.com/PengheLiu/ContextFlow) to `## Cross-Agent Tools` (MIT open source).

- **Why it fits**: ContextFlow pairs a zero-DOM Chrome reading extension (CSS Custom Highlight API + 1px hairline Bézier tether) with an optional macOS/Windows desktop companion that auto-discovers and invokes local **Codex CLI** (alongside Claude Code, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, and Pi) directly from web highlights — letting Codex search external sources and query an independently authorized local notes folder, then sync annotations continuously to Obsidian, local Markdown, or SiYuan.
- **Verified links**:
  - GitHub: https://github.com/PengheLiu/ContextFlow
  - Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
  - Website: https://pengheliu.github.io/ContextFlow/
```

---

## 7. `alexanderop/awesome-local-first`

- **Repository**: `https://github.com/alexanderop/awesome-local-first`
- **Target File & Section**: `README.md` → `## 💡 Real-World Examples` → `### Example Applications` → `**Knowledge Management & Notes**`
- **Placement**: Add under `**Knowledge Management & Notes**` (matching exact en-dash `–` + `[Website](...)` format used by `Memex`, `Screenpipe`, and `Markra`).

### Exact Markdown Line to Insert

```markdown
- [ContextFlow](https://github.com/PengheLiu/ContextFlow) – Open-source (MIT), local-first Chrome reading workbench and optional desktop companion. Stores highlights, margin notes, and a searchable reading library offline in browser IndexedDB (with 32 MB JSON backup), syncs each article continuously to plain `.md` files in Obsidian, local folders, or SiYuan, and optionally bridges local AI agents/Ollama with strictly separated read/write permissions. [Website](https://pengheliu.github.io/ContextFlow/)
```

### PR Title

```text
Add ContextFlow to Example Applications (Knowledge Management & Notes)
```

### PR Body

```markdown
Adds [ContextFlow](https://github.com/PengheLiu/ContextFlow) under `## 💡 Real-World Examples` → `### Example Applications` → `**Knowledge Management & Notes**`.

- **Local-first properties**:
  - MIT open source; no cloud account, no ads, no telemetry.
  - Core web highlighting (CSS Custom Highlight API), margin notes, pasted images, searchable Reading Library, Markdown export, and 32 MB JSON backup/restore work completely offline in extension-private storage.
  - Optional local desktop companion keeps all API keys and SQLite event storage on disk, syncs directly into plain local Markdown files / Obsidian vaults / SiYuan, and supports local models (Ollama/LM Studio) or user-configured local agents with explicit directory boundaries.
- **Verified links**:
  - GitHub: https://github.com/PengheLiu/ContextFlow
  - Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
  - Website: https://pengheliu.github.io/ContextFlow/
```

---

## 8. `PKM-er/awesome-obsidian-zh`

> **Important Upstream Scope Check (`CONTRIBUTING.md`)**:
> `PKM-er/awesome-obsidian-zh` primarily auto-indexes **Obsidian 社区插件**（Obsidian 内安装的 `.js` 插件）并采用 30 天观察期自动升降档规则。ContextFlow 属于**外部 Chrome 扩展 + 本地桌面配套端**（直接读写 Obsidian Vault，而非 Obsidian 内部插件），因此**强烈建议先提 GitHub Issue 征询维护者意见**（确认放在 `GUIDE.md` 生态工具区还是 `README.md` 表格），避免盲提 PR 被自动脚本覆盖或关闭。

### 推荐路径 · 提交 GitHub Issue

- **提交入口**：`https://github.com/PKM-er/awesome-obsidian-zh/issues/new`
- **Issue 标题**：`[生态工具自荐] ContextFlow：开源本地优先 Chrome 网页批注工作台，支持单文件持续增量同步 Obsidian`

#### Issue 正文（直接复制）

```markdown
维护者你好，感谢整理这份高质量的中文 Obsidian 资源索引！

看到贡献指南说明主表主要面向 Obsidian 社区插件，因此先发 Issue 咨询一下：**外部开源浏览器扩展 + 本地桌面同步工具**是否适合收录在 `GUIDE.md`（外围工具/浏览器剪藏）或 `README.md` 的 `数据同步与集成` / `思维导图与阅读` 分类下？

### 项目简介
- **项目名称**：ContextFlow（MIT 开源，中文原生开发，本地优先、无云账号）
- **GitHub 仓库**：https://github.com/PengheLiu/ContextFlow
- **Chrome 商店**：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- **官网与 1:29 演示视频**：https://pengheliu.github.io/ContextFlow/#promo-video
- **与 Obsidian 的结合方式**：
  1. 浏览器侧基于 CSS Custom Highlight API 做零 DOM 侵入四色高亮与 1px 避让字形空间批注；
  2. 连接开源桌面端后，自动发现 Obsidian 已登记的 Vault，将同一篇文章的高亮、批注、截图与来源持续增量同步到同一份 `.md` 文件（仅同步笔记无需配置 AI，避免重复剪藏）；
  3. 按需支持调用本机 8 款本地 Agent（Claude Code、Codex、OpenCode 等）或 Ollama，并单独授权只读笔记目录让旧笔记辅助当前阅读。

如果符合本仓库定位，请告知建议放哪个文件与板块，我这边可以按规范提 PR 补充条目。谢谢！
```

### 备选 · 若维护者确认可加入 `README.md` 表格（`### 数据同步与集成` 或 `### 思维导图与阅读`）

```markdown
| [ContextFlow](https://github.com/PengheLiu/ContextFlow) | `PengheLiu` | 开源本地优先 Chrome 网页高亮批注工作台，零 DOM 侵入，支持单文件持续增量同步 Obsidian 与可选本地 Agent 检索旧笔记。（浏览器扩展 + 配套桌面端） · 最后更新 2026-12 |
```
