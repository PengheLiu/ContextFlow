import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { JSDOM } from 'jsdom';
import {
  REVIEW_URL,
  GITHUB_REPO_URL,
  MIN_INSTALL_AGE_DAYS,
  normalizeReviewState,
  shouldShowReviewPrompt,
  recordExportMilestone,
  snoozeReviewPrompt,
  dismissReviewPrompt,
} from '../src/core/review-prompt.js';
import { saveOfflineEvents } from '../src/core/offline-store.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 6, 1, 12, 0, 0);
const INSTALLED_3D = NOW - 3 * DAY_MS;

const dom = new JSDOM('<!doctype html><html><body><div id="lib"></div></body></html>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Event']) {
  globalThis[key] = dom.window[key];
}
globalThis.innerWidth = 1200;

after(() => dom.window.close());

test('REVIEW_URL 与 GITHUB_REPO_URL 指向官方评价页与仓库', () => {
  assert.equal(
    REVIEW_URL,
    'https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm/reviews',
  );
  assert.equal(GITHUB_REPO_URL, 'https://github.com/PengheLiu/ContextFlow');
});

test('未达到真实价值里程碑或安装不满 2 天时不展示评价邀请', () => {
  assert.equal(MIN_INSTALL_AGE_DAYS, 2);
  assert.equal(shouldShowReviewPrompt(null, NOW), false);
  assert.equal(shouldShowReviewPrompt({}, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_3D, annotatedArticles: 0, recordsCount: 0, exportsCount: 0 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_3D, annotatedArticles: 1, recordsCount: 10, exportsCount: 5 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_3D, annotatedArticles: 2, recordsCount: 4, exportsCount: 0 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_3D, annotatedArticles: 0, recordsCount: 0, exportsCount: 3 }, NOW), false);
  // 安装不满 2 天即使达成里程碑也不展示
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW, annotatedArticles: 5, recordsCount: 10, exportsCount: 5 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW - DAY_MS, annotatedArticles: 5, recordsCount: 10, exportsCount: 5 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW - 2 * DAY_MS + 1, annotatedArticles: 5, recordsCount: 10, exportsCount: 5 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ annotatedArticles: 5, recordsCount: 10, exportsCount: 5 }, NOW), false);
});

test('安装满 2 天且 >=2 篇真实批注文章 + (>=5 条记录 或 >=1 次导出/同步) 后展示评价邀请', () => {
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW - 2 * DAY_MS, annotatedArticles: 2, recordsCount: 2, exportsCount: 1 }, NOW), true);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_3D, annotatedArticles: 2, recordsCount: 5, exportsCount: 0 }, NOW), true);

  // recordExportMilestone 不可变递增并保留 installedAt
  const initial = { installedAt: INSTALLED_3D, annotatedArticles: 2, recordsCount: 2, exportsCount: 0 };
  const afterExport = recordExportMilestone(initial, NOW);
  assert.equal(initial.exportsCount, 0, '不得修改原状态对象');
  assert.equal(afterExport.exportsCount, 1);
  assert.equal(afterExport.installedAt, INSTALLED_3D);
  assert.equal(shouldShowReviewPrompt(afterExport, NOW), true);
});

test('延后 14 天后在窗口期内隐藏，满 14 天后重新符合条件', () => {
  const eligible = { installedAt: INSTALLED_3D, annotatedArticles: 2, recordsCount: 5, exportsCount: 1 };
  assert.equal(shouldShowReviewPrompt(eligible, NOW), true);

  const snoozed = snoozeReviewPrompt(eligible, NOW);
  assert.equal(snoozed.status, 'snoozed');
  assert.equal(snoozed.snoozedUntil, NOW + 14 * DAY_MS);

  assert.equal(shouldShowReviewPrompt(snoozed, NOW), false);
  assert.equal(shouldShowReviewPrompt(snoozed, NOW + 7 * DAY_MS), false);
  assert.equal(shouldShowReviewPrompt(snoozed, NOW + 14 * DAY_MS - 1), false);
  assert.equal(shouldShowReviewPrompt(snoozed, NOW + 14 * DAY_MS), true);
  assert.equal(shouldShowReviewPrompt(snoozed, NOW + 15 * DAY_MS), true);

  // 支持自定义天数
  const snoozed3 = snoozeReviewPrompt(eligible, NOW, 3);
  assert.equal(shouldShowReviewPrompt(snoozed3, NOW + 2 * DAY_MS), false);
  assert.equal(shouldShowReviewPrompt(snoozed3, NOW + 3 * DAY_MS), true);
});

test('点击「不再提示」或前往评价后永久隐藏，后续导出或延后均不会复活', () => {
  const eligible = { annotatedArticles: 5, exportsCount: 4 };
  const done = dismissReviewPrompt(eligible, NOW);
  assert.equal(done.status, 'done');
  assert.equal(shouldShowReviewPrompt(done, NOW), false);
  assert.equal(shouldShowReviewPrompt(done, NOW + 365 * DAY_MS), false);

  const moreExports = recordExportMilestone(done, NOW + DAY_MS);
  assert.equal(moreExports.status, 'done');
  assert.equal(shouldShowReviewPrompt(moreExports, NOW + DAY_MS), false);

  const afterSnooze = snoozeReviewPrompt(done, NOW + DAY_MS);
  assert.equal(afterSnooze.status, 'done');
  assert.equal(shouldShowReviewPrompt(afterSnooze, NOW + 30 * DAY_MS), false);
});

test('normalizeReviewState 对损坏或缺失输入安全兜底', () => {
  assert.deepEqual(normalizeReviewState(null), {
    status: 'eligible',
    exportsCount: 0,
    snoozedUntil: 0,
    updatedAt: 0,
  });
  assert.deepEqual(normalizeReviewState({ status: 'done', exportsCount: -5, snoozedUntil: NaN }), {
    status: 'done',
    exportsCount: 0,
    snoozedUntil: 0,
    updatedAt: 0,
  });
});

test('ReadingLibrary 仅在满足里程碑时展示温和评价栏，并支持延后与永久关闭', async () => {
  const { ReadingLibrary } = await import('../src/ext/library.js');
  const makeEvents = (count) => Array.from({ length: count }, (_, i) => ({
    id: `r-${i}`, urlKey: `https://article.test/${i}`, url: `https://article.test/${i}`,
    title: `文章 ${i}`, action: 'highlight', text: '原文', createdAt: 100 + i, updatedAt: 200 + i,
  }));

  let state = { status: 'eligible', installedAt: Date.now() - 8 * DAY_MS, exportsCount: 0, snoozedUntil: 0, updatedAt: 0 };
  const actions = [];
  const ui = new ReadingLibrary(document.getElementById('lib'), {
    snapshot: async () => ({ events: makeEvents(3), assets: [] }),
    getReviewState: async () => state,
    onReviewAction: async (action) => {
      actions.push(action);
      if (action === 'export') state = recordExportMilestone(state);
      else if (action === 'snooze') state = snoozeReviewPrompt(state);
      else if (action === 'dismiss' || action === 'rate') state = dismissReviewPrompt(state);
      return state;
    },
  });

  // 3 篇文章但 0 次导出 -> 隐藏
  await ui.refresh();
  assert.equal(ui.$('library-review').hidden, true);

  // 发生 1 次导出后 -> 显示
  await ui.recordExport();
  assert.equal(ui.$('library-review').hidden, false);
  assert.equal(ui.$('library-review-go').href, REVIEW_URL);
  assert.equal(ui.$('library-review-go').textContent, '去商店留一条评价 ↗');
  assert.equal(ui.$('library-review-star').href, GITHUB_REPO_URL);
  assert.equal(ui.$('library-review-star').textContent, 'GitHub Star ↗');
  assert.equal(ui.$('library-review-snooze').textContent, '14 天后再提醒');
  assert.equal(ui.$('library-review-dismiss').textContent, '不再提示');

  // 点击「14 天后再提醒」 -> 立即隐藏
  ui.$('library-review-snooze').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(ui.$('library-review').hidden, true);
  assert.deepEqual(actions, ['export', 'snooze']);

  // 模拟 14 天后再次刷新 -> 显示；点「不再提示」 -> 永久隐藏
  state = { ...state, snoozedUntil: Date.now() - 1000 };
  await ui.refresh();
  assert.equal(ui.$('library-review').hidden, false);
  ui.$('library-review-dismiss').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(ui.$('library-review').hidden, true);
  assert.equal(state.status, 'done');
});

test('service worker 路由 cf-review-state 与 cf-review-action 严格区分页面与设置页权限', async () => {
  const extId = 'c'.repeat(32);
  const settingsSender = { id: extId, url: `chrome-extension://${extId}/options.html` };
  const pageSender = { id: extId, url: 'https://example.org/post', tab: { id: 1 }, frameId: 0 };
  const stored = {};
  let onMessage;
  globalThis.chrome = {
    runtime: {
      id: extId,
      getURL: (p) => `chrome-extension://${extId}/${p}`,
      onMessage: { addListener: (fn) => { onMessage = fn; } },
      onInstalled: { addListener: () => {} },
    },
    action: { onClicked: { addListener: () => {} } },
    tabs: { sendMessage: async () => {}, create: async () => {} },
    storage: {
      local: {
        setAccessLevel: async () => {},
        get: async (keys) => Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map((k) => [k, stored[k]])),
        set: async (vals) => Object.assign(stored, structuredClone(vals)),
        remove: async (k) => { delete stored[k]; },
      },
    },
  };
  await import('../extension/sw.js');
  const send = (msg, sender = pageSender) => new Promise((resolve) => onMessage(msg, sender, resolve));

  // 页面可上报本地导出里程碑与读取布尔资格，但不得读取全状态
  const exp1 = await send({ type: 'cf-review-action', action: 'export' }, pageSender);
  assert.equal(exp1.ok, true);
  assert.equal(exp1.value.exportsCount, 1);
  assert.equal((await send({ type: 'cf-review-state' }, pageSender)).ok, false);

  // 未满 2 天时只读 eligibility 返回 false，不暴露时间戳或计数
  const eligEarly = await send({ type: 'cf-review-eligibility' }, pageSender);
  assert.equal(eligEarly.ok, true);
  assert.deepEqual(eligEarly.value, { eligible: false });

  // 满足 >= 2 天，但文章不足 2 篇 -> 仍为 false
  stored.installedAt = Date.now() - 3 * DAY_MS;
  await saveOfflineEvents([
    { id: 'rev-1', urlKey: 'https://review.test/a', url: 'https://review.test/a', action: 'highlight', text: 'A1', createdAt: 1, updatedAt: 1 },
  ], { queue: false });
  assert.deepEqual((await send({ type: 'cf-review-eligibility' }, pageSender)).value, { eligible: false });

  // 补齐第 2 篇真实批注文章且已有 >=1 次导出 -> eligibility 变为 true，且仍只返回布尔值
  await saveOfflineEvents([
    { id: 'rev-2', urlKey: 'https://review.test/b', url: 'https://review.test/b', action: 'highlight', text: 'B1', createdAt: 2, updatedAt: 2 },
  ], { queue: false });
  const eligReady = await send({ type: 'cf-review-eligibility' }, pageSender);
  assert.equal(eligReady.ok, true);
  assert.deepEqual(eligReady.value, { eligible: true });

  // 0 导出但 >=2 篇 + >=5 条记录时同样满足 eligibility
  stored.reviewPrompt = { status: 'eligible', exportsCount: 0, snoozedUntil: 0, updatedAt: 0 };
  assert.deepEqual((await send({ type: 'cf-review-eligibility' }, pageSender)).value, { eligible: false });
  await saveOfflineEvents([
    { id: 'rev-3', urlKey: 'https://review.test/a', url: 'https://review.test/a', action: 'highlight', text: 'A2', createdAt: 3, updatedAt: 3 },
    { id: 'rev-4', urlKey: 'https://review.test/b', url: 'https://review.test/b', action: 'explain', text: 'B2', value: 'ans', createdAt: 4, updatedAt: 4 },
    { id: 'rev-5', urlKey: 'https://review.test/b', url: 'https://review.test/b', action: 'note', value: '总结思考', createdAt: 5, updatedAt: 5 },
  ], { queue: false });
  assert.deepEqual((await send({ type: 'cf-review-eligibility' }, pageSender)).value, { eligible: true });

  // 侧栏可延后/关闭提醒，仅返回 { eligible: false }，不回传完整内部状态
  const pageSnooze = await send({ type: 'cf-review-action', action: 'snooze' }, pageSender);
  assert.equal(pageSnooze.ok, true);
  assert.deepEqual(pageSnooze.value, { eligible: false });
  assert.deepEqual((await send({ type: 'cf-review-eligibility' }, pageSender)).value, { eligible: false });
  assert.equal((await send({ type: 'cf-review-action', action: 'invalid' }, pageSender)).ok, false);

  // 设置页可读取完整状态（含 recordsCount）、延后与永久关闭
  const stateRes = await send({ type: 'cf-review-state' }, settingsSender);
  assert.equal(stateRes.ok, true);
  assert.equal(stateRes.value.recordsCount, 5);
  assert.equal(stateRes.value.status, 'snoozed');
  const snoozed = await send({ type: 'cf-review-action', action: 'snooze' }, settingsSender);
  assert.equal(snoozed.ok, true);
  assert.equal(snoozed.value.status, 'snoozed');
  const rated = await send({ type: 'cf-review-action', action: 'rate' }, settingsSender);
  assert.equal(rated.ok, true);
  assert.equal(rated.value.status, 'done');
  assert.deepEqual((await send({ type: 'cf-review-eligibility' }, pageSender)).value, { eligible: false });
  assert.equal((await send({ type: 'cf-review-action', action: 'invalid' }, settingsSender)).ok, false);
});

test('App.handlers().onSync 成功写入笔记后触发导出里程碑并在满足资格时在侧栏展示一次评价条', async () => {
  const prevChrome = globalThis.chrome;
  delete globalThis.chrome;
  const localDom = new JSDOM('<!doctype html><html><body><p>Sync milestone test</p></body></html>', {
    url: 'https://example.org/sync-test',
    pretendToBeVisual: true,
  });
  const savedGlobals = {};
  for (const k of ['window', 'document', 'location', 'localStorage', 'HTMLElement', 'Element', 'Node', 'Range', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle']) {
    savedGlobals[k] = globalThis[k];
    if (localDom.window[k] !== undefined) globalThis[k] = localDom.window[k];
  }
  globalThis.addEventListener = localDom.window.addEventListener.bind(localDom.window);
  globalThis.removeEventListener = localDom.window.removeEventListener.bind(localDom.window);
  try {
    const api = await import('../src/core/api.js');
    const { App } = await import('../src/skill/main.js');
    const { Panel } = await import('../src/skill/panel.js');

    let syncResult = { backend: 'obsidian', inserted: 0, updated: 0, articles: 1 };
    api.setTransport(async (path) => {
      if (path === '/sync') return { status: 200, body: syncResult };
      if (path === '/health') return { status: 200, body: { ok: true, serviceVersion: '1.2.0', capabilities: ['llm.draft'] } };
      if (path.startsWith('/events')) return { status: 200, body: { events: [] } };
      return { status: 200, body: {} };
    });

    const app = new App();
    app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
    app.flushInlineEdits = async () => {};
    app.sync = async () => {};

    let milestones = 0;
    let eligible = false;
    const reviewActions = [];
    app.recordExportMilestone = async () => { milestones++; };
    app.getReviewEligibility = async () => eligible;
    app.onReviewAction = async (action) => { reviewActions.push(action); eligible = false; };

    const p = new Panel(app.handlers());
    app.panel = p;
    assert.equal(p.$('reviewBar').hidden, true);

    const h = app.handlers();
    // 1. 无新增/改写（noop）不增加导出里程碑
    await h.onSync();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(milestones, 0);
    assert.equal(p.$('reviewBar').hidden, true);

    // 2. 新增 1 条但尚未满足资格（< 7 天或未达里程碑）→ 记录里程碑，不显示评价条
    syncResult = { backend: 'obsidian', inserted: 1, updated: 0, articles: 1 };
    await h.onSync();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(milestones, 1);
    assert.equal(p.$('reviewBar').hidden, true);

    // 3. 改写 1 条且满足资格 → 记录里程碑，侧栏展示单行评价 + GitHub Star 条
    eligible = true;
    syncResult = { backend: 'siyuan', inserted: 0, updated: 1, articles: 1 };
    await h.onSync();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(milestones, 2);
    assert.equal(p.$('reviewBar').hidden, false);
    assert.equal(p.$('reviewGo').href, REVIEW_URL);
    assert.equal(p.$('reviewGo').textContent, '去 Chrome 商店留评价 ↗');
    assert.equal(p.$('reviewStar').href, GITHUB_REPO_URL);
    assert.equal(p.$('reviewStar').textContent, 'GitHub Star ↗');
    assert.equal(p.$('reviewSnooze').textContent, '14 天后再提醒');
    assert.equal(p.$('reviewDismiss').textContent, '不再提示');

    // 4. 点击「14 天后再提醒」→ 隐藏并上报 snooze；同会话后续同步不再重复弹出
    p.$('reviewSnooze').click();
    assert.equal(p.$('reviewBar').hidden, true);
    assert.deepEqual(reviewActions, ['snooze']);

    eligible = true;
    await h.onSync();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(milestones, 3);
    assert.equal(p.$('reviewBar').hidden, true, '同一页面会话内最多展示一次侧栏评价条');

    p.dispose();
    app.deactivate();
  } finally {
    for (const [k, v] of Object.entries(savedGlobals)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
    if (prevChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = prevChrome;
    localDom.window.close();
  }
});
