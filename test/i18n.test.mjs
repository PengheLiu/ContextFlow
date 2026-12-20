import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { t, isEnglishLocale, applyI18n } from '../src/core/i18n.js';

const en = JSON.parse(readFileSync(new URL('../extension/_locales/en/messages.json', import.meta.url), 'utf8'));
const zh = JSON.parse(readFileSync(new URL('../extension/_locales/zh_CN/messages.json', import.meta.url), 'utf8'));
const enListing = readFileSync(new URL('../store/LISTING.en.md', import.meta.url), 'utf8');
const zhListing = readFileSync(new URL('../store/LISTING.zh-CN.md', import.meta.url), 'utf8');
const optionsHtml = readFileSync(new URL('../extension/options.html', import.meta.url), 'utf8');

const FORBIDDEN_BRANDS = /Claude Code|Codex|Antigravity|DeepSeek|Kimi|ZCode|OpenCode/i;

function mockEnglishChrome() {
  globalThis.chrome = {
    i18n: {
      getUILanguage: () => 'en-US',
      getMessage: (key, subs) => {
        let msg = en[key]?.message || '';
        if (!msg) return '';
        const list = Array.isArray(subs) ? subs : (subs === undefined ? [] : [subs]);
        for (let i = 0; i < list.length; i++) msg = msg.replaceAll(`$${i + 1}`, String(list[i]));
        return msg;
      },
    },
  };
}

function collectCjkLeaks(root, { ignoreSelectors = [] } = {}) {
  const leaks = [];
  const walk = (n) => {
    if (!n) return;
    if (n.nodeType === 3) {
      const parent = n.parentElement;
      if (parent && ['SCRIPT', 'STYLE'].includes(parent.tagName)) return;
      if (parent && ignoreSelectors.some((sel) => parent.closest?.(sel))) return;
      if (/[\u4e00-\u9fff]/.test(n.nodeValue || '')) {
        leaks.push(`${parent?.tagName || '#text'}#${parent?.id || ''}: ${n.nodeValue.trim().slice(0, 60)}`);
      }
      return;
    }
    if (n.nodeType === 1) {
      if (['SCRIPT', 'STYLE'].includes(n.tagName)) return;
      if (ignoreSelectors.some((sel) => n.matches?.(sel))) return;
      for (const attr of ['title', 'placeholder', 'aria-label', 'data-more', 'data-empty', 'data-q-badge']) {
        const val = n.getAttribute?.(attr);
        if (val && /[\u4e00-\u9fff]/.test(val)) leaks.push(`${n.tagName}#${n.id || ''}[${attr}]: ${val.slice(0, 60)}`);
      }
    }
    for (const c of n.childNodes || []) walk(c);
  };
  walk(root);
  return leaks;
}

const dom = new JSDOM('<!doctype html><html><body><p>Sample passage</p></body></html>', {
  pretendToBeVisual: true,
  url: 'https://example.test/article',
});
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Range', 'getComputedStyle', 'localStorage', 'location']) {
  globalThis[key] = dom.window[key];
}
globalThis.innerWidth = 1280;
globalThis.innerHeight = 800;
globalThis.performance = { now: () => Date.now() };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);
globalThis.removeEventListener = dom.window.removeEventListener.bind(dom.window);

after(() => {
  delete globalThis.chrome;
  dom.window.close();
});

test('en 与 zh_CN 语言包键集完全对称且所有 message 非空', () => {
  const enKeys = Object.keys(en).sort();
  const zhKeys = Object.keys(zh).sort();
  assert.deepEqual(enKeys, zhKeys, 'en 与 zh_CN 的键必须逐一对应');
  assert.ok(enKeys.length >= 25);

  for (const key of enKeys) {
    assert.equal(typeof en[key]?.message, 'string', `en.${key}.message 必须为字符串`);
    assert.ok(en[key].message.trim().length > 0, `en.${key}.message 不可为空`);
    assert.equal(typeof zh[key]?.message, 'string', `zh_CN.${key}.message 必须为字符串`);
    assert.ok(zh[key].message.trim().length > 0, `zh_CN.${key}.message 不可为空`);
  }
});

test('Chrome Web Store 名称 <= 75 字符、简介 <= 132 字符，且不含第三方 AI 品牌堆砌', () => {
  for (const [locale, messages] of [['en', en], ['zh_CN', zh]]) {
    const name = messages.extName.message;
    const desc = messages.extDescription.message;
    assert.ok(name.length <= 75, `${locale} extName 超长 (${name.length} > 75)`);
    assert.ok(desc.length <= 132, `${locale} extDescription 超长 (${desc.length} > 132)`);
    assert.equal(FORBIDDEN_BRANDS.test(name), false, `${locale} extName 含禁止品牌名`);
    assert.equal(FORBIDDEN_BRANDS.test(desc), false, `${locale} extDescription 含禁止品牌名`);
    for (const [k, entry] of Object.entries(messages)) {
      assert.equal(FORBIDDEN_BRANDS.test(entry.message), false, `${locale}.${k} 不应硬编码第三方 AI 品牌列表`);
    }
  }
  assert.equal(FORBIDDEN_BRANDS.test(enListing), false, 'LISTING.en.md 不应堆砌第三方 AI 品牌列表');
  assert.equal(FORBIDDEN_BRANDS.test(zhListing), false, 'LISTING.zh-CN.md 不应堆砌第三方 AI 品牌列表');
});

test('t() 在 Node 与中文浏览器返回中文回退，在英文 Chrome 返回英文消息并支持占位替换', () => {
  const originalChrome = globalThis.chrome;
  try {
    // 1. Node / userscript（无 chrome.i18n）
    delete globalThis.chrome;
    assert.equal(isEnglishLocale(), false);
    assert.equal(t('btn_annotate', '批注'), '批注');
    assert.equal(t('panel_stat_located', '已定位 $1/$2', 3, 5), '已定位 3/5');

    // 2. 中文浏览器（zh-CN / zh_TW）
    for (const lang of ['zh-CN', 'zh_TW', 'zh']) {
      globalThis.chrome = {
        i18n: {
          getUILanguage: () => lang,
          getMessage: (key) => en[key]?.message || '',
        },
      };
      assert.equal(isEnglishLocale(), false);
      assert.equal(t('btn_annotate', '批注'), '批注');
    }

    // 3. 英文 / 非中文浏览器（en-US / en / ja）
    globalThis.chrome = {
      i18n: {
        getUILanguage: () => 'en-US',
        getMessage: (key, subs) => {
          let msg = en[key]?.message || '';
          if (Array.isArray(subs)) {
            subs.forEach((v, i) => { msg = msg.replaceAll(`$${i + 1}`, String(v)); });
          }
          return msg;
        },
      },
    };
    assert.equal(isEnglishLocale(), true);
    assert.equal(t('btn_annotate', '批注'), 'Annotate');
    assert.equal(t('btn_enable_ai', '开启 AI / 同步'), 'Enable AI / Sync');
    assert.equal(t('panel_stat_located', '已定位 $1/$2', 3, 5), 'Located 3/5');
    assert.equal(t('nonexistent_key', '默认回退'), '默认回退');

    // 4. applyI18n 在英文环境水合 options.html，中文环境保留原样
    const enDoc = new JSDOM(optionsHtml).window.document;
    assert.equal(applyI18n(enDoc), true);
    assert.equal(enDoc.documentElement.lang, 'en');
    assert.equal(enDoc.getElementById('start-reading').textContent, en.opt_practice_cta.message);
    assert.equal(enDoc.querySelector('[data-view="library"]').textContent, en.opt_nav_library.message);
    enDoc.defaultView.close();
  } finally {
    if (originalChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = originalChrome;
  }
});

test('侧栏空态展示 3 步快速上手引导卡，筛选无匹配时隐藏引导卡', async () => {
  delete globalThis.chrome;
  const { Panel } = await import('../src/skill/panel.js');
  let items = [];
  const panel = new Panel({
    getItems: () => items,
    getLookups: () => [],
    getStats: () => ({ position: items.length, quote: 0, fuzzy: 0, orphan: 0 }),
    getNote: () => '',
    isOnline: () => false,
    outbox: () => 0,
    positionOf: () => 0,
    isOrphan: () => false,
    colorOf: () => '#ffd60a',
    commentOf: () => '',
    api: {},
  });
  panel.toggle(true, false);

  const empty = panel.records.empty;
  assert.equal(empty.hidden, false);
  const steps = empty.querySelector('.empty-steps');
  assert.equal(steps.hidden, false);
  assert.equal(steps.querySelectorAll('li').length, 3);
  assert.match(steps.textContent, /Obsidian/);

  // 有记录但搜索无匹配时隐藏 3 步引导卡，显示搜索空态提示
  items = [{ id: 'h1', text: 'Alpha', color: 'yellow', anchor: { start: 0 } }];
  panel.records.query = '不存在的词';
  panel.render();
  assert.equal(empty.hidden, false);
  assert.equal(steps.hidden, true);
  assert.match(empty.querySelector('.empty-hint').textContent, /其他关键词/);
  panel.dispose();
});

test('未连接桌面端时点解释或翻译直接给出温和引导与一键连接入口，不发起 428 错误请求', async () => {
  delete globalThis.chrome;
  const { App } = await import('../src/skill/main.js');
  const api = await import('../src/core/api.js');
  let requests = 0;
  let openedSettings = 0;
  api.setTransport(async () => { requests++; return { status: 428, body: { error: 'PAIRING_REQUIRED' } }; });

  const app = new App();
  app.unsubscribeTheme?.(); app.unsubscribeTheme = null;
  app.online = false;
  app.items = [];
  app.openConnectionSettings = () => { openedSettings++; };
  app.snapshot = () => ({ anchor: null, offset: 0 });
  app.hideTbSoon = () => {};
  app.panel = { render() {}, renderStatus() {}, syncMsg() {}, dispose() {} };

  const range = {
    toString: () => 'Selected sentence',
    getBoundingClientRect: () => ({ left: 100, top: 100, bottom: 120, right: 240, width: 140, height: 20 }),
  };

  await app.doTranslate(range);
  assert.equal(requests, 0, '未连接时不应盲目发 /translate 请求');
  const trHint = app.pops.translate.sh.querySelector('.unpaired-hint');
  assert.ok(trHint, '翻译浮层应直接展示温和的非错误引导卡');
  assert.equal(app.pops.translate.$('b').classList.contains('bad'), false);
  trHint.querySelector('button').click();
  assert.equal(openedSettings, 1);

  app.doExplain(range);
  const exHint = app.pops.explain.sh.querySelector('.unpaired-hint');
  assert.ok(exHint, '解释浮层应在用户输入前即展示温和连接提示');
  assert.equal(app.pops.explain.el.classList.contains('unpaired'), true, '未连接态应隐藏追问输入区避免死路');
  assert.equal(app.pops.explain.$('q').disabled, true);
  assert.equal(app.pops.explain.$('go').disabled, true);
  const annotateOnlyBtn = exHint.querySelector('[data-act="annotate-only"]');
  assert.ok(annotateOnlyBtn, '未连接浮层应提供「先只用批注」次按钮');
  let highlighted = 0;
  app.addHighlight = (r, color) => { if (r === range && color === 'yellow') highlighted++; };
  annotateOnlyBtn.click();
  assert.equal(highlighted, 1, '点「先只用批注」应把当前选区直接保存为黄色高亮');
  assert.equal(app.pops.explain.open$, false, '点「先只用批注」后应关闭浮层');
  await app.runExplain('what does this mean?');
  assert.equal(requests, 0, '未连接时提交也不应触发 428 报错');
  app.deactivate();
});

test('英文环境（en-US）下 options.html、ReadingLibrary、侧栏与浮层零中文 CJK 泄漏', async () => {
  const originalChrome = globalThis.chrome;
  try {
    mockEnglishChrome();

    // 1. options.html 整树水合零 CJK 泄漏
    const optDom = new JSDOM(optionsHtml);
    assert.equal(applyI18n(optDom.window.document), true);
    assert.equal(optDom.window.document.documentElement.lang, 'en');
    assert.equal(/[\u4e00-\u9fff]/.test(optDom.window.document.title), false, `options.html <title> 不应含中文: ${optDom.window.document.title}`);
    assert.deepEqual(collectCjkLeaks(optDom.window.document.documentElement), [], 'options.html 英文水合后不应残留任何中文');
    optDom.window.close();

    // 2. ReadingLibrary 英文渲染零 CJK 泄漏
    const { ReadingLibrary } = await import('../src/ext/library.js');
    const host = document.createElement('div');
    document.body.append(host);
    const lib = new ReadingLibrary(host, {
      version: '1.1.7',
      snapshot: async () => ({
        events: [{
          id: 'en-1', urlKey: 'https://example.test/en-article', url: 'https://example.test/en-article',
          title: 'Local-First Reading Notes', action: 'highlight', text: 'Keep your own understanding.',
          color: 'yellow', createdAt: 1700000000000, updatedAt: 1700000000000,
        }],
        assets: [],
      }),
    });
    await lib.refresh();
    assert.deepEqual(collectCjkLeaks(lib.sh), [], 'ReadingLibrary 英文渲染不应残留中文');
    host.remove();

    // 3. Panel + RecordList + Popover + CommentPopover + HoverPeek 英文渲染零 CJK 泄漏
    const { Panel } = await import('../src/skill/panel.js');
    const { Popover } = await import('../src/skill/popover.js');
    const { CommentPopover } = await import('../src/skill/comment-popover.js');
    const { HoverPeek } = await import('../src/skill/hover-peek.js');

    const panel = new Panel({
      getItems: () => [{ id: 'en-h1', text: 'A clear English passage.', color: 'yellow', createdAt: Date.now() }],
      getLookups: () => [],
      getStats: () => ({ position: 1, quote: 0, fuzzy: 0, orphan: 0 }),
      getNote: () => '',
      isOnline: () => false,
      canConnectService: () => true,
      getConnectionIssue: () => 'PAIRING_REQUIRED',
      outbox: () => 0,
      positionOf: () => 0,
      isOrphan: () => false,
      colorOf: () => '#ffd60a',
      commentOf: () => '',
      api: {},
    });
    panel.toggle(true, false);
    panel.renderBrief({ state: 'idle', text: t('cf_brief_need_desktop', '连接桌面端后…'), connectDesktop: true });
    assert.deepEqual(collectCjkLeaks(panel.sh), [], 'Panel + RecordList 英文渲染不应残留中文');

    // 离线打开侧栏设置（跳过已隐藏的在线章节）也零中文泄漏
    panel.toggleSettings();
    assert.deepEqual(
      collectCjkLeaks(panel.sh, { ignoreSelectors: ['#s-chapter-translate', '#s-chapter-explain', '#s-chapter-archive', '#s-serviceStatus', '.save'] }),
      [],
      '侧栏离线设置页英文渲染不应残留中文',
    );
    panel.dispose();

    const pop = new Popover({ name: 'tip-en-test', title: t('btn_explain', '解释'), input: true, supplement: true });
    pop.open({ left: 10, top: 10, right: 100, bottom: 30, width: 90, height: 20 }, 'English source');
    pop.notice(t('cf_ai_need_desktop_body', '桌面端…'), {
      title: t('cf_explain_need_desktop', '解释需要连接桌面端'),
      ctaLabel: t('cf_download_desktop_cta', '下载桌面端，解锁本地 Agent ↗'),
      ctaHref: 'https://pengheliu.github.io/ContextFlow/en/download.html',
      ctaSubtext: t('cf_download_desktop_subtext', '约 150 MB · 未签名开源包，可自建源码'),
      hideInput: true,
    });
    assert.deepEqual(collectCjkLeaks(pop.sh), [], 'Popover 英文渲染不应残留中文');
    pop.dispose();

    const { openQuoteCardModal } = await import('../src/skill/quote-card.js');
    const qcDrawn = [];
    const origGetContext = dom.window.HTMLCanvasElement.prototype.getContext;
    dom.window.HTMLCanvasElement.prototype.getContext = () => ({
      scale() {}, save() {}, restore() {}, translate() {}, fillRect() {},
      beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
      arc() {}, fill() {}, stroke() {}, createRadialGradient: () => ({ addColorStop() {} }),
      fillText(text) { qcDrawn.push(String(text)); },
    });
    const qcHost = document.createElement('div');
    document.body.append(qcHost);
    const qcSh = qcHost.attachShadow({ mode: 'open' });
    const qcModal = openQuoteCardModal(qcSh, {
      quote: 'Local-first reading notes.',
      note: 'My insight.',
      title: 'English Essay',
      url: 'https://example.test/en-essay',
    });
    assert.deepEqual(collectCjkLeaks(qcSh), [], 'QuoteCardModal 英文渲染不应残留中文');
    assert.equal(qcDrawn.some((s) => /[\u4e00-\u9fff]/.test(s)), false, `QuoteCard Canvas 英文绘制不应残留中文: ${qcDrawn.join(' | ')}`);
    assert.equal(/[\u4e00-\u9fff]/.test(qcModal.caption()), false, 'QuoteCard 英文配文不应残留中文');
    qcModal.close();
    qcHost.remove();
    dom.window.HTMLCanvasElement.prototype.getContext = origGetContext;

    const cpop = new CommentPopover();
    cpop.open({ left: 10, top: 10, right: 100, bottom: 30, width: 90, height: 20 }, { id: 'en-h1', source: 'English source', value: '' });
    assert.deepEqual(collectCjkLeaks(cpop.sh), [], 'CommentPopover 英文渲染不应残留中文');
    cpop.dispose();

    const peek = new HoverPeek({ onShareCard: () => {} });
    peek.show('en-h1', { left: 10, top: 10, right: 100, bottom: 30, width: 90, height: 20 }, { kind: 'highlight', color: 'yellow', preview: '' });
    assert.deepEqual(collectCjkLeaks(peek.sh), [], 'HoverPeek 英文渲染不应残留中文');
    peek.dispose();
  } finally {
    if (originalChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = originalChrome;
  }
});

test('中文界面清除装饰性英文 kicker，且「帮助与反馈」具备版本卡与零遥测反馈闭环', async () => {
  delete globalThis.chrome;
  // 1. options.html 不再包含装饰性英文 kicker
  assert.doesNotMatch(optionsHtml, /HELP & SUPPORT|APPLICATION UPDATES|YOUR READING, KEPT TOGETHER|READING MARGIN/);
  assert.match(optionsHtml, /<h1 id="updates-title"[^>]*>应用更新<\/h1>/);
  assert.match(optionsHtml, /<a href="#support" data-view="support"[^>]*>帮助与反馈<\/a>/);
  assert.match(optionsHtml, /id="support-version-card"/);
  assert.match(optionsHtml, /id="support-troubleshooting"/);
  assert.match(optionsHtml, /id="support-report-issue"/);
  assert.match(optionsHtml, /id="support-other-feedback"/);

  // 2. buildBugReportUrl 仅携带版本、精简浏览器与脱敏诊断，总长 <= 8KB 且不泄露敏感字段
  const { buildBugReportUrl, shortBrowserInfo, setupSupport, FEEDBACK_URL_ZH, FEEDBACK_URL_EN, MAX_BUG_REPORT_URL_LEN } = await import('../src/ext/support.js');
  assert.equal(shortBrowserInfo('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.6778.86 Safari/537.36'), 'Chrome 131.0.6778');
  assert.equal(shortBrowserInfo('Mozilla/5.0 Chrome/131.0.6778.86 Edg/131.0.2903.51'), 'Edge 131.0.6778');

  const smallUrl = buildBugReportUrl({ version: '1.1.7', browser: 'Chrome 131.0.6778', report: '{"connection":"unpaired"}' });
  const parsed = new URL(smallUrl);
  assert.equal(parsed.searchParams.get('template'), 'bug_report.yml');
  assert.equal(parsed.searchParams.get('extension_version'), '1.1.7');
  assert.equal(parsed.searchParams.get('browser'), 'Chrome 131.0.6778');
  assert.equal(parsed.searchParams.get('diagnostics'), '{"connection":"unpaired"}');
  assert.equal(parsed.searchParams.has('page_url'), false, '绝不预填当前网页 URL');

  const hugeReport = JSON.stringify({ data: 'x'.repeat(20000) });
  const clippedUrl = buildBugReportUrl({ version: '1.1.7', browser: 'Chrome 131.0.6778', report: hugeReport });
  assert.ok(clippedUrl.length <= MAX_BUG_REPORT_URL_LEN, `预填 URL 长度 ${clippedUrl.length} 超过 8KB 上限`);
  assert.match(new URL(clippedUrl).searchParams.get('diagnostics'), /\(truncated\)$/);

  // 3. setupSupport 按语言设置其他反馈链接，并在运行诊断后更新预填报告链接
  const zhDom = new JSDOM(optionsHtml);
  setupSupport({
    root: zhDom.window.document,
    version: '1.1.7',
    request: async () => ({ state: 'unpaired' }),
    storageStats: async () => ({ storedRows: 3, pendingOperations: 0, images: 0 }),
  });
  assert.equal(zhDom.window.document.getElementById('support-other-feedback').href, FEEDBACK_URL_ZH);
  await zhDom.window.document.getElementById('support-check').onclick();
  const issueHref = zhDom.window.document.getElementById('support-report-issue').href;
  assert.match(issueHref, /template=bug_report\.yml/);
  assert.match(issueHref, /extension_version=1\.1\.7/);
  assert.match(issueHref, /diagnostics=/);
  zhDom.window.close();

  mockEnglishChrome();
  try {
    const enDom = new JSDOM(optionsHtml);
    setupSupport({ root: enDom.window.document, version: '1.1.7', request: async () => ({ state: 'unpaired' }) });
    assert.equal(enDom.window.document.getElementById('support-other-feedback').href, FEEDBACK_URL_EN);
    enDom.window.close();
  } finally {
    delete globalThis.chrome;
  }
});

test('options.js 导航切视图自动回顶、安装徽章 24h 后切版本号、帮助与反馈顶部版本卡可检查更新', async () => {
  const { buildSync } = await import('esbuild');
  const bundle = buildSync({
    entryPoints: [new URL('../src/ext/options.js', import.meta.url).pathname],
    bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'silent',
  }).outputFiles[0].text;

  const runOptions = async ({ installedAt }) => {
    const d = new JSDOM(optionsHtml, {
      url: 'chrome-extension://' + 'a'.repeat(32) + '/options.html#start',
      runScripts: 'outside-only', pretendToBeVisual: true,
    });
    const w = d.window;
    let scrollCalls = 0;
    const sent = [];
    w.matchMedia = () => ({ matches: true });
    w.HTMLElement.prototype.scrollIntoView = () => {};
    w.scrollTo = (x, y) => { if (x === 0 && y === 0) scrollCalls++; };
    const stored = installedAt ? { installedAt } : {};
    w.chrome = {
      storage: { local: {
        get: async (k) => ({ [k]: stored[k] }),
        set: async (vals) => Object.assign(stored, vals),
      } },
      runtime: {
        id: 'a'.repeat(32),
        getManifest: () => ({ version: '1.1.7' }),
        sendMessage(msg, cb) {
          sent.push(msg);
          queueMicrotask(() => {
            if (msg.type === 'cf-status') cb({ ok: true, value: { paired: false, source: '' } });
            else if (msg.type === 'cf-update-status' || msg.type === 'cf-check-updates') {
              cb({ ok: true, value: { state: 'current', available: false, latestVersion: '1.1.7', message: '当前已是最新公开版本。' } });
            } else cb({ ok: true, value: true });
          });
        },
      },
    };
    w.eval(bundle);
    await new Promise((r) => setTimeout(r, 30));
    return { d, w, stored, sent, getScrollCalls: () => scrollCalls };
  };

  // 1) 首次打开（< 24h）：保留「扩展已安装」并写入 installedAt；切换视图触发 scrollTo(0, 0)；支持页版本卡触发 cf-check-updates
  const fresh = await runOptions({ installedAt: 0 });
  try {
    assert.ok(fresh.stored.installedAt > 0);
    assert.match(fresh.w.document.getElementById('installed-badge').textContent, /扩展已安装/);
    fresh.w.location.hash = '#support';
    fresh.w.dispatchEvent(new fresh.w.HashChangeEvent('hashchange'));
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(fresh.getScrollCalls() >= 1, '切换导航视图后应自动滚回页面顶部');
    assert.equal(fresh.w.document.title, '帮助与反馈 · ContextFlow');
    assert.equal(fresh.w.document.getElementById('support-version').textContent, 'v1.1.7');
    fresh.w.document.getElementById('support-check-updates').click();
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(fresh.sent.some((m) => m.type === 'cf-check-updates'), '帮助页顶部版本卡点击检查更新应触发 cf-check-updates');
  } finally { fresh.d.window.close(); }

  // 2) 安装超过 24h：绿标自动切换为低调版本号
  const aged = await runOptions({ installedAt: Date.now() - 25 * 60 * 60 * 1000 });
  try {
    const badge = aged.w.document.getElementById('installed-badge');
    assert.equal(badge.textContent, 'v1.1.7');
    assert.equal(badge.classList.contains('installed-badge'), false);
  } finally { aged.d.window.close(); }
});
