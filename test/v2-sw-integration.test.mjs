import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';

import { encodeMessage, decodeMessage } from '../src/ext/rpc.js';
import { assetToken } from '../src/core/assets.js';
import * as offline from '../src/core/offline-store.js';
import { ALL_LOOPBACK_DNR_RULE_IDS } from '../src/ext/direct-dnr.js';
import { DIRECT_STREAM_PORT_NAME } from '../src/ext/direct-router.js';
import { OFFSCREEN_TARGET, handleOffscreenMessage } from '../src/ext/offscreen.js';
import { createMemoryVaultStorage, saveVaultTargetHandle } from '../src/ext/vault-fsa.js';

const EXT_ID = 'c'.repeat(32);
const settingsSender = { id: EXT_ID, url: `chrome-extension://${EXT_ID}/options.html#connect` };
const pageSender = { id: EXT_ID, url: 'https://example.org/deep-read', tab: { id: 10 }, frameId: 0 };
const reauthSender = { id: EXT_ID, url: `chrome-extension://${EXT_ID}/reauth.html?mode=obsidian&intent=reauth&requestId=r1` };
const offscreenSender = { id: EXT_ID, url: `chrome-extension://${EXT_ID}/offscreen.html` };
const untrustedSender = { id: 'z'.repeat(32), url: 'https://evil.example/' };

class MockFileHandle {
  constructor(name, dir) {
    this.name = name;
    this.kind = 'file';
    this.dir = dir;
  }

  async getFile() {
    const entry = this.dir.files.get(this.name);
    if (!entry) throw Object.assign(new Error('missing'), { name: 'NotFoundError' });
    const data = entry.data;
    const size = typeof data === 'string'
      ? new TextEncoder().encode(data).byteLength
      : (data?.size ?? 0);
    return {
      name: this.name,
      size,
      lastModified: entry.lastModified,
      text: async () => (typeof data === 'string' ? data : data.text()),
    };
  }

  async createWritable() {
    let next = '';
    return {
      write: async (chunk) => { next = chunk; },
      close: async () => { this.dir.setFile(this.name, next, { lastModified: Date.now() }); },
    };
  }
}

class MockDirHandle {
  constructor(name = 'MyVault') {
    this.name = name;
    this.kind = 'directory';
    this.files = new Map();
    this.dirs = new Map();
    this.permission = 'granted';
  }

  setFile(name, data, { lastModified = 1700000000000 } = {}) {
    this.files.set(name, { data, lastModified });
    return this;
  }

  async queryPermission() { return this.permission; }
  async requestPermission() { return this.permission; }

  async getFileHandle(name, opts = {}) {
    if (!this.files.has(name) && !opts.create) {
      throw Object.assign(new Error(`NotFound: ${name}`), { name: 'NotFoundError' });
    }
    return new MockFileHandle(name, this);
  }

  async getDirectoryHandle(name, opts = {}) {
    if (!this.dirs.has(name) && !opts.create) {
      throw Object.assign(new Error(`NotFoundDir: ${name}`), { name: 'NotFoundError' });
    }
    if (!this.dirs.has(name)) this.dirs.set(name, new MockDirHandle(name));
    return this.dirs.get(name);
  }

  async *values() {
    for (const dir of this.dirs.values()) yield dir;
    for (const name of this.files.keys()) yield new MockFileHandle(name, this);
  }
}

// Shared mutable harness backing chrome.* before importing extension/sw.js
const stored = {};
const listeners = {
  message: null,
  connect: null,
  installed: null,
  startup: null,
  action: null,
  windowRemoved: new Set(),
  tabRemoved: new Set(),
};
const dnrCalls = [];
const tabBroadcasts = [];
const offscreenLog = [];
let offscreenExists = false;
let offscreenCreateDelayMs = 0;
let offscreenCreateCount = 0;
let offscreenEnabled = true;
let vaultStorage = createMemoryVaultStorage();
let grantedPermissions = new Set();
let grantedOrigins = new Set();
let nextPermissionGrant = false;
let nativeConnectCount = 0;
let createdWindows = [];
let createdTabs = [];
let windowsCreateAvailable = true;

function resetHarness() {
  for (const k of Object.keys(stored)) delete stored[k];
  tabBroadcasts.length = 0;
  offscreenLog.length = 0;
  offscreenExists = false;
  offscreenCreateDelayMs = 0;
  offscreenCreateCount = 0;
  offscreenEnabled = true;
  vaultStorage = createMemoryVaultStorage();
  grantedPermissions = new Set();
  grantedOrigins = new Set();
  nextPermissionGrant = false;
  nativeConnectCount = 0;
  createdWindows = [];
  createdTabs = [];
  windowsCreateAvailable = true;
  chrome.offscreen = makeOffscreenApi();
  chrome.windows = makeWindowsApi();
  chrome.runtime.sendMessage = makeOffscreenSendMessage();
  chrome.runtime.connectNative = makeConnectNative();
  globalThis.fetch = async () => ({
    status: 200,
    ok: true,
    json: async () => ({ ok: true, extensionPaired: true, serviceVersion: '0.3.3', capabilities: ['llm.draft'] }),
  });
}

function makeOffscreenApi() {
  return {
    hasDocument: async () => offscreenExists,
    createDocument: async (spec) => {
      offscreenCreateCount++;
      offscreenLog.push({ op: 'createDocument', spec });
      if (offscreenCreateDelayMs > 0) {
        await new Promise((r) => setTimeout(r, offscreenCreateDelayMs));
      }
      offscreenExists = true;
    },
  };
}

function makeWindowsApi() {
  return {
    create: async (opts) => {
      if (!windowsCreateAvailable) throw new Error('windows.create unavailable');
      const win = { id: 100 + createdWindows.length, ...opts };
      createdWindows.push(win);
      return win;
    },
    update: async () => {},
    onRemoved: {
      addListener: (fn) => listeners.windowRemoved.add(fn),
      removeListener: (fn) => listeners.windowRemoved.delete(fn),
    },
  };
}

function makeOffscreenSendMessage() {
  return (msg, cb) => {
    if (msg?.target === OFFSCREEN_TARGET) {
      offscreenLog.push({ op: 'message', action: msg.action, mode: msg.mode });
      handleOffscreenMessage(msg, { storage: vaultStorage }).then((res) => cb?.(res));
      return undefined;
    }
    cb?.(null);
    return undefined;
  };
}

function makeConnectNative() {
  return () => {
    nativeConnectCount++;
    const msgListeners = [];
    const discListeners = [];
    return {
      onMessage: { addListener: (fn) => msgListeners.push(fn) },
      onDisconnect: { addListener: (fn) => discListeners.push(fn) },
      postMessage: (req) => {
        if (req.type === 'probe') {
          queueMicrotask(() => msgListeners.forEach((fn) => fn({ ok: true, type: 'probe', version: '1.3.0' })));
        } else if (req.type === 'pair') {
          queueMicrotask(() => msgListeners.forEach((fn) => fn({
            ok: true,
            protocolVersion: 1,
            baseUrl: 'http://127.0.0.1:49200',
            token: 't'.repeat(43),
          })));
        }
      },
      disconnect: () => {},
    };
  };
}

globalThis.chrome = {
  runtime: {
    id: EXT_ID,
    getURL: (path) => `chrome-extension://${EXT_ID}/${path}`,
    onMessage: { addListener: (fn) => { listeners.message = fn; } },
    onConnect: { addListener: (fn) => { listeners.connect = fn; } },
    onInstalled: { addListener: (fn) => { listeners.installed = fn; } },
    onStartup: { addListener: (fn) => { listeners.startup = fn; } },
    openOptionsPage: async () => {},
    setUninstallURL: async () => {},
    getContexts: async ({ contextTypes = [] } = {}) => {
      if (contextTypes.includes('OFFSCREEN_DOCUMENT')) {
        return offscreenExists && offscreenEnabled
          ? [{ contextType: 'OFFSCREEN_DOCUMENT', documentUrl: `chrome-extension://${EXT_ID}/offscreen.html` }]
          : [];
      }
      return [];
    },
    sendMessage: makeOffscreenSendMessage(),
    connectNative: makeConnectNative(),
  },
  action: { onClicked: { addListener: (fn) => { listeners.action = fn; } } },
  declarativeNetRequest: {
    updateSessionRules: async (req) => {
      dnrCalls.push(structuredClone(req));
    },
  },
  offscreen: makeOffscreenApi(),
  permissions: {
    contains: async ({ permissions = [], origins = [] } = {}) => {
      const pOk = permissions.every((p) => grantedPermissions.has(p));
      const oOk = origins.every((o) => grantedOrigins.has(o));
      return pOk && oOk;
    },
    request: async ({ permissions = [], origins = [] } = {}) => {
      if (!nextPermissionGrant) return false;
      for (const p of permissions) grantedPermissions.add(p);
      for (const o of origins) grantedOrigins.add(o);
      return true;
    },
  },
  windows: makeWindowsApi(),
  tabs: {
    query: async () => [{ id: 10 }, { id: 11 }],
    sendMessage: async (tabId, msg) => {
      tabBroadcasts.push({ tabId, msg });
      return { ok: true };
    },
    create: async (opts) => {
      const tab = { id: 200 + createdTabs.length, ...opts };
      createdTabs.push(tab);
      return tab;
    },
    onRemoved: {
      addListener: (fn) => listeners.tabRemoved.add(fn),
      removeListener: (fn) => listeners.tabRemoved.delete(fn),
    },
  },
  storage: {
    local: {
      setAccessLevel: async () => {},
      get: async (keys) => {
        if (keys === null) return structuredClone(stored);
        const list = Array.isArray(keys) ? keys : [keys];
        return Object.fromEntries(list.map((k) => [k, stored[k] !== undefined ? structuredClone(stored[k]) : undefined]));
      },
      set: async (values) => { Object.assign(stored, structuredClone(values)); },
      remove: async (key) => { delete stored[key]; },
    },
  },
};

globalThis.fetch = async () => ({
  status: 200,
  ok: true,
  json: async () => ({ ok: true, extensionPaired: true, serviceVersion: '0.3.3', capabilities: ['llm.draft'] }),
});

await import('../extension/sw.js');

async function send(message, sender = pageSender) {
  const encoded = await encodeMessage(message);
  return new Promise((resolve) => listeners.message(encoded, sender, resolve));
}

function createMockPort(name, sender) {
  const onMessage = [];
  const onDisconnect = [];
  const posted = [];
  let disconnected = false;
  return {
    name,
    sender,
    posted,
    get disconnected() { return disconnected; },
    onMessage: { addListener: (fn) => onMessage.push(fn) },
    onDisconnect: { addListener: (fn) => onDisconnect.push(fn) },
    postMessage: (msg) => { posted.push(msg); },
    disconnect: () => {
      if (disconnected) return;
      disconnected = true;
      for (const fn of onDisconnect) fn();
    },
    emitMessage: (msg) => Promise.all(onMessage.map((fn) => fn(msg))),
  };
}

function sseResponse(chunks, { status = 200 } = {}) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
  return new Response(stream, {
    status,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('Phase B v2.0 Service Worker integration', () => {
  beforeEach(() => {
    resetHarness();
  });

  it('installs loopback DNR session rules on SW startup and onInstalled, strictly scoped to extensionId', async () => {
    assert.ok(dnrCalls.length >= 1, 'SW startup should install loopback DNR rules immediately');
    const first = dnrCalls[0];
    assert.deepEqual(first.removeRuleIds, [...ALL_LOOPBACK_DNR_RULE_IDS]);
    assert.equal(first.addRules.length, ALL_LOOPBACK_DNR_RULE_IDS.length);
    for (const rule of first.addRules) {
      assert.deepEqual(rule.condition.initiatorDomains, [EXT_ID]);
      assert.deepEqual(rule.action.requestHeaders, [{ header: 'Origin', operation: 'remove' }]);
    }

    const countBefore = dnrCalls.length;
    listeners.installed({ reason: 'update' });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(dnrCalls.length, countBefore + 1, 'onInstalled should refresh loopback DNR rules');
  });

  it('enforces optional nativeMessaging permission guard on probeNativeDesktop & connectNativeDesktop', async () => {
    // 1. Permission not granted -> probe returns permission-not-granted without calling connectNative
    const probeDenied = await send({ type: 'cf-probe-native', force: true }, pageSender);
    assert.equal(probeDenied.ok, true);
    assert.deepEqual(probeDenied.value, { installed: false, reason: 'permission-not-granted' });
    assert.equal(nativeConnectCount, 0);

    // 2. connectNativeDesktop requests permission; if user denies, throws clear friendly message
    nextPermissionGrant = false;
    const connectDenied = await send({ type: 'cf-connect-native', consent: true }, settingsSender);
    assert.equal(connectDenied.ok, false);
    assert.match(connectDenied.error, /未授予桌面端本地连接权限/);
    assert.equal(nativeConnectCount, 0);

    // 3. When user grants permission, connectNativeDesktop pairs cleanly and subsequent probe succeeds
    nextPermissionGrant = true;
    const connectGranted = await send({ type: 'cf-connect-native', consent: true }, settingsSender);
    assert.equal(connectGranted.ok, true);
    assert.equal(connectGranted.value.paired, true);
    assert.equal(nativeConnectCount, 1);

    const probeAfter = await send({ type: 'cf-probe-native', force: true }, pageSender);
    assert.equal(probeAfter.ok, true);
    assert.equal(probeAfter.value.installed, true);
    assert.equal(probeAfter.value.serviceVersion, '1.3.0');
  });

  it('keeps cf-fetch returning 428 when unpaired and rejects non-page/non-settings senders', async () => {
    const res = await send({ type: 'cf-fetch', path: '/health' }, pageSender);
    assert.equal(res.status, 428);
    assert.equal(res.body.code, 'PAIRING_REQUIRED');

    const fromReauth = await send({ type: 'cf-fetch', path: '/health' }, reauthSender);
    assert.equal(fromReauth.status, 403);

    const fromUntrusted = await send({ type: 'cf-fetch', path: '/health' }, untrustedSender);
    assert.equal(fromUntrusted.ok, false);
  });

  it('routes cf-direct-* messages & cf-direct-llm-stream port cleanly with secret redaction', async () => {
    // Page cannot save direct config
    const deniedSave = await send({
      type: 'cf-direct-config-save',
      patch: { llm: { preset: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: 'sk-secret-1234', enabled: true } },
    }, pageSender);
    assert.equal(deniedSave.ok, false);

    // Settings saves direct config, never echoes plaintext secret, and broadcasts connection change
    const saved = await send({
      type: 'cf-direct-config-save',
      patch: {
        mode: 'direct',
        llm: {
          preset: 'deepseek',
          provider: 'openai',
          baseUrl: 'https://api.deepseek.com/v1',
          model: 'deepseek-chat',
          apiKey: 'sk-secret-1234',
          enabled: true,
        },
        siyuan: {
          origin: 'http://127.0.0.1:6806',
          token: 'sy-token-9999',
          notebookId: 'nb-1',
          enabled: true,
        },
      },
    }, settingsSender);
    assert.equal(saved.ok, true);
    assert.equal(saved.value.llm.apiKeySet, true);
    assert.equal(saved.value.siyuan.tokenSet, true);
    assert.ok(!JSON.stringify(saved).includes('sk-secret-1234'));
    assert.ok(!JSON.stringify(saved).includes('sy-token-9999'));
    assert.ok(tabBroadcasts.some((b) => b.msg.type === 'cf-connection-changed'));

    // Page can read public direct config without secrets
    const pub = await send({ type: 'cf-direct-config-get' }, pageSender);
    assert.equal(pub.ok, true);
    assert.equal(pub.value.llm.model, 'deepseek-chat');
    assert.ok(!JSON.stringify(pub).includes('sk-secret-1234'));

    // Host permission check on direct LLM test (also verifies `llm` alias normalization)
    const noPermTest = await send({
      type: 'cf-direct-llm-test',
      llm: { provider: 'openai', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    }, settingsSender);
    assert.equal(noPermTest.ok, false);
    assert.equal(noPermTest.code, 'HOST_PERMISSION_REQUIRED');

    // Grant DeepSeek host permission and stream over cf-direct-llm-stream port
    grantedOrigins.add('https://api.deepseek.com/*');
    globalThis.fetch = async (url, init) => {
      assert.equal(url, 'https://api.deepseek.com/v1/chat/completions');
      assert.equal(init.headers.Authorization, 'Bearer sk-secret-1234');
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"Zero-"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"desktop AI!"}}]}\n\n',
        'data: [DONE]\n\n',
      ]);
    };

    const port = createMockPort(DIRECT_STREAM_PORT_NAME, pageSender);
    listeners.connect(port);
    await port.emitMessage({
      kind: 'explain',
      text: 'GRPO eliminates critic models',
      articleTitle: 'DeepSeekMath',
      locale: 'en',
    });

    const deltas = port.posted.filter((m) => m.type === 'delta');
    const done = port.posted.find((m) => m.type === 'done');
    assert.equal(deltas.length, 2);
    assert.equal(done.text, 'Zero-desktop AI!');
    assert.equal(done.model, 'deepseek-chat');
    assert.equal(port.disconnected, true);

    // Untrusted port is immediately disconnected
    const badPort = createMockPort(DIRECT_STREAM_PORT_NAME, untrustedSender);
    listeners.connect(badPort);
    assert.equal(badPort.disconnected, true);
  });

  it('bridges offscreen Vault status, concurrent createDocument mutex, scan, radar query, sync with assets, prefs, and clear', async () => {
    // 1. When offscreen API is absent, cf-vault-status degrades gracefully without throwing
    delete chrome.offscreen;
    offscreenEnabled = false;
    const unavailableStatus = await send({ type: 'cf-vault-status' }, pageSender);
    assert.equal(unavailableStatus.ok, true);
    assert.equal(unavailableStatus.value.configured, false);
    assert.equal(unavailableStatus.value.supported, false);
    assert.equal(unavailableStatus.value.mode, 'obsidian');
    assert.equal(unavailableStatus.value.includeCleanArticle, false);

    // Restore offscreen API and seed a mock Obsidian vault
    chrome.offscreen = makeOffscreenApi();
    offscreenEnabled = true;
    const vault = new MockDirHandle('SecondBrain');
    vault.setFile('grpo-notes.md', '# GRPO Notes\n\nGroup Relative Policy Optimization removes the critic network in RLHF.');
    await saveVaultTargetHandle({ mode: 'obsidian', handle: vault, storage: vaultStorage });

    // 2. Concurrent calls must only invoke chrome.offscreen.createDocument ONCE (mutex guard)
    offscreenCreateDelayMs = 20;
    const [s1, s2, s3] = await Promise.all([
      send({ type: 'cf-vault-status' }, pageSender),
      send({ type: 'cf-vault-status' }, settingsSender),
      send({ type: 'cf-vault-status' }, reauthSender),
    ]);
    offscreenCreateDelayMs = 0;
    assert.equal(offscreenCreateCount, 1, 'ensureOffscreenDocument mutex must prevent duplicate createDocument calls');
    assert.equal(s1.value.configured, true);
    assert.equal(s2.value.name, 'SecondBrain');
    assert.equal(s3.value.needsReauth, false);

    // 3. Vault prefs save (settings-only) merges includeCleanArticle into cf-vault-status
    const badPrefs = await send({ type: 'cf-vault-prefs-save', mode: 'obsidian', includeCleanArticle: true }, pageSender);
    assert.equal(badPrefs.ok, false);
    const savedPrefs = await send({ type: 'cf-vault-prefs-save', mode: 'obsidian', includeCleanArticle: true }, settingsSender);
    assert.equal(savedPrefs.ok, true);
    assert.deepEqual(savedPrefs.value, { mode: 'obsidian', includeCleanArticle: true });

    const statusWithPrefs = await send({ type: 'cf-vault-status' }, pageSender);
    assert.equal(statusWithPrefs.value.includeCleanArticle, true);

    // 4. Vault scan + Vault Radar query
    const scanRes = await send({ type: 'cf-vault-scan', force: true }, pageSender);
    assert.equal(scanRes.ok, true);
    assert.equal(scanRes.value.ok, true);
    assert.equal(scanRes.value.noteCount, 1);
    assert.equal(typeof scanRes.value.durationMs, 'number');

    const radarRes = await send({
      type: 'cf-vault-radar-query',
      title: 'Group Relative Policy Optimization RLHF',
      url: 'https://arxiv.org/abs/2402.03300',
      urlKey: 'arxiv:2402.03300',
      text: 'GRPO avoids training a separate critic model.',
      limit: 5,
      minScore: 0.2,
    }, pageSender);
    assert.equal(radarRes.ok, true);
    assert.equal(radarRes.value.ok, true);
    assert.equal(radarRes.value.matches.length, 1);
    assert.equal(radarRes.value.matches[0].path, 'grpo-notes.md');
    assert.equal(radarRes.value.matches[0].obsidianUri, 'obsidian://open?vault=SecondBrain&file=grpo-notes');

    // 5. End-to-end cf-vault-sync with offline article, events, and pasted image asset Blob!
    const urlKey = 'https://example.org/grpo-paper';
    await offline.putOfflineArticle({
      urlKey,
      title: 'GRPO Paper',
      url: urlKey,
      text: 'Full clean article body about Group Relative Policy Optimization.',
    });
    const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
    const savedAsset = await offline.saveOfflineAsset(new Blob([pngBytes], { type: 'image/png' }), { name: 'chart.png' });
    await offline.saveOfflineEvents([
      {
        id: 'h:sw-1',
        urlKey,
        url: urlKey,
        title: 'GRPO Paper',
        action: 'highlight',
        text: 'Group Relative Policy Optimization',
        createdAt: Date.UTC(2026, 5, 1, 10, 0, 0),
      },
      {
        id: 'n:sw-1',
        urlKey,
        url: urlKey,
        title: 'GRPO Paper',
        action: 'note',
        value: `Architecture diagram\n\n${assetToken(savedAsset.id, 'GRPO Diagram')}`,
        createdAt: Date.UTC(2026, 5, 1, 10, 1, 0),
      },
    ]);

    const syncRes = await send({ type: 'cf-vault-sync', urlKey }, pageSender);
    assert.equal(syncRes.ok, true);
    assert.equal(syncRes.value.ok, true);
    assert.equal(syncRes.value.backend, 'obsidian');
    assert.equal(syncRes.value.inserted, 2);

    const writtenMd = vault.files.get(syncRes.value.fileName)?.data;
    assert.ok(writtenMd, 'Synced markdown note must be written to vault');
    assert.match(writtenMd, /## 原文摘存/, 'includeCleanArticle pref should be respected');
    assert.match(writtenMd, new RegExp(`!\\[GRPO Diagram\\]\\(assets/contextflow/${savedAsset.id}\\.png\\)`));

    const writtenImg = vault.dirs.get('assets')?.dirs.get('contextflow')?.files.get(`${savedAsset.id}.png`)?.data;
    assert.ok(writtenImg instanceof Blob, 'Image asset must be decoded in offscreen and written as Blob');
    assert.deepEqual(new Uint8Array(await writtenImg.arrayBuffer()), pngBytes);

    // 6. NEEDS_REAUTH propagates cleanly as structured result when handle permission drops
    vault.permission = 'prompt';
    const reauthNeeded = await send({ type: 'cf-vault-sync', urlKey }, pageSender);
    assert.equal(reauthNeeded.ok, true);
    assert.equal(reauthNeeded.value.ok, false);
    assert.equal(reauthNeeded.value.code, 'NEEDS_REAUTH');

    // 7. cf-vault-clear is settings-only
    const deniedClear = await send({ type: 'cf-vault-clear', mode: 'obsidian' }, pageSender);
    assert.equal(deniedClear.ok, false);
    const cleared = await send({ type: 'cf-vault-clear', mode: 'obsidian' }, settingsSender);
    assert.equal(cleared.ok, true);
    assert.equal(cleared.value.ok, true);
    const afterClear = await send({ type: 'cf-vault-status', mode: 'obsidian' }, pageSender);
    assert.equal(afterClear.value.configured, false);
  });

  it('handles cf-vault-open-reauth & cf-vault-reauth-done (grant, cancel, window close, tabs fallback, sender guard)', async () => {
    const vault = new MockDirHandle('ResearchVault');
    vault.setFile('note.md', '# Research\n\nIndexed after reauth.');
    await saveVaultTargetHandle({ mode: 'obsidian', handle: vault, storage: vaultStorage });

    // Page sender cannot spoof cf-vault-reauth-done
    const forged = await send({ type: 'cf-vault-reauth-done', ok: true, mode: 'obsidian', name: 'Fake', requestId: 'x' }, pageSender);
    assert.equal(forged.ok, false);

    // 1. Grant flow matching exact reauth.js payload ({ ok: true, mode, name, permission: 'granted', requestId })
    const reauthPromise = send({ type: 'cf-vault-open-reauth', mode: 'obsidian', intent: 'reauth' }, pageSender);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(createdWindows.length, 1);
    const popupUrl = new URL(createdWindows[0].url);
    assert.equal(popupUrl.pathname, '/reauth.html');
    assert.equal(popupUrl.searchParams.get('mode'), 'obsidian');
    assert.equal(popupUrl.searchParams.get('intent'), 'reauth');
    const requestId = popupUrl.searchParams.get('requestId');
    assert.ok(requestId);

    tabBroadcasts.length = 0;
    offscreenLog.length = 0;
    const doneAck = await send({
      type: 'cf-vault-reauth-done',
      ok: true,
      mode: 'obsidian',
      name: 'ResearchVault',
      permission: 'granted',
      requestId,
    }, { id: EXT_ID, url: popupUrl.href });
    assert.equal(doneAck.ok, true);
    assert.equal(doneAck.value, true);

    const reauthResult = await reauthPromise;
    assert.equal(reauthResult.ok, true);
    assert.deepEqual(reauthResult.value, {
      ok: true,
      granted: true,
      name: 'ResearchVault',
      mode: 'obsidian',
      reason: '',
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(offscreenLog.some((e) => e.op === 'message' && e.action === 'vault-scan'), 'grant should trigger background vault-scan');
    assert.ok(tabBroadcasts.some((b) => b.msg.type === 'cf-connection-changed'), 'grant should broadcast connection change');

    // 2. Cancel flow matching exact reauth.js payload ({ ok: false, cancelled: true, mode, requestId })
    const cancelPromise = send({ type: 'cf-vault-open-reauth', mode: 'markdown', intent: 'pick' }, pageSender);
    await new Promise((r) => setTimeout(r, 10));
    const cancelUrl = new URL(createdWindows[1].url);
    assert.equal(cancelUrl.searchParams.get('mode'), 'markdown');
    assert.equal(cancelUrl.searchParams.get('intent'), 'pick');
    await send({
      type: 'cf-vault-reauth-done',
      ok: false,
      cancelled: true,
      mode: 'markdown',
      requestId: cancelUrl.searchParams.get('requestId'),
    }, { id: EXT_ID, url: cancelUrl.href });
    const cancelRes = await cancelPromise;
    assert.deepEqual(cancelRes.value, {
      ok: false,
      granted: false,
      name: '',
      mode: 'markdown',
      reason: 'cancelled',
    });

    // 3. Window closed before user clicks Grant/Cancel
    const closePromise = send({ type: 'cf-vault-open-reauth', mode: 'obsidian' }, pageSender);
    await new Promise((r) => setTimeout(r, 10));
    const winId = createdWindows[2].id;
    for (const fn of [...listeners.windowRemoved]) fn(winId);
    const closeRes = await closePromise;
    assert.deepEqual(closeRes.value, {
      ok: false,
      granted: false,
      name: '',
      mode: 'obsidian',
      reason: 'closed',
    });

    // 4. Fallback to chrome.tabs.create when chrome.windows.create is unavailable
    delete chrome.windows;
    const tabPromise = send({ type: 'cf-vault-open-reauth', mode: 'obsidian' }, pageSender);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(createdTabs.length, 1);
    const tabUrl = new URL(createdTabs[0].url);
    await send({
      type: 'cf-vault-reauth-done',
      ok: true,
      mode: 'obsidian',
      name: 'FallbackVault',
      permission: 'granted',
      requestId: tabUrl.searchParams.get('requestId'),
    }, { id: EXT_ID, url: tabUrl.href });
    const tabRes = await tabPromise;
    assert.equal(tabRes.value.granted, true);
    assert.equal(tabRes.value.name, 'FallbackVault');
  });

  it('returns accurate unified cf-capabilities across unconfigured, zero-desktop, reauth, and desktop-paired states', async () => {
    // 1. Fresh unconfigured install (even when offscreen is unavailable)
    delete chrome.offscreen;
    offscreenEnabled = false;
    const emptyCaps = await send({ type: 'cf-capabilities' }, pageSender);
    assert.equal(emptyCaps.ok, true);
    assert.deepEqual(emptyCaps.value, {
      desktopPaired: false,
      directLlmReady: false,
      directLlmModel: '',
      directLlmPreset: '',
      directSiYuanReady: false,
      vaultReady: false,
      vaultNeedsReauth: false,
      vaultName: '',
      vaultMode: 'obsidian',
      vaultNoteCount: 0,
      includeCleanArticle: false,
    });

    // 2. Zero-desktop fully configured (Ollama + SiYuan + Obsidian Vault + includeCleanArticle)
    chrome.offscreen = makeOffscreenApi();
    offscreenEnabled = true;
    const vault = new MockDirHandle('PKM');
    vault.setFile('a.md', '# Note A\n\nContent A');
    vault.setFile('b.md', '# Note B\n\nContent B');
    await saveVaultTargetHandle({ mode: 'obsidian', handle: vault, storage: vaultStorage });
    await send({ type: 'cf-vault-scan', force: true }, settingsSender);
    await send({ type: 'cf-vault-prefs-save', mode: 'obsidian', includeCleanArticle: true }, settingsSender);
    await send({
      type: 'cf-direct-config-save',
      patch: {
        llm: { preset: 'ollama', provider: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b', enabled: true },
        siyuan: { origin: 'http://127.0.0.1:6806', token: 'sy-secret', notebookId: 'nb-1', enabled: true },
      },
    }, settingsSender);

    const zeroDesktopCaps = await send({ type: 'cf-capabilities' }, pageSender);
    assert.equal(zeroDesktopCaps.ok, true);
    assert.deepEqual(zeroDesktopCaps.value, {
      desktopPaired: false,
      directLlmReady: true,
      directLlmModel: 'qwen2.5:14b',
      directLlmPreset: 'ollama',
      directSiYuanReady: true,
      vaultReady: true,
      vaultNeedsReauth: false,
      vaultName: 'PKM',
      vaultMode: 'obsidian',
      vaultNoteCount: 2,
      includeCleanArticle: true,
    });

    // 3. Vault needs reauth after browser restart
    vault.permission = 'prompt';
    const reauthCaps = await send({ type: 'cf-capabilities' }, pageSender);
    assert.equal(reauthCaps.value.vaultReady, false);
    assert.equal(reauthCaps.value.vaultNeedsReauth, true);
    assert.equal(reauthCaps.value.vaultName, 'PKM');
    assert.equal(reauthCaps.value.vaultNoteCount, 2);

    // 4. Desktop paired
    await send({ type: 'cf-connect', token: 'x'.repeat(43), consent: true }, settingsSender);
    const desktopCaps = await send({ type: 'cf-capabilities' }, settingsSender);
    assert.equal(desktopCaps.value.desktopPaired, true);
    assert.ok(!JSON.stringify(desktopCaps).includes('x'.repeat(43)));
    assert.ok(!JSON.stringify(desktopCaps).includes('sy-secret'));
  });
});
