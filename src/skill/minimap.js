// 文章边缘批注热力标尺（Document Edge Annotation Minimap）。
//
// 借鉴 IDE Error-Stripe 与 Readwise Reader：
// 在正文右缘用一条 12px 极细标尺映射整篇文章的所有高亮、解释与翻译位置，
// 配视口位置指示胶囊；悬停色块浮出微预览并与正文/侧栏联动，点击一键跳转。
import { T, shadowHost, releaseThemeHost } from './theme.js';
import { EventScope } from './event-scope.js';
import { t } from '../core/i18n.js';

const TICK_COLORS = {
  yellow: '#eab308',
  green: '#22c55e',
  blue: '#3b82f6',
  pink: '#ec4899',
  explain: 'var(--cf-accent)',
  translate: 'var(--cf-blue)',
};

const CSS = `
  .rail{
    position:fixed;top:128px;bottom:44px;right:4px;width:14px;z-index:2;
    display:none;pointer-events:auto;user-select:none;
    transition:right .26s ${T.easeOut},opacity .2s ${T.easeOut};
  }
  .rail.on{display:block}
  .track{
    position:absolute;inset:0 3px;border-radius:999px;
    background:${T.hover};opacity:.55;
    transition:opacity .18s ${T.easeOut};
  }
  .rail:hover .track{opacity:1}
  .lens{
    position:absolute;left:2px;right:2px;min-height:18px;border-radius:999px;
    background:${T.lineStrong};opacity:.26;pointer-events:none;
    transition:top 80ms linear,height 80ms linear;
  }
  .tick{
    all:unset;position:absolute;right:1px;width:10px;height:6px;padding:3px 0;
    box-sizing:content-box;cursor:pointer;transform:translateY(-50%);
    display:flex;align-items:center;justify-content:flex-end;
  }
  .tick::before{
    content:'';display:block;width:7px;height:3.5px;border-radius:999px;
    background:var(--tick-color,${T.accent});opacity:.88;
    box-shadow:0 0 0 1px ${T.paperRaised};
    transition:width .26s ${T.spring},height .26s ${T.spring},opacity .16s ${T.easeOut};
  }
  .tick:hover::before,.tick.active::before,.tick:focus-visible::before{
    width:13px;height:5px;opacity:1;
  }
  .tick:focus-visible{outline:2px solid ${T.focusLine};outline-offset:1px;border-radius:4px}
  .tip{
    position:fixed;right:24px;display:none;max-width:240px;padding:6px 10px;
    border-radius:9px;border:1px solid ${T.line};background:${T.glassRaised};
    backdrop-filter:blur(16px) saturate(160%);-webkit-backdrop-filter:blur(16px) saturate(160%);
    box-shadow:inset 0 1px 0 ${T.specular},${T.shadowControl};
    color:${T.inkSoft};font:11.5px/1.45 ${T.sans};pointer-events:none;
    transform:translateY(-50%);white-space:normal;overflow-wrap:anywhere;
  }
  .tip.on{display:block;animation:cf-tip-in .18s ${T.spring}}
  @keyframes cf-tip-in{from{opacity:0;transform:translateY(-50%) translateX(4px)}to{opacity:1;transform:translateY(-50%)}}
  .tip-head{
    display:flex;align-items:center;gap:5px;margin-bottom:2px;
    font:600 10px/1.2 ${T.mono};letter-spacing:.06em;color:${T.quote};
  }
  .tip-dot{width:6px;height:6px;border-radius:50%;background:var(--tip-color,${T.accent});flex:none}
  .tip-text{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  @media (max-width:520px){.rail{display:none!important}}
  @media (prefers-reduced-motion:reduce){
    .rail,.tick::before,.tip,.lens{transition:none!important;animation:none!important}
  }
`;

const typeLabel = (kind) => ({
  highlight: t('btn_annotate', '批注'),
  explain: t('cf_kind_ai_explain', 'AI 解释'),
  translate: t('btn_translate', '翻译'),
})[kind] || t('btn_annotate', '批注');

export class AnnotationMinimap {
  /**
   * @param {{
   *   onJump:(id:string)=>void,
   *   onHover?:(id:string|null)=>void,
   * }} handlers
   */
  constructor(handlers) {
    this.h = handlers;
    this.events = new EventScope();
    const sh = shadowHost('minimap', CSS, 2147483644);
    sh.innerHTML += `<nav class="rail" id="rail" aria-label="${t('cf_minimap_aria', '文章批注分布标尺')}">
      <div class="track" aria-hidden="true"></div>
      <div class="lens" id="lens" aria-hidden="true"></div>
      <div id="ticks"></div>
      <div class="tip" id="tip" role="tooltip"><div class="tip-head"><span class="tip-dot"></span><span id="tipKind"></span></div><div class="tip-text" id="tipText"></div></div>
    </nav>`;
    this.sh = sh;
    this.$ = (id) => sh.getElementById(id);
    this.rail = this.$('rail');
    this.ticksEl = this.$('ticks');
    this.tip = this.$('tip');
    this.rightOffset = 0;
    this.entries = [];
    this.rafId = 0;
    this.disposed = false;

    const scheduleLens = () => {
      if (this.rafId || this.disposed) return;
      const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
      this.rafId = raf(() => { this.rafId = 0; if (!this.disposed) this.updateLens(); });
    };
    this.events.listen(window, 'scroll', scheduleLens, { passive: true });
    this.events.listen(window, 'resize', () => { if (!this.disposed) this.render(this.entries); }, { passive: true });
  }

  /** 跟随右侧栏展开/收起和拖拽宽度移动，紧贴正文右缘 */
  setRightOffset(px = 0) {
    if (this.disposed) return;
    this.rightOffset = Math.max(0, Math.round(px));
    this.rail.style.right = `${this.rightOffset + 4}px`;
    this.tip.style.right = `${this.rightOffset + 24}px`;
  }

  /**
   * @param {Array<{id:string,ratio:number,style:string,kind:string,label:string}>} entries
   */
  render(entries = []) {
    if (this.disposed) return;
    this.entries = entries;
    const show = entries.length > 0 && (globalThis.innerWidth || 1280) > 520;
    this.rail.classList.toggle('on', show);
    if (!show) { this.ticksEl.replaceChildren(); this.hideTip(); return; }

    const frag = document.createDocumentFragment();
    entries.forEach((entry, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tick';
      btn.dataset.id = entry.id;
      const pct = Math.max(1, Math.min(99, entry.ratio * 100));
      btn.style.top = `${pct.toFixed(2)}%`;
      btn.style.setProperty('--tick-color', TICK_COLORS[entry.style] || TICK_COLORS.explain);
      const kindText = typeLabel(entry.kind);
      btn.setAttribute('aria-label', t('cf_minimap_jump_aria', '跳到第 $1 条$2：$3', index + 1, kindText, entry.label));
      btn.addEventListener('mouseenter', () => {
        this.showTip(btn, `${String(index + 1).padStart(2, '0')} · ${kindText}`, entry.label, TICK_COLORS[entry.style] || TICK_COLORS.explain);
        this.h.onHover?.(entry.id);
      });
      btn.addEventListener('mouseleave', () => {
        this.hideTip();
        this.h.onHover?.(null);
      });
      btn.addEventListener('focus', () => {
        this.showTip(btn, `${String(index + 1).padStart(2, '0')} · ${kindText}`, entry.label, TICK_COLORS[entry.style] || TICK_COLORS.explain);
      });
      btn.addEventListener('blur', () => this.hideTip());
      btn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.hideTip();
        this.h.onJump?.(entry.id);
      });
      frag.append(btn);
    });
    this.ticksEl.replaceChildren(frag);
    this.updateLens();
  }

  setActiveIds(ids) {
    if (this.disposed) return;
    for (const btn of this.ticksEl.querySelectorAll('.tick')) {
      btn.classList.toggle('active', !!ids?.has?.(btn.dataset.id));
    }
  }

  showTip(btn, kindText, snippet, color) {
    const r = btn.getBoundingClientRect?.();
    if (!r) return;
    this.tip.style.setProperty('--tip-color', color);
    this.tip.style.top = `${Math.round(r.top + r.height / 2)}px`;
    this.tip.style.right = `${this.rightOffset + 24}px`;
    this.$('tipKind').textContent = kindText;
    this.$('tipText').textContent = snippet || t('cf_saved_reading_record', '已保存的阅读记录');
    this.tip.classList.add('on');
  }

  hideTip() { this.tip?.classList.remove('on'); }

  updateLens() {
    const doc = document.documentElement;
    const vh = globalThis.innerHeight || 800;
    const sh = Math.max(vh, doc?.scrollHeight || document.body?.scrollHeight || vh);
    const sy = Math.max(0, globalThis.scrollY || doc?.scrollTop || 0);
    const topPct = Math.min(96, (sy / sh) * 100);
    const hPct = Math.max(4, Math.min(100 - topPct, (vh / sh) * 100));
    const lens = this.$('lens');
    if (lens) {
      lens.style.top = `${topPct.toFixed(1)}%`;
      lens.style.height = `${hPct.toFixed(1)}%`;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.events.dispose();
    releaseThemeHost(this.sh.host);
    this.sh.host.remove();
  }
}
