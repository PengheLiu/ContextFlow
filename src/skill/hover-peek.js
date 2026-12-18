// 原文标记悬停即窥与快捷操作浮卡（Hover Peek）。
//
// 借鉴 Readwise Reader / Cubox / Gwern Sidenotes：
// 悬停正文高亮或 AI 标记约 240ms 即浮出半透毛玻璃微卡，无需展开右侧栏也能：
// - 快速回看批注想法或 AI 回答摘要；
// - 一键改高亮颜色（4 色即点即换）；
// - 一键原地写批注、向 AI 追问、在侧栏定位（触发虚线指引）或删除。
import { T, FLOAT, shadowHost, releaseThemeHost } from './theme.js';
import { COLORS, DARK_COLORS } from '../core/highlight.js';
import { icon } from './icons.js';
import { EventScope } from './event-scope.js';
import { t } from '../core/i18n.js';

const CSS = `${FLOAT}
  .card{
    display:none;flex-direction:column;gap:8px;width:min(332px,calc(100vw - 24px));
    padding:10px 12px 9px;border-radius:12px;
    background:rgba(255,255,255,.95);
    backdrop-filter:blur(20px) saturate(165%);-webkit-backdrop-filter:blur(20px) saturate(165%);
    animation:cf-peek-in .22s ${T.spring};
  }
  :host([data-theme=dark]) .card{background:rgba(21,21,24,.94)}
  .card.on{display:flex}
  @keyframes cf-peek-in{from{opacity:0;transform:translateY(4px) scale(.96)}to{opacity:1;transform:none}}
  .top{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .kind{
    display:inline-flex;align-items:center;gap:5px;
    font:600 10.5px/1.2 ${T.mono};letter-spacing:.06em;color:${T.quote};
  }
  .kind .dot{width:7px;height:7px;border-radius:50%;background:var(--peek-color,${T.accent});flex:none}
  .swatches{display:inline-flex;align-items:center;gap:5px}
  .swatches[hidden]{display:none}
  .sw{
    width:15px;height:15px;padding:0;border-radius:50%;
    border:1.5px solid rgba(20,20,19,.18);
    transition:transform .26s ${T.spring},box-shadow .16s ${T.easeOut},border-color .16s ${T.easeOut};
  }
  .sw:hover{transform:scale(1.22);border-color:${T.inkSoft}}
  .sw[aria-pressed=true]{box-shadow:0 0 0 2px ${T.paperRaised},0 0 0 3.5px ${T.ink};transform:scale(1.08)}
${Object.entries(COLORS).map(([name, color]) => `  .sw[data-c="${name}"]{background:${color}}`).join('\n')}
${Object.entries(DARK_COLORS).map(([name, color]) => `  :host([data-theme=dark]) .sw[data-c="${name}"]{background:${color};border-color:rgba(255,255,255,.22)}`).join('\n')}
  .body{
    font:12.5px/1.62 ${T.sans};color:${T.inkSoft};
    display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;
    overflow-wrap:anywhere;white-space:pre-wrap;
  }
  .body.empty{color:${T.placeholder};font-style:italic;cursor:pointer}
  .body.empty:hover{color:${T.accent}}
  .bar{
    display:flex;align-items:center;gap:3px;flex-wrap:wrap;padding-top:7px;
    border-top:1px solid ${T.lineSoft};
  }
  .bar button{
    display:inline-flex;align-items:center;gap:4px;padding:4px 8px;min-height:26px;
    border-radius:7px;font-size:11.5px;font-weight:560;color:${T.inkSoft};
  }
  .bar button .ico{width:13px;height:13px;color:${T.quote};transition:color .16s ${T.easeOut}}
  .bar button:hover{background:${T.hover};color:${T.ink}}
  .bar button:hover .ico{color:${T.accent}}
  .bar button[data-act=delete]{margin-left:auto;padding:4px 6px;color:${T.quote}}
  .bar button[data-act=delete]:hover{background:${T.badSoft};color:${T.bad}}
  .bar button[data-act=delete]:hover .ico{color:${T.bad}}
`;

const PEEK_DOT = {
  yellow: '#d97706', green: '#16a34a', blue: '#2563eb', pink: '#db2777',
  explain: 'var(--cf-accent)', translate: 'var(--cf-blue)',
};
const kindLabel = (key) => ({
  highlight: t('btn_highlight_title', '高亮'),
  comment: t('btn_annotate', '批注'),
  explain: t('cf_kind_ai_explain', 'AI 解释'),
  translate: t('btn_translate', '翻译'),
})[key] || t('cf_kind_record', '记录');
const peekColorName = (c) => ({
  yellow: t('cf_color_yellow', '黄色'),
  green: t('cf_color_green', '绿色'),
  blue: t('cf_color_blue', '蓝色'),
  pink: t('cf_color_pink', '粉色'),
})[c] || c;

export class HoverPeek {
  /**
   * @param {{
   *   onRecolor?:(id:string,color:string)=>void,
   *   onOpen?:(id:string)=>void,
   *   onAsk?:(id:string)=>void,
   *   onShareCard?:(id:string)=>void,
   *   onLocatePanel?:(id:string)=>void,
   *   onDelete?:(id:string)=>void,
   *   onHoverChange?:(id:string|null)=>void,
   * }} handlers
   */
  constructor(handlers = {}) {
    this.h = handlers;
    this.events = new EventScope();
    const sh = shadowHost('hover-peek', CSS, 2147483647);
    sh.innerHTML += `<div class="card" id="card" role="dialog" aria-label="${t('cf_peek_aria', '批注预览')}">
      <div class="top">
        <span class="kind"><span class="dot" id="dot"></span><span id="label"></span></span>
        <div class="swatches" id="swatches" role="group" aria-label="${t('cf_switch_color', '切换高亮颜色')}">
          ${Object.keys(COLORS).map((c) => `<button class="sw" type="button" data-c="${c}" title="${t('cf_color_option', '切换为$1高亮', peekColorName(c))}" aria-label="${t('cf_color_option', '切换为$1高亮', peekColorName(c))}" aria-pressed="false"></button>`).join('')}
        </div>
      </div>
      <div class="body" id="body"></div>
      <div class="bar" id="bar">
        <button type="button" data-act="open">${icon('comment')}<span id="openLabel">${t('btn_annotate', '批注')}</span></button>
        <button type="button" data-act="ask" id="askBtn">${icon('explain')}<span>${t('btn_explain', '解释')}</span></button>
        <button type="button" data-act="card" id="cardBtn" title="${t('btn_quote_card_title', '生成分享卡片')}" aria-label="${t('btn_quote_card_title', '分享卡片')}" hidden>${icon('quote')}<span>${t('btn_quote_card', '卡片')}</span></button>
        <button type="button" data-act="panel">${icon('dock')}<span>${t('peek_sidebar', '侧栏')}</span></button>
        <button type="button" data-act="delete" title="${t('record_delete', '删除此记录')}" aria-label="${t('record_delete', '删除此记录')}">${icon('trash')}</button>
      </div>
    </div>`;
    this.sh = sh;
    this.$ = (id) => sh.getElementById(id);
    this.card = this.$('card');
    this.openId = null;
    this.pendingId = null;
    this.showTimer = null;
    this.hideTimer = null;
    this.pointerInside = false;
    this.disposed = false;

    this.card.addEventListener('mouseenter', () => {
      this.pointerInside = true;
      clearTimeout(this.hideTimer);
    });
    this.card.addEventListener('mouseleave', () => {
      this.pointerInside = false;
      this.scheduleHide(180);
    });
    this.$('body').addEventListener('click', () => {
      if (this.openId && this.$('body').classList.contains('empty')) {
        const id = this.openId;
        this.hide();
        this.h.onOpen?.(id);
      }
    });
    this.card.addEventListener('click', (e) => {
      const sw = e.target.closest?.('.sw');
      if (sw && this.openId) {
        e.preventDefault(); e.stopPropagation();
        const color = sw.dataset.c;
        this.h.onRecolor?.(this.openId, color);
        this.syncColor(color);
        return;
      }
      const btn = e.target.closest?.('button[data-act]');
      if (!btn || !this.openId) return;
      e.preventDefault(); e.stopPropagation();
      const id = this.openId, act = btn.dataset.act;
      this.hide();
      if (act === 'open') this.h.onOpen?.(id);
      else if (act === 'ask') this.h.onAsk?.(id);
      else if (act === 'card') this.h.onShareCard?.(id);
      else if (act === 'panel') this.h.onLocatePanel?.(id);
      else if (act === 'delete') this.h.onDelete?.(id);
    });

    this.events.listen(window, 'scroll', () => this.hide(), { passive: true });
    this.events.listen(window, 'resize', () => this.hide(), { passive: true });
    this.events.listen(document, 'keydown', (e) => { if (e.key === 'Escape') this.hide(); });
    this.events.listen(document, 'mousedown', (e) => {
      if (!this.visible) return;
      if (e.target?.closest?.('[data-contextflow="hover-peek"]')) return;
      this.hide();
    });
  }

  get visible() { return !!this.card?.classList.contains('on'); }

  syncColor(color) {
    this.card.style.setProperty('--peek-color', PEEK_DOT[color] || PEEK_DOT.explain);
    for (const sw of this.$('swatches').querySelectorAll('.sw')) {
      sw.setAttribute('aria-pressed', String(sw.dataset.c === color));
    }
  }

  scheduleShow(id, rect, data, delayMs = 240) {
    if (this.disposed || !id || !rect) return;
    clearTimeout(this.hideTimer);
    if (this.openId === id && this.visible) return;
    if (this.pendingId === id && this.showTimer) return;
    clearTimeout(this.showTimer);
    this.pendingId = id;
    this.showTimer = setTimeout(() => {
      this.showTimer = null;
      this.pendingId = null;
      if (!this.disposed) this.show(id, rect, data);
    }, delayMs);
  }

  show(id, rect, data) {
    if (this.disposed || !id || !rect || !data) return;
    clearTimeout(this.showTimer);
    clearTimeout(this.hideTimer);
    this.openId = id;
    const isHighlight = data.kind === 'highlight';
    const hasComment = isHighlight && !!String(data.preview || '').trim();
    const labelKey = isHighlight ? (hasComment ? 'comment' : 'highlight') : data.kind;
    this.$('label').textContent = kindLabel(labelKey);
    this.$('swatches').hidden = !isHighlight;
    this.syncColor(isHighlight ? (data.color || 'yellow') : data.kind);

    const body = this.$('body');
    const text = String(data.preview || '').trim();
    body.textContent = text || (isHighlight ? t('peek_empty_hint', '暂无批注，点击补充你的想法…') : t('cf_peek_click_full', '点击查看完整内容…'));
    body.classList.toggle('empty', !text);

    this.$('openLabel').textContent = isHighlight
      ? (hasComment ? t('peek_edit', '编辑') : t('peek_add_note', '写批注'))
      : data.kind === 'explain' ? t('cf_peek_view_ask', '查看 / 追问') : t('cf_peek_view', '查看');
    this.$('askBtn').hidden = !isHighlight;
    this.$('cardBtn').hidden = !this.h.onShareCard;

    this.card.classList.add('on');
    const box = this.card.getBoundingClientRect();
    const w = box.width || 292, h = box.height || 110;
    const vw = globalThis.innerWidth || 1280, vh = globalThis.innerHeight || 800;
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(10, center - w / 2), Math.max(10, vw - w - 10));
    const above = rect.top - h - 10;
    const top = above >= 10 ? above : Math.min(rect.bottom + 10, Math.max(10, vh - h - 10));
    this.card.style.left = `${Math.round(left)}px`;
    this.card.style.top = `${Math.round(top)}px`;
    this.h.onHoverChange?.(id);
  }

  scheduleHide(delayMs = 200) {
    clearTimeout(this.showTimer);
    this.showTimer = null;
    this.pendingId = null;
    if (!this.visible || this.pointerInside) return;
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      if (!this.pointerInside && !this.disposed) this.hide();
    }, delayMs);
  }

  hide() {
    clearTimeout(this.showTimer); clearTimeout(this.hideTimer);
    this.showTimer = null; this.hideTimer = null; this.pendingId = null;
    const was = this.openId;
    this.openId = null;
    this.pointerInside = false;
    this.card?.classList.remove('on');
    if (was) this.h.onHoverChange?.(null);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.hide();
    this.events.dispose();
    releaseThemeHost(this.sh.host);
    this.sh.host.remove();
  }
}
