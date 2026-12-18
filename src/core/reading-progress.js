// 文章阅读进度与回访提示状态机（纯函数，零外部依赖）。
// 仅保存滚动比例、时间戳与上次提示时间；不上传、不跨设备，按 LRU 上限裁剪。

export const REVISIT_MIN_GAP_MS = 6 * 60 * 60 * 1000;      // 距上次访问 >= 6 小时
export const REVISIT_COOLDOWN_MS = 24 * 60 * 60 * 1000;    // 每篇每天最多 1 次
export const MIN_SCROLL_RATIO = 0.08;                      // 几乎在顶部时不打扰
export const MIN_SCROLL_Y = 240;
export const MAX_PROGRESS_ENTRIES = 300;
export const PROGRESS_STORAGE_KEY = 'readingProgress';

export function normalizeProgressEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const ratio = Number(raw.lastScrollRatio);
  const y = Number(raw.lastScrollY);
  const visited = Number(raw.lastVisitedAt);
  const prompted = Number(raw.lastPromptedAt);
  return {
    lastScrollRatio: Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0,
    lastScrollY: Number.isFinite(y) && y > 0 ? Math.round(y) : 0,
    lastVisitedAt: Number.isFinite(visited) && visited > 0 ? Math.floor(visited) : 0,
    lastPromptedAt: Number.isFinite(prompted) && prompted > 0 ? Math.floor(prompted) : 0,
  };
}

/**
 * 判断重新打开文章时是否展示「上次读到这里 · N 条想法 · 回到上次位置」轻提示：
 * 1. 上次阅读确实往下滚动过（lastScrollRatio >= 0.08 或 lastScrollY >= 240）
 * 2. 距上次访问 >= 6 小时
 * 3. 距上次展示该提示 >= 24 小时（每篇每天最多一次）
 */
export function shouldShowRevisitBanner(rawEntry, { now = Date.now(), minGapMs = REVISIT_MIN_GAP_MS } = {}) {
  const entry = normalizeProgressEntry(rawEntry);
  if (!entry || !entry.lastVisitedAt) return false;
  if (entry.lastScrollRatio < MIN_SCROLL_RATIO && entry.lastScrollY < MIN_SCROLL_Y) return false;
  const current = Number.isFinite(now) ? now : Date.now();
  if ((current - entry.lastVisitedAt) < minGapMs) return false;
  if (entry.lastPromptedAt && (current - entry.lastPromptedAt) < REVISIT_COOLDOWN_MS) return false;
  return true;
}

/** 将进度字典按 lastVisitedAt 降序保留最近 max 条，防止本地存储无限增长。 */
export function pruneProgressMap(map, max = MAX_PROGRESS_ENTRIES) {
  const entries = Object.entries(map && typeof map === 'object' ? map : {})
    .map(([k, v]) => [k, normalizeProgressEntry(v)])
    .filter(([, v]) => v && v.lastVisitedAt > 0)
    .sort((a, b) => b[1].lastVisitedAt - a[1].lastVisitedAt)
    .slice(0, max);
  return Object.fromEntries(entries);
}
