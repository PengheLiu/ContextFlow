// ContextFlow Vault Radar — 零依赖纯 JS 离线中英双语 BM25 本地知识库共鸣引擎。
//
// 设计原则：
// 1. 零外部依赖、零网络请求，可直接在 Chrome Offscreen / Service Worker / Node 中运行。
// 2. 双语（中/英）词法切分：英文小写词 + 停用词过滤；中文二元字组（bigram）+ 孤立单字（过滤常见虚词）。
// 3. 标题 / 标题行 / 标签 2.5x 权重加成，结合 Lucene 非负 BM25 IDF（小笔记库也不出现负分）。
// 4. D5 防自引用守卫：通过 cfUrlKey（<!-- cf:art / cf:article -->）及归一化 frontmatter url/source
//    精准排除当前文章自身的同步笔记，避免误共鸣。
// 5. 索引结构 100% 纯对象可序列化，直接存入 IndexedDB 或经消息传递，且防原型键污染。

import { hasArticleMarker as hasCoreArticleMarker } from './markdown-sync.js';
import { urlKey as canonicalUrlKey } from './urlkey.js';

const TITLE_BOOST = 2.5;
const BM25_K1 = 1.5;
const BM25_B = 0.75;
const MAX_BODY_PREVIEW_CHARS = 16000;
const MAX_QUERY_TEXT_CHARS = 6000;
const MAX_QUERY_TERMS = 72;

const EN_STOPWORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are',
  'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but',
  'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for',
  'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself',
  'him', 'himself', 'his', 'how', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just',
  'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once',
  'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same', 'she',
  'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves',
  'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too', 'under', 'until',
  'up', 'us', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who',
  'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours', 'yourself', 'yourselves',
  'also', 'get', 'got', 'like', 'make', 'may', 'might', 'must', 'need', 'one', 'two', 'use',
  'used', 'using', 'via', 'well', 'within', 'without', 'etc', 'http', 'https', 'www', 'com',
  'org', 'net', 'html', 'htm', 'md', 'pdf',
]);

// 中文单字停用词（含要求过滤的 的/了/在/是/和/与/中/对/为/有 及高频虚词）
const ZH_STOP_CHARS = new Set([
  ...'的了在是和与中对为有也就都而及着把被让给从向到之以于但并或等很更最又再还已将这那其个每各某吗呢吧啊呀哦哪谁么',
]);

// 强语法粘连助词：极少与相邻实词构成有检索意义的 bigram（白名单除外）
const ZH_GLUE_CHARS = new Set([...'的了着吗呢吧啊呀哦']);
const ZH_GLUE_ALLOWLIST = new Set(['目的', '的确', '了解', '标的', '有的', '明了', '执着', '穿着', '着手', '沉着']);

const ZH_STOP_BIGRAMS = new Set([
  '一个', '一些', '一种', '一般', '一直', '一起', '这个', '那个', '这些', '那些', '这里', '那里',
  '可以', '可能', '已经', '因为', '所以', '如果', '但是', '而且', '或者', '以及', '通过', '进行',
  '使用', '不是', '没有', '我们', '他们', '她们', '它们', '自己', '什么', '怎么', '如何', '就是',
  '还是', '只是', '都是', '也是', '但是', '不过', '虽然', '然后', '因此', '同时', '关于', '对于',
  '作为', '成为', '需要', '应该', '能够', '可以', '比如', '例如', '其实', '非常', '比较', '主要',
  '相关', '不同', '目前', '现在', '之后', '之前', '时候', '方面', '问题', '内容', '文章', '来源',
]);

const hasOwn = (obj, key) => obj != null && Object.prototype.hasOwnProperty.call(obj, key);
const isSafeKey = (key) => typeof key === 'string' && key.length > 0 && key !== '__proto__' && key !== 'constructor' && key !== 'prototype';

function safeGet(obj, key, fallback = 0) {
  return hasOwn(obj, key) ? obj[key] : fallback;
}

function isCjkCode(code) {
  return (code >= 0x4E00 && code <= 0x9FFF)
    || (code >= 0x3400 && code <= 0x4DBF)
    || (code >= 0xF900 && code <= 0xFAFF);
}

function isAsciiLetter(code) {
  return (code >= 0x61 && code <= 0x7A) || (code >= 0x41 && code <= 0x5A);
}

function isAsciiDigit(code) {
  return code >= 0x30 && code <= 0x39;
}

/** 清理 Markdown 语法、HTML 注释、链接 URL 与内嵌资源地址，保留可读文本。 */
function stripMarkdownNoise(raw) {
  return String(raw || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // 图片与链接保留说明文字，剥离 URL / data URI / asset 令牌
    .replace(/!\[([^\]\r\n]*)\]\([^)\r\n]*\)/g, ' $1 ')
    .replace(/\[([^\]\r\n]+)\]\([^)\r\n]*\)/g, ' $1 ')
    // Obsidian 双链 [[Target|Alias]] -> Target Alias
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, ' $1 $2 ')
    .replace(/\[\[([^\]]+)\]\]/g, ' $1 ')
    // 剥离裸露 URL、自定义协议与 data URI
    .replace(/(?:https?|obsidian|contextflow-asset|mailto):\/\/[^\s<>)"']+/gi, ' ')
    .replace(/contextflow-asset:[a-f0-9]{16,}/gi, ' ')
    .replace(/data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+/gi, ' ')
    // 剥离代码围栏标记与行内反引号（保留其中的技术标识符）
    .replace(/^```[a-z0-9_+-]*\s*$/gim, ' ')
    .replace(/`+/g, ' ')
    // 剥离 HTML 标签与 Markdown 标点修饰符
    .replace(/<[^>]+>/g, ' ')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*>[ \t]?/gm, '')
    .replace(/[*_~|]+/g, ' ');
}

/**
 * 中英双语分词：
 * - 英文/拉丁词：小写化、长度 >= 2、至少含 1 个字母、过滤常见英文停用词。
 * - 中文 CJK 片段：长度 1 且非停用字时输出单字；长度 >= 2 输出二元字组（bigram），
 *   过滤纯停用字组合、高频虚词 bigram 与非白名单粘连助词 bigram。
 */
export function tokenizeBilingual(text) {
  const cleaned = stripMarkdownNoise(text);
  const tokens = [];
  const len = cleaned.length;
  let i = 0;

  while (i < len) {
    const code = cleaned.charCodeAt(i);

    if (isCjkCode(code)) {
      const start = i;
      i++;
      while (i < len && isCjkCode(cleaned.charCodeAt(i))) i++;
      const runLen = i - start;
      if (runLen === 1) {
        const ch = cleaned[start];
        if (!ZH_STOP_CHARS.has(ch)) tokens.push(ch);
      } else {
        let emittedFromRun = 0;
        for (let j = start; j < i - 1; j++) {
          const c1 = cleaned[j];
          const c2 = cleaned[j + 1];
          const bg = c1 + c2;
          if (ZH_STOP_BIGRAMS.has(bg)) continue;
          if (ZH_STOP_CHARS.has(c1) && ZH_STOP_CHARS.has(c2)) continue;
          if ((ZH_GLUE_CHARS.has(c1) || ZH_GLUE_CHARS.has(c2)) && !ZH_GLUE_ALLOWLIST.has(bg)) continue;
          tokens.push(bg);
          emittedFromRun++;
        }
        // 类似 "的猫"：2 字片段被粘连助词裁掉后，保留非停用实词单字
        if (emittedFromRun === 0 && runLen === 2) {
          const c1 = cleaned[start];
          const c2 = cleaned[start + 1];
          if (!ZH_STOP_CHARS.has(c1)) tokens.push(c1);
          if (!ZH_STOP_CHARS.has(c2)) tokens.push(c2);
        }
      }
      continue;
    }

    if (isAsciiLetter(code) || isAsciiDigit(code)) {
      const start = i;
      let hasLetter = isAsciiLetter(code);
      i++;
      while (i < len) {
        const next = cleaned.charCodeAt(i);
        if (isAsciiLetter(next)) {
          hasLetter = true;
          i++;
        } else if (isAsciiDigit(next)) {
          i++;
        } else {
          break;
        }
      }
      if (hasLetter && (i - start) >= 2) {
        const word = cleaned.slice(start, i).toLowerCase();
        if (!EN_STOPWORDS.has(word) && isSafeKey(word)) {
          tokens.push(word);
        }
      }
      continue;
    }

    i++;
  }

  return tokens;
}

function unquoteYamlScalar(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try { return JSON.parse(s); } catch { /* fall through */ }
    }
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

function parseYamlListInline(raw) {
  const inner = String(raw || '').trim().replace(/^\[/, '').replace(/\]$/, '').trim();
  if (!inner) return [];
  return inner
    .split(',')
    .map((item) => unquoteYamlScalar(item).replace(/^#/, '').trim())
    .filter(Boolean);
}

/** 解析轻量 YAML frontmatter，不引入完整 YAML 解析依赖。 */
function parseFrontmatter(rawText) {
  const normalized = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!normalized.startsWith('---\n') && normalized !== '---') {
    return { frontmatter: {}, body: normalized };
  }
  const endMatch = normalized.slice(4).match(/\n---[ \t]*(?:\n|$)/);
  if (!endMatch) {
    return { frontmatter: {}, body: normalized };
  }
  const yamlBlock = normalized.slice(4, 4 + endMatch.index);
  const body = normalized.slice(4 + endMatch.index + endMatch[0].length);
  const fm = {};
  const lines = yamlBlock.split('\n');
  let activeListKey = '';

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (activeListKey && /^\s*-\s+/.test(rawLine)) {
      const val = unquoteYamlScalar(rawLine.replace(/^\s*-\s+/, '')).replace(/^#/, '').trim();
      if (val) {
        if (!Array.isArray(fm[activeListKey])) fm[activeListKey] = [];
        fm[activeListKey].push(val);
      }
      continue;
    }
    activeListKey = '';

    const kv = rawLine.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1].trim();
    if (!isSafeKey(key)) continue;
    const valRaw = kv[2].trim();

    if (!valRaw) {
      activeListKey = key;
      continue;
    }
    if (valRaw.startsWith('[') && valRaw.endsWith(']')) {
      fm[key] = parseYamlListInline(valRaw);
    } else {
      fm[key] = unquoteYamlScalar(valRaw);
    }
  }

  return { frontmatter: fm, body };
}

function filenameStem(path) {
  const norm = normalizeNotePath(path);
  const base = norm.split('/').pop() || norm;
  return base.replace(/\.md$/i, '').trim();
}

export function normalizeNotePath(path) {
  return String(path || '')
    .replaceAll('\\', '/')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '')
    .trim();
}

/** 归一化 URL 用于防自引用比对（复用 ContextFlow 的 urlKey 规则）。 */
export function normalizeUrlIdentity(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/^arxiv:\d{4}\.\d{4,5}$/i.test(value)) return value.toLowerCase();
  const key = canonicalUrlKey(value);
  if (key && key !== value) return key;
  try {
    const u = new URL(value);
    if (!/^https?:$/.test(u.protocol)) return value.toLowerCase();
    return canonicalUrlKey(u.href);
  } catch {
    return value.replace(/\/+$/, '');
  }
}

/** 兼容识别 `<!-- cf:art <key> -->` 与 `<!-- cf:article <key> -->` 标记。 */
export function extractArticleMarkerKey(text) {
  const src = String(text || '');
  const m = src.match(/<!--\s*cf:art(?:icle)?\s+([^>]+?)\s*-->/i);
  if (!m) return '';
  const inner = m[1].trim();
  const kv = inner.match(/\burlKey\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s]+))/i);
  if (kv) return (kv[1] || kv[2] || kv[3] || '').trim();
  return inner.split(/\s+/)[0] || '';
}

/** 兼容 ContextFlow `hasArticleMarker` 与 `<!-- cf:article ... -->` 变体。 */
export function hasNoteArticleMarker(text, targetUrlKey) {
  if (!targetUrlKey) return false;
  if (hasCoreArticleMarker(text, targetUrlKey)) return true;
  const extracted = extractArticleMarkerKey(text);
  if (!extracted) return false;
  return extracted === targetUrlKey || normalizeUrlIdentity(extracted) === normalizeUrlIdentity(targetUrlKey);
}

/**
 * 解析单篇 Markdown 笔记，提取元数据、标题、标签、headings 与干净正文。
 */
export function parseMarkdownNote(path, content, { mtimeMs = 0 } = {}) {
  const normPath = normalizeNotePath(path);
  const raw = String(content || '');
  const { frontmatter, body: rawBody } = parseFrontmatter(raw);

  // 提取 cf:art / cf:article 标记与 frontmatter urlKey
  const markerUrlKey = extractArticleMarkerKey(rawBody) || extractArticleMarkerKey(raw);
  const fmUrlKey = String(frontmatter.urlKey || frontmatter.url_key || frontmatter.cf_url_key || '').trim();
  const cfUrlKey = markerUrlKey || fmUrlKey;

  // 提取来源 URL（frontmatter url/source -> ContextFlow 来源行）
  let sourceLineUrl = '';
  const srcMatch = rawBody.match(/^>\s*(?:来源|Source)[：:]\s*<(https?:\/\/[^>\s]+)>/im);
  if (srcMatch) sourceLineUrl = srcMatch[1].trim();

  const url = String(frontmatter.url || frontmatter.source || frontmatter.source_url || frontmatter.sourceUrl || sourceLineUrl || '').trim();
  const source = String(frontmatter.source || frontmatter.url || sourceLineUrl || '').trim();

  // 提取标题行（跳过围栏代码块）
  const headings = [];
  let firstH1 = '';
  let inFence = false;
  const bodyLines = rawBody.split('\n');
  for (const line of bodyLines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const hm = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (hm) {
      const hText = hm[2].trim();
      if (hText) {
        headings.push(hText);
        if (!firstH1 && hm[1].length === 1) firstH1 = hText;
      }
    }
  }

  // 提取标签：frontmatter tags/tag + 正文行内 #tag
  const tagSet = new Set();
  const addTag = (val) => {
    const clean = String(val || '').replace(/^#/, '').trim();
    if (clean) tagSet.add(clean);
  };
  for (const key of ['tags', 'tag']) {
    const rawTags = frontmatter[key];
    if (Array.isArray(rawTags)) rawTags.forEach(addTag);
    else if (typeof rawTags === 'string') rawTags.split(/[\s,]+/).forEach(addTag);
  }
  const cleanForInlineTags = rawBody
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ');
  for (const match of cleanForInlineTags.matchAll(/(?:^|[\s(（])#([a-zA-Z\u4e00-\u9fff][a-zA-Z0-9_\u4e00-\u9fff/-]{0,40})/g)) {
    addTag(match[1]);
  }

  const title = String(frontmatter.title || '').trim() || firstH1 || filenameStem(normPath) || normPath;

  // 清洗正文：去除 ContextFlow 内部注释标记，保留人类可读正文用于 snippet 抽取
  const cleanBody = rawBody
    .replace(/<!--\s*(?:cf|contextflow):[^>]*-->/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const updatedAt = Number.isFinite(Number(mtimeMs)) ? Number(mtimeMs) : 0;

  return {
    path: normPath,
    title,
    tags: [...tagSet],
    headings,
    url,
    source,
    cfUrlKey,
    body: cleanBody,
    mtimeMs: updatedAt,
    updatedAt,
    frontmatter,
  };
}

function indexSingleNote(input) {
  const note = (input && typeof input.body === 'string' && typeof input.title === 'string')
    ? input
    : parseMarkdownNote(input?.path || '', input?.content || '', { mtimeMs: input?.mtimeMs || 0 });

  const tfMap = new Map();
  let dl = 0;

  const addTokens = (tokens, weight) => {
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      tfMap.set(tok, (tfMap.get(tok) || 0) + weight);
      dl += weight;
    }
  };

  // 标题、各级标题与标签获得 2.5x 权重加成
  const metaText = [
    note.title || '',
    ...(Array.isArray(note.headings) ? note.headings : []),
    ...(Array.isArray(note.tags) ? note.tags : []),
  ].join(' ');
  addTokens(tokenizeBilingual(metaText), TITLE_BOOST);
  addTokens(tokenizeBilingual(note.body || ''), 1);

  const tf = {};
  for (const [term, freq] of tfMap) {
    tf[term] = freq;
  }

  const bodyPreview = String(note.body || '').slice(0, MAX_BODY_PREVIEW_CHARS);

  return {
    path: normalizeNotePath(note.path),
    title: note.title || filenameStem(note.path),
    tags: Array.isArray(note.tags) ? [...note.tags] : [],
    url: note.url || '',
    source: note.source || '',
    cfUrlKey: note.cfUrlKey || '',
    mtimeMs: Number(note.mtimeMs || note.updatedAt) || 0,
    updatedAt: Number(note.updatedAt || note.mtimeMs) || 0,
    dl,
    tf,
    bodyPreview,
  };
}

function computeIdfTable(dfMap, docCount) {
  const idf = {};
  if (docCount <= 0) return idf;
  for (const [term, df] of dfMap) {
    if (df <= 0) continue;
    // Lucene 非负 BM25 IDF：保证小笔记库（N=2..5）下不会产生负分
    idf[term] = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
  }
  return idf;
}

/**
 * 全量构建本地 Vault BM25 倒排统计索引。
 * 接受 parseMarkdownNote 输出数组或原始 { path, content, mtimeMs } 数组。
 */
export function buildVaultIndex(parsedNotes = []) {
  const docs = {};
  const dfMap = new Map();
  let totalDl = 0;
  let docCount = 0;

  for (let i = 0; i < parsedNotes.length; i++) {
    const raw = parsedNotes[i];
    if (!raw || !raw.path) continue;
    const entry = indexSingleNote(raw);
    if (!entry.path) continue;

    // 若输入含重复 path，先扣减旧文档统计
    if (hasOwn(docs, entry.path)) {
      const prev = docs[entry.path];
      totalDl -= prev.dl;
      docCount--;
      for (const term of Object.keys(prev.tf)) {
        const nextDf = (dfMap.get(term) || 1) - 1;
        if (nextDf <= 0) dfMap.delete(term);
        else dfMap.set(term, nextDf);
      }
    }

    docs[entry.path] = entry;
    totalDl += entry.dl;
    docCount++;
    for (const term of Object.keys(entry.tf)) {
      dfMap.set(term, (dfMap.get(term) || 0) + 1);
    }
  }

  const df = {};
  for (const [term, count] of dfMap) df[term] = count;

  return {
    version: 1,
    docCount,
    avgdl: docCount > 0 ? totalDl / docCount : 0,
    df,
    idf: computeIdfTable(dfMap, docCount),
    docs,
    builtAt: Date.now(),
  };
}

/**
 * 增量更新 Vault BM25 索引（纯函数，不修改原 prevIndex 对象）。
 */
export function updateVaultIndex(prevIndex, { upserted = [], removedPaths = [] } = {}) {
  if (!prevIndex || !prevIndex.docs) {
    return buildVaultIndex(upserted);
  }

  const docs = { ...prevIndex.docs };
  const dfMap = new Map();
  if (prevIndex.df) {
    for (const term of Object.keys(prevIndex.df)) {
      dfMap.set(term, prevIndex.df[term]);
    }
  }

  let docCount = Number(prevIndex.docCount) || Object.keys(docs).length;
  let totalDl = (Number(prevIndex.avgdl) || 0) * docCount;

  const removeDoc = (rawPath) => {
    const p = normalizeNotePath(rawPath);
    if (!p || !hasOwn(docs, p)) return;
    const old = docs[p];
    delete docs[p];
    docCount = Math.max(0, docCount - 1);
    totalDl = Math.max(0, totalDl - (Number(old.dl) || 0));
    if (old.tf) {
      for (const term of Object.keys(old.tf)) {
        const next = (dfMap.get(term) || 0) - 1;
        if (next <= 0) dfMap.delete(term);
        else dfMap.set(term, next);
      }
    }
  };

  for (const p of removedPaths) removeDoc(p);

  for (const raw of upserted) {
    if (!raw || !raw.path) continue;
    const entry = indexSingleNote(raw);
    if (!entry.path) continue;
    removeDoc(entry.path);
    docs[entry.path] = entry;
    docCount++;
    totalDl += entry.dl;
    for (const term of Object.keys(entry.tf)) {
      dfMap.set(term, (dfMap.get(term) || 0) + 1);
    }
  }

  const df = {};
  for (const [term, count] of dfMap) df[term] = count;

  return {
    version: 1,
    docCount,
    avgdl: docCount > 0 ? totalDl / docCount : 0,
    df,
    idf: computeIdfTable(dfMap, docCount),
    docs,
    builtAt: Date.now(),
  };
}

/** 构造安全的 obsidian://open URI（缺失 vaultName 时返回空串）。 */
export function buildObsidianOpenUri({ vaultName, path } = {}) {
  const vault = String(vaultName || '').trim();
  const cleanPath = normalizeNotePath(path).replace(/\.md$/i, '');
  if (!vault || !cleanPath) return '';
  return `obsidian://open?vault=${encodeURIComponent(vault)}&file=${encodeURIComponent(cleanPath)}`;
}

function stripSchemeForSelfCheck(normUrl) {
  return String(normUrl || '').replace(/^https?:\/\//i, '');
}

function isSelfReferenceDoc(doc, queryKeys, queryUrls, querySchemeless) {
  if (!queryKeys.size && !queryUrls.size) return false;
  if (doc.cfUrlKey) {
    if (queryKeys.has(doc.cfUrlKey)) return true;
    const normDocKey = normalizeUrlIdentity(doc.cfUrlKey);
    if (normDocKey && (queryKeys.has(normDocKey) || queryUrls.has(normDocKey) || querySchemeless.has(stripSchemeForSelfCheck(normDocKey)))) {
      return true;
    }
  }
  for (const candidate of [doc.url, doc.source]) {
    if (!candidate) continue;
    if (queryUrls.has(candidate) || queryKeys.has(candidate)) return true;
    const norm = normalizeUrlIdentity(candidate);
    if (norm && (queryUrls.has(norm) || queryKeys.has(norm) || querySchemeless.has(stripSchemeForSelfCheck(norm)))) {
      return true;
    }
  }
  return false;
}

/** 在正文中定位包含最多高权命中词的 ~220 字摘录片段。 */
function extractBestSnippet(bodyPreview, matchedTerms, maxLen = 220) {
  const clean = String(bodyPreview || '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/!\[([^\]\r\n]*)\]\([^)\r\n]*\)/g, '$1')
    .replace(/\[([^\]\r\n]+)\]\([^)\r\n]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;

  const lower = clean.toLowerCase();
  const anchors = [];
  const searchTerms = matchedTerms.slice(0, 8);

  for (let tIdx = 0; tIdx < searchTerms.length; tIdx++) {
    const term = searchTerms[tIdx];
    if (!term) continue;
    let pos = lower.indexOf(term);
    let hits = 0;
    while (pos !== -1 && hits < 3) {
      anchors.push({ pos, weight: searchTerms.length - tIdx });
      pos = lower.indexOf(term, pos + term.length);
      hits++;
    }
  }

  let bestStart = 0;
  if (anchors.length) {
    let bestScore = -1;
    const half = Math.floor(maxLen / 2);
    for (const anchor of anchors) {
      const start = Math.max(0, Math.min(clean.length - maxLen, anchor.pos - half));
      const end = Math.min(clean.length, start + maxLen);
      const slice = lower.slice(start, end);
      let winScore = 0;
      for (let tIdx = 0; tIdx < searchTerms.length; tIdx++) {
        if (slice.includes(searchTerms[tIdx])) {
          winScore += (searchTerms.length - tIdx) + 1;
        }
      }
      if (winScore > bestScore) {
        bestScore = winScore;
        bestStart = start;
      }
    }
  }

  // 尽量对齐到词/句边界，避免腰斩英文单词
  let start = bestStart;
  if (start > 0) {
    const boundary = clean.lastIndexOf(' ', start + 14);
    if (boundary > start - 20 && boundary >= 0) start = boundary + 1;
  }
  let end = Math.min(clean.length, start + maxLen);
  if (end < clean.length) {
    const boundary = clean.lastIndexOf(' ', end);
    if (boundary > start + Math.floor(maxLen * 0.65)) end = boundary;
  }

  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

function selectMatchedTerms(termHits, maxCount = 8) {
  termHits.sort((a, b) => b.contrib - a.contrib);
  if (termHits.length <= maxCount) return termHits.map((x) => x.term);

  const isAsciiTerm = (term) => /^[a-z0-9]+$/.test(term);
  const top = termHits.slice(0, maxCount);
  const hasAsciiInTop = top.some((x) => isAsciiTerm(x.term));
  if (hasAsciiInTop) return top.map((x) => x.term);

  // 中英混排查询时，连续中文 bigram 容易占满前 8 位；保留至多 2 个高分英文专业词以提升胶囊与高亮可读性
  const extraAscii = termHits.slice(maxCount).filter((x) => isAsciiTerm(x.term)).slice(0, 2);
  if (!extraAscii.length) return top.map((x) => x.term);
  return [...top.slice(0, maxCount - extraAscii.length), ...extraAscii].map((x) => x.term);
}

/**
 * 查询与当前阅读页面/选区最共鸣的历史笔记（BM25 + D5 防自引用守卫）。
 */
export function queryVaultRadar(
  index,
  {
    title = '',
    url = '',
    urlKey = '',
    text = '',
    selection = '',
    vaultName = '',
    limit = 5,
    minScore = 1.2,
  } = {},
) {
  if (!index || !index.docs || !index.docCount) return [];

  // 构建查询词加权表（选区 2.5x、标题 2.0x、正文前 6000 字 1.0x）
  const qWeights = new Map();
  const addQueryTokens = (raw, weight) => {
    if (!raw) return;
    const toks = tokenizeBilingual(raw);
    for (let i = 0; i < toks.length; i++) {
      const tok = toks[i];
      if (!hasOwn(index.idf, tok)) continue;
      qWeights.set(tok, (qWeights.get(tok) || 0) + weight);
    }
  };

  addQueryTokens(selection, 2.5);
  addQueryTokens(title, 2.0);
  addQueryTokens(String(text || '').slice(0, MAX_QUERY_TEXT_CHARS), 1.0);

  if (qWeights.size === 0) return [];

  // 对超长文章只保留最具区分度（queryWeight * idf）的 Top N 词，兼顾速度与精度
  let queryEntries = [];
  for (const [term, rawW] of qWeights) {
    const idf = safeGet(index.idf, term, 0);
    if (idf <= 0) continue;
    const dampedW = Math.min(2.5, 1 + Math.log1p(Math.max(0, rawW - 1)) * 0.6);
    queryEntries.push({ term, idf, qWeight: dampedW, priority: rawW * idf });
  }
  if (queryEntries.length > MAX_QUERY_TERMS) {
    queryEntries.sort((a, b) => b.priority - a.priority);
    queryEntries = queryEntries.slice(0, MAX_QUERY_TERMS);
  }

  // D5 防自引用标识集合
  const queryKeys = new Set();
  const queryUrls = new Set();
  const querySchemeless = new Set();
  if (urlKey) {
    queryKeys.add(String(urlKey).trim());
    const normKey = normalizeUrlIdentity(urlKey);
    if (normKey) {
      queryKeys.add(normKey);
      if (/^https?:\/\//i.test(normKey)) querySchemeless.add(stripSchemeForSelfCheck(normKey));
    }
  }
  if (url) {
    queryUrls.add(String(url).trim());
    const normUrl = normalizeUrlIdentity(url);
    if (normUrl) {
      queryUrls.add(normUrl);
      queryKeys.add(normUrl);
      if (/^https?:\/\//i.test(normUrl)) querySchemeless.add(stripSchemeForSelfCheck(normUrl));
    }
  }

  const avgdl = index.avgdl || 1;
  const results = [];

  for (const path of Object.keys(index.docs)) {
    const doc = index.docs[path];
    if (!doc || !doc.tf) continue;
    if (isSelfReferenceDoc(doc, queryKeys, queryUrls, querySchemeless)) continue;

    const dlNorm = 1 - BM25_B + BM25_B * ((doc.dl || 0) / avgdl);
    let score = 0;
    const termHits = [];

    for (let i = 0; i < queryEntries.length; i++) {
      const { term, idf, qWeight } = queryEntries[i];
      if (!hasOwn(doc.tf, term)) continue;
      const tf = doc.tf[term];
      const contrib = idf * ((tf * (BM25_K1 + 1)) / (tf + BM25_K1 * dlNorm)) * qWeight;
      score += contrib;
      termHits.push({ term, contrib });
    }

    if (score < minScore) continue;

    const matchedTerms = selectMatchedTerms(termHits, 8);
    const snippet = extractBestSnippet(doc.bodyPreview, matchedTerms, 220)
      || (doc.tags?.length ? `#${doc.tags.join(' #')}` : doc.title);

    results.push({
      path: doc.path,
      title: doc.title,
      score: Math.round(score * 1000) / 1000,
      snippet,
      matchedTerms,
      obsidianUri: buildObsidianOpenUri({ vaultName, path: doc.path }),
      updatedAt: doc.updatedAt || doc.mtimeMs || 0,
    });
  }

  results.sort((a, b) => (b.score - a.score) || (b.updatedAt - a.updatedAt) || a.path.localeCompare(b.path));
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 5;
  return results.slice(0, safeLimit);
}

/**
 * 将 Top 3–5 条共鸣笔记格式化为适合注入任意 LLM / Ollama 的上下文片段，带 [[Title]] 引用标记。
 */
export function formatVaultContextForPrompt(matches, { maxChars = 3200, locale = 'zh' } = {}) {
  if (!Array.isArray(matches) || !matches.length) return '';
  const budget = Math.max(80, Number.isFinite(maxChars) ? Math.floor(maxChars) : 3200);
  const isEn = String(locale || 'zh').toLowerCase().startsWith('en');

  const header = isEn
    ? 'Related notes from the user\'s local vault (cite with [[Note Title]] when referencing):'
    : '以下来自用户本地笔记库的相关旧笔记（引用时请使用 [[笔记标题]] 注明出处）：';

  const top = matches.slice(0, 5);
  const blocks = [header];
  let used = header.length;

  for (const item of top) {
    if (!item) continue;
    const title = String(item.title || item.path || 'Untitled').replace(/[\[\]\r\n]+/g, ' ').trim();
    const pathPart = item.path ? (isEn ? ` (${item.path})` : `（${item.path}）`) : '';
    const snippet = String(item.snippet || '').replace(/\s+/g, ' ').trim();
    const prefix = `\n- [[${title}]]${pathPart}${isEn ? ': ' : '：'}`;
    const fullEntry = `${prefix}${snippet}`;

    if (used + fullEntry.length <= budget) {
      blocks.push(fullEntry);
      used += fullEntry.length;
      continue;
    }

    // 预算不足时优雅截断当前条目的 snippet，保证绝不超出 maxChars
    const remaining = budget - used - prefix.length;
    if (remaining >= 24 && snippet) {
      const clipped = `${snippet.slice(0, remaining - 1).trimEnd()}…`;
      blocks.push(`${prefix}${clipped}`);
      used += prefix.length + clipped.length;
    } else if (blocks.length === 1) {
      // 极端小预算下至少输出截断后的首条标题
      const minimal = fullEntry.slice(0, Math.max(0, budget - used - 1)).trimEnd();
      if (minimal) blocks.push(`${minimal}…`);
    }
    break;
  }

  const out = blocks.join('');
  return out.length <= budget ? out : `${out.slice(0, Math.max(0, budget - 1)).trimEnd()}…`;
}
