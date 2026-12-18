// 高亮渲染：CSS Custom Highlight API，零 DOM 侵入。
// 已在 arxiv.org/html/ 实页确认 CSS.highlights 可用（Chromium 105+）。
//
// 代价：高亮不是真实 DOM 节点，拿不到 click 事件 —— 用 caretPositionFromPoint
// 做命中测试补上（见 hitTest）。换来的好处是绝不改动页面 DOM，
// 不会被 React/Vue 的 re-render 冲掉，也不触发页面自身的 MutationObserver。

export const COLORS = {
  yellow: 'rgba(255, 214, 10, .45)',
  green: 'rgba(52, 199, 89, .35)',
  blue: 'rgba(10, 132, 255, .30)',
  pink: 'rgba(255, 55, 95, .30)',
};

// 暗色不是把日间颜色直接加深：在暖炭灰页面上降低亮度与透明度，
// 才不会像荧光笔发光。键与 COLORS 严格一致，工具条和正文可一一对应。
export const DARK_COLORS = {
  yellow: 'rgba(245, 194, 66, .32)',
  green: 'rgba(72, 175, 110, .30)',
  blue: 'rgba(80, 150, 235, .30)',
  pink: 'rgba(224, 94, 133, .29)',
};

// 查询标记：解释 / 翻译在原文留下的痕迹，点它可跳到右侧对应条目。
// 刻意不并进 COLORS —— 工具条的色板按钮是 Object.keys(COLORS) 生成的，
// 混进去会凭空多出两个可选"颜色"。
// 1px 细线 + .28em 偏移，减少对正文基线的干扰。
export const MARKS = {
  explain: {
    line: 'dotted', color: 'rgba(180, 83, 9, .92)', tint: 'rgba(180, 83, 9, .10)',
    darkColor: 'rgba(226, 160, 93, .92)', darkTint: 'rgba(226, 160, 93, .10)',
  },
  translate: {
    line: 'dashed', color: 'rgba(37, 99, 235, .86)', tint: 'rgba(37, 99, 235, .09)',
    darkColor: 'rgba(126, 173, 239, .92)', darkTint: 'rgba(126, 173, 239, .10)',
  },
};

/** 「进行中」标记：提交解释的那一刻就画在原文上。 */
export const PENDING_MARK = {
  line: 'dotted', color: 'rgba(180, 83, 9, .48)', tint: 'rgba(180, 83, 9, .06)',
  darkColor: 'rgba(226, 160, 93, .58)', darkTint: 'rgba(226, 160, 93, .065)',
};

// 定位闪烁、有批注细下划线与悬停联动：
// - noted 通道只加 1px 细下划线，不改高亮背景色相，一眼区分“写过想法”和“纯高亮”
// - hover 通道不覆盖 background，保留原高亮色相（黄/绿/蓝/粉），仅以清晰下划线提示命中
const FLASH = 'rgba(190, 60, 12, .38)';
const DARK_FLASH = 'rgba(255, 114, 56, .34)';
const NOTED_LINE = 'rgba(120, 90, 42, .62)';
const DARK_NOTED_LINE = 'rgba(232, 206, 168, .58)';
const HOVER_LINE = 'rgba(20, 20, 19, .62)';
const DARK_HOVER_LINE = 'rgba(247, 247, 245, .72)';

const ALL_MARKS = { ...MARKS, pending: PENDING_MARK };

/** 样式名 → CSS highlight 通道名。标记加 mark- 前缀，避免与颜色重名。 */
const chan = (style) => (ALL_MARKS[style] ? `mark-${style}` : (COLORS[style] ? style : 'yellow'));

// 所有基础通道名（不含叠加通道 noted / hover / flash）。
const CHANNELS = [...Object.keys(ALL_MARKS).map((m) => `mark-${m}`), ...Object.keys(COLORS)];

export function supported() {
  return typeof CSS !== 'undefined' && !!CSS.highlights && typeof Highlight === 'function';
}

export class Highlighter {
  constructor() {
    this.items = new Map(); // id -> { range, channel, noted }
    this._styled = false;
    this._dark = null;      // 三态：null = 页面明暗未知，退回系统偏好
    this._styleEl = null;
  }

  /**
   * 标记色板跟谁走：面板 UI 按页面实测背景判定明暗（theme.js 的 pageTheme），
   * 系统 prefers-color-scheme 只是页面无法判定时的兜底。
   * @param {boolean|null} dark 页面实测明暗；null = 未知
   */
  setDark(dark) {
    if (this._dark === dark) return;
    this._dark = dark;
    if (this._styleEl) this._styleEl.textContent = this._styleText();
  }

  _styleText() {
    const rules = (colors, dark = false) => [
      ...Object.entries(colors).map(([name, bg]) =>
        `::highlight(contextflow-${name}){background:${bg};color:inherit;}`),
      ...Object.entries(ALL_MARKS).map(([name, m]) =>
        `::highlight(contextflow-mark-${name}){color:inherit;background:${dark ? m.darkTint : m.tint};`
        + `text-decoration:underline ${m.line};text-decoration-color:${dark ? m.darkColor : m.color};`
        + `text-decoration-thickness:1px;text-underline-offset:.28em;}`),
      `::highlight(contextflow-noted){color:inherit;text-decoration:underline solid ${dark ? DARK_NOTED_LINE : NOTED_LINE};text-decoration-thickness:1px;text-underline-offset:.28em;}`,
      `::highlight(contextflow-hover){color:inherit;text-decoration:underline solid ${dark ? DARK_HOVER_LINE : HOVER_LINE};text-decoration-thickness:1.5px;text-underline-offset:.28em;}`,
      `::highlight(contextflow-flash){background:${dark ? DARK_FLASH : FLASH};color:inherit;}`,
    ].join('\n');
    if (this._dark === true) return rules(DARK_COLORS, true);
    if (this._dark === false) return rules(COLORS);
    return `${rules(COLORS)}\n@media (prefers-color-scheme:dark){\n${rules(DARK_COLORS, true)}\n}`;
  }

  _ensureStyles() {
    if (this._styled) return;
    const style = document.createElement('style');
    style.setAttribute('data-contextflow', 'styles');
    style.textContent = this._styleText();
    document.head.appendChild(style);
    this._styleEl = style;
    this._styled = true;
  }

  /** @param {string} style 颜色名（yellow…）或标记名（explain / translate） */
  set(id, range, style = 'yellow', { noted = false } = {}) {
    this.items.set(id, { range, channel: chan(style), noted: !!noted });
  }

  /** 更新已有高亮是否附带文字批注，触发叠加下划线重绘。 */
  setNoted(id, noted) {
    const it = this.items.get(id);
    if (!it || it.noted === !!noted) return;
    it.noted = !!noted;
    this.render();
  }

  delete(id) { this.items.delete(id); }

  clear() {
    this.items.clear();
    if (typeof CSS === 'undefined' || !CSS.highlights) return;
    for (const name of CHANNELS) CSS.highlights.delete(`contextflow-${name}`);
    CSS.highlights.delete('contextflow-noted');
    CSS.highlights.delete('contextflow-hover');
    CSS.highlights.delete('contextflow-flash');
    this._hoverId = null;
  }

  /** 按通道分组重建 Highlight 对象。每次增删后调用一次即可。 */
  render() {
    this._ensureStyles();
    const byChannel = new Map();
    const notedRanges = [];
    for (const { range, channel, noted } of this.items.values()) {
      let arr = byChannel.get(channel);
      if (!arr) byChannel.set(channel, arr = []);
      arr.push(range);
      if (noted && COLORS[channel]) notedRanges.push(range);
    }
    for (const name of CHANNELS) {
      const ranges = byChannel.get(name);
      if (ranges && ranges.length) {
        CSS.highlights.set(`contextflow-${name}`, new Highlight(...ranges));
      } else {
        CSS.highlights.delete(`contextflow-${name}`);
      }
    }
    if (notedRanges.length) {
      CSS.highlights.set('contextflow-noted', new Highlight(...notedRanges));
    } else {
      CSS.highlights.delete('contextflow-noted');
    }
  }

  /** 视口坐标 → 命中的高亮 id。重叠时返回最短的那个（最具体）。 */
  hitTest(x, y) {
    let node = null, offset = 0;
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (p) { node = p.offsetNode; offset = p.offset; }
    } else if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (r) { node = r.startContainer; offset = r.startOffset; }
    }
    if (!node) return null;

    let hitId = null, hitLen = Infinity;
    for (const [id, { range }] of this.items) {
      let inside = false;
      try { inside = range.isPointInRange(node, offset); } catch { /* 跨文档等异常，忽略 */ }
      if (!inside) continue;
      const len = String(range).length;
      if (len < hitLen) { hitLen = len; hitId = id; }
    }
    return hitId;
  }

  /** 侧栏悬停或连线预览时柔和点亮原文，保留原色相不改色 */
  setHover(id) {
    if (this._hoverId === id) return;
    this._hoverId = id || null;
    if (typeof CSS === 'undefined' || !CSS.highlights) return;
    if (!id) { CSS.highlights.delete('contextflow-hover'); return; }
    const it = this.items.get(id);
    if (!it) { CSS.highlights.delete('contextflow-hover'); return; }
    this._ensureStyles();
    CSS.highlights.set('contextflow-hover', new Highlight(it.range));
  }

  clearHover() { this.setHover(null); }

  /** 返回某条记录对应的原始 Range，用于已有高亮一键追问/翻译 */
  rangeOf(id) {
    const it = this.items.get(id);
    return it ? it.range : null;
  }

  /**
   * 为虚线指引选择最佳锚点碎片：在多行高亮里优先取当前视口内最靠右的碎片，
   * 这样曲线总是精准接在可见正文边缘，不会连到空白矩形角上。
   */
  anchorRectOf(id) {
    const it = this.items.get(id);
    if (!it) return null;
    try {
      const rects = Array.from(it.range.getClientRects?.() || []).filter((r) => r.width || r.height);
      if (!rects.length) return this.rectOf(id);
      const vh = globalThis.innerHeight || 900;
      const visible = rects.filter((r) => r.bottom > 0 && r.top < vh);
      const pool = visible.length ? visible : rects;
      return pool.reduce((best, r) => (r.right > best.right ? r : best), pool[0]);
    } catch { return this.rectOf(id); }
  }

  /**
   * 返回锚点矩形、所在块级容器右缘、同行最右缘及右侧是否仍有同行正文，
   * 以便虚线避开同行字符或下方段落，只在空白走廊中连接侧栏。
   */
  anchorMetaOf(id) {
    const rect = this.anchorRectOf(id);
    if (!rect) return null;
    const it = this.items.get(id);
    let blockRight = rect.right;
    let lineRight = rect.right;
    let trailingOnLine = false;
    try {
      let block = it?.range?.endContainer;
      if (block && block.nodeType !== 1) block = block.parentElement;
      while (block && block !== document.body && block !== document.documentElement) {
        const display = typeof getComputedStyle === 'function' ? getComputedStyle(block).display : 'block';
        if (display && !display.startsWith('inline')) {
          const br = block.getBoundingClientRect?.();
          if (br && br.width) { blockRight = br.right; break; }
        }
        block = block.parentElement;
      }
      if (block && it?.range && typeof document.createRange === 'function') {
        const tail = document.createRange();
        tail.setStart(it.range.endContainer, it.range.endOffset);
        tail.setEnd(block, block.childNodes.length);
        if (tail.toString().trim()) {
          for (const tr of Array.from(tail.getClientRects?.() || [])) {
            if (tr.width > 2 && tr.height > 2 && tr.top < rect.bottom - 2 && tr.bottom > rect.top + 2 && tr.left >= rect.right - 4) {
              trailingOnLine = true;
              if (tr.right > lineRight) lineRight = tr.right;
            }
          }
        }
      }
    } catch { /* ignore */ }
    return { rect, blockRight, lineRight, trailingOnLine };
  }

  /** 返回当前正处于阅读视口内的记录 ID 集合，用于侧栏「在读」同步指示 */
  idsInViewport(margin = 20) {
    const vh = globalThis.innerHeight || 900;
    const out = new Set();
    for (const [id, { range }] of this.items) {
      try {
        const r = range.getBoundingClientRect?.();
        if (r && (r.width || r.height) && r.bottom >= margin && r.top <= vh - margin) out.add(id);
      } catch { /* 跨文档或失效节点忽略 */ }
    }
    return out;
  }

  /** 从面板或阅读库跳转过来时短暂加深，帮眼睛找到位置 */
  flash(id, ms = 1100) {
    const it = this.items.get(id);
    if (!it) return;
    this._ensureStyles();
    CSS.highlights.set('contextflow-flash', new Highlight(it.range));
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => CSS.highlights.delete('contextflow-flash'), ms);
  }

  /** 把对应高亮滚进视口中央并闪一下 */
  jump(id) {
    const ok = this.scrollIntoView(id);
    if (this.items.has(id)) {
      this.flash(id);
      return true;
    }
    return ok;
  }

  /** 已解析出 Range 的 id 集合 —— 未出现的即为失锚 */
  has(id) { return this.items.has(id); }

  /** 用于面板 → 原文的滚动定位：返回整个 Range 的 union rect */
  rectOf(id) {
    const it = this.items.get(id);
    if (!it) return null;
    try {
      const r = it.range.getBoundingClientRect();
      return r && (r.width || r.height) ? r : null;
    } catch { return null; }
  }

  /** 让浏览器滚动 Range 所在的真实容器。 */
  scrollIntoView(id) {
    const it = this.items.get(id);
    if (!it) return false;
    try {
      const node = it.range.startContainer;
      const el = node?.nodeType === 1 ? node : node?.parentElement;
      if (!el?.scrollIntoView) return false;
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      return true;
    } catch { return false; }
  }

  /** 用于原文上的删除按钮：返回选区最后一个视觉片段。 */
  endRectOf(id) {
    const it = this.items.get(id);
    if (!it) return null;
    try {
      const rects = Array.from(it.range.getClientRects()).filter((r) => r.width || r.height);
      return rects.at(-1) ?? this.rectOf(id);
    } catch { return null; }
  }
}
