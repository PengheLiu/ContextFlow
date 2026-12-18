import { groupRecords, matchesRecord, RECORD_FILTERS, recordKind } from '../core/reading-records.js';
import { COLORS, DARK_COLORS } from '../core/highlight.js';
import { tetherColorFor } from './tether.js';
import { icon } from './icons.js';
import { RichComposer } from './rich-composer.js';
import { renderMarkdownInto } from './markdown-view.js';
import { T } from './theme.js';
import { t } from '../core/i18n.js';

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

  /* 空间记录卡：单层卡片、两段式编辑排版（上下文引文 + 记录主体）、渐进显隐操作 */
  .record-groups{display:grid;gap:10px;padding-top:12px}
  .source-group{
    --group-accent:${T.accent};
    position:relative;padding:12px 14px;scroll-margin-top:134px;
    border:1px solid ${T.lineSoft};border-radius:12px;background:${T.paperRaised};
    box-shadow:inset 0 1px 0 ${T.specular},0 1px 2px rgba(20,20,19,.03);
    transition:border-color .18s ${T.easeOut},box-shadow .2s ${T.easeOut};
  }
  .source-group:hover{border-color:${T.line}}
  .source-group.in-view{border-color:${T.line}}
  .source-group.linked-hover{
    border-color:var(--group-accent,${T.accent});
    box-shadow:0 6px 20px -10px rgba(20,20,19,.18),inset 0 1px 0 ${T.specular};
  }

  /* 区域 A：轻盈元信息 + 同色细标尺引文 */
  .source-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}
  .source-id-wrap{display:inline-flex;align-items:center;gap:6px;min-width:0}
  .source-num{
    font:600 10.5px/1.2 ${T.mono};font-variant-numeric:tabular-nums;letter-spacing:.04em;
    color:${T.placeholder};
  }
  .in-view-pill{
    display:none;align-items:center;gap:4px;padding:0;
    color:${T.accent};opacity:.78;
    font:540 10px/1.2 ${T.sans};letter-spacing:.01em;
  }
  .in-view-pill::before{content:'·';font:700 11px/1 ${T.mono};opacity:.7}
  .source-group.in-view .in-view-pill{display:inline-flex}
  .source-head button{
    font:500 11px/1.2 ${T.sans};color:${T.quote};padding:2px 5px;margin:-2px -5px -2px 0;border-radius:5px;
    opacity:.48;transition:color .16s ${T.easeOut},background .16s ${T.easeOut},opacity .16s ${T.easeOut};
  }
  .source-group:hover .source-head button:not(:disabled),.source-group.linked-hover .source-head button:not(:disabled){opacity:1;color:${T.inkSoft}}
  .source-head button:hover:not(:disabled){opacity:1;color:${T.accent};background:${T.accentWash}}

  .source-group>.src{
    margin:0;padding:1px 0 1px 10px;border-left:2px solid var(--group-accent,${T.line});
    white-space:pre-wrap;font:12px/1.56 ${T.sans};color:${T.quote};
    transition:border-color .18s ${T.easeOut},color .16s ${T.easeOut};
  }
  .source-group>.src::before{content:none}
  .source-group:hover>.src,.source-group.linked-hover>.src{color:${T.inkSoft}}
  .source-group>.src.clamped{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .source-group>.src mark.cf-hit{
    background:${T.accentSoft};color:${T.ink};padding:0 2px;border-radius:3px;
  }
  .quote-toggle{font-size:11px;font-weight:540;color:${T.accent};padding:3px 0 0;margin:0}

  /* 区域 B：条目内容区 —— 首条不加多余横线，仅同引文多条记录之间轻分隔 */
  .group-items{margin-top:9px}
  .source-group .item{
    padding:0;border:0;background:transparent;
  }
  .source-group .item + .item{
    margin-top:11px;padding-top:11px;border-top:1px solid ${T.lineSoft};
  }
  .source-group .item::before{display:none}
  .source-group .item.hit{background:${T.accentWash};border-radius:8px;box-shadow:none;padding:8px}
  .source-group .item.editing{background:transparent;box-shadow:none}
  .source-group .item.linked-hover{background:transparent}

  /* 单行操作栏：常态清净，悬停/聚焦/运行态即时浮现 */
  .item-bar{
    display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;
    min-height:22px;
  }
  .source-group .item-head{
    display:inline-flex;align-items:center;gap:6px;margin:0;
    font-size:11px;font-weight:600;letter-spacing:0;color:${T.quote};
  }
  .source-group .kind{display:inline-flex;align-items:center;gap:5px}
  .kind-dot{width:5.5px;height:5.5px;border-radius:50%;background:var(--mark,${T.accent});flex:none}
  .item.k-explain .kind-dot{background:${T.accent}}
  .item.k-translate .kind-dot{background:${T.blue}}
  .source-group .item-head .seq{font:500 10.5px/1.2 ${T.mono};color:${T.quote}}
  .source-group .item-head .seq:empty{display:none}
  .source-group .item.editing .item-head .seq{color:${T.accent}}

  .record-actions{
    display:inline-flex;align-items:center;gap:1px;margin:0 -4px 0 auto;
    opacity:0;transition:opacity .15s ${T.easeOut};
  }
  .source-group:hover .record-actions,
  .source-group:focus-within .record-actions,
  .source-group.linked-hover .record-actions,
  .source-group .item.is-running .record-actions{opacity:1}
  .record-actions button{
    padding:2px 6px;min-height:22px;font-size:11px;font-weight:520;color:${T.quote};
    border:0;border-radius:5px;background:transparent;
    display:inline-flex;align-items:center;gap:3px;
    transition:color .14s ${T.easeOut},background .14s ${T.easeOut};
  }
  .record-actions .ico{width:12.5px;height:12.5px}
  .record-actions button:hover{color:${T.ink};background:${T.hover}}
  .record-actions button[data-act=cancel]{color:${T.bad}}
  .record-actions button[data-act=cancel]:hover{background:${T.badSoft};color:${T.bad}}
  .record-actions button[data-act=del]{padding:2px 4px;opacity:.72}
  .record-actions button[data-act=del]:hover{opacity:1;color:${T.bad};background:${T.badSoft}}

  /* 卡片内紧凑 4 色点 */
  .color-dots{display:inline-flex;align-items:center;gap:6px;margin-right:4px}
  .color-dots[hidden]{display:none}
  .color-dots .cdot{
    width:10px;height:10px;min-height:10px;padding:0;border-radius:50%;
    border:1.5px solid rgba(20,20,19,.18);box-shadow:none;
    transition:transform .24s ${T.spring},box-shadow .16s ${T.easeOut};
  }
  .color-dots .cdot:hover{transform:scale(1.22);background:var(--dot-bg)}
  .color-dots .cdot[aria-pressed=true]{box-shadow:0 0 0 1.2px ${T.paperRaised},0 0 0 2.3px ${T.ink};transform:scale(1.04)}
${Object.entries(COLORS).map(([name, color]) => `  .color-dots .cdot[data-c="${name}"]{--dot-bg:${color};background:${color}}`).join('\n')}
${Object.entries(DARK_COLORS).map(([name, color]) => `  :host([data-theme=dark]) .color-dots .cdot[data-c="${name}"]{--dot-bg:${color};background:${color};border-color:rgba(255,255,255,.22)}`).join('\n')}

  /* 提问与运行态：克制黑墨与沉静状态条 */
  .source-group .q2{
    display:flex;align-items:baseline;gap:6px;margin-top:6px;
    font:600 13px/1.52 ${T.sans};color:${T.ink};overflow-wrap:anywhere;
  }
  .source-group .q2::before{
    content:'问';flex:none;padding:0 4.5px;border-radius:4px;
    background:${T.sunk};border:1px solid ${T.lineSoft};
    font:600 10px/1.5 ${T.mono};color:${T.quote};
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
  .answer-history .revision time{display:block;margin-bottom:4px;font-family:${T.mono};font-size:10.5px}

  /* 区域 C：原生边注式编辑区 —— 批注如印刷正文直接落纸，解释补充空态单行轻提示，聚焦才显操作 */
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
    font:600 10px/1.2 ${T.mono};letter-spacing:.05em;
  }
  .source-group .item.k-explain .supplement.has-value .supplement-label,
  .source-group .item.k-explain .supplement:focus-within .supplement-label{display:block}
  .source-group .cmt{margin-top:0}
  .source-group .rc-text{font-size:13px;line-height:1.62;min-height:20px;padding:0}
  .source-group .item.k-explain .supplement:not(.has-value):not(:focus-within) .rc-text{font-size:12px}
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
    flex:none;font:650 10px/1.6 ${T.mono};letter-spacing:.04em;
    padding:0 5px;border-radius:5px;background:${T.accentWash};color:${T.accent};border:1px solid ${T.accentSoft};
  }
  @media(hover:none){.record-actions,.source-head button{opacity:1}}
  @media(prefers-reduced-motion:reduce){.pane.on,.st .dot2,.st.run::before,.brief.run .dot2,.badge.busy::after,.source-group,.color-dots .cdot{animation:none!important;transition:none!important}}
`;

const labels = () => ({
  comments: t('record_filter_comments', '批注'),
  explain: t('record_filter_explain', '解释'),
  translate: t('record_filter_translate', '翻译'),
});
const filterLabel = (key, fallback) => t(`record_filter_${key}`, fallback);
const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const time = value => new Date(value || Date.now()).toLocaleString('zh-CN', { hour12: false });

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
    mount.innerHTML = `<div class="record-controls"><input class="record-search" type="search" aria-label="搜索当前文章的阅读记录" placeholder="${t('record_search_placeholder', '搜索原文、回答或自己的想法…')}"><div class="record-filters" role="group" aria-label="筛选记录类型">${RECORD_FILTERS.map(([key, label]) => `<button type="button" data-filter="${key}" aria-pressed="${key === 'all'}">${filterLabel(key, label)} <span></span></button>`).join('')}</div><div class="record-meta"><p class="record-count" role="status" aria-live="polite"></p><div class="record-stepper" hidden><button type="button" data-step="-1" title="上一条批注 (Alt+[)" aria-label="上一条批注">↑</button><button type="button" data-step="1" title="下一条批注 (Alt+])" aria-label="下一条批注">↓</button></div></div></div><div class="record-groups"></div><div class="empty"><span class="empty-icon">${icon('comment')}</span><strong></strong><ol class="empty-steps" aria-label="快速开始"><li><span class="step-num">01</span><span>${t('onboarding_step_1', '拖选左侧任意句子 → 点击「批注」或四色高亮')}</span></li><li><span class="step-num">02</span><span>${t('onboarding_step_2', '悬停高亮即刻换色；点击卡片体验 1px 空间虚线')}</span></li><li><span class="step-num">03</span><span>${t('onboarding_step_3', '点击底部「Obsidian」或「下载」立刻带走笔记（免桌面端）')}</span></li></ol><span class="empty-hint"></span></div>`;
    this.list = mount.querySelector('.record-groups');
    this.empty = mount.querySelector('.empty');
    this.search = mount.querySelector('input');
    this.stepper = mount.querySelector('.record-stepper');
    this.search.oninput = () => { this.query = this.search.value; this.render(); };
    for (const button of mount.querySelectorAll('[data-filter]')) button.onclick = () => this.select(button.dataset.filter);
    for (const button of mount.querySelectorAll('[data-step]')) {
      button.onclick = () => this.h.onStepRecord?.(Number(button.dataset.step));
    }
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
        shell.innerHTML = `<div class="source-head"><span class="source-id-wrap"><span class="source-num"></span><span class="in-view-pill">${t('record_in_view', '在读')}</span></span><button type="button"></button></div><div class="src clamped" tabindex="0" role="button" aria-label="回到这条记录的原文位置"></div><button class="quote-toggle" type="button" hidden>展开引文</button><div class="group-items"></div>`;
        this.groups.set(group.key, shell);
        const quote = shell.querySelector('.src'), toggle = shell.querySelector('.quote-toggle');
        toggle.onclick = () => { const collapsed = quote.classList.toggle('clamped'); toggle.textContent = collapsed ? '展开引文' : '收起引文'; toggle.setAttribute('aria-expanded', String(!collapsed)); };
        shell.addEventListener('mouseenter', () => {
          const anchorId = shell.dataset.anchorId;
          if (anchorId) this.h.onRecordHover?.(anchorId, true);
        });
        shell.addEventListener('mouseleave', () => {
          this.h.onRecordHover?.(null, false);
        });
      }
      if (cursor !== shell) this.list.insertBefore(shell, cursor); else cursor = cursor.nextElementSibling;
      shell.querySelector('.source-num').textContent = `#${String(index + 1).padStart(2, '0')}`;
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
      let groupVisible = false, child = shell.querySelector('.group-items').firstElementChild;
      for (const item of group.items) {
        let view = this.views.get(item.id);
        if (!view) { view = this.create(item); this.views.set(item.id, view); }
        if (child !== view.el) shell.querySelector('.group-items').insertBefore(view.el, child); else child = child.nextElementSibling;
        this.update(view, item);
        const match = matchesRecord(item, this.filter, this.query, this.h.commentOf?.(item.id));
        view.el.hidden = !match; if (match) { visible++; groupVisible = true; }
      }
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
    const count = `${visible} 条记录${this.query || this.filter !== 'all' ? ` / 共 ${items.length} 条` : ' · 按原文顺序'}`;
    const counter = this.mount.querySelector('.record-count'); if (counter.textContent !== count) counter.textContent = count;
    if (this.stepper) this.stepper.hidden = locatedTotal < 2 || !this.h.onStepRecord;
    this.empty.hidden = visible > 0;
    this.empty.querySelector('strong').textContent = items.length
      ? t('onboarding_no_match_title', '没有匹配的记录')
      : t('onboarding_empty_title', '把阅读变成自己的积累');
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
    const colorDots = kind === 'comments'
      ? `<span class="color-dots" role="group" aria-label="切换高亮颜色">${Object.keys(COLORS).map(c => `<button class="cdot" type="button" data-c="${c}" title="切换为 ${c} 高亮" aria-label="切换为 ${c} 高亮" aria-pressed="false"></button>`).join('')}</span>`
      : '';
    const kindLabels = labels();
    const askBtn = kind === 'comments' ? `<button data-act="ask" type="button" hidden>${t('btn_explain', '解释')}</button>` : '';
    el.innerHTML = `<div class="item-bar"><div class="item-head"><span class="kind"><span class="kind-dot" aria-hidden="true"></span>${kindLabels[kind]}</span><span class="seq"></span></div><div class="record-actions">${colorDots}<button data-act="open" type="button">${kind === 'comments' ? t('record_open_inline', '原位') : kind === 'translate' ? t('record_open_inline', '原位') : t('record_follow_up', '追问')}</button>${askBtn}<button data-act="card" type="button" title="${t('btn_quote_card_title', '生成分享卡片')}" aria-label="${t('btn_quote_card_title', '分享卡片')}" hidden>${t('btn_quote_card', '卡片')}</button><button data-act="copy" type="button" title="复制回答">${t('record_copy_answer', '复制')}</button><button data-act="retry" type="button" title="重新生成">${t('record_retry', '重试')}</button><button data-act="cancel" type="button" hidden>${t('record_cancel', '取消')}</button><button data-act="del" type="button" aria-label="${t('record_delete', '删除')}">${icon('trash')}</button></div></div><div class="q2" hidden></div><div class="st" hidden><span class="status-text"></span></div><div class="answer-preview" hidden></div><details class="answer-details"><summary aria-label="展开或收起回答">展开完整回答</summary><div class="ans"></div></details><details class="answer-history" hidden><summary>之前的答案</summary><div></div></details><div class="supplement"><div class="supplement-label">${kind === 'comments' ? t('qc_note_kicker', '我的批注') : '我的补充'}</div><div class="cmt supp-editor"></div></div>`;
    const view = { el, kind, item, value: Symbol('initial') };
    const details = el.querySelector('.answer-details');
    details.ontoggle = () => { el.querySelector('.answer-preview').hidden = !view.long || details.open; details.querySelector('summary').textContent = details.open ? '收起回答' : '展开完整回答'; };
    const act = (name, callback) => {
      const btn = el.querySelector(`[data-act=${name}]`);
      if (btn) btn.onclick = this.p.guard(() => callback(view.item));
    };
    const open = el.querySelector('[data-act=open]');
    open.setAttribute('aria-label', kind === 'comments' ? '原位编辑' : kind === 'explain' ? '原位查看并追问' : '原位查看');
    open.title = open.getAttribute('aria-label');
    const copy = el.querySelector('[data-act=copy]'); copy.setAttribute('aria-label', '复制回答');
    const remove = el.querySelector('[data-act=del]'); remove.title = '删除记录，可撤销';
    act('open', it => this.h.onOpenRecord?.(it.id));
    act('ask', it => this.h.onAskHighlight?.(it.id));
    act('card', it => this.h.onShareCard?.(it.id));
    act('copy', async it => { await this.h.onCopyAnswer?.(it.value || ''); this.p.syncMsg('回答已复制', 'ok'); });
    act('retry', it => this.h.onRetryLookup?.(it.id));
    act('cancel', it => this.h.onCancelLookup?.(it.id));
    act('del', it => kind === 'comments' ? this.h.onDelete(it.id) : this.h.onDeleteLookup(it.id));
    for (const dot of el.querySelectorAll('.cdot')) {
      dot.onclick = this.p.guard(() => this.h.onRecolorHighlight?.(view.item.id, dot.dataset.c));
    }
    el.addEventListener('mouseenter', () => {
      if (!this.h.isOrphan(view.item.id)) this.h.onRecordHover?.(view.item.id, true);
    });
    const suppBox = el.querySelector('.supplement');
    if (kind !== 'translate') {
      const syncSuppState = (v) => suppBox.classList.toggle('has-value', !!String(v || '').trim());
      const initVal = kind === 'comments' ? this.h.commentOf(item.id) : this.h.getLookupSupplement?.(item.id);
      syncSuppState(initVal);
      const composer = new RichComposer(el.querySelector('.cmt'), {
        value: initVal,
        placeholder: kind === 'comments' ? '写下你的想法…' : '补充想法…',
        onInput: value => {
          syncSuppState(value);
          return kind === 'comments' ? this.h.onCommentInput?.(item.id, value) : this.h.onLookupSupplementInput?.(item.id, value);
        },
        onCommit: value => {
          syncSuppState(value);
          return kind === 'comments' ? this.h.onCommentChange?.(item.id, value) : this.h.onLookupSupplementChange?.(item.id, value);
        },
        onAsset: file => this.h.onAsset?.(file), resolveAsset: id => this.h.resolveAsset?.(id),
      });
      view.composer = composer;
      (kind === 'comments' ? this.p.composers : this.p.lookupComposers).set(item.id, composer);
    } else suppBox.hidden = true;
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
      if (dots) {
        dots.hidden = !this.h.onRecolorHighlight;
        const activeColor = item.color || 'yellow';
        for (const dot of dots.querySelectorAll('.cdot')) {
          dot.setAttribute('aria-pressed', String(dot.dataset.c === activeColor));
        }
      }
      const ask = el.querySelector('[data-act=ask]');
      if (ask) ask.hidden = orphan || !this.h.onAskHighlight;
    }
    const cardBtn = el.querySelector('[data-act=card]');
    if (cardBtn) cardBtn.hidden = !this.h.onShareCard;
    const state = el.querySelector('.seq'); state.textContent = editing ? '编辑中' : orphan ? '未定位' : '';
    const question = el.querySelector('.q2'); question.hidden = !item.extra?.question; question.textContent = item.extra?.question || '';
    const running = item.extra?.status === 'running';
    const error = ['error', 'deferred'].includes(item.extra?.status);
    const canceled = item.extra?.status === 'canceled';
    el.classList.toggle('is-running', running);
    const status = el.querySelector('.st'); status.hidden = !(running || error || canceled);
    status.className = `st${running ? ' run' : error ? ' err' : ''}`;
    const msg = running ? (item.extra?.progress || '正在生成…') : canceled ? '已取消，可重新生成' : (item.extra?.error || '暂时无法生成，请重试');
    if (status.firstElementChild.textContent !== msg) status.firstElementChild.textContent = msg;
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
