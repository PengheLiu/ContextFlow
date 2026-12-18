import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { startDesktopUI } from '../desktop/ui/renderer.js';
import { productState } from '../desktop/ui/product-state.js';
import { destinationIdentity } from '../src/core/destination.js';

// First-use regressions run against the real renderer and shared Settings form,
// with an isolated in-memory desktop/service. No CLI, provider or notes access.
const html = readFileSync(new URL('../desktop/ui/index.html', import.meta.url), 'utf8');
const clone = value => structuredClone(value);
const tick = async () => { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const configFixture = () => ({
  translate: { provider: 'openai', model: 'fixture-model', baseUrl: 'https://provider.invalid/v1', apiKeySet: true, target: '简体中文', chunkChars: 5000 },
  explain: { backend: 'llm' }, agent: { id: '', executable: '', notesDir: '', profile: 'safe', profileSource: 'new-default' },
  sync: { backend: 'markdown' }, markdown: { dir: '/isolated/notes', folder: '/阅读记录' },
  obsidian: { vaultPath: '', folder: '/阅读记录' }, siyuan: { origin: 'http://127.0.0.1:6806', notebookId: '', tokenSet: false },
  connectionChecks: {},
});
const agentFixture = () => ({ id: 'codex', label: 'Codex CLI', available: true, path: '/isolated/bin/codex', version: 'fixture-version', safeSupport: 'verified', connectionTestSupported: true });

async function fixture({ config = configFixture(), dismissed = false, step = 'tools', snapshotConfiguration = true, initialNativePage } = {}) {
  const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'https://isolated-desktop.invalid/' });
  const previous = new Map();
  for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Event']) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: dom.window[key] });
  }
  const agent = agentFixture(), listeners = new Set(), calls = { status: 0, getConfig: 0, putConfig: 0, testAgent: 0, testModel: 0, unsubscribe: 0 };
  const state = {
    version: '1.0.0', platform: 'darwin', architecture: 'arm64', service: { state: 'running', message: '隔离测试服务已就绪' },
    pairings: [{ id: 'isolated-browser', label: 'Isolated browser' }], preferences: { openAtLogin: false }, bridgeReady: true, packaged: true,
    updates: { state: 'idle' }, recoveryPoints: [],
    journey: { step, dismissed, notesConfirmed: false, notesVerified: false, destination: destinationIdentity(config) },
    readingStatus: { ai: { verified: false, lastAnswerAt: null }, sync: { completed: false, changed: false, at: null } },
    discovery: { agents: { state: 'done', items: [agent] }, notes: { state: 'done', items: [] } },
  };
  let testedModel;
  const snapshot = () => {
    const value = clone(state);
    value.journey.destination = destinationIdentity(config);
    if (snapshotConfiguration) value.configuration = clone(config);
    return value;
  };
  const api = {
    getConfig: async () => { calls.getConfig++; return clone(config); },
    putConfig: async patch => {
      calls.putConfig++;
      for (const [key, value] of Object.entries(patch)) config[key] = { ...config[key], ...value };
      if (testedModel === config.translate.model) config.connectionChecks.model = { ok: true, checkedAt: 123456 };
      return clone(config);
    },
    listFolders: async () => ({ root: '/isolated', folders: ['/阅读记录'] }), listVaults: async () => ({ vaults: [] }),
    health: async () => ({ serviceVersion: '1.0.0', capabilities: ['llm.draft', 'agent.test', 'agent.test.draft', 'connection.checks', 'reading.status'] }),
    detectAgents: async () => ({ agents: [agent], connectionChecks: clone(config.connectionChecks) }),
    testAgent: async id => {
      calls.testAgent++;
      config.connectionChecks.agents = { [id]: { ok: true, checkedAt: 123456, path: agent.path, version: agent.version } };
      // Deliberately no push event: shared Settings must notify its desktop
      // owner when this explicit test settles, rather than waiting for polling.
      return { ok: true, agent: id, checkedAt: 123456, scope: 'connection-only' };
    },
    testModel: async draft => {
      calls.testModel++; testedModel = draft.model;
      if (draft.model === config.translate.model) config.connectionChecks.model = { ok: true, checkedAt: 123456 };
      return { ok: true, model: draft.model, checkedAt: 123456 };
    },
  };
  const desktop = {
    status: async () => { calls.status++; return snapshot(); }, request: async () => { throw new Error('Unexpected network request in isolated test'); },
    onStatusChange: callback => { listeners.add(callback); return () => { calls.unsubscribe++; listeners.delete(callback); }; },
    onNavigate: callback => { if (initialNativePage) queueMicrotask(() => callback(initialNativePage)); return () => {}; },
    onboarding: async patch => {
      if (patch.notesConfirmed && patch.expectedDestination !== destinationIdentity(config)) throw new Error('笔记位置已更改');
      const { expectedDestination, ...value } = patch; Object.assign(state.journey, value); return clone(state.journey);
    },
    chooseFolder: async () => null, chooseAgent: async () => null, action: async () => true,
    discover: async () => clone(state.discovery), preferences: async patch => Object.assign(state.preferences, patch),
    revoke: async () => {}, updates: async () => {}, recovery: async () => true,
  };
  const ui = startDesktopUI({ desktop, serviceAPI: api, root: dom.window.document, poll: false });
  await ui.ready; await tick();
  return { dom, ui, api, desktop, config, state, calls, listeners, $: id => dom.window.document.getElementById(id),
    async push() { for (const callback of [...listeners]) callback(); await tick(); },
    close() {
      ui.dispose(); dom.window.close();
      for (const [key, descriptor] of previous) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    },
  };
}

test('a native settings request before the first status frame is not replaced by initial onboarding navigation', async () => {
  const f = await fixture({ initialNativePage: 'support' });
  try {
    assert.equal(f.dom.window.document.querySelector('[data-view=support]').hidden, false);
    assert.equal(f.dom.window.document.querySelector('[data-view=setup]').hidden, true);
    assert.equal(f.calls.putConfig, 0);
    assert.equal(f.calls.testAgent, 0);
    assert.equal(f.calls.testModel, 0);
  } finally { f.close(); }
});

test('desktop uses configuration and journey from one status frame without a second getConfig request', async () => {
  const config = configFixture(); config.connectionChecks.model = { ok: true, checkedAt: 123456 };
  const f = await fixture({ config, dismissed: true, step: 'finish' });
  try {
    assert.equal(f.calls.getConfig, 0, 'home must not combine snapshot.journey with a separately fetched configuration');
    assert.equal(f.$('model-badge').textContent, '回答测试通过');
    f.api.getConfig = async () => { throw new Error('A second config request would mix status frames'); };
    f.config.markdown.dir = '/isolated/browser-selected-location';
    f.state.journey.notesVerified = true;
    f.state.readingStatus.sync = { completed: true, changed: true, at: 234567 };
    await f.ui.refresh();
    assert.equal(f.ui.state.journey.destination, destinationIdentity(f.config));
    assert.equal(f.$('notes-badge').dataset.state, 'ok');
    assert.equal(f.$('toast').hidden, true);
  } finally { f.close(); }
});

test('desktop status push updates browser-completed AI and sync immediately without four-second polling', async () => {
  const f = await fixture({ dismissed: true, step: 'finish' });
  try {
    assert.equal(f.listeners.size, 1, 'renderer subscribes to desktop state changes');
    const before = f.calls.status;
    f.state.readingStatus.ai = { verified: true, lastAnswerAt: 234567 };
    f.state.readingStatus.sync = { completed: true, changed: true, at: 234568 };
    f.state.journey.notesVerified = true;
    await f.push();
    assert.ok(f.calls.status > before);
    assert.equal(f.$('model-badge').textContent, '已完成网页回答');
    assert.equal(f.$('model-badge').dataset.state, 'ok');
    assert.equal(f.$('notes-badge').dataset.state, 'ok');
    f.ui.dispose();
    assert.equal(f.listeners.size, 0, 'dispose removes the native listener');
    assert.equal(f.calls.unsubscribe, 1);
  } finally { f.close(); }
});

test('a status push arriving during a refresh is replayed instead of leaving the older frame visible', async () => {
  const f = await fixture({ dismissed: true, step: 'finish' });
  try {
    const readStatus = f.desktop.status;
    const oldFrame = await readStatus();
    let release, first = true;
    f.desktop.status = async () => {
      if (first) { first = false; return new Promise(resolve => { release = () => resolve(oldFrame); }); }
      return readStatus();
    };
    const pending = f.ui.refresh(); await tick();
    assert.equal(typeof release, 'function');
    f.state.readingStatus.ai = { verified: true, lastAnswerAt: 456789 };
    for (const callback of [...f.listeners]) callback();
    release(); await pending; await tick();
    assert.equal(f.$('model-badge').textContent, '已完成网页回答');
  } finally { f.close(); }
});

test('legacy desktop status without embedded configuration still loads the shared service configuration', async () => {
  const config = configFixture(); config.connectionChecks.model = { ok: true, checkedAt: 123456 };
  const f = await fixture({ config, dismissed: true, step: 'finish', snapshotConfiguration: false });
  try {
    assert.ok(f.calls.getConfig >= 1);
    assert.equal(f.$('model-badge').textContent, '回答测试通过');
  } finally { f.close(); }
});

test('external status refresh preserves a focused unsaved Settings draft', async () => {
  const f = await fixture();
  try {
    const settings = f.ui.settings, field = settings.$('s-model');
    field.value = 'unsaved-local-choice'; field.dispatchEvent(new Event('input', { bubbles: true })); field.focus(); await tick();
    f.config.translate.model = 'saved-from-browser';
    f.config.connectionChecks.model = { ok: true, checkedAt: 345678 };
    await f.push();
    assert.equal(f.ui.settings, settings);
    assert.equal(field.value, 'unsaved-local-choice');
    assert.equal(settings.dirty, true);
    assert.equal(settings.sh.activeElement, field);
    assert.equal(f.calls.putConfig, 0);
  } finally { f.close(); }
});

test('selecting a discovered Safe Agent activates in one click and triggers background check', async () => {
  const f = await fixture();
  try {
    f.$('agent-candidates').querySelector('button').click(); await tick();
    const settings = f.ui.settings;
    assert.equal(settings.$('s-agent').value, 'codex');
    assert.equal(settings.$('s-exBackend').value, 'agent');
    assert.equal(settings.$('s-agentExecutable').value, '', 'automatic discovery is not a custom executable override');
    assert.equal(f.calls.putConfig, 1); assert.equal(f.calls.testAgent, 1); assert.equal(f.calls.testModel, 0);
    assert.equal(settings.$('s-profileSafe').checked, true); assert.equal(settings.$('s-notesDir').value, '');
    assert.equal(f.$('toast').hidden, false);
    assert.equal(f.$('toast').getAttribute('role'), 'status');
    assert.match(f.$('toast-message').textContent, /已启用 Codex CLI，网页里的「解释」将使用它/);
    const row = f.$('agent-candidates').querySelector('.candidate-row');
    assert.equal(row.dataset.active, 'true');
    assert.equal(row.dataset.verified, 'ok');
    assert.equal(row.querySelector('.primary'), null, 'verified Agent hides the primary activation button');
    assert.equal(row.querySelector('.badge[data-state=ok]').textContent, '✓ 可用');
    assert.equal(row.querySelector('button.candidate-retest').textContent, '重新测试');
    assert.equal(row.querySelector('button.candidate-retest').disabled, false);
  } finally { f.close(); }
});

test('one-click Agent transitions immediately to verifying state, exposes unverified/failed reasons, and recovers on retry', async () => {
  const f = await fixture();
  try {
    let settleTest;
    f.ui.settings.api.testAgent = async () => new Promise((resolve, reject) => { settleTest = { resolve, reject }; });
    const activate = f.$('agent-candidates').querySelector('button.primary');
    assert.equal(activate.textContent, '一键启用');
    activate.click();
    // Immediately after click (before test settles), row shows disabled verifying state with spinner.
    let row = f.$('agent-candidates').querySelector('.candidate-row');
    assert.equal(row.dataset.active, 'true');
    assert.equal(row.dataset.state, 'verifying');
    assert.equal(row.querySelector('.primary'), null);
    const verifyingBtn = row.querySelector('button.verifying-button');
    assert.ok(verifyingBtn);
    assert.equal(verifyingBtn.disabled, true);
    assert.equal(verifyingBtn.getAttribute('aria-busy'), 'true');
    assert.equal(verifyingBtn.textContent, '已启用 · 正在验证…');
    assert.ok(verifyingBtn.querySelector('.spinner'));
    await tick();
    assert.equal(typeof settleTest?.reject, 'function');

    // Terminal state: failed -> bad badge + expanded failure reason + secondary retry button.
    settleTest.reject(new Error('请先在终端完成登录后重试'));
    await tick();
    row = f.$('agent-candidates').querySelector('.candidate-row');
    assert.equal(row.dataset.active, 'true');
    assert.equal(row.dataset.verified, 'bad');
    assert.equal(row.querySelector('.primary'), null);
    assert.equal(row.querySelector('.badge[data-state=bad]').textContent, '验证未通过');
    const reason = row.querySelector('.candidate-reason[role=alert]');
    assert.ok(reason);
    assert.match(reason.textContent, /请先在终端完成登录后重试/);
    const retryBtn = row.querySelector('button');
    assert.equal(retryBtn.textContent, '重试');
    assert.equal(retryBtn.classList.contains('primary'), false);
    assert.equal(f.$('toast').getAttribute('role'), 'alert');

    // Retry re-enters verifying state without redundant putConfig, then reaches ok state.
    f.ui.settings.api.testAgent = async id => new Promise(resolve => {
      settleTest = { resolve: () => {
        f.config.connectionChecks.agents = { [id]: { ok: true, checkedAt: 234567 } };
        resolve({ ok: true, agent: id, checkedAt: 234567, scope: 'connection-only' });
      } };
    });
    const putsBeforeRetry = f.calls.putConfig;
    retryBtn.click();
    row = f.$('agent-candidates').querySelector('.candidate-row');
    assert.equal(row.dataset.state, 'verifying');
    assert.equal(row.querySelector('button.verifying-button').textContent, '已启用 · 正在验证…');
    await tick();
    settleTest.resolve();
    await tick();
    assert.equal(f.calls.putConfig, putsBeforeRetry, 'retrying an active clean Agent does not rewrite config');
    row = f.$('agent-candidates').querySelector('.candidate-row');
    assert.equal(row.dataset.verified, 'ok');
    assert.equal(row.querySelector('.badge[data-state=ok]').textContent, '✓ 可用');
    assert.equal(row.querySelector('.candidate-reason'), null);
    assert.equal(row.querySelector('.primary'), null);
    assert.match(f.$('toast-message').textContent, /已启用 Codex CLI，网页里的「解释」将使用它/);
  } finally { f.close(); }
});

test('an active but unverified Agent displays a neutral badge and secondary verify button', async () => {
  const config = configFixture();
  config.explain.backend = 'agent';
  config.agent.id = 'codex';
  const f = await fixture({ config });
  try {
    const row = f.$('agent-candidates').querySelector('.candidate-row');
    assert.equal(row.dataset.active, 'true');
    assert.equal(row.dataset.verified, 'unverified');
    assert.equal(row.querySelector('.primary'), null);
    assert.equal(row.querySelector('.badge[data-state=neutral]').textContent, '已启用 · 未验证');
    const verifyBtn = row.querySelector('button');
    assert.equal(verifyBtn.textContent, '验证');
    assert.equal(verifyBtn.classList.contains('primary'), false);
    verifyBtn.click(); await tick();
    const after = f.$('agent-candidates').querySelector('.candidate-row');
    assert.equal(after.dataset.verified, 'ok');
    assert.equal(after.querySelector('.badge[data-state=ok]').textContent, '✓ 可用');
  } finally { f.close(); }
});

test('Agent activation success toast auto-dismisses instead of lingering permanently', async () => {
  const f = await fixture();
  try {
    const scheduled = [];
    const origSetTimeout = f.dom.window.setTimeout;
    f.dom.window.setTimeout = (fn, ms, ...args) => {
      if (ms >= 3000) { scheduled.push({ fn, ms }); return 99999; }
      return origSetTimeout.call(f.dom.window, fn, ms, ...args);
    };
    f.$('agent-candidates').querySelector('button.primary').click();
    await tick();
    assert.equal(f.$('toast').hidden, false);
    assert.match(f.$('toast-message').textContent, /已启用 Codex CLI，网页里的「解释」将使用它/);
    assert.equal(scheduled.length, 1, 'success toast must schedule auto-dismiss');
    assert.ok(scheduled[0].ms >= 3000 && scheduled[0].ms <= 6000);
    scheduled[0].fn();
    assert.equal(f.$('toast').hidden, true, 'toast hides automatically after duration');
  } finally { f.close(); }
});

test('enabling an Agent immediately prompts to authorize a read-only notes directory and onboarding includes the read step', async () => {
  const f = await fixture();
  try {
    f.state.discovery.notes.items = [{ backend: 'obsidian', name: '我的知识库', path: '/isolated/obsidian-vault', open: true }];
    f.desktop.chooseFolder = async target => (target === 'agent' ? '/isolated/other-notes' : null);
    await f.ui.refresh();

    // Activate Agent -> read-grant prompt immediately appears recommending the discovered Obsidian vault.
    f.$('agent-candidates').querySelector('button.primary').click();
    await tick();
    assert.equal(f.$('agent-read-grant').hidden, false);
    assert.equal(f.$('agent-read-grant').dataset.state, 'prompt');
    assert.match(f.$('read-grant-title').textContent, /要让 Codex CLI 读哪个笔记库/);
    const recBtn = f.$('read-grant-candidates').querySelector('button.primary');
    assert.equal(recBtn.textContent, '授权读取');
    assert.match(f.$('read-grant-candidates').textContent, /我的知识库/);
    assert.equal(f.config.agent.notesDir, '');

    // Authorizing the recommended vault writes agent.notesDir without altering sync/obsidian write target.
    const obsidianBefore = f.config.obsidian.vaultPath;
    const syncBackendBefore = f.config.sync.backend;
    recBtn.click();
    await tick();
    assert.equal(f.config.agent.notesDir, '/isolated/obsidian-vault');
    assert.equal(f.config.obsidian.vaultPath, obsidianBefore, 'read authorization must not overwrite write destination');
    assert.equal(f.config.sync.backend, syncBackendBefore);
    assert.equal(f.$('agent-read-grant').dataset.state, 'granted');
    assert.equal(f.$('read-grant-badge').textContent, '✓ 已授权只读目录');
    assert.equal(f.$('notes-read-badge').textContent, '已授权只读目录');
    assert.equal(f.$('notes-read-badge').dataset.state, 'ok');
    assert.equal(f.$('notes-read-action').textContent, '管理读取授权');

    // Onboarding '继续' from tools advances to dedicated 'read' step, which mounts #agent-read-grant.
    f.$('setup-next').click();
    await tick();
    assert.equal(f.state.journey.step, 'read');
    assert.equal(f.$('setup-read').hidden, false);
    assert.equal(f.$('agent-read-grant').parentElement, f.$('setup-read-slot'));
    assert.equal(f.$('setup-next').disabled, false, 'granted notesDir unlocks continuing to write destination');

    // Revoking clears agent.notesDir immediately and blocks continuing until re-authorized or deferred.
    f.$('read-grant-revoke').click();
    await tick();
    assert.equal(f.config.agent.notesDir, '');
    assert.equal(f.$('notes-read-badge').textContent, '尚未授权读取');
    assert.equal(f.$('notes-read-badge').dataset.state, '');
    assert.equal(f.$('setup-next').disabled, true);

    // Choosing another folder writes that folder; deferring unlocks without granting.
    f.$('read-grant-pick').click();
    await tick();
    assert.equal(f.config.agent.notesDir, '/isolated/other-notes');
    f.$('read-grant-revoke').click();
    await tick();
    f.$('read-grant-defer').click();
    await tick();
    assert.equal(f.config.agent.notesDir, '');
    assert.equal(f.$('setup-next').disabled, false, 'explicitly deferring read authorization allows continuing');
    f.$('setup-next').click();
    await tick();
    assert.equal(f.state.journey.step, 'notes');
  } finally { f.close(); }
});

test('an explicit Agent test settling unlocks continue immediately without a native status push', async () => {
  const config = configFixture(); config.explain.backend = 'agent'; config.agent.id = 'codex';
  const f = await fixture({ config });
  try {
    assert.equal(f.$('setup-next').disabled, true);
    await f.ui.settings.testAgent(); await tick();
    assert.equal(f.calls.testAgent, 1);
    assert.equal(f.ui.settings.$('s-agentReady').textContent, '可用');
    assert.equal(f.$('setup-next').disabled, false, 'test settlement must notify the desktop shell');
    assert.equal(f.state.journey.step, 'tools', 'successful testing never advances without a user action');
  } finally { f.close(); }
});

test('a tested model draft becomes usable immediately after explicit save completes', async () => {
  const f = await fixture();
  try {
    const settings = f.ui.settings, field = settings.$('s-model');
    field.value = 'new-explicit-model'; field.dispatchEvent(new Event('input', { bubbles: true })); await tick();
    await settings.modelAction('s-testModel', '测试中…', () => settings.testModel()); await tick();
    assert.equal(f.calls.testModel, 1); assert.equal(f.calls.putConfig, 0, 'testing is not implicit saving');
    assert.equal(settings.dirty, true);
    await settings.save(); await tick();
    assert.equal(f.calls.putConfig, 1); assert.equal(settings.dirty, false); assert.equal(settings.saving, false);
    assert.equal(settings.form.dataset.dirty, 'false');
    assert.equal(f.$('setup-next').disabled, false, 'saved tested configuration must not wait for a timer or focus change');
    assert.equal(f.state.journey.step, 'tools');
  } finally { f.close(); }
});

test('real browser writes validate only the matching destination, without duplicate desktop confirmation', () => {
  const config = configFixture(), base = { service: { state: 'running' }, pairings: [{ id: 'fixture' }],
    journey: { dismissed: true, destination: destinationIdentity(config), notesConfirmed: false, notesVerified: true },
    readingStatus: { ai: { verified: true, lastAnswerAt: 123456 }, sync: { completed: true, changed: true, at: 123457 } },
  };
  const result = productState(base, config);
  assert.equal(result.ai.ok, true); assert.equal(result.ai.answered, true); assert.equal(result.ai.label, '已完成网页回答');
  assert.equal(result.notes.confirmed, true); assert.equal(result.notes.verified, true);
  const changed = clone(config); changed.markdown.dir = '/isolated/new-destination';
  assert.equal(productState(base, changed).notes.verified, false, 'an old status frame cannot validate a new note location');
  assert.equal(productState(base, changed).notes.confirmed, false);
});

test('successful no-change sync is shown honestly without inventing a first real write', () => {
  const config = configFixture(), state = { service: { state: 'running' }, pairings: [{ id: 'fixture' }],
    journey: { dismissed: true, destination: destinationIdentity(config), notesConfirmed: false, notesVerified: false },
    readingStatus: { ai: { verified: false }, sync: { completed: true, changed: false, at: 123456 } },
  };
  const result = productState(state, config);
  assert.equal(result.ai.answered, false); assert.equal(result.ai.ok, false);
  assert.equal(result.notes.verified, false);
  assert.equal(result.notes.label, '同步完成 · 无新改动');
});
