// 扩展载体的 content script 入口。
//
// 跑在 **ISOLATED world**（MV3 默认）。这不是将就 —— 已实测那里注册的
// CSS.highlights 会在页面上正常绘制（探针：ISOLATED 注册的 ::highlight() 与普通
// <mark> 视觉一致）。所以 UI、锚定、高亮全部留在这里，页面 JS 碰不到我们的任何东西。
//
// 与 userscript 入口（src/skill/main.js）的唯一差别就是**传输层**：
// 那边直接 fetch 并把 token 编译进产物；这边转发给 service worker，token 只在 SW 里。
import { initializePrivateStorage } from './storage.js';
import { request, sendRuntimeMessage, extensionRuntime, runtimeFailure } from './rpc.js';
import { setTransport, setStreamTransport } from '../core/api.js';
import { boot } from '../skill/main.js';
import { blockedScope, isQuietHost, showUnblockChip } from '../skill/blocklist.js';
import { createContentStartup, startupFailureNotice } from './startup.js';

/**
 * 把请求转给 service worker。
 *
 * 刻意不抛异常，把"服务不可达"表示成 status 0 —— api.js 的 call() 据此判定失败，
 * 上层的 outbox 逻辑就与 userscript 路径完全一致，不必为扩展另写一套。
 */
setTransport((path, init = {}) => sendRuntimeMessage({ type: 'cf-fetch', path,
  init: { method: init.method, body: init.body, headers: init.headers } })
  .then(response => response || { status: 0, body: { error: '扩展后台未返回，请保留未保存内容后重试。' } })
  .catch(error => ({ status: 0, body: { error: error.message, code: error.code } })));

setStreamTransport((id, onJob, signal) => new Promise((resolve, reject) => {
  let port, done = false, timer;
  const finish = (error) => {
    if (done) return;
    done = true; clearTimeout(timer); signal?.removeEventListener('abort', abort);
    try { port?.disconnect(); } catch { /* Extension may have been reloaded. */ }
    if (error) reject(error); else resolve();
  };
  const abort = () => finish(Object.assign(new Error('已取消'), { code: 'ABORTED' }));
  const arm = () => { clearTimeout(timer); timer = setTimeout(() => finish(new Error('扩展事件通道超时')), 45000); };
  if (signal?.aborted) { abort(); return; }
  signal?.addEventListener('abort', abort, { once: true });
  try {
    const runtime = extensionRuntime('connect');
    port = runtime.connect({ name: 'cf-job-stream' });
    port.onMessage.addListener((message) => {
      if (done) return;
      arm();
      if (message.type === 'job') onJob(message.job);
      else if (message.type === 'end') finish();
      else if (message.type === 'error') finish(new Error(message.error));
    });
    port.onDisconnect.addListener(() => {
      try {
        extensionRuntime('connect');
        finish(runtimeFailure(runtime.lastError || '扩展事件通道断开'));
      } catch (error) { finish(runtimeFailure(error)); }
    });
    arm(); port.postMessage({ id });
  } catch (error) { finish(runtimeFailure(error)); }
}));

// P2-6：仅在官网域名路径下为 <html> 标记已安装属性（不读取任何页面内容），供试玩页隐藏重复沙盒侧栏。
if (location.hostname === 'pengheliu.github.io' && /^\/ContextFlow(\/|$)/.test(location.pathname)) {
  document.documentElement?.setAttribute('data-contextflow-installed', '1');
}

let app, updates, pendingOpen = false;
const notice=startupFailureNotice({retry:()=>startup.retry(),help:()=>request({type:'cf-open-settings',view:'support'})});
const startup=createContentStartup({
  initialize:initializePrivateStorage,
  supported:()=>/^https?:$/.test(location.protocol) && window===window.top,
  blocked:blockedScope,
  quiet:()=>isQuietHost(),
  showBlocked:(scope)=>{pendingOpen=false;showUnblockChip(scope);},
  showError:()=>{pendingOpen=false;notice.show();},
  clearError:notice.clear,
  start:({explicit=false}={})=>{
  const shouldOpen = pendingOpen;
  pendingOpen = false;
  const directHooks = {
    getCapabilities: () => request({ type: 'cf-capabilities' }).catch(() => null),
    queryVaultRadar: (payload = {}) => request({ type: 'cf-vault-radar-query', ...payload }).catch(() => null),
    syncDirectVault: (payload = {}) => request({ type: 'cf-vault-sync', ...payload }),
    reauthDirectVault: (payload = {}) => request({ type: 'cf-vault-open-reauth', ...payload }),
    syncDirectSiYuan: (urlKey) => request({ type: 'cf-direct-siyuan-sync', urlKey }),
    streamDirectLlm: (payload, onDelta, signal) => new Promise((resolve, reject) => {
      let port, done = false, timer, fullText = '';
      const finish = (error, value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        try { port?.disconnect(); } catch { /* Extension may have been reloaded. */ }
        if (error) reject(error);
        else resolve(value);
      };
      const abort = () => {
        try { port?.postMessage({ type: 'cancel' }); } catch { /* ignore */ }
        finish(Object.assign(new Error('已取消'), { code: 'ABORTED' }));
      };
      const arm = () => {
        clearTimeout(timer);
        timer = setTimeout(() => finish(Object.assign(new Error('AI 流式响应超时'), { code: 'LLM_TIMEOUT' })), 90000);
      };
      if (signal?.aborted) { abort(); return; }
      signal?.addEventListener('abort', abort, { once: true });
      try {
        const runtime = extensionRuntime('connect');
        port = runtime.connect({ name: 'cf-direct-llm-stream' });
        port.onMessage.addListener((message) => {
          if (done) return;
          arm();
          if (message?.type === 'delta') {
            fullText = typeof message.fullText === 'string'
              ? message.fullText
              : (fullText + String(message.text || ''));
            try { onDelta?.(String(message.text || ''), fullText); } catch { /* ignore */ }
          } else if (message?.type === 'done') {
            finish(null, {
              text: typeof message.text === 'string' ? message.text : fullText,
              model: message.model || '',
              provider: message.provider || '',
              usage: message.usage || null,
            });
          } else if (message?.type === 'error') {
            finish(Object.assign(new Error(message.error || 'AI 直连调用失败'), { code: message.code || 'LLM_ERROR' }));
          }
        });
        port.onDisconnect.addListener(() => {
          if (done) return;
          try {
            extensionRuntime('connect');
            finish(runtimeFailure(runtime.lastError || 'AI 流式通道断开'));
          } catch (error) { finish(runtimeFailure(error)); }
        });
        arm();
        port.postMessage(payload || {});
      } catch (error) { finish(runtimeFailure(error)); }
    }),
  };
  app = boot({ initialPanelOpen: shouldOpen ? true : null, forceQuiet: Boolean(explicit || shouldOpen), hooks: directHooks });
  if (app) {
    app.extensionVersion = typeof chrome.runtime?.getManifest === 'function' ? (chrome.runtime.getManifest()?.version || '') : '';
    app.probeDesktopNative = (force = false) => request({ type: 'cf-probe-native', force });
    app.connectDesktopNative = () => request({ type: 'cf-connect-native', consent: true });
    app.openConnectionSettings = () => request({ type: 'cf-open-settings' });
    app.openReadingLibrary = () => request({type:'cf-open-library'});
    app.openUpdateSettings = () => request({ type: 'cf-open-update' });
    app.recordExportMilestone = () => request({ type: 'cf-review-action', action: 'export' }).catch(() => {});
    app.getReviewEligibility = () => request({ type: 'cf-review-eligibility' }).then((r) => Boolean(r?.eligible)).catch(() => false);
    app.onReviewAction = (action) => request({ type: 'cf-review-action', action }).catch(() => {});
    app.consumePendingJump = (key) => request({ type: 'cf-consume-pending-jump', urlKey: key });
    app.getReadingProgress = (key) => request({ type: 'cf-reading-progress-get', urlKey: key });
    app.saveReadingProgress = (key, entry) => request({ type: 'cf-reading-progress-save', urlKey: key, entry });
    Object.assign(app, directHooks);
    app.getExtensionUpdates = () => updates;
    request({ type: 'cf-update-status' }).then(value => {
      updates = value; app?.panel?.renderUpdates?.();
    }).catch(() => {});
    app.refreshCapabilities?.();
    app.panel?.renderStatus();
    if (shouldOpen) app.togglePanel?.(true);
  }
  return app;
  },
});
void startup.start();

// 点扩展图标切换面板。userscript 路径没有这个入口（只能点右缘把手），
// 扩展有图标就顺手接上。
// 实例不存在且页面在停用名单里时，图标点击就是恢复入口 —— 扩展载体没有
// userscript那种"重复执行"的手势，用户主动点图标是唯一明确的敲门信号。
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'cf-update-state' && sender.id === chrome.runtime.id) {
    updates = msg.updates; app?.panel?.renderUpdates?.();
    return;
  }
  if(msg?.type==='cf-flush-edits') {
    if(!app){reply({contextflow:true,ok:startup.ready});return;}
    Promise.resolve(app.ready).then(ready=>{
      if(ready===false)throw new Error('本地阅读记录尚未准备好');
      return app.flushForNavigation();
    }).then(()=>reply({contextflow:true,ok:true}),()=>reply({contextflow:true,ok:false}));
    return true;
  }
  if (msg?.type === 'cf-connection-changed') {
    app?.refreshConnection?.();
    return;
  }
  if (msg?.type !== 'cf-toggle') return;
  if (app) {
    app.togglePanel(msg.open === true ? true : undefined);
  } else if (startup.ready && blockedScope()) {
    showUnblockChip(blockedScope());
  } else {
    if (!startup.failed) pendingOpen = true;
    startup.show();
  }
  reply?.({ ok: true });
});
