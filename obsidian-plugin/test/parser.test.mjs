import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildTextFragmentUrl,
  formatFlashbackMarkdown,
  getLocalDateKey,
  parseContextFlowMarkdown,
  pickDailyFlashbacks,
  sanitizeHttpUrl,
} from "../src/parser.ts";

const ZH_SYNCED_NOTE = `---
url: "https://example.com/posts/active-reading"
first_read: 2026-12-18
tags: [reading, contextflow]
---

# 让过去的理解，参与此刻的阅读
<!-- cf:art https://example.com/posts/active-reading -->

<!-- cf:source -->
> 来源：<https://example.com/posts/active-reading>

## 速览
<!-- cf:cat summary -->

<!-- cf:sum:1 -->
- 本文讨论如何把零散网页高亮转化为能与已有知识对话的长期笔记。

## 批注
<!-- cf:cat comments -->

<!-- cf:h1 -->
- > 高亮保存原文，批注记录理由，而持续积累的个人笔记让这些片段不再孤立。

<!-- cf:c1 -->
- 💬 关键不在于画了多少线，而在于写下为什么认同或怀疑。

<!-- cf:h2 -->
- > 阅读的价值不止在于获取新的信息，更在于把新的判断与已有知识联系起来。

<!-- cf:pending -->
- ⚠ 离线待处理

## 解释
<!-- cf:cat explain -->

<!-- cf:ex:1 -->
- **❓ 对照我的笔记**

  > 与其把整篇文章复制进笔记，不如挑选一段关键论述，写清楚它回答了什么问题、与以前的认识有什么不同，以及哪些地方还需要验证。

  与《收藏者谬误》高度一致，强调只摘取关键论述并写清分歧。

  **我的补充**

  以后读论文优先记录反例和待验证假设。

## 翻译
<!-- cf:cat translate -->

<!-- cf:tr:1 -->
- > Reading without reflection is like eating without digesting.

  学而不思则罔，只读不思考就像吃东西不消化。

## 我在 Obsidian 里手写的总结
这篇的核心是联系旧知识，和 [[卡片盒笔记法]] 呼应。
`;

const EN_ARTICLE_MARKER_NOTE = `---
source: "https://blog.example.org/local-first-notes?ref=rss#intro"
first_read: 2026-12-20
tags:
  - reading
  - contextflow
---

# Local-First Reading Workflows
<!-- cf:article key="local-first-2026" url="https://blog.example.org/local-first-notes" first_read="2026-12-20" -->

## Highlights

- > Plain Markdown files remain readable decades after any SaaS highlighter disappears.

## Annotations

- > Highlights preserve context, while margin notes preserve the exact question you were wrestling with when you read the passage for the first time.

- 💬 This is why margin notes age much better than bare highlights when revisiting a note months later.

## Explanations

- **❓ Explain simply**

  > Local-first software keeps your canonical data on your own disk while still enabling fast search and review.

  Your notes stay as regular files you own, rather than locked behind a subscription server.

## Summaries

- A practical argument for pairing browser-side highlighting with plain-text knowledge vaults.

## Translations

- > 慢即是快。

  Slow is smooth, and smooth is fast.
`;

const DIRECT_EXPORT_NOTE = `# Minimal Direct Export

> Source: <https://docs.example.net/guide>

## Annotations

- > Selecting a single claim beats clipping an entire article.

- 💬 Keep excerpts atomic.

---

*Captured with [ContextFlow](https://pengheliu.github.io/ContextFlow/en/) — Local-First Web Notes*
`;

const DAILY_INDEX_NOTE = `---
date: 2026-12-18
tags: [reading, contextflow]
---

# 2026-12-18 阅读记录

- [[让过去的理解，参与此刻的阅读]] <!-- cf:idx https://example.com/posts/active-reading -->
`;

describe("sanitizeHttpUrl", () => {
  it("accepts http and https URLs and unwraps angle brackets", () => {
    assert.equal(
      sanitizeHttpUrl("<https://example.com/path?a=1#frag>"),
      "https://example.com/path?a=1#frag",
    );
    assert.equal(
      sanitizeHttpUrl("http://127.0.0.1:17419/demo.html"),
      "http://127.0.0.1:17419/demo.html",
    );
  });

  it("rejects dangerous schemes and malformed strings", () => {
    assert.equal(sanitizeHttpUrl("javascript:alert(1)"), "");
    assert.equal(sanitizeHttpUrl("JAVASCRIPT:void(0)"), "");
    assert.equal(sanitizeHttpUrl("data:text/html,<script>alert(1)</script>"), "");
    assert.equal(sanitizeHttpUrl("vbscript:msgbox(1)"), "");
    assert.equal(sanitizeHttpUrl("file:///etc/passwd"), "");
    assert.equal(sanitizeHttpUrl("obsidian://open?vault=test"), "");
    assert.equal(sanitizeHttpUrl("/relative/path"), "");
    assert.equal(sanitizeHttpUrl("not a url"), "");
    assert.equal(sanitizeHttpUrl(""), "");
  });
});

describe("buildTextFragmentUrl", () => {
  it("builds a single-term text fragment for short quotes and strips existing hash", () => {
    const url = buildTextFragmentUrl(
      "https://example.com/post#existing-anchor",
      "Highlights preserve context.",
    );
    assert.equal(
      url,
      "https://example.com/post#:~:text=Highlights%20preserve%20context.",
    );
  });

  it("percent-encodes hyphens per Text Fragment specification", () => {
    const url = buildTextFragmentUrl(
      "https://example.com/post",
      "Local-first tools endure.",
    );
    assert.equal(
      url,
      "https://example.com/post#:~:text=Local%2Dfirst%20tools%20endure.",
    );
  });

  it("caps long English quotes into start,end Text Fragment ranges", () => {
    const longQuote =
      "Highlights preserve context, while margin notes preserve the exact question you were wrestling with when you read the passage for the first time in your browser.";
    const url = buildTextFragmentUrl("https://example.com/essay", longQuote);
    assert.ok(url.startsWith("https://example.com/essay#:~:text="));
    const fragment = url.split("#:~:text=")[1];
    const parts = fragment.split(",");
    assert.equal(parts.length, 2, "expected start,end range fragment");
    assert.ok(decodeURIComponent(parts[0]).startsWith("Highlights preserve context"));
    assert.ok(decodeURIComponent(parts[1]).endsWith("in your browser."));
    assert.ok(fragment.length < 220, "fragment should stay compact");
  });

  it("caps long CJK quotes cleanly into start,end Text Fragment ranges", () => {
    const longZh =
      "与其把整篇文章复制进笔记，不如挑选一段关键论述，写清楚它回答了什么问题、与以前的认识有什么不同，以及哪些地方还需要验证。";
    const url = buildTextFragmentUrl("https://example.com/zh", longZh);
    const fragment = url.split("#:~:text=")[1];
    const parts = fragment.split(",");
    assert.equal(parts.length, 2);
    assert.equal(
      decodeURIComponent(parts[0]),
      "与其把整篇文章复制进笔记，不如挑选一",
    );
    assert.equal(
      decodeURIComponent(parts[1]),
      "有什么不同，以及哪些地方还需要验证。",
    );
  });

  it("returns clean article URL when quote is empty and rejects unsafe URLs", () => {
    assert.equal(
      buildTextFragmentUrl("https://example.com/page#top", ""),
      "https://example.com/page",
    );
    assert.equal(
      buildTextFragmentUrl("javascript:alert(1)", "Safe quote"),
      "",
    );
    assert.equal(
      buildTextFragmentUrl("data:text/html,hi", "Safe quote"),
      "",
    );
  });
});

describe("parseContextFlowMarkdown", () => {
  it("parses ZH ContextFlow synced Markdown, pairs comments with highlights, ignores pending placeholders and user sections", () => {
    const parsed = parseContextFlowMarkdown(ZH_SYNCED_NOTE, {
      path: "ContextFlow/active-reading.md",
      updatedAt: 1700000000000,
    });

    assert.ok(parsed);
    assert.equal(parsed.path, "ContextFlow/active-reading.md");
    assert.equal(parsed.title, "让过去的理解，参与此刻的阅读");
    assert.equal(parsed.sourceUrl, "https://example.com/posts/active-reading");
    assert.equal(parsed.urlKey, "https://example.com/posts/active-reading");
    assert.equal(parsed.firstReadDate, "2026-12-18");
    assert.equal(parsed.updatedAt, 1700000000000);

    // 1 summary + 1 paired annotation + 1 standalone highlight + 1 explanation + 1 translation = 5 items
    assert.equal(parsed.items.length, 5);

    const [summary, annotation, highlight, explanation, translation] = parsed.items;
    assert.equal(summary.kind, "summary");
    assert.match(summary.answer, /零散网页高亮/);

    assert.equal(annotation.kind, "annotation");
    assert.match(annotation.quote, /高亮保存原文/);
    assert.equal(annotation.note, "关键不在于画了多少线，而在于写下为什么认同或怀疑。");
    assert.ok(annotation.textFragmentUrl.includes("#:~:text="));

    assert.equal(highlight.kind, "highlight");
    assert.match(highlight.quote, /阅读的价值不止在于获取新的信息/);
    assert.equal(highlight.note, "");

    assert.equal(explanation.kind, "explanation");
    assert.equal(explanation.question, "对照我的笔记");
    assert.match(explanation.quote, /与其把整篇文章复制进笔记/);
    assert.match(explanation.answer, /《收藏者谬误》/);
    assert.equal(explanation.note, "以后读论文优先记录反例和待验证假设。");
    assert.ok(!explanation.answer.includes("手写的总结"));
    assert.ok(!explanation.note.includes("卡片盒笔记法"));

    assert.equal(translation.kind, "translation");
    assert.match(translation.quote, /Reading without reflection/);
    assert.match(translation.answer, /学而不思则罔/);
  });

  it("parses EN Markdown with cf:article attributes, YAML source:, and all EN headings", () => {
    const parsed = parseContextFlowMarkdown(EN_ARTICLE_MARKER_NOTE, {
      path: "ContextFlow/local-first.md",
    });

    assert.ok(parsed);
    assert.equal(parsed.title, "Local-First Reading Workflows");
    assert.equal(
      parsed.sourceUrl,
      "https://blog.example.org/local-first-notes?ref=rss#intro",
    );
    assert.equal(parsed.urlKey, "local-first-2026");
    assert.equal(parsed.firstReadDate, "2026-12-20");
    assert.equal(parsed.items.length, 5);

    assert.equal(parsed.items[0].kind, "highlight");
    assert.equal(parsed.items[1].kind, "annotation");
    assert.ok(parsed.items[1].quote.includes("Highlights preserve context"));
    assert.ok(parsed.items[1].note.includes("age much better"));
    assert.ok(
      parsed.items[1].textFragmentUrl.startsWith(
        "https://blog.example.org/local-first-notes?ref=rss#:~:text=",
      ),
    );
    assert.equal(parsed.items[2].kind, "explanation");
    assert.equal(parsed.items[2].question, "Explain simply");
    assert.ok(parsed.items[2].quote.includes("Local-first software keeps your canonical data"));
    assert.ok(parsed.items[2].answer.includes("regular files you own"));
    assert.ok(parsed.items[2].textFragmentUrl.includes("#:~:text="));
    assert.equal(parsed.items[3].kind, "summary");
    assert.equal(parsed.items[4].kind, "translation");
  });

  it("parses direct exported notes without frontmatter and strips export attribution", () => {
    const parsed = parseContextFlowMarkdown(DIRECT_EXPORT_NOTE, {
      path: "Inbox/minimal.md",
    });
    assert.ok(parsed);
    assert.equal(parsed.title, "Minimal Direct Export");
    assert.equal(parsed.sourceUrl, "https://docs.example.net/guide");
    assert.equal(parsed.items.length, 1);
    assert.equal(parsed.items[0].kind, "annotation");
    assert.equal(parsed.items[0].note, "Keep excerpts atomic.");
    assert.ok(!parsed.items[0].note.includes("Captured with"));
  });

  it("rejects javascript: source URLs in frontmatter so no unsafe links are produced", () => {
    const malicious = `---
source: "javascript:alert(document.cookie)"
---

# Unsafe Note
<!-- cf:article evil-1 -->

## Highlights

- > Never execute javascript URLs.
`;
    const parsed = parseContextFlowMarkdown(malicious, { path: "evil.md" });
    assert.ok(parsed);
    assert.equal(parsed.sourceUrl, "");
    assert.equal(parsed.items.length, 1);
    assert.equal(parsed.items[0].textFragmentUrl, "");
  });

  it("ignores daily index files, ordinary Obsidian notes, and empty or malformed files", () => {
    assert.equal(parseContextFlowMarkdown(DAILY_INDEX_NOTE, { path: "2026-12-18.md" }), null);
    assert.equal(parseContextFlowMarkdown("", { path: "empty.md" }), null);
    assert.equal(parseContextFlowMarkdown("   \n\n  ", { path: "blank.md" }), null);
    assert.equal(
      parseContextFlowMarkdown("---\nunterminated frontmatter\n# Just a note\n\nHello", {
        path: "broken.md",
      }),
      null,
    );
    assert.equal(
      parseContextFlowMarkdown("# Meeting notes\n\n## Action items\n- Ship v1.0\n", {
        path: "meeting.md",
      }),
      null,
    );
  });

  it("parses nested lists inside AI explanations and multiple comments on one highlight", () => {
    const complex = `---
url: "https://example.com/deep"
first_read: 2026-12-22
---

# Deep Note
<!-- cf:art https://example.com/deep -->

## 批注
<!-- cf:cat comments -->

<!-- cf:h1 -->
- > First passage worth annotating twice.

<!-- cf:c1 -->
- 💬 First margin thought.

<!-- cf:c2 -->
- 💬 Second follow-up thought.

## 解释
<!-- cf:cat explain -->

<!-- cf:ex:1 -->
- **❓ Compare with my notes**

  > First passage worth annotating twice.

  Found two related notes:

  - **Consistent**: Note A supports this framing.
  - **Conflict**: Note B takes the opposite stance.
`;
    const parsed = parseContextFlowMarkdown(complex, { path: "ContextFlow/deep.md" });
    assert.ok(parsed);
    assert.equal(parsed.items.length, 3);
    assert.equal(parsed.items[0].kind, "annotation");
    assert.equal(parsed.items[0].note, "First margin thought.");
    assert.equal(parsed.items[1].kind, "annotation");
    assert.equal(parsed.items[1].quote, "First passage worth annotating twice.");
    assert.equal(parsed.items[1].note, "Second follow-up thought.");
    assert.equal(parsed.items[2].kind, "explanation");
    assert.match(parsed.items[2].answer, /Consistent/);
    assert.match(parsed.items[2].answer, /Conflict/);
  });

  it("supports plain blockquote sections without list bullets", () => {
    const plain = `---
source: https://example.com/plain
---

# Plain Highlights

## Highlights

> A plain Markdown quote without list markers.

A handwritten reflection right underneath it.
`;
    const parsed = parseContextFlowMarkdown(plain, { path: "plain.md" });
    assert.ok(parsed);
    assert.equal(parsed.items.length, 1);
    assert.equal(parsed.items[0].kind, "annotation");
    assert.equal(parsed.items[0].quote, "A plain Markdown quote without list markers.");
    assert.equal(parsed.items[0].note, "A handwritten reflection right underneath it.");
  });
});

describe("pickDailyFlashbacks", () => {
  const sampleArticles = Array.from({ length: 6 }, (_, index) => {
    const n = index + 1;
    const md = `---
source: "https://example.com/article-${n}"
first_read: 2026-12-0${n}
---

# Sample Article ${n}
<!-- cf:article art-${n} -->

## Highlights

- > Bare highlight number ${n} from sample article ${n}.

## Annotations

- > Key thesis number ${n} explaining how notes compound over time.

- 💬 Personal margin note number ${n} connecting this thesis to prior reading.

## Explanations

- **❓ Why does thesis ${n} matter?**

  > Detailed passage ${n} worth revisiting later.

  AI explanation ${n} summarizing the argument and counterexamples.
`;
    const parsed = parseContextFlowMarkdown(md, { path: `ContextFlow/article-${n}.md` });
    assert.ok(parsed);
    return parsed;
  });

  it("is deterministic for the same calendar day regardless of input order", () => {
    const first = pickDailyFlashbacks(sampleArticles, {
      count: 3,
      dateKey: "2026-12-28",
    });
    const second = pickDailyFlashbacks([...sampleArticles].reverse(), {
      count: 3,
      dateKey: "2026-12-28",
    });

    assert.equal(first.length, 3);
    assert.deepEqual(
      first.map((f) => `${f.articlePath}#${f.item.id}`),
      second.map((f) => `${f.articlePath}#${f.item.id}`),
    );
  });

  it("rotates selections across different dates", () => {
    const uniqueSelections = new Set();
    for (let day = 1; day <= 12; day++) {
      const dateKey = `2026-12-${String(day).padStart(2, "0")}`;
      const picked = pickDailyFlashbacks(sampleArticles, { count: 3, dateKey });
      uniqueSelections.add(picked.map((f) => `${f.articlePath}#${f.item.id}`).join("|"));
    }
    assert.ok(
      uniqueSelections.size >= 4,
      `expected daily rotation across dates, got only ${uniqueSelections.size} distinct sets`,
    );
  });

  it("prioritizes margin notes and AI explanations over bare highlights and diversifies across articles", () => {
    const picked = pickDailyFlashbacks(sampleArticles, {
      count: 3,
      dateKey: "2026-12-28",
    });
    assert.equal(picked.length, 3);

    const distinctArticles = new Set(picked.map((f) => f.articlePath));
    assert.equal(distinctArticles.size, 3, "should pick from 3 distinct articles when available");

    for (const flashback of picked) {
      assert.ok(
        flashback.item.note.length > 0 || flashback.item.kind === "explanation",
        `expected high-signal annotation/explanation, got ${flashback.item.kind}`,
      );
    }
  });

  it("handles empty inputs, zero count, and fills multiple items from a single article", () => {
    assert.deepEqual(pickDailyFlashbacks([], { count: 3, dateKey: "2026-12-28" }), []);
    assert.deepEqual(
      pickDailyFlashbacks(sampleArticles, { count: 0, dateKey: "2026-12-28" }),
      [],
    );
    const singleArticlePicks = pickDailyFlashbacks([sampleArticles[0]], {
      count: 3,
      dateKey: "2026-12-28",
    });
    assert.equal(singleArticlePicks.length, 3);
  });
});

describe("formatFlashbackMarkdown & getLocalDateKey", () => {
  it("formats a clean Obsidian callout with wikilink and safe jump-back link", () => {
    const article = parseContextFlowMarkdown(EN_ARTICLE_MARKER_NOTE, {
      path: "ContextFlow/local-first.md",
    });
    assert.ok(article);
    const flashbacks = pickDailyFlashbacks([article], {
      count: 1,
      dateKey: "2026-12-28",
    });
    assert.equal(flashbacks.length, 1);

    const md = formatFlashbackMarkdown(flashbacks[0]);
    assert.match(md, /^> \[!quote\] Reading flashback — \[\[local-first\|Local-First Reading Workflows\]\]/);
    assert.match(md, /\[Jump to web passage\]\(https:\/\/blog\.example\.org\/local-first-notes\?ref=rss#:~:text=/);
  });

  it("formats local YYYY-MM-DD date keys", () => {
    const dateKey = getLocalDateKey(new Date(2026, 11, 28, 23, 30, 0));
    assert.equal(dateKey, "2026-12-28");
  });
});
