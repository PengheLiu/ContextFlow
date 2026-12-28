// 浏览器原生思源笔记（SiYuan）内核 API 幂等同步引擎（零桌面端、零 Node 依赖）。
//
// 完整保留 server/siyuan.mjs 与 server/layout.mjs 的全部真机踩坑不变量：
//   1. 思源鉴权失败返回「HTTP 200 + 空 body」，必须显式判空抛 SIYUAN_AUTH
//   2. 标题是 leaf block，内容必须通过 previousID 逐块串在标题后面，绝不能用 parentID
//   3. insertBlock 仅给 parentID 会插到文档开头，标题顺序靠前一个标题游标串联保证
//   4. 块属性反查必须限定 b.type='d'（文档块），兼容历史 custom-ctxit-urlkey
//   5. 先确定并缓存日期父文档，再建文章子文档，防止思源 SQL 延迟造成重复日期文档
//   6. 每条事件严格渲染成「恰好一个」顶层列表块（无空行、无内部 > 引用块）
//   7. 已同步块内容变化走 updateBlock 原地改写；块被手工删掉时自动退回插入
//   8. 独立使用轻量 IndexedDB 'contextflow-siyuan-direct'，绝不触碰 src/core/offline-store.js
import { hashKey } from '../core/lookupkey.js';
import { renderSourceMarkdown, displayQuestion } from '../core/markdown.js';
import { assetIds, replaceAssetTokens } from '../core/assets.js';
import { hostPatternForBaseUrl, isLoopbackBaseUrl } from './direct-config.js';

export const SIYUAN_DIRECT_DB_NAME = 'contextflow-siyuan-direct';
const SIYUAN_DIRECT_DB_VERSION = 1;

export const CATEGORIES = Object.freeze([
  Object.freeze({ key: 'summary', label: '速览', actions: ['summary'] }),
  Object.freeze({ key: 'comments', label: '批注', actions: ['highlight', 'comment'] }),
  Object.freeze({ key: 'explain', label: '解释', actions: ['explain'] }),
  Object.freeze({ key: 'translate', label: '翻译', actions: ['translate'] }),
  Object.freeze({ key: 'note', label: '总结', actions: ['note'] }),
]);

const LABEL_OF = new Map(CATEGORIES.map((c) => [c.key, c.label]));
const BAD_DOC_CHARS = /[/\\:*?"<>|\u0000-\u001f]/g;
const MAX_DOC_CHARS = 60;

export class SiYuanError extends Error {
  constructor(message, code = 'SIYUAN') {
    super(message);
    this.name = 'SiYuanError';
    this.code = code;
  }
}

function redactToken(msg, token) {
  let out = String(msg ?? '');
  const t = String(token || '').trim();
  if (t.length >= 4) out = out.split(t).join('[REDACTED]');
  return out;
}

const sqlLit = (s) => String(s ?? '').replace(/'/g, "''");
const mdEscape = (s) => String(s ?? '').replace(/[[\]]/g, '\\$&');
const oneLine = (s) => String(s ?? '').replace(/\s*\n\s*/g, ' ').trim();
const oneBlock = (s) => String(s ?? '').trim().replace(/\n\s*\n+/g, '\n');
const listItem = (markdown) => oneBlock(markdown).split('\n')
  .map((line, i) => (i === 0 ? `- ${line}` : `  ${line}`)).join('\n');

export function contentHash(str) {
  return hashKey(String(str ?? ''));
}

export function localDay(input = new Date()) {
  const d = input instanceof Date ? input : new Date(Number(input) || Date.now());
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function docName(title, urlKey, taken = () => false) {
  let base = String(title ?? '')
    .replace(BAD_DOC_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .trim();
  if ([...base].length > MAX_DOC_CHARS) base = [...base].slice(0, MAX_DOC_CHARS).join('').trim();
  if (!base) base = `untitled-${hashKey(String(urlKey)).slice(0, 8)}`;
  if (taken(base)) base = `${base} (${hashKey(String(urlKey)).slice(0, 8)})`;
  return base;
}

const anchorStart = (e) => e?.anchor?.start ?? 0;
const byAnchor = (a, b) => anchorStart(a) - anchorStart(b);

function orderComments(events) {
  const highlights = events.filter((e) => e.action === 'highlight').sort(byAnchor);
  const comments = events.filter((e) => e.action === 'comment');
  const out = [];
  for (const h of highlights) {
    out.push(h);
    for (const c of comments) if (c.parentId === h.id) out.push(c);
  }
  for (const c of comments) if (!out.includes(c)) out.push(c);
  return out;
}

export function groupByCategory(events) {
  const live = (events || []).filter((e) => e && !e.deletedAt);
  const out = new Map();
  for (const c of CATEGORIES) {
    const mine = live.filter((e) => c.actions.includes(e.action));
    if (!mine.length) continue;
    out.set(c.key, c.key === 'comments' ? orderComments(mine) : [...mine].sort(byAnchor));
  }
  return out;
}

/** 严格将单条事件渲染为恰好一个思源列表块。 */
export function renderSiYuanEvent(ev) {
  const v = oneBlock(ev?.value);
  const src = oneLine(ev?.text);
  switch (ev?.action) {
    case 'highlight': return src ? listItem(`*${src}*`) : '';
    case 'comment': return v ? listItem(`💬 ${v}`) : '';
    case 'summary': return v ? listItem(v) : '';
    case 'note': return v ? listItem(v) : '';
    case 'translate': return v ? listItem(`*${src}*\n${v}`) : '';
    case 'explain': {
      if (!v) return '';
      const q = displayQuestion(ev.extra) || oneLine(ev.extra?.question) || '这段在讲什么';
      const supplement = oneBlock(ev.extra?.supplement);
      return listItem(`**❓ ${q}**\n*${src}*\n${v}`
        + (supplement ? `\n**我的补充**\n${supplement}` : ''));
    }
    default: return '';
  }
}

function extFromMime(mime, fallbackName = '') {
  const m = String(mime || '').toLowerCase();
  if (m === 'image/png') return 'png';
  if (m === 'image/jpeg' || m === 'image/jpg') return 'jpg';
  if (m === 'image/webp') return 'webp';
  if (m === 'image/gif') return 'gif';
  const match = String(fallbackName || '').match(/\.([a-z0-9]{2,5})$/i);
  return match ? match[1].toLowerCase() : 'png';
}

// ---------------- 轻量独立状态存储（IDB / 内存适配器） ----------------

export function createMemorySiYuanStore() {
  const artdocs = new Map();
  const heads = new Map();
  const synced = new Map();
  const idxdocs = new Map();
  const assetRefs = new Map();
  const headKey = (urlKey, category) => `${urlKey}\u001f${category}`;
  return {
    async getArtDoc(urlKey) {
      return artdocs.get(urlKey)?.docId || null;
    },
    async putArtDoc(urlKey, docId) {
      if (!docId) artdocs.delete(urlKey);
      else artdocs.set(urlKey, { urlKey, docId, updatedAt: Date.now() });
    },
    async getHead(urlKey, category) {
      return heads.get(headKey(urlKey, category)) || null;
    },
    async putHead(urlKey, category, blockId, lastBlockId) {
      heads.set(headKey(urlKey, category), {
        urlKey, category, blockId, lastBlockId: lastBlockId || null, updatedAt: Date.now(),
      });
    },
    async getSynced(eventId) {
      return synced.get(eventId) || null;
    },
    async putSynced(eventId, { urlKey, blockId, hash }) {
      synced.set(eventId, { eventId, urlKey, blockId, hash, updatedAt: Date.now() });
    },
    async getIdxDoc(hpath) {
      return idxdocs.get(hpath) || null;
    },
    async putIdxDoc(hpath, docId, tailBlockId) {
      idxdocs.set(hpath, { hpath, docId, tailBlockId: tailBlockId || null, updatedAt: Date.now() });
    },
    async getAssetRef(assetId) {
      return assetRefs.get(assetId)?.ref || null;
    },
    async putAssetRef(assetId, ref) {
      assetRefs.set(assetId, { assetId, ref, updatedAt: Date.now() });
    },
    async clear() {
      artdocs.clear(); heads.clear(); synced.clear(); idxdocs.clear(); assetRefs.clear();
    },
  };
}

const idbReq = (r) => new Promise((resolve, reject) => {
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});

const idbDone = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = resolve;
  tx.onabort = tx.onerror = () => reject(tx.error || new Error('IndexedDB 事务失败'));
});

export function createIndexedDbSiYuanStore({
  dbName = SIYUAN_DIRECT_DB_NAME,
  idb = globalThis.indexedDB,
} = {}) {
  let dbPromise = null;
  const open = () => {
    if (!idb) throw new SiYuanError('浏览器 IndexedDB 不可用', 'IDB_UNAVAILABLE');
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = idb.open(dbName, SIYUAN_DIRECT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('artdocs')) {
          db.createObjectStore('artdocs', { keyPath: 'urlKey' });
        }
        if (!db.objectStoreNames.contains('heads')) {
          db.createObjectStore('heads', { keyPath: ['urlKey', 'category'] });
        }
        if (!db.objectStoreNames.contains('synced')) {
          const store = db.createObjectStore('synced', { keyPath: 'eventId' });
          store.createIndex('urlKey', 'urlKey');
        }
        if (!db.objectStoreNames.contains('idxdocs')) {
          db.createObjectStore('idxdocs', { keyPath: 'hpath' });
        }
        if (!db.objectStoreNames.contains('assetRefs')) {
          db.createObjectStore('assetRefs', { keyPath: 'assetId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  };

  const readOne = async (storeName, key) => {
    const db = await open();
    const tx = db.transaction(storeName, 'readonly');
    const row = await idbReq(tx.objectStore(storeName).get(key));
    await idbDone(tx);
    return row || null;
  };

  const writeOne = async (storeName, value) => {
    const db = await open();
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    await idbDone(tx);
  };

  const deleteOne = async (storeName, key) => {
    const db = await open();
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    await idbDone(tx);
  };

  return {
    async getArtDoc(urlKey) {
      return (await readOne('artdocs', urlKey))?.docId || null;
    },
    async putArtDoc(urlKey, docId) {
      if (!docId) await deleteOne('artdocs', urlKey);
      else await writeOne('artdocs', { urlKey, docId, updatedAt: Date.now() });
    },
    async getHead(urlKey, category) {
      return readOne('heads', [urlKey, category]);
    },
    async putHead(urlKey, category, blockId, lastBlockId) {
      await writeOne('heads', {
        urlKey, category, blockId, lastBlockId: lastBlockId || null, updatedAt: Date.now(),
      });
    },
    async getSynced(eventId) {
      return readOne('synced', eventId);
    },
    async putSynced(eventId, { urlKey, blockId, hash }) {
      await writeOne('synced', { eventId, urlKey, blockId, hash, updatedAt: Date.now() });
    },
    async getIdxDoc(hpath) {
      return readOne('idxdocs', hpath);
    },
    async putIdxDoc(hpath, docId, tailBlockId) {
      await writeOne('idxdocs', { hpath, docId, tailBlockId: tailBlockId || null, updatedAt: Date.now() });
    },
    async getAssetRef(assetId) {
      return (await readOne('assetRefs', assetId))?.ref || null;
    },
    async putAssetRef(assetId, ref) {
      await writeOne('assetRefs', { assetId, ref, updatedAt: Date.now() });
    },
    async clear() {
      const db = await open();
      const names = ['artdocs', 'heads', 'synced', 'idxdocs', 'assetRefs'];
      const tx = db.transaction(names, 'readwrite');
      for (const name of names) tx.objectStore(name).clear();
      await idbDone(tx);
    },
    async close() {
      if (!dbPromise) return;
      const db = await dbPromise.catch(() => null);
      dbPromise = null;
      db?.close?.();
    },
  };
}

let defaultStore = null;
function getDefaultStore() {
  if (!defaultStore) {
    defaultStore = typeof globalThis.indexedDB !== 'undefined'
      ? createIndexedDbSiYuanStore()
      : createMemorySiYuanStore();
  }
  return defaultStore;
}

// ---------------- SiYuan Kernel API 客户端 ----------------

export function makeSiYuanClient({
  origin = 'http://127.0.0.1:6806',
  token = '',
  fetchImpl = globalThis.fetch,
} = {}) {
  const cleanOrigin = String(origin || 'http://127.0.0.1:6806').trim().replace(/\/+$/, '');
  hostPatternForBaseUrl(cleanOrigin);
  const cleanToken = String(token || '').trim();

  const call = async function call(path, payload = {}) {
    let res;
    try {
      res = await fetchImpl(cleanOrigin + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cleanToken ? { Authorization: `Token ${cleanToken}` } : {}),
        },
        body: JSON.stringify(payload),
      });
    } catch (e) {
      throw new SiYuanError(
        `连不上思源内核 ${cleanOrigin}：${redactToken(e?.message || e, cleanToken)}（思源没开？）`,
        'SIYUAN_DOWN',
      );
    }
    const raw = await res.text();
    if (!raw.trim()) {
      // 思源对鉴权失败返回「200 + 空 body」，不是 401
      throw new SiYuanError(`${path} 返回空响应，通常是思源 API Token 无效`, 'SIYUAN_AUTH');
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new SiYuanError(`${path} 返回了非 JSON 响应`, 'SIYUAN');
    }
    if (body.code !== 0) {
      throw new SiYuanError(
        `${path}: ${redactToken(body.msg || `code ${body.code}`, cleanToken)}`,
        body.code === 401 ? 'SIYUAN_AUTH' : 'SIYUAN',
      );
    }
    return body.data;
  };

  call.uploadAsset = async (asset) => {
    if (!asset?.id) throw new SiYuanError('附件缺少 id', 'ASSET_MISSING');
    const ext = extFromMime(asset.mime, asset.name);
    const filename = `${asset.id}.${ext}`;
    const blob = asset.blob instanceof Blob
      ? asset.blob
      : new Blob([asset.data ?? asset.bytes ?? ''], { type: asset.mime || 'image/png' });
    const form = new FormData();
    form.append('assetsDirPath', '/assets/');
    form.append('file[]', blob, filename);

    let res;
    try {
      res = await fetchImpl(`${cleanOrigin}/api/asset/upload`, {
        method: 'POST',
        headers: cleanToken ? { Authorization: `Token ${cleanToken}` } : {},
        body: form,
      });
    } catch (e) {
      throw new SiYuanError(
        `上传图片到思源失败：${redactToken(e?.message || e, cleanToken)}`,
        'SIYUAN_DOWN',
      );
    }
    const raw = await res.text();
    if (!raw.trim()) {
      throw new SiYuanError('/api/asset/upload 返回空响应，通常是思源 API Token 无效', 'SIYUAN_AUTH');
    }
    let body = null;
    try { body = JSON.parse(raw); } catch { body = null; }
    const uploadedPath = body?.data?.succMap?.[filename];
    if (!res.ok || body?.code !== 0 || !uploadedPath) {
      throw new SiYuanError(
        redactToken(body?.msg || '思源未返回图片路径', cleanToken),
        'SIYUAN',
      );
    }
    return uploadedPath;
  };

  return call;
}

const newBlockId = (data) => data?.[0]?.doOperations?.[0]?.id ?? null;

async function insertAfter(call, markdown, previousID) {
  try {
    return newBlockId(await call('/api/block/insertBlock', {
      dataType: 'markdown', data: markdown, previousID,
    }));
  } catch {
    return null;
  }
}

async function updateBlock(call, id, markdown) {
  try {
    await call('/api/block/updateBlock', {
      dataType: 'markdown', data: markdown, id,
    });
    return true;
  } catch {
    return false;
  }
}

async function renderWithAssets(ev, call, store, getAsset) {
  const md = renderSiYuanEvent(ev);
  if (!md) return '';
  const ids = assetIds(md);
  if (!ids.length) return md;
  const refs = new Map();
  for (const id of ids) {
    let ref = await store.getAssetRef(id);
    if (!ref) {
      const asset = typeof getAsset === 'function' ? await getAsset(id) : null;
      if (!asset) throw new SiYuanError(`附件不存在：${id}`, 'ASSET_MISSING');
      if (!call.uploadAsset) throw new SiYuanError('当前思源连接不支持图片上传', 'SIYUAN');
      ref = await call.uploadAsset({ ...asset, id });
      await store.putAssetRef(id, ref);
    }
    refs.set(id, ref);
  }
  return replaceAssetTokens(md, (id) => refs.get(id));
}

// 合并同一进程内对同一日期文档的并发解析/创建。
const indexDocRuns = new Map();

const joinHPath = (prefix, ...parts) => {
  const base = prefix === '/' ? '' : prefix;
  return `${base}/${parts.join('/')}`;
};

async function ensureIndexDoc(call, store, { art, notebookId, docPathPrefix }) {
  const hpath = joinHPath(docPathPrefix, art.firstDay);
  const key = `${notebookId}\u001f${hpath}`;
  if (indexDocRuns.has(key)) return indexDocRuns.get(key);
  const run = resolveIndexDoc(call, store, { hpath, notebookId });
  indexDocRuns.set(key, run);
  try { return await run; }
  finally { if (indexDocRuns.get(key) === run) indexDocRuns.delete(key); }
}

async function resolveIndexDoc(call, store, { hpath, notebookId }) {
  const cached = await store.getIdxDoc(hpath);
  const found = await call('/api/filetree/getIDsByHPath', { notebook: notebookId, path: hpath });
  const ids = [...new Set(Array.isArray(found) ? found : (found?.ids || []))].filter(Boolean).sort();
  let docId = cached && ids.includes(cached.docId) ? cached.docId : null;

  if (!docId && ids.length === 1) docId = ids[0];
  if (!docId && ids.length > 1) {
    for (const id of ids) {
      const rows = await call('/api/query/sql', {
        stmt: "SELECT block_id FROM attributes WHERE name='custom-contextflow-idx'"
          + ` AND root_id='${sqlLit(id)}' LIMIT 1`,
      });
      if (rows?.[0]?.block_id) { docId = id; break; }
    }
    docId ||= ids[0];
  }

  if (!docId) {
    docId = await call('/api/filetree/createDocWithMd', {
      notebook: notebookId, path: hpath, markdown: '',
    });
    if (!docId) throw new SiYuanError(`创建日期文档失败：${hpath}`);
  }
  const tailBlockId = cached?.docId === docId ? cached.tailBlockId : null;
  await store.putIdxDoc(hpath, docId, tailBlockId);
  return { hpath, docId, tailBlockId };
}

async function ensureSourceBlock(call, { docId, art }) {
  const markdown = renderSourceMarkdown(art.url);
  if (!markdown) return { sourceChanged: false, sourceBlockId: null };
  const rows = await call('/api/query/sql', {
    stmt: 'SELECT a.block_id FROM attributes a JOIN blocks b ON b.id = a.block_id'
      + " WHERE a.name='custom-contextflow-source'"
      + ` AND a.value='${sqlLit(art.urlKey)}' AND b.root_id='${sqlLit(docId)}' LIMIT 1`,
  });
  let id = rows?.[0]?.block_id;
  if (id) {
    const current = await call('/api/query/sql', {
      stmt: 'SELECT a.block_id FROM attributes a JOIN blocks b ON b.id = a.block_id'
        + " WHERE a.name='custom-contextflow-source-url'"
        + ` AND a.value='${sqlLit(art.url)}' AND b.root_id='${sqlLit(docId)}' LIMIT 1`,
    });
    if (current?.[0]?.block_id === id) return { sourceChanged: false, sourceBlockId: id };
    if (!(await updateBlock(call, id, markdown))) id = null;
  }
  if (!id) {
    id = newBlockId(await call('/api/block/insertBlock', {
      dataType: 'markdown', data: markdown, parentID: docId,
    }));
    if (!id) throw new SiYuanError(`创建原文链接失败：${art.urlKey}`);
  }
  await call('/api/attr/setBlockAttrs', {
    id,
    attrs: {
      'custom-contextflow-source': art.urlKey,
      'custom-contextflow-source-url': art.url,
    },
  });
  return { sourceChanged: true, sourceBlockId: id };
}

async function ensureArticleDoc(call, store, { art, notebookId, docPathPrefix, parentID }) {
  let id = await store.getArtDoc(art.urlKey);

  if (!id) {
    // 严格限定 b.type='d'（文档块），绝不把历史日报中的标题块当成文章文档
    const rows = await call('/api/query/sql', {
      stmt: 'SELECT a.block_id FROM attributes a JOIN blocks b ON b.id = a.block_id'
        + " WHERE a.name IN ('custom-contextflow-urlkey','custom-ctxit-urlkey')"
        + ` AND a.value='${sqlLit(art.urlKey)}' AND b.type='d' LIMIT 1`,
    });
    id = rows?.[0]?.block_id || null;
  }

  if (!id) {
    const occupied = async (name) => {
      const r = await call('/api/query/sql', {
        stmt: `SELECT id FROM blocks WHERE type='d' AND box='${sqlLit(notebookId)}'`
          + ` AND hpath='${sqlLit(joinHPath(docPathPrefix, art.firstDay, name))}' LIMIT 1`,
      });
      return Boolean(r?.[0]?.id);
    };
    let name = docName(art.title, art.urlKey);
    if (await occupied(name)) name = docName(art.title, art.urlKey, () => true);
    const hpath = joinHPath(docPathPrefix, art.firstDay, name);
    id = await call('/api/filetree/createDocWithMd', {
      notebook: notebookId, path: hpath, parentID, markdown: '',
    });
    if (!id) throw new SiYuanError(`创建文档失败：${art.urlKey}`);
  }

  await call('/api/attr/setBlockAttrs', {
    id,
    attrs: {
      'custom-contextflow-urlkey': art.urlKey,
      'custom-contextflow-url': art.url || '',
      'custom-contextflow-first-read': art.firstDay,
    },
  });
  await store.putArtDoc(art.urlKey, id);
  const source = await ensureSourceBlock(call, { docId: id, art });
  return { docId: id, ...source };
}

async function lastHeadCursor(store, urlKey, catKey) {
  const order = [...LABEL_OF.keys()];
  for (const k of order.slice(0, order.indexOf(catKey)).reverse()) {
    const h = await store.getHead(urlKey, k);
    if (h) return h.lastBlockId || h.blockId;
  }
  return null;
}

async function ensureHead(call, store, { docId, art, catKey, sourceBlockId = null }) {
  const local = await store.getHead(art.urlKey, catKey);
  if (local) return { blockId: local.blockId, cursor: local.lastBlockId || local.blockId };

  const md = `## ${LABEL_OF.get(catKey)}`;
  const prev = (await lastHeadCursor(store, art.urlKey, catKey)) || sourceBlockId;
  let id = prev ? await insertAfter(call, md, prev) : null;
  if (!id) {
    try {
      id = newBlockId(await call('/api/block/insertBlock', {
        dataType: 'markdown', data: md, parentID: docId,
      }));
    } catch (e) {
      await store.putArtDoc(art.urlKey, '');
      throw new SiYuanError(
        `文章「${art.title || art.urlKey}」的目标文档 ${docId} 不可用（${e.message}）。已重置落点，请重试同步。`,
        'SIYUAN_BAD_DOC',
      );
    }
  }
  if (!id) throw new SiYuanError(`创建分类标题失败：${art.urlKey} / ${catKey}`);
  await store.putHead(art.urlKey, catKey, id, null);
  return { blockId: id, cursor: id };
}

async function writeIndex(call, store, { art, idx, docId }) {
  const seen = await call('/api/query/sql', {
    stmt: "SELECT block_id FROM attributes WHERE name='custom-contextflow-idx'"
      + ` AND value='${sqlLit(art.urlKey)}' AND root_id='${sqlLit(idx.docId)}' LIMIT 1`,
  });
  if (seen?.[0]?.block_id) return false;

  const title = oneLine(art.title) || art.urlKey;
  const md = `- [${mdEscape(title)}](siyuan://blocks/${docId})`;
  let id = idx.tailBlockId ? await insertAfter(call, md, idx.tailBlockId) : null;
  if (!id) {
    id = newBlockId(await call('/api/block/insertBlock', {
      dataType: 'markdown', data: md, parentID: idx.docId,
    }));
  }
  if (!id) return false;
  await call('/api/attr/setBlockAttrs', {
    id,
    attrs: { 'custom-contextflow-idx': art.urlKey },
  });
  await store.putIdxDoc(idx.hpath, idx.docId, id);
  return true;
}

function normalizePrefix(prefix) {
  const raw = String(prefix ?? '').trim().replace(/\\+/g, '/').replace(/\/+/g, '/');
  if (!raw) return '/ContextFlow';
  if (raw === '/') return '/';
  const trimmed = raw.replace(/\/+$/, '');
  if (!trimmed) return '/';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function resolveFirstDay(article, events) {
  if (typeof article?.firstDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(article.firstDay)) {
    return article.firstDay;
  }
  const timestamps = (events || [])
    .filter((e) => e && !e.deletedAt && Number.isFinite(Number(e.createdAt)) && Number(e.createdAt) > 0)
    .map((e) => Number(e.createdAt));
  if (timestamps.length) return localDay(Math.min(...timestamps));
  return localDay(new Date());
}

/**
 * 将单篇文章及其阅读事件幂等直连同步到思源笔记内核。
 */
export async function syncArticleDirectToSiYuan({
  cfg,
  article = {},
  events = [],
  getAsset = null,
  store = null,
  call: injectedCall = null,
  fetchImpl = globalThis.fetch,
} = {}) {
  const sy = cfg?.siyuan && typeof cfg.siyuan === 'object' ? cfg.siyuan : (cfg || {});
  const origin = String(sy.origin || 'http://127.0.0.1:6806').trim().replace(/\/+$/, '');
  const token = String(sy.token || '').trim();
  const notebookId = String(sy.notebookId || '').trim();
  const docPathPrefix = normalizePrefix(sy.docPathPrefix);

  if (!token && !injectedCall) {
    throw new SiYuanError('未配置思源 API Token，请先在设置页填写', 'SIYUAN_AUTH');
  }
  if (!notebookId) {
    throw new SiYuanError('未选择思源目标笔记本，请先在设置页选择', 'SIYUAN_NO_NOTEBOOK');
  }

  const liveEvents = (events || []).filter((e) => e && !e.deletedAt);
  const urlKey = String(article?.urlKey || liveEvents[0]?.urlKey || '').trim();
  if (!urlKey) {
    throw new SiYuanError('缺少文章 urlKey，无法同步到思源', 'SIYUAN_BAD_INPUT');
  }
  const art = {
    urlKey,
    url: String(article?.url || liveEvents.find((e) => e.url)?.url || '').trim(),
    title: String(article?.title || liveEvents.find((e) => e.title)?.title || urlKey).trim(),
    firstDay: resolveFirstDay(article, liveEvents),
  };

  const call = injectedCall || makeSiYuanClient({ origin, token, fetchImpl });
  const state = store || getDefaultStore();

  const idx = await ensureIndexDoc(call, state, { art, notebookId, docPathPrefix });
  const { docId, sourceChanged, sourceBlockId } = await ensureArticleDoc(
    call, state, { art, notebookId, docPathPrefix, parentID: idx.docId },
  );

  let inserted = 0;
  let updated = 0;
  const batchBlockIds = new Map();

  for (const [catKey, group] of groupByCategory(liveEvents)) {
    let head = null;

    for (const ev of group) {
      const md = await renderWithAssets(ev, call, state, getAsset);
      if (!md) continue;
      const hash = contentHash(md);
      const prevSync = await state.getSynced(ev.id);

      if (prevSync?.blockId && prevSync.hash === hash) {
        batchBlockIds.set(ev.id, prevSync.blockId);
        continue;
      }
      if (prevSync?.blockId) {
        if (await updateBlock(call, prevSync.blockId, md)) {
          await state.putSynced(ev.id, { urlKey: art.urlKey, blockId: prevSync.blockId, hash });
          batchBlockIds.set(ev.id, prevSync.blockId);
          updated++;
          continue;
        }
      }

      if (!head) {
        head = await ensureHead(call, state, { docId, art, catKey, sourceBlockId });
      }
      let prev = head.cursor;
      let atCursor = true;

      if (ev.action === 'comment' && ev.parentId) {
        const host = batchBlockIds.get(ev.parentId)
          || (await state.getSynced(ev.parentId))?.blockId
          || null;
        if (host && host !== head.cursor) {
          prev = host;
          atCursor = false;
        }
      }

      let id = await insertAfter(call, md, prev);
      if (!id && prev !== head.blockId) {
        id = await insertAfter(call, md, head.blockId);
        atCursor = true;
      }
      if (!id) throw new SiYuanError(`insertBlock 未返回块 id（event ${ev.id}）`);

      await state.putSynced(ev.id, { urlKey: art.urlKey, blockId: id, hash });
      batchBlockIds.set(ev.id, id);
      if (atCursor) head.cursor = id;
      inserted++;
    }

    if (head) {
      await state.putHead(art.urlKey, catKey, head.blockId, head.cursor);
    }
  }

  const indexChanged = await writeIndex(call, state, { art, idx, docId });
  return {
    ok: true,
    docId,
    indexDocId: idx.docId,
    urlKey: art.urlKey,
    inserted,
    updated,
    sourceChanged,
    indexChanged,
  };
}

/** 仅探测本机回环地址上的思源 Kernel 是否运行（只读版本接口，不泄漏凭据）。 */
export async function detectSiYuanDirect(cfgOrOpts = {}, maybeOpts = {}) {
  const sy = cfgOrOpts?.siyuan && typeof cfgOrOpts.siyuan === 'object' ? cfgOrOpts.siyuan : cfgOrOpts;
  const fetchImpl = maybeOpts.fetchImpl || cfgOrOpts?.fetchImpl || globalThis.fetch;
  const timeoutMs = maybeOpts.timeoutMs ?? cfgOrOpts?.timeoutMs ?? 1500;
  const rawOrigin = String(sy?.origin || 'http://127.0.0.1:6806').trim().replace(/\/+$/, '');
  const base = {
    running: false,
    origin: rawOrigin || 'http://127.0.0.1:6806',
    version: '',
    configured: Boolean(sy?.token && sy?.notebookId),
    tokenSet: Boolean(sy?.token),
    notebookId: sy?.notebookId || '',
  };
  if (!isLoopbackBaseUrl(base.origin)) return base;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${base.origin}/api/system/version`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      signal: controller.signal,
    });
    if (!res?.ok) return base;
    const body = await res.json().catch(() => null);
    if (body && body.code === 0) {
      return {
        ...base,
        running: true,
        version: typeof body.data === 'string' ? body.data : '',
      };
    }
    return base;
  } catch {
    return base;
  } finally {
    clearTimeout(timer);
  }
}

/** 获取思源未关闭的笔记本列表。 */
export async function listSiYuanNotebooks(cfgOrOpts = {}, maybeOpts = {}) {
  const sy = cfgOrOpts?.siyuan && typeof cfgOrOpts.siyuan === 'object' ? cfgOrOpts.siyuan : cfgOrOpts;
  const fetchImpl = maybeOpts.fetchImpl || cfgOrOpts?.fetchImpl || globalThis.fetch;
  const call = maybeOpts.call || makeSiYuanClient({ origin: sy?.origin, token: sy?.token, fetchImpl });
  const data = await call('/api/notebook/lsNotebooks', {});
  return (data?.notebooks || [])
    .filter((n) => n && !n.closed)
    .map((n) => ({ id: n.id, name: n.name }));
}

/** 获取某思源笔记本下已存在的可选父目录路径。 */
export async function listSiYuanPaths(cfgOrOpts = {}, notebookIdOrOpts = '', maybeOpts = {}) {
  const sy = cfgOrOpts?.siyuan && typeof cfgOrOpts.siyuan === 'object' ? cfgOrOpts.siyuan : cfgOrOpts;
  const notebookId = typeof notebookIdOrOpts === 'string'
    ? notebookIdOrOpts
    : String(sy?.notebookId || '');
  const opts = typeof notebookIdOrOpts === 'object' && notebookIdOrOpts ? notebookIdOrOpts : maybeOpts;
  const fetchImpl = opts.fetchImpl || cfgOrOpts?.fetchImpl || globalThis.fetch;
  if (!notebookId) throw new SiYuanError('缺少 notebookId', 'SIYUAN_NO_NOTEBOOK');
  const call = opts.call || makeSiYuanClient({ origin: sy?.origin, token: sy?.token, fetchImpl });
  const rows = await call('/api/query/sql', {
    stmt: `SELECT DISTINCT hpath FROM blocks WHERE type='d'`
      + ` AND box='${sqlLit(notebookId)}' ORDER BY hpath LIMIT 500`,
  });
  const dirs = new Set(['/']);
  for (const r of rows || []) {
    const parts = String(r.hpath || '').split('/').filter(Boolean);
    for (let i = 1; i <= parts.length; i++) dirs.add('/' + parts.slice(0, i).join('/'));
  }
  return [...dirs].sort();
}
