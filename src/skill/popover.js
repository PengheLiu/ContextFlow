// 划词查询浮层：翻译与解释共用。
//
// 两个必须保留的行为，都是踩过坑换来的：
//
// 1. 打开后 400ms 内忽略"外部点击"判定。工具条按钮走 mousedown 打开浮层，
//    紧接着的 mouseup 会在 document 上触发一次 click —— 若不忽略就会被当成
//    "点了外面"立刻关掉，表现为"必须一直按住才能看到浮层"。
// 2. 外部点击判定要放行**所有** [data-contextflow] 宿主，而不只是自己。
//    工具条是另一个 shadow host，只放行自己同样会误关。
import { T, FLOAT, shadowHost, releaseThemeHost } from './theme.js';
import { EventScope } from './event-scope.js';
import { brandMark, icon } from './icons.js';
import { MARKDOWN_CSS, renderMarkdownInto } from './markdown-view.js';
import { RichComposer, RICH_COMPOSER_CSS } from './rich-composer.js';
import { t, quoteWrap } from '../core/i18n.js';

import { browserStorage } from '../core/browser-storage.js';

const UI_KEY = 'contextflow:pop';
const MIN_W = 300, MIN_H = 200;

// 浮层会被多次查询复用，但只能有当前查询的一个计时器持有显示权。
const tickers = new WeakMap();
function releaseTicker(pop) {
  tickers.get(pop)?.stop();
  tickers.delete(pop);
}

const loadUI = () => {
  try { return JSON.parse(browserStorage().getItem(UI_KEY) || '{}'); } catch { return {}; }
};
const saveUI = (ui) => { try { browserStorage().setItem(UI_KEY, JSON.stringify(ui)); } catch { /* 配额 */ } };

const CSS = `${FLOAT}
  .card{display:none;flex-direction:column;padding:0 0 11px;overflow:hidden;
        width:min(500px,calc(100vw - 24px));max-height:calc(100vh - 24px);border-radius:12px;
        background:${T.glassRaised}}
  .card::before{content:'';position:absolute;top:0;left:18px;width:44px;height:2px;border-radius:0 0 2px 2px;background:${T.accent}}
  .card.on{display:flex;animation:cf-pop-card .26s ${T.spring}}
  @keyframes cf-pop-card{from{opacity:0;transform:translateY(6px) scale(.975)}to{opacity:1;transform:none}}
  .card.has-input{min-height:380px}
  .hd{display:flex;align-items:center;justify-content:space-between;flex:0 0 auto;
      min-height:54px;padding:9px 10px 9px 14px;border-bottom:1px solid ${T.lineSoft};
      background:${T.paper};cursor:move;user-select:none}
  .hd-lock{display:flex;align-items:center;gap:9px;min-width:0}
  .hd-seal{width:28px;height:28px;display:grid;place-items:center;border:1px solid ${T.line};
      border-radius:7px;background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular};color:${T.inkSoft}}
  .hd-seal .mk{width:17px;height:17px}
  .hd-copy{display:flex;flex-direction:column;gap:2px;min-width:0}
  .hd-copy b{font-size:13.5px;line-height:1.15;font-weight:680;letter-spacing:-.02em;color:${T.ink}}
  .hd-copy small{font:600 10.5px/1.2 ${T.mono};letter-spacing:.085em;color:${T.quote}}
  .hd .r{gap:1px}
  .x,.exp{all:unset;box-sizing:border-box;cursor:pointer;width:30px;height:30px;border-radius:7px;
     display:grid;place-items:center;color:${T.quote};transition:background .16s ${T.easeOut},color .16s ${T.easeOut},transform .24s ${T.spring}}
  .x .ico,.exp .ico{width:16px;height:16px}
  .x:hover,.exp:hover{background:${T.hover};color:${T.ink}}
  .x:active,.exp:active{transform:scale(.92)}
  .x:focus-visible,.exp:focus-visible{outline:2px solid ${T.focusLine};outline-offset:1px}

  .source{position:relative;flex:0 0 auto;margin:17px 17px 0;padding:0 28px 0 14px;border-left:2px solid ${T.accent}}
  .eyebrow{font:600 10.5px/1.3 ${T.mono};letter-spacing:.09em;text-transform:uppercase;color:${T.quote}}
  .src{padding:7px 0 0;font:italic 14px/1.7 ${T.serif};color:${T.quote};
       cursor:zoom-in;position:relative;overflow-wrap:anywhere}
  .src.clip{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
  .src.clip.clipped::after{content:attr(data-more);position:absolute;right:0;bottom:0;
       background:linear-gradient(90deg,transparent 0,${T.paperRaised} 28%);padding-left:26px;
       font:650 12px/1.7 ${T.sans};color:${T.accent}}
  .src:not(.clipped){cursor:default}.src.open{cursor:zoom-out;max-height:40vh;overflow-y:auto}
  .source .exp{position:absolute;right:-4px;top:-5px}

  .quick-chips{display:flex;flex-wrap:wrap;gap:6px;flex:0 0 auto;padding:12px 17px 0}
  .quick-chips[hidden]{display:none}
  .qchip{
    display:inline-flex;align-items:center;gap:4px;padding:4px 10px;min-height:27px;
    border:1px solid ${T.line};border-radius:999px;background:${T.paperRaised};
    color:${T.inkSoft};font-size:12px;font-weight:540;line-height:1.2;
    transition:border-color .16s ${T.easeOut},background .16s ${T.easeOut},color .16s ${T.easeOut};
  }
  .qchip:hover:not(:disabled){border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
  .qchip.featured{border-color:${T.accentSoft};background:${T.accentWash};color:${T.accent};font-weight:600}
  .qchip.featured:hover:not(:disabled){border-color:${T.accent};background:${T.accentSoft};color:${T.accent}}
  .qchip.needs-auth{border-style:dashed;border-color:${T.accent};background:${T.accentWash};color:${T.accent};font-weight:600}
  .qchip.needs-auth:hover:not(:disabled){border-style:solid;background:${T.accentSoft}}
  .qchip:disabled{opacity:.55;cursor:not-allowed}

  .ask{display:grid;grid-template-columns:1fr auto;gap:7px;align-items:end;flex:0 0 auto;padding:12px 17px 0}
  .ask-field{min-width:0}
  .ask label{display:block;margin-bottom:6px;font:600 10.5px/1.2 ${T.mono};letter-spacing:.09em;text-transform:uppercase;color:${T.quote}}
  .ask textarea{display:block;width:100%;border:1px solid ${T.line};border-radius:8px;background:${T.paperRaised};
      color:${T.ink};font:13.5px/1.55 ${T.sans};padding:8px 11px;outline:none;resize:none;min-height:38px;
      overflow-y:auto;transition:border-color .16s ${T.easeOut},box-shadow .16s ${T.easeOut},background .16s ${T.easeOut}}
  .ask textarea::placeholder{color:${T.placeholder}}
  .ask textarea:hover{border-color:${T.lineStrong}}
  .ask textarea:focus{border-color:${T.focusLine};background:${T.paper};box-shadow:0 0 0 3px ${T.focusRing}}
  .ask button{min-height:38px;display:inline-flex;align-items:center;gap:6px;border:1px solid ${T.accent};
      border-radius:var(--cf-radius-control);background:${T.accent};color:${T.onAccent};padding:7px 13px;font-size:13px;font-weight:620;white-space:nowrap;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.26)}
  .ask button:hover:not(:disabled){background:${T.accentHover};border-color:${T.accentHover};color:${T.onAccent};transform:translateY(-1px)}
  .ask button:disabled{cursor:wait;opacity:.65;filter:none;transform:none}
  .ask button .ico{width:14px;height:14px}

  .response{display:flex;min-height:0;flex:1 1 auto;flex-direction:column;margin:18px 17px 0;padding-top:14px;border-top:1px solid ${T.line}}
  .response .eyebrow{display:flex;align-items:center;gap:6px;flex:0 0 auto;color:${T.inkSoft}}
  .response .eyebrow .ico{width:14px;height:14px;color:${T.accent}}
  #b{flex:1 1 auto;min-height:0;padding:8px 0 4px;font-size:13.5px;line-height:1.72;
     white-space:pre-wrap;overflow-y:auto;overflow-wrap:anywhere}
  #b.md{white-space:normal}
  #b:empty::before{content:attr(data-empty);color:${T.placeholder};font:italic 13px/1.7 ${T.serif}}
  #b.prog{color:${T.quote};font-variant-numeric:tabular-nums}
  #b .prog-time{display:inline-block;min-width:4ch;white-space:nowrap}
  .card.unpaired{min-height:0!important;height:auto!important}
  .card.unpaired .ask,.card.unpaired .quick-chips,.card.unpaired #again,.card.unpaired .response .eyebrow{display:none!important}
  .card.unpaired .response{margin-top:12px;padding-top:0;border-top:none;flex:0 0 auto}
  .card.unpaired #b{flex:0 0 auto;padding:4px 0 2px}
  .unpaired-hint{white-space:normal;padding:13px 14px;border:1px solid ${T.line};border-radius:10px;background:${T.paperRaised};color:${T.inkSoft};font-size:12.5px;line-height:1.62}
  .unpaired-hint strong{display:block;color:${T.ink};font-size:13.5px;font-weight:640;margin-bottom:5px}
  .unpaired-hint p{margin:0;color:${T.quote}}
  .unpaired-hint p.unpaired-value{color:${T.inkSoft};margin-bottom:6px}
  .unpaired-preview-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
  .unpaired-preview-chips .qchip{min-height:25px;padding:3px 9px;font-size:11.5px;opacity:.62;pointer-events:none}
  .unpaired-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px}
  .unpaired-hint button.primary,.unpaired-hint a.primary{display:inline-flex;align-items:center;gap:5px;padding:6px 12px;min-height:32px;border:1px solid ${T.accent};border-radius:8px;background:${T.accent};color:${T.onAccent};font-size:12.5px;font-weight:600;text-decoration:none;cursor:pointer}
  .unpaired-hint button.primary:hover,.unpaired-hint a.primary:hover{background:${T.accentHover};border-color:${T.accentHover};color:${T.onAccent}}
  .unpaired-hint button.secondary{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;min-height:32px;border:1px solid ${T.line};border-radius:8px;background:${T.paper};color:${T.inkSoft};font-size:12.5px;font-weight:560}
  .unpaired-hint button.secondary:hover{border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
  .unpaired-hint button.tertiary{padding:4px 6px;font-size:12px;font-weight:560;color:${T.accent};background:transparent;border:0}
  .unpaired-hint button.tertiary:hover{text-decoration:underline}
  .unpaired-hint p.unpaired-subtext{margin-top:8px;font-size:11.5px;line-height:1.5;color:${T.quote};opacity:.88}
  .answer-cta{margin-top:10px;padding:10px 12px;border:1px solid ${T.line};border-radius:9px;background:${T.paperRaised};display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:12px;color:${T.inkSoft}}
  .answer-cta button{padding:5px 10px;min-height:28px;border:1px solid ${T.accent};border-radius:7px;background:${T.accent};color:${T.onAccent};font-size:12px;font-weight:600;white-space:nowrap}
  .answer-cta button:hover{background:${T.accentHover};border-color:${T.accentHover}}
  #again{flex:0 0 auto;padding:5px 0 0}
  #again button{display:inline-flex;align-items:center;gap:5px;border:1px solid ${T.line};
      background:transparent;padding:4px 8px;font-size:12px}
  #again button:hover{background:${T.hover};border-color:${T.lineStrong}}
  #again .ico{width:14px;height:14px}
  .supp{display:none;flex:0 0 auto;margin:12px 17px 0;padding-top:11px;border-top:1px dashed ${T.line}}
  .supp.on{display:block}.supp .eyebrow{margin-bottom:5px}
  .supp .rc{max-height:min(30vh,250px);padding:7px 9px;border:1px solid ${T.line};border-radius:6px;
       background:${T.paperRaised};overflow-y:auto;transition:border-color .14s ease,box-shadow .14s ease}
  .supp .rc:focus-within{border-color:${T.focusLine};background:${T.paper};box-shadow:0 0 0 3px ${T.focusRing}}
  .supp .rc-media img{max-height:170px}
  #f{flex:0 0 auto;margin:8px 17px 0;padding:9px 0 1px;border-top:1px solid ${T.lineSoft};
     font-size:12px;color:${T.quote};font-variant-numeric:tabular-nums}
  #f:empty{display:none}

  .rz{position:absolute;right:0;bottom:0;width:20px;height:20px;cursor:nwse-resize}
  .rz::after{content:'';position:absolute;right:5px;bottom:5px;width:7px;height:7px;
     border-right:1.5px solid ${T.lineStrong};border-bottom:1.5px solid ${T.lineStrong}}
  .hd:focus-visible,.rz:focus-visible{outline:2px solid ${T.focusLine};outline-offset:-3px}
  @media (max-width:420px){
    .source,.response{margin-left:14px;margin-right:14px}.ask{padding-left:14px;padding-right:14px}
    .hd-copy small{display:none}.ask{grid-template-columns:1fr}.ask button{justify-self:end}
  }
${MARKDOWN_CSS}
${RICH_COMPOSER_CSS}
`;

export class Popover {
  /**
   * @param {object} o
   * @param {string} o.name      shadow host 标识（也用于 CSS 隔离）
   * @param {string} o.title     标题栏文字
   * @param {boolean} [o.input]  是否带输入框
   * @param {boolean} [o.showSource=true] 是否显示引用原文
   * @param {function} [o.onSubmit] 输入框提交回调 (question) => void
   * @param {boolean} [o.supplement] 是否提供与解释记录绑定的“我的补充”图文编辑区
   */
  constructor(o) {
    this.o = o;
    this.events = new EventScope();
    const sh = shadowHost(o.name, CSS, 2147483647);
    const modeIcon = o.name.includes('translate') ? 'translate' : 'explain';
    const sourceSection = o.showSource === false ? '' : `<section class="source">
      <div class="eyebrow">${t('comment_source_label', '引用原文')}</div><div class="src" id="src" data-more="${t('cf_popover_read_more', '继续阅读')}"></div>
      <button class="exp" id="exp" type="button" title="${t('cf_popover_expand_src', '展开原文')}" aria-label="${t('cf_popover_expand_src', '展开原文')}">${icon('expand')}</button>
    </section>`;
    const quickChipsHtml = o.input && Array.isArray(o.quickPrompts) && o.quickPrompts.length
      ? `<div class="quick-chips" id="quickChips" role="group" aria-label="${t('cf_quick_prompts_aria', '快捷提问')}" hidden>${o.quickPrompts.map((chip, idx) =>
        `<button type="button" class="qchip${chip.featured ? ' featured' : ''}" data-qchip="${idx}">${chip.label}</button>`).join('')}</div>`
      : '';
    sh.innerHTML += `<div class="card${o.input ? ' has-input' : ''}" id="c">
      <div class="hd" id="hd" tabindex="0" role="group" aria-label="${t('cf_popover_move_aria', '移动面板：方向键移动，Shift 加速')}" title="${t('cf_popover_move_title', '拖动或聚焦后按方向键移动面板')}">
        <span class="hd-lock"><span class="hd-seal">${brandMark()}</span>
          <span class="hd-copy"><b>${o.title}</b><small>ContextFlow</small></span></span>
        <span class="r"><button class="x" id="x" type="button" title="${t('qc_close', '关闭')}" aria-label="${t('qc_close', '关闭')}">${icon('close')}</button></span>
      </div>
      ${sourceSection}
      ${quickChipsHtml}
      ${o.input ? `<div class="ask"><div class="ask-field"><label for="q">${t('record_follow_up', '追问')}</label>
        <textarea id="q" rows="1" placeholder="${o.placeholder || ''}"></textarea></div>
        <button id="go">${icon('send')}<span>${o.submitLabel || t('cf_popover_ask', '提问')}</span></button>
      </div>` : ''}
      <section class="response"><div class="eyebrow">${icon(modeIcon)} ${t('cf_popover_result', '$1结果', o.title)}</div><div id="b" data-empty="${t('cf_popover_answer_placeholder', '答案会显示在这里')}"></div>
        <div id="again" style="display:none"><button id="re" type="button">${icon('retry')}<span>${t('cf_popover_reexplain', '重新解释')}</span></button></div></section>
      ${o.supplement ? `<section class="supp" id="supp"><div class="eyebrow">${t('cf_popover_supplement', '我的补充')}</div><div id="suppEditor"></div></section>` : ''}
      <div id="f"></div><div class="rz" id="rz" role="button" tabindex="0" aria-label="${t('cf_popover_resize_aria', '调整面板大小：方向键调整，Enter 复位')}" title="${t('cf_popover_resize_title', '拖动或按方向键调整大小；Enter 复位')}"></div>
    </div>`;
    this.sh = sh;
    this.$ = (id) => sh.getElementById(id);
    this.el = this.$('c');
    this.ui = loadUI();
    this.$('x').onclick = () => this.close();
    if (this.$('exp')) this.$('exp').onclick = () => this.toggleSrc();
    if (this.$('src')) this.$('src').onclick = () => this.toggleSrc();
    this.wireDrag();
    this.wireResize();
    this.el.addEventListener('keydown',e=>{
      if(e.key!=='Escape' || e.defaultPrevented)return;
      e.preventDefault();e.stopPropagation();this.close();
    });
    const submit = (refresh = false, meta = null) => {
      if (this.$('go')?.disabled) return;
      // 顶部提交、Enter 和底部重试共用错误处理与防重复提交状态。
      try {
        const promptText = meta?.prompt ?? this.question();
        const r = (refresh ? this.o.onRefresh : this.o.onSubmit)?.(promptText, meta || undefined);
        r?.catch?.((e) => this.body(`出错了：${e?.message || e}`, 'bad'));
      } catch (e) { this.body(`出错了：${e?.message || e}`, 'bad'); }
    };
    this.$('re').onclick = () => submit(true);

    if (o.supplement) {
      this.supplementComposer = new RichComposer(this.$('suppEditor'), {
        placeholder: t('cf_popover_supp_placeholder', '补充文字，或把原文图片粘贴到这里…'),
        onInput: (value) => this.supplementId
          && this.o.onSupplementInput?.(this.supplementId, value),
        onCommit: (value) => this.supplementId
          && this.o.onSupplementCommit?.(this.supplementId, value),
        onAsset: (file) => this.o.onAsset?.(file),
        resolveAsset: (id) => this.o.resolveAsset?.(id),
      });
    }

    this.chipOverrides = new Map();
    if (o.input) {
      const q = this.$('q');
      this.$('go').onclick = () => submit();
      q.addEventListener('input', () => {
        this.growInput();
        this.o.onQuestionChange?.(this.question());
      });
      q.addEventListener('keydown', (e) => {
        // Enter 提交，Shift+Enter 换行 —— 这是输入框的通用预期
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
      });
      const chipsWrap = this.$('quickChips');
      if (chipsWrap) {
        chipsWrap.addEventListener('click', (e) => {
          const btn = e.target.closest?.('[data-qchip]');
          if (!btn || btn.disabled) return;
          const idx = Number(btn.dataset.qchip);
          const override = this.chipOverrides.get(idx);
          if (override?.onAction) {
            override.onAction();
            return;
          }
          if (this.$('go')?.disabled) return;
          const chip = this.o.quickPrompts?.[idx];
          if (!chip?.prompt) return;
          // 输入框保留简洁短名（不外露长提示词），完整指令随 meta 传给提交回调
          q.value = chip.label;
          this.growInput();
          this.o.onQuestionChange?.(chip.prompt);
          submit(false, { prompt: chip.prompt, label: chip.label, chipId: chip.id || '' });
        });
      }
    }

    this.events.listen(document, 'click', (e) => {
      if (performance.now() - (this.openedAt ?? 0) < 400) return;   // 同一手势的收尾 click
      if (!e.target?.closest?.('[data-contextflow]')) this.close();
    });
  }

  /** @param {DOMRect} rect 选区位置  @param {string} [source] 顶部灰色引文 */
  open(rect, source = '') {
    if (this.disposed) return this;
    if (!this.open$) {
      let active = document.activeElement;
      while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
      this.returnFocus = active;
    }
    releaseTicker(this);
    this.anchorRect = rect;
    const src = this.$('src');
    if (src) {
      src.textContent = source ? quoteWrap(source) : '';
      // 每次打开都先收起：上一次展开过的状态带到新选区上会很怪
      src.className = source ? 'src clip' : 'src';
      this.setExpandState(false, !!source);
    }

    this.setUnpairedMode(false);
    this.el.classList.add('on');
    // 量一次是否真的被截断。必须在 .on 之后 —— 元素还没显示时 scrollHeight 是 0。
    if (source && src) src.classList.toggle('clipped', src.scrollHeight > src.clientHeight + 1);
    this.openedAt = performance.now();

    // 用户调过大小就沿用，没调过用默认宽 + 自适应高
    const { w, h } = this.ui;
    if (w) this.el.style.width = `${w}px`;
    if (h) this.el.style.height = `${h}px`;

    this.place(rect);
    return this;
  }

  /** 答案或图文补充改变高度后，重新把浮层夹回视口。 */
  reposition() {
    if (this.disposed) return this;
    clearTimeout(this.placeTimer);
    this.placeTimer = setTimeout(() => {
      if (this.open$) this.place(this.anchorRect);
    }, 0);
    return this;
  }

  /**
   * 定位：优先贴在选区下方，下方不够就翻到上方；再夹进视口。
   * 夹一次是必须的 —— 浮层现在可以被拉得很大，不夹住就会有一半在屏幕外，
   * 而它没有滚动条可言（fixed 定位）。
   */
  place(rect) {
    const r = this.el.getBoundingClientRect();
    const w = r.width || 460;
    const h = r.height || 260;
    let left = this.ui.x ?? Math.max(8, rect?.left ?? 8);
    let top;
    if (this.ui.y != null) {
      top = this.ui.y;
    } else {
      const below = (rect?.bottom ?? 0) + 10;
      top = below + h > innerHeight ? Math.max(8, (rect?.top ?? 0) - h - 10) : below;
    }
    this.el.style.left = `${Math.min(Math.max(8, left), Math.max(8, innerWidth - w - 8))}px`;
    this.el.style.top = `${Math.min(Math.max(8, top), Math.max(8, innerHeight - h - 8))}px`;
  }

  /** 引文展开 / 收起。默认收起 3 行，但要让人知道后面还有内容（见 .src.clip::after） */
  toggleSrc() {
    const el = this.$('src');
    if (!el?.textContent) return;
    const open = el.classList.contains('open');
    // 没溢出就没有可展开的东西，切换只会让布局无谓跳一下
    if (!open && !el.classList.contains('clipped')) return;
    el.className = `src ${open ? 'clip clipped' : 'open'}`;
    this.setExpandState(!open, true);
  }

  setExpandState(open, enabled = true) {
    const btn = this.$('exp');
    if (!btn) return;
    btn.innerHTML = icon(open ? 'collapse' : 'expand');
    btn.title = open ? t('cf_popover_collapse_src', '收起原文') : t('cf_popover_expand_src', '展开原文');
    btn.setAttribute('aria-label', btn.title);
    btn.disabled = !enabled;
  }

  /** 拖标题栏移动。位置记进 localStorage —— 每次都回到选区旁边反而烦人 */
  wireDrag() {
    const hd = this.$('hd');
    hd.addEventListener('keydown',e=>{
      if(e.target!==hd || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();const r=this.el.getBoundingClientRect(),step=e.shiftKey ? 50 : 20;
      this.ui={...this.ui,x:Math.min(Math.max(8,r.left+(e.key==='ArrowRight' ? step : e.key==='ArrowLeft' ? -step : 0)),Math.max(8,innerWidth-r.width-8)),
        y:Math.min(Math.max(8,r.top+(e.key==='ArrowDown' ? step : e.key==='ArrowUp' ? -step : 0)),Math.max(8,innerHeight-r.height-8))};
      this.place(this.anchorRect);saveUI(this.ui);
    });
    hd.addEventListener('mousedown', (e) => {
      if (this.disposed) return;
      if (e.target.closest('button')) return;      // 标题栏上的按钮不触发拖动
      e.preventDefault();
      this.gestureScope?.dispose(); const gesture = this.gestureScope = new EventScope();
      const r = this.el.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const move = (ev) => {
        const x = Math.min(Math.max(0, ev.clientX - dx), Math.max(0, innerWidth - r.width));
        const y = Math.min(Math.max(0, ev.clientY - dy), Math.max(0, innerHeight - 40));
        this.el.style.left = `${x}px`;
        this.el.style.top = `${y}px`;
        this.ui = { ...this.ui, x, y };
      };
      const up = () => {
        gesture.dispose(); if (this.gestureScope === gesture) this.gestureScope = null;
        if (!this.disposed) saveUI(this.ui);
      };
      gesture.listen(window, 'mousemove', move); gesture.listen(window, 'mouseup', up);
    });
  }

  /** 拖右下角缩放 */
  wireResize() {
    this.$('rz').addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(e.key))return;
      e.preventDefault();const r=this.el.getBoundingClientRect(),step=e.shiftKey ? 50 : 20;
      if(e.key==='Enter') {this.ui={...this.ui,w:null,h:null};this.el.style.width='';this.el.style.height='';}
      else {
        const w=Math.max(Math.min(MIN_W,innerWidth-16),Math.min(r.width+(e.key==='ArrowRight' ? step : e.key==='ArrowLeft' ? -step : 0),innerWidth-r.left-8));
        const h=Math.max(Math.min(MIN_H,innerHeight-16),Math.min(r.height+(e.key==='ArrowDown' ? step : e.key==='ArrowUp' ? -step : 0),innerHeight-r.top-8));
        this.ui={...this.ui,w,h};this.el.style.width=`${w}px`;this.el.style.height=`${h}px`;
      }
      this.place(this.anchorRect);saveUI(this.ui);
    });
    this.$('rz').addEventListener('mousedown', (e) => {
      if (this.disposed) return;
      e.preventDefault(); e.stopPropagation();
      this.gestureScope?.dispose(); const gesture = this.gestureScope = new EventScope();
      const r = this.el.getBoundingClientRect();
      const move = (ev) => {
        const w = Math.max(MIN_W, Math.min(ev.clientX - r.left, innerWidth - r.left - 8));
        const h = Math.max(MIN_H, Math.min(ev.clientY - r.top, innerHeight - r.top - 8));
        this.el.style.width = `${w}px`;
        this.el.style.height = `${h}px`;
        this.ui = { ...this.ui, w, h };
      };
      const up = () => {
        gesture.dispose(); if (this.gestureScope === gesture) this.gestureScope = null;
        if (!this.disposed) saveUI(this.ui);
      };
      gesture.listen(window, 'mousemove', move); gesture.listen(window, 'mouseup', up);
    });
  }

  /** 进度、错误和异常必须按纯文本显示，绝不解释其中的 Markdown / HTML。 */
  body(text, cls = '') {
    releaseTicker(this);
    const b = this.$('b'); b.replaceChildren(document.createTextNode(text || '')); b.className = cls;
    this.progressNodes = null;
    return this.reposition();
  }
  /** 切换未连接态：隐藏追问输入区与快捷芯片，防止出现可输入却必然失败的死路；高度跟随内容。 */
  setUnpairedMode(on) {
    this.el?.classList.toggle('unpaired', !!on);
    if (on) this.el.style.height = '';
    else if (this.ui?.h) this.el.style.height = `${this.ui.h}px`;
    const q = this.$('q');
    if (q) q.disabled = !!on;
    const go = this.$('go');
    if (go) go.disabled = !!on;
    if (on) this.setQuickPromptsVisible(false);
    return this;
  }
  /** 控制已连接态的快捷提问芯片显示。 */
  setQuickPromptsVisible(on) {
    const wrap = this.$('quickChips');
    if (wrap) wrap.hidden = !on || !this.o.quickPrompts?.length || this.el?.classList.contains('unpaired');
    return this;
  }
  /** 动态覆盖某枚快捷芯片的文案与点击行为（例如 D3 未授权笔记库时切换为「先授权笔记库」）。 */
  setQuickPromptState(index, state = null) {
    const btn = this.sh.querySelector(`[data-qchip="${index}"]`);
    const base = this.o.quickPrompts?.[index];
    if (!btn || !base) return this;
    if (!state) {
      this.chipOverrides.delete(index);
      btn.textContent = base.label;
      btn.title = '';
      btn.classList.toggle('featured', !!base.featured);
      btn.classList.remove('needs-auth');
      return this;
    }
    this.chipOverrides.set(index, state);
    btn.textContent = state.label || base.label;
    btn.title = state.title || '';
    btn.classList.toggle('featured', state.featured ?? false);
    btn.classList.toggle('needs-auth', !!state.needsAuth);
    return this;
  }
  /** 在回答下方附加操作引导卡（例如 Agent 提示未授权笔记库时给出直达设置按钮）。 */
  appendAnswerAction({ text = '', buttonLabel = '', onClick = null } = {}) {
    const b = this.$('b');
    if (!b || !buttonLabel || typeof onClick !== 'function') return this;
    b.querySelector('.answer-cta')?.remove();
    const bar = document.createElement('div');
    bar.className = 'answer-cta';
    bar.setAttribute('role', 'status');
    const copy = document.createElement('span');
    copy.textContent = text;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = buttonLabel;
    btn.onclick = () => onClick();
    bar.append(copy, btn);
    b.append(bar);
    return this.reposition();
  }
  /** 温和的非错误引导提示（例如尚未连接本地 AI 桌面端），支持价值说明、禁用态芯片预览与主/次/三动作。 */
  notice(message, {
    title = '', valuePitch = '', previewChips = null,
    ctaLabel = '', ctaHref = '', ctaSubtext = '', onCta = null,
    secondaryLabel = '', onSecondary = null,
    tertiaryLabel = '', onTertiary = null,
    hideInput = false,
  } = {}) {
    releaseTicker(this);
    if (hideInput) this.setUnpairedMode(true);
    const b = this.$('b');
    b.className = '';
    const box = document.createElement('div');
    box.className = 'unpaired-hint';
    box.setAttribute('role', 'status');
    if (title) {
      const strong = document.createElement('strong');
      strong.textContent = title;
      box.append(strong);
    }
    if (valuePitch) {
      const vp = document.createElement('p');
      vp.className = 'unpaired-value';
      vp.textContent = valuePitch;
      box.append(vp);
    }
    if (message) {
      const p = document.createElement('p');
      p.textContent = message;
      box.append(p);
    }
    if (Array.isArray(previewChips) && previewChips.length) {
      const chips = document.createElement('div');
      chips.className = 'unpaired-preview-chips';
      chips.setAttribute('aria-label', t('cf_quick_prompts_preview_aria', '连接桌面端后可用的快捷操作'));
      for (const chip of previewChips) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = true;
        btn.className = `qchip${chip.featured ? ' featured' : ''}`;
        btn.textContent = chip.label;
        chips.append(btn);
      }
      box.append(chips);
    }
    if ((ctaLabel && (ctaHref || typeof onCta === 'function'))
      || (secondaryLabel && typeof onSecondary === 'function')
      || (tertiaryLabel && typeof onTertiary === 'function')) {
      const actions = document.createElement('div');
      actions.className = 'unpaired-actions';
      if (ctaLabel && ctaHref) {
        const link = document.createElement('a');
        link.className = 'primary';
        link.dataset.act = 'download-desktop';
        link.href = ctaHref;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = ctaLabel;
        if (typeof onCta === 'function') link.onclick = () => onCta();
        actions.append(link);
      } else if (ctaLabel && typeof onCta === 'function') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'primary';
        btn.dataset.act = 'connect';
        btn.textContent = ctaLabel;
        btn.onclick = () => onCta();
        actions.append(btn);
      }
      if (secondaryLabel && typeof onSecondary === 'function') {
        const sec = document.createElement('button');
        sec.type = 'button';
        sec.className = 'secondary';
        sec.dataset.act = 'annotate-only';
        sec.textContent = secondaryLabel;
        sec.onclick = () => onSecondary();
        actions.append(sec);
      }
      if (tertiaryLabel && typeof onTertiary === 'function') {
        const tert = document.createElement('button');
        tert.type = 'button';
        tert.className = 'tertiary';
        tert.dataset.act = 'connect-installed';
        tert.textContent = tertiaryLabel;
        tert.onclick = () => onTertiary();
        actions.append(tert);
      }
      box.append(actions);
    }
    if (ctaSubtext) {
      const sub = document.createElement('p');
      sub.className = 'unpaired-subtext';
      sub.textContent = ctaSubtext;
      box.append(sub);
    }
    b.replaceChildren(box);
    this.progressNodes = null;
    return this.reposition();
  }
  /** 状态与秒数分别更新；计时不重建 DOM，也不触发浮层重新定位。 */
  progress(label, elapsed) {
    const b = this.$('b');
    if (!this.progressNodes) {
      const status = document.createTextNode(label);
      const time = document.createElement('span'); time.className = 'prog-time';
      const seconds = document.createTextNode(elapsed); time.append(seconds);
      b.replaceChildren(status, document.createTextNode('… '), time);
      b.className = 'prog';
      this.progressNodes = { status, seconds };
      this.reposition();
    } else {
      const { status, seconds } = this.progressNodes;
      if (status.data !== label) { status.data = label; this.reposition(); }
      if (seconds.data !== elapsed) seconds.data = elapsed;
    }
    return this;
  }
  /** Incomplete output stays plain text and is never a saved answer. */
  preview(text, label = '正在生成回答') {
    if (!this.progressNodes) this.progress(label, '');
    let preview = this.progressNodes.preview;
    if (!preview) {
      preview = document.createElement('div'); preview.className = 'stream-preview';
      preview.style.cssText = 'margin-top:12px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--cf-ink,inherit)';
      this.$('b').append(preview); this.progressNodes.preview = preview;
    }
    if (preview.textContent !== text) preview.textContent = text;
    return this.reposition();
  }
  /** 只有成功答案走安全 Markdown 预览；原始字符串仍由调用方原样持久化。 */
  answer(text) {
    releaseTicker(this);
    this.progressNodes = null;
    const b = this.$('b'); b.className = ''; renderMarkdownInto(b, text);
    return this.reposition();
  }
  /** 底部保留快捷入口，顶部提交按钮也可重新解释。 */
  showRefresh(on) { const el = this.$('again'); if (el) el.style.display = on ? 'block' : 'none'; return this; }
  submitState(label = '提问', busy = false) {
    const go = this.$('go');
    if (!go) return this;
    go.querySelector('span').textContent = label;
    go.disabled = busy || this.el?.classList.contains('unpaired');
    go.setAttribute('aria-busy', String(busy));
    this.$('re').disabled = busy;
    for (const chip of this.sh.querySelectorAll('.qchip')) chip.disabled = busy;
    return this;
  }
  /** 解释记录存在后才显示补充区；记录 id 用来与右侧栏绑定同一份内容。 */
  supplement(id, value = '') {
    if (this.disposed) return this;
    if (!this.supplementComposer) return this;
    if (this.supplementId && this.supplementId !== id) this.supplementComposer.commit();
    this.supplementId = id || null;
    this.$('supp').classList.toggle('on', !!id);
    this.supplementComposer.setValue(String(value ?? ''), true);
    return this.reposition();
  }
  /** 右侧栏输入时只镜像内容，不触发本侧 onInput，避免回环。 */
  setSupplementValue(id, value) {
    if (this.disposed) return this;
    if (this.supplementId === id) this.supplementComposer?.setValue(String(value ?? ''));
    return this.reposition();
  }
  foot(text) { this.$('f').textContent = text; return this; }
  question() { return this.o.input ? this.$('q').value.trim() : ''; }

  /**
   * 输入框随内容长高，上限取浮层高度的一半 —— 原来写死 120px，
   * 浮层拉大了输入框也还是那么小，长问题只能在一条缝里滚。
   */
  growInput() {
    const q = this.$('q');
    if (!q) return;
    const cap = Math.max(80, Math.round((this.el.getBoundingClientRect().height || 260) * 0.5));
    q.style.height = 'auto';
    q.style.height = `${Math.min(q.scrollHeight + 2, cap)}px`;
  }

  focus(value = '') {
    if (this.disposed) return this;
    if (!this.o.input) return this;
    const q = this.$('q');
    q.value = String(value ?? '');
    q.style.height = 'auto';
    this.growInput();
    clearTimeout(this.focusTimer);
    this.focusTimer = setTimeout(() => { if (!this.disposed && this.open$) q.focus(); }, 0);
    return this;
  }

  close({ restoreFocus = true, commit = true } = {}) {
    clearTimeout(this.focusTimer); clearTimeout(this.placeTimer); this.gestureScope?.dispose(); this.gestureScope = null;
    releaseTicker(this);
    if (commit && this.open$ && this.supplementId) this.supplementComposer?.commit();
    const shouldRestore = restoreFocus && !!this.sh?.activeElement;
    this.el?.classList.remove('on');
    if (shouldRestore && this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
  }
  get open$() { return !!this.el?.classList.contains('on'); }

  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.events.dispose();
    this.close({ restoreFocus: false, commit: false }); clearTimeout(this.supplementComposer?.saveTimer);
    this.returnFocus = null;
    releaseThemeHost(this.sh.host); this.sh.host.remove();
  }
}

/**
 * 跑秒进度：短请求也有 2~3 秒，没有反馈会让人以为没响应。
 * label 可中途改写 —— 本地 agent 一次要几十秒，中间要能报"排队中""正在读笔记库"，
 * 否则一个不动的秒表和卡死没有区别。
 */
export function ticker(pop, label = '思考中') {
  releaseTicker(pop);
  const t0 = performance.now();
  let cur = label, interval, stopped = false;
  const write = () => {
    if (stopped || !tk.current) return;
    if (!pop.open$) { releaseTicker(pop); return; }
    pop.progress(cur, `${Math.floor((performance.now() - t0) / 1000)}s`);
  };
  const tk = {
    get current() { return tickers.get(pop) === tk; },
    label: (text) => { if (text && text !== cur) { cur = text; write(); } },
    // stop 保留显示权供完成回调检查；open/body/answer/close 或下次 ticker 才交接。
    stop: () => {
      stopped = true;
      clearInterval(interval);
      // 后台任务稍后完成时仍返回总耗时，不能冻结在切换浮层的那一刻。
      return (performance.now() - t0).toFixed(0);
    },
  };
  tickers.set(pop, tk);
  write();
  if (tk.current) interval = setInterval(write, 1000);
  return tk;
}
