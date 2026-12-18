import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { t, isEnglishLocale, applyI18n } from '../src/core/i18n.js';

const en = JSON.parse(readFileSync(new URL('../extension/_locales/en/messages.json', import.meta.url), 'utf8'));
const zh = JSON.parse(readFileSync(new URL('../extension/_locales/zh_CN/messages.json', import.meta.url), 'utf8'));
const enListing = readFileSync(new URL('../store/LISTING.en.md', import.meta.url), 'utf8');
const optionsHtml = readFileSync(new URL('../extension/options.html', import.meta.url), 'utf8');

const FORBIDDEN_BRANDS = /Claude Code|Codex|Antigravity|DeepSeek|Kimi|ZCode|OpenCode/i;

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
  await app.runExplain('what does this mean?');
  assert.equal(requests, 0, '未连接时提交也不应触发 428 报错');
  app.deactivate();
});
