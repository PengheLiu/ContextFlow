// MV3 Service Worker 直连路由门面：统一承接直连配置、BYOK/本地 LLM 流式对话与思源内核直连同步。
//
// 权限与密钥边界：
//   - 仅 'settings' 可写入凭据/配置、测试模型草稿、列举思源笔记本与路径
//   - 'page' 与 'settings' 均可执行 AI 对话、本地探测、思源同步与状态查询
//   - 任何响应、流式事件与错误消息均绝不向 'page'（也不向 'settings'）回传明文 apiKey / token
import {
  getDirectConfig,
  getDirectConfigPublic,
  saveDirectConfig,
  hasHostPermission,
  isLoopbackBaseUrl,
  isDirectLlmConfigured,
  isDirectSiYuanConfigured,
  resolveExecutionMode,
  hostPatternForBaseUrl,
} from './direct-config.js';
import { installLoopbackDnrRules } from './direct-dnr.js';
import {
  detectLocalLlm,
  buildPromptMessages,
  streamDirectLlm,
  testDirectLlmConnection,
  sanitizeErrorMessage,
} from './direct-llm.js';
import {
  detectSiYuanDirect,
  listSiYuanNotebooks,
  listSiYuanPaths,
  syncArticleDirectToSiYuan,
} from './direct-siyuan.js';

export const DIRECT_STREAM_PORT_NAME = 'cf-direct-llm-stream';

export const DIRECT_MESSAGE_TYPES = Object.freeze(new Set([
  'cf-direct-config-get',
  'cf-direct-config-save',
  'cf-direct-llm-test',
  'cf-direct-llm-detect',
  'cf-direct-llm-run',
  'cf-direct-siyuan-detect',
  'cf-direct-siyuan-notebooks',
  'cf-direct-siyuan-paths',
  'cf-direct-siyuan-sync',
  'cf-direct-status',
]));

export function isDirectMessage(message) {
  return typeof message?.type === 'string' && DIRECT_MESSAGE_TYPES.has(message.type);
}

function defaultSenderKind(sender, chromeApi) {
  const extId = chromeApi?.runtime?.id;
  if (!sender || !extId || sender.id !== extId) return null;
  const optionsUrl = typeof chromeApi?.runtime?.getURL === 'function'
    ? chromeApi.runtime.getURL('options.html')
    : '';
  if (optionsUrl && sender.url?.split('#')[0] === optionsUrl) return 'settings';
  if (/^https?:\/\//.test(sender.url || '') && sender.tab && sender.frameId === 0) return 'page';
  return null;
}

function originOf(url) {
  try { return new URL(String(url || '').trim()).origin.toLowerCase(); } catch { return ''; }
}

function mergeDraftLlm(savedCfg, draft) {
  if (!draft || typeof draft !== 'object') return savedCfg;
  const base = { ...savedCfg.llm };
  const nextProvider = draft.provider === 'anthropic' || draft.provider === 'openai'
    ? draft.provider
    : base.provider;
  const nextBaseUrl = typeof draft.baseUrl === 'string' ? draft.baseUrl.trim() : base.baseUrl;
  const nextModel = typeof draft.model === 'string' ? draft.model.trim() : base.model;
  const incomingKey = typeof draft.apiKey === 'string' ? draft.apiKey.trim() : '';

  const savedEndpoint = base.provider === 'anthropic'
    ? originOf(base.baseUrl || 'https://api.anthropic.com')
    : originOf(base.baseUrl);
  const draftEndpoint = nextProvider === 'anthropic'
    ? originOf(nextBaseUrl || 'https://api.anthropic.com')
    : originOf(nextBaseUrl);
  const changedTarget = nextProvider !== base.provider || draftEndpoint !== savedEndpoint;

  let effectiveKey = incomingKey;
  if (!effectiveKey && !changedTarget) effectiveKey = base.apiKey;
  if (!effectiveKey && changedTarget && !isLoopbackBaseUrl(nextBaseUrl)) {
    throw Object.assign(
      new Error('更换模型服务地址或接口类型后，请重新输入 API Key；不会将已保存密钥发送到新地址'),
      { code: 'LLM_NO_API_KEY' },
    );
  }

  return {
    ...savedCfg,
    llm: {
      ...base,
      provider: nextProvider,
      baseUrl: nextBaseUrl,
      model: nextModel,
      apiKey: effectiveKey,
      enabled: true,
    },
  };
}

function mergeDraftSiYuan(savedCfg, message) {
  const base = savedCfg.siyuan;
  const nextOrigin = typeof message?.origin === 'string' && message.origin.trim()
    ? message.origin.trim().replace(/\/+$/, '')
    : base.origin;
  hostPatternForBaseUrl(nextOrigin);
  const incomingToken = typeof message?.token === 'string' ? message.token.trim() : '';
  const sameOrigin = originOf(nextOrigin) === originOf(base.origin);
  const effectiveToken = incomingToken || (sameOrigin ? base.token : '');
  return { origin: nextOrigin, token: effectiveToken, notebookId: message?.notebookId || base.notebookId };
}

async function assertOriginHostPermission(url, chromeApi) {
  if (!url || isLoopbackBaseUrl(url)) return;
  const granted = await hasHostPermission(url, chromeApi);
  if (!granted) {
    throw Object.assign(
      new Error(`尚未授予访问 ${hostPatternForBaseUrl(url)} 的扩展权限，请先在设置页点击授权`),
      { code: 'HOST_PERMISSION_REQUIRED' },
    );
  }
}

async function assertLlmHostPermission(llmCfg, chromeApi) {
  const targetUrl = llmCfg.provider === 'anthropic'
    ? (llmCfg.baseUrl || 'https://api.anthropic.com')
    : llmCfg.baseUrl;
  await assertOriginHostPermission(targetUrl, chromeApi);
}

async function hydrateMessages(message, offline) {
  if (Array.isArray(message?.messages) && message.messages.length) {
    return message.messages;
  }
  let articleTitle = message?.articleTitle || '';
  let articleUrl = message?.articleUrl || '';
  let articleText = message?.articleText || '';
  if (!articleText && message?.urlKey && typeof offline?.getOfflineArticle === 'function') {
    const cached = await offline.getOfflineArticle(message.urlKey).catch(() => null);
    if (cached) {
      articleTitle ||= cached.title || '';
      articleUrl ||= cached.url || '';
      articleText = cached.text || '';
    }
  }
  return buildPromptMessages({
    kind: message?.kind || 'explain',
    text: message?.text || '',
    question: message?.question || '',
    target: message?.target || '',
    articleTitle,
    articleUrl,
    articleText,
    history: message?.history || [],
    vaultContext: message?.vaultContext ?? null,
    locale: message?.locale || 'zh',
  });
}

export function createDirectRouter({
  chromeApi = globalThis.chrome,
  storageReady = Promise.resolve(),
  offline = null,
  fetchImpl = globalThis.fetch,
  siyuanStore = null,
  senderKindResolver = null,
} = {}) {
  const getStorage = () => chromeApi?.storage?.local;

  const requireTrusted = (kind) => {
    if (kind !== 'page' && kind !== 'settings') {
      throw new Error('不可信的消息来源 / Untrusted message sender');
    }
  };

  const requireSettings = (kind, actionLabel) => {
    if (kind !== 'settings') {
      throw new Error(`只能在扩展设置页执行${actionLabel} / Settings page required`);
    }
  };

  async function handleDirectMessage(message, _sender, kind) {
    requireTrusted(kind);
    await storageReady;
    const storage = getStorage();

    switch (message?.type) {
      case 'cf-direct-config-get':
        return getDirectConfigPublic(storage);

      case 'cf-direct-config-save': {
        requireSettings(kind, '保存直连配置');
        const publicCfg = await saveDirectConfig(storage, message.patch || message.config || {});
        // Best-effort install loopback DNR rules whenever config is saved.
        await installLoopbackDnrRules({ chromeApi }).catch(() => {});
        return publicCfg;
      }

      case 'cf-direct-llm-test': {
        requireSettings(kind, '测试模型连接');
        const saved = await getDirectConfig(storage);
        const effective = mergeDraftLlm(saved, message.draft);
        await assertLlmHostPermission(effective.llm, chromeApi);
        return testDirectLlmConnection({
          cfg: effective,
          fetchImpl,
          timeoutMs: message.timeoutMs,
        });
      }

      case 'cf-direct-llm-detect':
        return detectLocalLlm({ fetchImpl, timeoutMs: message.timeoutMs });

      case 'cf-direct-llm-run': {
        const cfg = await getDirectConfig(storage);
        if (!isDirectLlmConfigured(cfg.llm)) {
          throw Object.assign(
            new Error('直连模型尚未启用或配置不完整，请先在扩展设置页配置模型 / Direct LLM not configured'),
            { code: 'DIRECT_LLM_NOT_CONFIGURED' },
          );
        }
        await assertLlmHostPermission(cfg.llm, chromeApi);
        const messages = await hydrateMessages(message, offline);
        return streamDirectLlm({
          cfg,
          messages,
          maxTokens: message.maxTokens,
          temperature: message.temperature,
          fetchImpl,
        });
      }

      case 'cf-direct-siyuan-detect': {
        const cfg = await getDirectConfig(storage);
        return detectSiYuanDirect({
          origin: message.origin || cfg.siyuan.origin,
          token: cfg.siyuan.token,
          notebookId: cfg.siyuan.notebookId,
          fetchImpl,
          timeoutMs: message.timeoutMs,
        });
      }

      case 'cf-direct-siyuan-notebooks': {
        requireSettings(kind, '获取思源笔记本列表');
        const cfg = await getDirectConfig(storage);
        const sy = mergeDraftSiYuan(cfg, message);
        await assertOriginHostPermission(sy.origin, chromeApi);
        return listSiYuanNotebooks({ origin: sy.origin, token: sy.token, fetchImpl });
      }

      case 'cf-direct-siyuan-paths': {
        requireSettings(kind, '获取思源目录列表');
        const cfg = await getDirectConfig(storage);
        const sy = mergeDraftSiYuan(cfg, message);
        await assertOriginHostPermission(sy.origin, chromeApi);
        return listSiYuanPaths({ origin: sy.origin, token: sy.token, notebookId: sy.notebookId, fetchImpl });
      }

      case 'cf-direct-siyuan-sync': {
        const cfg = await getDirectConfig(storage);
        if (!isDirectSiYuanConfigured(cfg.siyuan)) {
          throw Object.assign(
            new Error('思源直连同步尚未启用或配置不完整，请先在设置页填写 Token 与笔记本 / Direct SiYuan not configured'),
            { code: 'DIRECT_SIYUAN_NOT_CONFIGURED' },
          );
        }
        await assertOriginHostPermission(cfg.siyuan.origin, chromeApi);
        const urlKey = String(message.urlKey || message.article?.urlKey || '').trim();
        let events = Array.isArray(message.events) ? message.events : null;
        if (!events && urlKey && typeof offline?.listOfflineEvents === 'function') {
          events = await offline.listOfflineEvents(urlKey);
        }
        let article = message.article ? { ...message.article } : {};
        if (!article.urlKey && urlKey) article.urlKey = urlKey;
        if ((!article.title || !article.url) && urlKey && typeof offline?.getOfflineArticle === 'function') {
          const cached = await offline.getOfflineArticle(urlKey).catch(() => null);
          if (cached) {
            article.title ||= cached.title || '';
            article.url ||= cached.url || '';
          }
        }
        const getAsset = typeof offline?.getOfflineAsset === 'function'
          ? (id) => offline.getOfflineAsset(id)
          : null;
        return syncArticleDirectToSiYuan({
          cfg,
          article,
          events: events || [],
          getAsset,
          store: siyuanStore,
          fetchImpl,
        });
      }

      case 'cf-direct-status': {
        const cfg = await getDirectConfig(storage);
        const pub = await getDirectConfigPublic(storage);
        const connStored = await storage.get('connection').catch(() => ({}));
        const connection = connStored?.connection;
        const desktopPaired = Boolean(connection?.token && !connection?.disconnected);
        const llmTargetUrl = cfg.llm.provider === 'anthropic'
          ? (cfg.llm.baseUrl || 'https://api.anthropic.com')
          : cfg.llm.baseUrl;
        let llmHostPermission = false;
        if (llmTargetUrl) {
          try {
            llmHostPermission = await hasHostPermission(llmTargetUrl, chromeApi);
          } catch {
            llmHostPermission = false;
          }
        }
        return {
          mode: pub.mode,
          effectiveMode: resolveExecutionMode(cfg, { desktopPaired }),
          desktopPaired,
          llm: {
            ...pub.llm,
            hostPermissionGranted: llmHostPermission,
          },
          siyuan: pub.siyuan,
        };
      }

      default:
        throw new Error(`未知直连消息类型：${message?.type}`);
    }
  }

  function handleDirectStreamPort(port) {
    if (port?.name !== DIRECT_STREAM_PORT_NAME) return false;
    const kind = typeof senderKindResolver === 'function'
      ? senderKindResolver(port.sender || {})
      : defaultSenderKind(port.sender || {}, chromeApi);
    if (kind !== 'page' && kind !== 'settings') {
      try { port.disconnect(); } catch { /* ignore */ }
      return true;
    }

    const controller = new AbortController();
    let started = false;
    let closed = false;
    const send = (payload) => {
      if (closed) return;
      try {
        port.postMessage(payload);
      } catch {
        closed = true;
        controller.abort();
      }
    };

    port.onDisconnect.addListener(() => {
      closed = true;
      controller.abort();
    });

    port.onMessage.addListener(async (message) => {
      if (message?.type === 'cancel') {
        controller.abort();
        return;
      }
      if (started) return;
      started = true;
      let secret = '';
      try {
        await storageReady;
        const cfg = await getDirectConfig(getStorage());
        secret = cfg.llm.apiKey || '';
        if (!isDirectLlmConfigured(cfg.llm)) {
          throw Object.assign(
            new Error('直连模型尚未启用或配置不完整，请先在扩展设置页配置模型 / Direct LLM not configured'),
            { code: 'DIRECT_LLM_NOT_CONFIGURED' },
          );
        }
        await assertLlmHostPermission(cfg.llm, chromeApi);
        const messages = await hydrateMessages(message, offline);
        if (closed || controller.signal.aborted) return;

        const result = await streamDirectLlm({
          cfg,
          messages,
          maxTokens: message?.maxTokens,
          temperature: message?.temperature,
          signal: controller.signal,
          fetchImpl,
          onDelta: (delta, fullText) => {
            send({ type: 'delta', text: delta, fullText });
          },
        });
        if (!closed && !controller.signal.aborted) {
          send({
            type: 'done',
            text: result.text,
            model: result.model,
            provider: result.provider,
            usage: result.usage,
          });
        }
      } catch (error) {
        if (!closed) {
          send({
            type: 'error',
            error: sanitizeErrorMessage(error?.message || String(error || ''), secret),
            code: error?.code || 'LLM_ERROR',
          });
        }
      } finally {
        controller.abort();
        if (!closed) {
          closed = true;
          try { port.disconnect(); } catch { /* ignore */ }
        }
      }
    });

    return true;
  }

  return {
    handleDirectMessage,
    handleDirectStreamPort,
    isDirectMessage,
  };
}
