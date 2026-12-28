// 克制、合规的 Chrome 商店评价邀请状态机（纯本地存储，零遥测、零外发）。
//
// 仅在用户安装满 2 天且获得真实阅读价值后（至少批注过 2 篇文章，且累计 ≥5 条记录或至少导出/同步 1 次），
// 且既未完成/关闭、也未处于 14 天延后窗口时，才在「我的阅读库」或侧栏导出/同步后呈现单行温和邀请。

export const REVIEW_URL = 'https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm/reviews';
export const GITHUB_REPO_URL = 'https://github.com/PengheLiu/ContextFlow';
export const REVIEW_STORAGE_KEY = 'reviewPrompt';
export const MIN_INSTALL_AGE_DAYS = 2;
export const MIN_ANNOTATED_ARTICLES = 2;
export const MIN_RECORDS_COUNT = 5;

const DAY_MS = 24 * 60 * 60 * 1000;
export const MIN_INSTALL_AGE_MS = MIN_INSTALL_AGE_DAYS * DAY_MS;

const nonNegInt = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** 规范化本地保存的评价提醒状态，不修改入参。 */
export function normalizeReviewState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const status = src.status === 'done'
    ? 'done'
    : src.status === 'snoozed'
      ? 'snoozed'
      : 'eligible';
  const state = {
    status,
    exportsCount: nonNegInt(src.exportsCount),
    snoozedUntil: Number.isFinite(src.snoozedUntil) && src.snoozedUntil > 0 ? src.snoozedUntil : 0,
    updatedAt: Number.isFinite(src.updatedAt) && src.updatedAt > 0 ? src.updatedAt : 0,
  };
  if (Number.isFinite(src.installedAt) && src.installedAt > 0) {
    state.installedAt = Math.floor(src.installedAt);
  }
  if (typeof src.annotatedArticles === 'number') {
    state.annotatedArticles = nonNegInt(src.annotatedArticles);
  }
  if (typeof src.recordsCount === 'number') {
    state.recordsCount = nonNegInt(src.recordsCount);
  }
  return state;
}

/**
 * 判断当前是否应展示 Chrome 商店评价邀请。
 * 规则：
 * 1. status !== 'done'
 * 2. 安装满 2 天：installedAt > 0 && (now - installedAt) >= 2 天
 * 3. now >= (snoozedUntil || 0)
 * 4. annotatedArticles >= 2 && (recordsCount >= 5 || exportsCount >= 1)
 */
export function shouldShowReviewPrompt(state, now = Date.now()) {
  if (!state || typeof state !== 'object') return false;
  if (state.status === 'done') return false;
  const current = Number.isFinite(now) ? now : Date.now();
  const installedAt = Number.isFinite(state.installedAt) && state.installedAt > 0 ? state.installedAt : 0;
  if (!installedAt || (current - installedAt) < MIN_INSTALL_AGE_MS) return false;
  const snoozedUntil = Number.isFinite(state.snoozedUntil) ? state.snoozedUntil : 0;
  if (current < snoozedUntil) return false;
  const exportsCount = nonNegInt(state.exportsCount);
  const annotatedArticles = nonNegInt(state.annotatedArticles);
  const recordsCount = nonNegInt(state.recordsCount);
  return annotatedArticles >= MIN_ANNOTATED_ARTICLES
    && (recordsCount >= MIN_RECORDS_COUNT || exportsCount >= 1);
}

/** 记录一次成功的导出动作（Markdown 导出、发送 Obsidian、阅读卡片复制/下载）。 */
export function recordExportMilestone(state = {}, now = Date.now()) {
  const current = Number.isFinite(now) ? now : Date.now();
  const base = normalizeReviewState(state);
  return {
    ...base,
    exportsCount: base.exportsCount + 1,
    updatedAt: current,
  };
}

/** 延后提醒指定天数（默认 14 天）；若已永久关闭则保持关闭不复活。 */
export function snoozeReviewPrompt(state = {}, now = Date.now(), days = 14) {
  const current = Number.isFinite(now) ? now : Date.now();
  const spanDays = Number.isFinite(days) && days > 0 ? days : 14;
  const base = normalizeReviewState(state);
  if (base.status === 'done') {
    return { ...base, updatedAt: current };
  }
  return {
    ...base,
    status: 'snoozed',
    snoozedUntil: current + spanDays * DAY_MS,
    updatedAt: current,
  };
}

/** 永久关闭提醒（用户点击「不再提示」或前往 Chrome 商店评价后调用）。 */
export function dismissReviewPrompt(state = {}, now = Date.now()) {
  const current = Number.isFinite(now) ? now : Date.now();
  const base = normalizeReviewState(state);
  return {
    ...base,
    status: 'done',
    snoozedUntil: 0,
    updatedAt: current,
  };
}
