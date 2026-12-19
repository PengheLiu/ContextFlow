# ContextFlow 笺流 — Product & Growth Operating System

> **Brand & Positioning**: **ContextFlow 笺流** — Local-first, zero-telemetry Chrome deep-reading workbench linking web annotations directly to local vaults (Obsidian / SiYuan / local Markdown) and local CLI AI agents (`Chat2Agent`).
> **Core Rule**: **Retention before scale (先留存，后放量).** Every iteration runs as a closed loop grounded in live public metrics and real user friction — never vanity projections or silent tracking.

- **Measurement CLI**: [`tools/growth-pulse.mjs`](../../tools/growth-pulse.mjs) (`node tools/growth-pulse.mjs --append`)
- **Daily Ledger**: [`docs/growth/metrics-log.md`](./metrics-log.md)
- **Release Sync Protocol**: [`docs/UPDATES.md`](../UPDATES.md#发布维护) (GitHub Release → Website + `updates.json` → Chrome Web Store review & verification)
- **Strategy & Attribution Reference**: [`docs/product/OPERATING_MODEL.md`](../product/OPERATING_MODEL.md) · [`docs/product/METRICS.md`](../product/METRICS.md) · [`docs/growth/GROWTH_OS.md`](./GROWTH_OS.md)

---

## 1. The Product Lead Autonomous Growth & Iteration Flywheel

```text
  ┌─────────────────────────────────────────────────────────────────────┐
  │                      MON: Metrics & Funnel Review                   │
  │  Run growth-pulse.mjs --append · Check CWS Dashboard & WoW deltas   │
  │  Select max 1 P0 Product Bet + 1 Controlled Distribution Wave       │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │                     TUE–WED: Product Ship                           │
  │  Fix top activation/compat/retention bottleneck · Run test gates    │
  │  Sync GitHub + Website + CWS per docs/UPDATES.md · Capture demos    │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │                   THU–FRI: Distribution Wave                        │
  │  Publish 1 craft deep-dive + 1–2 visual loops w/ UTM attribution    │
  │  Run Friday growth-pulse.mjs --append to lock pre-weekend traffic   │
  └───────────────────────────────┬─────────────────────────────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │              SAT–SUN: Community Reply & Insight Synthesis           │
  │  Inbox zero (小红书 / 知乎 / X / GitHub Issues / CWS / Uninstall)   │
  │  Normalize signals → tag canonical GitHub Issues → feed Monday P0   │
  └───────────────────────────────┴─────────────────────────────────────┘
```

### Non-Negotiable Operating Guardrails

1. **Zero In-App Telemetry**: Extension and static site never phone home user URLs, passages, notes, keys, or device IDs. Measurement uses Chrome Web Store public listing + Developer Dashboard (and official CWS GA4 UTM opt-in), GitHub API/Traffic snapshots, and voluntary feedback (`feedback.html` + GitHub Issues).
2. **Synchronized Multi-Surface Releases**: Every release follows [`docs/UPDATES.md#发布维护`](../UPDATES.md#发布维护) — never announce a Chrome Web Store version before the live store page confirms it is public, and keep `updates.json` aligned with verified public artifacts.
3. **Store Policy Hygiene (`Yellow Argon`)**: Keep Chrome Web Store titles, descriptions, and screenshots focused on ContextFlow 笺流's own workflow rather than enumerating third-party AI/note brand lists.
4. **Founder Approval Boundaries**: Public channel posts, pricing/privacy changes, repository feature toggles (e.g., Discussions), or any future opt-in telemetry require explicit founder sign-off.

---

## 2. Weekly Operating Rhythm

| Day | Block | Concrete Checklist | Exit Artifact |
| --- | --- | --- | --- |
| **Monday** | **Metrics & Funnel Review** *(45 min)* | 1. Run `node tools/growth-pulse.mjs --append` (mandatory weekly — GitHub retains only 14-day rolling traffic).<br>2. Export Chrome Web Store Dashboard CSVs (7d Impressions, Installs/Uninstalls, Weekly Users by version/locale, GA4 UTM conversions).<br>3. Inspect WoW deltas in [`metrics-log.md`](./metrics-log.md) against current Stage Gate kill/double-down thresholds.<br>4. Score weekend feedback queue (Section 4) and lock **at most 1 P0 Product Bet + 1 Distribution Hypothesis** for the week. | Updated `metrics-log.md` row + locked weekly P0 decision |
| **Tuesday – Wednesday** | **Product Ship** *(Build → Verify → Sync)* | 1. Ship the single highest-leverage activation, compatibility, retention, or sharing improvement (small, testable increment).<br>2. Pass release gates: `npm test`, `npm run test:product`, `npm run updates:check`, and top reading-site compatibility checks.<br>3. If cutting a release, follow [`docs/UPDATES.md#发布维护`](../UPDATES.md#发布维护) (GitHub tag/release → Website deploy → CWS submission; update `updates.json` once CWS approves).<br>4. Record crisp visual proof directly from the shipped build (15s silent MP4/GIF loop, Quote Card PNG, clean EN/ZH screenshots). | Merged & verified build/release + ready-to-post visual proof |
| **Thursday – Friday** | **Distribution Wave** *(Controlled Execution)* | 1. Execute **1 focused wave** — e.g., 1 long-form workflow/craft post (Zhihu / V2EX / 掘金 / 少数派 / Obsidian Forum / Show HN / Reddit) + 1–2 visual micro-posts (Xiaohongshu / X / Jike) + awesome-list PR/submission.<br>2. Tag outbound CWS links with lowercase `utm_source / utm_medium / utm_campaign` (keep canonical URLs clean in JSON-LD & `updates.json`).<br>3. Space Reddit subreddits 48–72h apart; wait 24–48h before reading GA4 attribution.<br>4. Friday EOD: run `node tools/growth-pulse.mjs --append --note "<wave summary>"` to capture baseline before weekend tail. | Live wave posts + UTM tracking + Friday snapshot in `metrics-log.md` |
| **Weekend (Sat – Sun)** | **Community Reply & Insight Synthesis** *(30–45 min)* | 1. Achieve **Inbox Zero** across Xiaohongshu comments/DMs, Zhihu comments, X replies/mentions, GitHub Issues/PRs, Chrome Web Store reviews, and static uninstall feedback (`feedback.html`).<br>2. Reply with concrete fixes/workarounds within 12–24h; politely invite genuinely delighted users (never Day-1, never incentivized) to leave an honest CWS review.<br>3. Log every friction point, workaround, and recurring request into the canonical GitHub Issue backlog (Section 4) so Monday starts with signal instead of guesswork. | Replied threads + labeled Issues queued for Monday triage |

---

## 3. North Star & Stage Gates (`3 → 100 → 1,000 → 10,000 WAU`)

### 3.1 North Star & Guardrail Stack

- **North Star Metric**: **Weekly Active Users (WAU)** — publicly proxied by Chrome Web Store `Users` (7-day rolling active installs via `tools/growth-pulse.mjs`), cross-validated with CWS 7-day uninstall rate, weekly version upgrade share, and real community usage replies.
- **Day-0 Live Baseline (`2026-12-19`, `v1.2.0`)**: `4` CWS active users (`English` + `中文（中国）`), `0` CWS ratings (`0/5`), `4` GitHub stars, `0` forks, `1` open issue (`#1`), `0` open PRs, `30` total asset downloads on `v1.2.0` (`15` binary/package + `15` sha256), `1/1` 14-day GitHub views (`0` referrers).

### 3.2 Stage Gates with Explicit Double-Down & Kill/Pause Thresholds

| Stage & WAU Band | Core Objective | Exit Gate (Advance When All Met) | **Double-Down Thresholds** *(Scale Effort / Budget)* | **Kill / Pause Thresholds** *(Stop Scaling & Fix)* |
| --- | --- | --- | --- | --- |
| **Stage 1: Ignition**<br>`3 → 100 WAU` | Prove first-minute activation, top-site reliability, and initial pull across CN + EN early adopters | • `≥100` CWS WAU<br>• `≥10` CWS ratings (`≥4.7★`)<br>• 7d uninstall rate `≤30%`<br>• `≥150` GitHub stars<br>• `≥2` channels with `≥20%` CWS install CVR | • Any post/channel delivers **`≥25%` store-to-install CVR** or **`≥15` net-new WAU** while keeping 7d uninstall rate **`<25%`** → clone format weekly across EN/ZH.<br>• `try.html` sandbox-to-install CVR **`≥30%`** → make sandbox the primary CTA on all dev/PKM launches. | • **7d uninstall rate `>40%`** for 2 consecutive weeks → **freeze distribution waves**, diagnose uninstall/Issue top 3 blockers, ship P0 fix first.<br>• CWS store-to-install CVR **`<10%`** after `≥200` impressions → overhaul store hero copy, screenshots, and video before driving more traffic.<br>• Any channel yields **`<5` repo/store clicks across 3 consecutive posts** → kill that angle/channel for 30 days. |
| **Stage 2: Traction**<br>`100 → 1,000 WAU` | Build repeatable dual-market acquisition (Show HN / Reddit / Zhihu / Xiaohongshu / Product Hunt) + durable W4 retention | • `≥1,000` CWS WAU<br>• `≥40` CWS ratings (`≥4.7★`)<br>• W4 retention proxy `≥45%` (weekly uninstall rate `≤8%`)<br>• `≥1,000` GitHub stars<br>• `≥35%` non-Chinese WAU share | • Organic search + referral installs exceed **`30%` of weekly installs** → invest in SEO comparison/workflow landing pages & YouTube/Bilibili tutorials.<br>• Desktop Companion binary DLs stay **`≥20%` of WAU past `300` WAU** → invest in Apple Developer ID notarization + Windows code signing to eliminate Gatekeeper/SmartScreen drop-off.<br>• Quote Card / Showcase posts drive **`≥10` organic shares/month** → expand visual template craft. | • **WAU WoW growth `<5%` for 4 consecutive weeks** despite active waves → stop adding features; audit onboarding funnel & value-to-setup ratio.<br>• Weekly uninstall rate **`>12%`** or post-release 72h daily uninstalls **`>1.5×`** 14d average → trigger immediate compatibility/stability hotfix.<br>• Any paid/effort-heavy campaign shows **`<1%` CTR** or zero W1 retention → kill immediately. |
| **Stage 3: Flywheel**<br>`1,000 → 10,000 WAU` | Compound self-sustaining organic discovery (CWS/Google SEO, Quote Card viral loop, creator tutorials, ecosystem pull) | • `≥10,000` CWS WAU<br>• `≥150` CWS ratings (`≥4.8★`)<br>• W4 retention proxy `≥50%`<br>• `≥60%` of weekly installs from organic search / word-of-mouth<br>• Active community PRs & workflows | • Zero-post weeks still produce **positive net WAU growth (`>+3%` WoW)** → double down on ecosystem breadth (Direct Ollama / LM Studio, BYOK, Obsidian/SiYuan workflow templates, creator co-marketing).<br>• Localized CWS impressions surge in a new locale (`≥10%` share) → ship full native `_locales/` translation for that language. | • **CWS rating drops `<4.5★`** or D+7 version upgrade share **`<75%`** → enter stability/UX sprint until rating recovers.<br>• Open `P0`/`P1` compatibility/sync bugs exceed weekly fix capacity (`>10` open) → freeze new surface area and deprecate low-usage adapters dragging maintenance. |

---

## 4. Multi-Channel Feedback → Product Backlog Pipeline

User feedback is useless if it stays trapped in comment threads. Every external signal from **Xiaohongshu**, **Zhihu**, **X**, and **GitHub Issues** (plus CWS Reviews and `feedback.html`) follows one lightweight 4-step pipeline directly into the engineering backlog.

### 4.1 Channel Signal Map & Capture Cadence

| Channel | Dominant Signal Types | Capture Cadence | Conversion Action |
| --- | --- | --- | --- |
| **Xiaohongshu (小红书)** | Visual/aesthetic expectations, Quote Card export requests, Obsidian/SiYuan setup friction for non-CLI readers, "does it work on mobile/Arc/Edge?" asks | Daily skim (5m) + Weekend full sweep | Copy recurring confusion/requests verbatim (anonymized) into a canonical GitHub Issue labeled `src:xhs`; reply publicly with workaround or shipped fix screenshot. |
| **Zhihu (知乎)** | High-intent positioning objections (vs Obsidian Web Clipper / Readwise / Cubox / 简悦), privacy & local-storage scrutiny, deep-reading workflow edge cases | Thu–Sun post-wave + Weekend sweep | Turn repeated objections into (a) product fixes (`src:zhihu` + `type:activation`/`type:positioning`) and (b) FAQ/comparison copy updates on官网 & README. |
| **X (Twitter)** | Developer & AI-agent workflows (Claude Code, Codex, OpenCode, Ollama), English UI/copy polish, 15s demo reactions, viral sharing hooks | Daily mention check + Weekend sweep | Log English friction or agent-adapter asks under `src:x`; engage threads publicly in English with GIF/link proof to compound social visibility. |
| **GitHub Issues** *(incl. in-app "Help & Feedback" & `feedback.html`)* | Actionable bugs with sanitized diagnostics (counts/versions only), top-site highlight/layout breakage, Safe-profile / vault-sync edge cases, power-user specs & PRs | <12h initial triage + Weekend synthesis | Canonical system of record: label directly (`src:github`, `src:cws-review`, `src:uninstall`), reproduce, attach to weekly milestone, and link PRs to auto-close on release. |

### 4.2 Unified Backlog Triage Schema

All feedback converges in **GitHub Issues** as the single source of truth using three orthogonal label axes:

- **Origin (`src:*`)**: `src:xhs` · `src:zhihu` · `src:x` · `src:github` · `src:cws-review` · `src:uninstall`
- **Problem Class (`type:*`)**: `type:bug` · `type:compat` (site breakage) · `type:activation` (first-5-min cliff) · `type:retention` (revisit/sync/library) · `type:feature` · `type:positioning`
- **Priority Gate**: `P0-blocker` · `P1-sprint` · `P2-backlog` · `wontfix-boundary`

> **Deduplication Rule**: Never open duplicate issues for the same root cause. Append a 1-line anonymized signal note (`+1 [src:xhs] 2026-12-21: user hit macOS Gatekeeper warning on v1.2.0 DMG`) to the existing canonical Issue so real demand frequency accumulates visibly.

### 4.3 Monday Promotion Rules (Signal → Ship)

1. **`P0-blocker` (Immediate Hotfix ≤ 48h — No Vote Threshold)**:
   - Data loss, broken Markdown/Obsidian/SiYuan sync, anchor failure on a top-20 reading site, broken browser↔desktop pairing, or Safe-profile privacy/isolation regression. Bypasses normal sprint queue.
2. **`P1-sprint` (Scheduled for Tuesday–Wednesday Product Ship)**:
   - Reported by **`≥3` distinct users** (or independently corroborated across **`≥2` channels**, e.g., Xiaohongshu + GitHub) **AND** directly removes the active Stage Gate bottleneck (e.g., activation friction in Stage 1; retention/localization in Stage 2).
3. **`P2-backlog` (Batched for Next Minor Release)**:
   - Valid request with `<3` signals or non-blocking enhancement — stays cleanly documented and grouped by release theme (`v1.2.x` / `v1.3.0`).
4. **`wontfix-boundary` (Explicit Scope Protection)**:
   - Requests that violate local-first / zero-telemetry / Safe-profile boundaries or add bloated SaaS complexity are closed promptly with a polite, transparent explanation so the roadmap stays sharp.

### 4.4 Close the Loop (Turn Reporters into Advocates)

No shipped fix is complete until the original reporter knows:
1. Reference the GitHub Issue number in release notes (`docs/RELEASE_*.md`) and credit public GitHub handles.
2. Within 24h of Chrome Web Store / GitHub release verification, reply directly on the original **Xiaohongshu comment, Zhihu thread, X reply, or GitHub Issue** with a 1-line summary of the fix + live update link.
3. For users who confirm the fix solved their workflow, softly invite an honest Chrome Web Store review — turning feedback triage into our highest-trust Stage 1–2 conversion flywheel.
