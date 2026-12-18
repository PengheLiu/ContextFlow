# ContextFlow Growth Operating System (GROWTH OS)

> **Mission**: Grow ContextFlow from **3 active Chrome Web Store users (`2026-12-18`) → 50 (Month 1) → 300 (Month 3) → 1,000+ (Month 6)** through disciplined Product-Led Growth (PLG), Technical SEO, dual-market (Global + China) distribution, high-craft content repurposing, and repeatable weekly analytics operations — without compromising ContextFlow's local-first, zero-telemetry, MIT open-source principles.

- **Telemetry CLI**: [`tools/growth-snapshot.mjs`](../../tools/growth-snapshot.mjs)
- **Metrics Ledger**: [`docs/growth/metrics-log.json`](./metrics-log.json)
- **Release Coordination**: [`docs/UPDATES.md`](../UPDATES.md#发布维护) · [`docs/RELEASE_1_1_7.md`](../RELEASE_1_1_7.md) · [`docs/RELEASE_READINESS.md`](../RELEASE_READINESS.md)
- **Public Surfaces**:
  - Chrome Web Store: `https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm`
  - Website: `https://pengheliu.github.io/ContextFlow/`
  - Repository: `https://github.com/PengheLiu/ContextFlow`

---

## 1. North Star, Day-0 Baseline & Stage Milestones

### 1.1 North Star Metric & Guardrails

| Metric Layer | Metric | Source | Why It Matters |
| --- | --- | --- | --- |
| **North Star** | **Chrome Web Store Active Users** | `chromeWebStore.users` | Google's 7-day rolling active install count; directly measures real retained reading usage without violating zero-telemetry privacy. |
| **Social Proof** | **CWS Ratings Count & Score** | `chromeWebStore.ratingCount`, `rating` | Moving from `0` ratings to `10+` authentic ≥4.8★ reviews is the single highest-leverage CWS install conversion multiplier. |
| **Top-of-Funnel** | **GitHub 14-Day Unique Views & Referrers** | `traffic14d.views.uniques`, `referrers` | Measures organic discovery velocity and identifies which launch channels actually convert. |
| **Developer Trust** | **GitHub Stars & Forks** | `github.stars`, `forks` | Signals open-source credibility on Hacker News, Reddit, V2EX, and Awesome Lists. |
| **Power-User Depth** | **Release Binary/ZIP Downloads** | `releases.latest3BinaryDownloads` | Tracks Desktop Companion adoption (macOS ARM64/x64, Windows x64/ARM64) for Chat2Agent local AI & vault sync. |

### 1.2 Day-0 Live Baseline (`2026-12-18`)

Captured via `node tools/growth-snapshot.mjs --write` and persisted in [`metrics-log.json`](./metrics-log.json):

| Surface | Metric | Baseline (`2026-12-18`) | Diagnostic Signal |
| --- | --- | --- | --- |
| **Chrome Web Store** | Active Users | **3** | Live `v1.1.7` (updated Dec 14, 2026), but zero organic search discovery. |
| **Chrome Web Store** | Ratings / Score | **0 ratings (`0 / 5`)** | Cold-start trust barrier for new visitors landing on the store page. |
| **Chrome Web Store** | Store Languages | **1 (`中文（中国）`)** | Invisible to English Chrome Web Store searchers (90%+ of global PKM/Obsidian/Claude Code users). |
| **GitHub Repo** | Stars / Forks / Open Issues | **4 / 0 / 1** | Issue `#1` (`@Lynne515`, *"what a awsome plugin"*) proves early delight; 15 GitHub Topics + English description already live. |
| **GitHub 14d Traffic** | Views (Total / Unique) | **1 / 1** | Zero external inbound distribution (`0` referrers). Clones (`171 / 89` unique) reflect CI/mirror activity rather than human discovery. |
| **GitHub Releases** | Latest 3 Releases Downloads | **40 binary / 75 all assets** | `v1.1.7`: 19 binary / 35 total (`mac-arm64`: 4, `mac-x64`: 3, `win-arm64`: 3, `win-x64`: 3, `chrome.zip`: 2, `companion.zip`: 4). |

> **Core Diagnosis**: ContextFlow's product depth (`v1.1.7` — 8 verified local CLI agents, CSS Highlight API, 1px glyph-avoiding spatial leader lines, Obsidian/Markdown/SiYuan sync, 4-platform installers, `1:29` story promo film) is already far ahead of its distribution. Our constraint is **Discovery × First-Minute Activation × Social Proof**, not raw feature volume.

### 1.3 Stage Milestones (`3 → 50 → 300 → 1,000+`)

| Stage | Timeline | CWS Active Users | CWS Ratings | GitHub Stars | 14d Unique Views | Cumulative Binary Downloads | Primary Growth Engine |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Day-0 Baseline** | `2026-12-18` (W0) | **3** | 0 | 4 | 1 | 40 (top-3) | Engineering complete (`v1.1.7`), zero outbound distribution |
| **Stage 1: Ignition** | Month 1 (W4) | **50+** | 5–10 (≥4.8★) | 100–250 | 1,500+ | 150+ | Technical SEO + English `/en/` + Awesome-List PRs + China Dev/PKM Wave 1 + Issue `#1` outreach |
| **Stage 2: Traction** | Month 3 (W12) | **300+** | 20–35 (≥4.8★) | 500–1,000 | 4,000+ | 800+ | `v1.2.0` Bilingual CWS + Zero-Companion Obsidian Sync + `try.html` sandbox + Show HN / Reddit / Product Hunt + EN promo film |
| **Stage 3: Flywheel** | Month 6 (W24) | **1,000+** | 60+ (≥4.8★) | 1,500–3,000+ | 8,000+ | 2,500+ | `v1.3.0` Shareable Quote Card PNG viral loop + Direct Ollama/LM Studio + BYOK + CWS/Google SEO compounding + creator tutorials |

### 1.4 AARRR Funnel Conversion Benchmarks

Because ContextFlow strictly avoids cloud analytics or user telemetry, funnel health is evaluated through public storefront ratios, GitHub traffic snapshots, and qualitative user interviews:

| Funnel Stage | Transition | Benchmark Target | How We Measure | Key Lever to Lift Conversion |
| --- | --- | --- | --- | --- |
| **Acquisition** | Community impression → Website / Repo visit | **2% – 5% CTR** | Post view counts vs `traffic14d.views.uniques` & `referrers` | 15s silent looping GIF/MP4 hook in first 2 lines; crisp "Chat2HTML → Chat2Agent" positioning |
| **Acquisition → Store** | Website / Repo visitor → CWS listing click | **15% – 25%** | CWS Developer Dashboard impressions vs GitHub views | Above-the-fold `Install Chrome Extension` CTA + `try.html` interactive sandbox |
| **Activation (Install)** | CWS listing view → Extension install | **20% – 35%** | CWS Dashboard installs / impressions | Bilingual EN+ZH listing, embedded YouTube demo video, ≥5 authentic 5★ reviews |
| **Activation (Aha!)** | Install → 1st highlight + Markdown/Obsidian export (<90s) | **≥ 60%** | Qualitative user replies + CWS active-user retention | Open `demo.html` on first run + Zero-Companion `obsidian://new` / File System Access sync |
| **Expansion (Power)** | Extension user → Desktop Companion install | **20% – 30%** | `releases.items[0].binaryDownloads` / `chromeWebStore.users` | Clear unsigned-app guide now; Apple Developer ID + Windows code signing past 300 users |
| **Retention** | W4 Rolling Weekly Active Users | **≥ 45%** | Net slope of `chromeWebStore.users` between launches | Reliable highlight restoration, fast offline reading library, zero-friction daily vault sync |
| **Referral** | Active user → CWS rating or Quote Card share | **5% – 10%** rating rate | `chromeWebStore.ratingCount` / `chromeWebStore.users` | Gentle milestone review prompt (never Day-1) + toggleable attribution on Editorial Quote Card PNGs |

---

## 2. 5-Dimension Execution Matrix

### 维度一：产品 (Product / PLG)

Every product investment in `v1.2.0`–`v1.3.0` must directly remove an activation cliff or create a built-in organic sharing loop:

| Priority | Initiative | Target Release | Growth Mechanism & Concrete Scope |
| --- | --- | --- | --- |
| **P0** | **Bilingual Extension i18n (`_locales/en` + `_locales/zh_CN`)** | `v1.2.0` | Migrate extension manifest (`__MSG_appName__`, `__MSG_appDesc__`), side panel, hover popover, options page, and CWS store listing to full English + Simplified Chinese. Unlocks English Chrome Web Store search indexing (`web highlighter`, `obsidian clipper`, `local reading assistant`). *Policy rule: honor CWS Yellow Argon — never dump third-party brand lists into CWS metadata/screenshots.* |
| **P0** | **Zero-Companion Sync (`obsidian://new` URI & File System Access Folder Sync)** | `v1.2.0` | Eliminate the #1 onboarding drop-off: let extension-only users push highlights & notes straight into Obsidian via `obsidian://new` URI or write Markdown directly to a user-selected local folder via Chrome's File System Access API — **no desktop installer required**. Desktop Companion becomes a clean upgrade specifically for running local CLI Agents (`Chat2Agent`). |
| **P1** | **Zero-Install Interactive Web Sandbox (`try.html`)** | `v1.2.0` | Publish a lightweight, self-contained interactive article sandbox on GitHub Pages (`try.html` + `/en/try.html`) where visitors from Show HN / Reddit / V2EX can drag-select a sentence, experience the 1px curved leader-line annotation card, preview live Markdown export, and click `Add to Chrome` in 20 seconds. |
| **P1** | **Gentle Milestone CWS Review Prompt** | `v1.2.0` | Show a single, tasteful, permanently dismissible prompt inside the side panel **only after proven value** (e.g., ≥10 saved annotations across ≥3 distinct articles, or ≥3 Markdown/Obsidian exports). Links directly to the CWS reviews tab with a quiet GitHub Star alternative. Never blocks reading; zero nagging. |
| **P1** | **Shareable Editorial Quote Card PNG Viral Loop** | `v1.3.0` | Add 1-click "Export Quote Card (PNG)" on any highlight/annotation card: renders publication-grade editorial typography (selected quote + personal commentary + article title/domain) in light/dark paper styles with a subtle, toggleable `Annotated with ContextFlow` footer. Turns private reading notes into shareable media for X, Xiaohongshu, Jike, and Obsidian forums. |
| **P2** | **Direct Local Ollama / LM Studio & Optional Cloud BYOK** | `v1.3.0` | Allow direct browser-to-local-LLM (`http://127.0.0.1:11434` Ollama / `1234` LM Studio) and optional direct Cloud BYOK (OpenAI / Anthropic / DeepSeek compatible endpoints, key stored strictly locally) without needing CLI agents installed. Expands addressable audience from CLI-agent developers to every local-LLM & PKM reader. |

### 维度二：技术 (Technical SEO & Infra)

| Priority | Initiative | Owner Surface | Concrete Acceptance Criteria |
| --- | --- | --- | --- |
| **P0** | **Crawlable SEO Infrastructure (`robots.txt` + `sitemap.xml`)** | `store/` → `gh-pages` | Serve valid `robots.txt` pointing to `https://pengheliu.github.io/ContextFlow/sitemap.xml`; list `/`, `/en/`, `/download.html`, `/demo.html`, `/try.html`, `/privacy.html` with `lastmod`. Submit sitemap in Google Search Console & Bing Webmaster Tools. |
| **P0** | **Structured Data (`JSON-LD`) & Social Cards** | `store/index.html`, `/en/` | Embed `SoftwareApplication` JSON-LD (`BrowserApplication`, `MIT`, free `Offer`, `softwareVersion`, `VideoObject` for promo film) plus complete OpenGraph & `twitter:card=summary_large_image` tags so shared links render crisp visual cards on X, HN aggregators, Slack, and Discord. |
| **P0** | **English Landing Page (`/en/`) + `hreflang`** | `store/en/` | Parity English homepage targeting high-intent queries (`local-first chrome web highlighter`, `obsidian web annotation`, `claude code reading workbench`), cross-linked with `<link rel="alternate" hreflang="zh-CN" ...>`, `hreflang="en"`, and `hreflang="x-default"`. |
| **P0** | **GitHub Discoverability Hygiene** | GitHub Repo | Keep all **15 GitHub Topics** (`ai-agent`, `annotation`, `chat2agent`, `chrome-extension`, `claude-code`, `codex`, `electron`, `knowledge-management`, `local-first`, `markdown`, `obsidian`, `open-source`, `pkm`, `reading-assistant`, `web-highlighter`), English repo description, website URL, and upload a high-contrast 1280×640 GitHub Social Preview image in repo Settings. |
| **P1** | **YouTube Video Embed Slot on Chrome Web Store** | CWS Dashboard | Upload `1:29` promo film (English version as primary once ready) to YouTube and attach its URL in the CWS Store Listing video slot so visitors see motion proof before scrolling. |
| **P0 (Done)** | **Automated Weekly Growth Telemetry Ledger** | `tools/growth-snapshot.mjs` + `docs/growth/metrics-log.json` | Zero-dependency Node 22+ CLI collecting live CWS metrics, GitHub repo stats, 14-day traffic/referrers, and latest 3 release download breakdowns with `--write` same-day dedupe and delta scoreboard. Run weekly before GitHub's 14-day window expires. |
| **P2** | **Installer Code Signing Roadmap** | Desktop CI (`v1.4.0`) | Monitor ratio of Desktop binary downloads vs CWS users; once past 300 active users, invest in Apple Developer ID notarization + Windows signing certificate to remove Gatekeeper/SmartScreen install friction. |

### 维度三：渠道 (Distribution Channels — Global + China)

Distribution runs in **three sequenced waves** so early feedback sharpens copy and social proof before burning high-leverage global launches (Show HN / Product Hunt).

#### Wave 1 — Curated Open-Source Lists & Core China Dev/PKM Communities (Week 1–2)

*Readiness gate: Bilingual README + `/en/` landing page + `sitemap.xml` live; `v1.1.7` CWS live.*

| Channel | Exact Target URL | Angle & Submission Playbook |
| --- | --- | --- |
| **阮一峰科技爱好者周刊** | `https://github.com/ruanyf/weekly/issues` | Submit in the weekly self-recommendation issue: 1-sentence hook ("开源本地优先 Chrome 阅读工作台，把网页批注直接喂给本机 8 款 CLI Agent 并同步 Obsidian"), 1 clean screenshot + 15s GIF, live CWS + GitHub links. |
| **HelloGitHub** | `https://github.com/521xueweihan/HelloGitHub/issues` | Nominate as an open-source productivity tool: emphasize MIT license, zero cloud account, CSS Highlight API, spatial margin lines, and 8-agent local bridge. |
| **Awesome Obsidian (CN)** | `https://github.com/PKM-er/awesome-obsidian-zh` | Open clean PR adding ContextFlow under web annotation / browser clipping tools with 1-line factual description. |
| **Awesome Obsidian (Global)** | `https://github.com/kmaasrud/awesome-obsidian` | Open PR under Community Tools / Browser Extensions emphasizing local-first Markdown + Obsidian vault sync. |
| **Awesome Claude Code** | `https://github.com/hesreallyhim/awesome-claude-code` | Submit via their **GitHub Web UI Issue Form** (`issues/new?template=recommend-resource.yml`, **do NOT open a PR**) highlighting ContextFlow's `Chat2Agent` browser reading workbench integration with Claude Code. |
| **Awesome Codex CLI** | `https://github.com/RoggeOhta/awesome-codex-cli` | Open PR highlighting real-time web reading Q&A powered by local Codex CLI + personal notes. |
| **V2EX** | `https://www.v2ex.com/go/create` (`分享创造`) | Founder engineering post: why we evolved from `Chat2HTML` to `Chat2Agent`, technical notes on CSS Highlight API & 1px glyph-dodging lines, live `demo.html` link, invite brutal feedback. |
| **少数派 (sspai)** | `https://sspai.com` | Long-form PKM workflow tutorial: *"把网页阅读变成可复用上下文：用开源本地优先插件打通批注、本地 AI 与 Obsidian"*. |
| **掘金 (Juejin)** | `https://juejin.cn` | Engineering deep-dive: *"零侵入网页高亮与避让字形的 1px 曲线连线：我如何用 Highlight API + 本地 8 款 CLI Agent 构建开源阅读工作台"*. |
| **即刻 (Jike)** | 即刻 App（独立开发 / Obsidian / AI 工具圈子） | Short visual launch card with 15s silent screen recording + link to GitHub & CWS. |

#### Wave 2 — Global Developer, AI Agent & PKM Communities (Week 3–4)

*Readiness gate: English `/en/` site verified + English CWS listing (`v1.2.0` or EN copy live) + 15s silent GIF/MP4 loops + ≥5 CWS reviews.*

| Channel | Exact Target URL | Angle & Submission Playbook |
| --- | --- | --- |
| **Hacker News (Show HN)** | `https://news.ycombinator.com/show` | Title: `Show HN: ContextFlow – Local-first Chrome highlighter that queries your local CLI agents and syncs to Obsidian`. Post at 13:00–15:00 UTC (Tue–Thu). Comment #1 covers architecture (CSS Highlight API, local storage, zero telemetry, 8 CLI agent adapters, MIT) and invites critique. |
| **Reddit — r/ObsidianMD** | `https://www.reddit.com/r/ObsidianMD/` | Share 15s video of spatial margin annotations flowing cleanly into an Obsidian vault note; focus on Markdown fidelity, zero subscription, and Zero-Companion URI sync. |
| **Reddit — r/ClaudeAI** | `https://www.reddit.com/r/ClaudeAI/` | Focus on `Chat2Agent`: reading a technical paper/docs page and asking local Claude Code questions grounded in both the highlighted passage and your local notes without tab-switching. |
| **Reddit — r/LocalLLaMA** | `https://www.reddit.com/r/LocalLLaMA/` | Emphasize 100% local-first data ownership, zero cloud backend, zero telemetry, and local model/agent execution. |
| **Reddit — r/PKMS** | `https://www.reddit.com/r/PKMS/` | Story angle: *"Why my web highlights used to die in folders — turning browser reading into reusable context."* Space all Reddit posts 48–72 hours apart and respect each sub's flair/self-promo rules. |
| **Obsidian Forum** | `https://forum.obsidian.md/c/share-showcase/` | Detailed `Share & Showcase` thread with sample exported Markdown note, local-first privacy boundary, and open feature feedback. |
| **X / Twitter** | `https://x.com` | 5-tweet launch thread: (1) 15s looping MP4 hook, (2) Chat2HTML vs Chat2Agent comparison, (3) 8 local agents + Obsidian sync clip, (4) MIT + zero telemetry privacy guarantee, (5) CWS + `try.html` + GitHub link. |

#### Wave 3 — High-Leverage Launch & Evergreen Discovery (Month 2–3)

*Readiness gate: `v1.2.0` live (Zero-Companion sync + bilingual CWS + `try.html` sandbox) + English narrated `1:29` YouTube video + ≥10 CWS reviews.*

| Channel | Exact Target URL | Angle & Submission Playbook |
| --- | --- | --- |
| **Product Hunt** | `https://www.producthunt.com` | Coordinated Tuesday/Wednesday 00:01 PST launch: tagline *"Local-first web highlighter with local AI agents & Obsidian sync"*, YouTube `1:29` demo, `try.html` zero-install sandbox link, authentic maker story, and early-user upvote/comment notification. |
| **知乎 (Zhihu)** | `https://www.zhihu.com` | Evergreen high-intent answers on *"有哪些好用的网页高亮批注插件？"* and *"Obsidian 网页剪藏与深度阅读工作流"*, comparing local-first open-source workflow objectively. |
| **小红书 (Xiaohongshu)** | `https://www.xiaohongshu.com` | Aesthetic research/study workflow posts featuring **Editorial Quote Card PNGs** + 15s vertical recordings targeting graduate researchers, Obsidian, and SiYuan users. |
| **B站 (Bilibili)** | `https://www.bilibili.com` | Publish the `1:29` Chinese story promo film + a 3-minute practical tutorial (*"用 ContextFlow + 本地 Agent 精读论文并自动写入 Obsidian"*). |
| **YouTube** | `https://www.youtube.com` | Publish the English narrated `1:29` promo film (also embedded in Chrome Web Store) + 2-minute tutorials targeting *"Obsidian web highlighter"*, *"Claude Code browser reading"*, *"local-first Readwise alternative"*. |

### 维度四：推广 (Content & Video Repurposing)

ContextFlow already possesses a flagship `1:29` narrated story promo film. Never publish it once and walk away — slice and localize it systematically:

| Asset | Length & Format | Visual Focus | Primary Destinations |
| --- | --- | --- | --- |
| **Master Film (ZH)** | `1:29` MP4 16:9 w/ voiceover + subs | Full `Chat2HTML → Chat2Agent` arc + 8 local agents + vault sync | Website (`/`), `README.md`, B站, 少数派, V2EX |
| **Master Film (EN)** *(Create Wave 2)* | `1:29` MP4 16:9 w/ English narration + EN UI | Same storyboard localized in natural English | YouTube, Chrome Web Store video slot, `/en/`, `README.en.md`, Product Hunt |
| **Micro-Loop A — Spatial Margin Craft** | `15s` silent MP4/GIF (1280×720, ≤8 MB, burned-in EN/ZH captions) | Drag-select → 4-color highlight → 1px curved leader line routing around glyphs → hover-peek card | Show HN, `r/ObsidianMD`, V2EX, X tweet #1, Jike |
| **Micro-Loop B — Chat2Agent Live Q&A** | `15–20s` silent MP4/GIF | Split comparison: copy-pasting into chat vs asking local Claude Code / Codex inline with personal notes | `r/ClaudeAI`, `r/LocalLLaMA`, 掘金, X |
| **Micro-Loop C — One-Click Vault Sync** | `15s` silent MP4/GIF | Reading annotations + AI follow-ups syncing cleanly into an Obsidian Markdown note | Obsidian Forum, `r/PKMS`, 小红书, 知乎 |
| **Vertical Highlight Cut** | `30–45s` 9:16 vertical MP4 | Hook in first 2s ("Stop losing web highlights") + 3 rapid workflow beats | 小红书, B站动态, YouTube Shorts |
| **Weekly "Building in Public" Notes** | 300–600 words + 1 diagram/GIF | Real craft logs (CSS Highlight API quirks, 1px glyph routing math, multi-agent CLI protocol lessons, honest growth numbers) | X, Jike, GitHub Releases / Discussions |

### 维度五：运营 (Recurring Growth Cadence & Community Loop)

#### Daily Routine (15 Minutes)
1. **Inbox Zero on Community Surfaces**: Check GitHub Issues/Discussions/PRs, Chrome Web Store reviews, and active posts on V2EX / Reddit / HN / Jike. Respond within 12 hours with concrete help or fixes.
2. **Capture Product Friction**: Log every repeated user confusion (e.g., Gatekeeper prompt, Obsidian path setup, agent CLI detection) directly into the next milestone's PLG backlog.
3. **Immediate Day-1 Relationship Action**: Reply warmly to GitHub Issue `#1` author **`@Lynne515`** (*"what a awsome plugin"*), share the `v1.1.7` upgrades, ask which reading/note workflow they rely on most, and gently invite them to share an honest rating on Chrome Web Store if ContextFlow has been useful.

#### Weekly Friday Growth Review (30 Minutes)
1. **Snapshot Telemetry**:
   ```bash
   export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
   node tools/growth-snapshot.mjs --write
   ```
   *(Running at least every 7 days is mandatory — GitHub's Traffic API only retains a rolling 14-day window, so `docs/growth/metrics-log.json` is our permanent system of record.)*
2. **Audit Scoreboard Deltas**: Review week-over-week delta across CWS Active Users, Ratings, GitHub Stars, 14-day Unique Views, Top Referrers, and Binary Downloads.
3. **Experiment Hygiene**: Update Section 3 below — graduate winning plays into repeatable SOPs, pause channels with <1% click-through or low retention fit, and pick **1 Product lever + 1 Distribution lever** for next week.
4. **Ship 1 Public Signal**: Publish either 1 Building-in-Public craft post, 1 awesome-list PR, or 1 community showcase thread.

#### Monthly PLG Release Cadence
- **Month 1–2 (`v1.2.0` — Activation & Global Unlock)**: Bilingual i18n (`_locales/en` + `zh_CN`), Zero-Companion `obsidian://new` URI + File System Access sync, `try.html` interactive sandbox, Gentle Milestone CWS review prompt.
- **Month 3–4 (`v1.3.0` — Viral Loop & Broader LLM TAM)**: Shareable Editorial Quote Card PNG export, Direct Ollama / LM Studio & optional Cloud BYOK.
- **Month 5–6 (`v1.4.0` — Zero-Friction Desktop Trust)**: Signed & notarized macOS/Windows installers (contingent on ≥300 active users) + top community-voted workflow integrations.
- Every release follows the synchronized checklist in [`docs/UPDATES.md`](../UPDATES.md#发布维护) (GitHub Release → Website + `updates.json` → Chrome Web Store submission & post-approval verification → Release announcement across channels).

#### User → Advocate → Chrome Web Store Reviewer Flywheel
1. **Delight Moment**: User reports a bug that gets fixed quickly, praises ContextFlow in an issue/comment (like `@Lynne515`), or hits the organic in-app usage milestone.
2. **Recognition**: Credit contributors and bug reporters by GitHub handle in release notes (`docs/RELEASE_*.md`).
3. **Zero-Pressure Ask**: Invite satisfied users to leave a 1-sentence honest review on Chrome Web Store (`https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm/reviews`) — explain that early reviews help other privacy-conscious readers discover an open-source tool. Never incentivize or gate features behind reviews.

---

## 3. Experiment Tracker

> Update weekly during Friday Growth Review. Status legend: `DONE` · `IN_PROGRESS` · `QUEUED` · `PAUSED`.

| ID | Status | Dimension | Hypothesis & Experiment | Owner Agent | Primary Metric | Target / Live Result |
| --- | --- | --- | --- | --- | --- | --- |
| **EXP-01** | `IN_PROGRESS` | 技术 (SEO) | Shipping English `/en/` site, `robots.txt`, `sitemap.xml`, `JSON-LD`, and `hreflang` unlocks Google/Bing organic discovery for English PKM & Obsidian queries. | Growth SEO & Web | Organic impressions & `/en/` visits | Target: indexed in <14d; 300+ monthly search visits by M3 |
| **EXP-02** | `DONE` | 运营 (Analytics) | Building zero-dependency `tools/growth-snapshot.mjs` + `docs/growth/metrics-log.json` prevents 14-day GitHub traffic loss and creates weekly delta accountability. | Growth Ops & Analytics | Reliable weekly snapshots | **Done (`2026-12-18`)**: Baseline logged (3 CWS users, 0 ratings, 4 stars, 1 view/14d, 40 binary DLs) |
| **EXP-03** | `QUEUED` | 运营 (Community) | Thanking Issue `#1` author `@Lynne515` + sharing `v1.1.7` updates + politely inviting an honest CWS review breaks the `0 ratings` cold-start barrier. | Founder / Growth Ops | `chromeWebStore.ratingCount` | Target: 1st authentic 5★ review (`0 → 1+`) in Week 1 |
| **EXP-04** | `QUEUED` | 渠道 (Global+CN) | Submitting clean PRs/nominations to `ruanyf/weekly`, `HelloGitHub`, `awesome-obsidian`, `awesome-obsidian-zh`, `awesome-claude-code`, and `awesome-codex-cli` drives sustained high-intent developer referrals. | Growth Distribution | GitHub `referrers` & Stars | Target: ≥3 listings merged; +40–100 stars, +15–25 CWS users |
| **EXP-05** | `QUEUED` | 渠道 (China) | Launching craft-focused stories + 15s GIFs on V2EX (`/go/create`), 少数派, 掘金, and 即刻 converts Chinese PKM & AI Agent early adopters. | Growth Content & Distribution | 14d Unique Views & CWS Users | Target: 1,000+ unique GitHub views; CWS users `3 → 35+` |
| **EXP-06** | `QUEUED` | 产品 (PLG) | Shipping `_locales/en` + bilingual CWS listing (`v1.2.0`) increases CWS store impressions and non-Chinese installs by >3× while staying Yellow Argon compliant. | Extension Eng | CWS `languages` & Active Users | Target: `English` + `中文（中国）` live; ≥40% global user share |
| **EXP-07** | `QUEUED` | 产品 (PLG) | Adding Zero-Companion `obsidian://new` URI + File System Access folder sync (`v1.2.0`) lifts install-to-first-sync activation by removing unsigned desktop friction. | Extension Eng | CWS Weekly Active Retention | Target: W4 retention ≥45%; CWS users `50 → 150+` |
| **EXP-08** | `QUEUED` | 产品 (PLG) | Launching zero-install interactive sandbox (`try.html`) lets HN/Reddit visitors experience 1px spatial annotations in 15s, lifting website-to-CWS click-through. | Web / Frontend Eng | Website → CWS CTR | Target: 20%+ CTR during Wave 2 launches |
| **EXP-09** | `QUEUED` | 推广 (Video) | Producing an English narrated `1:29` promo video on YouTube + embedding it in Chrome Web Store + slicing 3 silent 15s MP4/GIF loops lifts social & CWS conversion. | Growth Content | CWS Install Conversion & Video Views | Target: 25%+ CWS install conversion; 2,000+ cross-platform views |
| **EXP-10** | `QUEUED` | 渠道 (Global) | Executing sequenced Show HN + Reddit (`r/ObsidianMD`, `r/ClaudeAI`, `r/LocalLLaMA`, `r/PKMS`) + Obsidian Forum launches drives global adoption spike. | Founder / Distribution | Stars, Unique Views, CWS Users | Target: +200–500 stars; CWS users `100 → 250+` |
| **EXP-11** | `QUEUED` | 产品 (Viral) | Shipping Shareable Editorial Quote Card PNG export (`v1.3.0`) + Gentle Milestone CWS review prompt (`v1.2.0`) establishes organic K-factor & review velocity. | Extension Eng | Ratings Count & Social Shares | Target: 20+ CWS ratings (≥4.8★); recurring shares on X & 小红书 |
| **EXP-12** | `QUEUED` | 渠道 (Launch) | Coordinated Product Hunt launch after `v1.2.0` + ≥10 CWS reviews + EN YouTube demo compounds into Top-10 daily visibility and 300 → 1,000+ trajectory. | Founder / All | PH Upvotes & Net New CWS Users | Target: 150+ PH upvotes; +150–300 CWS installs in launch week |

---

## 4. Quick-Reference Operational Checklist

- [x] Day-0 baseline telemetry automated and recorded (`2026-12-18`: 3 CWS users, 0 ratings, 4 stars, 1 view/14d, 40 binary downloads).
- [ ] Reply to Issue `#1` (`@Lynne515`) and start user-to-reviewer loop.
- [ ] Verify `/en/` website, `robots.txt`, `sitemap.xml`, `JSON-LD`, `hreflang`, and upload GitHub 1280×640 Social Preview image.
- [ ] Slice 3 silent 15s MP4/GIF loops from the `1:29` promo film (Spatial Margin, Chat2Agent, Vault Sync).
- [ ] Execute Wave 1 awesome-list PRs (`ruanyf/weekly`, `HelloGitHub`, `awesome-obsidian`, `awesome-obsidian-zh`, `awesome-claude-code`, `awesome-codex-cli`).
- [ ] Publish Wave 1 China launch posts (V2EX, 少数派, 掘金, 即刻, B站).
- [ ] Ship `v1.2.0` (Bilingual `_locales/en`, Zero-Companion Obsidian URI/FSA sync, `try.html`, gentle review prompt) and publish EN YouTube promo video to CWS.
- [ ] Execute Wave 2 Global launch (Show HN, `r/ObsidianMD`, `r/ClaudeAI`, `r/LocalLLaMA`, `r/PKMS`, Obsidian Forum, X thread).
- [ ] Run Friday Growth Review (`node tools/growth-snapshot.mjs --write`) every week and update Experiment Tracker.
- [ ] Execute Wave 3 Product Hunt launch + `v1.3.0` (Editorial Quote Card PNG + Direct Ollama/LM Studio & BYOK).
