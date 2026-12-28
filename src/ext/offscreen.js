// ContextFlow Offscreen Document 入口：
// 在无需可见标签页的扩展源环境中访问 IndexedDB 中的 FileSystemDirectoryHandle，
// 执行零桌面端 Vault 同步、增量扫描与离线 BM25 共鸣查询。

import {
  getVaultStatus,
  syncArticleToVault,
  scanAndIndexVault,
  queryVault,
  clearVaultTarget,
} from './vault-fsa.js';
import { getOfflineAsset } from '../core/offline-store.js';
import { decodeMessage } from './rpc.js';

export const OFFSCREEN_TARGET = 'cf-offscreen';

/**
 * 分发来自 Service Worker 的 `target === 'cf-offscreen'` 消息。
 * 支持依赖注入以便在 Node 环境下直接单元测试。
 */
export async function handleOffscreenMessage(message, deps = {}) {
  if (!message || message.target !== OFFSCREEN_TARGET) return null;

  const {
    storage,
    getAssetBlob: injectedGetAssetBlob,
    permissionTimeoutMs,
  } = deps;

  const mode = message.mode || 'obsidian';

  try {
    switch (message.action) {
      case 'vault-status': {
        return await getVaultStatus({ mode, storage, permissionTimeoutMs });
      }

      case 'vault-sync': {
        const inlineAssets = message.assets ? decodeMessage(message.assets) : null;
        const getAssetBlob = injectedGetAssetBlob || (async (id) => {
          if (inlineAssets && Object.prototype.hasOwnProperty.call(inlineAssets, id)) {
            return inlineAssets[id];
          }
          return getOfflineAsset(id);
        });
        return await syncArticleToVault({
          mode,
          article: message.article || {},
          events: Array.isArray(message.events) ? message.events : [],
          getAssetBlob,
          includeCleanArticle: Boolean(message.includeCleanArticle),
          locale: message.locale || 'zh',
          storage,
          permissionTimeoutMs,
        });
      }

      case 'vault-scan': {
        const result = await scanAndIndexVault({
          mode,
          force: Boolean(message.force),
          maxFiles: message.maxFiles,
          maxFileBytes: message.maxFileBytes,
          storage,
          permissionTimeoutMs,
        });
        // 不把整张 BM25 索引表经 IPC 回传，只返回轻量摘要
        return {
          ok: true,
          mode: result.mode,
          vaultName: result.vaultName,
          noteCount: result.noteCount,
          scanned: result.scanned,
          unchanged: result.unchanged,
          removed: result.removed,
          skippedOversized: result.skippedOversized,
          truncated: result.truncated,
          scannedAt: result.scannedAt,
        };
      }

      case 'vault-radar-query': {
        const query = message.query || {
          title: message.title || '',
          url: message.url || '',
          urlKey: message.urlKey || '',
          text: message.text || '',
          selection: message.selection || '',
          limit: message.limit,
          minScore: message.minScore,
        };
        return await queryVault({
          mode,
          query,
          autoScan: message.autoScan !== false,
          maxCacheAgeMs: message.maxCacheAgeMs,
          storage,
          permissionTimeoutMs,
        });
      }

      case 'vault-clear': {
        return await clearVaultTarget({ mode, storage });
      }

      default:
        return {
          ok: false,
          code: 'UNKNOWN_OFFSCREEN_ACTION',
          error: `不支持的 offscreen 操作：${String(message.action || '')}`,
        };
    }
  } catch (err) {
    return {
      ok: false,
      code: err?.code || 'OFFSCREEN_ERROR',
      error: err?.message || 'Vault 操作失败',
      ...(err?.permission ? { permission: err.permission } : {}),
    };
  }
}

export function registerOffscreenListener(chromeApi = globalThis.chrome, deps = {}) {
  const onMessage = chromeApi?.runtime?.onMessage;
  if (!onMessage || typeof onMessage.addListener !== 'function') return null;

  const listener = (message, _sender, sendResponse) => {
    if (!message || message.target !== OFFSCREEN_TARGET) return false;
    handleOffscreenMessage(message, deps)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({
        ok: false,
        code: err?.code || 'OFFSCREEN_ERROR',
        error: err?.message || 'Vault 操作失败',
      }));
    return true;
  };

  onMessage.addListener(listener);
  return () => {
    try { onMessage.removeListener?.(listener); } catch { /* ignore */ }
  };
}

// 仅在浏览器扩展 offscreen 页面环境中自动注册监听
if (typeof globalThis.window !== 'undefined' && globalThis.chrome?.runtime?.onMessage) {
  registerOffscreenListener(globalThis.chrome);
}
