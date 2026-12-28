import * as offline from '../src/core/offline-store.js';
import { assetIds } from '../src/core/assets.js';
import { encodeMessage, decodeMessage } from '../src/ext/rpc.js';
import { companionInfo } from '../src/core/companion-info.js';
import { readJobStream } from '../src/core/job-stream.js';
import { randomUUID } from '../src/core/uuid.js';
import { createExtensionUpdates } from '../src/ext/updates.js';
import {
  REVIEW_STORAGE_KEY, normalizeReviewState, shouldShowReviewPrompt,
  recordExportMilestone, snoozeReviewPrompt, dismissReviewPrompt,
} from '../src/core/review-prompt.js';
import { eventIdentityKey } from '../src/core/urlkey.js';
import { summarizeArticleCounts } from '../src/core/reading-records.js';
import {
  PROGRESS_STORAGE_KEY, normalizeProgressEntry, pruneProgressMap,
} from '../src/core/reading-progress.js';
import { installLoopbackDnrRules } from '../src/ext/direct-dnr.js';
import { createDirectRouter, isDirectMessage, DIRECT_STREAM_PORT_NAME } from '../src/ext/direct-router.js';
import { getDirectConfig, isDirectLlmConfigured, isDirectSiYuanConfigured } from '../src/ext/direct-config.js';
import { OFFSCREEN_TARGET } from '../src/ext/offscreen.js';

const BASE = 'http://127.0.0.1:7317';
const TOKEN = typeof __CONTEXTFLOW_TOKEN__ === 'string' ? __CONTEXTFLOW_TOKEN__ : '';
const OK_PATH = /^\/(health|events|assets|article|translate|explain|summary|jobs|config|llm|agents|obsidian|fs|siyuan|sync)(\/|\?|$)/;
const preferenceKeys = ['contextflow:ui', 'contextflow:ui-global', 'contextflow:pop', 'contextflow:blocklist'];
const globalPreferenceKeys = new Set(['contextflow:ui-global']);
const GLOBAL_UI_STORAGE_KEY = 'preferences:global:contextflow:ui-global';
const PENDING_JUMP_STORAGE_KEY = 'pendingSourceJumps';
const PENDING_JUMP_TTL_MS = 60 * 1000;
const INSTALLED_AT_KEY = 'installedAt';
const VAULT_PREFS_STORAGE_KEY = 'vaultPrefs';
const REAUTH_TIMEOUT_MS = 90 * 1000;
let nativeProbeCache = null;
let creatingOffscreen = null;
const pendingReauthRequests = new Map();

function currentExtensionVersion() {
  try {
    return typeof chrome.runtime?.getManifest === 'function' ? (chrome.runtime.getManifest()?.version || '') : '';
  } catch { return ''; }
}

export function validLoopbackBaseUrl(raw) {
  if (typeof raw !== 'string') return '';
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1' || u.pathname !== '/' || u.search || u.hash) return '';
    const port = Number(u.port || 80);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) return '';
    return `http://127.0.0.1:${port}`;
  } catch { return ''; }
}

/** 将 arXiv PDF 页面链接转换为对应的官方 HTML 精读版链接。 */
export function arxivPdfToHtmlUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  try {
    const u = new URL(rawUrl);
    if (!/^https?:$/.test(u.protocol) || !/(^|\.)arxiv\.org$/i.test(u.hostname)) return '';
    const m = u.pathname.match(/^\/pdf\/(\d{4}\.\d{4,5}(?:v\d+)?)(?:\.pdf)?\/?$/i);
    if (!m) return '';
    return `https://arxiv.org/html/${m[1]}`;
  } catch { return ''; }
}

function detectBrowserLabel() {
  const ua = String(globalThis.navigator?.userAgent || '');
  if (/Tabbit/i.test(ua)) return 'Tabbit';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/Vivaldi/i.test(ua)) return 'Vivaldi';
  if (/Arc\//i.test(ua)) return 'Arc';
  if (/Dia\//i.test(ua)) return 'Dia';
  if (/Brave/i.test(ua)) return 'Brave';
  return 'Chrome';
}
const offlineMethods = new Set([
  'saveOfflineEvents', 'tombstoneOfflineEvents', 'listOfflineEvents',
  'saveOfflineAsset', 'getOfflineAsset', 'listPendingAssets', 'markOfflineAssetUploaded',
  'claimOperations', 'acknowledgeOperations', 'releaseOperations', 'operationCount',
  'applyRemoteEvents', 'putOfflineArticle', 'getOfflineArticle',
  'migrateLegacyOutbox', 'migrateArticleMirror',
  'migrateArticleIdentity',
]);
const storageReady = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const UNINSTALL_FEEDBACK_URL = 'https://pengheliu.github.io/ContextFlow/feedback.html';
try {
  if (typeof chrome.runtime?.setUninstallURL === 'function') {
    Promise.resolve(chrome.runtime.setUninstallURL(UNINSTALL_FEEDBACK_URL)).catch(() => {});
  }
} catch {}
const updates = typeof chrome.runtime.getManifest === 'function'
  ? createExtensionUpdates({ chrome, storageReady }) : null;
if (updates) void updates.check();
void installLoopbackDnrRules({ chromeApi: chrome, extensionId: chrome.runtime?.id }).catch(() => {});
chrome.runtime.onStartup?.addListener?.(() => {
  void installLoopbackDnrRules({ chromeApi: chrome, extensionId: chrome.runtime?.id }).catch(() => {});
});

async function connectionInfo() {
  await storageReady;
  const { connection } = await chrome.storage.local.get('connection');
  return {
    token: connection ? connection.token || '' : TOKEN,
    baseUrl: validLoopbackBaseUrl(connection?.baseUrl) || BASE,
    connection,
  };
}

async function connectionToken() {
  return (await connectionInfo()).token;
}

async function instanceHeaders(token, instanceId) {
  if (instanceId === undefined) {
    const { connection } = await chrome.storage.local.get('connection');
    instanceId = connection?.token === token ? connection.instanceId : '';
  }
  return instanceId ? { 'X-ContextFlow-Instance': instanceId } : {};
}

async function fetchService(path, init = {}, token, instanceId, explicitBaseUrl) {
  if (typeof path !== 'string' || !OK_PATH.test(path) || path.includes('\\') || path.includes('..')) {
    return { status: 400, body: { error: `路径不被放行：${path}` } };
  }
  if (!token) return { status: 428, body: { error: 'AI 和笔记同步尚未开启，请在侧栏点击「连接桌面端」；批注和导出可直接使用', code: 'PAIRING_REQUIRED' } };
  if (!['GET', 'POST', 'DELETE'].includes(init.method || 'GET')) {
    return { status: 400, body: { error: '不支持的请求方法' } };
  }
  const baseUrl = explicitBaseUrl || (await connectionInfo()).baseUrl;
  try {
    const response = await fetch(baseUrl + path, {
      method: init.method || 'GET', body: init.body,
      headers: { 'Content-Type': 'application/json', 'X-ContextFlow': '1', Authorization: `Bearer ${token}`,
        ...(token !== TOKEN ? { 'X-ContextFlow-Extension': chrome.runtime.id } : {}), ...await instanceHeaders(token, instanceId) },
      redirect: 'error', signal: AbortSignal.timeout(20000),
    });
    return { status: response.status, body: await response.json().catch(() => ({})) };
  } catch (error) {
    return { status: 0, body: { error: `本地服务不可达：${error.message}` } };
  }
}

function senderKind(sender) {
  if (!sender || sender.id !== chrome.runtime.id) return null;
  const baseUrl = typeof sender.url === 'string' ? sender.url.split(/[?#]/)[0] : '';
  if (baseUrl === chrome.runtime.getURL('options.html')) return 'settings';
  if (baseUrl === chrome.runtime.getURL('reauth.html')) return 'reauth';
  if (baseUrl === chrome.runtime.getURL('offscreen.html')) return 'offscreen';
  if (/^https?:\/\//.test(sender.url || '') && sender.tab && sender.frameId === 0) return 'page';
  return null;
}

const directRouter = createDirectRouter({
  chromeApi: chrome,
  storageReady,
  offline,
  fetchImpl: (...args) => globalThis.fetch(...args),
  senderKindResolver: senderKind,
});

function normalizeVaultPrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    mode: src.mode === 'markdown' ? 'markdown' : 'obsidian',
    includeCleanArticle: Boolean(src.includeCleanArticle),
  };
}

async function getVaultPrefs() {
  const stored = await chrome.storage.local.get(VAULT_PREFS_STORAGE_KEY);
  return normalizeVaultPrefs(stored?.[VAULT_PREFS_STORAGE_KEY]);
}

function resolveVaultMode(requestedMode, prefs) {
  if (requestedMode === 'markdown' || requestedMode === 'obsidian') return requestedMode;
  return prefs?.mode === 'markdown' ? 'markdown' : 'obsidian';
}

async function hasOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('offscreen.html');
  if (typeof chrome.runtime?.getContexts === 'function') {
    try {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [offscreenUrl],
      });
      if (Array.isArray(contexts) && contexts.some((ctx) => {
        if (!ctx || typeof ctx !== 'object') return false;
        if (ctx.contextType) return ctx.contextType === 'OFFSCREEN_DOCUMENT';
        if (ctx.documentUrl) return ctx.documentUrl.split(/[?#]/)[0] === offscreenUrl;
        return true;
      })) {
        return true;
      }
    } catch { /* fall through to legacy hasDocument */ }
  }
  if (typeof chrome.offscreen?.hasDocument === 'function') {
    try {
      if (await chrome.offscreen.hasDocument()) return true;
    } catch { /* ignore */ }
  }
  return false;
}

async function ensureOffscreenDocument() {
  if (await hasOffscreenDocument()) return true;
  if (typeof chrome.offscreen?.createDocument !== 'function') return false;
  if (creatingOffscreen) return creatingOffscreen;
  creatingOffscreen = (async () => {
    try {
      if (await hasOffscreenDocument()) return true;
      await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['LOCAL_STORAGE'],
        justification: 'Read and write user-authorized Obsidian or Markdown folders and build offline Vault Radar BM25 index.',
      });
      return true;
    } catch (error) {
      if (/Only a single offscreen document/i.test(String(error?.message || error || ''))) {
        return true;
      }
      throw error;
    } finally {
      creatingOffscreen = null;
    }
  })();
  return creatingOffscreen;
}

function sendToOffscreen(msg) {
  if (typeof chrome.runtime?.sendMessage !== 'function') {
    return Promise.reject(Object.assign(new Error('扩展后台通信不可用'), { code: 'OFFSCREEN_UNAVAILABLE' }));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(value);
    };
    try {
      const ret = chrome.runtime.sendMessage(msg, (response) => {
        const err = chrome.runtime?.lastError;
        if (err) finish(new Error(err.message || String(err)));
        else finish(null, response);
      });
      if (ret && typeof ret.then === 'function') {
        ret.then((value) => finish(null, value), (err) => finish(err));
      }
    } catch (err) {
      finish(err);
    }
  });
}

async function callOffscreenVault(action, payload = {}) {
  const ready = await ensureOffscreenDocument();
  if (!ready || typeof chrome.runtime?.sendMessage !== 'function') {
    throw Object.assign(new Error('当前扩展环境不支持离线笔记库后台通道'), { code: 'OFFSCREEN_UNAVAILABLE' });
  }
  const response = await sendToOffscreen({ target: OFFSCREEN_TARGET, action, ...payload });
  if (response == null) {
    throw Object.assign(new Error('笔记库工作页未响应'), { code: 'OFFSCREEN_NO_RESPONSE' });
  }
  return response;
}

async function openVaultReauthPopup({ mode, intent, lang, timeoutMs } = {}) {
  const prefs = await getVaultPrefs();
  const cleanMode = resolveVaultMode(mode, prefs);
  const cleanIntent = intent === 'pick' ? 'pick' : 'reauth';
  const requestId = randomUUID();
  const qs = new URLSearchParams({ mode: cleanMode, intent: cleanIntent, requestId });
  if (typeof lang === 'string' && lang) qs.set('lang', lang);
  const url = chrome.runtime.getURL(`reauth.html?${qs.toString()}`);
  const waitMs = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
    ? Math.min(Math.max(Number(timeoutMs), 50), REAUTH_TIMEOUT_MS)
    : REAUTH_TIMEOUT_MS;

  return new Promise((resolve) => {
    let windowId = null;
    let tabId = null;
    let timer = null;
    let settled = false;

    const onWindowRemoved = (removedId) => {
      if (windowId != null && removedId === windowId) {
        settle({ ok: false, granted: false, name: '', mode: cleanMode, reason: 'closed' });
      }
    };
    const onTabRemoved = (removedId) => {
      if (tabId != null && removedId === tabId) {
        settle({ ok: false, granted: false, name: '', mode: cleanMode, reason: 'closed' });
      }
    };

    const cleanup = () => {
      clearTimeout(timer);
      pendingReauthRequests.delete(requestId);
      try { chrome.windows?.onRemoved?.removeListener?.(onWindowRemoved); } catch { /* ignore */ }
      try { chrome.tabs?.onRemoved?.removeListener?.(onTabRemoved); } catch { /* ignore */ }
    };

    const settle = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    pendingReauthRequests.set(requestId, { mode: cleanMode, settle });
    timer = setTimeout(() => {
      settle({ ok: false, granted: false, name: '', mode: cleanMode, reason: 'timeout' });
    }, waitMs);

    const open = async () => {
      if (typeof chrome.windows?.create === 'function') {
        const win = await chrome.windows.create({
          url,
          type: 'popup',
          width: 440,
          height: 320,
          focused: true,
        });
        if (!settled && win?.id != null) {
          windowId = win.id;
          chrome.windows?.onRemoved?.addListener?.(onWindowRemoved);
        }
        return;
      }
      if (typeof chrome.tabs?.create === 'function') {
        const tab = await chrome.tabs.create({ url });
        if (!settled && tab?.id != null) {
          tabId = tab.id;
          chrome.tabs?.onRemoved?.addListener?.(onTabRemoved);
        }
        return;
      }
      settle({ ok: false, granted: false, name: '', mode: cleanMode, reason: 'unavailable' });
    };

    open().catch((err) => {
      settle({ ok: false, granted: false, name: '', mode: cleanMode, reason: err?.message || 'open-failed' });
    });
  });
}

// The content script can subscribe to a job, but never sees the pairing token.
chrome.runtime.onConnect?.addListener((port) => {
  if (port.name === DIRECT_STREAM_PORT_NAME) {
    directRouter.handleDirectStreamPort(port);
    return;
  }
  if (port.name !== 'cf-job-stream') return;
  if (!senderKind(port.sender || {})) { port.disconnect(); return; }
  const controller = new AbortController();
  let started = false, closed = false, headerTimer, heartbeat;
  const send = (message) => { if (!closed) { try { port.postMessage(message); } catch { controller.abort(); } } };
  port.onDisconnect.addListener(() => { closed = true; controller.abort(); clearTimeout(headerTimer); clearInterval(heartbeat); });
  port.onMessage.addListener(async (message) => {
    if (started) return;
    started = true;
    try {
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(message?.id || '')) throw new Error('无效的作业编号');
      const { token, baseUrl } = await connectionInfo();
      if (!token) throw new Error('本地服务尚未配对');
      if (closed) return;
      headerTimer = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(`${baseUrl}/jobs/${encodeURIComponent(message.id)}/stream`, {
        headers: { 'X-ContextFlow': '1', Authorization: `Bearer ${token}`,
          ...(token !== TOKEN ? { 'X-ContextFlow-Extension': chrome.runtime.id } : {}), ...await instanceHeaders(token) },
        signal: controller.signal, redirect: 'error',
      });
      clearTimeout(headerTimer); send({ type: 'ready' });
      heartbeat = setInterval(() => send({ type: 'ping' }), 15000);
      await readJobStream(response, (job) => send({ type: 'job', job }), { signal: controller.signal });
      send({ type: 'end' });
    } catch { send({ type: 'error', error: '任务事件流不可用，正在重新读取进度' }); }
    finally {
      clearTimeout(headerTimer); clearInterval(heartbeat); controller.abort();
      if (!closed) { closed = true; port.disconnect(); }
    }
  });
});

async function notifyConnectionChanged() {
  try {
    const tabs = await chrome.tabs.query?.({}) || [];
    await Promise.allSettled(tabs.filter((tab) => tab.id != null).map((tab) =>
      chrome.tabs.sendMessage(tab.id, { type: 'cf-connection-changed' })));
  } catch { /* Tab refresh is best-effort; successful pairing must still succeed. */ }
}

async function flushReadingTabs() {
  const tabs = await chrome.tabs.query?.({}) || [];
  const results = await Promise.allSettled(tabs.filter(tab => tab.id != null).map(async tab => {
    let timer;
    try {
      return await Promise.race([
        chrome.tabs.sendMessage(tab.id, { type: 'cf-flush-edits' }),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('保存确认超时')), 15000); }),
      ]);
    } finally { clearTimeout(timer); }
  }));
  if (results.some(row => row.status === 'fulfilled'
    ? row.value?.contextflow === true && row.value.ok === false
    : !/Receiving end does not exist|Could not establish connection|No tab with id|The tab was closed/.test(row.reason?.message || ''))) {
    throw new Error('有文章的编辑尚未确认保存，请回到原页面处理后重试；未生成不完整备份或恢复记录。');
  }
  return true;
}

async function probeNativeDesktop({ force = false } = {}) {
  if (typeof chrome.permissions?.contains === 'function') {
    let granted = false;
    try {
      granted = Boolean(await chrome.permissions.contains({ permissions: ['nativeMessaging'] }));
    } catch {
      granted = false;
    }
    if (!granted) {
      nativeProbeCache = null;
      return { installed: false, reason: 'permission-not-granted' };
    }
  }
  if (!force && nativeProbeCache && (Date.now() - nativeProbeCache.at) < 15000) {
    return nativeProbeCache.result;
  }
  if (typeof chrome.runtime.connectNative !== 'function') {
    return { installed: false, reason: 'unsupported' };
  }
  const extVer = currentExtensionVersion();
  const result = await new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { port?.disconnect(); } catch { /* ignore */ }
      resolve(value);
    };
    let port;
    const timer = setTimeout(() => finish({ installed: false, reason: 'timeout' }), 1500);
    try {
      port = chrome.runtime.connectNative('io.github.pengheliu.contextflow');
    } catch {
      finish({ installed: false, reason: 'unavailable' });
      return;
    }
    port.onMessage.addListener((response) => {
      const ver = typeof response?.serviceVersion === 'string' && response.serviceVersion
        ? response.serviceVersion
        : (typeof response?.desktopVersion === 'string' && response.desktopVersion
          ? response.desktopVersion
          : (typeof response?.version === 'string' ? response.version : ''));
      if (ver) {
        const info = companionInfo({ serviceVersion: ver, capabilities: ['llm.draft'] }, { extensionVersion: extVer });
        finish({
          installed: true,
          serviceVersion: info.serviceVersion,
          requiredServiceVersion: info.requiredServiceVersion,
          updateRequired: info.serviceTooOld,
        });
      } else {
        finish({ installed: true });
      }
    });
    port.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message || '';
      if (/forbidden/i.test(reason)) {
        finish({ installed: true, forbidden: true });
      } else if (/not found|no such/i.test(reason)) {
        finish({ installed: false, reason: 'not-found' });
      } else {
        finish({ installed: false, reason: reason || 'disconnected' });
      }
    });
    try {
      port.postMessage({ type: 'probe', protocolVersion: 1 });
    } catch {
      finish({ installed: false, reason: 'post-failed' });
    }
  });
  nativeProbeCache = { at: Date.now(), result };
  return result;
}

async function connectNativeDesktop({ consent = true } = {}) {
  nativeProbeCache = null;
  if (consent === false) throw new Error('请先确认本地连接的数据使用说明');
  if (typeof chrome.permissions?.contains === 'function' && typeof chrome.permissions?.request === 'function') {
    let granted = false;
    try {
      granted = Boolean(await chrome.permissions.contains({ permissions: ['nativeMessaging'] }));
    } catch {
      granted = false;
    }
    if (!granted) {
      try {
        granted = Boolean(await chrome.permissions.request({ permissions: ['nativeMessaging'] }));
      } catch {
        granted = false;
      }
      if (!granted) {
        throw new Error('未授予桌面端本地连接权限，基础高亮、免桌面端 AI 与笔记库直写仍可正常使用。');
      }
    }
  }
  if (typeof chrome.runtime.connectNative !== 'function') throw new Error('当前扩展尚不支持桌面连接，请更新扩展。');
  const stored = await chrome.storage.local.get('desktopInstanceId');
  const instanceId = stored.desktopInstanceId || randomUUID();
  await chrome.storage.local.set({ desktopInstanceId: instanceId });
  const browserName = detectBrowserLabel();
  const result = await new Promise((resolve, reject) => {
    const port = chrome.runtime.connectNative('io.github.pengheliu.contextflow');
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return; settled = true; port.disconnect(); reject(new Error('桌面端授权超时，请返回桌面端处理后重试。'));
    }, 90000);
    port.onMessage.addListener(response => {
      if (settled) return; settled = true; clearTimeout(timer); resolve(response); port.disconnect();
    });
    port.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message || '';
      if (settled) return; settled = true; clearTimeout(timer);
      if (/forbidden/i.test(reason)) {
        reject(new Error('桌面端未连接：当前扩展版本未在桌面端授权列表中。若正在使用本地开发版扩展，请打开开发版桌面端或安装商店版扩展后重试。'));
      } else if (/not found/i.test(reason)) {
        reject(new Error('没有找到 ContextFlow 桌面端。请先安装并打开最新版 ContextFlow 桌面端（macOS 需放在「应用程序」文件夹），再重试连接。'));
      } else {
        reject(new Error('桌面端未连接。请先安装并打开 ContextFlow 桌面端，再重试连接。'));
      }
    });
    port.postMessage({ type: 'pair', protocolVersion: 1, consent: true, instanceId, label: `${browserName} · ${instanceId.slice(0, 8)}` });
  });
  if (!result?.ok) throw new Error(result?.error || '桌面端未完成连接授权');
  const baseUrl = validLoopbackBaseUrl(result.baseUrl);
  if (result.protocolVersion !== 1 || !baseUrl || !/^[A-Za-z0-9_-]{43}$/.test(result.token || '')) {
    throw new Error('桌面端连接协议或端口不兼容，请更新配套桌面端。');
  }
  const health = await fetchService('/health', {}, result.token, instanceId, baseUrl);
  if (health.status !== 200 || health.body.extensionPaired !== true) throw new Error('桌面端已授权，但服务连接未验证成功；请检查本地服务后重试。');
  const service = companionInfo(health.body, { extensionVersion: currentExtensionVersion() });
  await chrome.storage.local.set({ connection: { token: result.token, baseUrl, instanceId, consentVersion: 1, pairedAt: Date.now(), source: 'desktop' } });
  await notifyConnectionChanged();
  return { paired: true, baseUrl, updateRequired: service.updateRequired, service };
}

async function countReviewUsageSafe() {
  try {
    const snap = await offline.readingLibrarySnapshot();
    const byArticle = new Map();
    for (const ev of snap?.events || []) {
      if (!ev || ev.deletedAt) continue;
      const key = eventIdentityKey(ev);
      if (!key) continue;
      let list = byArticle.get(key);
      if (!list) { list = []; byArticle.set(key, list); }
      list.push(ev);
    }
    let annotatedArticles = 0;
    let recordsCount = 0;
    for (const list of byArticle.values()) {
      const c = summarizeArticleCounts(list);
      if (c.units > 0) {
        annotatedArticles++;
        recordsCount += c.units;
      }
    }
    return { annotatedArticles, recordsCount };
  } catch {
    return { annotatedArticles: 0, recordsCount: 0 };
  }
}

async function isReviewEligible(state) {
  const normalized = normalizeReviewState(state);
  if (!shouldShowReviewPrompt({ ...normalized, annotatedArticles: 2, recordsCount: 5, exportsCount: 1 })) {
    return false;
  }
  const { annotatedArticles, recordsCount } = await countReviewUsageSafe();
  return shouldShowReviewPrompt({ ...normalized, annotatedArticles, recordsCount });
}

async function openOrFocusOptions(hash = '') {
  const baseUrl = chrome.runtime.getURL('options.html');
  const targetUrl = hash ? `${baseUrl}#${hash}` : baseUrl;
  if (typeof chrome.runtime.getContexts === 'function' && typeof chrome.tabs?.update === 'function') {
    try {
      const documentUrls = [
        baseUrl,
        ...['start', 'connect', 'library', 'support', 'updates', 'reading-help'].map((v) => `${baseUrl}#${v}`),
      ];
      const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'], documentUrls });
      const existing = contexts?.find((ctx) => Number.isInteger(ctx.tabId) && ctx.tabId >= 0);
      if (existing) {
        await chrome.tabs.update(existing.tabId, { active: true, url: targetUrl });
        if (Number.isInteger(existing.windowId) && existing.windowId >= 0 && typeof chrome.windows?.update === 'function') {
          try { await chrome.windows.update(existing.windowId, { focused: true }); } catch { /* optional window focus */ }
        }
        return true;
      }
    } catch { /* fall back to creating a tab on older Chrome versions */ }
  }
  await chrome.tabs.create({ url: targetUrl });
  return true;
}

async function handleMessage(message, sender, kind) {
  await storageReady;
  if (isDirectMessage(message)) {
    const normalized = message.type === 'cf-direct-llm-test' && !message.draft && message.llm
      ? { ...message, draft: message.llm }
      : message;
    const result = await directRouter.handleDirectMessage(normalized, sender, kind);
    if (message.type === 'cf-direct-config-save') {
      await notifyConnectionChanged();
    }
    return result;
  }
  if (message.type === 'cf-vault-status') {
    if (kind !== 'page' && kind !== 'settings' && kind !== 'reauth') {
      throw new Error('不可信的来源');
    }
    const prefs = await getVaultPrefs();
    const mode = resolveVaultMode(message.mode, prefs);
    try {
      const status = await callOffscreenVault('vault-status', { mode });
      return {
        configured: false,
        supported: true,
        mode,
        name: '',
        permission: 'prompt',
        needsReauth: false,
        noteCount: 0,
        scannedAt: 0,
        ...status,
        includeCleanArticle: prefs.includeCleanArticle,
      };
    } catch {
      return {
        configured: false,
        supported: false,
        mode,
        name: '',
        permission: 'prompt',
        needsReauth: false,
        noteCount: 0,
        scannedAt: 0,
        includeCleanArticle: prefs.includeCleanArticle,
      };
    }
  }
  if (message.type === 'cf-vault-scan') {
    if (kind !== 'page' && kind !== 'settings' && kind !== 'reauth') {
      throw new Error('不可信的来源');
    }
    const prefs = await getVaultPrefs();
    const mode = resolveVaultMode(message.mode, prefs);
    const startedAt = Date.now();
    const result = await callOffscreenVault('vault-scan', { mode, force: Boolean(message.force) });
    return { ...result, durationMs: result.durationMs ?? (Date.now() - startedAt) };
  }
  if (message.type === 'cf-vault-radar-query') {
    if (kind !== 'page' && kind !== 'settings') {
      throw new Error('不可信的来源');
    }
    const prefs = await getVaultPrefs();
    const mode = resolveVaultMode(message.mode, prefs);
    return callOffscreenVault('vault-radar-query', {
      mode,
      title: message.title || '',
      url: message.url || '',
      urlKey: message.urlKey || '',
      text: message.text || '',
      selection: message.selection || '',
      limit: message.limit || 5,
      ...(message.minScore !== undefined ? { minScore: message.minScore } : {}),
      ...(message.autoScan !== undefined ? { autoScan: message.autoScan } : {}),
    });
  }
  if (message.type === 'cf-vault-sync') {
    if (kind !== 'page' && kind !== 'settings') {
      throw new Error('不可信的来源');
    }
    const prefs = await getVaultPrefs();
    const mode = resolveVaultMode(message.mode, prefs);
    const urlKey = String(message.urlKey || message.article?.urlKey || '').trim();
    if (!urlKey) throw new Error('缺少文章标识 urlKey');
    const storedArticle = await offline.getOfflineArticle(urlKey).catch(() => null);
    const article = {
      ...(storedArticle || {}),
      ...(message.article && typeof message.article === 'object' ? message.article : {}),
      urlKey,
    };
    if (!article.title && typeof message.title === 'string') article.title = message.title;
    if (!article.url && typeof message.url === 'string') article.url = message.url;
    if (!article.text && typeof message.text === 'string') article.text = message.text;
    const events = Array.isArray(message.events)
      ? message.events
      : await offline.listOfflineEvents(urlKey, { includeDeleted: true });
    const ids = [...new Set((events || []).flatMap((ev) => [
      ...assetIds(ev?.value),
      ...assetIds(ev?.extra?.supplement),
    ]))];
    let encodedAssets;
    if (ids.length) {
      const rawAssets = {};
      for (const id of ids) {
        const asset = await offline.getOfflineAsset(id).catch(() => null);
        if (asset?.blob) {
          rawAssets[id] = { blob: asset.blob, mime: asset.mime || asset.blob.type || '' };
        }
      }
      if (Object.keys(rawAssets).length) {
        encodedAssets = await encodeMessage(rawAssets);
      }
    }
    const includeCleanArticle = message.includeCleanArticle !== undefined
      ? Boolean(message.includeCleanArticle)
      : prefs.includeCleanArticle;
    return callOffscreenVault('vault-sync', {
      mode,
      article,
      events,
      ...(encodedAssets ? { assets: encodedAssets } : {}),
      includeCleanArticle,
      locale: message.locale || 'zh',
    });
  }
  if (message.type === 'cf-vault-clear') {
    if (kind !== 'settings') throw new Error('只能在扩展设置页断开本地笔记库');
    const prefs = await getVaultPrefs();
    const mode = resolveVaultMode(message.mode, prefs);
    const result = await callOffscreenVault('vault-clear', { mode });
    await notifyConnectionChanged();
    return result;
  }
  if (message.type === 'cf-vault-prefs-save') {
    if (kind !== 'settings') throw new Error('只能在扩展设置页保存笔记库偏好');
    const current = await getVaultPrefs();
    const src = message.prefs && typeof message.prefs === 'object' ? message.prefs : message;
    const next = normalizeVaultPrefs({
      mode: src.mode !== undefined ? src.mode : current.mode,
      includeCleanArticle: src.includeCleanArticle !== undefined
        ? Boolean(src.includeCleanArticle)
        : current.includeCleanArticle,
    });
    await chrome.storage.local.set({ [VAULT_PREFS_STORAGE_KEY]: next });
    await notifyConnectionChanged();
    return next;
  }
  if (message.type === 'cf-vault-open-reauth') {
    if (kind !== 'page' && kind !== 'settings') throw new Error('不可信的来源');
    return openVaultReauthPopup({
      mode: message.mode,
      intent: message.intent,
      lang: message.lang || message.locale,
      timeoutMs: message.timeoutMs,
    });
  }
  if (message.type === 'cf-vault-reauth-done') {
    if (kind !== 'reauth' && kind !== 'settings') throw new Error('不可信的授权回调来源');
    const requestId = typeof message.requestId === 'string' ? message.requestId : '';
    const granted = Boolean(
      message.granted === true
      || (message.ok === true && (message.permission === undefined || message.permission === 'granted')),
    );
    const pending = requestId ? pendingReauthRequests.get(requestId) : null;
    const mode = message.mode === 'markdown' || message.mode === 'obsidian'
      ? message.mode
      : (pending?.mode || 'obsidian');
    const name = typeof message.name === 'string' ? message.name : '';
    const reason = granted ? '' : (message.reason || (message.cancelled ? 'cancelled' : 'denied'));
    if (pending) {
      pending.settle({ ok: granted, granted, name, mode, reason });
    }
    if (granted) {
      void callOffscreenVault('vault-scan', { mode }).catch(() => {});
      await notifyConnectionChanged();
    }
    return true;
  }
  if (message.type === 'cf-capabilities') {
    if (kind !== 'page' && kind !== 'settings') throw new Error('不可信的来源');
    const [conn, directCfg, prefs] = await Promise.all([
      connectionInfo().catch(() => ({ token: '' })),
      getDirectConfig(chrome.storage.local).catch(() => null),
      getVaultPrefs().catch(() => ({ mode: 'obsidian', includeCleanArticle: false })),
    ]);
    const vaultMode = prefs.mode;
    let vaultStatus = null;
    try {
      vaultStatus = await callOffscreenVault('vault-status', { mode: vaultMode });
    } catch {
      vaultStatus = null;
    }
    const vaultConfigured = Boolean(vaultStatus?.configured);
    const vaultNeedsReauth = Boolean(vaultConfigured && vaultStatus?.needsReauth);
    const vaultReady = Boolean(vaultConfigured && !vaultNeedsReauth);
    const llmConfiguredOrDraft = Boolean(directCfg?.llm?.enabled || directCfg?.llm?.baseUrl || directCfg?.llm?.model);
    return {
      desktopPaired: Boolean(conn?.token),
      directLlmReady: Boolean(directCfg && isDirectLlmConfigured(directCfg.llm)),
      directLlmModel: directCfg?.llm?.model || '',
      directLlmPreset: llmConfiguredOrDraft ? (directCfg?.llm?.preset || '') : '',
      directSiYuanReady: Boolean(directCfg && isDirectSiYuanConfigured(directCfg.siyuan)),
      vaultReady,
      vaultNeedsReauth,
      vaultName: vaultStatus?.name || '',
      vaultMode,
      vaultNoteCount: Number(vaultStatus?.noteCount) || 0,
      includeCleanArticle: Boolean(prefs.includeCleanArticle),
    };
  }
  if (['cf-update-status', 'cf-check-updates', 'cf-open-update', 'cf-apply-update'].includes(message.type)) {
    if (!updates) throw new Error('当前扩展不支持版本检查，请重新打开设置页。');
    if (message.type === 'cf-apply-update') {
      if (kind !== 'settings') throw new Error('请在扩展更新页应用更新');
      await flushReadingTabs();
      return updates.apply();
    }
    if (message.type === 'cf-check-updates') return updates.check({ force: true });
    if (message.type === 'cf-open-update') return updates.open(message.operation || 'details');
    await updates.ready; return updates.snapshot();
  }
  if (message.type === 'cf-offline') {
    if (kind !== 'page' || !offlineMethods.has(message.method) || !Array.isArray(message.args)) {
      throw new Error('不允许的存储操作');
    }
    return offline[message.method](...decodeMessage(message.args));
  }
  if (message.type === 'cf-ui-snapshot' || message.type === 'cf-ui-write') {
    if (kind !== 'page') throw new Error('仅网页扩展界面可访问站点偏好');
    const origin = new URL(sender.url).origin;
    const storageKey = (key) => (globalPreferenceKeys.has(key) ? GLOBAL_UI_STORAGE_KEY : `preferences:${origin}:${key}`);
    if (message.type === 'cf-ui-snapshot') {
      const stored = await chrome.storage.local.get(preferenceKeys.map(storageKey));
      // 旧数据兼容迁移：将按站点存放的 openCount / connHintDismissed / wasPaired 合并迁入全局键
      if (stored[GLOBAL_UI_STORAGE_KEY] == null) {
        let legacyEntries = [];
        try {
          const all = await chrome.storage.local.get(null);
          if (all && typeof all === 'object') {
            legacyEntries = Object.entries(all)
              .filter(([k, v]) => /^preferences:[^:]+:\/\/.+:contextflow:ui$/.test(k) && typeof v === 'string')
              .map(([, v]) => v);
          }
        } catch { /* fallback to current origin only */ }
        if (!legacyEntries.length && typeof stored[`preferences:${origin}:contextflow:ui`] === 'string') {
          legacyEntries = [stored[`preferences:${origin}:contextflow:ui`]];
        }
        let openCount = 0, connHintDismissed = false, connHintDismissedIssue = '', wasPaired = false, foundLegacy = false;
        for (const raw of legacyEntries) {
          try {
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') continue;
            if ('openCount' in parsed || 'connHintDismissed' in parsed || 'wasPaired' in parsed || 'connHintDismissedIssue' in parsed) {
              foundLegacy = true;
              openCount += Number(parsed.openCount) || 0;
              if (parsed.connHintDismissed) connHintDismissed = true;
              if (parsed.wasPaired) wasPaired = true;
              if (!connHintDismissedIssue && typeof parsed.connHintDismissedIssue === 'string' && parsed.connHintDismissedIssue) {
                connHintDismissedIssue = parsed.connHintDismissedIssue;
              }
            }
          } catch { /* ignore malformed legacy json */ }
        }
        if (foundLegacy) {
          const migrated = JSON.stringify({ openCount, connHintDismissed, connHintDismissedIssue, wasPaired });
          stored[GLOBAL_UI_STORAGE_KEY] = migrated;
          await chrome.storage.local.set({ [GLOBAL_UI_STORAGE_KEY]: migrated });
        }
      }
      return Object.fromEntries(preferenceKeys.map((key) => [key, stored[storageKey(key)] ?? null]));
    }
    if (!preferenceKeys.includes(message.key) || (message.value !== null &&
      (typeof message.value !== 'string' || message.value.length > 65536))) throw new Error('无效的偏好设置');
    if (message.value === null) await chrome.storage.local.remove(storageKey(message.key));
    else await chrome.storage.local.set({ [storageKey(message.key)]: message.value });
    return true;
  }
  if (message.type === 'cf-probe-native') {
    if (kind !== 'page' && kind !== 'settings') throw new Error('不可信的桌面检测来源');
    return probeNativeDesktop({ force: message.force === true });
  }
  if (message.type === 'cf-set-pending-jump') {
    if (kind !== 'settings') throw new Error('仅阅读库页面可设置原文跳转目标');
    const urlKey = typeof message.urlKey === 'string' ? message.urlKey.slice(0, 16384) : '';
    if (!urlKey) throw new Error('缺少文章标识');
    const now = Date.now();
    const stored = await chrome.storage.local.get(PENDING_JUMP_STORAGE_KEY);
    const prev = stored[PENDING_JUMP_STORAGE_KEY] && typeof stored[PENDING_JUMP_STORAGE_KEY] === 'object'
      ? stored[PENDING_JUMP_STORAGE_KEY] : {};
    const next = {};
    for (const [k, v] of Object.entries(prev)) {
      if (v && (now - (v.createdAt || 0)) < PENDING_JUMP_TTL_MS) next[k] = v;
    }
    next[urlKey] = {
      recordId: typeof message.recordId === 'string' ? message.recordId.slice(0, 512) : '',
      text: typeof message.text === 'string' ? message.text.slice(0, 512) : '',
      createdAt: now,
    };
    const trimmed = Object.fromEntries(Object.entries(next).slice(-20));
    await chrome.storage.local.set({ [PENDING_JUMP_STORAGE_KEY]: trimmed });
    return true;
  }
  if (message.type === 'cf-consume-pending-jump') {
    if (kind !== 'page') throw new Error('仅网页阅读界面可消费原文跳转目标');
    const urlKey = typeof message.urlKey === 'string' ? message.urlKey : '';
    if (!urlKey) return null;
    const stored = await chrome.storage.local.get(PENDING_JUMP_STORAGE_KEY);
    const map = stored[PENDING_JUMP_STORAGE_KEY];
    if (!map || typeof map !== 'object' || !map[urlKey]) return null;
    const hit = map[urlKey];
    const now = Date.now();
    const next = {};
    for (const [k, v] of Object.entries(map)) {
      if (k !== urlKey && v && (now - (v.createdAt || 0)) < PENDING_JUMP_TTL_MS) next[k] = v;
    }
    await chrome.storage.local.set({ [PENDING_JUMP_STORAGE_KEY]: next });
    if ((now - (hit.createdAt || 0)) >= PENDING_JUMP_TTL_MS) return null;
    return { recordId: hit.recordId || '', text: hit.text || '' };
  }
  if (message.type === 'cf-reading-progress-get') {
    if (kind !== 'page') throw new Error('仅网页阅读界面可读取阅读进度');
    const urlKey = typeof message.urlKey === 'string' ? message.urlKey : '';
    if (!urlKey) return null;
    const stored = await chrome.storage.local.get(PROGRESS_STORAGE_KEY);
    const map = stored[PROGRESS_STORAGE_KEY];
    return map && typeof map === 'object' ? normalizeProgressEntry(map[urlKey]) : null;
  }
  if (message.type === 'cf-reading-progress-save') {
    if (kind !== 'page') throw new Error('仅网页阅读界面可保存阅读进度');
    const urlKey = typeof message.urlKey === 'string' ? message.urlKey.slice(0, 16384) : '';
    if (!urlKey) return false;
    const entry = normalizeProgressEntry(message.entry);
    if (!entry || !entry.lastVisitedAt) return false;
    const stored = await chrome.storage.local.get(PROGRESS_STORAGE_KEY);
    const prev = stored[PROGRESS_STORAGE_KEY] && typeof stored[PROGRESS_STORAGE_KEY] === 'object'
      ? stored[PROGRESS_STORAGE_KEY] : {};
    const merged = pruneProgressMap({ ...prev, [urlKey]: entry });
    await chrome.storage.local.set({ [PROGRESS_STORAGE_KEY]: merged });
    return true;
  }
  if (message.type === 'cf-open-settings') {
    if (kind !== 'page') throw new Error('仅网页扩展界面可打开连接设置');
    const view = message.view === 'support' ? 'support' : message.view === 'updates' ? 'updates' : 'connect';
    return openOrFocusOptions(view);
  }
  if (message.type === 'cf-open-library') {
    if (kind !== 'page') throw new Error('仅阅读界面可打开阅读库');
    return openOrFocusOptions('library');
  }
  if (message.type === 'cf-connect-native') {
    if (kind !== 'settings' && kind !== 'page') throw new Error('不可信的桌面连接来源');
    return connectNativeDesktop({ consent: message.consent });
  }
  if (message.type === 'cf-review-eligibility') {
    if (kind !== 'page' && kind !== 'settings') throw new Error('不可信的来源');
    const stored = await chrome.storage.local.get([REVIEW_STORAGE_KEY, INSTALLED_AT_KEY]);
    const installedAt = Number.isFinite(stored[INSTALLED_AT_KEY]) && stored[INSTALLED_AT_KEY] > 0
      ? stored[INSTALLED_AT_KEY] : 0;
    const eligible = installedAt
      ? await isReviewEligible({ ...stored[REVIEW_STORAGE_KEY], installedAt })
      : false;
    return { eligible };
  }
  if (message.type === 'cf-review-action') {
    if (message.action === 'export') {
      if (kind !== 'page' && kind !== 'settings') throw new Error('不可信的来源');
      const stored = await chrome.storage.local.get([REVIEW_STORAGE_KEY, INSTALLED_AT_KEY]);
      const installedAt = Number.isFinite(stored[INSTALLED_AT_KEY]) && stored[INSTALLED_AT_KEY] > 0
        ? stored[INSTALLED_AT_KEY] : Date.now();
      const next = recordExportMilestone({ ...stored[REVIEW_STORAGE_KEY], installedAt });
      await chrome.storage.local.set({ [REVIEW_STORAGE_KEY]: next, ...(stored[INSTALLED_AT_KEY] ? {} : { [INSTALLED_AT_KEY]: installedAt }) });
      return next;
    }
    if (kind !== 'settings' && kind !== 'page') throw new Error('不可信的来源');
    if (!['snooze', 'dismiss', 'rate'].includes(message.action)) throw new Error('无效的评价提醒操作');
    const stored = await chrome.storage.local.get([REVIEW_STORAGE_KEY, INSTALLED_AT_KEY]);
    const installedAt = Number.isFinite(stored[INSTALLED_AT_KEY]) && stored[INSTALLED_AT_KEY] > 0
      ? stored[INSTALLED_AT_KEY] : Date.now();
    const base = { ...stored[REVIEW_STORAGE_KEY], installedAt };
    const next = message.action === 'snooze'
      ? snoozeReviewPrompt(base)
      : dismissReviewPrompt(base);
    await chrome.storage.local.set({ [REVIEW_STORAGE_KEY]: next, ...(stored[INSTALLED_AT_KEY] ? {} : { [INSTALLED_AT_KEY]: installedAt }) });
    return kind === 'settings' ? next : { eligible: false };
  }
  if (kind !== 'settings') throw new Error('只能在扩展自己的设置页进行配对');
  if (message.type === 'cf-review-state') {
    const stored = await chrome.storage.local.get([REVIEW_STORAGE_KEY, INSTALLED_AT_KEY]);
    let installedAt = Number.isFinite(stored[INSTALLED_AT_KEY]) && stored[INSTALLED_AT_KEY] > 0
      ? stored[INSTALLED_AT_KEY] : 0;
    if (!installedAt) {
      installedAt = Date.now();
      await chrome.storage.local.set({ [INSTALLED_AT_KEY]: installedAt });
    }
    const { recordsCount } = await countReviewUsageSafe();
    return normalizeReviewState({ ...stored[REVIEW_STORAGE_KEY], installedAt, recordsCount });
  }
  if (message.type === 'cf-flush-reading') return flushReadingTabs();
  if (message.type === 'cf-configuration-changed') { nativeProbeCache = null; await notifyConnectionChanged(); return true; }
  if (message.type === 'cf-status') {
    const { token, baseUrl, connection } = await connectionInfo();
    return { paired: !!token, extensionId: chrome.runtime.id, baseUrl,
      source: connection?.source === 'desktop' ? 'desktop' : 'companion' };
  }
  if (message.type === 'cf-check') {
    const { token, baseUrl } = await connectionInfo();
    if (!token) return { state: 'unpaired' };
    const result = await fetchService('/health', {}, token, undefined, baseUrl);
    if (result.status === 0) return { state: 'unavailable' };
    if (result.status === 401 || result.status === 403) return { state: 'unauthorized' };
    if (result.status === 200 && result.body.ok && (token === TOKEN || result.body.extensionPaired === true)) {
      const service = companionInfo(result.body, { extensionVersion: currentExtensionVersion() });
      return { state: service.updateRequired ? 'update-required' : 'connected', service };
    }
    return { state: result.status === 200 || result.status === 404 ? 'incompatible' : 'error' };
  }
  if (message.type === 'cf-disconnect') {
    nativeProbeCache = null;
    await chrome.storage.local.set({ connection: { disconnected: true } });
    await notifyConnectionChanged();
    return true;
  }
  if (message.type === 'cf-connect') {
    const token = typeof message.token === 'string' ? message.token.trim() : '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('配对码格式不正确，请重新从本地命令复制');
    if (message.consent !== true) throw new Error('请先阅读并确认数据使用说明');
    const result = await fetchService('/health', {}, token, undefined, BASE);
    if (result.status !== 200 || !result.body.ok || result.body.extensionPaired !== true) {
      if (result.status === 0) throw new Error('本地服务没有响应。保持运行服务的终端打开，看到 127.0.0.1:7317 后再点「验证并连接」；已填写的配对码可以重试。');
      if (result.status === 401 || result.status === 403) throw new Error('配对码不属于当前扩展、已失效或被撤销。请用本页命令重新生成，只复制 43 位配对码。');
      throw new Error('本地服务响应不兼容。请下载本页提供的配套服务包，启动后重新验证；不要把模型 API key 当作配对码。');
    }
    const service = companionInfo(result.body, { extensionVersion: currentExtensionVersion() });
    await chrome.storage.local.set({ connection: { token, baseUrl: BASE, consentVersion: 1, pairedAt: Date.now() } });
    await notifyConnectionChanged();
    return { paired: true, updateRequired: service.updateRequired, service };
  }
  throw new Error('未知扩展消息');
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (typeof message?.type !== 'string' || !message.type.startsWith('cf-')) return false;
  const kind = senderKind(sender);
  if (!kind) { reply({ ok: false, error: '不可信的消息来源' }); return false; }
  if (message.type === 'cf-fetch') {
    if (kind !== 'page' && kind !== 'settings') {
      reply({ status: 403, body: { error: '不可信的消息来源' } });
      return false;
    }
    connectionInfo().then(({ token, baseUrl }) => fetchService(message.path, message.init, token, undefined, baseUrl))
      .then(reply).catch(() => reply({ status: 0, body: { error: '扩展安全存储不可用' } }));
  } else {
    handleMessage(message, sender, kind).then(encodeMessage)
      .then((value) => reply({ ok: true, value }))
      .catch((error) => reply({ ok: false, error: error.message, ...(error?.code ? { code: error.code } : {}) }));
  }
  return true;
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  void installLoopbackDnrRules({ chromeApi: chrome, extensionId: chrome.runtime?.id }).catch(() => {});
  if (reason === 'install') {
    storageReady.then(() => chrome.storage.local.get(INSTALLED_AT_KEY)).then((s) => {
      if (!s?.[INSTALLED_AT_KEY]) return chrome.storage.local.set({ [INSTALLED_AT_KEY]: Date.now() });
    }).catch(() => {});
    chrome.runtime.openOptionsPage();
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  if (tab?.id == null) return;
  const arxivHtml = arxivPdfToHtmlUrl(tab.url || '');
  if (arxivHtml && typeof chrome.tabs?.update === 'function') {
    try {
      await chrome.tabs.update(tab.id, { url: arxivHtml });
      return;
    } catch { /* fall through to content toggle / help */ }
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'cf-toggle' });
  } catch {
    if (/^https?:\/\//.test(tab.url || '') && typeof chrome.scripting?.executeScript === 'function') {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['app.js'] });
        await chrome.tabs.sendMessage(tab.id, { type: 'cf-toggle', open: true });
        return;
      } catch { /* Restricted web store or browser page; fall back to reading-help. */ }
    }
    await openOrFocusOptions('reading-help');
  }
});
