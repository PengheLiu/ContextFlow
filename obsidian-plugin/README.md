# ContextFlow Reading

Review web highlights, margin notes, and AI insights captured with [ContextFlow](https://pengheliu.github.io/ContextFlow/en/) directly inside Obsidian—jump back to exact source passages in your browser and resurface daily reading flashbacks.

Works on **Desktop (macOS, Windows, Linux)** and **Mobile (iOS, Android)** with zero cloud accounts, zero external servers, and zero telemetry.

## Features

- **Today's reading flashbacks**: Deterministically resurfaces high-signal margin notes, highlights, and AI insights every calendar day (stable throughout the day, fresh tomorrow, prioritizing items where you wrote a margin note or captured an AI explanation).
- **Jump back to exact web passages**: Every highlight and annotation card builds a browser Text Fragment URL (`#:~:text=...`) so clicking **Jump to web passage ↗** opens the original article and scrolls straight to the highlighted sentence in Chrome, Edge, Arc, Brave, Safari, or Firefox.
- **Filterable reading library**: Instantly filter all ContextFlow-annotated articles in your vault by title, highlighted passage, margin note, or AI insight.
- **Fuzzy quick switcher**: Run **Open annotated web article** from the command palette to jump straight to any synced web reading note.
- **Insert flashback into daily notes**: Run **Insert today's reading flashback into active note** to drop a formatted quote callout with wikilink and source jump-back link at your cursor.
- **Live vault updates**: Automatically refreshes the open workbench when ContextFlow syncs new highlights or notes into your configured folder.

## Two-step setup

1. Install the free, open-source ContextFlow browser extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm) or [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb) (works in Chrome, Edge, Arc, and Brave) or test it first in the [interactive sandbox](https://pengheliu.github.io/ContextFlow/en/try.html).
2. Send notes to this vault from the extension (`obsidian://new` / Markdown download) or connect the optional ContextFlow desktop companion to continuously sync into your vault folder (default: `ContextFlow/`).

## Commands

- **Open reading dashboard**: Opens or reveals the ContextFlow reading workbench in the right sidebar.
- **Open annotated web article**: Opens a fuzzy search modal over all ContextFlow reading notes.
- **Insert today's reading flashback into active note**: Inserts today's top reading flashback at the current cursor position.

## Settings

- **Reading notes folder**: Vault folder to scan for ContextFlow notes (defaults to `ContextFlow`; leave blank to scan the entire vault).
- **Daily flashback count**: Number of reading flashbacks displayed each day (1 to 10, default 3).

## Supported Markdown formats

ContextFlow Reading parses both Chinese and English ContextFlow notes, including:

- Living-file synced notes containing `<!-- cf:art ... -->` / `<!-- cf:article ... -->` markers and YAML frontmatter (`url:` or `source:`).
- Direct Markdown exports and `obsidian://new` notes containing a source URL (`> Source: <https://...>` or `> 来源：<https://...>`) alongside ContextFlow headings (`## Highlights` / `## 高亮`, `## Annotations` / `## 批注`, `## Explanations` / `## 解释`, `## Overview` / `## Summaries` / `## 速览`, `## Translations` / `## 翻译`).

Custom sections you write yourself inside synced notes are left untouched.

## Privacy & local-first design

- Reads only Markdown files inside your Obsidian vault using Obsidian's native Vault API.
- Makes zero network requests and collects zero telemetry.
- External links open only when you explicitly click them and are strictly validated against `http://` and `https://`.

## Development

```bash
npm install
npm test
npm run typecheck
npm run build
```

## License

MIT License — see [LICENSE](./LICENSE).
