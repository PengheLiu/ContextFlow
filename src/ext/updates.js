import { createUpdateChecker } from '../core/updates.js';
import { isEnglishLocale, t } from '../core/i18n.js';

export const UPDATE_ALARM = 'contextflow:updates';
const CACHE_KEY = 'publishedUpdateCache', STAGED_KEY = 'stagedExtensionUpdate';
const STORE_URL = 'https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm';
const version = value => typeof value === 'string' && /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*))?$/.test(value)
  && value.split('.').every(part => part.length <= 5 && Number(part) <= 65535);
const newer = (left, right) => {
  if (!version(left) || !version(right)) return false;
  const a = left.split('.').map(Number), b = right.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
};

// Runs only in the trusted worker. Public update requests never carry pairing
// credentials, article URLs, browser identities or reading-library contents.
export function createExtensionUpdates({ chrome, fetch = globalThis.fetch, storageReady = Promise.resolve(), createChecker = createUpdateChecker, now = Date.now } = {}) {
  const manifest = chrome.runtime.getManifest(), currentVersion = manifest.version;
  const development = !manifest.update_url;
  let stagedVersion = '', browserStatus = development ? 'development' : 'idle', checkingBrowser = false;
  let pending, stopped = false, ready;
  const checker = createChecker({ currentVersion, kind: 'extension', fetch,
    loadCache: async () => { await storageReady; return (await chrome.storage.local.get(CACHE_KEY))[CACHE_KEY]; },
    saveCache: async cache => { await storageReady; await chrome.storage.local.set({ [CACHE_KEY]: cache }); },
    onChange: () => { if (ready) void publish(); }, now,
  });
  const snapshot = () => {
    const state = checker.snapshot();
    const staged = newer(stagedVersion, currentVersion);
    const available = staged || state.state === 'available';
    return { ...state, checking: !!state.checking || checkingBrowser, browserStatus, development, available,
      ...(staged ? { state: 'available', latestVersion: stagedVersion, stagedVersion,
        message: `Chrome 已下载 v${stagedVersion}，点击「保存草稿并立即更新」即可一键升级；升级后刷新已打开的文章页即可。` }
        : development ? { message: `${state.message} 当前是开发版，Chrome 商店不会自动更新此副本。` }
          : browserStatus === 'throttled' ? { message: `${state.message} Chrome 暂时限制了商店检查频率，请稍后再试。` }
            : browserStatus === 'unavailable' ? { message: `${state.message} Chrome 商店检查暂不可用，可稍后重试。` }
            : {}),
    };
  };
  async function publish() {
    if (stopped) return;
    const state = snapshot();
    await Promise.allSettled([
      Promise.resolve().then(() => chrome.action?.setBadgeText?.({ text: state.available ? '↑' : '' })),
      Promise.resolve().then(() => chrome.action?.setBadgeBackgroundColor?.({ color: '#aa5009' })),
      Promise.resolve().then(() => chrome.runtime.sendMessage?.({ type: 'cf-update-state', updates: state })),
      Promise.resolve().then(async () => {
        const tabs = await chrome.tabs?.query?.({}) || [];
        await Promise.allSettled(tabs.filter(tab => tab.id != null).map(tab => chrome.tabs.sendMessage(tab.id, { type: 'cf-update-state', updates: state })));
      }),
    ]);
  }
  async function stage(details) {
    if (stopped || !newer(details?.version, currentVersion)) return;
    stagedVersion = details.version; browserStatus = 'update_available';
    try { await storageReady; await chrome.storage.local.set({ [STAGED_KEY]: stagedVersion }); } catch { /* a live staged update remains visible */ }
    await publish();
  }
  function checkBrowser() {
    if (development || typeof chrome.runtime.requestUpdateCheck !== 'function') return Promise.resolve();
    checkingBrowser = true;
    return new Promise(resolve => {
      let finished = false;
      const finish = async (status, details) => {
        if (finished) return;
        finished = true; clearTimeout(timer); checkingBrowser = false;
        browserStatus = ['throttled', 'no_update', 'update_available'].includes(status) ? status : 'unavailable';
        if (status === 'update_available') {
          if (newer(details?.version, currentVersion)) await stage(details);
          else browserStatus = 'unavailable';
        }
        resolve();
      };
      const timer = setTimeout(() => { void finish('unavailable'); }, 8000);
      try {
        chrome.runtime.requestUpdateCheck((status, details) => {
          const error = chrome.runtime.lastError; // consume callback-only error
          void finish(error ? 'unavailable' : status, details);
        });
      } catch { void finish('unavailable'); }
    });
  }
  async function check({ force = false } = {}) {
    await ready;
    if (pending) return pending;
    pending = (async () => {
      // Chrome already checks its store periodically. Request its own check
      // only for an explicit user action, never on an alarm/worker restart.
      await Promise.allSettled([checker.check({ force }), ...(force ? [checkBrowser()] : [])]);
      await publish(); return snapshot();
    })();
    try { return await pending; } finally { pending = null; }
  }
  async function open(operation = 'details') {
    if (!['details', 'manage', 'store'].includes(operation)) throw new Error('无效的更新操作');
    const url = operation === 'manage' ? `chrome://extensions/?id=${chrome.runtime.id}`
      : operation === 'store' ? STORE_URL : chrome.runtime.getURL('options.html#updates');
    await chrome.tabs.create({ url }); return true;
  }
  async function apply() {
    await ready;
    if (!newer(stagedVersion, currentVersion) && !development) {
      throw new Error('Chrome 尚未下载好新版本，请稍后再试或前往商店查看。');
    }
    chrome.runtime.reload();
    return { reloading: true };
  }
  const onAlarm = alarm => { if (alarm.name === UPDATE_ALARM) void check(); };
  const onStaged = details => { void stage(details); };
  const onStartup = () => { void check(); };
  chrome.alarms?.onAlarm?.addListener(onAlarm);
  chrome.runtime.onUpdateAvailable?.addListener(onStaged);
  chrome.runtime.onStartup?.addListener(onStartup);
  ready = (async () => {
    try {
      await storageReady;
      const stored = (await chrome.storage.local.get(STAGED_KEY))[STAGED_KEY];
      if (newer(stored, currentVersion)) { stagedVersion = stored; browserStatus = 'update_available'; }
      else if (stored) await chrome.storage.local.remove(STAGED_KEY);
      if (chrome.alarms?.get && chrome.alarms?.create && !await chrome.alarms.get(UPDATE_ALARM)) {
        await chrome.alarms.create(UPDATE_ALARM, { periodInMinutes: 360 });
      }
    } catch { /* manual checks remain available if alarm/cache setup fails */ }
  })();
  return { snapshot, ready, check, open, apply,
    dispose() { stopped = true; checker.dispose(); chrome.alarms?.onAlarm?.removeListener?.(onAlarm);
      chrome.runtime.onUpdateAvailable?.removeListener?.(onStaged); chrome.runtime.onStartup?.removeListener?.(onStartup); },
  };
}

function localizeUpdateMessage(state) {
  if (!isEnglishLocale()) return state.message || t('upd_not_checked', '尚未检查更新');
  if (state.stagedVersion) {
    return t('upd_msg_staged', 'Chrome 已下载 v$1，点击「保存草稿并立即更新」即可一键升级；升级后刷新已打开的文章页即可。', state.stagedVersion);
  }
  let base;
  if (state.state === 'available' && state.latestVersion) {
    base = t('upd_msg_available', '发现新版本 v$1。Chrome 会自动分发更新；若已下载完成可一键应用更新。', state.latestVersion);
  } else if (state.state === 'current') {
    base = t('upd_msg_current', '当前已是最新公开版本。');
  } else if (state.state === 'error') {
    base = t('upd_msg_error', '暂时无法检查更新，请稍后再试。');
  } else {
    base = t('upd_not_checked', '尚未检查更新');
  }
  const suffix = state.development
    ? ' ' + t('upd_msg_dev_suffix', '当前是开发版，Chrome 商店不会自动更新此副本。')
    : state.browserStatus === 'throttled'
      ? ' ' + t('upd_msg_throttled_suffix', 'Chrome 暂时限制了商店检查频率，请稍后再试。')
      : state.browserStatus === 'unavailable'
        ? ' ' + t('upd_msg_unavail_suffix', 'Chrome 商店检查暂不可用，可稍后重试。')
        : '';
  return base + suffix;
}

// A small DOM adapter keeps remote strings text-only, and never refreshes or
// reloads an extension in response to a newer version being detected.
export function setupUpdatePage({ root = document, request, version, runtime = globalThis.chrome?.runtime } = {}) {
  const $ = id => root.getElementById(id);
  let working = false, applying = false, state;
  const render = value => {
    state = value || state || {};
    const locale = globalThis.navigator?.language || undefined;
    $('update-current').textContent = `v${version}`;
    $('update-latest').textContent = state.latestVersion ? `v${state.latestVersion}` : t('opt_updates_unknown', '尚未确认');
    const message = localizeUpdateMessage(state);
    const checkErr = state.checkError
      ? (isEnglishLocale() && /[\u4e00-\u9fff]/.test(state.checkError) ? t('upd_msg_error', '暂时无法检查更新，请稍后再试。') : state.checkError)
      : '';
    $('update-message').textContent = checkErr
      ? state.available ? `${message} ${checkErr}` : checkErr
      : message;
    $('update-message').dataset.error = String(state.state === 'error' || !!state.checkError);
    $('update-checked').textContent = state.checkedAt
      ? new Date(state.checkedAt).toLocaleString(locale)
      : t('opt_updates_never', '尚未检查');
    const highlightsEl = $('update-highlights');
    if (highlightsEl) {
      const items = Array.isArray(state.highlights) ? state.highlights.filter(Boolean) : [];
      highlightsEl.replaceChildren(...items.map(item => Object.assign(root.createElement('li'), { textContent: item })));
      highlightsEl.hidden = !items.length || !state.available;
    }
    const busyChecking = working || !!state.checking;
    $('check-updates').disabled = busyChecking || applying;
    $('check-updates').textContent = busyChecking
      ? t('upd_checking_btn', '正在检查…')
      : t('opt_update_check_btn', '检查更新');
    $('update-indicator').hidden = !state.available;
    $('update-indicator').title = state.available
      ? (state.latestVersion ? t('upd_indicator_ver', '有可用更新 v$1', state.latestVersion) : t('opt_update_available_title', '有可用更新'))
      : t('opt_updates_title', '应用更新');
    const applyBtn = $('update-apply');
    if (applyBtn) {
      applyBtn.hidden = !state.stagedVersion;
      applyBtn.disabled = applying || working;
      applyBtn.textContent = applying
        ? t('upd_applying_btn', '正在保存草稿并重启…')
        : t('upd_apply_ver_btn', '保存草稿并立即更新至 v$1', state.stagedVersion || '');
    }
    $('update-manage').hidden = !state.available || !!state.development;
    $('update-install-help').textContent = state.development
      ? t('upd_help_dev', '当前副本以开发版方式加载；更新代码后在扩展管理中重新加载即可。')
      : state.stagedVersion
        ? t('upd_help_staged', '点击上方「保存草稿并立即更新」会自动保存已打开文章页的草稿并完成扩展重启；重启后刷新原页面即可。')
        : t('upd_help_store', 'Chrome 会在后台自动下载商店新版本；下载就绪后可在此一键应用更新，切勿卸载扩展以免清空本地阅读库。');

    // 同步「帮助与反馈」顶部的紧凑版本与更新卡
    const supVer = $('support-version');
    if (supVer) supVer.textContent = `v${version}`;
    const supState = $('support-update-state');
    if (supState) {
      supState.textContent = busyChecking
        ? t('upd_checking_btn', '正在检查…')
        : state.available
          ? (state.latestVersion ? t('upd_indicator_ver', '有可用更新 v$1', state.latestVersion) : t('opt_update_available_title', '有可用更新'))
          : state.state === 'current'
            ? t('upd_short_current', '已是最新')
            : state.state === 'error'
              ? t('upd_short_error', '检查失败')
              : t('opt_updates_never', '尚未检查');
    }
    const supCard = $('support-version-card');
    if (supCard) {
      supCard.style.borderColor = state.available ? 'var(--accent)' : '';
      supCard.style.background = state.available ? 'var(--cf-accent-wash)' : '';
    }
    const supCheck = $('support-check-updates');
    if (supCheck) {
      supCheck.disabled = busyChecking || applying;
      supCheck.textContent = busyChecking ? t('upd_checking_btn', '正在检查…') : t('opt_update_check_btn', '检查更新');
    }
    const supApply = $('support-apply-update');
    if (supApply) {
      supApply.hidden = !state.stagedVersion;
      supApply.disabled = applying || working;
      supApply.textContent = applying
        ? t('upd_applying_btn', '正在保存草稿并重启…')
        : t('upd_apply_ver_btn', '保存草稿并立即更新至 v$1', state.stagedVersion || '');
    }
  };
  const refresh = async (force = false) => {
    if (working || applying) return;
    working = true; render();
    try { render(await request({ type: force ? 'cf-check-updates' : 'cf-update-status' })); }
    catch {
      render({
        ...state,
        state: state?.available ? state.state : 'error',
        checkError: t('upd_read_fail', '无法读取更新状态，请重新打开设置页后重试。'),
      });
    }
    finally { working = false; render(); }
  };
  const doApply = async () => {
    if (applying || working) return;
    applying = true; render();
    try {
      await request({ type: 'cf-apply-update' });
    } catch (error) {
      applying = false;
      $('update-message').dataset.error = 'true';
      $('update-message').textContent = (isEnglishLocale() && /[\u4e00-\u9fff]/.test(error?.message || ''))
        ? t('upd_apply_fail', '未能应用更新，请先保存阅读页未完成草稿后重试。')
        : (error.message || t('upd_apply_fail', '未能应用更新，请先保存阅读页未完成草稿后重试。'));
      render();
    }
  };
  $('check-updates').onclick = () => { void refresh(true); };
  if ($('support-check-updates')) $('support-check-updates').onclick = () => { void refresh(true); };
  if ($('update-apply')) $('update-apply').onclick = doApply;
  if ($('support-apply-update')) $('support-apply-update').onclick = doApply;
  for (const [id, operation] of [['update-manage', 'manage'], ['update-store', 'store']]) $(id).onclick = async () => {
    try { await request({ type: 'cf-open-update', operation }); }
    catch { $('update-message').textContent = t('upd_open_fail', '暂时无法打开更新入口，请稍后重试。'); }
  };
  const listener = message => { if (message?.type === 'cf-update-state') render(message.updates); };
  runtime?.onMessage?.addListener(listener);
  void refresh();
  return { refresh, render, dispose: () => runtime?.onMessage?.removeListener?.(listener) };
}
