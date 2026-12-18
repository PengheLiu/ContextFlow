import { byPosition } from './order.js';
import { t, tp } from './i18n.js';

export const RECORD_FILTERS = [
  ['all', '全部'], ['comments', '有想法'], ['explain', '解释'], ['translate', '翻译'],
];
export const recordKind = (event) => event.action === 'highlight' ? 'comments' : event.action;

// Only join identical, resolved selections. Repeated quotes at different offsets,
// overlapping selections and orphaned records must not silently become one source.
export function groupRecords(items, positionOf, isOrphan = () => false) {
  const groups = new Map();
  for (const item of byPosition(items.filter(e => !e.deletedAt), positionOf)) {
    const text = item.anchor?.exact || item.text || '';
    const position = positionOf(item.id);
    const located = !isOrphan(item.id) && Number.isFinite(position) && position < Number.MAX_SAFE_INTEGER;
    const key = located && item.anchor?.exact
      ? JSON.stringify([position, text]) : JSON.stringify(['single', item.id]);
    if (!groups.has(key)) groups.set(key, { key, text, items: [] });
    groups.get(key).items.push(item);
  }
  return [...groups.values()];
}

export function matchesRecord(item, filter, query, comment = '') {
  if (filter === 'comments') {
    if (recordKind(item) !== 'comments') return false;
    if (!String(comment || '').trim()) return false;
  } else if (filter !== 'all' && recordKind(item) !== filter) {
    return false;
  }
  const words = String(query || '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const haystack = [item.text, item.anchor?.exact, item.value, item.extra?.questionLabel, item.extra?.question,
    item.extra?.supplement, comment].filter(Boolean).join('\n').toLocaleLowerCase();
  return words.every(word => haystack.includes(word));
}

/**
 * 统一文章的「想法 / 高亮」计数口径（侧栏与阅读库共用，避免高亮+子批注被重复算作 2 条）。
 * - thoughts: 写有非空文字的批注高亮、带补充想法的解释、以及文章总笔记
 * - pureHighlights: 仅高亮未写批注的条数
 * - highlights: 全部高亮条数（含已写批注的）
 * - lookups: 解释 + 翻译条数
 * - units: 展示用逻辑单元总数（每条高亮连同其批注计为 1）
 */
export function summarizeArticleCounts(events, commentOf = null) {
  const live = (Array.isArray(events) ? events : []).filter((e) => e && !e.deletedAt);
  const commentByParent = new Map();
  for (const e of live) {
    if (e.action === 'comment' && e.parentId && String(e.value || '').trim()) {
      commentByParent.set(e.parentId, String(e.value).trim());
    }
  }
  let highlights = 0, thoughts = 0, pureHighlights = 0, lookups = 0, standaloneNotes = 0;
  for (const e of live) {
    if (e.action === 'highlight') {
      highlights++;
      const text = typeof commentOf === 'function' ? String(commentOf(e.id) || '').trim() : (commentByParent.get(e.id) || '');
      if (text) thoughts++;
      else pureHighlights++;
    } else if (e.action === 'explain' || e.action === 'translate') {
      lookups++;
      if (e.action === 'explain' && String(e.extra?.supplement || '').trim()) thoughts++;
    } else if (e.action === 'note' && String(e.value || '').trim()) {
      standaloneNotes++;
      thoughts++;
    }
  }
  const units = highlights + lookups + standaloneNotes;
  return { highlights, thoughts, pureHighlights, lookups, standaloneNotes, units };
}

/** 将统一计数格式化为自然中英文短语（英文自动用 Intl.PluralRules 处理单复数）。 */
export function formatArticleCounts(counts, { localOnly = false, emptyLocal = true } = {}) {
  const c = counts || { highlights: 0, thoughts: 0, pureHighlights: 0, lookups: 0, units: 0 };
  const parts = [];
  if (c.thoughts > 0) {
    parts.push(tp('cf_count_thought_one', 'cf_count_thought_other', '$1 条想法', c.thoughts));
  }
  if (c.pureHighlights > 0) {
    parts.push(tp('cf_count_highlight_one', 'cf_count_highlight_other', '$1 条高亮', c.pureHighlights));
  }
  if (!parts.length && c.units > 0) {
    parts.push(tp('cf_count_item_one', 'cf_count_item_other', '$1 条记录', c.units));
  }
  if (!parts.length) {
    if (localOnly && emptyLocal) return t('cf_stat_local_only', '仅本地');
    return t('cf_stat_empty', '暂无想法');
  }
  const core = parts.join(' · ');
  if (localOnly) return t('cf_stat_local_suffix', '$1 · 仅保存在本机', core);
  return core;
}
