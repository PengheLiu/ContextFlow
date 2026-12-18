# ContextFlow Global Multi-Channel Launch Kit (Weeks 2–4 · Post-`v1.2.0` English UI)

> **Launch Timing Gate (DO NOT SKIP)**: Hold Show HN, Product Hunt, Reddit, DEV.to, and English curator pitches until **`v1.2.0` with full English UI** is live on the Chrome Web Store and the English web entry points (`https://pengheliu.github.io/ContextFlow/en/` and `https://pengheliu.github.io/ContextFlow/en/demo.html`) return HTTP 200. Launching to English-speaking developers while the extension UI is still primarily Chinese wastes your one-shot Show HN / Product Hunt wave.
>
> **Voice & Standards**: Builder-first, understated, technically specific. Never use hype clichés (*"revolutionary"*, *"game-changer"*, *"10x"*). Always disclose unsigned desktop installers honestly and respect each community's self-promotion rules.

---

## Verified Links & Media Assets

| Asset | Verified URL |
| --- | --- |
| GitHub Repo (MIT) | `https://github.com/PengheLiu/ContextFlow` |
| Chrome Web Store | `https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm` |
| Website (EN) | `https://pengheliu.github.io/ContextFlow/en/` |
| Interactive Demo (EN) | `https://pengheliu.github.io/ContextFlow/en/demo.html` |
| Product Film (1:29) | `https://pengheliu.github.io/ContextFlow/#promo-video` |
| Desktop Downloads (macOS ARM64/Intel + Windows x64/ARM64, MIT, unsigned) | `https://pengheliu.github.io/ContextFlow/download.html` |
| Screenshot 1 · Spatial Reading Workbench | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png` |
| Screenshot 2 · Chat2HTML → Chat2Agent | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png` |
| Screenshot 3 · Seamless Obsidian Sync | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png` |
| Video Cover | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/promo/readme-video-cover.jpg` |

---

## 1. Show HN (`news.ycombinator.com/submit`)

- **Submission URL**: `https://github.com/PengheLiu/ContextFlow` (or `https://pengheliu.github.io/ContextFlow/en/` — HN generally rewards direct GitHub repos with clear screenshots and an inline demo link).
- **Best Posting Window**: Tuesday–Thursday, 08:30–10:30 AM US Eastern Time.
- **Rules Check**: No exclamation marks, no hype adjectives, title `<= 80` characters, post the Minute-1 founder comment immediately after submitting, stay active for 4–6 hours answering every technical question candidly.

### 3 Zero-Hype Title Candidates (all `<= 80` chars)

1. **Recommended (76 chars)**:
   ```text
   Show HN: ContextFlow – Local-first Chrome reader connecting local CLI agents
   ```
2. **Engineering-Focused (78 chars)**:
   ```text
   Show HN: ContextFlow – Zero-DOM highlights, local coding agents, Obsidian sync
   ```
3. **Paradigm-Focused (72 chars)**:
   ```text
   Show HN: ContextFlow – Move from Chat2HTML to Chat2Agent in Chrome (MIT)
   ```

### Minute-1 Technical Founder Comment (Ready to Paste)

```markdown
Hi HN, I built ContextFlow — an MIT-licensed, local-first Chrome reading workbench (extension + optional desktop companion) for people who read long technical posts, docs, and arXiv HTML papers.

**The problem I kept hitting:**
Most browser AI extensions are stuck in what I call "Chat2HTML": they scrape the current page's DOM and run an isolated single-page Q&A. That's fine for skimming news, but breaks down during real reading. The questions that actually matter — *"How does this contradict the architecture notes I wrote six months ago?"* or *"Has a newer paper invalidated this benchmark?"* — can't be answered from the current HTML alone. Meanwhile, traditional highlighters inject `<span>` tags that break React/Vue layouts, and notes still require copy-pasting into Obsidian or Markdown.

**How ContextFlow works (split across two boundaries):**

1. **Extension only (zero setup, no account, no telemetry):**
   - **Zero-DOM highlights via the CSS Custom Highlight API**: Running in MV3's default `ISOLATED` world (I verified with a visual probe extension that `CSS.highlights` paints identically from `ISOLATED`, avoiding any `MAIN`-world bridge). Since highlights aren't real DOM nodes, clicks/hovers use `caretPositionFromPoint` against resolved `Range` objects.
   - **Anchor resilience & performance**: Tested on 417k-character arXiv `/html/` papers. Builds a single-pass normalized text index on load (`charOffset -> (textNode, nodeOffset)`) and resolves highlights via W3C-style 3-tier fallback: `TextPosition` → `TextQuote` (48-char prefix/suffix) → ~10% local fuzzy match → explicit `orphan` badge (never silently dropped). Word-boundary snapping applies to Latin/alphanumeric only so CJK selections aren't swallowed.
   - **1px hairline Bézier tether**: Quiet by default; on hover or bidirectional jump, a `pointer-events: none` Shadow DOM SVG draws a 1px dashed curve connecting the highlighted passage to its margin card. If the highlight sits mid-line with trailing text, the path routes horizontally along the baseline gutter out past the text column before curving to the sidebar so it doesn't slice across glyphs. Off-screen anchors switch to directional pills (`↑` / `↓`). Also includes collapsed-sidebar hover peek + 4-color recolor, an edge minimap rail, `Alt+[` / `Alt+]` stepping, an offline IndexedDB Reading Library, Markdown export, and 32 MB JSON backup/restore.

2. **Optional local desktop companion (Chat2Agent + continuous vault sync):**
   - **Chat2Agent**: Auto-discovers and invokes 8 local coding agents you already run — **Claude Code, Codex CLI, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, and Pi** — plus BYOK OpenAI/Anthropic-compatible APIs and local Ollama/LM Studio. This lets inline reading Q&A use your agent's web search plus an **independently authorized** read-only notes directory.
   - **Security boundaries**: API keys and note tokens never enter the Chrome extension; the extension only talks to `127.0.0.1` from its Service Worker after a short-lived MV3 Native Messaging handshake that requires clicking "Allow" in a desktop dialog (guarded against timeout/disconnect races). Note sync destination and agent read folders are authorized separately; newly added agents default to Safe/read-only mode.
   - **Continuous single-file sync**: Syncs quotes, annotations, screenshots, and Q&A into **Obsidian, a local Markdown folder, or SiYuan** — updating the *same* file per normalized article URL instead of creating duplicate clips.

**Honest caveats & current limits:**
- **Unsigned desktop installers**: The macOS (ARM64/Intel) and Windows (x64/ARM64) companion downloads are currently unsigned/unnotarized (I haven't bought commercial certs yet). SHA-256 hashes are published alongside each release; macOS requires Apple's official "Open Anyway" flow (never disable Gatekeeper) and Windows triggers SmartScreen. Everything is MIT-licensed and buildable from source (or runnable via the standalone Node.js 22.13+ CLI companion).
- **No Chrome built-in PDF viewer support**: MV3 content scripts cannot inject into Chrome's PDF viewer; for papers I use arXiv's `/html/` view.
- **Local-first ≠ offline AI**: Highlights, reading library, and vault sync stay completely local, with no account or telemetry. If you wire up a cloud LLM or web-searching agent, selected passages and explicitly authorized note snippets go to the provider you configured.

Try the zero-setup extension directly on the interactive practice page: https://pengheliu.github.io/ContextFlow/en/demo.html
Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
Desktop downloads: https://pengheliu.github.io/ContextFlow/download.html

I'd especially appreciate HN's feedback on three things:
1. Edge cases with `CSS.highlights` and `caretPositionFromPoint` on heavy Shadow DOM or virtualized reading sites.
2. What permission boundary makes you actually comfortable letting a local coding agent read your Obsidian/Markdown vault during browsing?
3. Whether anyone else has found clean ways to handle independent desktop distribution trust without paying recurring enterprise code-signing fees.
```

---

## 2. Product Hunt Launch Package

- **Launch Day Target**: Tuesday–Thursday, **12:01 AM PT** (immediately post Maker Comment).
- **Important**: Link the main CTA to `https://pengheliu.github.io/ContextFlow/en/` (or Chrome Web Store) and embed the `<60s` YouTube promo cut as the first gallery item.

### Core Listing Metadata (Character-Count Verified)

- **Name**: `ContextFlow`
- **Tagline** (`59 chars` — limit `60 chars`):
  ```text
  Local-first Chrome reader with local AI agents & vault sync
  ```
- **Short Description** (`254 chars` — limit `260 chars`):
  ```text
  Turn web reading into reusable context. Highlight without mutating DOM, trace notes via a 1px glyph-avoiding tether, invoke 8 local AI agents (Claude Code, Codex, OpenCode & more) with your own notes, and sync continuously to Obsidian, Markdown & SiYuan.
  ```
- **Topics (select 3–4)**:
  - `Chrome Extensions`
  - `Productivity`
  - `Open Source`
  - `Artificial Intelligence`
- **Pricing**: `Free` (Open Source · MIT)

### 12:01 AM PT Maker Comment (Ready to Paste)

```markdown
Hey Product Hunt 👋 I'm Penghe, the indie builder behind ContextFlow.

I built ContextFlow because my browser reading workflow kept breaking in two places:
1. Highlighters either injected `<span>` tags that messed up React/Vue pages or trapped my notes inside another cloud account I had to copy-paste out of.
2. Browser AI sidebars are almost all "Chat2HTML" — trapped inside the single page you're looking at. They can't look up external context or check the notes you've already written in your own Obsidian/Markdown vault.

So I split ContextFlow into two clean layers:
- **Start in 30 seconds with just the Chrome extension** (no signup, no telemetry): zero-DOM 4-color highlights (CSS Custom Highlight API), a 1px hairline Bézier tether that routes *around* text instead of crossing glyphs, hover-peek recoloring when the sidebar is closed, an edge minimap rail (`Alt+[` / `Alt+]`), an offline Reading Library, Markdown export, and 32 MB JSON backup.
- **Optionally pair the open-source desktop companion** (macOS ARM64/Intel & Windows x64/ARM64): invoke 8 local agents you already have (**Claude Code, Codex, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi**) plus BYOK APIs or Ollama to research beyond the page and query an explicitly authorized read-only notes folder — then continuously sync everything back to the *same* article file in **Obsidian, local Markdown, or SiYuan**.

**Two quick notes on transparency:**
- ContextFlow is 100% MIT open source with no cloud account and no bundled AI subscription (BYOK / your own local agents).
- Our standalone desktop installers are currently unsigned/unnotarized (SHA-256 verified, and source-buildable). You don't need the desktop app at all to try highlighting, margin notes, and Markdown export.

Give the extension a 30-second test drive on our interactive demo page: https://pengheliu.github.io/ContextFlow/en/demo.html

Would love to hear how you currently bridge web reading and your local notes — happy to answer anything all day!
```

### 5-Slide Gallery Plan (`1270×760` px, English UI)

| Slide | Visual Focus | On-Image Headline & Sub-Caption | Source Base |
| --- | --- | --- | --- |
| **Slide 1 (Hero)** | Split workspace showing an English article with CSS highlights, the 1px hairline Bézier tether routing around inline text, and clean margin cards | **Read beside the text. Never mutate the DOM.** — *Zero-DOM CSS highlights, 1px glyph-avoiding tether, hover-peek 4-color recolor.* | Localized `01-spatial-reading.png` |
| **Slide 2 (Paradigm)** | Side-by-side contrast: isolated "Chat2HTML" box vs. ContextFlow "Chat2Agent" synthesizing current passage + web search + local vault citation | **From Chat2HTML to Chat2Agent.** — *Go beyond single-page summaries with web research and your authorized local notes.* | Localized `02-chat2agent.png` |
| **Slide 3 (8 Agents)** | Desktop companion dark/light view displaying auto-discovered local agents & BYOK/Ollama cards with Safe-mode badge | **Works with 8 local coding agents + Ollama.** — *One-click pairing for Claude Code, Codex, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode & Pi.* | Localized `03-desktop-companion.png` |
| **Slide 4 (Sync)** | Article margin notes flowing directly into a clean Obsidian `.md` note showing quotes, annotations, AI Q&A & source link | **One article, one living Markdown note.** — *Continuously sync to Obsidian, local Markdown folders, or SiYuan — zero copy-paste.* | Localized `04-seamless-obsidian-sync.png` |
| **Slide 5 (Privacy)** | Offline Reading Library search-highlight view + local boundary badges (MIT · No Cloud Account · No Telemetry · 32 MB JSON Backup) | **Local-first, offline-ready, MIT open source.** — *Keys stay on your machine. Agent read folders and note write folders stay strictly separated.* | Localized `05-reading-library-privacy.png` |

### `<60s` Product Hunt Video Cut Guide (Trimmed from Existing `1:29` `promo.mp4`)

> **Goal**: `54 seconds` total (`<= 60s` autoplay sweet spot), English voiceover + burned-in clean EN captions so muted autoplay communicates immediately.

| Cut Segment | Source Range in `promo.mp4` | Duration | Visual & EN Caption Focus |
| --- | --- | --- | --- |
| **Hook & Problem** | `00:13 – 00:25` | `12s` | *"Browser AI extensions are trapped in Chat2HTML — isolated to one page, blind to your notes."* |
| **Spatial Reading Demo** | `00:29 – 00:49` | `18s` (speed `1.1x`) | Zero-DOM highlight → hover-peek 4-color recolor → edge minimap → 1px glyph-avoiding Bézier tether. |
| **Chat2Agent & 8 Agents** | `00:49 – 01:07` | `14s` (tighten agent grid) | Inline Q&A pulling external context + local vault notes; desktop companion auto-discovering 8 local agents + Ollama. |
| **Obsidian Sync & CTA** | `01:13 – 01:23` | `10s` | One-click sync to Obsidian / Markdown + end card (`ContextFlow · MIT Open Source · Local-First · Chrome Web Store`). |

---

## 3. Reddit Distribution Playbook (5 Subreddits, Strictly Rule-Compliant)

> **Golden Rule for Reddit**: Never blast all 5 subreddits on the same day, never crosspost identical copy, disclose authorship clearly, and respond thoroughly to skepticism (especially on unsigned desktop installers and security).

---

### 3A. `r/ClaudeCode` — Two Compliant Options

#### Option 1 · Weekly Showcase Megathread Comment (Zero Friction, Post First)

```markdown
**ContextFlow** (MIT, open source) — A local-first Chrome reading workbench that invokes your local **Claude Code** CLI directly beside any web article or arXiv HTML paper.

- **Why**: Instead of "Chat2HTML" plugins trapped in one webpage, ContextFlow pairs with an optional local companion so Claude Code (running in Safe read-only mode by default) can search beyond the page and reference an independently authorized folder of your own Markdown/Obsidian notes while you read.
- **Browser side works standalone**: Zero-DOM highlights via the CSS Custom Highlight API, a 1px hairline Bézier tether routing around text, hover-peek recoloring, edge minimap (`Alt+[` / `Alt+]`), offline Reading Library, and continuous single-file sync back to Obsidian / Markdown / SiYuan.
- **Security & caveats**: Keys never touch the extension; Native Messaging pairing requires explicit desktop confirmation; macOS/Windows desktop builds are currently unsigned (MIT source buildable).

GitHub: https://github.com/PengheLiu/ContextFlow
Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
Interactive Demo: https://pengheliu.github.io/ContextFlow/en/demo.html
```

#### Option 2 · Standalone Technical Teardown (`Built with Claude Code` / Workflow Flair)

- **Title**: `I wired local Claude Code into Chrome for deep reading ("Chat2Agent" instead of single-page Chat2HTML) — architecture & security boundaries (MIT)`
- **Body**:

```markdown
I read a lot of long engineering blog posts and arXiv HTML papers, and I kept wondering why I had Claude Code sitting locally on my machine with full reasoning and access to my local Markdown notes, while my browser sidebar AI was still stuck doing isolated single-page DOM summaries ("Chat2HTML").

So I built an open-source (MIT), local-first Chrome reading workbench called **ContextFlow** that lets you invoke local `claude` CLI directly from highlighted passages in Chrome — and sync the resulting notes back to Obsidian, local Markdown, or SiYuan.

### How the Claude Code integration is structured (and locked down)

Because bridging a browser extension to a local coding agent has obvious security risks, I enforced a few strict boundaries from day one:

1. **Zero secrets in the browser extension**: The Chrome MV3 extension never sees API keys, note tokens, or shell commands. Highlights run in the `ISOLATED` world via the CSS Custom Highlight API (no `<span>` DOM mutations that break React/Vue), and all companion requests route through the Service Worker to `127.0.0.1` with strict exact `chrome-extension://<id>` Origin checks + custom preflight header (`X-ContextFlow: 1`).
2. **Explicit Native Messaging handshake**: Pairing wakes a short-lived Native Host that requires manually clicking "Allow" in a desktop dialog before issuing a per-browser-instance token (raced against disconnect/65s timeout so a stale dialog can never persist credentials).
3. **Separate read/write permissions & Safe mode default**: Your **note sync destination** (where ContextFlow writes Markdown) does *not* automatically grant read access to Claude Code. You explicitly pick a read-only notes folder if you want Claude Code to cross-reference your past notes, and newly configured agents default to Safe restricted mode — never auto-escalating to Full permissions just to pass a connection test.
4. **Also supports 7 other local agents** (Codex, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, Pi) plus BYOK APIs and Ollama, and the browser highlighter/library/Markdown export works completely offline without installing the desktop app.

### Honest caveats
- Desktop installers (macOS ARM64/Intel, Windows x64/ARM64) are currently unsigned/unnotarized — SHA-256 hashes are published and the full codebase is MIT if you prefer building locally or running the standalone Node.js 22.13+ CLI companion.
- Chrome's built-in PDF viewer blocks content scripts, so for papers I use arXiv's `/html/` pages.

Links if you want to inspect the architecture or try it:
- GitHub (MIT + `DESIGN.md` security doc): https://github.com/PengheLiu/ContextFlow
- Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 30-second practice page (extension-only): https://pengheliu.github.io/ContextFlow/en/demo.html

Curious how others here handle read-only vault scoping when letting Claude Code reference personal notes alongside untrusted web content — treating web text and notes as untrusted input is something I'm still refining.
```

---

### 3B. `r/Codex` — Weekly Showcase Entry

- **Posting Note**: Post inside the pinned Weekly Showcase / Community Projects thread (respecting `r/Codex` rules against drive-by standalone promo).

```markdown
**ContextFlow** (MIT open source) — Local-first Chrome reading workbench that connects your local **Codex CLI** to highlighted passages while you read docs, blogs, and arXiv HTML papers.

- **Chat2Agent vs Chat2HTML**: Rather than single-page DOM summaries, invoke local Codex CLI (plus 7 other local agents or BYOK/Ollama) to pull external context and query a separately authorized local Markdown/Obsidian notes folder.
- **Zero-DOM reading UX**: CSS Custom Highlight API (no React/Vue layout breakage), 1px glyph-avoiding Bézier tether to margin cards, hover-peek 4-color recolor, edge minimap (`Alt+[` / `Alt+]`), offline Reading Library, and continuous single-file sync to Obsidian, local Markdown, or SiYuan.
- **Security notes**: Keys stay local; Native Messaging pairing requires explicit desktop approval; Codex config/auth state changes invalidate stale connection tests automatically; desktop builds (macOS/Windows) are currently unsigned (MIT source buildable).

Repo: https://github.com/PengheLiu/ContextFlow
Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
Website & Demo: https://pengheliu.github.io/ContextFlow/en/
```

---

### 3C. `r/ObsidianMD` — Non-Shill Workflow Guide

> **Pre-Post Requirement (CRITICAL)**: Do **NOT** drop this from a cold account. Spend 5–7 days organically answering questions and contributing useful comments in `r/ObsidianMD` first. Keep the post focused on workflow comparison (fairly praising Obsidian Web Clipper!), disclose authorship right at the top, and avoid promo framing.

- **Title**: `My workflow for reading long web articles without cluttering my Obsidian vault with full-page clips (zero-DOM highlights + single-file incremental sync)`
- **Body**:

```markdown
*Full disclosure upfront: I'm the developer of ContextFlow (MIT open source), mentioned below as part of my setup. Sharing this mainly for the workflow comparison — Obsidian Web Clipper is still great and I'll be explicit about where each makes more sense.*

For a long time my Obsidian reading folder had two competing failure modes:
1. Using full-page web clippers gave me hundreds of untouched 4,000-word articles I never reopened.
2. Taking selective notes meant Alt-Tabbing between Chrome and Obsidian to copy-paste quotes, source links, and my own thoughts — and if I revisited the same article two days later to add two more annotations, syncing again created a duplicate note.

Here's the 3-step workflow I eventually landed on (and ended up building an open-source tool to support):

### 1. Capture judgments *in the margin*, not full HTML
When reading a technical article or arXiv HTML paper, I don't clip the whole page. I highlight only passages that trigger a concrete question or disagreement, write a 1–2 sentence judgment beside the text, and occasionally paste a chart screenshot.
- Because DOM-injecting highlighters (`<span>` wrappers) kept breaking React/Vue docs sites, I switched to Chrome's native **CSS Custom Highlight API** (zero DOM mutation) with an on-demand 1px Bézier line that routes around text to connect the passage to its margin card.

### 2. One article → one continuously updated Markdown file
Instead of clipping once, every article URL is normalized (stripping `utm_*` / hash / arXiv version suffixes) and mapped to **one Markdown file** inside my Obsidian vault.
- Today I add 3 highlights → sync writes the file with source metadata.
- Next week I revisit the page, paste a screenshot, and add a follow-up note → sync updates that *same* file in place. No duplicate notes, no manual copy-paste reformatting, and no AI required if you only want sync.

### 3. Optional: Let past Obsidian notes inform new reading
When I hit a concept I suspect I've written about before, I optionally invoke a local coding agent I already have installed (Claude Code, Codex, OpenCode, etc., or local Ollama) with a **separately authorized read-only directory** in my vault. It checks how the new article compares against my older notes, and the answer stays attached to that highlight and syncs back into the article's Markdown file.

### When to stick with Obsidian Web Clipper instead
- **Use Obsidian Web Clipper** if you want zero companion apps, lightweight one-click archiving of full web pages, or custom template frontmatter via `obsidian://` URI.
- **Consider ContextFlow** if you spend long sessions annotating *on* the live webpage, want highlights to persist cleanly when you revisit the page, want incremental single-file updates as you keep reading, or want optional local-agent Q&A against your vault.

### Honest caveats
- Basic highlighting, margin notes, offline Reading Library, and manual Markdown export need **only** the Chrome extension (no signup, no telemetry).
- Automatic Obsidian vault sync and local AI require the optional MIT desktop companion (macOS ARM64/Intel & Windows x64/ARM64). Note that the standalone installers are currently unsigned/unnotarized (SHA-256 provided, or buildable from source). Vault discovery reads Obsidian's registered vault list only — it never scans your whole disk.
- Doesn't work inside Chrome's built-in PDF viewer (use arXiv `/html/` for papers).

If anyone wants to look at the code or test the extension-only flow on a sample article:
- Interactive practice page: https://pengheliu.github.io/ContextFlow/en/demo.html
- GitHub (MIT): https://github.com/PengheLiu/ContextFlow
- Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm

How are you all handling *re-visiting* and incrementally updating web reading notes in Obsidian without ending up with duplicate clips?
```

---

### 3D. `r/PKMS` — Weekly Self-Promotion / Showcase Megathread Comment

```markdown
**ContextFlow** — MIT open-source, local-first Chrome reading workbench for bridging web reading and personal knowledge vaults.

- **Extension-only (zero setup, no cloud account)**: Zero-DOM 4-color highlights (CSS Custom Highlight API), inline annotations with pasted images, 1px hairline Bézier tether routing around text, collapsed-sidebar hover peek & recolor, edge minimap (`Alt+[` / `Alt+]`), offline full-text Reading Library, source-linked Markdown export, and 32 MB local JSON backup/restore.
- **Optional desktop companion (macOS & Windows, MIT, currently unsigned)**: Continuous single-file sync into **Obsidian, local Markdown folders, or SiYuan** (no duplicate clips when revisiting an article), plus optional **Chat2Agent** Q&A using 8 local coding agents (Claude Code, Codex, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, Pi), BYOK APIs, or Ollama with an independently authorized read-only notes folder.

Website: https://pengheliu.github.io/ContextFlow/en/
Interactive Demo: https://pengheliu.github.io/ContextFlow/en/demo.html
Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
GitHub: https://github.com/PengheLiu/ContextFlow
```

---

### 3E. `r/SideProject` — Authentic Builder Milestone Post

- **Title**: `I built an open-source, local-first Chrome reading workbench that connects your local AI agents (Claude Code, Codex, Ollama) to web highlights + Obsidian sync`
- **Body**:

```markdown
After months of dogfooding and iterating in the open, I just shipped the English UI release (`v1.2.0`) of **ContextFlow** — an MIT-licensed, local-first Chrome extension + optional desktop companion for deep web reading.

### Why I built it
Every time I read long technical articles or arXiv HTML papers, I got annoyed by three things:
1. Highlighter extensions inject `<span>` tags that break React/Vue layouts or trap notes behind a cloud login.
2. Browser AI sidebars do "Chat2HTML" — they only see the current page, so they can't search external sources or check my existing local notes.
3. Moving highlights into Obsidian / Markdown / SiYuan meant endless copy-pasting or duplicate clips.

### What it does
- **Extension only (zero setup, no account, no telemetry)**: Zero-DOM highlights using Chrome's CSS Custom Highlight API, a 1px dashed Bézier line that routes *around* inline text instead of slicing through glyphs, hover-peek 4-color recoloring, an edge minimap rail with `Alt+[` / `Alt+]` stepping, an offline Reading Library, Markdown export, and 32 MB JSON backup.
- **Optional desktop companion (macOS ARM64/Intel & Windows x64/ARM64)**: One-click Native Messaging pairing to continuously sync each article to a single living Markdown file in **Obsidian, local folders, or SiYuan** — and optionally invoke 8 local agents (**Claude Code, Codex, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi**), BYOK APIs, or Ollama with a separately authorized read-only notes folder.

### Two unexpected lessons from building & shipping it
1. **CSS Custom Highlight API in MV3 `ISOLATED` world**: Docs didn't guarantee whether highlights registered in an isolated content script would paint on the host page, and you can't inspect `::highlight()` via `getComputedStyle`. Building a tiny probe extension confirmed it works cleanly, letting me keep all extension code isolated from untrusted page JS.
2. **Chrome Web Store's `Yellow Argon` policy**: My `v1.1.7` submission initially got rejected for "spam / keyword stuffing" simply because I listed compatible third-party local agent brand names in the store description. Stripping brand lists from CWS metadata got it approved the same day — worth knowing if you're shipping any multi-tool Chrome extension!

### Honest caveats
- Desktop installers are currently unsigned/unnotarized (MIT source + SHA-256 hashes published). You don't need the desktop app at all to try highlighting, margin notes, and Markdown export.
- Doesn't inject into Chrome's built-in PDF viewer (arXiv `/html/` works great).

Links:
- Try in 30s on the interactive demo page: https://pengheliu.github.io/ContextFlow/en/demo.html
- Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- GitHub (MIT): https://github.com/PengheLiu/ContextFlow
- Website & 1:29 demo film: https://pengheliu.github.io/ContextFlow/en/

Would love candid feedback on the onboarding flow and what feels confusing on first run!
```

---

## 4. Obsidian Official Forum (`forum.obsidian.md` · `Share & Showcase`)

- **Category**: `Share & Showcase`
- **Tags**: `browser-extension`, `open-source`, `local-first`, `web-clipper`

### Title

```text
ContextFlow (MIT, Open Source) — Zero-DOM Chrome marginalia, continuous single-file Obsidian sync & optional local-agent vault retrieval
```

### Body (Ready to Paste)

```markdown
Hi everyone,

I'd like to share **ContextFlow**, an MIT-licensed, local-first reading workbench (Chrome extension + optional desktop companion) designed to connect live web reading directly to your Obsidian vault without manual copy-paste or duplicate clips.

### What makes it different from a one-shot web clipper?

Official Obsidian Web Clipper is fantastic when you want a lightweight, zero-dependency snapshot of an entire webpage. ContextFlow focuses on a different workflow — **active marginalia while you read on the live page, synced incrementally to one living note**:

1. **Zero-DOM Highlights & Spatial Marginalia (Extension only — no account, no setup)**
   - Renders 4-color highlights using the browser's **CSS Custom Highlight API** — never mutates host page DOM or breaks React/Vue pages.
   - An on-demand **1px hairline Bézier tether** connects the highlighted sentence to its margin card (routing along the baseline gutter around inline text so it doesn't cross glyphs), switching to a directional pill (`↑` / `↓`) when scrolled out of view.
   - Hover any highlight while the sidebar is closed to peek at notes and recolor in one click; navigate long articles via the right-edge minimap rail and `Alt+[` / `Alt+]`.
   - Includes an offline Reading Library, source-linked Markdown export, and local 32 MB JSON backup/restore.

2. **Continuous Single-File Sync to Your Obsidian Vault (Optional desktop companion)**
   - Detects Obsidian's registered vaults for you to choose from (never scans your entire disk or auto-imports anything).
   - Normalizes article URLs (stripping `utm_*` / hash / arXiv version suffixes) so revisiting an article days later to add annotations, pasted screenshots, or Q&A updates the **same Markdown file** in place.
   - **No AI configuration required** if you only want Obsidian sync.

3. **Optional Chat2Agent: Let Your Vault Inform Current Reading**
   - If you run local agents such as **Claude Code, Codex CLI, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, or Pi** (or BYOK APIs / local Ollama), you can invoke them right from a highlighted passage.
   - **Strict permission separation**: Your vault sync destination and the folder an agent is allowed to read are configured independently. New agents default to Safe read-only mode.

### Screenshots

![ContextFlow spatial reading workbench](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

![Seamless Obsidian Markdown sync](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png)

### Transparent Caveats
- **Desktop companion signing**: Standalone installers are available for macOS (ARM64 / Intel) and Windows (x64 / ARM64) with bundled runtime (no terminal/Node needed), currently unsigned/unnotarized with SHA-256 checksums and full MIT source.
- **Scope**: Works on normal HTTP/HTTPS web articles and arXiv `/html/` papers; Chrome's built-in PDF viewer does not allow extension script injection.
- **Privacy**: No cloud account, no ads, no telemetry. If you configure an external LLM or web-searching agent, selected passages and authorized read-folder snippets are sent to the service you configure.

### Links
- Website (EN): https://pengheliu.github.io/ContextFlow/en/
- Interactive Practice Page: https://pengheliu.github.io/ContextFlow/en/demo.html
- Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- Desktop Downloads: https://pengheliu.github.io/ContextFlow/download.html
- GitHub (MIT): https://github.com/PengheLiu/ContextFlow

Feedback from Obsidian power users — especially around Markdown note structure and incremental sync behavior — is very welcome!
```

---

## 5. DEV.to (`#showdev`) Full Post Draft

- **Frontmatter**:
  ```yaml
  ---
  title: "Zero-DOM Highlights, 1px Glyph-Avoiding Bézier Tethers, and Moving from Chat2HTML to Chat2Agent"
  published: true
  tags: showdev, opensource, webdev, ai
  ---
  ```

### Body (Ready to Paste)

```markdown
Building a browser highlighter sounds like a weekend project until you actually use it daily on React docs, Medium clones, and 400,000-character arXiv HTML papers.

Every shortcut breaks in real life:
- Wrapping selections in `<span>` tags collides with virtual DOM reconciliation and corrupts nested markup.
- Straight connector lines from highlights to a sidebar slice right across surrounding prose.
- Most browser AI sidebars are trapped in **Chat2HTML** — dumping the current page's text into a single prompt, unable to search external context or reference the personal notes sitting on your own disk.

Over the past few months I built **[ContextFlow](https://github.com/PengheLiu/ContextFlow)** (MIT open source) — a local-first Chrome reading workbench with an optional desktop companion — to tackle those exact constraints. Here's a quick engineering tour of the three trickiest parts.

![ContextFlow spatial reading workbench](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

## 1. Zero-DOM Highlights in MV3's `ISOLATED` World

Instead of mutating host DOM with `<mark>` or `<span>`, ContextFlow paints 4-color highlights and query underlines using the **CSS Custom Highlight API**:

```js
const hl = new Highlight(...ranges);
CSS.highlights.set('contextflow-yellow', hl);
```

One genuine unknown early on was whether `CSS.highlights` registered inside a Manifest V3 content script's default `ISOLATED` world would actually render on the host document — and you can't inspect `::highlight()` via `getComputedStyle`. A small visual probe extension confirmed it renders identically to native `<mark>`, which meant I never had to inject UI into the page's `MAIN` world or build a fragile `postMessage` bridge.

The trade-off: highlights aren't DOM elements, so they don't receive `click` or `mouseenter`. ContextFlow handles hit-testing in ~30 lines using `caretPositionFromPoint` against resolved `Range` objects (picking the shortest `Range` when highlights overlap).

To keep restoration fast on huge pages (a real arXiv `/html/` paper hit **417,566 characters**), the page builds a single-pass normalized text index once on load and resolves anchors through a W3C-style 3-tier fallback (`TextPosition` → `TextQuote` with 48-char prefix/suffix → ~10% local fuzzy match → explicit `orphan` badge so notes are never silently lost).

## 2. A 1px Hairline Bézier Tether That Routes *Around* Text

I wanted zero visual clutter while reading, paired with instant spatial clarity when hovering a highlight or jumping to a margin card.

In a `pointer-events: none` Shadow DOM overlay (`src/skill/tether.js`), ContextFlow checks whether the highlighted passage sits mid-line with trailing prose (`trailingOnLine`) or has a steep vertical offset to its sidebar card:
- **Line-end highlights**: draw a direct cubic Bézier curve from the highlight's right edge to the card.
- **Mid-line highlights**: route horizontally along the line's bottom gutter (`src.bottom + 2`) out past the paragraph column (`blockRight + 8`) *first*, then curve smoothly into the sidebar card — avoiding diagonal lines slicing through readable characters.
- **Off-screen anchors**: switch cleanly to a frosted edge pill (`↑` / `↓`) next to the card.

## 3. From Chat2HTML to Chat2Agent (Without Putting Keys in the Extension)

Browser extensions are a terrible place to store API keys or vault tokens. So ContextFlow keeps two strict halves:
- **Chrome extension**: handles reading, offline IndexedDB library, Markdown export, and 32 MB JSON backup completely standalone (zero account, zero telemetry).
- **Optional desktop companion**: pairs via a short-lived MV3 `Native Messaging` handshake that requires clicking "Allow" in a native desktop dialog (guarded with a `Promise.race` liveness check against disconnect/timeout). Only the extension's Service Worker talks to `127.0.0.1` with strict exact `chrome-extension://<id>` origin validation and a mandatory `X-ContextFlow: 1` preflight header.

Once paired, you get:
1. **Chat2Agent**: Auto-discovers and invokes 8 local coding agents (**Claude Code, Codex CLI, Antigravity, DeepSeek Harness, OpenCode, Kimi Code, ZCode, Pi**) plus BYOK APIs or Ollama — combining the current passage, web search, and an **independently authorized** read-only notes folder.
2. **Continuous Single-File Vault Sync**: Updates one Markdown file per article in **Obsidian, a local Markdown folder, or SiYuan** instead of generating duplicate clips every time you revisit a page.

![From Chat2HTML to Chat2Agent](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)

## Honest Limits Before You Try It

- **Unsigned desktop builds**: The macOS (ARM64/Intel) and Windows (x64/ARM64) companion installers are currently unsigned/unnotarized (SHA-256 verified and MIT source-buildable). You don't need the desktop app to try highlighting, margin notes, and Markdown export.
- **No built-in Chrome PDF viewer**: Content scripts cannot inject into Chrome's native PDF viewer; arXiv `/html/` works great for papers.

## Try It in 30 Seconds

- Interactive practice page (install extension, select text, export Markdown): https://pengheliu.github.io/ContextFlow/en/demo.html
- Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- Website & 1:29 Demo Film: https://pengheliu.github.io/ContextFlow/en/
- GitHub Repo (MIT): https://github.com/PengheLiu/ContextFlow

If you've experimented with the CSS Custom Highlight API or local CLI agent bridges, I'd love to compare notes in the comments!
```

---

## 6. X / Twitter Launch Threads (3 Native-Video Scripts)

> **X Algorithm Rule (STRICT)**:
> - **ZERO external URLs in Tweet 1** (or inside the main thread body — X heavily throttles tweets with outbound links).
> - Attach native MP4 video directly to Tweet 1 (loopable, crisp captions, 16:9 or 1:1).
> - Put **all links ONLY in the final reply** right after posting.

---

### Thread 1 · Flagship Launch ("Stop doing Chat2HTML. Start doing Chat2Agent.")

- **Native Video Attachment on Tweet 1**: 50–55s English cut of `promo.mp4` (burned-in captions).

**Tweet 1 (Hook + Native Video — NO LINKS)**
```text
Almost every browser AI extension is trapped in "Chat2HTML":

It scrapes one webpage and gives you a generic summary. It can't search external sources, and it has no idea what's inside your own notes.

I open-sourced ContextFlow (MIT) to move web reading from Chat2HTML → Chat2Agent.

Quick 50s tour 🧵👇
```

**Tweet 2 (Zero-DOM Spatial Reading)**
```text
1/ First, reading shouldn't break the page.

Most highlighters inject <span> tags that wreck React/Vue layouts.

ContextFlow uses Chrome's CSS Custom Highlight API (zero DOM mutation) + a 1px Bézier tether that routes *around* inline text instead of slicing through words.

Collapsed sidebar? Hover any mark to peek & recolor.
```

**Tweet 3 (Chat2Agent + 8 Local Agents)**
```text
2/ Why rebuild another cloud AI chatbox when you already run local agents?

Pair the optional desktop companion and invoke 8 local agents right beside any sentence:
• Claude Code
• Codex CLI
• OpenCode
• Antigravity
• DeepSeek Harness
• Kimi Code
• ZCode
• Pi

(Plus BYOK APIs & local Ollama.)
```

**Tweet 4 (Continuous Vault Sync + Boundaries)**
```text
3/ Stop copy-pasting quotes into your notes app.

ContextFlow syncs each article to ONE living Markdown file in Obsidian, a local folder, or SiYuan — updating in place whenever you revisit the page.

Security boundaries:
• No cloud account, no telemetry
• Keys never enter the extension
• Note write folder ≠ agent read folder (Safe mode default)
```

**Tweet 5 (Final Reply — ALL LINKS GO HERE)**
```text
ContextFlow is 100% MIT open source.

Basic highlights, margin notes, offline library & Markdown export need ONLY the Chrome extension (no signup):

• Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
• 30s interactive demo: https://pengheliu.github.io/ContextFlow/en/demo.html
• GitHub: https://github.com/PengheLiu/ContextFlow
• Desktop companion (macOS/Windows, unsigned MIT): https://pengheliu.github.io/ContextFlow/download.html
```

---

### Thread 2 · Engineering & Design Craft ("1px Glyph-Avoiding Tether + Zero-DOM Highlights")

- **Native Video Attachment on Tweet 1**: 20s screen recording zooming into highlighting a mid-line phrase, hovering to trigger the 1px Bézier line routing along the baseline gutter, scrolling to trigger the `↑` / `↓` pill, and stepping with `Alt+[` / `Alt+]`.

**Tweet 1 (Hook + Native Video — NO LINKS)**
```text
Small UI obsession I spent way too long perfecting in my open-source Chrome reader:

When a highlight sits in the middle of a paragraph, a straight line to the margin card slices right through readable text.

So our 1px Bézier tether exits along the line gutter first, clears the text column, *then* curves to the card. 🧵
```

**Tweet 2 (CSS Custom Highlight API)**
```text
Under the hood, none of the highlights touch the page DOM at all.

Everything paints via the CSS Custom Highlight API from MV3's ISOLATED world — zero <span> wrappers, zero React/Vue layout glitches.

Hit-testing uses caretPositionFromPoint against resolved Range objects, backed by a single-pass index tested on 417k-char arXiv HTML papers.
```

**Tweet 3 (Quiet-by-Default Reading Flow)**
```text
The guiding rule: show up only when needed, stay invisible while you read.

• Sidebar closed → hover any highlight to peek notes or switch across 4 colors in 1 click
• Right edge → slender annotation minimap rail
• Keyboard → Alt+[ and Alt+] to step cleanly across every note
• Offline library + Markdown export + 32 MB JSON backup built in
```

**Tweet 4 (Final Reply — ALL LINKS GO HERE)**
```text
Full source (MIT) — tether routing lives in `src/skill/tether.js`:

• GitHub: https://github.com/PengheLiu/ContextFlow
• Try the 1px tether on the interactive demo: https://pengheliu.github.io/ContextFlow/en/demo.html
• Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
```

---

### Thread 3 · Local Agents + Obsidian PKM ("Your coding agent already lives on your machine")

- **Native Video Attachment on Tweet 1**: 30s screen recording showing highlighting a technical claim → invoking local agent with authorized Obsidian notes → clicking Sync → opening the updated Markdown file in Obsidian.

**Tweet 1 (Hook + Native Video — NO LINKS)**
```text
You already have Claude Code, Codex, or OpenCode installed locally.

You already keep years of Markdown notes in Obsidian.

Why are you still using a separate cloud sidebar to summarize webpages in isolation? 🧵
```

**Tweet 2 (The 4 Reading Questions)**
```text
The questions worth asking during deep reading can't be answered from a single webpage:

1. Does this definition match the one I saved last year?
2. Does this new evidence conflict with my older notes?
3. What's the latest research outside this post?
4. Does this finally answer an open question in my vault?

That takes Chat2Agent, not Chat2HTML.
```

**Tweet 3 (Permission Separation)**
```text
In ContextFlow (MIT, local-first):

• Extension handles zero-DOM highlights & margin notes standalone
• Optional desktop app bridges 8 local coding agents + Ollama via explicit Native Messaging approval
• Vault write folder and agent read folder are authorized *separately*
• One article updates ONE living Markdown file in Obsidian / Markdown / SiYuan
```

**Tweet 4 (Final Reply — ALL LINKS GO HERE)**
```text
Free, MIT open source, no cloud account, no telemetry:

• Website & 1:29 film: https://pengheliu.github.io/ContextFlow/en/
• Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
• GitHub: https://github.com/PengheLiu/ContextFlow
• Desktop companion (macOS/Windows): https://pengheliu.github.io/ContextFlow/download.html
```

---

## 7. Curator Pitch Emails (Plain-Text, Short & Respectful)

### 7A. Console.dev (`hello@console.dev`)

- **To**: `hello@console.dev`
- **Subject**: `Open-source tool submission: ContextFlow (local-first Chrome reader bridging local CLI agents)`
- **Body** (~125 words, zero fluff):

```text
Hi Console team,

I'd like to submit ContextFlow, an MIT-licensed, local-first Chrome reading workbench (extension + optional desktop companion) for developers reading long docs, engineering posts, and arXiv HTML papers.

What's technically interesting:
- Zero-DOM highlights via the CSS Custom Highlight API from MV3's ISOLATED world (tested on 417k-char arXiv HTML with W3C 3-tier anchor fallback) plus a 1px glyph-avoiding Bézier tether.
- Moves browser reading from isolated "Chat2HTML" to "Chat2Agent": an optional local companion (paired via explicit Native Messaging approval, keys kept strictly out of the extension) invokes 8 local CLI agents (Claude Code, Codex, OpenCode, Antigravity, DeepSeek Harness, Kimi Code, ZCode, Pi), BYOK APIs, or Ollama with web search and an independently authorized local notes folder.
- Continuous single-file Markdown sync to Obsidian, local folders, or SiYuan; no cloud account or telemetry.

GitHub (MIT): https://github.com/PengheLiu/ContextFlow
Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
Website & Demo: https://pengheliu.github.io/ContextFlow/en/

Thanks for considering it,
Penghe Liu
```

---

### 7B. PKM Weekly / Obsidian Newsletter Curators

- **Subject**: `Open-source PKM tool tip: ContextFlow (zero-DOM web marginalia + continuous single-file Obsidian sync)`
- **Body** (~125 words, zero fluff):

```text
Hi there,

Sharing a quick open-source tool tip for your readers who bridge web reading and local Markdown/Obsidian vaults:

ContextFlow (MIT, local-first, no cloud account) is a Chrome reading workbench that keeps highlights non-destructive (using the CSS Custom Highlight API instead of DOM-mutating spans), connects passages to margin notes with an on-demand 1px hairline tether, and syncs each article continuously into a single Markdown file in Obsidian, a local folder, or SiYuan — avoiding duplicate web clips when you revisit an article.

For readers who already run local AI agents (Claude Code, Codex, OpenCode, etc.) or Ollama, the optional desktop companion also lets them query an independently authorized read-only notes folder right beside the text.

Website & 1:29 demo: https://pengheliu.github.io/ContextFlow/en/
Interactive practice page: https://pengheliu.github.io/ContextFlow/en/demo.html
GitHub (MIT): https://github.com/PengheLiu/ContextFlow
Chrome Web Store: https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm

Best,
Penghe Liu
```
