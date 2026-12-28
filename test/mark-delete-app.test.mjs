// App 级删除语义。
//
// 组件测试能证明 × 会回调 id，但不能证明 id 被分派到正确的删除路径、pending job 会取消、
// 晚到结果不会把记录复活。这些是「直接删」真正危险的竞态。
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><p>x</p></body>', { url: 'https://example.com/a' });
for (const k of ['window', 'document', 'location', 'localStorage', 'Node', 'NodeFilter', 'Range']) {
  global[k] = dom.window[k];
}
global.performance = { now: () => Date.now() };
global.scrollY = 0;
global.scrollTo = () => {};
global.getSelection = () => ({ isCollapsed: true });
global.addEventListener = dom.window.addEventListener.bind(dom.window);
global.removeEventListener = dom.window.removeEventListener.bind(dom.window);
global.requestAnimationFrame = (fn) => fn();

const api = await import('../src/core/api.js');
const { App, isEditableNode } = await import('../src/skill/main.js');

let pass = 0;
const t = async (name, fn) => {
  try { await fn(); console.log(`  ok   ${name}`); pass++; }
  catch (e) { console.log(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; }
};

const ev = (id, action, extra = {}) => ({
  id, action, urlKey: 'https://example.com/a', url: location.href, title: 'T',
  text: id, value: action === 'highlight' ? null : 'result', createdAt: 1,
  anchor: { exact: id, prefix: '', suffix: '', start: 0, end: id.length },
  extra,
});

function bare(items = []) {
  localStorage.clear();
  const a = new App();
  a.items = items;
  a.markDelete = { hideCalls: 0, hide() { this.hideCalls++; } };
  a.panel = {
    render() {}, renderStatus() {}, focusItem() {},
    updateCommentDraft(id, value) { a.panelDraft = [id, value]; },
    updateLookupSupplement(id, value) { a.panelSupplement = [id, value]; },
    markCommentEditing(id, on) { a.panelEditing = [id, on]; },
  };
  a.reanchor = () => { a.reanchored = (a.reanchored || 0) + 1; };
  a.tipFor = () => ({ close() { a.closed = true; } });
  return a;
}

console.log('App：标记就地删除\n');

await t('deleteMarked：高亮分派到 deleteHighlight', () => {
  const a = bare([ev('h', 'highlight')]);
  let h = 0, q = 0;
  a.deleteHighlight = (id) => { h++; assert.equal(id, 'h'); };
  a.deleteLookup = () => { q++; };
  a.deleteMarked('h');
  assert.equal(h, 1); assert.equal(q, 0);
});

await t('deleteMarked：翻译/解释分派到 deleteLookup', () => {
  for (const action of ['translate', 'explain']) {
    const a = bare([ev('x', action)]);
    let h = 0, q = 0;
    a.deleteHighlight = () => { h++; };
    a.deleteLookup = (id) => { q++; assert.equal(id, 'x'); };
    a.deleteMarked('x');
    assert.equal(h, 0); assert.equal(q, 1);
  }
});

await t('deleteMarked：未知/已消失 id no-op', () => {
  const a = bare([]);
  let n = 0;
  a.deleteHighlight = a.deleteLookup = () => { n++; };
  a.deleteMarked('missing');
  assert.equal(n, 0);
});

await t('删除高亮连带删除它的 comment', async () => {
  const calls = [];
  api.setTransport(async (path, init) => {
    calls.push({ path, method: init?.method });
    return { status: 200, body: {} };
  });
  const h = ev('h', 'highlight');
  const c = { ...ev('c', 'comment'), parentId: 'h', value: 'comment' };
  const a = bare([h, c]);
  a.deleteHighlight('h');
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(a.items, []);
  assert.deepEqual(calls.map((x) => x.path).sort(), ['/events/c', '/events/h']);
  assert.ok(a.reanchored);
  assert.ok(a.markDelete.hideCalls);
});

await t('原位与侧栏输入共享同一份批注草稿并双向镜像', () => {
  const h = ev('h-sync', 'highlight');
  const a = bare([h]);
  a.commentPop = {
    open$: true, id: h.id,
    setValue(id, value) { a.popDraft = [id, value]; },
    markSaved(id) { a.popSaved = id; },
  };
  a.editingCommentId = h.id;

  a.updateCommentDraft(h.id, '原位输入', 'popover');
  assert.deepEqual(a.panelDraft, [h.id, '原位输入']);
  assert.equal(a.handlers().commentOf(h.id), '原位输入');

  a.handlers().onCommentInput(h.id, '侧栏输入');
  assert.deepEqual(a.popDraft, [h.id, '侧栏输入']);
  assert.equal(a.handlers().commentOf(h.id), '侧栏输入');
});

await t('批注草稿提交后仍沿用原有 comment 子记录协议', async () => {
  const h = ev('h-save', 'highlight');
  const a = bare([h]);
  const persisted = [];
  a.persist = (events) => persisted.push(...events);
  await a.commitCommentDraft(h.id, '  一条批注  ', 'popover');
  const comment = a.commentFor(h.id);
  assert.ok(comment);
  assert.equal(comment.action, 'comment');
  assert.equal(comment.parentId, h.id);
  assert.equal(comment.value, '一条批注');
  assert.deepEqual(persisted, [comment]);
  assert.equal(a.commentDrafts.has(h.id), false);
});

await t('批注落盘失败保留共享草稿，重试相同文字仍重新落盘', async () => {
  const h = ev('h-retry-save', 'highlight');
  const a = bare([h]);
  let calls = 0;
  a.persist = async () => { if (++calls === 1) throw new Error('配额不足'); };
  await assert.rejects(() => a.commitCommentDraft(h.id, '不能丢失', 'popover'), /配额不足/);
  assert.equal(a.commentDrafts.get(h.id), '不能丢失');
  await a.commitCommentDraft(h.id, '不能丢失', 'popover');
  assert.equal(calls, 2);
  assert.equal(a.commentDrafts.has(h.id), false);
});

await t('解释补充在原文旁与右栏共用记录，并在重新解释后保留', () => {
  const explanation = ev('ex-supp', 'explain', { question: '为什么', supplement: '旧补充' });
  const a = bare([explanation]);
  const persisted = [];
  a.persist = (events) => persisted.push(...events);
  a.pops = { explain: { setSupplementValue(id, value) { a.popSupplement = [id, value]; } } };

  a.updateLookupSupplement(explanation.id, '原文旁输入', false, 'popover');
  assert.deepEqual(a.panelSupplement, [explanation.id, '原文旁输入']);
  assert.equal(explanation.extra.supplement, '原文旁输入');
  assert.equal(persisted.length, 0, '输入阶段不应逐字持久化');

  a.updateLookupSupplement(explanation.id, '右栏提交', true, 'panel');
  assert.deepEqual(a.popSupplement, [explanation.id, '右栏提交']);
  assert.deepEqual(persisted, [explanation]);

  persisted.length = 0;
  a.saveLookup('explain', {
    text: explanation.text, value: '新答案', anchor: explanation.anchor,
    extra: { question: '为什么' },
  });
  assert.equal(a.items[0].extra.supplement, '右栏提交');
  assert.equal(persisted[0].extra.supplement, '右栏提交');
});

await t('点击工具条批注创建高亮后打开原位编辑器，不再强制跳右栏', () => {
  document.body.innerHTML = '<p>alpha beta gamma</p>';
  const text = document.querySelector('p').firstChild;
  const range = document.createRange();
  range.setStart(text, 6); range.setEnd(text, 10);
  range.getBoundingClientRect = () => ({ left: 80, top: 120, right: 150, bottom: 142, width: 70, height: 22 });
  const a = bare([]);
  a.persist = () => {};
  a.reanchor = () => {};
  a.hideTbSoon = () => {};
  let opened = null, sideFocus = 0;
  a.openCommentEditor = (item, rect) => { opened = { item, rect }; };
  a.panel.focusItem = () => { sideFocus++; };
  const oldSelection = global.getSelection;
  global.getSelection = () => ({ removeAllRanges() {} });
  try { a.addHighlight(range, 'yellow', true); } finally { global.getSelection = oldSelection; }
  assert.equal(a.items.length, 1);
  assert.equal(a.items[0].text, 'beta');
  assert.equal(opened.item.id, a.items[0].id);
  assert.equal(opened.rect.left, 80);
  assert.equal(sideFocus, 0, '批注不应再强制把注意力移到右侧栏');
});

await t('删除普通 lookup：本地立即消失并请求软删', async () => {
  const calls = [];
  api.setTransport(async (path, init) => { calls.push({ path, method: init?.method }); return { status: 200, body: {} }; });
  const a = bare([ev('tr', 'translate')]);
  a.deleteLookup('tr');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(a.items.length, 0);
  assert.ok(calls.some((x) => x.path === '/events/tr' && x.method === 'DELETE'));
});

await t('删除 pending explain：abort 本地轮询 + cancel 服务端 job', async () => {
  const calls = [];
  api.setTransport(async (path, init) => { calls.push({ path, method: init?.method }); return { status: 200, body: { canceled: true } }; });
  const p = ev('ex', 'explain', { status: 'running', jobId: 'j7' });
  p.value = null;
  const a = bare([p]);
  const ctl = new AbortController();
  a.lookupRuns.set('ex', ctl);
  a.watching = 'ex';
  a.deleteLookup('ex');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(ctl.signal.aborted, true);
  assert.equal(a.lookupRuns.has('ex'), false);
  assert.equal(a.closed, true, '正在看的解释浮层没关闭');
  assert.ok(calls.some((x) => x.path === '/jobs/j7' && x.method === 'DELETE'), '没 cancel job');
  assert.ok(calls.some((x) => x.path === '/events/ex' && x.method === 'DELETE'), '没删 event');
});

await t('cancelJob 失败不阻塞本地删除', async () => {
  api.setTransport(async (path) => {
    if (path.startsWith('/jobs/')) return { status: 500, body: { error: 'cancel failed' } };
    return { status: 200, body: {} };
  });
  const p = ev('ex', 'explain', { status: 'running', jobId: 'j7' }); p.value = null;
  const a = bare([p]);
  assert.doesNotThrow(() => a.deleteLookup('ex'));
  assert.equal(a.items.length, 0);
});

await t('晚到 explain 结果不能复活已删除记录', async () => {
  let resolveExplain;
  const answer = new Promise((r) => { resolveExplain = r; });
  // api.explain 先 POST /explain。用 mode != job 的同步结果，但故意晚到
  api.setTransport(async (path) => {
    if (path === '/explain') return answer;
    return { status: 200, body: {} };
  });
  const p = ev('ex', 'explain', { status: 'running' }); p.value = null;
  const a = bare([p]);
  a.saveLookup = () => { a.saved = true; };
  a.patchLookup = () => { a.patched = true; };
  const run = a.pollExplain('ex', { text: 'x', question: 'q', anchor: p.anchor, offset: 0 });
  a.deleteLookup('ex');
  resolveExplain({ status: 200, body: { answer: '晚到答案', question: 'q' } });
  await run;
  assert.equal(a.saved, undefined, '晚到结果把已删除记录复活了');
  assert.equal(a.patched, undefined, 'abort 被写成了错误记录');
  assert.equal(a.items.length, 0);
});

await t('划词过滤：严格跳过编辑器/输入控件节点及非空白长度 < 2 的选区', async () => {
  const prevObserver = global.MutationObserver;
  const prevSel = global.getSelection;
  const prevInnerW = global.innerWidth;
  const prevInnerH = global.innerHeight;
  global.MutationObserver = dom.window.MutationObserver;
  global.innerWidth = 1280;
  global.innerHeight = 800;
  document.body.innerHTML = `
    <article><p id="normal">ContextFlow reading test</p></article>
    <input id="inp" value="hello world" />
    <textarea id="ta">hello world</textarea>
    <div id="ce-empty" contenteditable=""><span>editable empty</span></div>
    <div id="ce-true" contenteditable="true"><p>editable true</p></div>
    <div id="ce-plain" contenteditable="plaintext-only"><p>editable plain</p></div>
    <div id="tb-role" role="textbox"><p>textbox role</p></div>
    <div class="CodeMirror"><span id="cm">cm code</span></div>
    <div class="monaco-editor"><span id="monaco">monaco code</span></div>
    <div class="ProseMirror"><p id="pm">prosemirror text</p></div>
  `;
  const a = bare([]);
  a.tb = { style: { display: 'none', left: '', top: '' }, getBoundingClientRect: () => ({ width: 280, height: 40 }) };
  a.wire();
  try {
    assert.equal(isEditableNode(document.getElementById('normal').firstChild), false);
    for (const sel of ['#inp', '#ta', '#ce-empty span', '#ce-true p', '#ce-plain p', '#tb-role p', '#cm', '#monaco', '#pm']) {
      const node = document.querySelector(sel);
      assert.equal(isEditableNode(node), true, `应判定为可编辑节点：${sel}`);
      if (node.firstChild) assert.equal(isEditableNode(node.firstChild), true, `内部文本节点也应判定为可编辑：${sel}`);
    }

    const triggerMouseup = (target, textNode, textStr, anchorNode = textNode, focusNode = textNode) => {
      const fakeRange = {
        toString: () => textStr,
        commonAncestorContainer: textNode,
        startContainer: textNode,
        endContainer: textNode,
        getBoundingClientRect: () => ({ left: 100, top: 200, right: 200, bottom: 220, width: 100, height: 20 }),
      };
      global.getSelection = () => ({
        isCollapsed: false,
        rangeCount: 1,
        anchorNode,
        focusNode,
        getRangeAt: () => fakeRange,
      });
      target.dispatchEvent(new dom.window.MouseEvent('mouseup', { bubbles: true }));
    };

    const normalP = document.getElementById('normal');
    // 1. 非空白长度 < 2（单字、空白加单字）不弹工具条
    triggerMouseup(normalP, normalP.firstChild, ' a ');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(a.tb.style.display, 'none', '非空白长度 < 2 不得弹出划词条');

    triggerMouseup(normalP, normalP.firstChild, '好');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(a.tb.style.display, 'none', '单汉字选区不得弹出划词条');

    // 2. 编辑器内选区（ProseMirror / Monaco / CodeMirror / contenteditable / input）不弹工具条
    const pmText = document.getElementById('pm').firstChild;
    triggerMouseup(document.getElementById('pm'), pmText, 'prosemirror');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(a.tb.style.display, 'none', 'ProseMirror 内划词不得弹出');

    // 选区 anchorNode 落在可编辑区域内（即使 target 在外面）也不弹
    triggerMouseup(normalP, normalP.firstChild, 'ContextFlow', document.getElementById('monaco').firstChild, normalP.firstChild);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(a.tb.style.display, 'none', 'anchorNode 在可编辑节点内不得弹出');

    // 3. 普通正文 >= 2 非空白字符正常弹出工具条
    triggerMouseup(normalP, normalP.firstChild, 'AI');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(a.tb.style.display, 'flex', '普通文章非空白 >= 2 字符应弹出划词条');
  } finally {
    a.deactivate();
    global.MutationObserver = prevObserver;
    global.getSelection = prevSel;
    global.innerWidth = prevInnerW;
    global.innerHeight = prevInnerH;
    document.body.innerHTML = '<p>x</p>';
  }
});

await t('0 批注网页不保存阅读进度也不弹出回访条；存在至少 1 条批注时才恢复进度与回访提示', async () => {
  const saved = [];
  let bannerCalls = 0;
  const staleProgress = {
    lastScrollRatio: 0.45,
    lastScrollY: 820,
    lastVisitedAt: Date.now() - 8 * 60 * 60 * 1000,
    lastPromptedAt: 0,
  };

  // 场景 1：0 批注页面（含只有已删除记录的情况）
  const emptyApp = bare([{ ...ev('dead', 'highlight'), deletedAt: 100 }]);
  emptyApp.saveReadingProgress = async (k, entry) => saved.push({ k, entry });
  emptyApp.getReadingProgress = async () => staleProgress;
  emptyApp.panel.showRevisitBanner = () => { bannerCalls++; };
  emptyApp.flushProgressSave();
  emptyApp.scheduleProgressSave();
  await emptyApp.checkPendingJumpAndRevisit();
  assert.equal(saved.length, 0, '0 批注网页绝不保存进度');
  assert.equal(bannerCalls, 0, '0 批注网页绝不弹出回访条');
  assert.equal(Boolean(emptyApp._progressSaveTimer), false, '0 批注网页不挂滚动保存定时器');

  // 场景 2：至少 1 条真实高亮记录
  const annotatedApp = bare([ev('h1', 'highlight')]);
  annotatedApp.saveReadingProgress = async (k, entry) => saved.push({ k, entry });
  annotatedApp.getReadingProgress = async () => staleProgress;
  let shownOpts = null;
  annotatedApp.panel.showRevisitBanner = (opts) => { bannerCalls++; shownOpts = opts; };
  await annotatedApp.checkPendingJumpAndRevisit();
  assert.equal(bannerCalls, 1, '有真实批注的文章满足回访条件时应弹出回访条');
  assert.match(shownOpts.countLabel, /1 条高亮/);
  assert.equal(saved.length, 1, '有真实批注的文章应保存进度');
  emptyApp.deactivate();
  annotatedApp.deactivate();
});

await t('点击高亮：放行内部超链接/按钮；侧栏收起时弹 HoverPeek 不暴力推开侧栏；侧栏已展开时定位条目', () => {
  const prevObserver = global.MutationObserver;
  global.MutationObserver = dom.window.MutationObserver;
  document.body.innerHTML = '<p id="p">Read <a id="lnk" href="#details">details</a> and <button id="btn" type="button">ok</button> here.</p>';
  const h = ev('h-click', 'highlight');
  const a = bare([h]);
  let focusCalls = 0, peekShowCalls = 0, peekHideCalls = 0, flashCalls = 0, markDeleteShowCalls = 0;
  a.markDelete = { hideCalls: 0, hide() { this.hideCalls++; }, show() { markDeleteShowCalls++; } };
  a.panel = {
    open: false,
    render() {},
    renderStatus() {},
    focusItem() { focusCalls++; },
    focusLookup() { focusCalls++; },
  };
  a.hl = {
    items: new Map([[h.id, {}]]),
    hitTest: () => h.id,
    flash: () => { flashCalls++; },
    has: () => true,
    anchorRectOf: () => ({ left: 40, top: 100, right: 180, bottom: 120, width: 140, height: 20 }),
    rectOf: () => ({ left: 40, top: 100, right: 180, bottom: 120, width: 140, height: 20 }),
    endRectOf: () => ({ left: 170, top: 100, right: 180, bottom: 120, width: 10, height: 20 }),
    clear() {},
    setHover() {},
    clearHover() {},
  };
  a.hoverPeek = {
    show: () => { peekShowCalls++; },
    hide: () => { peekHideCalls++; },
    dispose() {},
  };
  a.wire();
  try {
    // 1. 点击高亮内部的 <a> 和 <button>：直接放行，不弹微卡也不开侧栏
    document.getElementById('lnk').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: 60, clientY: 110 }));
    document.getElementById('btn').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: 60, clientY: 110 }));
    assert.equal(peekShowCalls, 0, '不得劫持高亮内超链接或按钮');
    assert.equal(focusCalls, 0);
    assert.equal(flashCalls, 0);

    // 2. 侧栏收起态点击高亮正文：弹 HoverPeek 微卡，绝不展开侧栏
    document.getElementById('p').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: 50, clientY: 110 }));
    assert.equal(peekShowCalls, 1, '侧栏收起时点击高亮应原地弹出 HoverPeek 微卡');
    assert.equal(focusCalls, 0, '侧栏收起时不得一碰高亮就推开 360px 侧栏');

    // 3. 侧栏已展开态点击高亮正文：定位侧栏记录并收起 HoverPeek，显示 markDelete
    a.panel.open = true;
    document.getElementById('p').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, clientX: 50, clientY: 110 }));
    assert.equal(focusCalls, 1, '侧栏已展开时点击高亮应聚焦侧栏对应条目');
    assert.equal(peekHideCalls, 1);
    assert.equal(markDeleteShowCalls, 1);
  } finally {
    a.deactivate();
    global.MutationObserver = prevObserver;
    document.body.innerHTML = '<p>x</p>';
  }
});

await t('resolveDesktopInstallState 超时放宽至 1200ms，500ms 慢探测不会误判桌面端未安装', async () => {
  const a = bare([]);
  a.probeDesktopNative = () => new Promise((resolve) => setTimeout(() => resolve({ installed: true, serviceVersion: '1.2.1' }), 450));
  const res = await a.resolveDesktopInstallState();
  assert.equal(res.installed, true);
  assert.equal(res.serviceVersion, '1.2.1');
  a.deactivate();
});

await t('跟进旧作业被新请求接替时清理旧计时，且不清掉新请求的显示权', async () => {
  const replies = [];
  api.setTransport(() => new Promise((resolve) => replies.push(resolve)));
  const a = bare([ev('ex', 'explain', { status: 'running' })]);
  const draft = { text: 'x', question: 'q', anchor: null };
  let stopped = 0, saved = 0;
  a.saveLookup = () => saved++;
  const old = a.followJob('ex', 'j1', draft, { tk: { stop() { stopped++; } } });
  const next = a.followJob('ex', 'j1', draft);
  replies[0]({ status: 200, body: { job: { status: 'queued', queuedAhead: 1 } } });
  await old;
  assert.ok(stopped > 0, 'abort 提前退出后计时器未停止');
  assert.equal(a.watching, 'ex', '旧请求退出清掉了新请求的显示权');
  assert.equal(a.lookupRuns.size, 1);
  replies[1]({ status: 200, body: { job: { status: 'done', result: { answer: '完成' } } } });
  await next;
  assert.equal(saved, 1);
  assert.equal(a.lookupRuns.size, 0);
});

await t('切换浮层后旧任务完成仍保存结果，但不覆盖当前浮层', async () => {
  for (const method of ['pollExplain', 'followJob']) {
    let reply;
    api.setTransport(() => new Promise((resolve) => { reply = resolve; }));
    const a = bare([ev('ex', 'explain', { status: 'running' })]);
    let saved = 0, shown = 0;
    a.saveLookup = () => saved++;
    const pop = { open$: true, answer() { shown++; return this; }, foot() { return this; }, showRefresh() {} };
    const tk = { current: false, stop: () => 0 };
    const draft = { text: 'x', question: 'q', anchor: null };
    const run = method === 'pollExplain'
      ? a.pollExplain('ex', draft, { pop, tk }) : a.followJob('ex', 'j1', draft, { pop, tk });
    reply({ status: 200, body: method === 'pollExplain' ? { answer: '旧任务答案' }
      : { job: { status: 'done', result: { answer: '旧任务答案' } } } });
    await run;
    assert.equal(saved, 1, `${method} 应保存后台任务结果`);
    assert.equal(shown, 0, `${method} 旧任务覆盖了当前浮层`);
  }
});

console.log(`\n${pass} 项通过`);
