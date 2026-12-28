import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { encodeMessage, decodeMessage } from '../src/ext/rpc.js';
import { browserStorage, setBrowserStorage } from '../src/core/browser-storage.js';
import { setOfflineTransport, saveOfflineEvents, available, openOfflineStore } from '../src/core/offline-store.js';

const id = 'a'.repeat(32);
const settingsSender = { id, url: `chrome-extension://${id}/options.html` };
const pageSender = { id, url: 'https://example.org/article', tab: { id: 1 }, frameId: 0 };
const stored = {};
const listeners = {};
let accessLevel;
let lastFetch;
let optionsOpened = 0;
let uninstallUrl = '';
let toggledTab;
let settingsTab;
globalThis.chrome = {
  runtime: { id, getURL: (path) => `chrome-extension://${id}/${path}`,
    onMessage: { addListener: (listener) => { listeners.message = listener; } },
    onInstalled: { addListener: (listener) => { listeners.installed = listener; } },
    openOptionsPage: async () => { optionsOpened++; },
    setUninstallURL: async (url) => { uninstallUrl = url; },
  },
  action: { onClicked: { addListener: (listener) => { listeners.action = listener; } } },
  tabs: { sendMessage: async (tab) => { toggledTab = tab; }, create: async (options) => { settingsTab = options; } },
  storage: { local: {
    setAccessLevel: async (options) => { accessLevel = options.accessLevel; },
    get: async (keys) => Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map((key) => [key, stored[key]])),
    set: async (values) => { Object.assign(stored, structuredClone(values)); },
    remove: async (key) => { delete stored[key]; },
  } },
};
globalThis.fetch = async (url, init) => {
  lastFetch = { url, init };
  return { status: 200, json: async () => ({ ok: true, extensionPaired: true, serviceVersion: '0.3.3', capabilities: ['llm.draft'] }) };
};
const sw = await import('../extension/sw.js');

const send = async (message, sender = pageSender) => {
  const encoded = await encodeMessage(message);
  return new Promise((resolve) => listeners.message(encoded, sender, resolve));
};
assert.equal(accessLevel, 'TRUSTED_CONTEXTS');
assert.equal(uninstallUrl, 'https://pengheliu.github.io/ContextFlow/feedback.html', '卸载反馈页必须为固定无参数静态地址');
assert.equal((await send({type:'cf-offline',method:'offlineStorageStats',args:[]})).ok,false,'网页不能读取全库诊断计数');
assert.equal((await send({ type: 'cf-fetch', path: '/health' })).status, 428);
assert.equal(lastFetch, undefined);
assert.equal((await send({ type: 'cf-check' }, settingsSender)).value.state, 'unpaired');
assert.equal(lastFetch, undefined, '未配对时检查状态不应请求服务');
await listeners.action({ id: 42 });
assert.equal(toggledTab, 42, '未配对也应打开文章侧栏');
assert.equal(optionsOpened, 0, '不能强制新用户先配对');
const originalTabMessage = chrome.tabs.sendMessage;
chrome.tabs.sendMessage = async () => { throw new Error('No receiver'); };
await listeners.action({ id: 43 });
assert.equal(settingsTab.url, `chrome-extension://${id}/options.html#reading-help`);
assert.equal(optionsOpened, 0, '受限或尚未就绪的页面应解释如何继续，不强制配对');
let injectedArgs, lastTogglePayload;
chrome.scripting = {
  executeScript: async (args) => {
    injectedArgs = args;
    chrome.tabs.sendMessage = async (tab, msg) => { toggledTab = tab; lastTogglePayload = msg; };
  },
};
await listeners.action({ id: 44, url: 'https://example.org/preexisting-article' });
assert.deepEqual(injectedArgs, { target: { tabId: 44 }, files: ['app.js'] }, '存量网页点扩展图标应动态注入脚本');
assert.equal(toggledTab, 44, '注入后应立即展开面板');
assert.deepEqual(lastTogglePayload, { type: 'cf-toggle', open: true }, '动态注入后的首点应携带 open:true 确保一次展开');
delete chrome.scripting;
chrome.tabs.sendMessage = originalTabMessage;
// arXiv PDF 一键切换官方 HTML 正文版，不再跳转冷冰冰的帮助页
assert.equal(sw.arxivPdfToHtmlUrl('https://arxiv.org/pdf/2401.12345'), 'https://arxiv.org/html/2401.12345');
assert.equal(sw.arxivPdfToHtmlUrl('https://arxiv.org/pdf/2401.12345v2.pdf'), 'https://arxiv.org/html/2401.12345v2');
assert.equal(sw.arxivPdfToHtmlUrl('https://export.arxiv.org/pdf/2503.01234.pdf#page=2'), 'https://arxiv.org/html/2503.01234');
assert.equal(sw.arxivPdfToHtmlUrl('https://arxiv.org/abs/2401.12345'), '');
assert.equal(sw.arxivPdfToHtmlUrl('https://example.org/pdf/2401.12345.pdf'), '');
let arxivNavigated = null;
chrome.tabs.update = async (tabId, props) => { arxivNavigated = { tabId, props }; };
await listeners.action({ id: 45, url: 'https://arxiv.org/pdf/2401.12345v2.pdf' });
assert.deepEqual(arxivNavigated, { tabId: 45, props: { url: 'https://arxiv.org/html/2401.12345v2' } }, 'arXiv PDF 页点击扩展图标应直接切换到 HTML 精读版');
delete chrome.tabs.update;
assert.equal((await send({ type: 'cf-open-settings' })).ok, true);
assert.equal(settingsTab.url, `chrome-extension://${id}/options.html#connect`);
assert.equal((await send({type:'cf-open-settings',view:'support'})).ok,true);
assert.equal(settingsTab.url,`chrome-extension://${id}/options.html#support`,'startup recovery opens the extension diagnostics, not pairing');
assert.equal((await send({type:'cf-open-settings',view:'https://outside.test/'})).ok,true);
assert.equal(settingsTab.url,`chrome-extension://${id}/options.html#connect`,'page messages cannot choose an arbitrary navigation URL');
assert.equal((await send({type:'cf-open-library'})).ok,true);
assert.equal(settingsTab.url,`chrome-extension://${id}/options.html#library`);
// 已有 options.html 标签打开时优先激活复用，不重复新开标签页
let createdCount = 0;
let updatedTab = null;
let focusedWindow = null;
const origCreate = chrome.tabs.create;
chrome.tabs.create = async (options) => { createdCount++; settingsTab = options; };
chrome.tabs.update = async (tabId, props) => { updatedTab = { tabId, props }; };
chrome.windows = { update: async (windowId, props) => { focusedWindow = { windowId, props }; } };
chrome.runtime.getContexts = async () => [{ tabId: 99, windowId: 7, documentUrl: `chrome-extension://${id}/options.html#start` }];
assert.equal((await send({ type: 'cf-open-settings', view: 'connect' })).ok, true);
assert.equal(createdCount, 0, '已存在 options.html 时不得重复新建标签页');
assert.deepEqual(updatedTab, { tabId: 99, props: { active: true, url: `chrome-extension://${id}/options.html#connect` } });
assert.deepEqual(focusedWindow, { windowId: 7, props: { focused: true } });
assert.equal((await send({ type: 'cf-open-library' })).ok, true);
assert.equal(createdCount, 0);
assert.deepEqual(updatedTab, { tabId: 99, props: { active: true, url: `chrome-extension://${id}/options.html#library` } });
delete chrome.runtime.getContexts;
delete chrome.tabs.update;
delete chrome.windows;
chrome.tabs.create = origCreate;
assert.equal((await send({type:'cf-flush-reading'})).ok,false,'阅读页不能触发全局保存或读取整个阅读库');
assert.equal((await send({type:'cf-flush-reading'},settingsSender)).ok,true);
const originalQuery=chrome.tabs.query,originalSend=chrome.tabs.sendMessage;
chrome.tabs.query=async()=>[{id:12}];
chrome.tabs.sendMessage=async()=>({contextflow:true,ok:false});
assert.equal((await send({type:'cf-flush-reading'},settingsSender)).ok,false,'未保存内容必须阻止生成备份');
chrome.tabs.sendMessage=async()=>{throw new Error('Receiving end does not exist');};
assert.equal((await send({type:'cf-flush-reading'},settingsSender)).ok,true,'没有插件的浏览器标签不影响备份');
chrome.tabs.sendMessage=async()=>{throw new Error('Message port closed before response');};
assert.equal((await send({type:'cf-flush-reading'},settingsSender)).ok,false,'未知保存失败不能静默跳过');
chrome.tabs.query=originalQuery;chrome.tabs.sendMessage=originalSend;
assert.equal((await send({ type: 'cf-status' }, { ...settingsSender, url: settingsSender.url + '#connect' })).ok, true);
assert.equal((await send({ type: 'cf-status' }, { ...settingsSender, id: 'b'.repeat(32) })).ok, false);
assert.equal((await send({ type: 'cf-status' })).ok, false);
assert.equal((await send({ type: 'cf-configuration-changed' })).ok, false, '网页不能广播配置更改');
assert.equal((await send({ type: 'cf-configuration-changed' }, settingsSender)).ok, true);
const token = 'a'.repeat(43);
assert.equal((await send({ type: 'cf-connect', token, consent: true })).ok, false);
assert.equal((await send({ type: 'cf-connect', token, consent: false }, settingsSender)).ok, false);
assert.equal((await send({ type: 'cf-connect', token, consent: true }, settingsSender)).ok, true);
assert.equal(stored.connection.token, token);
assert.equal((await send({ type: 'cf-check' }, settingsSender)).value.state, 'connected');
assert.equal((await send({ type: 'cf-check' })).ok, false, '网页侧不得读取连接诊断');
const successfulFetch = globalThis.fetch;
globalThis.fetch = async () => ({ status: 200, json: async () => ({ ok: true, extensionPaired: true, serviceVersion: '0.3.1' }) });
const outdated = await send({ type: 'cf-check' }, settingsSender);
assert.equal(outdated.value.state, 'update-required');
assert.equal(outdated.value.service.serviceVersion, '0.3.1');
assert.equal(JSON.stringify(outdated).includes(token), false);
for (const [status, state] of [[401, 'unauthorized'], [403, 'unauthorized'], [404, 'incompatible'], [502, 'error']]) {
  globalThis.fetch = async () => ({ status, json: async () => ({}) });
  const result = await send({ type: 'cf-check' }, settingsSender);
  assert.equal(result.value.state, state);
  assert.equal(JSON.stringify(result).includes(token), false);
}
globalThis.fetch = async () => { throw new Error('offline'); };
assert.equal((await send({ type: 'cf-check' }, settingsSender)).value.state, 'unavailable');
globalThis.fetch = successfulFetch;
assert.equal(JSON.stringify(await send({ type: 'cf-status' }, settingsSender)).includes(token), false);
await send({ type: 'cf-fetch', path: '/health', init: { headers: { Authorization: 'evil' } } });
assert.equal(lastFetch.init.headers.Authorization, `Bearer ${token}`);
assert.equal(lastFetch.init.headers['X-ContextFlow-Extension'], id);
assert.equal(lastFetch.init.redirect, 'error');
assert.equal((await send({ type: 'cf-fetch', path: '//evil.example/health' })).status, 400);
assert.equal((await send({ type: 'cf-fetch', path: '/health/../config' })).status, 400);
assert.equal((await send({ type: 'cf-ui-write', key: 'connection', value: '{}' })).ok, false);
await send({ type: 'cf-ui-write', key: 'contextflow:ui', value: '{"open":true}' });
assert.equal((await send({ type: 'cf-ui-snapshot' })).value['contextflow:ui'], '{"open":true}');
assert.equal((await send({ type: 'cf-ui-snapshot' }, { ...pageSender, url: 'https://other.example/article' })).value['contextflow:ui'], null);
assert.equal((await send({ type: 'cf-offline', method: 'openOfflineStore', args: [] })).ok, false);
for(const method of ['readingLibrarySnapshot','restoreReadingLibrary'])assert.equal((await send({type:'cf-offline',method,args:[]})).ok,false,'全库操作不向阅读页 RPC 开放');
const event = { id: 'event-1', urlKey: 'article-1', action: 'highlight', value: 'private-note' };
assert.equal((await send({ type: 'cf-offline', method: 'saveOfflineEvents', args: [[event]] })).ok, true);
const events = await send({ type: 'cf-offline', method: 'listOfflineEvents', args: ['article-1'] });
assert.equal(events.value[0].value, 'private-note');
const asset = await send({ type: 'cf-offline', method: 'saveOfflineAsset', args: [new Blob(['image-bytes'], { type: 'image/png' })] });
assert.equal(asset.ok, true);
assert.equal(await decodeMessage(asset.value).blob.text(), 'image-bytes');
const storedAsset = await send({ type: 'cf-offline', method: 'getOfflineAsset', args: [asset.value.id] });
assert.equal(await decodeMessage(storedAsset.value).blob.text(), 'image-bytes');
await send({ type: 'cf-disconnect' }, settingsSender);
assert.equal((await send({ type: 'cf-fetch', path: '/health' })).status, 428);

// 1-click native desktop pairing from article sidebar with dynamic loopback port
const dynamicToken = 'b'.repeat(43);
chrome.runtime.connectNative = () => {
  const msgListeners = [], discListeners = [];
  return {
    onMessage: { addListener: fn => msgListeners.push(fn) },
    onDisconnect: { addListener: fn => discListeners.push(fn) },
    postMessage: () => queueMicrotask(() => msgListeners.forEach(fn => fn({
      ok: true, protocolVersion: 1, baseUrl: 'http://127.0.0.1:49152', token: dynamicToken,
    }))),
    disconnect: () => {},
  };
};
const nativeRes = await send({ type: 'cf-connect-native', consent: true }, pageSender);
assert.equal(nativeRes.ok, true, '阅读页侧栏应支持一键发起桌面端配对');
assert.equal(stored.connection.baseUrl, 'http://127.0.0.1:49152');
await send({ type: 'cf-fetch', path: '/health' });
assert.equal(lastFetch.url, 'http://127.0.0.1:49152/health', '已绑定的动态回环端口应用于后续服务请求');
await send({ type: 'cf-disconnect' }, settingsSender);

// Native probe parses { ok: true, type: 'probe', version } properly
chrome.runtime.connectNative = () => {
  const msgListeners = [];
  return {
    onMessage: { addListener: fn => msgListeners.push(fn) },
    onDisconnect: { addListener: () => {} },
    postMessage: (req) => {
      assert.equal(req.type, 'probe');
      queueMicrotask(() => msgListeners.forEach(fn => fn({ ok: true, type: 'probe', version: '1.2.1' })));
    },
    disconnect: () => {},
  };
};
const probeRes = await send({ type: 'cf-probe-native', force: true }, pageSender);
assert.equal(probeRes.ok, true);
assert.equal(probeRes.value.installed, true);
assert.equal(probeRes.value.serviceVersion, '1.2.1');

setOfflineTransport(async (method, args) => ({ method, args }));
assert.equal(available(), true);
assert.throws(() => openOfflineStore(), /私有存储/);
assert.equal((await saveOfflineEvents([event])).method, 'saveOfflineEvents');
setOfflineTransport(null);
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('宿主存储不可访问'); } });
setBrowserStorage({ getItem: () => 'private' });
assert.equal(browserStorage().getItem('key'), 'private');
console.log('扩展运行时：来源校验、配对、凭证不回显、站点偏好隔离、离线记录与图片 RPC 通过');
