import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { productState, noteDestination } from '../desktop/ui/product-state.js';
import { startDesktopUI } from '../desktop/ui/renderer.js';
import { destinationIdentity } from '../src/core/destination.js';

const html = readFileSync(new URL('../desktop/ui/index.html', import.meta.url), 'utf8');
const initialConfig = () => ({
  translate: { provider: 'openai', model: '', baseUrl: '', apiKeySet: false, target: '简体中文', chunkChars: 5000 },
  explain: { backend: 'llm' }, agent: { id: '', executable: '', notesDir: '', profile: 'safe', profileSource: 'new-default' },
  sync: { backend: 'markdown' }, markdown: { dir: '/isolated/ContextFlow', folder: '/阅读记录' },
  obsidian: { vaultPath: '', folder: '/阅读记录' }, siyuan: { origin: 'http://127.0.0.1:6806', notebookId: '', tokenSet: false }, connectionChecks: {},
});
const initialStatus = () => ({ version: '1.0.0', platform: 'darwin', architecture: 'arm64', service: { state: 'running', message: '本地服务已就绪' },
  pairings: [], preferences: { openAtLogin: false }, bridgeReady: true, packaged: true, updates: { state: 'idle', message: '手动检查更新' }, recoveryPoints: [],
  journey: { step: 'connect', dismissed: false, notesConfirmed: false, notesVerified: false },
  discovery: { agents: { state: 'done', items: [] }, notes: { state: 'done', items: [] } },
});
const tick = async () => { for (let n = 0; n < 8; n++) await new Promise(resolve => setTimeout(resolve, 0)); };
async function fixture({ state = initialStatus(), config = initialConfig(), actionError, serviceAPI = {} } = {}) {
  state.journey.destination = destinationIdentity(config);
  const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'https://desktop.test/' });
  for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Event']) globalThis[key] = dom.window[key];
  const calls = [], actions = [], progress = [], recoveries = [];
  const api = {
    getConfig: async () => structuredClone(config),
    putConfig: async patch => { calls.push(patch); for (const [key, value] of Object.entries(patch)) config[key] = { ...config[key], ...value }; return structuredClone(config); },
    listFolders: async () => ({ root: '/isolated', folders: ['/阅读记录'] }), listVaults: async () => ({ vaults: state.discovery.notes.items }),
    health: async () => ({ serviceVersion: '1.0.0', capabilities: ['llm.draft', 'agent.test', 'connection.checks'] }),
    detectAgents: async () => ({ agents: state.discovery.agents.items, connectionChecks: config.connectionChecks }),
    ...serviceAPI,
  };
  const desktop = {
    status: async () => structuredClone(state), request: async () => { throw new Error('Unexpected network request'); },
    onboarding: async patch => {
      progress.push(patch);
      if (patch.notesConfirmed && patch.expectedDestination !== destinationIdentity(config)) throw new Error('笔记位置已变化，请重新核对后确认。');
      const { expectedDestination, ...value } = patch; Object.assign(state.journey, value); state.journey.destination = destinationIdentity(config); return structuredClone(state.journey);
    },
    action: async name => { actions.push(name); if (actionError) throw new Error(actionError); return true; }, discover: async () => state.discovery,
    chooseFolder: async () => '/isolated/explicit-folder', chooseAgent: async () => '/isolated/agent',
    preferences: async patch => Object.assign(state.preferences, patch), revoke: async () => { state.pairings = []; },
    updates: async () => { throw new Error('预览版不检查正式更新'); }, recovery: async (...args) => { recoveries.push(args); return true; },
  };
  const ui = startDesktopUI({ desktop, serviceAPI: api, root: dom.window.document, poll: false }); await ui.ready; await tick();
  return { dom, ui, state, config, calls, actions, progress, recoveries, $: id => dom.window.document.getElementById(id),
    close() { ui.dispose(); dom.window.close(); },
  };
}

test('running core and discovered programs do not imply AI, note or browser readiness', () => {
  const state = initialStatus(); state.discovery.agents.items = [{ id: 'codex', available: true }];
  const result = productState(state, initialConfig());
  assert.equal(result.browser.ok, false); assert.equal(result.ai.ok, false); assert.equal(result.notes.confirmed, false); assert.equal(result.notes.verified, false);
  assert.equal(result.action.kind, 'browser'); assert.equal(result.notes.label, '尚未确认位置');
});
test('successful model check, explicit location confirmation and actual sync remain separate', () => {
  const state = initialStatus(), cfg = initialConfig(); cfg.connectionChecks.model = { ok: true }; state.journey.notesConfirmed = true; state.journey.destination = destinationIdentity(cfg);
  let result = productState(state, cfg); assert.equal(result.ai.ok, true); assert.equal(result.notes.confirmed, true); assert.equal(result.notes.verified, false);
  state.journey.notesVerified = true; result = productState(state, cfg); assert.equal(result.notes.verified, true);
  cfg.explain.backend = 'agent'; cfg.agent.id = 'codex'; result = productState(state, cfg); assert.equal(result.ai.ok, false, 'LLM success must not validate an untested Agent');
  state.service.state = 'stopped'; result = productState(state, cfg); assert.equal(result.ai.ok, false); assert.equal(result.notes.verified, false);
});
test('a new configuration cannot inherit confirmation or sync success from a stale status frame', () => {
  const state = initialStatus(), cfg = initialConfig(); state.journey.notesConfirmed = true; state.journey.notesVerified = true;
  state.journey.destination = destinationIdentity(cfg); assert.equal(productState(state, cfg).notes.verified, true);
  cfg.markdown.dir = '/isolated/different-location';
  assert.equal(productState(state, cfg).notes.confirmed, false); assert.equal(productState(state, cfg).notes.verified, false);
  delete state.journey.destination; assert.equal(productState(state, cfg).notes.confirmed, false);
});
test('startup is neutral and optional skipped AI does not prevent basic reading', () => {
  const state = initialStatus(); state.service.state = 'starting';
  assert.equal(productState(state).action.kind, 'none'); assert.equal(productState(state).preparing, true);
  state.service.state = 'running'; state.pairings = [{ id: 'fixture' }]; state.journey.dismissed = true; state.journey.notesConfirmed = true;
  state.journey.destination = destinationIdentity(initialConfig());
  assert.equal(productState(state, initialConfig()).action.kind, 'practice');
  assert.equal(noteDestination({ sync: { backend: 'obsidian' }, obsidian: {} }), null);
});
test('workspace sidebar has bottom-left settings trigger opening full-window settings with all 6 categories', async () => {
  const f = await fixture();
  try {
    const workspaceNav = [...f.dom.window.document.querySelectorAll('#sidebar-workspace nav [data-page]')];
    assert.deepEqual(workspaceNav.map(button => button.textContent), ['首页']);
    const settingsNav = [...f.dom.window.document.querySelectorAll('#sidebar-settings nav [data-page]')];
    assert.deepEqual(settingsNav.map(button => button.textContent), ['AI 与翻译', '笔记同步', '浏览器授权', '通用与后台', '数据与恢复', '关于与更新']);
    for (const button of [...workspaceNav, ...settingsNav]) { assert.ok(button.querySelector('svg')); assert.ok(button.getAttribute('aria-label')); }
    const trigger = f.$('open-settings');
    assert.ok(trigger && trigger.querySelector('svg'));
    assert.equal(f.$('sidebar-workspace').hidden, false);
    assert.equal(f.$('sidebar-settings').hidden, true);
    trigger.click(); await tick();
    assert.equal(f.$('sidebar-workspace').hidden, true);
    assert.equal(f.$('sidebar-settings').hidden, false);
    assert.equal(f.dom.window.document.querySelector('[data-view=ai]').hidden, false);
    f.dom.window.document.querySelector('[data-settings-tab=browser]').click(); await tick();
    assert.equal(f.$('settings-panel-title').textContent, '浏览器授权');
    assert.equal(f.dom.window.document.querySelector('[data-settings-pane=browser]').hidden, false);
    assert.equal(f.dom.window.document.querySelector('[data-settings-pane=general]').hidden, true);
    f.$('exit-settings').click(); await tick();
    assert.equal(f.$('sidebar-workspace').hidden, false);
    assert.equal(f.$('sidebar-settings').hidden, true);
    assert.equal(f.dom.window.document.querySelector('[data-view=home]').hidden, false);
    assert.equal(f.dom.window.document.querySelector('[data-view=home] [data-action=start]'), null);
    assert.equal(f.$('service-controls').open, false);
  } finally { f.close(); }
});
test('onboarding can skip, return, defer and resume its persisted step without claiming success', async () => {
  const f = await fixture();
  try {
    assert.equal(f.$('setup-next').disabled, true);
    f.$('setup-skip').click(); await tick(); assert.equal(f.state.journey.step, 'tools');
    assert.equal(f.ui.settings.$('s-agent').value, '');
    f.$('setup-back').click(); await tick(); assert.equal(f.state.journey.step, 'connect');
    f.$('setup-skip').click(); await tick(); f.$('defer-setup').click(); await tick();
    assert.equal(f.state.journey.dismissed, true); assert.equal(f.state.journey.step, 'tools');
    assert.equal(f.$('model-badge').textContent, '尚未验证');
    assert.equal(f.$('resume-setup').hidden, false);
    f.$('resume-setup').click(); await tick(); assert.equal(f.state.journey.step, 'tools'); assert.equal(f.state.journey.dismissed, false);
    f.state.journey = { ...f.state.journey, step: 'finish', dismissed: true };
    await f.ui.refresh();
    assert.equal(f.$('resume-setup').hidden, true, 'completed setup hides sidebar resume button');
    await f.ui.page('support');
    f.$('reopen-setup').click(); await tick();
    assert.equal(f.state.journey.step, 'connect'); assert.equal(f.state.journey.dismissed, false);
    assert.ok(f.progress.length >= 5); assert.equal(f.calls.length, 0);
  } finally { f.close(); }
});
test('one Settings instance preserves unsaved drafts between AI, notes and background refresh', async () => {
  const f = await fixture();
  try {
    await f.ui.page('ai'); const settings = f.ui.settings;
    assert.equal(settings.form.dataset.dirty, 'false');
    settings.$('s-model').value = 'unsaved-model'; settings.$('s-model').dispatchEvent(new Event('input', { bubbles: true }));
    settings.$('s-model').focus(); await f.ui.refresh(); assert.equal(settings.sh.activeElement?.id, 's-model');
    await f.ui.page('notes'); assert.equal(f.ui.settings, settings);
    assert.equal(settings.$('s-chapter-translate').hidden, true); assert.equal(settings.$('s-chapter-archive').hidden, false);
    f.config.translate.model = 'changed-elsewhere'; await f.ui.refresh();
    await f.ui.page('ai', { force: true });
    assert.equal(settings.$('s-model').value, 'unsaved-model'); assert.equal(f.calls.length, 0);
    assert.equal(settings.form.dataset.dirty, 'true');
    assert.equal(settings.$('s-chapter-archive').hidden, true); assert.match(f.$('draft-note').textContent, /未保存/);
  } finally { f.close(); }
});
test('discovered Agent activates in one click for Safe-capable Agents and verifies asynchronously', async () => {
  const state = initialStatus(); state.discovery.agents.items = [{ id: 'codex', label: 'Codex CLI', available: true, path: '/isolated/codex', version: 'fixture', safeSupport: 'verified' }];
  let testedId = '';
  const f = await fixture({ state, serviceAPI: {
    testAgent: async id => { testedId = id; return { ok: true, agent: id, label: 'Codex CLI', path: '/isolated/codex', version: 'fixture', safeSupport: 'verified', scope: 'connection-only', checkedAt: Date.now() }; },
  } });
  try {
    await f.ui.page('ai'); assert.equal(f.ui.settings.$('s-agent').value, ''); assert.equal(f.ui.settings.$('s-exBackend').value, 'llm');
    f.$('agent-candidates').querySelector('button').click(); await tick();
    assert.equal(f.ui.settings.$('s-agent').value, 'codex'); assert.equal(f.ui.settings.$('s-agentExecutable').value, '');
    assert.equal(f.ui.settings.$('s-profileSafe').checked, true); assert.equal(f.ui.settings.$('s-notesDir').value, '');
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0].agent.id, 'codex'); assert.equal(f.calls[0].explain.backend, 'agent');
    assert.equal(testedId, 'codex');
  } finally { f.close(); }
});
test('DSH can test and save an unsaved choice while showing separate reading compatibility', async () => {
  const state = initialStatus(), config = initialConfig(), tests = [];
  const agent = { id: 'dsh', label: 'DeepSeek Harness', available: true, source: 'desktop', path: '/isolated/DeepSeek Harness.app/bin/dsh', version: '0.2.1-rc.5', safeSupport: 'unsupported', connectionTestSupported: true, readingRuntimeSupported: null };
  state.discovery.agents.items = [agent];
  Object.assign(config.agent, { fullWarningVersion: 1, fullWarningHash: 'fixture-warning-hash', fullWarning: 'fixture warning' });
  const f = await fixture({ state, config, serviceAPI: {
    health: async () => ({ serviceVersion: 'fixture', capabilities: ['llm.draft', 'agent.test', 'agent.test.draft', 'connection.checks'] }),
    testAgent: async (id, options) => {
      tests.push({ id, draft: structuredClone(options.draft) });
      return { ok: true, agent: id, label: agent.label, path: agent.path, version: '1.0.0-future', safeSupport: agent.safeSupport,
        connectionTestSupported: true, readingRuntimeSupported: false, configuredProfile: options.draft.profile, profile: 'safe', scope: 'connection-only' };
    },
  } });
  try {
    await f.ui.page('ai');
    f.$('agent-candidates').querySelector('button').click(); await tick();
    const settings = f.ui.settings;
    assert.equal(settings.$('s-testAgent').disabled, false, 'the discovered rc.5 choice can be tested before save');
    assert.equal(tests.length, 0); assert.equal(f.calls.length, 0);
    // Ordinary DSH use still requires the user's explicit Full choice and acknowledgement.
    settings.$('s-profileSafe').checked = false; settings.$('s-profileFull').checked = true;
    settings.$('s-profileFull').dispatchEvent(new Event('change', { bubbles: true }));
    settings.$('s-fullAck').checked = true;
    settings.$('s-fullAck').dispatchEvent(new Event('change', { bubbles: true }));
    assert.match(settings.$('s-agentRuntimeStatus').textContent, /会检查 DSH 的阅读会话接口/);
    settings.$('s-testAgent').click(); await tick();
    assert.equal(tests.length, 1); assert.equal(tests[0].id, 'dsh'); assert.equal(tests[0].draft.profile, 'full');
    assert.equal(f.calls.length, 0, 'a successful probe must not save the draft');
    assert.equal(settings.$('s-agentReady').textContent, '连接通过');
    assert.equal(settings.$('s-agentConnectionLabel').textContent, '模型连接');
    assert.equal(settings.$('s-state-explain').textContent, '网页回答需更新');
    assert.match(settings.$('s-agentRuntimeStatus').textContent, /尚未适配.*网页解释和速览.*切换为 LLM/);
    assert.equal(settings.$('s-save').disabled, false);
    settings.$('s-save').click(); await tick();
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0].agent.id, 'dsh');
    assert.equal(f.calls[0].agent.fullAccessAcknowledgement.agentId, 'dsh');
    assert.equal(f.calls[0].agent.notesDir, '');
    assert.equal(settings.dirty, false);
  } finally { f.close(); }
});
test('unsupported DSH discovery tells the user to update ContextFlow instead of asking for a disabled test', async () => {
  const state = initialStatus();
  state.discovery.agents.items = [{ id: 'dsh', label: 'DeepSeek Harness', available: true, source: 'desktop', version: 'unverified-fixture', safeSupport: 'unsupported', connectionTestSupported: false }];
  const f = await fixture({ state });
  try {
    await f.ui.page('ai');
    assert.match(f.$('agent-candidates').textContent, /暂不支持连接测试/);
    f.$('agent-candidates').querySelector('button').click(); await tick();
    assert.equal(f.ui.settings.$('s-testAgent').disabled, true);
    assert.match(f.$('toast-message').textContent, /需要 DeepSeek Harness 桌面版.*请更新 ContextFlow/);
    assert.doesNotMatch(f.$('toast-message').textContent, /请先测试/);
    assert.equal(f.$('toast').getAttribute('role'), 'alert');
    assert.equal(f.calls.length, 0);
  } finally { f.close(); }
});
test('note candidates save and confirm in one click without XSS or double-confirm ceremony', async () => {
  const state = initialStatus(); state.discovery.notes.items = [{ backend: 'obsidian', name: '<img src=x>', path: '/isolated/vault' }];
  const f = await fixture({ state });
  try {
    await f.ui.page('notes'); assert.equal(f.$('notes-badge').textContent, '尚未确认位置'); assert.equal(f.$('confirm-notes').disabled, false);
    assert.equal(f.$('note-confirmation').dataset.state, 'pending', '未确认位置不能使用验证成功的视觉状态');
    f.$('note-candidates').querySelector('button').click(); await tick();
    assert.equal(f.ui.settings.$('s-vaultPath').value, '/isolated/vault'); assert.equal(f.$('note-candidates').querySelector('img'), null);
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0].obsidian.vaultPath, '/isolated/vault');
    assert.equal(f.state.journey.notesConfirmed, true);
    assert.equal(f.$('note-confirmation').dataset.state, 'confirmed');
    await f.ui.page('ai'); const picker = f.ui.settings.$('s-notesDir').nextElementSibling; picker.click(); await tick();
    assert.equal(f.ui.settings.$('s-notesDir').value, '/isolated/explicit-folder');
  } finally { f.close(); }
});
test('a stale enabled next button cannot advance after a saved note location is edited', async () => {
  const state = initialStatus(); state.journey = { ...state.journey, step: 'notes', notesConfirmed: true };
  const f = await fixture({ state });
  try {
    const field = f.ui.settings.$('s-mdDir'); field.value = '/isolated/unsaved'; field.dispatchEvent(new Event('input', { bubbles: true }));
    f.$('setup-next').disabled = false; f.$('setup-next').click(); await tick();
    assert.equal(f.state.journey.step, 'notes'); assert.match(f.$('toast-message').textContent, /先完成当前步骤/);
  } finally { f.close(); }
});
test('confirmation sends the viewed destination and refuses a concurrent external change', async () => {
  const f = await fixture();
  try {
    await f.ui.page('notes'); const viewed = destinationIdentity(f.config);
    f.config.markdown.dir = '/isolated/external-change';
    f.$('confirm-notes').click(); await tick();
    assert.equal(f.progress[0].expectedDestination, viewed); assert.equal(f.state.journey.notesConfirmed, false);
    assert.match(f.$('toast-message').textContent, /位置已变化/);
  } finally { f.close(); }
});
test('support errors and test feedback remain visible across refresh until explicitly dismissed', async () => {
  const f = await fixture({ actionError: '官网暂时无法打开，请稍后重试。' });
  try {
    f.dom.window.document.querySelector('[data-action=download]').click(); await tick();
    assert.match(f.$('toast-message').textContent, /官网暂时无法打开/); await f.ui.refresh(); assert.equal(f.$('toast').hidden, false); assert.equal(f.$('toast').getAttribute('role'), 'alert');
    await f.ui.page('ai'); f.ui.settings.msg('固定反馈', false); assert.equal(f.ui.settings.toastTimer, undefined); assert.equal(f.ui.settings.messageTimer, undefined);
    f.$('dismiss-toast').click(); assert.equal(f.$('toast').hidden, true);
    assert.match(readFileSync(new URL('../desktop/ui/styles.css', import.meta.url), 'utf8'), /prefers-reduced-motion/);
    assert.match(readFileSync(new URL('../desktop/ui/styles.css', import.meta.url), 'utf8'), /max-width:820px/);
  } finally { f.close(); }
});

test('desktop update opens the official download page without stopping services or invoking an installer', async () => {
  const f = await fixture();
  try {
    await f.ui.page('support');
    f.dom.window.document.querySelector('[data-action=download]').click(); await tick();
    assert.deepEqual(f.actions, ['download']);
    assert.equal(f.dom.window.document.querySelector('[data-update]'), null);
    assert.equal(f.state.service.state, 'running');
    assert.match(f.dom.window.document.querySelector('[data-view=support]').textContent, /任务.*退出旧版.*覆盖安装/);
    const main = readFileSync(new URL('../desktop/main.mjs', import.meta.url), 'utf8');
    assert.doesNotMatch(main, /quitAndInstall|from ['"]electron-updater['"]/);
    assert.equal(JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url))).dependencies?.['electron-updater'], undefined);
  } finally { f.close(); }
});

test('A failed core retains the support and existing recovery actions without mounting settings', async () => {
  const state = initialStatus(); state.service = { state: 'error', message: '系统密钥无法读取，原文件已保留。' }; state.journey.dismissed = true;
  state.startupWarning = '启动偏好暂不可用，原文件保留。';
  state.recoveryPoints = [{ id: 'fixture-verified-point', createdAt: Date.now(), appVersion: 'fixture' }];
  const f = await fixture({ state });
  try {
    assert.equal(f.ui.settings, undefined); assert.equal(f.$('home-primary').disabled, false);
    assert.match(f.$('toast-message').textContent, /启动偏好/); assert.equal(f.$('create-recovery').disabled, true);
    f.$('home-primary').click(); await tick();
    assert.equal(f.dom.window.document.querySelector('[data-view=support]').hidden, false);
    assert.match(f.$('service-message').textContent, /密钥/);
    const restore = f.$('recovery-points').querySelector('button'); assert.equal(restore.disabled, false);
    restore.click(); await tick(); assert.deepEqual(f.recoveries, [['restore', 'fixture-verified-point']]);
    assert.equal(f.calls.length, 0, 'failed startup cannot silently save a default configuration');
  } finally { f.close(); }
});

test('unpaired home shows waiting-state guidance with no primary fake button, unified copy, and preserves browser revocation once paired', async () => {
  const state = initialStatus();
  state.journey.dismissed = true;
  const f = await fixture({ state });
  try {
    const home = f.dom.window.document.querySelector('[data-view=home]');
    assert.equal(home.hidden, false);
    assert.equal(f.$('home-hero').dataset.mode, 'waiting');
    assert.equal(f.$('home-waiting-guide').hidden, false);
    assert.equal(f.$('home-primary').hidden, true);
    assert.equal(home.querySelector('.primary'), null, 'unpaired home must not render a misleading primary CTA');
    assert.equal(f.$('home-title').textContent, '在浏览器里点「连接桌面端」');
    assert.equal(f.$('home-waiting-guide').querySelectorAll('.waiting-steps li').length, 3);
    assert.match(f.$('home-waiting-status').textContent, /等待浏览器连接/);
    const helpBtn = f.$('home-waiting-guide').querySelector('[data-action=browser]');
    assert.ok(helpBtn && helpBtn.classList.contains('text-button'));
    helpBtn.click(); await tick();
    assert.match(f.$('toast-message').textContent, /请在你平时阅读的 Chrome 窗口里点「连接桌面端」/);
    assert.doesNotMatch(f.$('toast-message').textContent, /目标用户配置/);

    // Pairing exits waiting mode and retains browser management / revocation.
    f.state.pairings = [{ id: 'a'.repeat(32), instanceId: 'inst-12345678', label: 'Chrome · 阅读', updatedAt: Date.now() }];
    await f.ui.refresh();
    assert.equal(f.$('home-hero').dataset.mode, 'action');
    assert.equal(f.$('home-waiting-guide').hidden, true);
    assert.equal(f.$('home-primary').hidden, false);
    assert.equal(f.$('home-primary').classList.contains('primary'), true);
    assert.equal(f.$('browser-tile-action').textContent, '管理已授权浏览器');
    f.$('browser-tile-action').click(); await tick();
    assert.equal(f.dom.window.document.querySelector('[data-settings-pane=browser]').hidden, false);
    const revokeBtn = f.$('pairings').querySelector('button');
    assert.equal(revokeBtn.textContent, '撤销');
    revokeBtn.click(); await tick();
    assert.equal(f.$('browser-badge').textContent, '尚未授权');

    // Regression guard: unified terminology across all desktop UI source files.
    for (const file of ['index.html', 'product-state.js', 'renderer.js']) {
      const content = readFileSync(new URL(`../desktop/ui/${file}`, import.meta.url), 'utf8');
      assert.doesNotMatch(content, /开启 AI \/ 同步|连接浏览器扩展|前往连接桌面端|目标用户配置/, file);
    }
  } finally { f.close(); }
});

test('first-run setup entry lives first in General settings, home resume chip auto-collapses when ready, and VNOS/brand copy stays clear', async () => {
  const state = initialStatus(), config = initialConfig();
  state.journey.dismissed = true;
  const f = await fixture({ state, config });
  try {
    const doc = f.dom.window.document;
    // Brand & zero decorative English kickers.
    assert.match(doc.title, /ContextFlow 笺流/);
    assert.match(doc.querySelector('.brand').textContent, /ContextFlow 笺流/);
    assert.doesNotMatch(html, /READING MARGIN|APPLICATION UPDATES|HELP & SUPPORT|PRACTICE FOLIO/);

    // Setup entry is first row of General settings, not in Data & Recovery.
    const generalRows = doc.querySelectorAll('[data-settings-pane=general] .setting-row');
    assert.ok(generalRows[0].contains(f.$('reopen-setup')), 'reopen-setup must be the first row in General settings');
    assert.equal(doc.querySelector('[data-settings-pane=data] #reopen-setup'), null, 'reopen-setup must no longer be inside Data settings');

    // VNOS core guidance in onboarding and notes settings (Obsidian, SiYuan, and local Markdown).
    for (const container of [f.$('setup-notes'), doc.querySelector('[data-view=notes]')]) {
      assert.match(container.textContent, /Obsidian.*思源笔记.*Markdown/);
      assert.match(container.textContent, /检索你的历史笔记/);
      assert.match(container.textContent, /持续写回同一份文档/);
      assert.match(container.textContent, /读写权限分开确认/);
    }

    // Home resume chip is visible while any core prerequisite (browser / AI / notes) is missing.
    assert.equal(f.$('home-resume-setup').hidden, false);
    assert.match(f.$('home-resume-setup').textContent, /继续首次准备/);
    f.$('home-resume-setup').click(); await tick();
    assert.equal(doc.querySelector('[data-view=setup]').hidden, false);
    assert.equal(f.state.journey.step, 'connect');

    // Once browser, AI, and notes are all complete, home resume entry collapses automatically.
    f.state.pairings = [{ id: 'a'.repeat(32), instanceId: 'inst-1', label: 'Chrome', updatedAt: Date.now() }];
    f.config.connectionChecks.model = { ok: true, checkedAt: Date.now() };
    f.state.journey = { ...f.state.journey, step: 'finish', dismissed: true, notesConfirmed: true };
    await f.ui.refresh();
    await f.ui.page('home');
    assert.equal(f.$('home-resume-setup').hidden, true, 'completed prerequisites collapse home resume entry');
  } finally { f.close(); }
});

test('home shows independent notes-read status tile, write target copy stays distinct, waiting guide gives button location, and buildId renders', async () => {
  const state = initialStatus(), config = initialConfig();
  state.journey.dismissed = true;
  state.buildId = 'abe150d';
  state.pairingWarning = '检测到旧版 Chrome 扩展（v1.1.7）：请在 Chrome 中更新 ContextFlow 扩展到 1.2.0 或更高版本。';
  state.discovery.notes.items = [{ backend: 'obsidian', name: '主力知识库', path: '/isolated/main-vault' }];
  const f = await fixture({ state, config });
  try {
    const doc = f.dom.window.document;
    // P0-2: Waiting card names button position cues and shows outdated-extension warning without '桥接' jargon.
    assert.match(f.$('home-waiting-guide').textContent, /侧栏底部状态栏的橙色「连接桌面端」/);
    assert.match(f.$('home-waiting-guide').textContent, /扩展设置页里的「连接桌面端」按钮/);
    assert.equal(f.$('home-pairing-warning').hidden, false);
    assert.match(f.$('home-pairing-warning').textContent, /更新 ContextFlow 扩展到 1\.2\.0 或更高版本/);
    for (const file of ['index.html', 'product-state.js', 'renderer.js']) {
      assert.doesNotMatch(readFileSync(new URL(`../desktop/ui/${file}`, import.meta.url), 'utf8'), /桥接/, file);
    }

    // Build ID rendered in sidebar and settings update card.
    assert.match(f.$('version').textContent, /v1\.0\.0.*abe150d/);
    assert.match(f.$('settings-version').textContent, /abe150d/);
    assert.match(f.$('update-versions').textContent, /构建 abe150d/);

    // Independent '笔记库读取授权' tile on Home with actionable entry when unauthorized.
    assert.ok(f.$('notes-read-tile'));
    assert.equal(f.$('notes-read-badge').textContent, '尚未授权读取');
    assert.equal(f.$('notes-read-action').textContent, '授权读取笔记库');
    f.$('notes-read-action').click(); await tick();
    assert.equal(doc.querySelector('[data-view=ai]').hidden, false);
    assert.equal(f.$('agent-read-grant').hidden, false);

    // Note library one-click action clearly states it sets the write target and never silently grants read access.
    await f.ui.page('notes');
    const writeBtn = f.$('note-candidates').querySelector('button.primary');
    assert.equal(writeBtn.textContent, '设为写入目标');
    writeBtn.click(); await tick();
    assert.equal(f.config.obsidian.vaultPath, '/isolated/main-vault');
    assert.equal(f.config.agent.notesDir, '', 'setting write target must never silently write agent.notesDir');
    assert.match(f.$('toast-message').textContent, /写入目标.*授权读取/);
    assert.equal(f.$('go-read-grant').hidden, false);
  } finally { f.close(); }
});

test('notes page surfaces SiYuan Kernel API as a first-class destination with running badge and one-click config jump', async () => {
  const state = initialStatus(), config = initialConfig();
  state.journey.dismissed = true;
  state.discovery.siyuan = {
    state: 'ready',
    item: { running: true, version: '3.1.12', origin: 'http://127.0.0.1:6806' },
  };
  const f = await fixture({ state, config });
  try {
    await f.ui.page('notes');
    const candidates = f.$('note-candidates');
    assert.match(candidates.textContent, /思源笔记（Kernel API）/);
    assert.match(candidates.textContent, /运行中 · v3\.1\.12/);
    const syBtn = [...candidates.querySelectorAll('button')].find(b => b.textContent === '配置思源笔记');
    assert.ok(syBtn, 'SiYuan setup action should be rendered in note candidates');
    assert.equal(syBtn.classList.contains('primary'), true, 'running local SiYuan should highlight primary CTA');
    syBtn.click(); await tick(); await tick();
    const cfgShadow = f.$('configuration').shadowRoot;
    assert.ok(cfgShadow, 'configuration shadowRoot should be mounted');
    assert.equal(cfgShadow.getElementById('s-backend').value, 'siyuan');
    assert.match(f.$('toast-message').textContent, /已切换至思源笔记配置/);

    // When SiYuan is already configured with a notebook, row switches to active target + adjust button.
    f.config.sync.backend = 'siyuan';
    f.config.siyuan.notebookId = 'nb-2026';
    f.config.siyuan.tokenSet = true;
    await f.ui.refresh();
    await f.ui.page('notes');
    assert.match(f.$('note-candidates').textContent, /当前写入目标/);
    const adjustBtn = [...f.$('note-candidates').querySelectorAll('button')].find(b => b.textContent === '调整配置');
    assert.ok(adjustBtn, 'configured SiYuan row should show adjust config action');
  } finally { f.close(); }
});
