import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><article><p id="p1">阅读的价值在于连接已有知识并留下思考。</p></article></body></html>', {
  url: 'https://example.org/a-gate-article',
  pretendToBeVisual: true,
});
for (const key of ['window', 'document', 'location', 'localStorage', 'HTMLElement', 'Element', 'Node', 'NodeFilter', 'Range', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle']) {
  if (dom.window[key] !== undefined) globalThis[key] = dom.window[key];
}
globalThis.innerWidth = 1280;
globalThis.innerHeight = 800;
globalThis.getSelection = () => dom.window.getSelection();
globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);
globalThis.removeEventListener = dom.window.removeEventListener.bind(dom.window);

const { companionInfo, compareSemver, desktopDownloadUrl } = await import('../src/core/companion-info.js');
const { pluralEn, quoteWrap, tp } = await import('../src/core/i18n.js');
const { displayQuestion, renderEventMarkdown } = await import('../src/core/markdown.js');
const { RECORD_FILTERS, matchesRecord, summarizeArticleCounts, formatArticleCounts } = await import('../src/core/reading-records.js');
const { extractTextFragment, buildSourceJumpUrl } = await import('../src/core/reading-jump.js');
const { shouldShowRevisitBanner, pruneProgressMap, REVISIT_MIN_GAP_MS, REVISIT_COOLDOWN_MS } = await import('../src/core/reading-progress.js');
const { diagnosticReport } = await import('../src/core/diagnostics.js');
const { Highlighter } = await import('../src/core/highlight.js');
const { renderMarkdownInto } = await import('../src/skill/markdown-view.js');
const { Panel } = await import('../src/skill/panel.js');
const { App } = await import('../src/skill/main.js');

function panelHandlers(over = {}) {
  return {
    getItems: () => [],
    getLookups: () => [],
    getStats: () => ({ position: 0, quote: 0, fuzzy: 0, orphan: 0 }),
    getNote: () => '',
    isOnline: () => false,
    canConnectService: () => true,
    canConnectNative: () => true,
    getConnectionIssue: () => 'PAIRING_REQUIRED',
    outbox: () => 0,
    positionOf: () => 0,
    isOrphan: () => false,
    colorOf: () => '#ffd60a',
    commentOf: () => '',
    onReanchor: () => {},
    onCopyMarkdown: async () => 'Markdown 已复制',
    onDownloadMarkdown: async () => '已下载《测试》.md',
    onSendToObsidian: async () => ({ text: '已尝试打开 Obsidian。没有反应？', duration: 5000 }),
    onSync: async () => ({ backend: 'obsidian', inserted: 1, articles: 1, files: ['note.md'] }),
    api: { getConfig: async () => ({}) },
    ...over,
  };
}

test('P0-2: 版本比较与兼容性检测（1.2.0 扩展遇到 1.1.7 桌面端明确报 updateRequired）', () => {
  assert.equal(compareSemver('1.1.7', '1.2.0'), -1);
  assert.equal(compareSemver('1.2.0', '1.2.0'), 0);
  assert.equal(compareSemver('1.2.1', '1.2.0'), 1);

  const mismatch = companionInfo({ serviceVersion: '1.1.7', capabilities: ['llm.draft'] }, { extensionVersion: '1.2.0' });
  assert.equal(mismatch.serviceTooOld, true);
  assert.equal(mismatch.updateRequired, true);
  assert.equal(mismatch.requiredServiceVersion, '1.2.0');

  const ok = companionInfo({ serviceVersion: '1.2.0', capabilities: ['llm.draft'] }, { extensionVersion: '1.2.0' });
  assert.equal(ok.serviceTooOld, false);
  assert.equal(ok.updateRequired, false);

  assert.equal(desktopDownloadUrl({ english: false, platform: 'macOS' }), 'https://pengheliu.github.io/ContextFlow/download.html#mac-arm64');
  assert.equal(desktopDownloadUrl({ english: true, platform: 'Windows' }), 'https://pengheliu.github.io/ContextFlow/en/download.html#win-x64');
  assert.equal(desktopDownloadUrl({ english: false, platform: 'Linux' }), 'https://pengheliu.github.io/ContextFlow/download.html#platforms');
});

test('P1-3 & P2-4: 未连接 AI 卡片含价值说明与禁用态芯片；按桌面端安装态切换主按钮，且零“桥接”字样', async () => {
  localStorage.clear();
  const app = new App();
  app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
  app.online = false;
  app.items = [];
  app.snapshot = () => ({ anchor: null, offset: 0 });
  app.hideTbSoon = () => {};
  app.connectDesktopNative = async () => ({ paired: true });
  app.openConnectionSettings = () => {};
  const p = new Panel(panelHandlers());
  app.panel = p;

  const range = {
    toString: () => 'Local knowledge workbench',
    getBoundingClientRect: () => ({ left: 40, top: 80, bottom: 100, right: 200, width: 160, height: 20 }),
  };

  // 1. 未安装桌面端 → 效果导向主按钮 + 克制透明副文
  app.probeDesktopNative = async () => ({ installed: false, reason: 'not-found' });
  app.doExplain(range);
  await new Promise((r) => setTimeout(r, 10));
  const pop = app.pops.explain;
  assert.equal(pop.el.classList.contains('unpaired'), true);
  assert.equal(pop.el.style.height, '', 'P2-4 未连接浮层不固定高度');
  const box = pop.$('b').querySelector('.unpaired-hint');
  assert.match(box.textContent, /对照我的笔记/);
  assert.match(box.textContent, /Obsidian/);
  const previewChips = [...box.querySelectorAll('.unpaired-preview-chips button')];
  assert.equal(previewChips.length, 3);
  assert.equal(previewChips.every((b) => b.disabled), true);
  const downloadCta = box.querySelector('a.primary');
  assert.ok(downloadCta, '未装桌面端时主按钮必须是下载链接');
  assert.equal(downloadCta.textContent, '下载桌面端，解锁本地 Agent ↗');
  assert.match(downloadCta.href, /pengheliu\.github\.io\/ContextFlow\/download\.html#/);
  const subtext = box.querySelector('.unpaired-subtext');
  assert.ok(subtext, '主按钮下方应展示克制的透明说明');
  assert.equal(subtext.textContent, '约 150 MB · 未签名开源包，可自建源码');
  assert.ok(box.querySelector('button.secondary')?.textContent.includes('先只用批注'));

  // 2. 已安装但版本过旧 → 配对前就提示更新桌面端（P0-2）
  app._desktopProbe = null;
  app.probeDesktopNative = async () => ({ installed: true, updateRequired: true, serviceVersion: '1.1.7', requiredServiceVersion: '1.2.0' });
  app.doExplain(range);
  await new Promise((r) => setTimeout(r, 10));
  assert.match(pop.$('b').textContent, /1\.1\.7.*1\.2\.0/);
  assert.match(pop.$('b').querySelector('a.primary')?.textContent || '', /下载最新桌面端/);

  // 3. 已安装且版本兼容 → 主按钮为「连接桌面端」
  app._desktopProbe = null;
  app.probeDesktopNative = async () => ({ installed: true });
  app.doExplain(range);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(pop.$('b').querySelector('button.primary')?.textContent, '连接桌面端');

  // 4. 源码用户可见文案不含“桥接”
  assert.equal(/桥接/.test(readFileSync('extension/sw.js', 'utf8')), false, 'sw.js 不得含“桥接”');
  assert.equal(/桥接/.test(readFileSync('extension/_locales/zh_CN/messages.json', 'utf8')), false, 'zh_CN 语言包不得含“桥接”');

  p.dispose();
  app.deactivate();
});

test('D3 & D10: 未授权笔记库或 LLM 模式下「对照我的笔记」切为「先授权笔记库」；芯片发问短名外显', async () => {
  localStorage.clear();
  const app = new App();
  app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
  app.online = true;
  app.items = [];
  app.snapshot = () => ({ anchor: null, offset: 0 });
  app.hideTbSoon = () => {};
  let openedSection = null;
  const p = new Panel(panelHandlers({ isOnline: () => true }));
  p.openSettingsSection = (ch, field) => { openedSection = { ch, field }; };
  app.panel = p;

  const range = {
    toString: () => 'Knowledge note synthesis',
    getBoundingClientRect: () => ({ left: 40, top: 80, bottom: 100, right: 200, width: 160, height: 20 }),
  };

  let explainCalls = 0;
  app.runExplain = async () => { explainCalls++; };

  // 场景 A：Agent 模式但 notesDir 为空
  app.serviceConfig = { explain: { backend: 'agent' }, agent: { id: 'claude', notesDir: '' } };
  app.doExplain(range);
  const pop = app.pops.explain;
  const firstChip = pop.$('quickChips').querySelector('[data-qchip="0"]');
  assert.equal(firstChip.textContent, '先授权笔记库');
  firstChip.click();
  assert.equal(explainCalls, 0, '未授权时点芯片不得发出必然失败的 AI 请求');
  assert.match(pop.$('b').textContent, /允许读取的笔记库/);
  pop.$('b').querySelector('button.primary').click();
  assert.deepEqual(openedSection, { ch: 'explain', field: 's-notesDir' });

  // 场景 B：LLM 模式（无法读本地笔记）
  app.serviceConfig = { explain: { backend: 'llm' }, agent: { id: '', notesDir: '' } };
  app.doExplain(range);
  assert.equal(firstChip.textContent, '先授权笔记库');
  firstChip.click();
  assert.equal(explainCalls, 0);
  assert.match(pop.$('b').textContent, /模型 API/);

  // 场景 C：已授权 notesDir 后恢复「对照我的笔记」，且芯片短名作为标题不外露长提示词（D10）
  app.serviceConfig = { explain: { backend: 'agent' }, agent: { id: 'claude', notesDir: '/vault' } };
  let captured = null;
  app.runExplain = async (q, fresh, meta) => { captured = { q, fresh, meta }; };
  app.doExplain(range);
  assert.equal(firstChip.textContent, '对照我的笔记');
  firstChip.click();
  assert.match(captured.q, /授权的本地笔记库/);
  assert.equal(captured.meta.label, '对照我的笔记');
  assert.equal(pop.$('q').value, '对照我的笔记', '输入框显示短名不外露长提示词');

  // Markdown 渲染与 displayQuestion 统一输出短标题
  const fullPrompt = '请检查我授权的本地笔记库中是否记录过相关概念、结论或观点冲突，并注明来源笔记标题。';
  assert.equal(displayQuestion({ question: fullPrompt }), '对照我的笔记');
  assert.equal(displayQuestion({ question: fullPrompt, questionLabel: '对照我的笔记' }), '对照我的笔记');
  const md = renderEventMarkdown({ action: 'explain', text: '原文', value: '结论', extra: { question: fullPrompt } });
  assert.match(md, /^\- \*\*❓ 对照我的笔记\*\*/);
  assert.equal(md.includes('请检查我授权的本地笔记库'), false);

  // Agent 回答提示未授权时下方附带直达授权按钮
  pop.answer('当前授权目录中未发现可检索的本地笔记文件，请授权笔记库后再试。');
  app.attachNotesAuthActionIfNeeded(pop, '当前授权目录中未发现可检索的本地笔记文件，请授权笔记库后再试。');
  assert.equal(pop.$('b').querySelector('.answer-cta button')?.textContent, '前往授权笔记库');

  p.dispose();
  app.deactivate();
});

test('P1-1, P2-1, P2-5: 全局提示条计数/关闭与站点宽模式解耦；Toast/气泡打开抑 tooltip；设置页隐藏 connectionNote', () => {
  localStorage.clear();
  const p = new Panel(panelHandlers());
  p.toggle(true); p.toggle(false);
  p.toggle(true); p.toggle(false);
  p.toggle(true); p.toggle(false);
  // 全局存储与站点存储分离
  const siteStored = JSON.parse(localStorage.getItem('contextflow:ui'));
  const globalStored = JSON.parse(localStorage.getItem('contextflow:ui-global'));
  assert.equal('openCount' in siteStored, false, 'openCount 不再写入站点 key');
  assert.equal(globalStored.openCount, 3);

  // P2-5：打开侧栏设置页时隐藏 connectionNote
  p.toggle(true, false);
  p.renderStatus();
  assert.equal(p.$('connectionNote').hidden, false);
  p.toggleSettings();
  assert.equal(p.$('connectionNote').hidden, true, '设置页打开时不得重复展示 connectionNote');
  p.toggleSettings();

  // P2-1：Toast 与同步气泡打开时给 wrap 挂 .overlay-open 抑制全部 .tip
  p.showToast('已保存');
  assert.equal(p.$('wrap').classList.contains('overlay-open'), true);
  p.hideToast();
  assert.equal(p.$('wrap').classList.contains('overlay-open'), false);
  p.toggleSyncPopover();
  assert.equal(p.$('wrap').classList.contains('overlay-open'), true);
  p.closeSyncPopover();
  assert.equal(p.$('wrap').classList.contains('overlay-open'), false);

  // P1-2：回访条渲染与关闭
  let returned = false;
  p.showRevisitBanner({ countLabel: '2 条想法', onReturn: () => { returned = true; }, duration: 0 });
  assert.equal(p.$('revisitBanner').hidden, false);
  assert.match(p.$('revisitCopy').textContent, /上次读到这里 · 2 条想法/);
  p.$('revisitGo').click();
  assert.equal(returned, true);
  assert.equal(p.$('revisitBanner').hidden, true);

  p.dispose();
});

test('P1-2: Text Fragment 链接构造与回访 6 小时/每日一次门槛', () => {
  const url = buildSourceJumpUrl('https://example.org/post', { text: '阅读的价值不止在于获取新的信息，更在于把新的判断与已有知识联系起来。' });
  assert.ok(url.startsWith('https://example.org/post#:~:text='));
  assert.equal(buildSourceJumpUrl('javascript:alert(1)', { text: 'bad' }), '');
  assert.equal(extractTextFragment('Hello world from ContextFlow reading workbench extension', 24), 'Hello world from');

  const now = Date.UTC(2026, 11, 18, 12, 0, 0);
  // 不满 6 小时 -> 不显示
  assert.equal(shouldShowRevisitBanner({ lastScrollRatio: 0.4, lastScrollY: 800, lastVisitedAt: now - REVISIT_MIN_GAP_MS + 1000 }, { now }), false);
  // 顶部 -> 不显示
  assert.equal(shouldShowRevisitBanner({ lastScrollRatio: 0.01, lastScrollY: 10, lastVisitedAt: now - REVISIT_MIN_GAP_MS - 1000 }, { now }), false);
  // 满 6 小时且滚动过 -> 显示
  assert.equal(shouldShowRevisitBanner({ lastScrollRatio: 0.4, lastScrollY: 800, lastVisitedAt: now - REVISIT_MIN_GAP_MS }, { now }), true);
  // 24 小时内已提示过 -> 不重复显示
  assert.equal(shouldShowRevisitBanner({ lastScrollRatio: 0.4, lastScrollY: 800, lastVisitedAt: now - REVISIT_MIN_GAP_MS * 2, lastPromptedAt: now - REVISIT_COOLDOWN_MS + 1000 }, { now }), false);
  // LRU 裁剪保留最新项
  const pruned = pruneProgressMap({ a: { lastVisitedAt: 10, lastScrollRatio: 0.2 }, b: { lastVisitedAt: 30, lastScrollRatio: 0.3 }, c: { lastVisitedAt: 20, lastScrollRatio: 0.5 } }, 2);
  assert.deepEqual(Object.keys(pruned), ['b', 'c']);
});

test('P2-8, P2-9, D8, D13, #14, Item 8: 计数口径/单复数引号/CJK 粗体/合法正则/细下划线与构建标识', () => {
  // P2-8 计数统一 & 有想法筛选排除纯高亮
  assert.deepEqual(RECORD_FILTERS.map(([, label]) => label), ['全部', '有想法', '解释', '翻译']);
  const hlOnly = { id: 'h1', action: 'highlight', text: 'A' };
  const hlWithNote = { id: 'h2', action: 'highlight', text: 'B' };
  assert.equal(matchesRecord(hlOnly, 'comments', '', ''), false);
  assert.equal(matchesRecord(hlWithNote, 'comments', '', '想法'), true);
  const counts = summarizeArticleCounts([
    hlOnly,
    hlWithNote,
    { id: 'c2', action: 'comment', parentId: 'h2', value: '想法' },
  ]);
  assert.deepEqual({ highlights: counts.highlights, thoughts: counts.thoughts, pureHighlights: counts.pureHighlights, units: counts.units },
    { highlights: 2, thoughts: 1, pureHighlights: 1, units: 2 });
  assert.equal(formatArticleCounts(counts), '1 条想法 · 1 条高亮');

  // P2-9 Intl.PluralRules & quoteWrap
  assert.equal(pluralEn(1, '1 thought', 'N thoughts'), '1 thought');
  assert.equal(pluralEn(2, '1 thought', 'N thoughts'), 'N thoughts');
  assert.equal(quoteWrap('hi'), '「hi」');
  const prevChrome = globalThis.chrome;
  globalThis.chrome = { i18n: { getUILanguage: () => 'en-US', getMessage: (k, a) => ({ cf_count_thought_one: `${a[0]} thought`, cf_count_thought_other: `${a[0]} thoughts` })[k] || '' } };
  try {
    assert.equal(tp('cf_count_thought_one', 'cf_count_thought_other', '$1 条想法', 1), '1 thought');
    assert.equal(tp('cf_count_thought_one', 'cf_count_thought_other', '$1 条想法', 3), '3 thoughts');
    assert.equal(quoteWrap('hi'), '“hi”');
  } finally { globalThis.chrome = prevChrome; }

  // D8 CJK 粗体渲染
  const mdBox = document.createElement('div');
  renderMarkdownInto(mdBox, '**《收藏者谬误（Collector\'s Fallacy）》**高度支持，在**「核心概念」**中与 `**code**` 并存。');
  const strongs = [...mdBox.querySelectorAll('strong')].map((el) => el.textContent);
  assert.deepEqual(strongs, ["《收藏者谬误（Collector's Fallacy）》", '「核心概念」']);
  assert.equal(mdBox.querySelector('code')?.textContent, '**code**');

  // D13 options.html pattern 合法性（ES v 标志）& P2-10 无内部词
  const optHtml = readFileSync('extension/options.html', 'utf8');
  const pat = optHtml.match(/id="pair-token"[^>]*pattern="([^"]+)"/)?.[1];
  assert.equal(pat, '[A-Za-z0-9_\\-]{43}');
  assert.doesNotThrow(() => new RegExp(`^(?:${pat})$`, 'v'));
  assert.equal(/原文悬停即窥|空间虚线指引/.test(optHtml), false);

  // #14 Highlighter 1px 细下划线、hover 不改背景色相、noted 通道叠加
  const hl = new Highlighter();
  const css = hl._styleText();
  assert.match(css, /contextflow-mark-explain[^}]*text-decoration-thickness:1px;text-underline-offset:\.28em/);
  assert.match(css, /contextflow-noted[^}]*text-decoration-thickness:1px;text-underline-offset:\.28em/);
  const hoverRule = css.match(/::highlight\(contextflow-hover\)\{[^}]+\}/)?.[0] || '';
  assert.equal(hoverRule.includes('background:'), false, '悬停不得覆盖原高亮背景色相');

  // Item 8 诊断报告构建标识：有合法哈希时携带，缺失时省略
  const withBuild = diagnosticReport({ extensionVersion: '1.2.0', build: 'abe150d', connection: { state: 'unpaired' } });
  assert.equal(withBuild.extensionBuild, 'abe150d');
  const withoutBuild = diagnosticReport({ extensionVersion: '1.2.0', build: '', connection: { state: 'unpaired' } });
  assert.equal('extensionBuild' in withoutBuild, false);
});

test('SiYuan / Obsidian / Markdown 底栏平权：按当前已连接后端切换同步按钮并隐藏多余 Obsidian 协议按钮', () => {
  localStorage.clear();
  let online = false;
  let backend = '';
  const p = new Panel(panelHandlers({
    isOnline: () => online,
    getSyncBackend: () => backend,
  }));
  // 1. 离线未连接桌面端：显示 Obsidian 协议快捷按钮，同步按钮与提示涵盖三端
  p.renderStatus();
  assert.equal(p.$('obsidianMd').hidden, false);
  assert.equal(p.$('syncLabel').textContent, '同步');
  assert.match(p.$('sync-tip').textContent, /思源笔记/);
  assert.match(p.$('syncPopover').textContent, /思源笔记/);

  // 2. 已连接且后端为思源笔记：按钮显示「同步思源」，隐藏多余 Obsidian 按钮
  online = true;
  backend = 'siyuan';
  p.renderStatus();
  assert.equal(p.$('syncLabel').textContent, '同步思源');
  assert.equal(p.$('sync').getAttribute('aria-label'), '同步到思源笔记');
  assert.equal(p.$('obsidianMd').hidden, true);

  // 3. 切换为 Obsidian 与本地 Markdown 时分别显示对应标签
  backend = 'obsidian';
  p.renderStatus();
  assert.equal(p.$('syncLabel').textContent, '同步 Obsidian');
  assert.equal(p.$('obsidianMd').hidden, true);

  backend = 'markdown';
  p.renderStatus();
  assert.equal(p.$('syncLabel').textContent, '同步本地');
  assert.equal(p.$('obsidianMd').hidden, true);
  p.dispose();
});

test('首次收起态高亮显示 5 秒温和引导 Toast，点击「展开侧栏」打开侧栏并点亮 1px 空间虚线，同会话仅提示一次', () => {
  localStorage.clear();
  const pNode = document.getElementById('p1').firstChild;
  const range = document.createRange();
  range.setStart(pNode, 0);
  range.setEnd(pNode, 5);

  const app = new App();
  app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
  app.persist = () => Promise.resolve();
  app.reanchor = () => {};
  app.hideTbSoon = () => {};
  let lockedId = null;
  app.tether = { lock: (id) => { lockedId = id; }, hide() {}, draw() {}, dispose() {} };
  const p = new Panel(panelHandlers());
  p.toggle(false, false);
  app.panel = p;

  const toasts = [];
  const origShowToast = p.showToast.bind(p);
  p.showToast = (text, opts) => { toasts.push({ text, opts }); return origShowToast(text, opts); };

  // 第一次高亮（侧栏收起态）→ 显示 5s 引导 Toast
  app.addHighlight(range, 'yellow');
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0].text, '已保存高亮 · 展开侧栏查看 1px 连线与导出');
  assert.equal(toasts[0].opts.duration, 5000);
  assert.equal(toasts[0].opts.actionLabel, '展开侧栏');
  assert.equal(p.$('toast').hidden, false);

  // 点击「展开侧栏」→ 展开侧栏并锁定 1px 连线
  p.$('toast').querySelector('.cf-toast-act').click();
  assert.equal(p.open, true);
  assert.equal(p.tab, 'records');
  assert.ok(lockedId, '点击「展开侧栏」应立即点亮 1px 空间连线');

  // 关闭侧栏后再次高亮 → 同会话不再重复弹出
  p.toggle(false, false);
  app.addHighlight(range, 'green');
  assert.equal(toasts.length, 1);

  p.dispose();
  app.deactivate();
});
