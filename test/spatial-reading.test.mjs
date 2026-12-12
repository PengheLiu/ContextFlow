// 阅读区 ↔ 记录区空间交互测试：
// 贝塞尔虚线指引（含滚出视口方向胶囊）、悬停即窥与换色、边缘批注热力标尺、
// 视口「在读」同步、批注上下步进、已有高亮原地换色 & 追问、侧栏搜索关键词高亮。
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';

const dom = new JSDOM(
  '<!doctype html><html><body><article><p id="p1">Alpha paragraph with highlightable concept.</p><p id="p2">Beta paragraph for AI explanation.</p></article></body></html>',
  { pretendToBeVisual: true, url: 'https://fixture.invalid/spatial-reading' },
);
for (const key of ['window', 'document', 'location', 'localStorage', 'HTMLElement', 'Node', 'NodeFilter', 'Range', 'getComputedStyle']) {
  globalThis[key] = dom.window[key];
}
Object.assign(globalThis, {
  indexedDB,
  IDBKeyRange,
  innerWidth: 1400,
  innerHeight: 900,
  scrollY: 0,
  scrollTo: () => {},
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  cancelAnimationFrame: (id) => clearTimeout(id),
  addEventListener: dom.window.addEventListener.bind(dom.window),
  removeEventListener: dom.window.removeEventListener.bind(dom.window),
});
class FakeHighlight { constructor(...ranges) { this.ranges = ranges; } }
globalThis.Highlight = FakeHighlight;
globalThis.CSS = { highlights: new Map() };

const { Highlighter } = await import('../src/core/highlight.js');
const { SpatialTether, bezierPath, routedTetherPath, tetherColorFor } = await import('../src/skill/tether.js');
const { HoverPeek } = await import('../src/skill/hover-peek.js');
const { AnnotationMinimap } = await import('../src/skill/minimap.js');
const { Panel } = await import('../src/skill/panel.js');
const { App } = await import('../src/skill/main.js');
const api = await import('../src/core/api.js');

after(() => dom.window.close());

const makeRange = (el, rect) => {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.getBoundingClientRect = () => rect;
  r.getClientRects = () => [rect];
  return r;
};

test('SpatialTether: 可见区间绘贝塞尔虚线，滚出视口切换为方向胶囊', () => {
  const path = bezierPath(420, 260, 1020, 310);
  assert.match(path, /^M 420\.0 260\.0 C /);
  assert.equal(tetherColorFor('green'), '#16a34a');

  let srcRect = { left: 160, right: 540, top: 240, bottom: 266, width: 380, height: 26 };
  let targetRect = { left: 1040, right: 1380, top: 220, bottom: 340, width: 340, height: 120 };
  let open = true;
  const tether = new SpatialTether({
    sourceRectOf: () => srcRect,
    targetRectOf: () => targetRect,
    colorOf: () => 'blue',
    panelBounds: () => ({ open, left: 1040, top: 120, bottom: 840 }),
  });

  tether.preview('h1');
  assert.equal(tether.$('layer').classList.contains('on'), true);
  assert.equal(tether.$('pill').classList.contains('on'), false);
  assert.match(tether.$('curve').getAttribute('d'), /^M 544\.0 253\.0 C /);

  // 原文滚出视口上方 → 方向指示胶囊
  srcRect = { left: 160, right: 540, top: -220, bottom: -194, width: 380, height: 26 };
  tether.draw();
  assert.equal(tether.$('pill').classList.contains('on'), true);
  assert.equal(tether.$('pillArrow').textContent, '↑');
  assert.equal(tether.$('pillText').textContent, '原文在上方');

  // 原文滚出视口下方 → ↓ 原文在下方
  srcRect = { left: 160, right: 540, top: 1040, bottom: 1066, width: 380, height: 26 };
  tether.draw();
  assert.equal(tether.$('pillArrow').textContent, '↓');
  assert.equal(tether.$('pillText').textContent, '原文在下方');

  // 面板收起 → 立即隐藏连线
  open = false;
  tether.draw();
  assert.equal(tether.$('layer').classList.contains('on'), false);
  tether.dispose();
});

test('SpatialTether: 行中选区沿行间底部空白水平绕出正文列，短标题大落差亦不斜穿正文', () => {
  const routed = routedTetherPath(360, 268, 1040, 320, 728);
  assert.match(routed, /^M 360\.0 268\.0 L 728\.0 268\.0 C /);

  let meta = {
    rect: { left: 220, right: 360, top: 242, bottom: 266, width: 140, height: 24 },
    blockRight: 720,
    lineRight: 710,
    trailingOnLine: true,
  };
  let targetRect = { left: 1040, right: 1380, top: 220, bottom: 340, width: 340, height: 120 };
  const tether = new SpatialTether({
    sourceMetaOf: () => meta,
    targetRectOf: () => targetRect,
    colorOf: () => 'explain',
    panelBounds: () => ({ open: true, left: 1040, top: 120, bottom: 840 }),
  });

  // 1) 行中选区（右侧有同行字符）：从 src.bottom + 2 水平走出段落右缘 728 再转弯
  tether.preview('mid');
  assert.match(tether.$('curve').getAttribute('d'), /^M 360\.0 268\.0 L 728\.0 268\.0 C /);
  assert.match(tether.sh.querySelector('style').textContent, /\.curve\{[^}]*stroke-width:1;/);

  // 2) 短标题（行末无字符），卡片垂直落差大：从行中轴居中引出，先水平走出正文列 728 再转弯
  meta = {
    rect: { left: 120, right: 440, top: 140, bottom: 176, width: 320, height: 36 },
    blockRight: 720,
    lineRight: 440,
    trailingOnLine: false,
  };
  targetRect = { left: 1040, right: 1380, top: 320, bottom: 440, width: 340, height: 120 };
  tether.draw();
  assert.match(tether.$('curve').getAttribute('d'), /^M 444\.0 158\.0 L 728\.0 158\.0 C /);

  // 3) 短标题且卡片几乎齐平：直接柔和贝塞尔连线
  targetRect = { left: 1040, right: 1380, top: 132, bottom: 252, width: 340, height: 120 };
  tether.draw();
  assert.match(tether.$('curve').getAttribute('d'), /^M 444\.0 158\.0 C /);
  tether.dispose();
});

test('HoverPeek: 展示批注预览、支持 4 色即点即换与快捷操作分发', () => {
  const calls = [];
  const peek = new HoverPeek({
    onRecolor: (id, color) => calls.push(['recolor', id, color]),
    onOpen: (id) => calls.push(['open', id]),
    onAsk: (id) => calls.push(['ask', id]),
    onLocatePanel: (id) => calls.push(['panel', id]),
    onDelete: (id) => calls.push(['delete', id]),
    onHoverChange: (id) => calls.push(['hover', id]),
  });

  const rect = { left: 200, right: 420, top: 260, bottom: 284, width: 220, height: 24 };
  peek.show('h1', rect, { kind: 'highlight', color: 'yellow', preview: '我的第一条思考' });
  assert.equal(peek.visible, true);
  assert.equal(peek.$('label').textContent, '批注');
  assert.equal(peek.$('body').textContent, '我的第一条思考');
  assert.equal(peek.$('swatches').hidden, false);

  peek.$('swatches').querySelector('.sw[data-c="pink"]').click();
  assert.deepEqual(calls.find((c) => c[0] === 'recolor'), ['recolor', 'h1', 'pink']);
  assert.equal(peek.$('swatches').querySelector('.sw[data-c="pink"]').getAttribute('aria-pressed'), 'true');
  assert.equal(peek.visible, true, '换色不关闭浮卡，方便继续对比颜色');

  peek.card.querySelector('button[data-act="ask"]').click();
  assert.equal(peek.visible, false);
  assert.ok(calls.some((c) => c[0] === 'ask' && c[1] === 'h1'));

  // AI 解释类型隐藏换色和重复解释按钮
  peek.show('e1', rect, { kind: 'explain', preview: 'AI 回答预览' });
  assert.equal(peek.$('swatches').hidden, true);
  assert.equal(peek.$('askBtn').hidden, true);
  peek.dispose();
});

test('AnnotationMinimap: 渲染色标比例、跟随面板右缘偏移并支持悬停/点击跳转', () => {
  const hovered = [], jumped = [];
  const minimap = new AnnotationMinimap({
    onHover: (id) => hovered.push(id),
    onJump: (id) => jumped.push(id),
  });
  minimap.setRightOffset(360);
  assert.equal(minimap.rail.style.right, '364px');

  minimap.render([
    { id: 'h1', ratio: 0.2, style: 'yellow', kind: 'highlight', label: '第一段想法' },
    { id: 'e1', ratio: 0.75, style: 'explain', kind: 'explain', label: '问：为什么？' },
  ]);
  assert.equal(minimap.rail.classList.contains('on'), true);
  const ticks = minimap.ticksEl.querySelectorAll('.tick');
  assert.equal(ticks.length, 2);
  assert.equal(parseFloat(ticks[0].style.top), 20);

  minimap.setActiveIds(new Set(['h1']));
  assert.equal(ticks[0].classList.contains('active'), true);
  assert.equal(ticks[1].classList.contains('active'), false);

  ticks[1].dispatchEvent(new window.MouseEvent('mouseenter'));
  assert.equal(hovered.at(-1), 'e1');
  assert.equal(minimap.tip.classList.contains('on'), true);
  ticks[1].click();
  assert.deepEqual(jumped, ['e1']);

  minimap.render([]);
  assert.equal(minimap.rail.classList.contains('on'), false);
  minimap.dispose();
});

test('Highlighter: setHover / idsInViewport / anchorRectOf 独立工作且不干扰主通道', () => {
  const hl = new Highlighter();
  const r1 = makeRange(document.getElementById('p1'), { left: 80, right: 420, top: 180, bottom: 204, width: 340, height: 24 });
  const r2 = makeRange(document.getElementById('p2'), { left: 80, right: 460, top: 1200, bottom: 1224, width: 380, height: 24 });
  hl.set('h1', r1, 'yellow');
  hl.set('e1', r2, 'explain');
  hl.render();

  hl.setHover('h1');
  assert.ok(CSS.highlights.has('contextflow-hover'));
  assert.deepEqual([...hl.idsInViewport()], ['h1']);
  assert.equal(hl.anchorRectOf('h1').right, 420);

  hl.clearHover();
  assert.equal(CSS.highlights.has('contextflow-hover'), false);
  hl.clear();
});

test('RecordList & App: 换色持久化、侧栏搜索词高亮、在读状态与上下步进', () => {
  const recolored = [], stepped = [], hovered = [];
  const items = [
    { id: 'h1', action: 'highlight', urlKey: 'https://fixture.invalid/spatial-reading', text: 'Alpha paragraph with highlightable concept.', color: 'yellow', createdAt: 1, anchor: { exact: 'Alpha paragraph with highlightable concept.', start: 0, end: 43 } },
    { id: 'h2', action: 'highlight', urlKey: 'https://fixture.invalid/spatial-reading', text: 'Beta paragraph for AI explanation.', color: 'blue', createdAt: 2, anchor: { exact: 'Beta paragraph for AI explanation.', start: 50, end: 84 } },
  ];
  const panel = new Panel({
    getItems: () => items,
    getLookups: () => [],
    getStats: () => ({ position: 2, quote: 0, fuzzy: 0, orphan: 0 }),
    getNote: () => '',
    isOnline: () => true,
    outbox: () => 0,
    positionOf: (id) => (id === 'h1' ? 0 : 50),
    isOrphan: () => false,
    colorOf: (id) => items.find((x) => x.id === id)?.color || 'yellow',
    commentOf: () => '',
    onRecolorHighlight: (id, color) => recolored.push([id, color]),
    onStepRecord: (delta) => stepped.push(delta),
    onRecordHover: (id, on) => hovered.push([id, on]),
    onAskHighlight: () => {},
    api: {},
  });
  panel.toggle(true, false);

  // 搜索高亮 <mark class="cf-hit">
  panel.records.search.value = 'highlightable';
  panel.records.search.dispatchEvent(new window.Event('input'));
  const hit = panel.sh.querySelector('.source-group .src mark.cf-hit');
  assert.ok(hit, '搜索词应在引文中高亮显示');
  assert.equal(hit.textContent, 'highlightable');

  // 清空搜索，验证步进器与换色点、在读状态、悬停通知
  panel.records.search.value = '';
  panel.records.search.dispatchEvent(new window.Event('input'));
  assert.equal(panel.records.stepper.hidden, false);
  panel.records.stepper.querySelector('[data-step="1"]').click();
  assert.deepEqual(stepped, [1]);

  panel.setViewportActive(new Set(['h1']));
  const shells = [...panel.sh.querySelectorAll('.source-group')];
  assert.equal(shells[0].classList.contains('in-view'), true);
  assert.equal(shells[1].classList.contains('in-view'), false);

  const view = panel.records.views.get('h1').el;
  view.querySelector('.color-dots .cdot[data-c="green"]').click();
  assert.deepEqual(recolored, [['h1', 'green']]);

  shells[0].dispatchEvent(new window.MouseEvent('mouseenter'));
  shells[0].dispatchEvent(new window.MouseEvent('mouseleave'));
  assert.deepEqual(hovered, [['h1', true], [null, false]]);
  panel.dispose();

  // App.recolorHighlight 端到端：更新事件颜色、高亮通道与持久化
  api.setTransport(async () => ({ status: 200, body: {} }));
  const app = new App();
  app.items = [structuredClone(items[0])];
  app.panel = { render() {}, renderStatus() {}, syncMsg() {} };
  const r1 = makeRange(document.getElementById('p1'), { left: 80, right: 420, top: 180, bottom: 204, width: 340, height: 24 });
  app.hl.set('h1', r1, 'yellow');
  app.hl.render();
  app.recolorHighlight('h1', 'green');
  assert.equal(app.items[0].color, 'green');
  assert.equal(app.hl.items.get('h1').channel, 'green');
  assert.ok(CSS.highlights.has('contextflow-green'));
  assert.equal(CSS.highlights.has('contextflow-yellow'), false);
  app.deactivate();
});
