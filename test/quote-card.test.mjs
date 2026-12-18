import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  CARD_WIDTH,
  CARD_FOOTER_LABEL,
  wrapCardLines,
  extractCardDomain,
  resolveCardPalette,
  prepareQuoteCardModel,
  renderQuoteCardCanvas,
  openQuoteCardModal,
} from '../src/skill/quote-card.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent']) {
  globalThis[key] = dom.window[key];
}
globalThis.innerWidth = 1280;
globalThis.innerHeight = 800;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });

const drawnTexts = [];
dom.window.HTMLCanvasElement.prototype.getContext = function () {
  return {
    scale() {},
    save() {},
    restore() {},
    translate() {},
    fillRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    fill() {},
    stroke() {},
    createRadialGradient() { return { addColorStop() {} }; },
    fillText(text) { drawnTexts.push(String(text)); },
  };
};

after(() => dom.window.close());

test('wrapCardLines: 纯中文按宽度精准折行并避免行首出现孤立闭合标点', () => {
  const lines = wrapCardLines('一二三四五六七八九十', 5);
  assert.deepEqual(lines, ['一二三四五', '六七八九十']);

  // 闭合标点紧贴边界时吸附在行尾，不落到下一行行首
  const withPunct = wrapCardLines('一二三四五六，七八九十。', 6);
  assert.equal(withPunct[0], '一二三四五六，');
  assert.equal(withPunct[1], '七八九十。');
});

test('wrapCardLines: 英文按词折行不劈词，中英混排自然换行', () => {
  const en = wrapCardLines('Good reading leaves your own clear understanding behind.', 12);
  assert.ok(en.length >= 2);
  for (const line of en) {
    assert.equal(line.startsWith(' '), false);
    assert.equal(line.endsWith(' '), false);
  }
  assert.equal(en.join(' '), 'Good reading leaves your own clear understanding behind.');

  const mixed = wrapCardLines('使用 ContextFlow 在网页原文旁记录自己的理解与追问。', 12);
  assert.ok(mixed.length >= 2);
  assert.ok(mixed.some((line) => line.includes('ContextFlow')), '不应把完整英文词拆碎');
});

test('wrapCardLines: 超长连续词安全切分、保留段落换行、支持最大行数截断', () => {
  const longToken = 'supercalifragilisticexpialidocious1234567890';
  const split = wrapCardLines(longToken, 8);
  assert.ok(split.length >= 2);
  assert.equal(split.join(''), longToken);

  const paras = wrapCardLines('第一段内容。\n\n\n第二段内容。', 20);
  assert.deepEqual(paras, ['第一段内容。', '', '第二段内容。']);

  const truncated = wrapCardLines('这是第一行这是第二行这是第三行这是第四行这是第五行', 6, 2);
  assert.equal(truncated.length, 2);
  assert.ok(truncated[1].endsWith('…'));

  const truncatedOpt = wrapCardLines('一二三四五六七八九十甲乙丙丁', 4, { maxLines: 2 });
  assert.equal(truncatedOpt.length, 2);
  assert.ok(truncatedOpt[1].endsWith('…'));

  assert.deepEqual(wrapCardLines('', 10), []);
  assert.deepEqual(wrapCardLines('   \n  ', 10), []);
});

test('extractCardDomain: 仅提取 http/https 域名并去掉 www.，拒绝危险协议', () => {
  assert.equal(extractCardDomain('https://www.paulgraham.com/read.html?ref=1'), 'paulgraham.com');
  assert.equal(extractCardDomain('http://arxiv.org/abs/2401.00001'), 'arxiv.org');
  assert.equal(extractCardDomain('javascript:alert(1)'), '');
  assert.equal(extractCardDomain('file:///etc/passwd'), '');
  assert.equal(extractCardDomain('not a url'), '');
  assert.equal(extractCardDomain(''), '');
  assert.equal(extractCardDomain(null), '');
});

test('resolveCardPalette: 正确解析暖纸与暗黑主题及四色高亮，异常值安全回退', () => {
  const paper = resolveCardPalette('paper', 'green');
  assert.equal(paper.theme, 'paper');
  assert.equal(paper.bg, '#f7f7f5');
  assert.equal(paper.ink, '#141413');
  assert.equal(paper.glow, null);
  assert.equal(paper.accent, '#16a34a');

  const dark = resolveCardPalette('dark', 'pink');
  assert.equal(dark.theme, 'dark');
  assert.equal(dark.bg, '#131315');
  assert.equal(dark.ink, '#f7f7f5');
  assert.ok(dark.glow);
  assert.equal(dark.accent, '#f472b6');

  const fallback = resolveCardPalette('sepia', 'neon');
  assert.equal(fallback.theme, 'paper');
  assert.equal(fallback.color, 'yellow');
});

test('prepareQuoteCardModel: 缺失批注/标题/来源时安全兜底，且不泄露图片附件哈希', () => {
  const minimal = prepareQuoteCardModel({ quote: '只有摘录，没有批注与标题' });
  assert.equal(minimal.width, CARD_WIDTH);
  assert.ok(minimal.height >= 480);
  assert.equal(minimal.hasNote, false);
  assert.deepEqual(minimal.noteLines, []);
  assert.deepEqual(minimal.titleLines, ['未命名文章']);
  assert.equal(minimal.domain, '');
  assert.equal(minimal.footerLabel, CARD_FOOTER_LABEL);

  const hash = 'b'.repeat(64);
  const rich = prepareQuoteCardModel({
    quote: '好的阅读不止是记住原文，更是形成自己的理解。',
    note: `这里联想到另一篇论文 ![示意图](contextflow-asset:${hash})`,
    title: '深度阅读方法论',
    url: 'https://www.example.org/essay',
    color: 'blue',
    theme: 'dark',
  });
  assert.equal(rich.hasNote, true);
  assert.ok(rich.height > minimal.height);
  assert.equal(rich.domain, 'example.org');
  assert.equal(rich.noteLines.join('').includes(hash), false, '卡片不能暴露内部附件哈希');
  assert.ok(rich.noteLines.join('').includes('〔附图：示意图〕'));

  // renderQuoteCardCanvas 2x HiDPI 尺寸与完整内容绘制
  drawnTexts.length = 0;
  const canvas = renderQuoteCardCanvas({
    quote: '好的阅读是与作者对话。',
    note: '值得反复重读。',
    title: '如何深度阅读',
    url: 'https://www.example.org/read',
    color: 'green',
    theme: 'dark',
  });
  assert.equal(canvas.width, CARD_WIDTH * 2);
  assert.ok(canvas.height >= 960);
  assert.ok(drawnTexts.some((t) => t.includes('好的阅读是与作者对话')));
  assert.ok(drawnTexts.some((t) => t.includes('值得反复重读')));
  assert.ok(drawnTexts.some((t) => t.includes('如何深度阅读')));
  assert.ok(drawnTexts.includes('example.org'));
  assert.ok(drawnTexts.includes(CARD_FOOTER_LABEL));
});

test('openQuoteCardModal: 渲染 Shadow DOM 弹窗、切换主题、复制图片失败时优雅降级并支持 Esc/背景关闭', async () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const sh = host.attachShadow({ mode: 'open' });

  const modal = openQuoteCardModal(sh, {
    quote: '阅读摘录',
    note: '我的想法',
    title: '文章标题',
    url: 'https://example.com/post',
    color: 'yellow',
    theme: 'paper',
  });

  assert.ok(sh.querySelector('.cf-qc-backdrop'));
  assert.ok(sh.querySelector('.cf-qc-stage canvas'));
  assert.equal(sh.querySelector('[data-qc-theme="paper"]').getAttribute('aria-pressed'), 'true');

  // 切换到暗黑主题
  sh.querySelector('[data-qc-theme="dark"]').click();
  assert.equal(sh.querySelector('[data-qc-theme="dark"]').getAttribute('aria-pressed'), 'true');
  assert.equal(sh.querySelector('[data-qc-theme="paper"]').getAttribute('aria-pressed'), 'false');

  // 无 ClipboardItem 时给出清晰降级提示而不抛异常
  sh.querySelector('[data-qc-copy]').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.match(sh.querySelector('.cf-qc-status').textContent, /下载 PNG/);

  // Escape 关闭
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(sh.querySelector('.cf-qc-backdrop'), null);

  // 点击背景关闭
  const modal2 = openQuoteCardModal(sh, { quote: '第二张卡片' });
  modal2.el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  assert.equal(sh.querySelector('.cf-qc-backdrop'), null);

  modal.close();
  host.remove();
});
