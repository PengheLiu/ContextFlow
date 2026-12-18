import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  REVIEW_URL,
  normalizeReviewState,
  shouldShowReviewPrompt,
  recordExportMilestone,
  snoozeReviewPrompt,
  dismissReviewPrompt,
} from '../src/core/review-prompt.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 6, 1, 12, 0, 0);
const INSTALLED_8D = NOW - 8 * DAY_MS;

const dom = new JSDOM('<!doctype html><html><body><div id="lib"></div></body></html>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Event']) {
  globalThis[key] = dom.window[key];
}
globalThis.innerWidth = 1200;

after(() => dom.window.close());

test('REVIEW_URL 指向 ContextFlow Chrome Web Store 评价页', () => {
  assert.equal(
    REVIEW_URL,
    'https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm/reviews',
  );
});

test('未达到真实价值里程碑或安装不满 7 天时不展示评价邀请', () => {
  assert.equal(shouldShowReviewPrompt(null, NOW), false);
  assert.equal(shouldShowReviewPrompt({}, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_8D, annotatedArticles: 0, exportsCount: 0 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_8D, annotatedArticles: 2, exportsCount: 1 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_8D, annotatedArticles: 3, exportsCount: 0 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_8D, annotatedArticles: 1, exportsCount: 2 }, NOW), false);
  // P2-7：安装不满 7 天即使达成里程碑也不展示
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW, annotatedArticles: 5, exportsCount: 5 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW - 6 * DAY_MS, annotatedArticles: 5, exportsCount: 5 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW - 7 * DAY_MS + 1, annotatedArticles: 5, exportsCount: 5 }, NOW), false);
  assert.equal(shouldShowReviewPrompt({ annotatedArticles: 5, exportsCount: 5 }, NOW), false);
});

test('安装满 7 天且达到里程碑（>=3 篇批注文章且 >=1 次导出，或 >=3 次导出）后展示评价邀请', () => {
  assert.equal(shouldShowReviewPrompt({ installedAt: NOW - 7 * DAY_MS, annotatedArticles: 3, exportsCount: 1 }, NOW), true);
  assert.equal(shouldShowReviewPrompt({ installedAt: INSTALLED_8D, annotatedArticles: 0, exportsCount: 3 }, NOW), true);

  // recordExportMilestone 不可变递增并保留 installedAt
  const initial = { installedAt: INSTALLED_8D, annotatedArticles: 3, exportsCount: 0 };
  const afterExport = recordExportMilestone(initial, NOW);
  assert.equal(initial.exportsCount, 0, '不得修改原状态对象');
  assert.equal(afterExport.exportsCount, 1);
  assert.equal(afterExport.installedAt, INSTALLED_8D);
  assert.equal(shouldShowReviewPrompt(afterExport, NOW), true);
});

test('延后 14 天后在窗口期内隐藏，满 14 天后重新符合条件', () => {
  const eligible = { installedAt: INSTALLED_8D, annotatedArticles: 4, exportsCount: 2 };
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

  // 页面可上报本地导出里程碑，但不得读取全状态或触发延后/关闭
  const exp1 = await send({ type: 'cf-review-action', action: 'export' }, pageSender);
  assert.equal(exp1.ok, true);
  assert.equal(exp1.value.exportsCount, 1);
  assert.equal((await send({ type: 'cf-review-state' }, pageSender)).ok, false);
  assert.equal((await send({ type: 'cf-review-action', action: 'dismiss' }, pageSender)).ok, false);

  // 设置页可读取状态、延后与永久关闭
  const stateRes = await send({ type: 'cf-review-state' }, settingsSender);
  assert.equal(stateRes.ok, true);
  assert.equal(stateRes.value.exportsCount, 1);
  const snoozed = await send({ type: 'cf-review-action', action: 'snooze' }, settingsSender);
  assert.equal(snoozed.ok, true);
  assert.equal(snoozed.value.status, 'snoozed');
  const rated = await send({ type: 'cf-review-action', action: 'rate' }, settingsSender);
  assert.equal(rated.ok, true);
  assert.equal(rated.value.status, 'done');
  assert.equal((await send({ type: 'cf-review-action', action: 'invalid' }, settingsSender)).ok, false);
});
