import { groupRecords, matchesRecord, RECORD_FILTERS, recordKind } from '../core/reading-records.js';
import { displayQuestion } from '../core/markdown.js';
import { COLORS, DARK_COLORS } from '../core/highlight.js';
import { tetherColorFor } from './tether.js';
import { icon } from './icons.js';
import { RichComposer } from './rich-composer.js';
import { renderMarkdownInto } from './markdown-view.js';
import { T } from './theme.js';
import { t, tp } from '../core/i18n.js';

export const RECORD_CSS = `
  [hidden]{display:none!important}
  .record-controls{
    position:sticky;top:0;z-index:2;
    margin:0 -18px;padding:12px 18px 10px;
    background:${T.glassRaised};backdrop-filter:blur(16px) saturate(160%);-webkit-backdrop-filter:blur(16px) saturate(160%);
    border-bottom:1px solid ${T.lineSoft};
  }
  .record-search{
    width:100%;font:inherit;font-size:12.5px;padding:7px 10px;
    border:1px solid ${T.line};border-radius:8px;background:${T.paperRaised};color:${T.ink};
    transition:border-color .16s ${T.easeOut},box-shadow .16s ${T.easeOut};
  }
  .record-search::placeholder{color:${T.placeholder}}
  .record-search:hover{border-color:${T.lineStrong}}
  .record-search:focus{outline:none;border-color:${T.focusLine};box-shadow:0 0 0 3px ${T.focusRing}}
  .record-filters{display:flex;gap:4px;margin-top:8px;flex-wrap:wrap}
  .record-filters button{
    font-size:11.5px;font-weight:540;padding:3.5px 9px;border:1px solid transparent;border-radius:999px;
    color:${T.quote};font-variant-numeric:tabular-nums;
  }
  .record-filters button:hover{color:${T.ink};background:${T.hover}}
  .record-filters button[aria-pressed=true]{
    background:${T.accentWash};color:${T.accent};border-color:${T.accentSoft};font-weight:620;
  }
  .record-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
  .record-count{margin:0;color:${T.quote};font:500 11px/1.3 ${T.mono};font-variant-numeric:tabular-nums}
  .record-stepper{display:inline-flex;align-items:center;gap:3px;flex:none}
  .record-stepper[hidden]{display:none}
  .record-stepper button{
    display:inline-grid;place-items:center;width:23px;height:21px;padding:0;
    border:1px solid ${T.line};border-radius:6px;background:${T.paperRaised};
    color:${T.quote};font:600 11px/1 ${T.mono};
    box-shadow:inset 0 1px 0 ${T.specular};
  }
  .record-stepper button:hover:not(:disabled){color:${T.accent};border-color:${T.lineStrong};background:${T.sunkHover}}

  /* 空间记录卡：极简编辑排版（引文 + 想法 + 常显 ⋯ 菜单） */
  .record-groups{display:grid;gap:8px;padding-top:12px}
  .source-group{
    --group-accent:${T.accent};
    position:relative;padding:12px 14px;scroll-margin-top:134px;
    border:1px solid ${T.lineSoft};border-radius:12px;background:${T.paperRaised};
    box-shadow:inset 0 1px 0 ${T.specular},0 1px 2px rgba(20,20,19,.03);
    transition:border-color .18s ${T.easeOut},box-shadow .2s ${T.easeOut};
  }
  .source-group:hover{border-color:${T.line}}
  .source-group.in-view{
    border-color:${T.line};
    box-shadow:inset 2px 0 0 var(--group-accent,${T.accent}),inset 0 1px 0 ${T.specular},0 1px 2px rgba(20,20,19,.03);
  }
  .source-group.linked-hover{
    border-color:var(--group-accent,${T.accent});
    box-shadow:inset 2px 0 0 var(--group-accent,${T.accent}),0 6px 20px -10px rgba(20,20,19,.18),inset 0 1px 0 ${T.specular};
  }

  /* 区域 A：顶部右缘时间与悬停浮现的「原文 ↗」+ 同色细标尺引文 */
  .source-head{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-bottom:4px;min-height:20px}
  .source-group.compact-first .source-head{padding-right:28px}
  .source-time{font:500 11px/1.2 ${T.sans};color:${T.placeholder};font-variant-numeric:tabular-nums;margin-right:auto}
  .source-head button{
    font:500 11px/1.2 ${T.sans};color:${T.quote};padding:2px 6px;margin:-2px -6px -2px 0;border-radius:5px;
    opacity:0;transition:color .16s ${T.easeOut},background .16s ${T.easeOut},opacity .16s ${T.easeOut};
  }
  .source-group:hover .source-head button:not(:disabled),
  .source-group:focus-within .source-head button:not(:disabled),
  .source-group.linked-hover .source-head button:not(:disabled){opacity:1;color:${T.inkSoft}}
  .source-head button:hover:not(:disabled){opacity:1;color:${T.accent};background:${T.accentWash}}

  .source-group>.src{
    margin:0;padding:1px 0 1px 10px;border-left:2px solid var(--group-accent,${T.line});
    white-space:pre-wrap;font:13px/1.6 ${T.sans};color:${T.quote};
    transition:border-color .18s ${T.easeOut},color .16s ${T.easeOut};
  }
  .source-group>.src::before{content:none}
  .source-group:hover>.src,.source-group.linked-hover>.src{color:${T.inkSoft}}
  .source-group>.src.clamped{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .source-group>.src mark.cf-hit{
    background:${T.accentSoft};color:${T.ink};padding:0 2px;border-radius:3px;
  }
  .quote-toggle{font-size:11px;font-weight:540;color:${T.accent};padding:3px 0 0;margin:0}

  /* 区域 B：条目内容区 */
  .group-items{margin-top:6px}
  .source-group .item{
    position:relative;padding:0;border:0;background:transparent;
  }
  /* P2-3：首条批注卡的 ⋯ 绝对定位到卡片右上与时间同行，消除引文与想法之间多余空行 */
  .source-group .item.head-more{position:static}
  .source-group .item.head-more > .item-bar{
    position:absolute;top:9px;right:10px;min-height:0;gap:4px;
  }
  .source-group .item.head-more > .item-bar .item-head:empty{display:none}
  .source-group .item + .item{
    margin-top:10px;padding-top:10px;border-top:1px solid ${T.lineSoft};
  }
  .source-group .item::before{display:none}
  .source-group .item.hit{background:${T.accentWash};border-radius:8px;box-shadow:none;padding:8px}
  .source-group .item.editing{background:transparent;box-shadow:none}
  .source-group .item.linked-hover{background:transparent}

  /* 条目顶行：仅解释/翻译保留小标签；常显 24×24「⋯」菜单按钮（键盘可达） */
  .item-bar{
    display:flex;align-items:center;justify-content:space-between;gap:6px;
    min-height:24px;
  }
  .source-group .item-head{
    display:inline-flex;align-items:center;gap:6px;margin:0;
    font-size:11px;font-weight:600;letter-spacing:0;color:${T.quote};
  }
  .kind-pill{
    display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:5px;
    background:${T.sunk};border:1px solid ${T.lineSoft};
    font-size:10.5px;font-weight:600;line-height:1.4;color:${T.quote};
  }
  .item.k-explain .kind-pill{color:${T.accent};background:${T.accentWash};border-color:${T.accentSoft}}
  .item.k-translate .kind-pill{color:${T.blue};background:${T.blueSoft};border-color:transparent}
  .source-group .item-head .seq{font:500 11px/1.2 ${T.sans};color:${T.quote}}
  .source-group .item-head .seq:empty{display:none}
  .source-group .item.editing .item-head .seq{color:${T.accent}}

  .record-actions{
    position:relative;display:inline-flex;align-items:center;gap:4px;margin:0 -4px 0 auto;
  }
  .quick-cancel{
    padding:2px 7px;min-height:24px;font-size:11px;font-weight:560;color:${T.bad};
    border:1px solid ${T.badSoft};border-radius:6px;background:${T.badSoft};
  }
  .more-btn{
    width:24px;height:24px;min-width:24px;min-height:24px;padding:0;
    display:inline-grid;place-items:center;border-radius:6px;
    font:700 14px/1 ${T.sans};letter-spacing:.04em;color:${T.quote};
    transition:color .14s ${T.easeOut},background .14s ${T.easeOut};
  }
  .more-btn:hover,.more-btn[aria-expanded=true]{color:${T.ink};background:${T.hover}}
  .more-menu{
    position:absolute;right:0;top:calc(100% + 4px);z-index:12;min-width:168px;
    padding:5px;border:1px solid ${T.line};border-radius:10px;
    background:${T.paperRaised};box-shadow:${T.shadowFloat};
    display:grid;gap:2px;
  }
  .more-menu[hidden]{display:none}
  .more-menu button[role=menuitem]{
    width:100%;display:flex;align-items:center;gap:7px;padding:6px 9px;min-height:30px;
    border-radius:7px;font-size:12px;font-weight:520;color:${T.inkSoft};text-align:left;
  }
  .more-menu button[role=menuitem]:hover,.more-menu button[role=menuitem]:focus-visible{
    background:${T.hover};color:${T.ink};
  }
  .more-menu button[data-act=del]{color:${T.bad}}
  .more-menu button[data-act=del]:hover{background:${T.badSoft};color:${T.bad}}
  .more-menu button[data-act=cancel]{color:${T.bad}}
  .more-menu button[data-act=cancel]:hover{background:${T.badSoft};color:${T.bad}}
  .more-menu .ico{width:13px;height:13px}
  .menu-sep{height:1px;background:${T.lineSoft};margin:3px 4px}

  /* 菜单内 4 色块：24×24 触控区，视觉 12px 居中圆点 */
  .color-dots{display:flex;align-items:center;justify-content:space-around;gap:2px;padding:3px 4px}
  .color-dots[hidden]{display:none}
  .color-dots .cdot{
    position:relative;width:24px;height:24px;min-width:24px;min-height:24px;padding:0;
    border-radius:7px;display:grid;place-items:center;background:transparent;
  }
  .color-dots .cdot::after{
    content:'';width:12px;height:12px;border-radius:50%;
    border:1.5px solid rgba(20,20,19,.18);background:var(--dot-bg);
    transition:transform .24s ${T.spring},box-shadow .16s ${T.easeOut};
  }
  .color-dots .cdot:hover{background:${T.hover}}
  .color-dots .cdot:hover::after{transform:scale(1.18)}
  .color-dots .cdot[aria-pressed=true]::after{box-shadow:0 0 0 1.5px ${T.paperRaised},0 0 0 3px ${T.ink};transform:scale(1.04)}
${Object.entries(COLORS).map(([name, color]) => `  .color-dots .cdot[data-c="${name}"]{--dot-bg:${color}}`).join('\n')}
${Object.entries(DARK_COLORS).map(([name, color]) => `  :host([data-theme=dark]) .color-dots .cdot[data-c="${name}"]{--dot-bg:${color}}
  :host([data-theme=dark]) .color-dots .cdot[data-c="${name}"]::after{border-color:rgba(255,255,255,.22)}`).join('\n')}

  .add-thought-btn{
    display:inline-flex;align-items:center;gap:4px;margin-top:6px;padding:3px 7px;margin-left:-7px;
    border-radius:6px;font-size:12px;font-weight:500;color:${T.quote};background:transparent;
  }
  .add-thought-btn:hover{color:${T.accent};background:${T.accentWash}}

  /* 提问与运行态：克制黑墨与沉静状态条 */
  .source-group .q2{
    display:flex;align-items:baseline;gap:6px;margin-top:6px;
    font:600 13px/1.52 ${T.sans};color:${T.ink};overflow-wrap:anywhere;
  }
  .source-group .q2::before{
    content:attr(data-q-badge);flex:none;padding:0 4.5px;border-radius:4px;
    background:${T.sunk};border:1px solid ${T.lineSoft};
    font:600 11px/1.45 ${T.mono};color:${T.quote};
  }
  .source-group .st{
    display:flex;align-items:center;gap:7px;margin-top:8px;
    padding:6px 10px;border-radius:8px;background:${T.sunk};border:1px solid ${T.lineSoft};
    font-size:12px;line-height:1.45;color:${T.inkSoft};
  }
  .source-group .st.run::before{
    content:'';width:5.5px;height:5.5px;border-radius:50%;background:${T.accent};flex:none;
    animation:cfpulse 1.1s ease-in-out infinite;
  }
  .source-group .st.err{background:${T.badSoft};border-color:transparent;color:${T.bad}}

  .answer-preview{overflow-wrap:anywhere;margin-top:6px;font-size:13px;line-height:1.66;color:${T.inkSoft};max-height:10em;overflow:hidden;
    mask-image:linear-gradient(#000 calc(100% - 1.1em),transparent)}
  .source-group .ans{margin-top:6px;font-size:13px;line-height:1.68;color:${T.inkSoft}}
  .source-group .ans strong,.source-group .answer-preview strong{color:${T.ink}}
  .answer-details summary,.answer-history summary{cursor:pointer;font-size:11.5px;font-weight:560;color:${T.accent};padding:5px 0 2px;list-style-position:inside}
  .answer-details[open] summary{position:sticky;top:118px;background:${T.paperRaised};z-index:1}
  .answer-history{margin-top:8px;padding-top:6px;border-top:1px solid ${T.lineSoft}}
  .answer-history .revision{padding:7px 0;color:${T.quote};font-size:12px}
  .answer-history .revision time{display:block;margin-bottom:4px;font-family:${T.mono};font-size:11px}

  /* 区域 C：原生边注式编辑区 */
  .source-group .supplement{
    margin:6px -6px -2px;padding:4px 6px;border:1px solid transparent;border-radius:8px;
    background:transparent;
    transition:border-color .16s ${T.easeOut},background .16s ${T.easeOut},box-shadow .16s ${T.easeOut},opacity .16s ${T.easeOut};
  }
  .source-group .supplement:hover{background:${T.hover}}
  .source-group .item.is-running .supplement:not(.has-value):not(:focus-within){opacity:.58}
  .source-group .item.k-explain .supplement.has-value{
    margin:8px 0 0;padding:7px 10px;background:${T.paper};border-color:${T.lineSoft};
  }
  .source-group .supplement:focus-within{
    margin:7px 0 0;padding:7px 10px;opacity:1;
    background:${T.paper};border-color:${T.focusLine};box-shadow:0 0 0 2.5px ${T.focusRing};
  }
  .source-group .supplement-label{
    display:none;margin-bottom:3px;color:${T.quote};
    font:600 11px/1.2 ${T.sans};
  }
  .source-group .item.k-explain .supplement.has-value .supplement-label,
  .source-group .item.k-explain .supplement:focus-within .supplement-label{display:block}
  .source-group .cmt{margin-top:0}
  .source-group .rc-text{font-size:14px;line-height:1.65;color:${T.ink};min-height:22px;padding:0}
  .source-group .item.k-explain .supplement:not(.has-value):not(:focus-within) .rc-text{font-size:12px;color:${T.quote}}
  .source-group .rc-hint{display:none;margin-top:5px;font-size:11px}
  .source-group .rc:focus-within .rc-hint,.source-group .rc.drag .rc-hint,.source-group .rc.busy .rc-hint{display:flex}

  .undo-notice{
    padding:9px 16px;background:${T.accentWash};border-bottom:1px solid ${T.accentSoft};
    color:${T.inkSoft};display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;
  }
  .undo-notice button{color:${T.accent};font-weight:640;white-space:nowrap;padding:4px 9px;border-radius:7px}
  .undo-notice button:hover{background:${T.accentSoft}}
  .empty-steps{
    list-style:none;margin:14px 0 0;padding:12px 13px;width:100%;max-width:296px;
    display:grid;gap:9px;text-align:left;
    border:1px solid ${T.lineSoft};border-radius:12px;background:${T.paperRaised};
    box-shadow:inset 0 1px 0 ${T.specular};
  }
  .empty-steps li{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:1.52;color:${T.inkSoft}}
  .empty-steps .step-num{
    flex:none;font:650 11px/1.5 ${T.mono};letter-spacing:.04em;
    padding:0 5px;border-radius:5px;background:${T.accentWash};color:${T.accent};border:1px solid ${T.accentSoft};
  }
  @media(hover:none){.source-head button{opacity:1}}
  @media(prefers-reduced-motion:reduce){.pane.on,.st .dot2,.st.run::before,.brief.run .dot2,.badge.busy::after,.source-group,.color-dots .cdot::after{animation:none!important;transition:none!important}}
`;

const labels = () => ({
  comments: t('record_filter_comments', '有想法'),
  explain: t('record_filter_explain', '解释'),
  translate: t('record_filter_translate', '翻译'),
});
const colorNames = () => ({
  yellow: t('cf_color_yellow', '黄色'),
  green: t('cf_color_green', '绿色'),
  blue: t('cf_color_blue', '蓝色'),
  pink: t('cf_color_pink', '粉色'),
});
const filterLabel = (key, fallback) => t(`record_filter_${key}`, fallback);
const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const userLocale = () => (typeof globalThis.navigator?.language === 'string' && globalThis.navigator.language) || undefined;
const time = value => new Date(value || Date.now()).toLocaleString(userLocale(), { hour12: false });

export function formatRelativeTime(timestamp, now = Date.now()) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return t('cf_time_just_now', '刚刚');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return tp('cf_time_minutes_ago_one', 'cf_time_minutes_ago', '$1 分钟前', diffMin);
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return tp('cf_time_hours_ago_one', 'cf_time_hours_ago', '$1 小时前', diffHour);
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return tp('cf_time_days_ago_one', 'cf_time_days_ago', '$1 天前', diffDay);
  try { return new Date(timestamp).toLocaleDateString(userLocale()); }
  catch { return new Date(timestamp).toISOString().slice(0, 10); }
}

function renderHighlightedQuote(el, text, query) {
  const raw = String(text ?? '');
  const terms = [...new Set(String(query || '').trim().split(/\s+/).filter(Boolean))].sort((a, b) => b.length - a.length);
  const sig = `${raw}\u0000${terms.join('\u0001')}`;
  if (el._quoteSig === sig) return;
  el._quoteSig = sig;
  if (!terms.length) { el.textContent = raw; return; }
  const re = new RegExp(terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
  const frag = document.createDocumentFragment();
  let last = 0, m;
  while ((m = re.exec(raw)) !== null) {
    if (!m[0]) { re.lastIndex++; continue; }
    if (m.index > last) frag.append(document.createTextNode(raw.slice(last, m.index)));
    const mark = document.createElement('mark'); mark.className = 'cf-hit'; mark.textContent = m[0];
    frag.append(mark); last = m.index + m[0].length;
  }
  if (last < raw.length) frag.append(document.createTextNode(raw.slice(last)));
  el.replaceChildren(frag);
}

// Clone a bounded semantic excerpt, keeping formulas atomic. textContent would
// expose the hidden TeX annotation and flatten fractions back into plain text.
function answerPreview(target, answer) {
  target.replaceChildren(); target.classList.add('md');
  const budget = { chars: 280, nodes: 80 };
  const clone = node => {
    if (budget.chars <= 0 || budget.nodes-- <= 0) return null;
    if (node.nodeType === 3) {
      const value = node.textContent.slice(0, budget.chars); budget.chars -= value.length;
      return document.createTextNode(value);
    }
    if (node.nodeType !== 1 || node.matches('.md-footnotes')) return null;
    if (node.matches('.md-math')) {
      budget.chars -= Math.min(80, node.querySelector('annotation')?.textContent.length || node.textContent.length);
      const math = node.cloneNode(true); math.removeAttribute('tabindex'); return math;
    }
    const copy = node.cloneNode(false); copy.removeAttribute('id');
    if (copy.matches('a,button,[tabindex]')) copy.tabIndex = -1;
    if (copy.matches('button')) copy.disabled = true;
    for (const child of node.childNodes) { const part = clone(child); if (part) copy.append(part); }
    return copy;
  };
  for (const child of [...answer.children].slice(0, 3)) { const part = clone(child); if (part) target.append(part); }
}

// Keyed views are deliberately retained across polling, filters and tab switches.
// Updating one job must not replace another record's textarea, selection or paste.
export class RecordList {
  constructor(panel, mount) {
    this.p = panel; this.h = panel.h; this.mount = mount;
    this.filter = 'all'; this.query = ''; this.groups = new Map(); this.views = new Map();
    this.inViewIds = new Set(); this.hoveredId = null; this.groupIds = new Map();
    this.openMenuView = null;
    mount.innerHTML = `<div class="record-controls"><input class="record-search" type="search" aria-label="${t('cf_record_search_aria', '搜索当前文章的阅读记录')}" placeholder="${t('record_search_placeholder', '搜索原文、回答或自己的想法…')}"><div class="record-filters" role="group" aria-label="${t('cf_record_filter_aria', '筛选记录类型')}">${RECORD_FILTERS.map(([key, label]) => `<button type="button" data-filter="${key}" aria-pressed="${key === 'all'}">${filterLabel(key, label)} <span></span></button>`).join('')}</div><div class="record-meta"><p class="record-count" role="status" aria-live="polite"></p><div class="record-stepper" hidden><button type="button" data-step="-1" title="${t('cf_step_prev_title', '上一条批注 (Alt+[)')}" aria-label="${t('cf_step_prev_aria', '上一条批注')}">↑</button><button type="button" data-step="1" title="${t('cf_step_next_title', '下一条批注 (Alt+])')}" aria-label="${t('cf_step_next_aria', '下一条批注')}">↓</button></div></div></div><div class="record-groups"></div><div class="empty"><span class="empty-icon">${icon('comment')}</span><strong></strong><ol class="empty-steps" aria-label="${t('cf_quick_start_aria', '快速开始')}"><li><span class="step-num">01</span><span>${t('cf_empty_step_1', '拖选网页里的任意句子，点「批注」或选一种颜色高亮')}</span></li><li><span class="step-num">02</span><span>${t('cf_empty_step_2', '写下的想法会按原文顺序出现在这里，随时可以回看')}</span></li><li><span class="step-num">03</span><span>${t('cf_empty_step_3', '点底部「下载」「Obsidian」或连接桌面端「同步」（支持 Obsidian / 思源笔记 / Markdown）')}</span></li></ol><span class="empty-hint"></span></div>`;
    this.list = mount.querySelector('.record-groups');
    this.empty = mount.querySelector('.empty');
    this.search = mount.querySelector('input');
    this.stepper = mount.querySelector('.record-stepper');
    this.search.oninput = () => { this.query = this.search.value; this.render(); };
    for (const button of mount.querySelectorAll('[data-filter]')) button.onclick = () => this.select(button.dataset.filter);
    for (const button of mount.querySelectorAll('[data-step]')) {
      button.onclick = () => this.h.onStepRecord?.(Number(button.dataset.step));
    }
    this.p.sh.addEventListener('click', (e) => {
      if (this.openMenuView && !this.openMenuView.el.querySelector('.record-actions')?.contains(e.target)) {
        this.closeMenu();
      }
    });
  }
  closeMenu(restoreFocus = false) {
    if (!this.openMenuView) return;
    const { menu, moreBtn } = this.openMenuView;
    if (menu) menu.hidden = true;
    if (moreBtn) {
      moreBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) moreBtn.focus({ preventScroll: true });
    }
    this.openMenuView = null;
  }
  toggleMenu(view) {
    if (this.openMenuView === view) { this.closeMenu(); return; }
    this.closeMenu();
    view.menu.hidden = false;
    view.moreBtn.setAttribute('aria-expanded', 'true');
    this.openMenuView = view;
  }
  openComposer(id) {
    const view = this.views.get(id);
    if (!view || view.kind !== 'comments') return null;
    if (!view.composer) this.mountCommentComposer(view, view.item, this.h.commentOf?.(id) || '');
    return view.composer;
  }
  syncCommentDraft(id, value) {
    const view = this.views.get(id);
    if (!view || view.kind !== 'comments') return;
    const text = String(value ?? '');
    if (!view.composer && text.trim()) this.mountCommentComposer(view, view.item, text);
    else view.composer?.setValue(text);
  }
  mountCommentComposer(view, item, initialValue = '') {
    if (view.composer) return view.composer;
    const suppBox = view.el.querySelector('.supplement');
    const ghost = view.el.querySelector('.add-thought-btn');
    if (ghost) ghost.hidden = true;
    suppBox.hidden = false;
    const syncSuppState = (v) => suppBox.classList.toggle('has-value', !!String(v || '').trim());
    syncSuppState(initialValue);
    const composer = new RichComposer(view.el.querySelector('.cmt'), {
      value: initialValue,
      placeholder: t('comment_placeholder', '写下你的想法…'),
      onInput: value => {
        syncSuppState(value);
        return this.h.onCommentInput?.(item.id, value);
      },
      onCommit: value => {
        syncSuppState(value);
        return this.h.onCommentChange?.(item.id, value);
      },
      onAsset: file => this.h.onAsset?.(file),
      resolveAsset: id => this.h.resolveAsset?.(id),
    });
    view.composer = composer;
    this.p.composers.set(item.id, composer);
    return composer;
  }
  select(filter = 'all') { this.filter = filter; this.render(); }
  reveal(id) {
    this.filter = 'all'; this.query = ''; this.search.value = ''; this.render();
    return this.views.get(id)?.el;
  }
  /** 返回某条记录所属空间卡片在视口中的矩形，用于将虚线末端精准铆接在卡片左缘 */
  rectOf(id) {
    const view = this.views.get(id);
    if (!view || view.el.hidden) return null;
    const host = view.el.closest('.source-group') || view.el;
    if (host.hidden) return null;
    const r = host.getBoundingClientRect?.();
    return r && (r.width || r.height) ? r : view.el.getBoundingClientRect?.() || null;
  }
  setViewportActive(ids) {
    this.inViewIds = ids instanceof Set ? ids : new Set(ids || []);
    for (const [key, shell] of this.groups) {
      const memberIds = this.groupIds.get(key) || [];
      const active = memberIds.some(id => this.inViewIds.has(id));
      shell.classList.toggle('in-view', active);
    }
  }
  setLinkedHover(id) {
    this.hoveredId = id || null;
    for (const [vid, view] of this.views) {
      view.el.classList.toggle('linked-hover', !!this.hoveredId && vid === this.hoveredId);
    }
    for (const [key, shell] of this.groups) {
      const memberIds = this.groupIds.get(key) || [];
      shell.classList.toggle('linked-hover', !!this.hoveredId && memberIds.includes(this.hoveredId));
    }
  }
  render() {
    const items = [...this.h.getItems().map(item => ({ action: 'highlight', ...item })),
      ...this.h.getLookups('explain').map(item => ({ action: 'explain', ...item })),
      ...this.h.getLookups('translate').map(item => ({ action: 'translate', ...item }))];
    const groups = groupRecords(items, this.h.positionOf, this.h.isOrphan);
    const live = new Set(items.map(item => item.id));
    for (const [id, view] of this.views) if (!live.has(id)) {
      // A removed editor's delayed debounce must not recreate a deleted comment.
      clearTimeout(view.composer?.saveTimer); view.el.remove(); this.views.delete(id);
      this.p.composers.delete(id); this.p.lookupComposers.delete(id);
    }
    const keepGroups = new Set(); let visible = 0, locatedTotal = 0, cursor = this.list.firstElementChild;
    for (const [index, group] of groups.entries()) {
      keepGroups.add(group.key);
      let shell = this.groups.get(group.key);
      if (!shell) {
        shell = document.createElement('section'); shell.className = 'source-group';
        shell.innerHTML = `<div class="source-head"><time class="source-time"></time><button type="button"></button></div><div class="src clamped" tabindex="0" role="button" aria-label="${t('cf_jump_source_aria', '回到这条记录的原文位置')}"></div><button class="quote-toggle" type="button" hidden>${t('cf_expand_quote', '展开引文')}</button><div class="group-items"></div>`;
        this.groups.set(group.key, shell);
        const quote = shell.querySelector('.src'), toggle = shell.querySelector('.quote-toggle');
        toggle.onclick = () => { const collapsed = quote.classList.toggle('clamped'); toggle.textContent = collapsed ? t('cf_expand_quote', '展开引文') : t('cf_collapse_quote', '收起引文'); toggle.setAttribute('aria-expanded', String(!collapsed)); };
        shell.addEventListener('mouseenter', () => {
          const anchorId = shell.dataset.anchorId;
          if (anchorId) this.h.onRecordHover?.(anchorId, true);
        });
        shell.addEventListener('mouseleave', () => {
          this.h.onRecordHover?.(null, false);
        });
      }
      if (cursor !== shell) this.list.insertBefore(shell, cursor); else cursor = cursor.nextElementSibling;
      shell.setAttribute('aria-label', t('cf_record_card_aria', '第 $1 条记录', index + 1));
      const latestAt = Math.max(0, ...group.items.map(it => it.updatedAt || it.createdAt || 0));
      const timeEl = shell.querySelector('.source-time');
      if (timeEl) {
        timeEl.textContent = latestAt ? formatRelativeTime(latestAt) : '';
        timeEl.title = latestAt ? time(latestAt) : '';
      }
      const located = group.items.find(item => !this.h.isOrphan(item.id));
      shell.dataset.anchorId = located ? located.id : '';
      this.groupIds.set(group.key, group.items.map(item => item.id));
      if (located) locatedTotal++;
      const locate = () => { if (located) this.h.onLocate?.(located.id); };
      const jump = shell.querySelector('.source-head button');
      jump.textContent = located ? t('record_jump_source', '原文 ↗') : t('record_unlocated', '未定位'); jump.disabled = !located; jump.onclick = locate;
      const quote = shell.querySelector('.src');
      renderHighlightedQuote(quote, group.text, this.query);
      quote.onclick = locate; quote.tabIndex = located ? 0 : -1;
      quote.setAttribute('aria-disabled', String(!located));
      quote.onkeydown = e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); locate(); } };
      shell.querySelector('.quote-toggle').hidden = group.text.length < 120;
      let groupVisible = false, firstVisibleView = null, child = shell.querySelector('.group-items').firstElementChild;
      for (const item of group.items) {
        let view = this.views.get(item.id);
        if (!view) { view = this.create(item); this.views.set(item.id, view); }
        if (child !== view.el) shell.querySelector('.group-items').insertBefore(view.el, child); else child = child.nextElementSibling;
        this.update(view, item);
        const match = matchesRecord(item, this.filter, this.query, this.h.commentOf?.(item.id));
        view.el.hidden = !match;
        view.el.classList.remove('head-more');
        if (match) {
          visible++; groupVisible = true;
          if (!firstVisibleView) firstVisibleView = view;
        }
      }
      const compactFirst = !!firstVisibleView
        && firstVisibleView.kind === 'comments'
        && !firstVisibleView.el.classList.contains('editing')
        && firstVisibleView.el.dataset.orphan !== 'true';
      shell.classList.toggle('compact-first', compactFirst);
      if (compactFirst) firstVisibleView.el.classList.add('head-more');
      const primary = group.items[0];
      const primaryKind = primary ? recordKind(primary) : 'explain';
      const groupAccent = primaryKind === 'translate'
        ? T.blue
        : primaryKind === 'comments'
          ? tetherColorFor(primary.color || 'yellow')
          : T.accent;
      shell.style.setProperty('--group-accent', groupAccent);
      shell.hidden = !groupVisible;
      shell.classList.toggle('in-view', group.items.some(item => this.inViewIds.has(item.id)));
      shell.classList.toggle('linked-hover', !!this.hoveredId && group.items.some(item => item.id === this.hoveredId));
    }
    for (const [key, shell] of this.groups) if (!keepGroups.has(key)) { shell.remove(); this.groups.delete(key); this.groupIds.delete(key); }
    for (const button of this.mount.querySelectorAll('[data-filter]')) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === this.filter));
      button.querySelector('span').textContent = items.filter(it => matchesRecord(it, button.dataset.filter, this.query, this.h.commentOf?.(it.id))).length;
    }
    const count = this.query || this.filter !== 'all'
      ? tp('cf_record_count_filtered_one', 'cf_record_count_filtered', '$1 条记录 / 共 $2 条', visible, items.length)
      : tp('cf_record_count_one', 'cf_record_count', '$1 条记录 · 按原文顺序', visible);
    const counter = this.mount.querySelector('.record-count'); if (counter.textContent !== count) counter.textContent = count;
    if (this.stepper) this.stepper.hidden = locatedTotal < 2 || !this.h.onStepRecord;
    this.empty.hidden = visible > 0;
    this.empty.querySelector('strong').textContent = items.length
      ? t('onboarding_no_match_title', '没有匹配的记录')
      : t('cf_empty_title', '选中左侧任意一句话，点「批注」写下想法');
    const stepsEl = this.empty.querySelector('.empty-steps');
    const hintEl = this.empty.querySelector('.empty-hint');
    if (stepsEl) stepsEl.hidden = items.length > 0;
    if (hintEl) {
      hintEl.hidden = items.length === 0;
      hintEl.textContent = items.length ? t('onboarding_no_match_hint', '试试其他关键词，或切换到「全部」。') : '';
    }
  }
  create(item) {
    const kind = recordKind(item), el = document.createElement('article');
    el.className = `item ${kind === 'comments' ? 'comment' : `k-${kind}`}`; el.dataset.id = item.id;
    const cNames = colorNames();
    const colorDots = kind === 'comments'
      ? `<div class="color-dots" role="group" aria-label="${t('cf_switch_color', '切换高亮颜色')}">${Object.keys(COLORS).map(c => `<button class="cdot" type="button" data-c="${c}" title="${t('cf_color_option', '切换为$1高亮', cNames[c] || c)}" aria-label="${t('cf_color_option', '切换为$1高亮', cNames[c] || c)}" aria-pressed="false"></button>`).join('')}</div><div class="menu-sep" data-color-sep></div>`
      : '';
    const kindLabels = labels();
    const kindBadge = kind === 'comments' ? '' : `<span class="kind-pill">${kindLabels[kind]}</span>`;
    const askBtn = kind === 'comments' ? `<button role="menuitem" data-act="ask" type="button" hidden>${t('cf_menu_explain', '解释这段')}</button>` : '';
    const openLabel = kind === 'comments'
      ? t('cf_menu_edit_inline', '在原文中编辑')
      : kind === 'explain' ? t('cf_menu_open_explain', '在原文中查看并追问') : t('cf_menu_open_inline', '在原文中查看');
    el.innerHTML = `<div class="item-bar"><div class="item-head">${kindBadge}<span class="seq"></span></div><div class="record-actions"><button class="quick-cancel" data-act="quick-cancel" type="button" hidden>${t('record_cancel', '取消')}</button><button class="more-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="${t('cf_more_actions', '更多操作')}" title="${t('cf_more_actions', '更多操作')}">⋯</button><div class="more-menu" role="menu" hidden>${colorDots}<button role="menuitem" data-act="open" type="button">${openLabel}</button>${askBtn}<button role="menuitem" data-act="card" type="button" hidden>${t('btn_quote_card_title', '生成分享卡片')}</button><button role="menuitem" data-act="copy" type="button" hidden>${t('cf_menu_copy_answer', '复制回答')}</button><button role="menuitem" data-act="retry" type="button" hidden>${t('record_retry', '重试')}</button><button role="menuitem" data-act="cancel" type="button" hidden>${t('record_cancel', '取消')}</button><div class="menu-sep"></div><button role="menuitem" data-act="del" type="button">${icon('trash')}<span>${t('record_delete', '删除')}</span></button></div></div></div><div class="q2" data-q-badge="${t('cf_question_badge', '问')}" hidden></div><div class="st" hidden><span class="status-text"></span></div><div class="answer-preview" hidden></div><details class="answer-details"><summary aria-label="${t('cf_toggle_answer_aria', '展开或收起回答')}">${t('cf_expand_answer', '展开完整回答')}</summary><div class="ans"></div></details><details class="answer-history" hidden><summary>${t('cf_prev_answers', '之前的答案')}</summary><div></div></details>${kind === 'comments' ? `<button type="button" class="add-thought-btn" hidden>${t('cf_add_thought', '+ 写下想法')}</button>` : ''}<div class="supplement"><div class="supplement-label">${kind === 'comments' ? t('qc_note_kicker', '我的批注') : t('cf_popover_supplement', '我的补充')}</div><div class="cmt supp-editor"></div></div>`;
    const moreBtn = el.querySelector('.more-btn');
    const menu = el.querySelector('.more-menu');
    const view = { el, kind, item, value: Symbol('initial'), moreBtn, menu };
    moreBtn.onclick = (e) => { e.stopPropagation(); this.toggleMenu(view); };
    moreBtn.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (menu.hidden) this.toggleMenu(view);
        const focusables = [...menu.querySelectorAll('button:not([hidden]):not(:disabled)')];
        focusables[0]?.focus();
      }
    };
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeMenu(true); return; }
      if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
      const focusables = [...menu.querySelectorAll('button:not([hidden]):not(:disabled)')];
      if (!focusables.length) return;
      e.preventDefault();
      const idx = focusables.indexOf(this.p.sh.activeElement);
      const next = e.key === 'ArrowDown' ? (idx + 1) % focusables.length : (idx - 1 + focusables.length) % focusables.length;
      focusables[next]?.focus();
    });
    const details = el.querySelector('.answer-details');
    details.ontoggle = () => { el.querySelector('.answer-preview').hidden = !view.long || details.open; details.querySelector('summary').textContent = details.open ? t('cf_collapse_answer', '收起回答') : t('cf_expand_answer', '展开完整回答'); };
    const act = (name, callback) => {
      const btn = el.querySelector(`[data-act=${name}]`);
      if (btn) btn.onclick = this.p.guard(() => { this.closeMenu(); return callback(view.item); });
    };
    const open = el.querySelector('[data-act=open]');
    open.setAttribute('aria-label', openLabel);
    open.title = openLabel;
    const copy = el.querySelector('[data-act=copy]'); copy.setAttribute('aria-label', t('cf_menu_copy_answer', '复制回答'));
    const remove = el.querySelector('[data-act=del]'); remove.title = t('cf_delete_undoable', '删除记录，可撤销');
    act('open', it => this.h.onOpenRecord?.(it.id));
    act('ask', it => this.h.onAskHighlight?.(it.id));
    act('card', it => this.h.onShareCard?.(it.id));
    act('copy', async it => { await this.h.onCopyAnswer?.(it.value || ''); this.p.showToast?.(t('cf_toast_answer_copied', '回答已复制')) || this.p.syncMsg('回答已复制', 'ok'); });
    act('retry', it => this.h.onRetryLookup?.(it.id));
    act('cancel', it => this.h.onCancelLookup?.(it.id));
    act('quick-cancel', it => this.h.onCancelLookup?.(it.id));
    act('del', it => kind === 'comments' ? this.h.onDelete(it.id) : this.h.onDeleteLookup(it.id));
    for (const dot of el.querySelectorAll('.cdot')) {
      dot.onclick = this.p.guard(() => { this.closeMenu(); return this.h.onRecolorHighlight?.(view.item.id, dot.dataset.c); });
    }
    el.addEventListener('mouseenter', () => {
      if (!this.h.isOrphan(view.item.id)) this.h.onRecordHover?.(view.item.id, true);
    });
    const suppBox = el.querySelector('.supplement');
    if (kind === 'comments') {
      const initVal = this.h.commentOf?.(item.id) || '';
      const ghost = el.querySelector('.add-thought-btn');
      ghost.onclick = () => {
        const composer = this.mountCommentComposer(view, view.item, this.h.commentOf?.(view.item.id) || '');
        composer.focus();
      };
      if (String(initVal).trim()) {
        this.mountCommentComposer(view, item, initVal);
      } else {
        suppBox.hidden = true;
        ghost.hidden = false;
      }
    } else if (kind === 'explain') {
      const syncSuppState = (v) => suppBox.classList.toggle('has-value', !!String(v || '').trim());
      const initVal = this.h.getLookupSupplement?.(item.id) || '';
      syncSuppState(initVal);
      const composer = new RichComposer(el.querySelector('.cmt'), {
        value: initVal,
        placeholder: t('cf_supplement_placeholder', '补充想法…'),
        onInput: value => {
          syncSuppState(value);
          return this.h.onLookupSupplementInput?.(item.id, value);
        },
        onCommit: value => {
          syncSuppState(value);
          return this.h.onLookupSupplementChange?.(item.id, value);
        },
        onAsset: file => this.h.onAsset?.(file), resolveAsset: id => this.h.resolveAsset?.(id),
      });
      view.composer = composer;
      this.p.lookupComposers.set(item.id, composer);
    } else {
      suppBox.hidden = true;
    }
    return view;
  }
  update(view, item) {
    const { el, kind } = view; view.item = item;
    el.style.setProperty('--mark', kind === 'comments' ? tetherColorFor(item.color || 'yellow') : kind === 'translate' ? T.blue : T.accent);
    const orphan = this.h.isOrphan(item.id); el.dataset.orphan = String(orphan);
    const editing = kind === 'comments' && this.h.isCommentEditing?.(item.id);
    el.classList.toggle('editing', !!editing);
    el.classList.toggle('linked-hover', !!this.hoveredId && this.hoveredId === item.id);
    if (kind === 'comments') {
      const dots = el.querySelector('.color-dots');
      const colorSep = el.querySelector('[data-color-sep]');
      if (dots) {
        dots.hidden = !this.h.onRecolorHighlight;
        if (colorSep) colorSep.hidden = dots.hidden;
        const activeColor = item.color || 'yellow';
        for (const dot of dots.querySelectorAll('.cdot')) {
          dot.setAttribute('aria-pressed', String(dot.dataset.c === activeColor));
        }
      }
      const ask = el.querySelector('[data-act=ask]');
      if (ask) ask.hidden = orphan || !this.h.onAskHighlight;
      const curComment = this.h.commentOf?.(item.id) || '';
      if (!view.composer && String(curComment).trim()) {
        this.mountCommentComposer(view, item, curComment);
      }
    }
    const cardBtn = el.querySelector('[data-act=card]');
    if (cardBtn) cardBtn.hidden = !this.h.onShareCard;
    const state = el.querySelector('.seq'); state.textContent = editing ? t('cf_editing_state', '编辑中') : orphan ? t('record_unlocated', '未定位') : '';
    const qText = displayQuestion(item.extra);
    const question = el.querySelector('.q2'); question.hidden = !qText; question.textContent = qText;
    const running = item.extra?.status === 'running';
    const error = ['error', 'deferred'].includes(item.extra?.status);
    const canceled = item.extra?.status === 'canceled';
    el.classList.toggle('is-running', running);
    const status = el.querySelector('.st'); status.hidden = !(running || error || canceled);
    status.className = `st${running ? ' run' : error ? ' err' : ''}`;
    const msg = running
      ? (item.extra?.progress || t('cf_generating', '正在生成…'))
      : canceled
        ? t('cf_canceled_retry', '已取消，可重新生成')
        : (item.extra?.error || t('cf_generate_failed_retry', '暂时无法生成，请重试'));
    if (status.firstElementChild.textContent !== msg) status.firstElementChild.textContent = msg;
    const quickCancel = el.querySelector('[data-act=quick-cancel]');
    if (quickCancel) quickCancel.hidden = !(running && kind === 'explain');
    for (const action of ['copy', 'retry', 'cancel']) {
      const button = el.querySelector(`[data-act=${action}]`);
      button.hidden = kind === 'comments' || (action === 'cancel' ? !running || kind !== 'explain' : action === 'copy' ? !item.value : running);
    }
    if (view.value !== item.value) {
      view.value = item.value;
      view.long = String(item.value || '').length > 500 || String(item.value || '').split('\n').length > 10;
      const details = el.querySelector('.answer-details');
      details.hidden = !item.value; details.querySelector('summary').hidden = !view.long;
      details.open = !view.long;
      const answer = el.querySelector('.ans'); renderMarkdownInto(answer, item.value || '');
      const preview = el.querySelector('.answer-preview'); preview.hidden = !view.long;
      if (view.long) answerPreview(preview, answer); else preview.replaceChildren();
    }
    const history = item.extra?.history || [];
    const historyKey = JSON.stringify(history);
    if (view.history !== historyKey) {
      view.history = historyKey; const box = el.querySelector('.answer-history'); box.hidden = !history.length;
      const list = box.querySelector('div'); list.replaceChildren();
      for (const revision of [...history].reverse()) {
        const section = document.createElement('div'); section.className = 'revision';
        section.innerHTML = `<time>${safe(time(revision.at))}</time><div></div>`;
        renderMarkdownInto(section.lastElementChild, revision.value || ''); list.append(section);
      }
    }
    if (view.composer && !view.composer.blocks.some(block => block.pending)) {
      const value = kind === 'comments' ? this.h.commentOf(item.id) : this.h.getLookupSupplement?.(item.id);
      el.querySelector('.supplement')?.classList.toggle('has-value', !!String(value || '').trim());
      // Mirrored local drafts are already reflected by onInput. A stale sync must
      // not replace the focused editor before its debounced commit completes.
      if (!view.composer.mount.contains(this.p.sh.activeElement)) view.composer.setValue(value || '');
    }
  }
}
