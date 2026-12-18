import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!doctype html><html><body>
  <div id="layout-shell"><article id="main-article"><p>Alpha paragraph for reading and deep thinking.</p><p>Beta paragraph with more detailed context.</p></article></div>
</body></html>`, {
  url: 'https://example.org/stage1-article',
  pretendToBeVisual: true,
});

for (const key of ['window', 'document', 'location', 'localStorage', 'HTMLElement', 'Element', 'Node', 'NodeFilter', 'Range', 'CSSStyleDeclaration', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle']) {
  if (dom.window[key] !== undefined) globalThis[key] = dom.window[key];
}
globalThis.innerWidth = 1280;
globalThis.innerHeight = 800;
globalThis.getSelection = () => dom.window.getSelection();
globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);
globalThis.removeEventListener = dom.window.removeEventListener.bind(dom.window);

const { Panel, hintFor: panelHintFor } = await import('../src/skill/panel.js');
const { App } = await import('../src/skill/main.js');
const { formatRelativeTime } = await import('../src/skill/record-list.js');
const { resolveAnchor } = await import('../src/core/anchor.js');
const api = await import('../src/core/api.js');

function baseHandlers(overrides = {}) {
  return {
    getItems: () => [],
    getLookups: () => [],
    getStats: () => ({ position: 0, quote: 0, fuzzy: 0, orphan: 0 }),
    getNote: () => '',
    isOnline: () => false,
    canConnectService: () => true,
    getConnectionIssue: () => 'PAIRING_REQUIRED',
    outbox: () => 0,
    positionOf: () => 0,
    isOrphan: () => false,
    colorOf: () => '#ffd60a',
    commentOf: () => '',
    onReanchor: () => {},
    onCopyMarkdown: async () => 'Markdown 已复制',
    onDownloadMarkdown: async () => '已下载《测试文章》.md',
    onSendToObsidian: async () => ({ text: '已发送到 Obsidian。没有打开？请确认已安装 Obsidian', duration: 5000 }),
    onSync: async () => ({ backend: 'obsidian', inserted: 1, articles: 1, files: ['note.md'] }),
    api: { getConfig: async () => { throw new Error('offline should not call getConfig'); } },
    ...overrides,
  };
}

test('1. [QA P1-1] Push 布局在 body 为 position:absolute（少数派）与定宽容器溢出（arXiv）时自动防遮挡，关闭/切浮层/销毁后 100% 恢复原内联样式', () => {
  localStorage.clear();
  const body = document.body;
  const shell = document.getElementById('layout-shell');
  const article = document.getElementById('main-article');

  body.style.width = '100%';
  body.style.maxWidth = 'none';
  body.style.right = '0px';
  shell.style.maxWidth = '1120px';
  article.style.maxWidth = '960px';

  const origCS = globalThis.getComputedStyle;
  const origBodyRect = body.getBoundingClientRect;
  const origShellRect = shell.getBoundingClientRect;
  const origArticleRect = article.getBoundingClientRect;

  try {
    // 模拟少数派（position: absolute body）+ arXiv 溢出容器
    globalThis.getComputedStyle = (el) => {
      if (el === body) return { position: 'absolute', backgroundColor: 'rgb(255, 255, 255)' };
      return origCS(el);
    };
    body.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1280, right: body.style.maxWidth && body.style.maxWidth !== 'none' ? parseInt(body.style.maxWidth, 10) : 1280, height: 800 });
    shell.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1120, right: shell.style.maxWidth && parseInt(shell.style.maxWidth, 10) <= 920 ? parseInt(shell.style.maxWidth, 10) : 1120, height: 800 });
    article.getBoundingClientRect = () => ({ left: 20, top: 0, width: 1020, right: article.style.maxWidth && parseInt(article.style.maxWidth, 10) <= 900 ? 20 + parseInt(article.style.maxWidth, 10) : 1040, height: 760 });

    const p = new Panel(baseHandlers());
    p.ui.mode = 'push';
    p.ui.width = 360;
    p.toggle(true, false);

    // 可用宽 1280 - 360 = 920px，body 与 article 均被约束
    assert.equal(body.style.maxWidth, '920px');
    assert.equal(body.style.width, '920px');
    assert.equal(body.style.right, '360px');
    assert.equal(shell.style.maxWidth, '920px');
    assert.equal(article.style.maxWidth, '900px');

    // 切到 float 时无损恢复
    p.setMode('float');
    assert.equal(body.style.width, '100%');
    assert.equal(body.style.maxWidth, 'none');
    assert.equal(body.style.right, '0px');
    assert.equal(shell.style.maxWidth, '1120px');
    assert.equal(article.style.maxWidth, '960px');

    // 再次 push 后关闭面板，同样 100% 恢复
    p.setMode('push');
    assert.equal(body.style.maxWidth, '920px');
    p.toggle(false, false);
    assert.equal(body.style.width, '100%');
    assert.equal(body.style.maxWidth, 'none');
    assert.equal(body.style.right, '0px');
    assert.equal(shell.style.maxWidth, '1120px');
    assert.equal(article.style.maxWidth, '960px');
    assert.equal(document.documentElement.style.marginRight, '');

    // 再次 push 后直接 dispose，零残留
    p.toggle(true, false);
    assert.equal(body.style.maxWidth, '920px');
    p.dispose();
    assert.equal(body.style.width, '100%');
    assert.equal(body.style.maxWidth, 'none');
    assert.equal(body.style.right, '0px');
    assert.equal(shell.style.maxWidth, '1120px');
    assert.equal(article.style.maxWidth, '960px');
  } finally {
    globalThis.getComputedStyle = origCS;
    body.getBoundingClientRect = origBodyRect;
    shell.getBoundingClientRect = origShellRect;
    article.getBoundingClientRect = origArticleRect;
    body.style.cssText = '';
    shell.style.cssText = '';
    article.style.cssText = '';
  }
});

test('1b. [QA P1-1 arXiv 细粒度回归] 父容器含左侧目录偏移（pr.left=240）与 13px 残余溢出时必须扣除 pr.left 并收紧至 0px 重叠，关闭后无损恢复', () => {
  localStorage.clear();
  const body = document.body;
  const shell = document.getElementById('layout-shell');
  const article = document.getElementById('main-article');

  shell.style.maxWidth = '1020px';
  article.style.marginLeft = 'auto';
  article.style.marginRight = 'auto';

  const origCS = globalThis.getComputedStyle;
  const origBodyRect = body.getBoundingClientRect;
  const origShellRect = shell.getBoundingClientRect;
  const origArticleRect = article.getBoundingClientRect;

  try {
    // 模拟 1366 视口 + 360 侧栏（avail=1006），arXiv 左侧目录占 240px
    globalThis.innerWidth = 1366;
    globalThis.getComputedStyle = (el) => {
      if (el === body) return { position: 'static', backgroundColor: 'rgb(255, 255, 255)' };
      return origCS(el);
    };
    body.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1006, right: 1006, height: 800 });
    shell.getBoundingClientRect = () => {
      const w = shell.style.maxWidth ? parseInt(shell.style.maxWidth, 10) : 1020;
      return { left: 240, top: 0, width: w, right: 240 + w, height: 800 };
    };
    article.getBoundingClientRect = () => {
      // 未扣 pr.left 时，父容器 maxWidth=1006 会令居中 article 右缘落到 1019（重叠 13px）
      const pw = shell.style.maxWidth ? parseInt(shell.style.maxWidth, 10) : 1020;
      const aw = article.style.maxWidth ? parseInt(article.style.maxWidth, 10) : Math.min(758, pw);
      const centeredLeft = article.style.marginLeft === '0px' || article.style.marginLeft === '0'
        ? 240
        : 240 + Math.max(0, Math.round((pw - aw) / 2));
      const left = pw > 766 ? 261 : centeredLeft;
      return { left, top: 0, width: aw, right: left + aw, height: 760 };
    };

    const p = new Panel(baseHandlers());
    p.ui.mode = 'push';
    p.ui.width = 360;
    p.toggle(true, false);

    // avail=1006，pr.left=240 → 父容器 maxWidth 必须扣除 240 变为 766px，正文右缘 <= 1006（0px 重叠）
    assert.equal(shell.style.maxWidth, '766px');
    assert.ok(article.getBoundingClientRect().right <= 1006, 'arXiv 正文右缘不得超过侧栏左缘');
    assert.equal(p.$('wrap').classList.contains('float'), false, '成功收缩至 0px 重叠时保持 push 模式不退回浮层');

    // 关闭与销毁后 100% 恢复原内联样式
    p.toggle(false, false);
    assert.equal(shell.style.maxWidth, '1020px');
    assert.equal(article.style.marginLeft, 'auto');
    assert.equal(article.style.marginRight, 'auto');
    assert.equal(article.style.maxWidth, '');
    p.dispose();
  } finally {
    globalThis.innerWidth = 1280;
    globalThis.getComputedStyle = origCS;
    body.getBoundingClientRect = origBodyRect;
    shell.getBoundingClientRect = origShellRect;
    article.getBoundingClientRect = origArticleRect;
    body.style.cssText = '';
    shell.style.cssText = '';
    article.style.cssText = '';
  }
});

test('2. [QA P1-3 & P1-4] 零批注长页 O(1) 短路不扫 DOM；高频变动下 maxWait 防饿死；稳态跳过无关扫描；静默常规离线 warn', async () => {
  localStorage.clear();
  const origWalk = document.createTreeWalker;
  let walkCount = 0;
  document.createTreeWalker = function (...args) {
    walkCount++;
    return origWalk.apply(this, args);
  };

  try {
    const app = new App();
    app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
    app.items = [];
    app.panel = { render() {}, renderStatus() {}, renderBrief() {}, syncMsg() {}, dispose() {} };
    app.hl = {
      items: new Map(),
      set(id, range, style) { this.items.set(id, { range, style }); },
      render() {},
      clear() { this.items.clear(); },
      has(id) { return this.items.has(id); },
      idsInViewport: () => new Set(),
      rectOf: () => null,
    };
    app.minimap = { render() {}, setActiveIds() {}, dispose() {} };

    // 零批注页调用 reanchor() 和 scheduleReanchor() 均 O(1) 短路，绝不扫描 document.body
    app.reanchor();
    app.scheduleReanchor();
    assert.equal(walkCount, 0, '零批注页不应调用 buildTextIndex 扫描 DOM');
    assert.equal(app.timer, null);
    assert.equal(app.maxWaitTimer, null);

    // 构造 1 条失锚记录（待懒加载节点出现）
    app.items = [{
      id: 'h-lazy', action: 'highlight', color: 'yellow', text: 'Lazy loaded phrase',
      anchor: { exact: 'Lazy loaded phrase', prefix: '', suffix: '', start: 0, end: 18 },
      createdAt: Date.now(),
    }];
    app.reanchor();
    assert.equal(walkCount, 1);
    assert.equal(app.stats.orphan, 1);

    // 模拟 150ms 高频 DOM 变动（持续 1.5s），并在 450ms 时懒加载目标段落
    const lazyP = document.createElement('p');
    lazyP.textContent = 'Lazy loaded phrase appears now.';
    const origSetTimeout = globalThis.setTimeout;
    const origClearTimeout = globalThis.clearTimeout;
    // 用快速计时验证 scheduleReanchor 会注册 400ms timer 与 1200ms maxWaitTimer，
    // 连续触发 5 次不会重置 maxWaitTimer
    const scheduled = [];
    let nextId = 1;
    globalThis.setTimeout = (fn, ms) => {
      const id = nextId++;
      scheduled.push({ id, fn, ms, cleared: false });
      return id;
    };
    globalThis.clearTimeout = (id) => {
      const entry = scheduled.find((x) => x.id === id);
      if (entry) entry.cleared = true;
    };

    try {
      app.scheduleReanchor();
      const firstMaxId = app.maxWaitTimer;
      assert.ok(firstMaxId, '必须设置 maxWaitTimer');
      for (let i = 0; i < 6; i++) app.scheduleReanchor();
      assert.equal(app.maxWaitTimer, firstMaxId, '高频 scheduleReanchor 不得重置 maxWaitTimer');

      // 注入目标段落，并触发 maxWait 回调
      document.getElementById('main-article').append(lazyP);
      const maxEntry = scheduled.find((x) => x.id === firstMaxId);
      assert.equal(maxEntry.cleared, false);
      maxEntry.fn();

      assert.equal(app.stats.orphan, 0, 'maxWait 触发后失锚记录应立刻成功恢复');
      assert.equal(app.hl.items.has('h-lazy'), true);

      // 稳态验证：所有 Range 连接且内容未变时，fromMutation 跳过 DOM 扫描
      const walksBefore = walkCount;
      app.reanchor({ fromMutation: true });
      assert.equal(walkCount, walksBefore, '所有锚点稳态有效时，无关 DOM 变动不应重复扫描全文');

      // 若目标段落被移除，fromMutation 立即检测到断开并重新扫描
      lazyP.remove();
      app.reanchor({ fromMutation: true });
      assert.equal(walkCount, walksBefore + 1, '锚点 Range 断开时应重新扫描');
    } finally {
      globalThis.setTimeout = origSetTimeout;
      globalThis.clearTimeout = origClearTimeout;
      lazyP.remove();
    }

    // 静默常规离线 warn
    const origWarn = console.warn;
    let warnCount = 0;
    console.warn = () => { warnCount++; };
    try {
      api.setTransport(async () => {
        const err = new Error('PAIRING_REQUIRED');
        err.code = 'PAIRING_REQUIRED';
        throw err;
      });
      await app.reconcileService();
      await app.reconcileService();
      assert.equal(warnCount, 0, '常规未配对离线模式不应刷屏 console.warn');
    } finally {
      console.warn = origWarn;
    }

    app.deactivate();
  } finally {
    document.createTreeWalker = origWalk;
  }
});

test('3. [UX #3 & Item 10] 未连接速览隐藏失败按钮并显示「连接桌面端」；已连接解释浮层展示 VNOS 快捷芯片并可一键对照本地笔记', async () => {
  localStorage.clear();
  const app = new App();
  app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
  app.online = false;
  app.items = [];
  let connectClicks = 0;
  const p = new Panel(baseHandlers({
    isOnline: () => app.online,
    onOpenConnection: () => { connectClicks++; },
  }));
  app.panel = p;
  app.openConnectionSettings = () => { connectClicks++; };
  app.snapshot = () => ({ anchor: null, offset: 0 });
  app.hideTbSoon = () => {};

  // 未连接时文章速览隐藏必然失败的「生成速览」，只给「连接桌面端」
  await app.autoSummarize(false);
  const briefHtml = p.$('brief').innerHTML;
  assert.doesNotMatch(briefHtml, /生成速览/);
  const briefBtn = p.$('brief').querySelector('button');
  assert.equal(briefBtn.textContent, '连接桌面端');
  briefBtn.click();
  assert.equal(connectClicks, 1);

  // 已连接时打开解释浮层展示 3 枚 VNOS 快捷芯片，点「对照我的笔记」一键提交
  app.online = true;
  let submittedQuestion = null;
  app.runExplain = async (q) => { submittedQuestion = q; };
  const range = {
    toString: () => 'Local-first knowledge synthesis',
    getBoundingClientRect: () => ({ left: 60, top: 80, bottom: 100, right: 240, width: 180, height: 20 }),
  };
  app.doExplain(range);
  const pop = app.pops.explain;
  const chipsWrap = pop.$('quickChips');
  assert.equal(chipsWrap.hidden, false, '已连接时应展示快捷芯片栏');
  const chips = [...chipsWrap.querySelectorAll('.qchip')];
  assert.deepEqual(chips.map((c) => c.textContent.trim()), ['对照我的笔记', '查证域外资料', '通俗解释']);
  assert.equal(chips[0].classList.contains('featured'), true);
  chips[0].click();
  assert.match(submittedQuestion, /授权的本地笔记库/);
  assert.match(submittedQuestion, /来源笔记标题/);

  // 切回未连接后，芯片与输入框一并隐藏
  app.online = false;
  app.doExplain(range);
  assert.equal(pop.el.classList.contains('unpaired'), true);
  assert.equal(chipsWrap.hidden, true);

  p.dispose();
  app.deactivate();
});

test('4. [UX #4 & P2-8] 侧栏连接提示条可点 × 关闭并全局持久化、超过 3 次展开自动收起、状态文案统一「想法/高亮」口径且提供底栏文字入口', () => {
  localStorage.clear();
  const comments = { a1: '一条真实想法', a2: '' };
  const p = new Panel(baseHandlers({
    getItems: () => [{ id: 'a1', text: '段落一' }, { id: 'a2', text: '段落二' }],
    getStats: () => ({ position: 2, quote: 0, fuzzy: 0, orphan: 0 }),
    commentOf: (id) => comments[id] || '',
  }));
  p.renderStatus();
  // 状态文案改成人话「1 条想法 · 1 条高亮 · 仅保存在本机」
  assert.match(p.$('stat').querySelector('.stat-main').textContent, /1 条想法 · 1 条高亮 · 仅保存在本机/);
  assert.doesNotMatch(p.$('stat').querySelector('.stat-main').textContent, /已定位/);
  assert.equal(p.$('connectionNote').hidden, false);
  assert.equal(p.$('footConnect').hidden, true);

  // 点击 24×24 × 按钮关闭提示条，入口收进页脚文字按钮
  p.$('dismissConnectionNote').click();
  assert.equal(p.$('connectionNote').hidden, true);
  assert.equal(p.$('footConnect').hidden, false);
  assert.equal(p.$('footConnect').textContent, '连接桌面端');

  // 主动点过 AI 功能（nudgeConnection）可再次唤出提示条
  p.nudgeConnection();
  assert.equal(p.$('connectionNote').hidden, false);
  p.dispose();

  // 超过 3 次展开自动收起（新实例未手动点过 ×）
  localStorage.clear();
  const p2 = new Panel(baseHandlers());
  p2.toggle(true); p2.toggle(false); // 1
  p2.toggle(true); p2.toggle(false); // 2
  p2.toggle(true); p2.toggle(false); // 3
  assert.equal(p2.$('connectionNote').hidden, false);
  p2.toggle(true); // 4 > 3
  assert.equal(p2.$('connectionNote').hidden, true, '打开超过 3 次后默认收起顶部提示条');
  assert.equal(p2.$('footConnect').hidden, false, '收起后底栏保留「连接桌面端」入口');
  p2.dispose();
});

test('5. [UX #5] 统一 Toast 反馈、原位批注完成提示与把手弹跳、诚实下载/Obsidian 反馈与 10 分钟防重复确认', async () => {
  localStorage.clear();
  const app = new App();
  app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
  app.articleTitle = '深度阅读工作台';
  app.items = [{ id: 'h1', action: 'highlight', text: '测试句', color: 'yellow', createdAt: Date.now() }];
  const p = new Panel(baseHandlers({
    getItems: () => app.items,
    onDownloadMarkdown: () => app.downloadMarkdown(),
    onSendToObsidian: () => app.sendToObsidian(),
  }));
  app.panel = p;
  app.portableMarkdown = async () => '# 深度阅读工作台\n\n> 测试句\n';
  app.copyText = async () => {};

  // 1) 下载反馈：「已下载《标题》.md」
  const origCreateUrl = URL.createObjectURL;
  const origRevokeUrl = URL.revokeObjectURL;
  URL.createObjectURL = () => 'blob:stage1-test';
  URL.revokeObjectURL = () => {};
  try {
    const dlMsg = await app.downloadMarkdown();
    assert.match(dlMsg, /^已下载《深度阅读工作台》\.md$/);
    p.notifyAction(dlMsg);
    assert.equal(p.$('toast').hidden, false);
    assert.match(p.$('toast').textContent, /已下载《深度阅读工作台》\.md/);
  } finally {
    URL.createObjectURL = origCreateUrl;
    URL.revokeObjectURL = origRevokeUrl;
  }

  // 2) Obsidian 诚实文案 + 「改为下载」+ 10 分钟内重复发送二次确认
  const firstObs = await app.sendToObsidian();
  assert.match(firstObs.text, /已尝试打开 Obsidian。没有反应？/);
  assert.equal(firstObs.actionLabel, '改为下载');

  const secondObs = await app.sendToObsidian();
  assert.match(secondObs.text, /新建一份副本/);
  assert.equal(secondObs.actionLabel, '仍然发送');
  assert.equal(secondObs.duration, 0);

  // 3) 原位批注完成后弹出 Toast「已保存批注」「在侧栏查看」+ 把手计数轻弹动画
  app.commitCommentDraft = async () => {};
  const tip = app.commentTipFor();
  tip.open({ left: 100, top: 100, right: 200, bottom: 120, width: 100, height: 20 }, {
    id: 'h1', source: '测试句', value: '我的想法',
  });
  tip.$('done').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(p.$('toast').hidden, false);
  assert.match(p.$('toast').textContent, /已保存批注/);
  assert.match(p.$('toast').textContent, /在侧栏查看/);
  assert.equal(p.$('gn').classList.contains('bump'), true);

  p.dispose();
  app.deactivate();
});

test('6. [UX #6] 齿轮始终在侧栏内打开设置（离线展示连接卡与本地设置且不请求 getConfig）；离线点同步弹出内联气泡', async () => {
  localStorage.clear();
  let configCalls = 0, connectCalls = 0;
  const p = new Panel(baseHandlers({
    isOnline: () => false,
    onOpenConnection: () => { connectCalls++; },
    api: { getConfig: async () => { configCalls++; return {}; } },
  }));
  p.toggle(true, false);

  // 齿轮打开侧栏内设置，展示离线连接卡、阅读与导出章节，不请求 getConfig
  p.$('cfg').click();
  assert.equal(p.settingsOpen, true);
  assert.equal(connectCalls, 0);
  assert.equal(configCalls, 0);
  assert.equal(p.$('s-offlineBanner').hidden, false);
  assert.equal(p.$('s-chapter-local').hidden, false);
  assert.equal(p.$('s-chapter-translate').hidden, true);
  // 本地布局切换可用
  p.$('s-toggleLayout').click();
  assert.equal(p.ui.mode, 'float');
  assert.equal(p.$('s-layoutValue').textContent, '浮在正文上');

  // 回到阅读记录，点同步弹出 260px 内联气泡而非跳页
  p.toggleSettings();
  await p.doSync();
  assert.equal(connectCalls, 0);
  assert.equal(p.$('syncPopover').hidden, false);
  assert.match(p.$('syncPopover').textContent, /同步到笔记库需要桌面端/);
  // Esc 关闭气泡但不关闭整个侧栏
  p.$('wrap').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(p.$('syncPopover').hidden, true);
  assert.equal(p.open, true);

  p.dispose();
});

test('7. [UX #7 & #12] 报错提示清除开发者术语（桌面端零 npm/PATH/userscript/服务端日志），旧命令行模式保留兼容分支', () => {
  const app = new App();
  app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
  const forbidden = /(npm run server|\bPATH\b|userscript|服务端日志)/i;
  const codes = [
    { code: 'PAIRING_REQUIRED' },
    { code: 'LLM_BRIDGE_UNAVAILABLE' },
    { code: 'NO_AGENT' },
    { code: 'AGENT_SPAWN' },
    { code: 'AGENT_TIMEOUT' },
    { code: 'AGENT_AUTH' },
    { code: 'AGENT_EMPTY' },
    { code: 'AGENT_ERROR' },
    { code: 'AGENT_PARSE' },
    { code: 'NO_API_KEY' },
    { status: 500 },
    {},
  ];
  for (const err of codes) {
    const hint = app.hintFor(err, { legacy: false });
    assert.doesNotMatch(hint, forbidden, `桌面端 hintFor(${JSON.stringify(err)}) 不应含开发者术语: ${hint}`);
  }
  assert.match(app.hintFor({ code: 'PAIRING_REQUIRED' }), /连接桌面端/);
  assert.match(app.hintFor({ code: 'AGENT_AUTH' }), /\/login/);
  assert.match(app.hintFor({}, { legacy: true }), /npm run server/);
  assert.match(app.hintFor({ code: 'AGENT_SPAWN' }, { legacy: true }), /PATH/);
  assert.match(app.hintFor({ code: 'AGENT_ERROR' }, { legacy: true }), /服务端日志/);

  // panel.js 的 hintFor 同样区分桌面端与旧命令行分支
  assert.doesNotMatch(panelHintFor('无此路由 404'), forbidden);
  assert.doesNotMatch(panelHintFor('Failed to fetch'), forbidden);
  assert.match(panelHintFor('无此路由 404', { legacy: true }), /npm run server/);
  assert.match(panelHintFor('Failed to fetch', { legacy: true }), /npm run server/);
  app.deactivate();
});

test('8. [UX #8] 记录卡片去噪重排：无可见 #01/在读/●批注、纯高亮按需展开「+ 写下想法」、常显 ⋯ 菜单与 24×24 换色区、人话空态', () => {
  localStorage.clear();
  const recolored = [];
  const items = [
    { id: 'pure-hl', text: '仅高亮尚未写想法的原文', color: 'yellow', createdAt: Date.now() - 120000 },
    { id: 'noted-hl', text: '已写下想法的原文', color: 'green', createdAt: Date.now() - 3600000 },
  ];
  const comments = { 'noted-hl': '这是我写下的批注想法' };
  const p = new Panel(baseHandlers({
    getItems: () => items,
    commentOf: (id) => comments[id] || '',
    onRecolorHighlight: (id, color) => recolored.push([id, color]),
    getLookups: (k) => k === 'explain' ? [{
      id: 'exp-1', action: 'explain', text: '解释段', value: '解释回答',
      createdAt: Date.now() - 5000, extra: { question: '为什么？' },
    }] : [],
  }));
  p.toggle(true, false);

  const pureCard = p.records.views.get('pure-hl').el;
  const notedCard = p.records.views.get('noted-hl').el;
  const expCard = p.records.views.get('exp-1').el;

  // 去掉可见 #01、在读胶囊、● 批注标签；解释卡保留「解释」标签
  assert.equal(pureCard.querySelector('.seq').textContent, '', '高亮卡不再渲染可见 #01');
  assert.doesNotMatch(pureCard.textContent, /#0?1\b/, '卡片文本中不应出现可见 #01');
  assert.equal(pureCard.querySelector('.in-view-tag'), null, '不再渲染「在读」胶囊');
  assert.equal(pureCard.querySelector('.kind-pill'), null, '高亮批注卡不再渲染「● 批注」标签');
  assert.equal(expCard.querySelector('.kind-pill').textContent, '解释');

  // 视口内通过 .source-group.in-view + 左侧 2px --group-accent 竖线表达
  p.setViewportActive(new Set(['pure-hl']));
  assert.equal(pureCard.closest('.source-group').classList.contains('in-view'), true);
  assert.match(p.sh.querySelector('style').textContent, /\.source-group\.in-view\{[^}]*inset 2px 0 0 var\(--group-accent/);

  // 纯高亮不渲染常驻空编辑器，显示「+ 写下想法」，点击后才原地挂载编辑器
  assert.equal(pureCard.querySelector('.cmt .rc-text'), null, '纯高亮默认不渲染空编辑器');
  const addBtn = pureCard.querySelector('.add-thought-btn');
  assert.ok(addBtn && !addBtn.hidden);
  assert.match(addBtn.textContent, /写下想法/);
  addBtn.click();
  assert.ok(pureCard.querySelector('.cmt .rc-text'), '点击「+ 写下想法」后应原地展开编辑器');
  assert.equal(addBtn.hidden, true);

  // 有内容的批注卡直接显示编辑器
  assert.ok(notedCard.querySelector('.cmt .rc-text'));

  // 常显 24×24 「⋯」菜单按钮，收拢 4 色切换（24×24）和编辑/解释/分享/删除
  const moreBtn = pureCard.querySelector('.more-btn');
  assert.ok(moreBtn);
  assert.equal(moreBtn.getAttribute('aria-expanded'), 'false');
  moreBtn.click();
  assert.equal(moreBtn.getAttribute('aria-expanded'), 'true');
  const menu = pureCard.querySelector('.more-menu');
  assert.equal(menu.hidden, false);
  const blueDot = menu.querySelector('.cdot[data-c="blue"]');
  assert.equal(blueDot.getAttribute('aria-label'), '切换为蓝色高亮');
  blueDot.click();
  assert.deepEqual(recolored, [['pure-hl', 'blue']]);

  // 相对时间格式化（无硬编码 zh-CN）
  assert.equal(formatRelativeTime(Date.now() - 10_000), '刚刚');
  assert.match(formatRelativeTime(Date.now() - 5 * 60_000), /5 分钟前/);
  assert.match(formatRelativeTime(Date.now() - 2 * 3600_000), /2 小时前/);

  // 空态文案无内部术语
  const pEmpty = new Panel(baseHandlers());
  pEmpty.toggle(true, false);
  const emptyText = pEmpty.records.empty.textContent;
  assert.doesNotMatch(emptyText, /1px|空间虚线|热力标尺/);
  assert.match(emptyText, /写下的想法会按原文顺序出现在这里/);

  p.dispose();
  pEmpty.dispose();
});
