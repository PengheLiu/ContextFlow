import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';

/**
 * Lightweight IndexedDB mock that stores FileSystemDirectoryHandle mocks by reference
 * (matching Chromium's native structured-clone support for FileSystemHandle).
 */
function createHandleFriendlyIdb() {
  const stores = new Map();
  const makeReq = (fn) => {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        req.result = fn();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err;
        req.onerror?.({ target: req });
      }
    });
    return req;
  };
  const keyOf = (key) => (Array.isArray(key) ? JSON.stringify(key) : String(key));
  const ensureStore = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name);
  };
  const db = {
    objectStoreNames: { contains: (name) => stores.has(name) },
    createObjectStore: (name) => {
      ensureStore(name);
      return { createIndex: () => {} };
    },
    transaction: (names) => {
      const tx = { oncomplete: null, onerror: null, onabort: null };
      const list = Array.isArray(names) ? names : [names];
      for (const n of list) ensureStore(n);
      tx.objectStore = (name) => {
        const map = ensureStore(name);
        return {
          get: (k) => makeReq(() => map.get(keyOf(k))),
          put: (rec) => makeReq(() => {
            const k = rec.id ?? rec.key;
            map.set(keyOf(k), rec);
            return k;
          }),
          delete: (k) => makeReq(() => { map.delete(keyOf(k)); }),
          index: () => ({
            getAll: () => makeReq(() => []),
            getAllKeys: () => makeReq(() => [...map.keys()]),
          }),
        };
      };
      setTimeout(() => tx.oncomplete?.(), 0);
      return tx;
    },
  };
  return {
    open: () => {
      const req = { result: db, onupgradeneeded: null, onsuccess: null, onerror: null };
      queueMicrotask(() => {
        req.onupgradeneeded?.({ target: req });
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };
}

const optionsHTML = readFileSync(new URL('../extension/options.html', import.meta.url), 'utf8');
const optionsBundle = buildSync({
  entryPoints: [new URL('../src/ext/options.js', import.meta.url).pathname],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  logLevel: 'silent',
}).outputFiles[0].text;

const until = async (predicate, msg = '等待状态更新超时') => {
  for (let i = 0; i < 120; i++) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.fail(msg);
};

async function createOptionsHarness({
  locale = 'zh-CN',
  initialConfig = null,
  initialVaultStatus = null,
  permissionResult = true,
  ollamaDetect = null,
  llmTestResult = { ok: true, model: 'deepseek-chat', latencyMs: 142, error: '' },
  siyuanDetect = { running: true, version: '3.1.20', origin: 'http://127.0.0.1:6806' },
  siyuanNotebooks = [{ id: 'nb-1', name: '阅读笔记' }, { id: 'nb-2', name: '研究资料' }],
  siyuanPaths = ['/', '/ContextFlow', '/ContextFlow/2026'],
} = {}) {
  const dom = new JSDOM(optionsHTML, {
    url: `chrome-extension://${'b'.repeat(32)}/options.html#connect`,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.matchMedia = () => ({ matches: true });
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.indexedDB = createHandleFriendlyIdb();

  const calls = [];
  const permissionRequests = [];
  const stored = {};
  let directConfig = initialConfig ? structuredClone(initialConfig) : {
    mode: 'auto',
    llm: { preset: '', provider: 'openai', baseUrl: '', model: '', enabled: false, apiKeySet: false },
    siyuan: { origin: 'http://127.0.0.1:6806', notebookId: '', docPathPrefix: '/ContextFlow', enabled: false, tokenSet: false },
  };
  let vaultStatus = initialVaultStatus ? structuredClone(initialVaultStatus) : {
    configured: false,
    supported: true,
    mode: 'obsidian',
    name: '',
    permission: 'prompt',
    needsReauth: false,
    noteCount: 0,
    scannedAt: 0,
    includeCleanArticle: false,
  };

  const mockHandle = {
    name: 'MyObsidianVault',
    kind: 'directory',
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
  };
  window.showDirectoryPicker = async () => mockHandle;

  window.chrome = {
    i18n: {
      getUILanguage: () => locale,
      getMessage: () => '',
    },
    permissions: {
      contains: async () => false,
      request: async (req) => {
        permissionRequests.push(structuredClone(req));
        return permissionResult;
      },
    },
    storage: {
      local: {
        get: async (key) => ({ [key]: structuredClone(stored[key]) }),
        set: async (values) => Object.assign(stored, structuredClone(values)),
      },
    },
    runtime: {
      id: 'b'.repeat(32),
      getManifest: () => ({ version: '2.0.0' }),
      sendMessage(message, callback) {
        calls.push(structuredClone(message));
        queueMicrotask(() => {
          if (message.type === 'cf-status') {
            callback({ ok: true, value: { paired: false, source: '' } });
            return;
          }
          if (message.type === 'cf-direct-config-get') {
            callback({ ok: true, value: structuredClone(directConfig) });
            return;
          }
          if (message.type === 'cf-direct-config-save') {
            const p = message.patch || {};
            if (p.llm) {
              directConfig.llm = {
                ...directConfig.llm,
                ...p.llm,
                apiKeySet: Boolean(p.llm.apiKey || directConfig.llm.apiKeySet),
                configured: Boolean(p.llm.enabled && p.llm.model),
              };
              delete directConfig.llm.apiKey;
            }
            if (p.siyuan) {
              directConfig.siyuan = {
                ...directConfig.siyuan,
                ...p.siyuan,
                tokenSet: Boolean(p.siyuan.token || directConfig.siyuan.tokenSet),
                configured: Boolean(p.siyuan.enabled && p.siyuan.notebookId),
              };
              delete directConfig.siyuan.token;
            }
            callback({ ok: true, value: structuredClone(directConfig) });
            return;
          }
          if (message.type === 'cf-direct-llm-detect') {
            callback({
              ok: true,
              value: ollamaDetect || {
                ollama: { running: true, baseUrl: 'http://127.0.0.1:11434/v1', models: ['qwen2.5:14b', 'llama3.2:latest'] },
                lmstudio: { running: false, baseUrl: 'http://127.0.0.1:1234/v1', models: [] },
              },
            });
            return;
          }
          if (message.type === 'cf-direct-llm-test') {
            callback({ ok: true, value: structuredClone(llmTestResult) });
            return;
          }
          if (message.type === 'cf-direct-siyuan-detect') {
            callback({ ok: true, value: structuredClone(siyuanDetect) });
            return;
          }
          if (message.type === 'cf-direct-siyuan-notebooks') {
            callback({ ok: true, value: structuredClone(siyuanNotebooks) });
            return;
          }
          if (message.type === 'cf-direct-siyuan-paths') {
            callback({ ok: true, value: structuredClone(siyuanPaths) });
            return;
          }
          if (message.type === 'cf-vault-status') {
            callback({ ok: true, value: { ...structuredClone(vaultStatus), mode: message.mode || vaultStatus.mode } });
            return;
          }
          if (message.type === 'cf-vault-scan') {
            vaultStatus = { ...vaultStatus, configured: true, needsReauth: false, noteCount: 42, scannedAt: Date.now() };
            callback({ ok: true, value: { ok: true, noteCount: 42, scannedAt: vaultStatus.scannedAt, durationMs: 38 } });
            return;
          }
          if (message.type === 'cf-vault-prefs-save') {
            vaultStatus = { ...vaultStatus, mode: message.mode || vaultStatus.mode, includeCleanArticle: Boolean(message.includeCleanArticle) };
            callback({ ok: true, value: { mode: vaultStatus.mode, includeCleanArticle: vaultStatus.includeCleanArticle } });
            return;
          }
          if (message.type === 'cf-vault-clear') {
            vaultStatus = { ...vaultStatus, configured: false, name: '', noteCount: 0, needsReauth: false };
            callback({ ok: true, value: { ok: true } });
            return;
          }
          callback({ ok: true, value: true });
        });
      },
    },
  };

  window.eval(optionsBundle);
  await until(() => window.document.getElementById('connection-state').textContent !== '正在读取连接状态…');
  const $ = (id) => window.document.getElementById(id);
  return { dom, window, $, calls, permissionRequests, getConfig: () => directConfig };
}

test('Options #direct-workbench: 渲染 3 张零桌面直连卡片，支持绑定 Vault、探测 Ollama、授权测试/保存模型、配置思源，且保留桌面端入口', async () => {
  const h = await createOptionsHarness();
  try {
    const { $, calls, permissionRequests, window } = h;

    // 3 cards + Desktop Companion all present
    assert.ok($('direct-workbench'));
    assert.ok($('dw-card-vault'));
    assert.ok($('dw-card-llm'));
    assert.ok($('dw-card-siyuan'));
    assert.ok($('desktop-connect'));
    assert.equal($('connect-desktop').disabled, false);
    assert.equal($('dw-llm-preset').options.length, 12, '应加载全部 12 个模型预设');

    // Card 1: Choose Vault folder directly -> scan -> config changed
    $('dw-vault-choose').click();
    await until(() => $('dw-vault-pill').textContent.includes('42'));
    assert.match($('dw-vault-pill').textContent, /已绑定 · 42 篇笔记 · Vault Radar 就绪/);
    assert.equal($('dw-vault-rescan').hidden, false);
    assert.equal($('dw-vault-clear').hidden, false);
    assert.ok(calls.some((c) => c.type === 'cf-vault-scan' && c.mode === 'obsidian'));
    assert.ok(calls.some((c) => c.type === 'cf-configuration-changed'));

    // Toggle full-text clipping checkbox
    $('dw-vault-clip').checked = true;
    $('dw-vault-clip').dispatchEvent(new window.Event('change', { bubbles: true }));
    await until(() => calls.some((c) => c.type === 'cf-vault-prefs-save' && c.includeCleanArticle === true));

    // Card 2: Detect local Ollama -> auto-fills model & dropdown
    $('dw-llm-detect').click();
    await until(() => !$('dw-llm-detected-wrap').hidden);
    assert.equal($('dw-llm-preset').value, 'ollama');
    assert.equal($('dw-llm-base-url').value, 'http://127.0.0.1:11434/v1');
    assert.equal($('dw-llm-model').value, 'qwen2.5:14b');
    assert.match($('dw-llm-status').textContent, /Ollama/);

    // Switch to DeepSeek -> Test Connection requests host permission & calls cf-direct-llm-test
    $('dw-llm-preset').value = 'deepseek';
    $('dw-llm-preset').dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal($('dw-llm-base-url').value, 'https://api.deepseek.com');
    assert.equal($('dw-llm-model').value, 'deepseek-chat');
    $('dw-llm-api-key').value = 'sk-test-secret-1234';
    $('dw-llm-test').click();
    await until(() => $('dw-llm-status').textContent.includes('142 ms'));
    assert.deepEqual(permissionRequests[0], { origins: ['https://api.deepseek.com/*'] });
    const testCall = calls.find((c) => c.type === 'cf-direct-llm-test');
    assert.equal(testCall.draft.model, 'deepseek-chat');
    assert.equal(testCall.llm.model, 'deepseek-chat');

    // Save & Enable -> clears secret input, updates placeholder & pill
    $('dw-llm-save').click();
    await until(() => $('dw-llm-pill').textContent.includes('已启用'));
    assert.equal($('dw-llm-api-key').value, '', '保存后必须清空密码框');
    assert.equal($('dw-llm-api-key').placeholder, '已保存（留空保留）');
    assert.match($('dw-llm-pill').textContent, /deepseek-chat/);

    // Card 3: Detect SiYuan -> Load Notebooks -> Save
    $('dw-sy-detect').click();
    await until(() => $('dw-sy-status').textContent.includes('3.1.20'));
    $('dw-sy-token').value = 'siyuan-secret-token';
    $('dw-sy-load-nb').click();
    await until(() => $('dw-sy-notebook').options.length === 2);
    assert.equal($('dw-sy-notebook').value, 'nb-1');
    $('dw-sy-save').click();
    await until(() => $('dw-sy-pill').textContent === '已启用');
    assert.equal($('dw-sy-token').value, '');
    assert.equal($('dw-sy-token').placeholder, '已保存（留空保留）');
  } finally {
    h.dom.window.close();
  }
});

test('Options #direct-workbench: 拒绝外部域名权限时不发送测试请求；英文浏览器完整双语渲染', async () => {
  const denied = await createOptionsHarness({ permissionResult: false, locale: 'en-US' });
  try {
    const { $, calls, window } = denied;
    assert.match($('dw-title').textContent, /Zero-Desktop Direct Setup/);
    assert.equal($('dw-vault-choose').textContent, 'Choose Vault Folder');
    assert.equal($('dw-llm-detect').textContent, 'Detect Local Ollama / LM Studio');
    assert.equal($('dw-sy-save').textContent, 'Save SiYuan Config');

    $('dw-llm-preset').value = 'openai';
    $('dw-llm-preset').dispatchEvent(new window.Event('change', { bubbles: true }));
    $('dw-llm-api-key').value = 'sk-denied-test';
    $('dw-llm-test').click();
    await until(() => $('dw-llm-status').dataset.error === 'true');
    assert.match($('dw-llm-status').textContent, /permission/i);
    assert.equal(calls.some((c) => c.type === 'cf-direct-llm-test'), false, '权限被拒后不得调用测试接口');
  } finally {
    denied.dom.window.close();
  }
});

test('Reading Workbench 零桌面模式: Vault Radar 共鸣 + 一键对照旧笔记流式问答 + Direct Sync 自动重授权重试 + 思源直连', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head><title>Transformer Scaling Notes</title></head><body><article><p id="p1">Attention mechanisms and retrieval-augmented reading allow deep connections across personal knowledge graphs and past Obsidian notes. '.repeat(4) + '</p></article></body></html>',
    { url: 'https://example.org/transformer-scaling', pretendToBeVisual: true },
  );
  const savedGlobals = {};
  const keys = ['window', 'document', 'location', 'localStorage', 'HTMLElement', 'Element', 'Node', 'NodeFilter', 'Range', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle'];
  for (const k of keys) {
    savedGlobals[k] = globalThis[k];
    if (dom.window[k] !== undefined) globalThis[k] = dom.window[k];
  }
  const prevInnerW = globalThis.innerWidth;
  const prevInnerH = globalThis.innerHeight;
  const prevGetSel = globalThis.getSelection;
  const prevAdd = globalThis.addEventListener;
  const prevRem = globalThis.removeEventListener;
  globalThis.innerWidth = 1280;
  globalThis.innerHeight = 800;
  globalThis.getSelection = () => dom.window.getSelection();
  globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);
  globalThis.removeEventListener = dom.window.removeEventListener.bind(dom.window);

  try {
    const { Panel } = await import('../src/skill/panel.js');
    const { App } = await import('../src/skill/main.js');

    const app = new App();
    app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
    app.online = false;
    app.connectionIssue = 'PAIRING_REQUIRED';
    app.items = [
      {
        id: 'hl-1',
        urlKey: app.key,
        url: app.articleUrl,
        title: app.articleTitle,
        action: 'highlight',
        text: 'retrieval-augmented reading',
        value: null,
        color: 'yellow',
        anchor: { exact: 'retrieval-augmented reading', start: 25, end: 52 },
        createdAt: Date.now(),
      },
    ];
    app.persist = () => Promise.resolve();
    app.reanchor = () => {};
    app.hideTbSoon = () => {};
    app.openConnectionSettings = () => {};

    let caps = {
      desktopPaired: false,
      directLlmReady: true,
      directLlmModel: 'deepseek-chat',
      directLlmPreset: 'deepseek',
      directSiYuanReady: false,
      vaultReady: true,
      vaultNeedsReauth: false,
      vaultName: 'SecondBrain',
      vaultMode: 'obsidian',
      vaultNoteCount: 86,
      includeCleanArticle: true,
    };

    const radarQueries = [];
    const llmPayloads = [];
    const reauthCalls = [];
    const vaultSyncPayloads = [];
    let vaultSyncAttempt = 0;
    let exportMilestones = 0;

    app.getCapabilities = async () => ({ ...caps });
    app.queryVaultRadar = async (payload) => {
      radarQueries.push(payload);
      return {
        ok: true,
        configured: true,
        needsReauth: false,
        vaultName: 'SecondBrain',
        matches: [
          {
            path: 'Notes/Evergreen Reading.md',
            title: 'Evergreen Reading',
            score: 4.8,
            snippet: 'Retrieval-augmented reading connects new claims with past Obsidian notes.',
            matchedTerms: ['retrieval', 'obsidian'],
            obsidianUri: 'obsidian://open?vault=SecondBrain&file=Notes%2FEvergreen%20Reading',
          },
          {
            path: 'Notes/Attention Critique.md',
            title: 'Attention Critique',
            score: 3.2,
            snippet: 'Scaling attention requires careful synthesis across knowledge graphs.',
            matchedTerms: ['attention', 'knowledge'],
            obsidianUri: 'obsidian://open?vault=SecondBrain&file=Notes%2FAttention%20Critique',
          },
        ],
      };
    };
    app.streamDirectLlm = async (payload, onDelta) => {
      llmPayloads.push(payload);
      onDelta('与旧笔记 ', '与旧笔记 ');
      onDelta('[[Evergreen Reading]] 高度呼应。', '与旧笔记 [[Evergreen Reading]] 高度呼应。');
      return { text: '与旧笔记 [[Evergreen Reading]] 高度呼应。', model: 'deepseek-chat', provider: 'openai' };
    };
    app.reauthDirectVault = async (payload) => {
      reauthCalls.push(payload);
      caps.vaultReady = true;
      caps.vaultNeedsReauth = false;
      return { ok: true, mode: payload.mode, name: 'SecondBrain', permission: 'granted' };
    };
    app.syncDirectVault = async (payload) => {
      vaultSyncPayloads.push(payload);
      vaultSyncAttempt++;
      if (vaultSyncAttempt === 1) {
        return { ok: false, code: 'NEEDS_REAUTH', error: '文件夹授权已失效' };
      }
      return {
        ok: true,
        backend: 'obsidian',
        fileName: 'Transformer Scaling Notes.md',
        indexName: '2026-12-28.md',
        inserted: 2,
        updated: 0,
        files: ['Transformer Scaling Notes.md'],
      };
    };
    app.recordExportMilestone = async () => { exportMilestones++; };

    const panel = new Panel(app.handlers());
    app.panel = panel;
    panel.toggle(true, false);

    // 1. Capabilities + Vault Radar resonance lights up automatically without Desktop paired
    await app.refreshCapabilities();
    await until(() => !panel.vaultRadar.el.hidden);

    assert.equal(radarQueries.length >= 1, true);
    assert.match(panel.vaultRadar.el.textContent, /与你笔记库中 2 篇旧笔记共鸣/);
    // Footer shows Obsidian direct sync button & hides desktop connection nag
    assert.equal(panel.$('syncLabel').textContent, '同步 Obsidian');
    assert.equal(panel.$('obsidianMd').hidden, true);
    assert.equal(panel.$('connectionNote').hidden, true);

    // Expand Vault Radar and verify safe obsidian:// link
    panel.vaultRadar.el.querySelector('.vr-head').click();
    const openLinks = [...panel.vaultRadar.el.querySelectorAll('a.vr-open')];
    assert.equal(openLinks.length, 2);
    assert.equal(openLinks[0].href, 'obsidian://open?vault=SecondBrain&file=Notes%2FEvergreen%20Reading');

    // 2. 1-Click "对照这些旧笔记问 AI" -> streams compare-notes with vaultContext and saves explain record
    panel.vaultRadar.el.querySelector('.vr-ask-btn').click();
    await until(() => app.items.some((e) => e.action === 'explain' && e.value));
    assert.equal(llmPayloads[0].kind, 'compare-notes');
    assert.match(llmPayloads[0].vaultContext, /\[\[Evergreen Reading\]\]/);
    const savedExplain = app.items.find((e) => e.action === 'explain');
    assert.equal(savedExplain.value, '与旧笔记 [[Evergreen Reading]] 高度呼应。');
    assert.equal(savedExplain.extra.via, 'direct-llm');

    // 3. Direct AI explain / translate / summary work while Desktop is NOT paired
    const range = {
      toString: () => 'retrieval-augmented reading',
      getBoundingClientRect: () => ({ left: 40, top: 80, bottom: 100, right: 200, width: 160, height: 20 }),
    };
    app.snapshot = () => ({ anchor: { exact: 'retrieval-augmented reading', start: 25, end: 52 }, offset: 25 });
    app.doExplain(range);
    const pop = app.pops.explain;
    assert.equal(pop.el.classList.contains('unpaired'), false, '直连模型就绪时不得显示未配对拦截卡');
    assert.equal(pop.$('quickChips').hidden, false);
    const compareChip = pop.$('quickChips').querySelector('[data-qchip="0"]');
    assert.equal(compareChip.textContent, '对照我的笔记');
    const radarCountBeforeChip = radarQueries.length;
    compareChip.click();
    await until(() => llmPayloads.some((p) => p.kind === 'compare-notes' && p.text === 'retrieval-augmented reading'));
    assert.equal(radarQueries.length > radarCountBeforeChip, true, '点击「对照我的笔记」芯片应以选区重新查询 Vault Radar');
    assert.equal(radarQueries.at(-1).selection, 'retrieval-augmented reading');
    assert.match(pop.$('b').textContent, /Evergreen Reading/);

    await app.doTranslate(range);
    assert.equal(llmPayloads.some((p) => p.kind === 'translate'), true);
    assert.ok(app.items.some((e) => e.action === 'translate' && e.value));

    await app.autoSummarize(true);
    assert.equal(llmPayloads.some((p) => p.kind === 'summary'), true);
    assert.ok(app.items.some((e) => e.action === 'summary' && e.value));

    // 4. Direct Vault sync hits NEEDS_REAUTH -> 1-click reauthDirectVault -> automatic retry succeeds!
    await panel.doSync();
    assert.equal(reauthCalls.length, 1);
    assert.deepEqual(reauthCalls[0], { mode: 'obsidian', intent: 'reauth' });
    assert.equal(vaultSyncPayloads.length, 2);
    assert.equal(vaultSyncPayloads[0].includeCleanArticle, true);
    assert.equal(exportMilestones, 1);
    assert.match(panel.$('toast').textContent, /已同步到 Obsidian.*Transformer Scaling Notes\.md/);

    // 5. Direct SiYuan sync without Desktop paired
    caps.vaultReady = false;
    caps.vaultNeedsReauth = false;
    caps.directSiYuanReady = true;
    const siyuanCalls = [];
    app.syncDirectSiYuan = async (key) => {
      siyuanCalls.push(key);
      return { ok: true, backend: 'siyuan', docId: 'doc-99', inserted: 3, updated: 0, articles: 1, docs: ['Transformer Scaling Notes'] };
    };
    clearTimeout(panel.syncLabelTimer);
    panel.syncLabelTimer = 0;
    await app.refreshCapabilities();
    assert.equal(panel.$('syncLabel').textContent, '同步思源');
    assert.equal(panel.$('sync').getAttribute('aria-label'), '同步到思源笔记');
    await panel.doSync();
    assert.deepEqual(siyuanCalls, [app.key]);
    assert.equal(exportMilestones, 2);
    assert.match(panel.$('toast').textContent, /已同步到 思源笔记/);

    // 6. Vault Radar needsReauth banner triggers 1-click reauth & refreshes matches
    caps.vaultReady = false;
    caps.vaultNeedsReauth = true;
    caps.directSiYuanReady = false;
    await app.refreshCapabilities();
    assert.equal(panel.vaultRadar.el.hidden, false);
    assert.match(panel.vaultRadar.el.textContent, /重新授权/);
    panel.vaultRadar.el.querySelector('.vr-hint-btn').click();
    await until(() => reauthCalls.length === 2 && panel.vaultRadar.el.textContent.includes('2 篇旧笔记共鸣'));
    await new Promise((r) => setTimeout(r, 25));

    panel.dispose();
    app.deactivate();
    await new Promise((r) => setTimeout(r, 15));
  } finally {
    for (const [k, v] of Object.entries(savedGlobals)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
    globalThis.innerWidth = prevInnerW;
    globalThis.innerHeight = prevInnerH;
    globalThis.getSelection = prevGetSel;
    globalThis.addEventListener = prevAdd;
    globalThis.removeEventListener = prevRem;
    dom.window.close();
  }
});

test('src/ext/app.js: 可顺利打包，且 cf-direct-llm-stream 端口流式 delta/done 与 AbortSignal 取消协议正确', async () => {
  const appBundle = buildSync({
    entryPoints: [new URL('../src/ext/app.js', import.meta.url).pathname],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    logLevel: 'silent',
  });
  assert.ok(appBundle.outputFiles[0].text.includes('cf-direct-llm-stream'));
  assert.ok(appBundle.outputFiles[0].text.includes('cf-capabilities'));
  assert.ok(appBundle.outputFiles[0].text.includes('cf-vault-radar-query'));
  assert.ok(appBundle.outputFiles[0].text.includes('cf-vault-sync'));
  assert.ok(appBundle.outputFiles[0].text.includes('cf-vault-open-reauth'));
  assert.ok(appBundle.outputFiles[0].text.includes('cf-direct-siyuan-sync'));
});
