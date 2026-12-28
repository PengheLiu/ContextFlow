// Chrome 扩展原生的 File System Access 直连同步与 Vault 增量扫描管理器。
//
// 零桌面端直写 Obsidian Vault / 本地 Markdown 文件夹：
// - 独立 IndexedDB `'contextflow-vault-fsa'`（支持可插拔存储适配器以供单测），
//   不触碰 `src/core/offline-store.js`。
// - 3 秒权限超时守卫：防止断连网络盘/外置盘导致 `queryPermission` 永久挂起。
// - 增量 Vault 扫描：跳过 .obsidian / .trash / .git / node_modules 与隐藏目录，
//   按 (size, lastModified) 跳过未变更文件，仅读取新增/修改笔记并增量更新 BM25 索引。
// - 100% 复用 `src/core/markdown-sync.js` 的幂等单文件合并、日期索引与文件名碰撞避让，
//   支持附件图片写入 `assets/contextflow/<id>.<ext>` 及可选洁净原文摘存块。

import { mergeArticleDocument, mergeDateIndex, initialFileName, hasArticleMarker } from '../core/markdown-sync.js';
import { assetIds, replaceAssetTokens } from '../core/assets.js';
import { buildObsidianNewUri as buildCoreObsidianNewUri } from '../core/obsidian-uri.js';
import { parseMarkdownNote, buildVaultIndex, updateVaultIndex, queryVaultRadar } from '../core/vault-radar.js';

export const VAULT_DB_NAME = 'contextflow-vault-fsa';
export const VAULT_DB_VERSION = 1;
export const PERMISSION_TIMEOUT_MS = 3000;
export const DEFAULT_MAX_SCAN_FILES = 2000;
export const DEFAULT_MAX_FILE_BYTES = 512 * 1024;

const VALID_MODES = new Set(['obsidian', 'markdown']);
const SKIP_DIR_NAMES = new Set(['.obsidian', '.trash', '.git', 'node_modules']);
const CLIP_BEGIN = '<!-- contextflow:clip:begin -->';
const CLIP_END = '<!-- contextflow:clip:end -->';

const normalizeMode = (mode) => (VALID_MODES.has(mode) ? mode : 'obsidian');

export function codedError(message, code, extra = {}) {
  return Object.assign(new Error(message), { code, ...extra });
}

const formatDay = (ms) => {
  const d = new Date(Number.isFinite(Number(ms)) ? Number(ms) : Date.now());
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// ---------------- 可插拔存储层（IndexedDB + 内存适配器） ----------------

const reqPromise = (r) => new Promise((resolve, reject) => {
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});

const txDone = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onabort = tx.onerror = () => reject(tx.error || new Error('Vault IndexedDB transaction failed'));
});

export function createMemoryVaultStorage() {
  const targets = new Map();
  const articles = new Map();
  const eventStates = new Map();
  const radarCache = new Map();
  const artKey = (targetId, urlKey) => `${targetId}\u001f${urlKey}`;

  return {
    async getTarget(id) { return targets.get(id) || null; },
    async putTarget(record) { targets.set(record.id, { ...record }); return record; },
    async deleteTarget(id) { targets.delete(id); },
    async getArticle(targetId, urlKey) { return articles.get(artKey(targetId, urlKey)) || null; },
    async putArticle(record) {
      const targetId = record.targetId ?? record.key?.[0];
      const urlKey = record.urlKey ?? record.key?.[1];
      const normalized = { ...record, targetId, urlKey, key: [targetId, urlKey] };
      articles.set(artKey(targetId, urlKey), normalized);
      return normalized;
    },
    async getEventStates(targetId, urlKey) {
      return [...(eventStates.get(artKey(targetId, urlKey)) || [])];
    },
    async replaceEventStates(targetId, urlKey, states) {
      const dedup = new Map();
      for (const s of (states || [])) {
        dedup.set(s.eventId, { ...s, targetId, urlKey, key: [targetId, urlKey, s.eventId] });
      }
      eventStates.set(artKey(targetId, urlKey), [...dedup.values()]);
    },
    async getRadarCache(id) { return radarCache.get(id) || null; },
    async putRadarCache(id, payload) {
      const record = { ...payload, id };
      radarCache.set(id, record);
      return record;
    },
    async deleteRadarCache(id) { radarCache.delete(id); },
    async clearTargetData(targetId) {
      targets.delete(targetId);
      radarCache.delete(targetId);
      const prefix = `${targetId}\u001f`;
      for (const k of [...articles.keys()]) if (k.startsWith(prefix)) articles.delete(k);
      for (const k of [...eventStates.keys()]) if (k.startsWith(prefix)) eventStates.delete(k);
    },
  };
}

export function createIdbVaultStorage(idbFactory = globalThis.indexedDB) {
  let dbPromise = null;

  const openDb = () => {
    if (!idbFactory) return Promise.reject(codedError('IndexedDB 不可用', 'STORAGE_UNAVAILABLE'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const r = idbFactory.open(VAULT_DB_NAME, VAULT_DB_VERSION);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('targets')) {
          db.createObjectStore('targets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('articles')) {
          const store = db.createObjectStore('articles', { keyPath: 'key' });
          store.createIndex('targetId', 'targetId');
        }
        if (!db.objectStoreNames.contains('eventStates')) {
          const store = db.createObjectStore('eventStates', { keyPath: 'key' });
          store.createIndex('targetArticle', ['targetId', 'urlKey']);
          store.createIndex('targetId', 'targetId');
        }
        if (!db.objectStoreNames.contains('radarCache')) {
          db.createObjectStore('radarCache', { keyPath: 'id' });
        }
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => {
        dbPromise = null;
        reject(r.error);
      };
    });
    return dbPromise;
  };

  return {
    async getTarget(id) {
      const db = await openDb();
      const tx = db.transaction('targets', 'readonly');
      const res = await reqPromise(tx.objectStore('targets').get(id));
      await txDone(tx);
      return res || null;
    },
    async putTarget(record) {
      const db = await openDb();
      const tx = db.transaction('targets', 'readwrite');
      tx.objectStore('targets').put(record);
      await txDone(tx);
      return record;
    },
    async deleteTarget(id) {
      const db = await openDb();
      const tx = db.transaction('targets', 'readwrite');
      tx.objectStore('targets').delete(id);
      await txDone(tx);
    },
    async getArticle(targetId, urlKey) {
      const db = await openDb();
      const tx = db.transaction('articles', 'readonly');
      const res = await reqPromise(tx.objectStore('articles').get([targetId, urlKey]));
      await txDone(tx);
      return res || null;
    },
    async putArticle(record) {
      const targetId = record.targetId ?? record.key?.[0];
      const urlKey = record.urlKey ?? record.key?.[1];
      const normalized = { ...record, targetId, urlKey, key: [targetId, urlKey] };
      const db = await openDb();
      const tx = db.transaction('articles', 'readwrite');
      tx.objectStore('articles').put(normalized);
      await txDone(tx);
      return normalized;
    },
    async getEventStates(targetId, urlKey) {
      const db = await openDb();
      const tx = db.transaction('eventStates', 'readonly');
      const res = await reqPromise(tx.objectStore('eventStates').index('targetArticle').getAll([targetId, urlKey]));
      await txDone(tx);
      return res || [];
    },
    async replaceEventStates(targetId, urlKey, states) {
      const db = await openDb();
      const tx = db.transaction('eventStates', 'readwrite');
      const store = tx.objectStore('eventStates');
      const existing = await reqPromise(store.index('targetArticle').getAllKeys([targetId, urlKey]));
      for (const k of existing) store.delete(k);
      for (const s of (states || [])) {
        store.put({ ...s, targetId, urlKey, key: [targetId, urlKey, s.eventId] });
      }
      await txDone(tx);
    },
    async getRadarCache(id) {
      const db = await openDb();
      const tx = db.transaction('radarCache', 'readonly');
      const res = await reqPromise(tx.objectStore('radarCache').get(id));
      await txDone(tx);
      return res || null;
    },
    async putRadarCache(id, payload) {
      const record = { ...payload, id };
      const db = await openDb();
      const tx = db.transaction('radarCache', 'readwrite');
      tx.objectStore('radarCache').put(record);
      await txDone(tx);
      return record;
    },
    async deleteRadarCache(id) {
      const db = await openDb();
      const tx = db.transaction('radarCache', 'readwrite');
      tx.objectStore('radarCache').delete(id);
      await txDone(tx);
    },
    async clearTargetData(targetId) {
      const db = await openDb();
      const tx = db.transaction(['targets', 'articles', 'eventStates', 'radarCache'], 'readwrite');
      tx.objectStore('targets').delete(targetId);
      tx.objectStore('radarCache').delete(targetId);
      const artKeys = await reqPromise(tx.objectStore('articles').index('targetId').getAllKeys(targetId));
      for (const k of artKeys) tx.objectStore('articles').delete(k);
      const evKeys = await reqPromise(tx.objectStore('eventStates').index('targetId').getAllKeys(targetId));
      for (const k of evKeys) tx.objectStore('eventStates').delete(k);
      await txDone(tx);
    },
  };
}

let defaultStorage = null;

export function setVaultStorage(adapter) {
  defaultStorage = adapter || null;
}

export function getVaultStorage() {
  if (!defaultStorage) defaultStorage = createIdbVaultStorage();
  return defaultStorage;
}

// ---------------- 3 秒权限超时守卫 ----------------

/**
 * 在 3 秒超时保护内查询句柄权限，防止离线网络盘/外置盘导致 `queryPermission` 永久挂起。
 * 超时返回 `'timeout'`，调用方统一视作 `NEEDS_REAUTH`。
 */
export async function queryHandlePermission(handle, { mode = 'readwrite', timeoutMs = PERMISSION_TIMEOUT_MS } = {}) {
  if (!handle || typeof handle.queryPermission !== 'function') return 'prompt';
  const wait = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : PERMISSION_TIMEOUT_MS;
  let timer;
  try {
    const queryTask = Promise.resolve().then(() => handle.queryPermission({ mode })).catch(() => 'denied');
    const timeoutTask = new Promise((resolve) => {
      timer = setTimeout(() => resolve('timeout'), wait);
    });
    return await Promise.race([queryTask, timeoutTask]);
  } finally {
    clearTimeout(timer);
  }
}

async function assertPermission(handle, { mode = 'readwrite', timeoutMs = PERMISSION_TIMEOUT_MS } = {}) {
  const permission = await queryHandlePermission(handle, { mode, timeoutMs });
  if (permission !== 'granted') {
    const message = permission === 'timeout'
      ? '文件夹权限检查超时（磁盘可能未挂载），请重新授权笔记库文件夹'
      : '文件夹授权已失效或尚未授予，请一键重新授权笔记库文件夹';
    throw codedError(message, 'NEEDS_REAUTH', { permission });
  }
  return permission;
}

// ---------------- 目标目录管理 ----------------

export async function chooseVaultTarget({
  mode = 'obsidian',
  picker = globalThis.showDirectoryPicker,
  storage,
  permissionTimeoutMs = PERMISSION_TIMEOUT_MS,
} = {}) {
  const cleanMode = normalizeMode(mode);
  if (typeof picker !== 'function') {
    throw codedError('当前浏览器不支持 File System Access 文件夹同步，可使用 Obsidian URI 或下载 Markdown', 'FS_UNSUPPORTED');
  }
  const handle = await picker({ id: `contextflow-${cleanMode}-vault`, mode: 'readwrite' });
  const store = storage || getVaultStorage();
  const prev = await store.getTarget(cleanMode);
  await store.putTarget({
    id: cleanMode,
    handle,
    name: handle.name || cleanMode,
    mode: cleanMode,
    updatedAt: Date.now(),
  });
  if (prev && prev.name !== handle.name) {
    await store.deleteRadarCache(cleanMode);
  }
  return getVaultStatus({ mode: cleanMode, storage: store, permissionTimeoutMs });
}

export async function saveVaultTargetHandle({
  mode = 'obsidian',
  handle,
  name,
  storage,
  permissionTimeoutMs = PERMISSION_TIMEOUT_MS,
} = {}) {
  const cleanMode = normalizeMode(mode);
  if (!handle) throw codedError('缺少文件夹句柄', 'NO_VAULT_TARGET');
  const store = storage || getVaultStorage();
  await store.putTarget({
    id: cleanMode,
    handle,
    name: name || handle.name || cleanMode,
    mode: cleanMode,
    updatedAt: Date.now(),
  });
  return getVaultStatus({ mode: cleanMode, storage: store, permissionTimeoutMs });
}

export async function reauthorizeVaultTarget({ mode = 'obsidian', storage, permissionTimeoutMs = PERMISSION_TIMEOUT_MS } = {}) {
  const cleanMode = normalizeMode(mode);
  const store = storage || getVaultStorage();
  const target = await store.getTarget(cleanMode);
  if (!target?.handle) {
    throw codedError('尚未选择笔记库文件夹', 'NO_VAULT_TARGET');
  }
  if (typeof target.handle.requestPermission !== 'function') {
    throw codedError('当前环境不支持重新申请目录权限', 'FS_UNSUPPORTED');
  }
  const permission = await target.handle.requestPermission({ mode: 'readwrite' });
  if (permission !== 'granted') {
    throw codedError('未获得文件夹读写权限', 'NEEDS_REAUTH', { permission });
  }
  await store.putTarget({ ...target, updatedAt: Date.now() });
  return getVaultStatus({ mode: cleanMode, storage: store, permissionTimeoutMs });
}

export async function getVaultStatus({ mode = 'obsidian', storage, permissionTimeoutMs = PERMISSION_TIMEOUT_MS } = {}) {
  const cleanMode = normalizeMode(mode);
  const store = storage || getVaultStorage();
  const supported = typeof globalThis.showDirectoryPicker === 'function' || typeof globalThis.FileSystemDirectoryHandle === 'function';
  const target = await store.getTarget(cleanMode);
  const cache = await store.getRadarCache(cleanMode);
  if (!target?.handle) {
    return {
      ok: true,
      configured: false,
      supported,
      mode: cleanMode,
      name: '',
      permission: 'prompt',
      needsReauth: false,
      noteCount: 0,
      scannedAt: 0,
      updatedAt: 0,
    };
  }
  const permission = await queryHandlePermission(target.handle, { mode: 'readwrite', timeoutMs: permissionTimeoutMs });
  return {
    ok: true,
    configured: true,
    supported: true,
    mode: cleanMode,
    name: target.name || target.handle.name || '',
    permission,
    needsReauth: permission !== 'granted',
    noteCount: Number(cache?.noteCount) || 0,
    scannedAt: Number(cache?.scannedAt) || 0,
    updatedAt: Number(target.updatedAt) || 0,
  };
}

export async function clearVaultTarget({ mode = 'obsidian', storage } = {}) {
  const cleanMode = normalizeMode(mode);
  const store = storage || getVaultStorage();
  await store.clearTargetData(cleanMode);
  return { ok: true, mode: cleanMode };
}

// ---------------- 增量 Vault 目录扫描 ----------------

async function* iterDirectory(dirHandle) {
  if (typeof dirHandle.values === 'function') {
    for await (const entry of dirHandle.values()) yield entry;
    return;
  }
  if (typeof dirHandle.entries === 'function') {
    for await (const [, entry] of dirHandle.entries()) yield entry;
  }
}

function shouldSkipEntryName(name) {
  if (!name) return true;
  if (name.startsWith('.')) return true;
  if (SKIP_DIR_NAMES.has(name)) return true;
  return false;
}

/**
 * 递归扫描笔记库目录中的 `.md` 文件：
 * - 自动跳过 `.obsidian`、`.trash`、`.git`、`node_modules` 与所有点开头隐藏项。
 * - 对比 `prevFileMeta[relPath]` 的 `(size, lastModified)`，未变动文件跳过正文读取。
 */
export async function scanVaultDirectory(
  handle,
  {
    prevFileMeta = {},
    maxFiles = DEFAULT_MAX_SCAN_FILES,
    maxFileBytes = DEFAULT_MAX_FILE_BYTES,
  } = {},
) {
  if (!handle) throw codedError('缺少笔记库目录句柄', 'NO_VAULT_TARGET');
  const fileMeta = {};
  const changedNotes = [];
  let unchangedCount = 0;
  let totalFiles = 0;
  let skippedOversized = 0;
  let truncated = false;

  const walk = async (dir, prefix) => {
    for await (const entry of iterDirectory(dir)) {
      if (totalFiles >= maxFiles) {
        truncated = true;
        return;
      }
      const name = entry?.name || '';
      if (shouldSkipEntryName(name)) continue;

      const relPath = prefix ? `${prefix}/${name}` : name;
      if (entry.kind === 'directory') {
        await walk(entry, relPath);
        if (truncated) return;
        continue;
      }
      if (entry.kind !== 'file' || !/\.md$/i.test(name)) continue;

      let file;
      try {
        file = await entry.getFile();
      } catch {
        continue;
      }

      const size = Number(file?.size ?? 0);
      const lastModified = Number(file?.lastModified ?? 0);
      if (size > maxFileBytes) {
        skippedOversized++;
        continue;
      }

      totalFiles++;
      const prev = Object.prototype.hasOwnProperty.call(prevFileMeta, relPath) ? prevFileMeta[relPath] : null;
      if (prev && prev.size === size && prev.lastModified === lastModified) {
        fileMeta[relPath] = prev;
        unchangedCount++;
        continue;
      }

      let content = '';
      try {
        content = await file.text();
      } catch {
        continue;
      }
      fileMeta[relPath] = { size, lastModified };
      changedNotes.push(parseMarkdownNote(relPath, content, { mtimeMs: lastModified }));
    }
  };

  await walk(handle, '');

  const removedPaths = [];
  for (const prevPath of Object.keys(prevFileMeta || {})) {
    if (!Object.prototype.hasOwnProperty.call(fileMeta, prevPath)) {
      removedPaths.push(prevPath);
    }
  }

  return {
    changedNotes,
    removedPaths,
    unchangedCount,
    fileMeta,
    totalFiles,
    skippedOversized,
    truncated,
  };
}

/** 扫描已绑定的 Vault 目录并增量更新 IndexedDB 中的 BM25 索引缓存。 */
export async function scanAndIndexVault({
  mode = 'obsidian',
  force = false,
  maxFiles = DEFAULT_MAX_SCAN_FILES,
  maxFileBytes = DEFAULT_MAX_FILE_BYTES,
  storage,
  permissionTimeoutMs = PERMISSION_TIMEOUT_MS,
} = {}) {
  const cleanMode = normalizeMode(mode);
  const store = storage || getVaultStorage();
  const target = await store.getTarget(cleanMode);
  if (!target?.handle) {
    throw codedError('尚未选择笔记库文件夹', 'NO_VAULT_TARGET');
  }
  await assertPermission(target.handle, { mode: 'read', timeoutMs: permissionTimeoutMs });

  const prevCache = force ? null : await store.getRadarCache(cleanMode);
  const scan = await scanVaultDirectory(target.handle, {
    prevFileMeta: prevCache?.fileMeta || {},
    maxFiles,
    maxFileBytes,
  });

  const index = (prevCache?.index && !force)
    ? updateVaultIndex(prevCache.index, { upserted: scan.changedNotes, removedPaths: scan.removedPaths })
    : buildVaultIndex(scan.changedNotes);

  const scannedAt = Date.now();
  await store.putRadarCache(cleanMode, {
    index,
    fileMeta: scan.fileMeta,
    scannedAt,
    noteCount: index.docCount,
  });

  return {
    ok: true,
    mode: cleanMode,
    vaultName: target.name || target.handle.name || '',
    noteCount: index.docCount,
    scanned: scan.changedNotes.length,
    unchanged: scan.unchangedCount,
    removed: scan.removedPaths.length,
    skippedOversized: scan.skippedOversized,
    truncated: scan.truncated,
    scannedAt,
    index,
  };
}

/** 查询 Vault Radar 共鸣结果（优先复用热缓存，过期或缺失时增量扫描）。 */
export async function queryVault({
  mode = 'obsidian',
  query = {},
  autoScan = true,
  maxCacheAgeMs = 5 * 60 * 1000,
  storage,
  permissionTimeoutMs = PERMISSION_TIMEOUT_MS,
} = {}) {
  const cleanMode = normalizeMode(mode);
  const store = storage || getVaultStorage();
  const target = await store.getTarget(cleanMode);
  if (!target?.handle) {
    return { ok: true, configured: false, mode: cleanMode, vaultName: '', noteCount: 0, scannedAt: 0, matches: [] };
  }

  let cache = await store.getRadarCache(cleanMode);
  let needsReauth = false;
  const stale = !cache?.index || (autoScan && (Date.now() - (cache.scannedAt || 0) > maxCacheAgeMs));

  if (stale && autoScan) {
    try {
      const fresh = await scanAndIndexVault({ mode: cleanMode, storage: store, permissionTimeoutMs });
      cache = { index: fresh.index, scannedAt: fresh.scannedAt, noteCount: fresh.noteCount };
    } catch (err) {
      if (err?.code === 'NEEDS_REAUTH') {
        needsReauth = true;
        if (!cache?.index) {
          return {
            ok: false,
            configured: true,
            needsReauth: true,
            code: 'NEEDS_REAUTH',
            error: err.message,
            mode: cleanMode,
            vaultName: target.name || '',
            noteCount: 0,
            scannedAt: 0,
            matches: [],
          };
        }
      } else {
        throw err;
      }
    }
  }

  const vaultName = cleanMode === 'obsidian' ? (target.name || target.handle.name || '') : '';
  const matches = cache?.index
    ? queryVaultRadar(cache.index, { ...query, vaultName })
    : [];

  return {
    ok: true,
    configured: true,
    needsReauth,
    mode: cleanMode,
    vaultName,
    noteCount: Number(cache?.noteCount || cache?.index?.docCount) || 0,
    scannedAt: Number(cache?.scannedAt) || 0,
    matches,
  };
}

// ---------------- 单文件增量同步 ----------------

let syncMutex = Promise.resolve();
const withSyncLock = (fn) => {
  if (globalThis.navigator?.locks?.request) {
    return globalThis.navigator.locks.request('contextflow-vault-fsa-sync', fn);
  }
  const next = syncMutex.then(fn, fn);
  syncMutex = next.catch(() => {});
  return next;
};

async function readTextFile(dir, name) {
  try {
    const fh = await dir.getFileHandle(name);
    const file = await fh.getFile();
    return await file.text();
  } catch (e) {
    if (e?.name === 'NotFoundError') return '';
    throw e;
  }
}

async function writeFileContent(dir, name, content) {
  const fh = await dir.getFileHandle(name, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

async function recoverArticleFileName(dir, urlKey) {
  for await (const entry of iterDirectory(dir)) {
    if (entry.kind !== 'file' || !/\.md$/i.test(entry.name || '')) continue;
    try {
      const text = await (await entry.getFile()).text();
      if (hasArticleMarker(text, urlKey)) return entry.name;
    } catch { /* skip unreadable */ }
  }
  return null;
}

async function resolveEventAssets(events, dir, getAssetBlob) {
  const ids = [...new Set((events || []).flatMap((ev) => [
    ...assetIds(ev.value),
    ...assetIds(ev.extra?.supplement),
  ]))];
  if (!ids.length) return events;
  if (typeof getAssetBlob !== 'function') {
    throw codedError('缺少附件读取回调，无法导出图文图片', 'ASSET_READER_MISSING');
  }

  let assetsDir = await dir.getDirectoryHandle('assets', { create: true });
  assetsDir = await assetsDir.getDirectoryHandle('contextflow', { create: true });

  const resolvedMap = new Map();
  for (const id of ids) {
    const raw = await getAssetBlob(id);
    const blob = raw instanceof Blob ? raw : raw?.blob;
    const mime = raw instanceof Blob ? raw.type : (raw?.mime || blob?.type || '');
    if (!blob) throw codedError(`附件不存在：${id}`, 'ASSET_MISSING');
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg';
    const fileName = `${id}.${ext}`;
    await writeFileContent(assetsDir, fileName, blob);
    resolvedMap.set(id, encodeURI(`assets/contextflow/${fileName}`));
  }

  return events.map((ev) => ({
    ...ev,
    value: replaceAssetTokens(ev.value, (id) => resolvedMap.get(id)),
    extra: ev.extra
      ? { ...ev.extra, supplement: replaceAssetTokens(ev.extra.supplement, (id) => resolvedMap.get(id)) }
      : ev.extra,
  }));
}

/** 临时剥离受管的原文摘存块，防止干扰 markdown-sync 的节边界计算。 */
function splitManagedClipBlock(text) {
  const src = String(text || '');
  const start = src.indexOf(CLIP_BEGIN);
  if (start < 0) return { base: src, clipBlock: '' };
  const end = src.indexOf(CLIP_END, start + CLIP_BEGIN.length);
  if (end < 0) return { base: src, clipBlock: '' };
  const clipBlock = src.slice(start, end + CLIP_END.length).trim();
  const before = src.slice(0, start).trimEnd();
  const after = src.slice(end + CLIP_END.length).trimStart();
  const base = [before, after].filter(Boolean).join('\n\n') + (before || after ? '\n' : '');
  return { base, clipBlock };
}

function buildManagedClipBlock(articleText, locale = 'zh') {
  const clean = String(articleText || '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return '';
  const isEn = String(locale || 'zh').toLowerCase().startsWith('en');
  const heading = isEn ? '## Clipped Article' : '## 原文摘存';
  const summary = isEn ? 'Expand clipped article' : '展开原文摘存';
  return [
    CLIP_BEGIN,
    heading,
    '',
    '<details>',
    `<summary>${summary}</summary>`,
    '',
    clean,
    '',
    '</details>',
    CLIP_END,
  ].join('\n');
}

/** 在包含洁净原文摘存时，确保 YAML frontmatter 补齐 title / source / created 字段而不破坏用户已有字段。 */
function enrichFrontmatterForClip(text, { title, url, firstDay }) {
  const src = String(text || '');
  if (!src.startsWith('---\n')) return src;
  const end = src.indexOf('\n---\n', 4);
  if (end < 0) return src;
  const fmBlock = src.slice(4, end);
  const rest = src.slice(end);
  const lines = fmBlock.split('\n');
  const existingKeys = new Set(
    lines.map((l) => l.match(/^([A-Za-z0-9_-]+)\s*:/)?.[1]).filter(Boolean),
  );
  const additions = [];
  if (title && !existingKeys.has('title')) additions.push(`title: ${JSON.stringify(String(title).replace(/\s+/g, ' ').trim())}`);
  if (url && !existingKeys.has('source')) additions.push(`source: ${JSON.stringify(String(url))}`);
  if (firstDay && !existingKeys.has('created')) additions.push(`created: ${firstDay}`);
  if (!additions.length) return src;
  return `---\n${fmBlock}\n${additions.join('\n')}${rest}`;
}

/**
 * 零桌面端直写单文件同步到授权的 Obsidian Vault / Markdown 文件夹。
 */
export async function syncArticleToVault({
  mode = 'obsidian',
  article = {},
  events = [],
  getAssetBlob,
  includeCleanArticle = false,
  locale = 'zh',
  storage,
  permissionTimeoutMs = PERMISSION_TIMEOUT_MS,
} = {}) {
  return withSyncLock(async () => {
    const cleanMode = normalizeMode(mode);
    const store = storage || getVaultStorage();
    const target = await store.getTarget(cleanMode);
    if (!target?.handle) {
      throw codedError(`尚未选择${cleanMode === 'obsidian' ? ' Obsidian Vault' : '本地 Markdown 文件夹'}`, 'NO_VAULT_TARGET');
    }
    await assertPermission(target.handle, { mode: 'readwrite', timeoutMs: permissionTimeoutMs });

    const urlKey = article?.urlKey || events[0]?.urlKey || '';
    if (!urlKey) throw codedError('缺少文章标识 urlKey', 'NO_ARTICLE');
    const title = article?.title || events[0]?.title || urlKey;
    const url = article?.url || events[0]?.url || '';
    const hasClipText = Boolean(includeCleanArticle && String(article?.text || '').trim());
    if (!events.length && !hasClipText) {
      throw codedError('当前文章没有可同步的本地记录', 'NO_EVENTS');
    }

    const [mapping, allStates] = await Promise.all([
      store.getArticle(cleanMode, urlKey),
      store.getEventStates(cleanMode, urlKey),
    ]);

    const liveTimes = events.filter((e) => !e.deletedAt).map((e) => e.createdAt || Date.now());
    const firstDay = mapping?.firstDay || formatDay(Math.min(...(liveTimes.length ? liveTimes : [Date.now()])));

    let fileName = mapping?.fileName
      || await recoverArticleFileName(target.handle, urlKey)
      || initialFileName(title, urlKey);

    // 碰撞避让：已有同名文件且不含本文章 marker 时，缀上 urlKey 尾段，绝不覆盖他人笔记
    if (!mapping) {
      const existing = await readTextFile(target.handle, fileName);
      if (existing && !hasArticleMarker(existing, urlKey)) {
        const suffix = String(urlKey).replace(/[^a-z0-9]/gi, '').slice(-8) || 'cf';
        fileName = fileName.replace(/\.md$/i, `-${suffix}.md`);
      }
    }

    const rawBefore = await readTextFile(target.handle, fileName);
    const { base: beforeBase, clipBlock: existingClip } = splitManagedClipBlock(rawBefore);
    const previous = new Map(allStates.map((x) => [x.eventId, x]));
    const exportedEvents = await resolveEventAssets(events, target.handle, getAssetBlob);

    const merged = mergeArticleDocument(beforeBase, { title, url, urlKey, firstDay }, exportedEvents, previous);
    let finalDoc = merged.text;

    if (includeCleanArticle) {
      finalDoc = enrichFrontmatterForClip(finalDoc, { title, url, firstDay });
    }

    const desiredClip = hasClipText ? buildManagedClipBlock(article.text, locale) : existingClip;
    if (desiredClip) {
      finalDoc = `${finalDoc.trimEnd()}\n\n${desiredClip}\n`;
    }
    const clipChanged = desiredClip !== existingClip;

    if (finalDoc !== rawBefore) {
      await writeFileContent(target.handle, fileName, finalDoc);
    }

    const nowMs = Date.now();
    await store.putArticle({ targetId: cleanMode, urlKey, fileName, firstDay, updatedAt: nowMs });
    await store.replaceEventStates(cleanMode, urlKey, merged.states);

    const indexName = `${firstDay}.md`;
    const oldIndex = await readTextFile(target.handle, indexName);
    const indexResult = mergeDateIndex(oldIndex, { firstDay, urlKey, title, fileName, mode: cleanMode });
    if (indexResult.changed) {
      await writeFileContent(target.handle, indexName, indexResult.text);
    }

    // 同步后顺手增量刷新热缓存，保证 Vault Radar 立即感知新落盘笔记且保持防自引用信息最新
    const cache = await store.getRadarCache(cleanMode);
    if (cache?.index) {
      const updatedNote = parseMarkdownNote(fileName, finalDoc, { mtimeMs: nowMs });
      const nextIndex = updateVaultIndex(cache.index, { upserted: [updatedNote] });
      const nextMeta = {
        ...(cache.fileMeta || {}),
        [fileName]: { size: new TextEncoder().encode(finalDoc).byteLength, lastModified: nowMs },
      };
      await store.putRadarCache(cleanMode, {
        index: nextIndex,
        fileMeta: nextMeta,
        scannedAt: cache.scannedAt || nowMs,
        noteCount: nextIndex.docCount,
      });
    }

    const docChanged = finalDoc !== rawBefore;
    const files = [];
    if (docChanged) files.push(fileName);
    if (indexResult.changed) files.push(indexName);

    return {
      ok: true,
      backend: cleanMode,
      fileName,
      indexName,
      inserted: merged.inserted,
      updated: merged.updated,
      deleted: merged.deleted,
      preserved: merged.preserved,
      conflicts: merged.conflicts,
      sourceChanged: merged.sourceChanged,
      clipChanged,
      files,
    };
  });
}

/** 零配置兜底：通过 obsidian://new URI 一键新建笔记（兼容 vaultName 与 vault 参数）。 */
export function buildObsidianNewUri({ title, markdown, vaultName = '', vault = '', maxEncodedChars } = {}) {
  return buildCoreObsidianNewUri({
    title,
    markdown,
    vault: vaultName || vault || '',
    maxEncodedChars,
  });
}
