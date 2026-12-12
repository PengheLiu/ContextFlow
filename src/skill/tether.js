// 阅读区 ↔ 记录区空间虚线指引（Spatial Hairline Tether）。
//
// 仅在悬停或双向跳转的瞬间绘制单条极细贝塞尔虚线，常态零干扰：
// - 高亮位于行末：从原文右缘柔和弧线连向侧栏卡片左边框；
// - 高亮位于行中（右侧仍有同行文字）：沿行间下缘空白引出至段落右缘后再弧线连向侧栏，不遮挡字符；
// - 原文滚出视口外：在侧栏左缘给出克制的方向指示胶囊（「↑ 原文在上方」/「↓ 原文在下方」）。
import { T, shadowHost, releaseThemeHost } from './theme.js';
import { EventScope } from './event-scope.js';

const STROKE_COLORS = {
  yellow: '#d97706',
  green: '#16a34a',
  blue: '#2563eb',
  pink: '#db2777',
  explain: 'var(--cf-accent)',
  translate: 'var(--cf-blue)',
};

const CSS = `
  :host{pointer-events:none!important}
  .layer{
    position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;overflow:visible;
    opacity:0;transition:opacity .18s ${T.easeOut};
  }
  .layer.on{opacity:1}
  svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  .glow{display:none}
  .curve{
    fill:none;stroke:var(--tether-color,${T.accent});stroke-width:1;stroke-linecap:round;
    stroke-dasharray:3 3.5;opacity:.68;animation:cf-dash-flow 1.4s linear infinite;
  }
  .halo{fill:var(--tether-color,${T.accent});opacity:.12}
  .dot{fill:var(--tether-color,${T.accent});stroke:${T.paperRaised};stroke-width:1.1}
  @keyframes cf-dash-flow{from{stroke-dashoffset:13}to{stroke-dashoffset:0}}

  .edge-pill{
    position:fixed;display:none;align-items:center;gap:5px;
    padding:4px 9px;border-radius:999px;
    border:1px solid ${T.line};background:${T.glassRaised};
    backdrop-filter:blur(14px) saturate(150%);-webkit-backdrop-filter:blur(14px) saturate(150%);
    box-shadow:inset 0 1px 0 ${T.specular},${T.shadowControl};
    color:${T.inkSoft};font:600 11px/1.3 ${T.sans};white-space:nowrap;
    transform:translate(-100%,-50%);
  }
  .edge-pill.on{display:inline-flex}
  .edge-pill .arrow{color:var(--tether-color,${T.accent});font:700 11px/1 ${T.mono}}
  @media (prefers-reduced-motion:reduce){
    .curve{animation:none!important}
    .layer{transition:none!important}
  }
`;

export function tetherColorFor(style) {
  return STROKE_COLORS[style] || STROKE_COLORS.explain;
}

/** 计算从原文边缘 (x1,y1) 到侧栏卡片左缘 (x2,y2) 的三次贝塞尔路径 */
export function bezierPath(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const ctrl = Math.max(36, Math.min(160, Math.abs(dx) * 0.45));
  const c1x = x1 + (dx >= 0 ? ctrl : -ctrl);
  const c2x = x2 - (dx >= 0 ? ctrl : -ctrl);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${y1.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

/**
 * 当高亮位于段落行中（右侧仍有正文字符）时，先沿行间底部空白水平引出至段落右缘 marginX，
 * 再平滑弧线连接侧栏卡片，避免虚线斜穿正文字形。
 */
export function routedTetherPath(x1, y1, x2, y2, marginX) {
  const mx = Math.min(Math.max(x1 + 10, marginX), x2 - 22);
  if (mx <= x1 + 10) return bezierPath(x1, y1, x2, y2);
  const dx = x2 - mx;
  const ctrl = Math.max(24, Math.min(120, Math.abs(dx) * 0.48));
  const c1x = mx + ctrl;
  const c2x = x2 - ctrl;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${mx.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${y1.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export class SpatialTether {
  /**
   * @param {{
   *   sourceRectOf?:(id:string)=>DOMRect|null,
   *   sourceMetaOf?:(id:string)=>{rect:DOMRect,blockRight:number}|null,
   *   targetRectOf:(id:string)=>DOMRect|null,
   *   colorOf:(id:string)=>string,
   *   panelBounds:()=>{open:boolean,left:number,top:number,bottom:number}|null
   * }} hooks
   */
  constructor(hooks) {
    this.hooks = hooks;
    this.events = new EventScope();
    const sh = shadowHost('tether', CSS, 2147483647);
    sh.host.style.pointerEvents = 'none';
    sh.innerHTML += `<div class="layer" id="layer" aria-hidden="true">
      <svg id="svg">
        <path class="glow" id="glow" d=""></path>
        <path class="curve" id="curve" d=""></path>
        <circle class="halo" id="haloA" cx="-20" cy="-20" r="4"></circle>
        <circle class="dot" id="dotA" cx="-20" cy="-20" r="2"></circle>
        <circle class="halo" id="haloB" cx="-20" cy="-20" r="4"></circle>
        <circle class="dot" id="dotB" cx="-20" cy="-20" r="2"></circle>
      </svg>
      <div class="edge-pill" id="pill"><span class="arrow" id="pillArrow"></span><span id="pillText"></span></div>
    </div>`;
    this.sh = sh;
    this.$ = (id) => sh.getElementById(id);
    this.layer = this.$('layer');
    this.previewId = null;
    this.lockedId = null;
    this.lockUntil = 0;
    this.rafId = 0;
    this.disposed = false;

    const sync = () => { if (this.activeId) this.draw(); };
    this.events.listen(window, 'scroll', sync, { passive: true, capture: true });
    this.events.listen(window, 'resize', sync, { passive: true });
  }

  get activeId() { return this.previewId || this.lockedId; }

  preview(id) {
    if (this.disposed) return;
    this.previewId = id || null;
    if (!this.activeId) { this.hide(); return; }
    this.draw();
  }

  clearPreview(id = null) {
    if (id && this.previewId !== id) return;
    this.previewId = null;
    if (!this.lockedId) this.hide();
    else this.draw();
  }

  /** 双向跳转后锁定连线并在平滑滚动期间逐帧追踪，结束后自动淡出 */
  lock(id, durationMs = 1750) {
    if (this.disposed || !id) return;
    this.lockedId = id;
    this.lockUntil = (globalThis.performance?.now?.() ?? Date.now()) + durationMs;
    this.draw();
    this.startTracking();
  }

  unlock() {
    this.lockedId = null;
    this.lockUntil = 0;
    this.stopTracking();
    if (!this.previewId) this.hide();
    else this.draw();
  }

  startTracking() {
    if (this.rafId || typeof requestAnimationFrame !== 'function') return;
    const step = () => {
      this.rafId = 0;
      if (this.disposed) return;
      const now = globalThis.performance?.now?.() ?? Date.now();
      if (this.lockedId && now >= this.lockUntil) {
        this.lockedId = null;
        if (!this.previewId) { this.hide(); return; }
      }
      if (!this.activeId) { this.hide(); return; }
      this.draw();
      if (this.lockedId) this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  stopTracking() {
    if (this.rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  hide() {
    this.layer?.classList.remove('on');
    this.$('pill')?.classList.remove('on');
  }

  draw() {
    if (this.disposed) return;
    const id = this.activeId;
    if (!id) return this.hide();
    const panel = this.hooks.panelBounds?.();
    if (!panel || !panel.open) return this.hide();
    const target = this.hooks.targetRectOf?.(id);
    if (!target || (!target.width && !target.height)) return this.hide();
    // 侧栏卡片若自身滚出了侧栏可视区，不强行画穿顶栏/底栏
    if (target.bottom < panel.top + 4 || target.top > panel.bottom - 4) return this.hide();

    const color = tetherColorFor(this.hooks.colorOf?.(id));
    this.layer.style.setProperty('--tether-color', color);

    const vh = globalThis.innerHeight || 900;
    const x2 = Math.max(24, Math.min(Math.max(panel.left + 2, target.left + 1), panel.left + 44));
    const y2 = Math.min(Math.max(panel.top + 14, target.top + Math.min(target.height * 0.28, 26)), panel.bottom - 14);
    const meta = this.hooks.sourceMetaOf?.(id);
    const src = meta?.rect || this.hooks.sourceRectOf?.(id);
    if (!src || (!src.width && !src.height)) return this.hide();
    const blockRight = typeof meta?.blockRight === 'number' ? meta.blockRight : src.right;
    const lineRight = typeof meta?.lineRight === 'number' ? meta.lineRight : src.right;
    const trailingOnLine = Boolean(meta?.trailingOnLine);

    const offAbove = src.bottom < 8;
    const offBelow = src.top > vh - 8;
    const pill = this.$('pill');

    if (offAbove || offBelow) {
      const pillX = Math.max(120, panel.left - 16);
      pill.style.left = `${Math.round(pillX)}px`;
      pill.style.top = `${Math.round(y2)}px`;
      this.$('pillArrow').textContent = offAbove ? '↑' : '↓';
      this.$('pillText').textContent = offAbove ? '原文在上方' : '原文在下方';
      pill.classList.add('on');
      const d = `M ${(pillX + 2).toFixed(1)} ${y2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      this.$('glow').setAttribute('d', d);
      this.$('curve').setAttribute('d', d);
      this.$('haloA').setAttribute('cx', '-20'); this.$('dotA').setAttribute('cx', '-20');
      this.$('haloB').setAttribute('cx', x2.toFixed(1)); this.$('haloB').setAttribute('cy', y2.toFixed(1));
      this.$('dotB').setAttribute('cx', x2.toFixed(1)); this.$('dotB').setAttribute('cy', y2.toFixed(1));
      this.layer.classList.add('on');
      return;
    }

    pill.classList.remove('on');
    const x1 = Math.min(trailingOnLine ? src.right : src.right + 4, x2 - 18);
    if (x1 <= 4 || x2 - x1 < 14) return this.hide();
    // 行中选区沿底部行间空白贴边引出，不斜穿同行右侧正文；短标题/行末选区居中引出，若垂直落差大则先水平走出正文列再转折
    const rawY1 = trailingOnLine ? src.bottom + 2 : src.top + src.height / 2;
    const y1 = Math.min(Math.max(10, rawY1), vh - 10);
    const columnClearX = blockRight < x2 - 22 ? blockRight + 8 : (lineRight < x2 - 22 ? lineRight + 8 : 0);
    const shouldRoute = columnClearX > x1 + 14 && (trailingOnLine || (blockRight - src.right > 28 && Math.abs(y2 - y1) > 28));
    const pathD = shouldRoute
      ? routedTetherPath(x1, y1, x2, y2, columnClearX)
      : bezierPath(x1, y1, x2, y2);

    this.$('glow').setAttribute('d', pathD);
    this.$('curve').setAttribute('d', pathD);
    this.$('haloA').setAttribute('cx', x1.toFixed(1)); this.$('haloA').setAttribute('cy', y1.toFixed(1));
    this.$('dotA').setAttribute('cx', x1.toFixed(1)); this.$('dotA').setAttribute('cy', y1.toFixed(1));
    this.$('haloB').setAttribute('cx', x2.toFixed(1)); this.$('haloB').setAttribute('cy', y2.toFixed(1));
    this.$('dotB').setAttribute('cx', x2.toFixed(1)); this.$('dotB').setAttribute('cy', y2.toFixed(1));
    this.layer.classList.add('on');
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopTracking();
    this.events.dispose();
    releaseThemeHost(this.sh.host);
    this.sh.host.remove();
  }
}
