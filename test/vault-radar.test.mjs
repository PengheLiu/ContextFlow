import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  tokenizeBilingual,
  parseMarkdownNote,
  buildVaultIndex,
  updateVaultIndex,
  queryVaultRadar,
  formatVaultContextForPrompt,
  buildObsidianOpenUri,
  extractArticleMarkerKey,
  hasNoteArticleMarker,
} from '../src/core/vault-radar.js';

describe('tokenizeBilingual', () => {
  it('strips Markdown syntax, HTML comments, links/images URLs, and code fences while keeping meaningful terms', () => {
    const raw = [
      '<!-- cf:art https://example.com/secret-marker -->',
      '# **Transformer** & `BM25` Guide',
      'Read [Attention Paper](https://arxiv.org/abs/1706.03762) and ![Architecture Diagram](https://cdn.example.com/img.png).',
      '```js',
      'const score = computeBM25(query);',
      '```',
      'Inline data ![pic](data:image/png;base64,AAAA1234==) and [[RAG Notes|检索增强]].',
    ].join('\n');

    const tokens = tokenizeBilingual(raw);
    assert.ok(tokens.includes('transformer'));
    assert.ok(tokens.includes('bm25'));
    assert.ok(tokens.includes('attention'));
    assert.ok(tokens.includes('architecture'));
    assert.ok(tokens.includes('computebm25'));
    assert.ok(tokens.includes('检索'));
    assert.ok(tokens.includes('增强'));

    // URLs, comments, and EN stopwords must be excluded
    assert.ok(!tokens.includes('https'));
    assert.ok(!tokens.includes('arxiv'));
    assert.ok(!tokens.includes('secret'));
    assert.ok(!tokens.includes('and'));
    assert.ok(!tokens.includes('the'));
    assert.ok(!tokens.includes('base64'));
  });

  it('handles Chinese bigrams, 1-char CJK unigrams, and filters common ZH/EN stopwords', () => {
    // Pure ZH stopwords should produce zero tokens
    assert.deepEqual(tokenizeBilingual('的 了 在 是 和 与 中 对 为 有'), []);
    assert.deepEqual(tokenizeBilingual('the and for with is on at to of'), []);

    // Single meaningful CJK char is kept as unigram
    const single = tokenizeBilingual('图 与 树');
    assert.ok(single.includes('图'));
    assert.ok(single.includes('树'));
    assert.ok(!single.includes('与'));

    // Multi-char CJK emits bigrams while keeping real compounds like 中文 / 对话
    const zh = tokenizeBilingual('中文对话系统中的强化学习注意力机制');
    assert.ok(zh.includes('中文'));
    assert.ok(zh.includes('对话'));
    assert.ok(zh.includes('强化'));
    assert.ok(zh.includes('学习'));
    assert.ok(zh.includes('注意'));
    assert.ok(zh.includes('机制'));
    assert.ok(!zh.includes('的'));
    assert.ok(!zh.includes('中的'));
  });

  it('safely handles JS prototype property names without crashing or polluting objects', () => {
    const notes = [
      parseMarkdownNote('proto.md', '# Constructor Prototype\n\ntoString valueOf hasOwnProperty constructor __proto__ bm25'),
      parseMarkdownNote('other.md', '# Other Note\n\ncompletely different topic about gardening'),
    ];
    const index = buildVaultIndex(notes);
    const hits = queryVaultRadar(index, {
      title: 'Constructor Prototype toString bm25',
      text: 'Checking hasOwnProperty and valueOf behavior',
      minScore: 0.5,
    });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].path, 'proto.md');
    assert.ok(Number.isFinite(hits[0].score));
  });
});

describe('parseMarkdownNote', () => {
  it('parses YAML frontmatter, inline tags, headings, cf:art / cf:article markers, and derives title cleanly', () => {
    const md = [
      '---',
      'title: "GRPO vs PPO Notes"',
      'url: "https://arxiv.org/abs/2402.03300"',
      'tags:',
      '  - rl',
      '  - deepseek',
      '---',
      '',
      '# Ignored Secondary Title',
      '<!-- cf:art arxiv:2402.03300 -->',
      '<!-- cf:source -->',
      '> 来源：<https://arxiv.org/abs/2402.03300>',
      '',
      '## Core Advantage',
      'Group Relative Policy Optimization removes the value network #alignment.',
    ].join('\n');

    const note = parseMarkdownNote('papers/grpo.md', md, { mtimeMs: 1710000000000 });
    assert.equal(note.path, 'papers/grpo.md');
    assert.equal(note.title, 'GRPO vs PPO Notes');
    assert.equal(note.url, 'https://arxiv.org/abs/2402.03300');
    assert.equal(note.cfUrlKey, 'arxiv:2402.03300');
    assert.deepEqual(note.tags.sort(), ['alignment', 'deepseek', 'rl']);
    assert.ok(note.headings.includes('Core Advantage'));
    assert.equal(note.updatedAt, 1710000000000);
    assert.ok(!note.body.includes('cf:art'));

    // Also supports <!-- cf:article ... --> variant
    const alt = parseMarkdownNote('alt.md', '# Heading Title\n<!-- cf:article https://blog.example.com/p1 -->\nBody text');
    assert.equal(alt.title, 'Heading Title');
    assert.equal(alt.cfUrlKey, 'https://blog.example.com/p1');
    assert.equal(extractArticleMarkerKey('<!-- cf:article urlKey="https://a.test/x" -->'), 'https://a.test/x');
    assert.equal(hasNoteArticleMarker('<!-- cf:article https://a.test/x -->', 'https://a.test/x/'), true);

    // Filename stem fallback when neither frontmatter title nor H1 exists
    const stemOnly = parseMarkdownNote('reading/My Plain Note.md', 'Just a body paragraph without heading.');
    assert.equal(stemOnly.title, 'My Plain Note');
  });
});

describe('BM25 ranking, snippets, D5 Anti-Self-Reference Guard & Obsidian URI', () => {
  const sampleNotes = [
    parseMarkdownNote(
      'notes/rag-bm25.md',
      [
        '---',
        'title: 混合检索与 BM25 稀疏向量对比',
        'tags: [rag, bm25, 检索]',
        '---',
        '# 混合检索与 BM25 稀疏向量对比',
        '在本地知识库中，离线 BM25 算法结合中英双语分词能够在零网络开销下毫秒级召回相关旧笔记。',
        '相比稠密向量嵌入模型，BM25 对专有名词与精确术语匹配更稳定，且不需要下载数百兆模型权重。',
      ].join('\n'),
      { mtimeMs: 1700000000001 },
    ),
    parseMarkdownNote(
      'notes/vector-db.md',
      [
        '---',
        'title: Vector Databases Overview',
        'tags: [embeddings, hnsw]',
        '---',
        'Approximate nearest neighbor search uses HNSW graphs for dense embeddings and occasional bm25 hybrid reranking.',
      ].join('\n'),
      { mtimeMs: 1700000000002 },
    ),
    parseMarkdownNote(
      'notes/cooking.md',
      [
        '---',
        'title: 周末法式吐司食谱',
        'tags: [cooking, breakfast]',
        '---',
        '鸡蛋、牛奶、肉桂粉与厚切吐司小火煎至两面金黄，配枫糖浆与蓝莓。',
      ].join('\n'),
      { mtimeMs: 1700000000003 },
    ),
    parseMarkdownNote(
      'synced/current-article-marker.md',
      [
        '---',
        'url: "https://example.com/bm25-guide?utm_source=twitter"',
        'tags: [reading, contextflow]',
        '---',
        '# Offline BM25 Bilingual Search Guide',
        '<!-- cf:art https://example.com/bm25-guide -->',
        'Exact copy of the current article about offline BM25 bilingual search and local knowledge base resonance.',
      ].join('\n'),
      { mtimeMs: 1700000000004 },
    ),
    parseMarkdownNote(
      'synced/current-article-source.md',
      [
        '---',
        'title: Saved Clip by Frontmatter Source',
        'source: "https://arxiv.org/abs/2402.03300"',
        '---',
        'GRPO group relative policy optimization deepseek math reinforcement learning offline BM25 bilingual.',
      ].join('\n'),
      { mtimeMs: 1700000000005 },
    ),
  ];

  it('ranks title/tag boosted notes accurately, generates ~220-char snippets, and encodes obsidian://open URI', () => {
    const index = buildVaultIndex(sampleNotes);
    const matches = queryVaultRadar(index, {
      title: '本地知识库离线 BM25 混合检索指南',
      text: '如何在浏览器中实现离线 BM25 中英双语分词，召回相关旧笔记而不需要稠密向量模型。',
      vaultName: 'My Second Brain',
      limit: 5,
      minScore: 1.2,
    });

    assert.ok(matches.length >= 1);
    assert.equal(matches[0].path, 'notes/rag-bm25.md');
    assert.ok(matches[0].score > (matches[1]?.score ?? 0));
    assert.ok(!matches.some((m) => m.path === 'notes/cooking.md'));
    assert.ok(matches[0].snippet.length > 10 && matches[0].snippet.length <= 240);
    assert.ok(matches[0].matchedTerms.includes('bm25'));
    assert.equal(
      matches[0].obsidianUri,
      'obsidian://open?vault=My%20Second%20Brain&file=notes%2Frag-bm25',
    );
  });

  it('enforces D5 Anti-Self-Reference Guard by urlKey, cf:art marker, and normalized frontmatter url/source', () => {
    const index = buildVaultIndex(sampleNotes);

    // 1. Exclude via urlKey + utm-normalized URL
    const hits1 = queryVaultRadar(index, {
      title: 'Offline BM25 Bilingual Search Guide',
      url: 'https://example.com/bm25-guide/#section-1',
      urlKey: 'https://example.com/bm25-guide',
      text: 'offline BM25 bilingual search local knowledge base resonance',
      minScore: 0.5,
    });
    assert.ok(!hits1.some((h) => h.path === 'synced/current-article-marker.md'), 'must exclude own synced note by urlKey/url');
    assert.ok(hits1.some((h) => h.path === 'notes/rag-bm25.md'), 'must still surface genuinely related notes');

    // 2. Exclude via arXiv URL normalization (html vs abs frontmatter source)
    const hits2 = queryVaultRadar(index, {
      title: 'DeepSeekMath GRPO',
      url: 'https://arxiv.org/html/2402.03300v1',
      urlKey: 'arxiv:2402.03300',
      text: 'GRPO group relative policy optimization deepseek math reinforcement learning',
      minScore: 0.5,
    });
    assert.ok(!hits2.some((h) => h.path === 'synced/current-article-source.md'), 'must exclude own arXiv note across abs/html variants');

    // 3. Exclude across http vs https scheme redirect
    const hits3 = queryVaultRadar(index, {
      title: 'Offline BM25 Bilingual Search Guide',
      url: 'http://example.com/bm25-guide',
      text: 'offline BM25 bilingual search local knowledge base resonance',
      minScore: 0.5,
    });
    assert.ok(!hits3.some((h) => h.path === 'synced/current-article-marker.md'), 'must exclude own note across http/https redirect');
  });

  it('encodes obsidian://open URIs safely with CJK paths and omits URI when vaultName is blank', () => {
    assert.equal(
      buildObsidianOpenUri({ vaultName: '知识库 2026', path: '论文笔记/注意力机制.md' }),
      'obsidian://open?vault=%E7%9F%A5%E8%AF%86%E5%BA%93%202026&file=%E8%AE%BA%E6%96%87%E7%AC%94%E8%AE%B0%2F%E6%B3%A8%E6%84%8F%E5%8A%9B%E6%9C%BA%E5%88%B6',
    );
    assert.equal(buildObsidianOpenUri({ vaultName: '', path: 'a.md' }), '');
  });
});

describe('updateVaultIndex (incremental upsert & removal)', () => {
  it('produces identical stats to full rebuild without mutating previous index', () => {
    const n1 = parseMarkdownNote('a.md', '# Graph Theory\n\nDijkstra shortest path algorithm in weighted graphs.');
    const n2 = parseMarkdownNote('b.md', '# Quantum Computing\n\nQubit superposition and entanglement gates.');
    const n3 = parseMarkdownNote('c.md', '# Distributed Consensus\n\nRaft leader election and log replication.');

    const prev = buildVaultIndex([n1, n2]);
    const prevSnapshot = JSON.stringify(prev);

    const n2Updated = parseMarkdownNote('b.md', '# Quantum Error Correction\n\nSurface codes protect logical qubits.');
    const inc = updateVaultIndex(prev, {
      upserted: [n2Updated, n3],
      removedPaths: ['a.md'],
    });
    const rebuilt = buildVaultIndex([n2Updated, n3]);

    // prevIndex must remain unmutated
    assert.equal(JSON.stringify(prev), prevSnapshot);

    assert.equal(inc.docCount, rebuilt.docCount);
    assert.ok(Math.abs(inc.avgdl - rebuilt.avgdl) < 1e-9);
    assert.deepEqual(inc.df, rebuilt.df);
    assert.deepEqual(Object.keys(inc.docs).sort(), ['b.md', 'c.md']);
    assert.equal(inc.df.dijkstra, undefined, 'removed doc terms must be evicted from df');

    const hits = queryVaultRadar(inc, { title: 'Surface codes logical qubits', minScore: 0.5 });
    assert.equal(hits[0].path, 'b.md');
  });
});

describe('formatVaultContextForPrompt', () => {
  it('formats ZH and EN prompts with [[Title]] citations and strictly obeys maxChars', () => {
    const matches = [
      { title: '注意力机制笔记', path: 'ai/attention.md', snippet: '多头自注意力通过并行子空间捕获长距离依赖关系。'.repeat(6) },
      { title: 'FlashAttention', path: 'ai/flash.md', snippet: 'IO-aware exact attention tiling reduces HBM reads dramatically.'.repeat(6) },
      { title: 'KV Cache 优化', path: 'ai/kv.md', snippet: 'Grouped-Query Attention lowers memory bandwidth during decoding.'.repeat(6) },
    ];

    assert.equal(formatVaultContextForPrompt([]), '');

    const zh = formatVaultContextForPrompt(matches, { locale: 'zh', maxChars: 3200 });
    assert.ok(zh.includes('[[注意力机制笔记]]'));
    assert.ok(zh.includes('[[FlashAttention]]'));
    assert.ok(zh.includes('[[KV Cache 优化]]'));

    const en = formatVaultContextForPrompt(matches, { locale: 'en', maxChars: 3200 });
    assert.ok(en.includes('Related notes from the user\'s local vault'));
    assert.ok(en.includes('[[FlashAttention]]'));

    const tight = formatVaultContextForPrompt(matches, { locale: 'en', maxChars: 220 });
    assert.ok(tight.length <= 220, `expected <= 220 chars, got ${tight.length}`);
    assert.ok(tight.includes('[[注意力机制笔记]]'));
  });
});

describe('Performance benchmark (1,000 realistic bilingual Markdown notes)', () => {
  it('indexes 1,000 notes in under 1,500ms and queries in milliseconds', () => {
    const topics = [
      ['Transformer 架构', 'attention positional encoding multi-head transformer layer normalization residual'],
      ['强化学习算法', 'reinforcement learning policy gradient reward shaping PPO GRPO advantage'],
      ['分布式存储系统', 'distributed consensus raft paxos replication quorum write-ahead log compaction'],
      ['浏览器扩展架构', 'chrome extension service worker offscreen document indexeddb file system access'],
      ['知识管理方法论', 'evergreen notes zettelkasten spaced repetition bi-directional linking obsidian'],
    ];

    const notes = [];
    for (let i = 0; i < 1000; i++) {
      const [zhTopic, enWords] = topics[i % topics.length];
      const content = [
        '---',
        `title: "${zhTopic} 笔记 #${i}"`,
        `tags: [topic-${i % 20}, reading]`,
        '---',
        `# ${zhTopic} 笔记 #${i}`,
        `这是第 ${i} 篇关于${zhTopic}的深度精读笔记。核心讨论涵盖 ${enWords} 以及工程实践中的权衡与取舍。`,
        `在长周期研究过程中，把跨文章的观点串联起来能够发现隐含假设与反例，避免信息孤岛。`,
        `Benchmarks on dataset_${i % 50} show latency improvements and memory reduction under realistic workloads.`,
      ].join('\n');
      notes.push(parseMarkdownNote(`vault/folder-${i % 10}/note-${i}.md`, content, { mtimeMs: 1700000000000 + i }));
    }

    const t0 = performance.now();
    const index = buildVaultIndex(notes);
    const indexMs = performance.now() - t0;

    const q0 = performance.now();
    const hits = queryVaultRadar(index, {
      title: 'Chrome Extension Offscreen File System Access Vault Sync',
      text: '在浏览器扩展架构中使用 offscreen document 和 IndexedDB 实现本地文件同步与知识管理',
      vaultName: 'ResearchVault',
      limit: 5,
    });
    const queryMs = performance.now() - q0;

    assert.equal(index.docCount, 1000);
    assert.ok(hits.length === 5);
    assert.ok(indexMs < 1500, `Expected indexing 1,000 notes in <1,500ms, took ${indexMs.toFixed(1)}ms`);
    assert.ok(queryMs < 250, `Expected query over 1,000 notes in <250ms, took ${queryMs.toFixed(1)}ms`);
    console.log(`  [bench] 1,000 notes indexed in ${indexMs.toFixed(1)}ms, queried in ${queryMs.toFixed(2)}ms`);
  });
});
