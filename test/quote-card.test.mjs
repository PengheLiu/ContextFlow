import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  CARD_WIDTH,
  CARD_FOOTER_LABEL,
  CARD_DISCOVERY_LABEL,
  wrapCardLines,
  extractCardDomain,
  resolveCardPalette,
  formatQuoteCardCaption,
  prepareQuoteCardModel,
  renderQuoteCardCanvas,
  openQuoteCardModal,
} from '../src/skill/quote-card.js';

const enMessages = JSON.parse(readFileSync(new URL('../extension/_locales/en/messages.json', import.meta.url), 'utf8'));
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  pretendToBeVisual: true,
  url: 'https://example.org/quote-card-test',
});
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent', 'localStorage']) {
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
  assert.ok(drawnTexts.includes(CARD_DISCOVERY_LABEL));
});

test('showBrandFooter 开关、英文品牌落款与配文格式化', () => {
  assert.equal(CARD_FOOTER_LABEL, 'ContextFlow 笺流 · 网页原位批注');
  assert.equal(CARD_DISCOVERY_LABEL, 'Chrome 扩展 · 开源免费');

  const withBrand = prepareQuoteCardModel({
    quote: '好的阅读是与作者对话。',
    note: '值得反复重读。',
    title: '如何深度阅读',
    url: 'https://www.example.org/read',
    showBrandFooter: true,
  });
  const withoutBrand = prepareQuoteCardModel({
    quote: '好的阅读是与作者对话。',
    note: '值得反复重读。',
    title: '如何深度阅读',
    url: 'https://www.example.org/read',
    showBrandFooter: false,
  });
  assert.equal(withBrand.showBrandFooter, true);
  assert.equal(withoutBrand.showBrandFooter, false);
  assert.equal(withoutBrand.footerLabel, '');
  assert.equal(withoutBrand.discoveryLabel, '');
  assert.ok(withoutBrand.height < withBrand.height, '关闭角标后画布高度应自然收缩');

  drawnTexts.length = 0;
  const cleanCanvas = renderQuoteCardCanvas({
    quote: '好的阅读是与作者对话。',
    note: '值得反复重读。',
    title: '如何深度阅读',
    url: 'https://www.example.org/read',
    showBrandFooter: false,
  });
  assert.equal(cleanCanvas.height, withoutBrand.height * 2);
  assert.equal(drawnTexts.includes(CARD_FOOTER_LABEL), false, '关闭角标不得绘制品牌文案');
  assert.equal(drawnTexts.includes(CARD_DISCOVERY_LABEL), false, '关闭角标不得绘制发现提示');

  // formatQuoteCardCaption
  assert.equal(
    formatQuoteCardCaption({
      quote: '好的阅读是与作者对话。',
      note: '值得反复重读。',
      title: '如何深度阅读',
      url: 'https://www.example.org/read',
    }),
    '“好的阅读是与作者对话。”\n\n— 值得反复重读。\n\nvia 如何深度阅读 (example.org) · ContextFlow 笺流',
  );
  assert.equal(
    formatQuoteCardCaption({
      quote: '只有摘录',
      title: '文章',
      url: 'https://example.org/a',
      showBrandFooter: false,
    }),
    '“只有摘录”\n\nvia 文章 (example.org)',
  );

  // 英文 Chrome 品牌与发现提示
  const prevChrome = globalThis.chrome;
  globalThis.chrome = {
    i18n: {
      getUILanguage: () => 'en-US',
      getMessage: (k) => enMessages[k]?.message || '',
    },
  };
  try {
    const enModel = prepareQuoteCardModel({ quote: 'Read deeply.', title: 'Essay', url: 'https://example.org/e' });
    assert.equal(enModel.footerLabel, 'ContextFlow · Local-First Web Notes');
    assert.equal(enModel.discoveryLabel, 'Chrome Extension · Open Source');
    assert.equal(
      formatQuoteCardCaption({ quote: 'Read deeply.', note: 'My insight', title: 'Essay', url: 'https://example.org/e' }),
      '“Read deeply.”\n\n— My insight\n\nvia Essay (example.org) · ContextFlow',
    );
  } finally {
    if (prevChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = prevChrome;
  }
});

test('openQuoteCardModal: 渲染 Shadow DOM 弹窗、切换主题与角标偏好、复制配文、优雅降级并支持关闭', async () => {
  localStorage.clear();
  localStorage.setItem('contextflow:ui-global', JSON.stringify({ openCount: 4, wasPaired: true }));
  const host = document.createElement('div');
  document.body.appendChild(host);
  const sh = host.attachShadow({ mode: 'open' });

  const exported = [];
  const copiedTexts = [];
  const prevClipboard = globalThis.navigator?.clipboard;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      ...(globalThis.navigator || {}),
      clipboard: {
        writeText: async (text) => { copiedTexts.push(text); },
      },
    },
  });

  try {
    const modal = openQuoteCardModal(sh, {
      quote: '阅读摘录',
      note: '我的想法',
      title: '文章标题',
      url: 'https://example.com/post',
      color: 'yellow',
      theme: 'paper',
      onExport: (kind) => exported.push(kind),
    });

    assert.ok(sh.querySelector('.cf-qc-backdrop'));
    assert.ok(sh.querySelector('.cf-qc-stage canvas'));
    assert.equal(sh.querySelector('[data-qc-theme="paper"]').getAttribute('aria-pressed'), 'true');
    const badgeBtn = sh.querySelector('[data-qc-badge]');
    assert.ok(badgeBtn, '应提供默认开启的角标开关');
    assert.equal(badgeBtn.getAttribute('aria-pressed'), 'true');
    const heightWithBadge = modal.canvas().height;

    // 点击「复制配文」
    sh.querySelector('[data-qc-copy-caption]').click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(copiedTexts.length, 1);
    assert.equal(copiedTexts[0], '“阅读摘录”\n\n— 我的想法\n\nvia 文章标题 (example.com) · ContextFlow 笺流');
    assert.deepEqual(exported, ['quote-card-caption']);
    assert.match(sh.querySelector('.cf-qc-status').textContent, /配文已复制/);

    // 切换关闭角标 → 持久化到 contextflow:ui-global 且不破坏兄弟字段，并调整画布高度
    badgeBtn.click();
    assert.equal(badgeBtn.getAttribute('aria-pressed'), 'false');
    assert.ok(modal.canvas().height < heightWithBadge, '关闭角标后预览画布高度应减小');
    const savedGlobal = JSON.parse(localStorage.getItem('contextflow:ui-global'));
    assert.equal(savedGlobal.quoteCardBadge, false);
    assert.equal(savedGlobal.openCount, 4, '持久化角标偏好不得覆盖全局 ui 其他字段');
    assert.equal(savedGlobal.wasPaired, true);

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

    // 重新打开应记住关闭角标的偏好；点击背景关闭
    const modal2 = openQuoteCardModal(sh, { quote: '第二张卡片' });
    assert.equal(sh.querySelector('[data-qc-badge]').getAttribute('aria-pressed'), 'false');
    modal2.el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assert.equal(sh.querySelector('.cf-qc-backdrop'), null);

    modal.close();
  } finally {
    if (prevClipboard === undefined) {
      try { delete globalThis.navigator.clipboard; } catch {}
    } else {
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { ...(globalThis.navigator || {}), clipboard: prevClipboard },
      });
    }
    host.remove();
  }
});

test('ReadingLibrary 摘录卡片直接提供「分享卡片」一键生成分享弹窗并记录导出里程碑', async () => {
  localStorage.clear();
  const { ReadingLibrary } = await import('../src/ext/library.js');
  const host = document.createElement('div');
  document.body.appendChild(host);
  let exportCalls = 0;
  const ui = new ReadingLibrary(host, {
    snapshot: async () => ({
      events: [
        {
          id: 'hl-1', urlKey: 'https://example.org/essay', url: 'https://example.org/essay',
          title: '深度阅读笔记', action: 'highlight', text: '把阅读变成自己的思考。', color: 'green',
          createdAt: 100, updatedAt: 200,
        },
        {
          id: 'cm-1', urlKey: 'https://example.org/essay', url: 'https://example.org/essay',
          title: '深度阅读笔记', action: 'comment', parentId: 'hl-1', value: '这条批注值得分享。',
          createdAt: 120, updatedAt: 210,
        },
      ],
      assets: [],
    }),
    onReviewAction: async (action) => {
      if (action === 'export') exportCalls++;
      return { status: 'eligible', exportsCount: exportCalls };
    },
  });
  await ui.refresh();

  const shareBtn = ui.sh.querySelector('.lib-card [data-act="quote-card"]');
  assert.ok(shareBtn, '阅读库摘录卡片应直接提供「分享卡片」按钮');
  assert.equal(shareBtn.textContent, '分享卡片');
  shareBtn.click();
  assert.ok(ui.sh.querySelector('.cf-qc-backdrop'), '点击「分享卡片」应在阅读库 Shadow DOM 内弹出卡片预览');
  assert.equal(
    ui.quoteCardModal.caption(),
    '“把阅读变成自己的思考。”\n\n— 这条批注值得分享。\n\nvia 深度阅读笔记 (example.org) · ContextFlow 笺流',
  );
  ui.quoteCardModal.close();
  host.remove();
});
