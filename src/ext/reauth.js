// ContextFlow 1-Click Vault 授权 / 重授权小窗逻辑（420x260）。
//
// 浏览器重启后 FileSystemDirectoryHandle 权限回到 'prompt'，或内容脚本需要挑选 Vault 目录时，
// 扩展打开此轻量弹窗；用户点一下即可触发 requestPermission / showDirectoryPicker，
// 成功后通过 `cf-vault-reauth-done` 通知 Service Worker 并自动关闭窗口。

import {
  getVaultStatus,
  reauthorizeVaultTarget,
  chooseVaultTarget,
} from './vault-fsa.js';
import { isEnglishLocale, t } from '../core/i18n.js';

function subst(template, subs) {
  let out = String(template ?? '');
  for (let i = 0; i < subs.length; i++) out = out.replaceAll(`$${i + 1}`, String(subs[i] ?? ''));
  return out;
}

function makeTranslator(en) {
  return (key, zh, enText, ...subs) => {
    if (en) {
      const fromLocale = t(key, '', ...subs);
      return fromLocale || subst(enText, subs);
    }
    return t(key, zh, ...subs);
  };
}

function notifyDone(chromeApi, payload) {
  return new Promise((resolve) => {
    const send = chromeApi?.runtime?.sendMessage;
    if (typeof send !== 'function') {
      resolve(false);
      return;
    }
    try {
      send.call(chromeApi.runtime, { type: 'cf-vault-reauth-done', ...payload }, () => {
        // 读取 lastError 避免未消费告警
        void chromeApi?.runtime?.lastError;
        resolve(true);
      });
    } catch {
      resolve(false);
    }
  });
}

export async function initReauthPage({
  doc = globalThis.document,
  win = globalThis.window,
  chromeApi = globalThis.chrome,
  storage,
  closeDelayMs = 320,
} = {}) {
  if (!doc) return null;

  const params = new URLSearchParams(win?.location?.search || '');
  const mode = params.get('mode') === 'markdown' ? 'markdown' : 'obsidian';
  const intentParam = params.get('intent') === 'pick' ? 'pick' : 'reauth';
  const requestId = params.get('requestId') || '';
  const langParam = params.get('lang');
  const en = langParam ? langParam.toLowerCase().startsWith('en') : isEnglishLocale();
  const tr = makeTranslator(en);

  if (doc.documentElement) doc.documentElement.lang = en ? 'en' : 'zh-CN';

  const titleEl = doc.getElementById('reauth-title');
  const descEl = doc.getElementById('reauth-desc');
  const folderEl = doc.getElementById('reauth-folder');
  const primaryBtn = doc.getElementById('reauth-primary');
  const switchBtn = doc.getElementById('reauth-switch');
  const cancelBtn = doc.getElementById('reauth-cancel');
  const statusEl = doc.getElementById('reauth-status');

  const modeLabel = mode === 'obsidian'
    ? 'Obsidian Vault'
    : tr('vault_mode_markdown', '本地 Markdown 文件夹', 'local Markdown folder');

  const setStatus = (msg, tone = '') => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = `status${tone ? ` ${tone}` : ''}`;
  };

  let status = { configured: false, name: '', permission: 'prompt' };
  try {
    status = await getVaultStatus({ mode, storage });
  } catch { /* fallback to pick */ }

  const isPickOnly = intentParam === 'pick' || !status.configured;

  if (doc.title !== undefined) {
    doc.title = isPickOnly
      ? tr('reauth_doc_pick', 'ContextFlow · 选择本地笔记库', 'ContextFlow · Choose Local Vault')
      : tr('reauth_doc_reauth', 'ContextFlow · 重新授权本地笔记库', 'ContextFlow · Re-authorize Vault');
  }

  if (isPickOnly) {
    if (titleEl) titleEl.textContent = tr('reauth_pick_title', `选择 ${modeLabel}`, `Choose ${modeLabel}`);
    if (descEl) {
      descEl.textContent = tr(
        'reauth_pick_desc',
        '授权后即可免桌面端直接同步单篇阅读笔记，并在本地离线检索共鸣旧笔记。所有读写仅在本地完成。',
        'Grant folder access for zero-desktop single-file sync and offline Vault Radar resonance. Everything stays local.',
      );
    }
    if (primaryBtn) primaryBtn.textContent = tr('reauth_pick_btn', '选择文件夹', 'Choose folder');
    if (switchBtn) switchBtn.hidden = true;
    if (folderEl) folderEl.hidden = true;
  } else {
    if (titleEl) titleEl.textContent = tr('reauth_title', '重新授权本地笔记库', 'Re-authorize local vault');
    if (descEl) {
      descEl.textContent = tr(
        'reauth_desc',
        '浏览器重启后需要点击一次确认，即可恢复直连同步与本地笔记共鸣。',
        'Click once after browser restart to restore direct vault sync and offline note resonance.',
      );
    }
    if (folderEl) {
      folderEl.textContent = status.name || modeLabel;
      folderEl.hidden = false;
    }
    if (primaryBtn) primaryBtn.textContent = tr('reauth_grant_btn', '一键授权并继续', 'Grant access');
    if (switchBtn) {
      switchBtn.textContent = tr('reauth_switch_btn', '改选其他文件夹', 'Choose another folder');
      switchBtn.hidden = false;
    }
  }

  if (cancelBtn) cancelBtn.textContent = tr('reauth_cancel_btn', '取消', 'Cancel');

  let busy = false;
  const setBusy = (next) => {
    busy = next;
    if (primaryBtn) primaryBtn.disabled = next;
    if (switchBtn) switchBtn.disabled = next;
  };

  const finishSuccess = async (result) => {
    setStatus(
      tr('reauth_ok', '✓ 已授权「$1」，正在返回阅读…', '✓ Access granted to “$1”. Returning…', result.name || modeLabel),
      'ok',
    );
    await notifyDone(chromeApi, {
      ok: true,
      mode,
      name: result.name || '',
      permission: result.permission || 'granted',
      requestId,
    });
    if (typeof win?.close === 'function') {
      setTimeout(() => { try { win.close(); } catch { /* ignore */ } }, closeDelayMs);
    }
  };

  const runPick = async () => {
    if (busy) return;
    setBusy(true);
    setStatus(tr('reauth_picking', '请在系统窗口选择笔记库文件夹…', 'Select your vault folder in the dialog…'));
    try {
      const result = await chooseVaultTarget({ mode, picker: win?.showDirectoryPicker || globalThis.showDirectoryPicker, storage });
      await finishSuccess(result);
    } catch (err) {
      if (err?.name === 'AbortError') {
        setStatus(tr('reauth_aborted', '已取消选择文件夹，可随时再次点击。', 'Folder selection cancelled.'));
      } else {
        setStatus(err?.message || tr('reauth_failed', '授权未完成，请重试。', 'Authorization failed. Please try again.'), 'bad');
      }
      setBusy(false);
    }
  };

  const runPrimary = async () => {
    if (busy) return;
    if (isPickOnly) {
      await runPick();
      return;
    }
    setBusy(true);
    setStatus(tr('reauth_requesting', '正在请求文件夹读写权限…', 'Requesting folder permission…'));
    try {
      const result = await reauthorizeVaultTarget({ mode, storage });
      await finishSuccess(result);
    } catch (err) {
      if (err?.code === 'NO_VAULT_TARGET') {
        setBusy(false);
        await runPick();
        return;
      }
      if (err?.name === 'AbortError') {
        setStatus(tr('reauth_aborted', '已取消授权，可随时再次点击。', 'Permission prompt cancelled.'));
      } else {
        setStatus(err?.message || tr('reauth_denied', '未获得读写权限，你也可以改选其他文件夹。', 'Permission not granted. Try again or choose another folder.'), 'bad');
      }
      setBusy(false);
    }
  };

  const runCancel = async () => {
    await notifyDone(chromeApi, { ok: false, cancelled: true, mode, requestId });
    if (typeof win?.close === 'function') {
      try { win.close(); } catch { /* ignore */ }
    }
  };

  primaryBtn?.addEventListener('click', runPrimary);
  switchBtn?.addEventListener('click', runPick);
  cancelBtn?.addEventListener('click', runCancel);

  return { mode, isPickOnly, runPrimary, runPick, runCancel };
}

if (typeof globalThis.document !== 'undefined' && typeof globalThis.window !== 'undefined') {
  if (globalThis.document.readyState === 'loading') {
    globalThis.document.addEventListener('DOMContentLoaded', () => { void initReauthPage(); }, { once: true });
  } else if (globalThis.document.getElementById('reauth-primary')) {
    void initReauthPage();
  }
}
