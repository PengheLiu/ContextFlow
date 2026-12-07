// 本地服务客户端。X-ContextFlow 头是安全模型的一半（强制预检），每个请求都必须带。
// 服务不可达时写入 IndexedDB 操作队列；localStorage outbox 只作旧环境降级。
import {
  available as offlineAvailable, saveOfflineEvents, tombstoneOfflineEvents,
  claimOperations, acknowledgeOperations, releaseOperations, operationCount,
  migrateLegacyOutbox, listPendingAssets, markOfflineAssetUploaded, saveOfflineAsset,
} from './offline-store.js';
import { browserStorage } from './browser-storage.js';
import { companionInfo } from './companion-info.js';
import { readJobStream } from './job-stream.js';

const BASE = 'http://127.0.0.1:7317';
const OUTBOX = 'contextflow:outbox';

// 改名前的键是 ctxit:*。一次性搬过来，否则未推送的 outbox 和面板偏好会凭空消失。
(function migrateLegacyKeys() {
  try {
    const storage = browserStorage();
    for (const k of Object.keys(storage)) {
      if (!k.startsWith('ctxit:')) continue;
      const nk = 'contextflow:' + k.slice('ctxit:'.length);
      if (storage.getItem(nk) === null) storage.setItem(nk, storage.getItem(k));
      storage.removeItem(k);
    }
  } catch { /* 隐私模式下 localStorage 不可用，忽略 */ }
})();

// 构建时由 tools/build.mjs 从 ~/.contextflow/config.json 注入。
// allowAnyOrigin 打开后 X-ContextFlow 已拦不住任何 origin，token 是唯一防线。
// 注意：MAIN world 与页面共享 JS 堆，恶意页面理论上可在我方脚本前 hook fetch 窃取它 ——
// 这是userscript 载体的固有弱点，迁到扩展后 fetch 发生在 service worker，页面碰不到。
const TOKEN = typeof __CONTEXTFLOW_TOKEN__ === 'string' ? __CONTEXTFLOW_TOKEN__ : '';

const HEADERS = {
  'Content-Type': 'application/json',
  'X-ContextFlow': '1',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

/**
 * 传输层。整个客户端的网络访问都收敛在这一个函数上，所以换载体只需换它。
 *
 * 默认实现直接 fetch —— userscript 用这条，token 编译进产物、和页面共享 JS 堆。
 * 扩展载体调 setTransport() 换成"转发给 service worker"：token 只存在于 SW 里，
 * 页面完全碰不到，于是服务端可以关掉 allowAnyOrigin、只白名单一个扩展 id。
 *
 * @returns {Promise<{status:number, body:object}>} 不抛网络错误，由 call() 统一判定
 */
let transport = async (path, init = {}) => {
  const res = await fetch(BASE + path, {
    ...init, headers: { ...HEADERS, ...(init.headers || {}) },
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};

let streamTransport = async (id, onJob, signal) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 15000);
  try {
    if (signal?.aborted) abort();
    const response = await fetch(`${BASE}/jobs/${encodeURIComponent(id)}/stream`, {
      headers: HEADERS, signal: controller.signal, redirect: 'error',
    });
    clearTimeout(timer);
    await readJobStream(response, onJob, { signal: controller.signal });
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); controller.abort(); }
};

// A replacement transport must opt into streaming separately: never leak a
// fallback request or compiled credential into the page's fetch implementation.
export function setTransport(fn) { transport = fn; streamTransport = null; }
export function setStreamTransport(fn) { streamTransport = fn; }

const readOutbox = () => {
  try { return JSON.parse(browserStorage().getItem(OUTBOX) || '[]'); } catch { return []; }
};
const writeOutbox = (list) => {
  try { browserStorage().setItem(OUTBOX, JSON.stringify(list.slice(-500))); } catch { /* 配额满，丢弃最旧 */ }
};

async function call(path, init = {}) {
  const { status, body } = await transport(path, init);
  if (status < 200 || status >= 300) {
    throw Object.assign(new Error(body?.error || `HTTP ${status}`), { status, code: body?.code });
  }
  return body ?? {};
}

export async function health() { return call('/health'); }

const blobToBase64 = async (blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(binary);
};

const base64ToBlob = (data, mime) => {
  const binary = atob(String(data || '')), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
};

/** 附件与事件分开上传，避免图片 Base64 进入事件流、SQLite 文本列和 outbox。 */
export async function pushAsset(asset) {
  const data = await blobToBase64(asset.blob);
  const { asset: saved } = await call('/assets', {
    method: 'POST', body: JSON.stringify({ id: asset.id, mime: asset.mime, name: asset.name, data }),
  });
  await markOfflineAssetUploaded(asset.id);
  return saved;
}

export async function flushAssets() {
  const pending = await listPendingAssets();
  let uploaded = 0;
  for (const asset of pending) {
    try { await pushAsset(asset); uploaded++; }
    catch { break; }
  }
  return uploaded;
}

export async function fetchAsset(id) {
  const { asset } = await call(`/assets/${encodeURIComponent(id)}`);
  if (!asset?.data) throw new Error('附件响应缺少图片数据');
  return saveOfflineAsset(base64ToBlob(asset.data, asset.mime), { ...asset, uploadedAt: Date.now() });
}

export async function fetchEvents(urlKey) {
  const { events } = await call(`/events?urlKey=${encodeURIComponent(urlKey)}`);
  return events;
}

/**
 * 先原子落 IDB，再尝试直达服务。失败时 queued 操作保留；成功后由 flush 的 lease ack。
 * 调用方可先把 UI 更新，不会再出现镜像已写、outbox 因配额丢失的裂缝。
 */
export async function pushEvents(events, { onLocalSaved } = {}) {
  if (!events.length) return true;
  if (offlineAvailable()) {
    await saveOfflineEvents(events);
    onLocalSaved?.();
    const flushed = await flushOutbox();
    return flushed > 0 || await outboxSize() === 0;
  }
  try {
    await call('/events', { method: 'POST', body: JSON.stringify({ events }) });
    onLocalSaved?.();
    return true;
  } catch (e) {
    console.warn('[ContextFlow] 推送失败，已入降级 outbox：', e.message);
    writeOutbox([...readOutbox(), ...events]);
    onLocalSaved?.();
    return false;
  }
}

/** 删除也作为 tombstone 排队，不再 best-effort 后丢失。 */
export async function deleteEvent(event) {
  if (offlineAvailable() && event?.id) {
    await tombstoneOfflineEvents([event]);
    return (await flushOutbox()) > 0;
  }
  const id = typeof event === 'string' ? event : event?.id;
  try { await call(`/events/${encodeURIComponent(id)}`, { method: 'DELETE' }); return true; }
  catch (e) { console.warn('[ContextFlow] 删除未同步：', e.message); return false; }
}

const OWNER = `tab:${Math.random().toString(36).slice(2)}`;
let legacyImported = false;

async function importLegacyOutbox() {
  if (!offlineAvailable() || legacyImported) return;
  await migrateLegacyOutbox(readOutbox());
  legacyImported = true;
}

/** lease claim + token ack：并发 tab 不会清掉彼此新增的操作。 */
export async function flushOutbox() {
  if (offlineAvailable()) {
    await importLegacyOutbox();
    const claimed = await claimOperations(OWNER);
    if (!claimed.length) return 0;
    try {
      const events = claimed.map((o) => o.payload);
      await call('/events', { method: 'POST', body: JSON.stringify({ events }) });
      await acknowledgeOperations(claimed);
      // 旧 outbox 只在对应迁移操作得到服务端确认后清理；失败时原件仍可重试。
      if (readOutbox().length) writeOutbox([]);
      return claimed.length;
    } catch (e) {
      await releaseOperations(claimed, e);
      return 0;
    }
  }
  const pending = readOutbox();
  if (!pending.length) return 0;
  try {
    await call('/events', { method: 'POST', body: JSON.stringify({ events: pending }) });
    writeOutbox([]);
    return pending.length;
  } catch { return 0; }
}

export function outboxSize(urlKey) {
  return offlineAvailable() ? operationCount(urlKey) : readOutbox().length;
}

// ---- 配置界面 ----
export const getConfig = () => call('/config');
export const putConfig = (patch) => call('/config', { method: 'POST', body: JSON.stringify(patch) });
const companionUpdateError = () => Object.assign(new Error('本地服务尚不支持不保存配置的模型测试。请更新配套服务并重启；仅更新 Chrome 扩展不会更新本地服务。现有批注和笔记保留，无需重新配对。'), { status: 409, code: 'COMPANION_UPDATE_REQUIRED' });
async function modelDraftBody(draft) {
  if (draft === undefined) return '{}';
  const service = await health();
  if (!companionInfo(service).modelDraftSupported) throw companionUpdateError();
  return JSON.stringify({ translate: draft });
}
export async function listModels(draft) {
  return draft === undefined ? call('/llm/models')
    : call('/llm/models', { method: 'POST', body: await modelDraftBody(draft) });
}
export async function testModel(draft) {
  try { return await call('/llm/test', { method: 'POST', body: await modelDraftBody(draft) }); }
  catch (error) {
    // 旧服务的本地路由 404，不是上游的密钥/模型错误；不能提示用户反复改密钥。
    if (error.status === 404 && (error.code === 'ROUTE_NOT_FOUND' || /^无此路由 POST \/llm\/test$/.test(error.message))) {
      throw Object.assign(new Error('本地服务版本过旧，或更新代码后仍在运行旧进程，尚不支持模型连接测试。请更新配套服务并停止旧进程后重新启动；macOS 常驻服务可在服务目录执行 npm run service -- restart。仅更新 Chrome 扩展不会更新本地服务，无需重新配对或填写密钥。'), { status: 404, code: 'COMPANION_UPDATE_REQUIRED' });
    }
    throw error;
  }
}
export const listNotebooks = () => call('/siyuan/notebooks');
export const listVaults = () => call('/obsidian/vaults');
export const listFolders = (backend) => call(`/fs/folders?backend=${encodeURIComponent(backend)}`);
export const listPaths = (notebook) => call(`/siyuan/paths?notebook=${encodeURIComponent(notebook)}`);

/** 触发思源按天汇总同步。day 省略则为今天。 */
/**
 * 触发同步。不再有 day 参数 —— 同步单位是**文章**，一篇文章跨多少天读
 * 都汇到它自己那一个文档里。urlKey 可限定只同步当前这篇。
 */
export async function sync(urlKey) {
  return call('/sync', { method: 'POST', body: JSON.stringify(urlKey ? { urlKey } : {}) });
}

/** offset = 选区在归一化正文中的起始字符偏移，服务端据此决定要喂到第几段 */
export async function translate(text, target, urlKey, offset) {
  return call('/translate', { method: 'POST', body: JSON.stringify({ text, target, urlKey, offset }) });
}

/**
 * 上传正文，作为该文章连续对话的首条消息。
 * 浏览器手里本来就有正文，让服务端/agent 再抓一遍既慢又多一个失败点。
 * 服务端按内容哈希去重，重复上传是廉价的。
 */
export async function putArticle({ urlKey, title, url, text }) {
  return call('/article', { method: 'POST', body: JSON.stringify({ urlKey, title, url, text }) });
}

export async function getJob(id) {
  const { job } = await call(`/jobs/${encodeURIComponent(id)}`);
  return job;
}

export async function cancelJob(id) {
  try { return (await call(`/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' })).canceled; }
  catch { return false; }
}

/** Watch an existing task. A disconnected stream only changes transport; it never resubmits work. */
export async function waitForJob(id, { onProgress, signal, initial, cancelOnAbort = true } = {}) {
  const aborted = () => Object.assign(new Error('已取消'), { code: 'ABORTED' });
  const finish = (job) => {
    if (job.status === 'done') return { result: job.result };
    if (job.status === 'error') throw Object.assign(new Error(job.error?.message || '作业失败'), { code: job.error?.code, status: 502 });
    if (job.status === 'canceled') throw aborted();
    onProgress?.(job); return null;
  };
  const cancel = () => { if (cancelOnAbort) void cancelJob(id); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    if (signal?.aborted) { cancel(); throw aborted(); }
    if (initial) { const done = finish(initial); if (done) return done.result; }
    if (streamTransport) {
      let terminal, latestRevision = -1;
      try {
        await streamTransport(id, (job) => {
          if (signal?.aborted || terminal || job.id !== id) return;
          if (Number.isFinite(job.revision) && job.revision <= latestRevision) return;
          latestRevision = job.revision ?? latestRevision;
          if (['done', 'error', 'canceled'].includes(job.status)) terminal = job;
          else onProgress?.(job);
        }, signal);
      } catch { /* Old service, worker reload, or interrupted stream: read the authoritative job. */ }
      if (signal?.aborted) throw aborted();
      if (terminal) return finish(terminal).result;
    }
    for (;;) {
      if (signal?.aborted) throw aborted();
      const job = await getJob(id);
      if (signal?.aborted) throw aborted();
      const done = finish(job); if (done) return done.result;
      await new Promise(resolve => {
        const timer = setTimeout(end, 1200);
        function end() { clearTimeout(timer); signal?.removeEventListener('abort', end); resolve(); }
        signal?.addEventListener('abort', end, { once: true });
      });
    }
  } finally { signal?.removeEventListener('abort', cancel); }
}

/** @param {boolean} [fresh] 手动点「检测」时绕过服务端缓存 */
/**
 * 速览：全文概述。与解释同一条对话，所以之后提问能接上。
 * 后端可能是 LLM（同步返回）或本地 agent（返回作业，需轮询）—— 与 explain 同构。
 */
export async function summarize({ urlKey, fresh, onProgress, signal } = {}) {
  const first = await call('/summary', {
    method: 'POST', body: JSON.stringify({ urlKey, fresh, async: true }),
  });
  if (signal?.aborted) {
    if (first.job?.id) cancelJob(first.job.id);
    throw Object.assign(new Error('已取消'), { code: 'ABORTED' });
  }
  if (first.mode !== 'job') return first;

  return waitForJob(first.job.id, { onProgress, signal, initial: first.job });
}

export async function detectAgents(fresh = false) {
  return call(`/agents/detect${fresh ? '?fresh=1' : ''}`);
}

export async function detectLocalModels() {
  return call('/llm/local-servers');
}

export async function testAgent(id, { draft, signal, onProgress } = {}) {
  const service = companionInfo(await health());
  if (!service.agentTestSupported) throw Object.assign(new Error('本地服务暂不支持 Agent 连接测试，请更新并重启配套服务；无需重新配对。'), { code:'COMPANION_UPDATE_REQUIRED', status:409 });
  if (draft && !service.agentDraftTestSupported) throw Object.assign(new Error('本地服务暂不支持 Agent 草稿测试，请更新并重启配套服务后重试；原有配置保留。'), { code:'COMPANION_UPDATE_REQUIRED', status:409 });
  if (draft && Object.hasOwn(draft, 'codexHome') && !service.codexHomeSupported) throw Object.assign(new Error('本地服务暂不支持选择 Codex 配置目录，请更新并重启配套服务后重试；原有配置保留。'), { code:'COMPANION_UPDATE_REQUIRED', status:409 });
  if (draft && (typeof draft !== 'object' || Array.isArray(draft) || Object.keys(draft).some(key => !['executable', 'profile', 'codexHome', 'proxyUrl'].includes(key)))) throw Object.assign(new Error('Agent 测试草稿只能包含程序路径、Codex 配置目录、代理地址和权限档'), { code:'BAD_INPUT' });
  if (draft && Object.hasOwn(draft, 'codexHome') && (id !== 'codex' || typeof draft.codexHome !== 'string')) throw Object.assign(new Error('Codex 配置目录仅适用于 Codex CLI'), { code:'BAD_INPUT' });
  if (signal?.aborted) throw Object.assign(new Error('已取消测试'), { code:'ABORTED' });
  const first = await call('/agents/test', { method:'POST', body:JSON.stringify({ id, ...draft }) });
  if (first.mode !== 'job' || !first.job?.id) throw new Error('Agent 测试响应无效，请更新配套服务');
  const jobId = first.job.id;
  const cancel = () => { cancelJob(jobId); };
  signal?.addEventListener('abort', cancel, { once:true });
  try {
    onProgress?.(first.job);
    for (;;) {
      if (signal?.aborted) { cancel(); throw Object.assign(new Error('已取消测试'), {code:'ABORTED'}); }
      const job = await getJob(jobId);
      if (signal?.aborted) continue;
      if (job.status === 'done') return job.result;
      if (job.status === 'error') throw Object.assign(new Error(job.error?.message || 'Agent 测试失败'), {code:job.error?.code,status:502});
      if (job.status === 'canceled') throw Object.assign(new Error('已取消测试'), {code:'ABORTED'});
      onProgress?.(job);
      await new Promise(resolve => setTimeout(resolve,800));
    }
  } finally { signal?.removeEventListener('abort', cancel); }
}

/**
 * 解释。后端可能是 LLM（同步返回结果）或本地 agent（返回作业，需轮询）。
 * 用 onProgress 回调把排队/进度报给浮层 —— agent 实测要几十秒，
 * 没有反馈用户会以为卡死。
 */
export async function explain({ text, question, urlKey, offset, fresh, onProgress, signal }) {
  const first = await call('/explain', {
    method: 'POST', body: JSON.stringify({ text, question, urlKey, offset, fresh, async: true }),
  });
  if (signal?.aborted) {
    if (first.job?.id) cancelJob(first.job.id);
    throw Object.assign(new Error('已取消'), { code: 'ABORTED' });
  }
  if (first.mode !== 'job') return first;          // LLM 路径，直接就是答案

  return waitForJob(first.job.id, { onProgress, signal, initial: first.job });
}
