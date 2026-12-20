import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  URI_IMAGE_PLACEHOLDER,
  stripInlineImagesForUri,
  sanitizeObsidianNoteName,
  buildObsidianNewUri,
  openObsidianUri,
} from '../src/core/obsidian-uri.js';

const enMessages = JSON.parse(readFileSync(new URL('../extension/_locales/en/messages.json', import.meta.url), 'utf8'));

const dom = new JSDOM('<!doctype html><html><body><div id="lib"></div></body></html>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Event']) {
  globalThis[key] = dom.window[key];
}
globalThis.innerWidth = 1200;

after(() => dom.window.close());

test('短笔记生成 obsidian://new content 模式 URI，并使用 %20 编码而非 +', () => {
  const md = '# Deep Reading Notes\n\n> A thoughtful passage\n\n- My note here\n';
  const result = buildObsidianNewUri({ title: 'Deep Reading Notes', markdown: md });

  assert.equal(result.mode, 'content');
  assert.equal(result.clipboardText, '');
  assert.equal(result.strippedImages, 0);
  assert.ok(result.uri.startsWith('obsidian://new?name=Deep%20Reading%20Notes&content='));
  assert.equal(result.uri.includes('&vault='), false);
  assert.equal(result.uri.includes('&clipboard'), false);

  const parsed = new URL(result.uri);
  assert.equal(parsed.searchParams.get('name'), 'Deep Reading Notes');
  assert.equal(parsed.searchParams.get('content'), md);
});

test('指定 vault 时附加编码后的 vault 参数，空白 vault 不附加', () => {
  const withVault = buildObsidianNewUri({
    title: '论文速读',
    markdown: '# 论文速读\n',
    vault: 'My Research Vault',
  });
  assert.equal(withVault.mode, 'content');
  assert.ok(withVault.uri.includes('&vault=My%20Research%20Vault'));

  const blankVault = buildObsidianNewUri({
    title: '论文速读',
    markdown: '# 论文速读\n',
    vault: '   ',
  });
  assert.equal(blankVault.uri.includes('&vault='), false);
});

test('stripInlineImagesForUri 替换内嵌 data:image 和本地附件令牌，保留普通外链图片', () => {
  const assetHash = 'a'.repeat(64);
  const md = [
    '# 带图笔记',
    '',
    '![截图 1](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk)',
    '![外链图](https://example.com/diagram.png)',
    `![原位附图](contextflow-asset:${assetHash})`,
    '![图 2](data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=)',
  ].join('\n');

  const cleaned = stripInlineImagesForUri(md);
  assert.equal(cleaned.includes('data:image/'), false);
  assert.equal(cleaned.includes('contextflow-asset:'), false);
  assert.ok(cleaned.includes('![外链图](https://example.com/diagram.png)'));
  assert.equal(cleaned.split(URI_IMAGE_PLACEHOLDER).length - 1, 3);

  const built = buildObsidianNewUri({ title: '带图笔记', markdown: md });
  assert.equal(built.strippedImages, 3);
  assert.equal(built.mode, 'content');
  assert.equal(built.uri.includes('base64'), false);
});

test('sanitizeObsidianNoteName 清理系统与 Obsidian 保留字符、控制字符、多余点号与超长标题', () => {
  assert.equal(
    sanitizeObsidianNoteName('  ..A/B\\C:D*E? "F<G>H|I" #tag ^blk [ref]\u0007\nLine2.md..  '),
    'A B C D E F G H I tag blk ref Line2',
  );
  assert.equal(sanitizeObsidianNoteName('   ...///   '), 'ContextFlow 阅读笔记');
  assert.equal(sanitizeObsidianNoteName(''), 'ContextFlow 阅读笔记');

  const longEmoji = '📖'.repeat(70);
  const clipped = sanitizeObsidianNoteName(longEmoji);
  assert.equal([...clipped].length, 60);
  assert.equal(clipped, '📖'.repeat(60));
});

test('正文编码超过 6000 字符时自动降级为 &clipboard 模式并返回清理后的正文', () => {
  const longText = '# 长文批注\n\n' + '这是一段较长的深度阅读思考与摘录记录。'.repeat(220);
  assert.ok(encodeURIComponent(longText).length > 6000);

  const result = buildObsidianNewUri({
    title: '长文批注',
    markdown: longText,
    vault: '阅读库',
  });
  assert.equal(result.mode, 'clipboard');
  assert.equal(result.clipboardText, longText);
  assert.equal(result.uri.includes('&clipboard'), true);
  assert.equal(result.uri.includes('&content='), false);
  assert.ok(result.uri.includes('&vault=' + encodeURIComponent('阅读库')));

  // 精确边界：等于阈值仍用 content，超 1 字符切为 clipboard
  const exact = 'a'.repeat(50);
  assert.equal(buildObsidianNewUri({ title: 't', markdown: exact, maxEncodedChars: 50 }).mode, 'content');
  assert.equal(buildObsidianNewUri({ title: 't', markdown: exact + 'b', maxEncodedChars: 50 }).mode, 'clipboard');
});

test('超长笔记内嵌 base64 图片被剥离后若短于阈值则回到 content 模式', () => {
  const bigBase64 = 'A'.repeat(10000);
  const md = `# 截图笔记\n\n![大图](data:image/png;base64,${bigBase64})\n`;
  const result = buildObsidianNewUri({ title: '截图笔记', markdown: md });
  assert.equal(result.strippedImages, 1);
  assert.equal(result.mode, 'content');
  assert.equal(result.uri.includes(bigBase64), false);
});

test('openObsidianUri 拒绝非 obsidian:// 协议，并以隐藏 <a> 安全唤起', () => {
  assert.throws(() => openObsidianUri('javascript:alert(1)'), /obsidian:\/\//);
  assert.throws(() => openObsidianUri('https://example.com'), /obsidian:\/\//);

  let clickedHref = '';
  const origClick = dom.window.HTMLAnchorElement.prototype.click;
  dom.window.HTMLAnchorElement.prototype.click = function () { clickedHref = this.href; };
  try {
    openObsidianUri('obsidian://new?name=Demo&content=Hello');
    assert.equal(clickedHref, 'obsidian://new?name=Demo&content=Hello');
    assert.equal(document.querySelector('a[href^="obsidian://"]'), null, '点击后应立即移除临时锚点');
  } finally {
    dom.window.HTMLAnchorElement.prototype.click = origClick;
  }
});

test('ReadingLibrary 预览栏提供「发送到 Obsidian」按钮，短文直传、长文复制剪贴板并反馈状态', async () => {
  const { ReadingLibrary } = await import('../src/ext/library.js');
  const shortEvents = [{
    id: 'e1', urlKey: 'https://example.org/short', url: 'https://example.org/short',
    title: '短文测试', action: 'highlight', text: '关键原文', createdAt: 100, updatedAt: 200,
  }];
  const longEvents = [{
    id: 'e2', urlKey: 'https://example.org/long', url: 'https://example.org/long',
    title: '长文测试', action: 'note', value: '深度分析段落。'.repeat(400), createdAt: 100, updatedAt: 300,
  }];

  const opened = [];
  const copied = [];
  let exportCount = 0;

  const ui = new ReadingLibrary(document.getElementById('lib'), {
    snapshot: async () => ({ events: [...shortEvents, ...longEvents], assets: [] }),
    onReviewAction: async (action) => { if (action === 'export') exportCount++; return { status: 'eligible', exportsCount: exportCount }; },
  });
  ui.openUri = (uri) => opened.push(uri);
  ui.copyText = async (text) => { copied.push(text); };

  await ui.refresh();
  const buttons = [...ui.$('library-preview-tools').querySelectorAll('button')].map((b) => b.textContent);
  assert.ok(buttons.includes('下载 Markdown'));
  assert.ok(buttons.includes('发送到 Obsidian'));

  // 默认选中最新更新的「长文测试」
  const obsBtn = [...ui.$('library-preview-tools').querySelectorAll('button')].find((b) => b.textContent === '发送到 Obsidian');
  obsBtn.click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(copied.length, 1);
  assert.ok(opened[0].includes('&clipboard'));
  assert.match(ui.$('library-notice').textContent, /内容较长，已复制正文并尝试打开 Obsidian/);
  assert.equal(exportCount, 1);

  // 切换到「短文测试」
  await ui.sendToObsidian(ui.articles.find((a) => a.title === '短文测试'));
  assert.equal(copied.length, 1, '短文无需写入剪贴板');
  assert.ok(opened[1].includes('&content='));
  assert.match(ui.$('library-notice').textContent, /已尝试打开 Obsidian/);
  assert.equal(exportCount, 2);
});

test('英文 Chrome 下 Obsidian URI 默认文件名与图片占位符输出原生英文', () => {
  const prevChrome = globalThis.chrome;
  globalThis.chrome = {
    i18n: {
      getUILanguage: () => 'en-US',
      getMessage: (k) => enMessages[k]?.message || '',
    },
  };
  try {
    assert.equal(sanitizeObsidianNoteName(''), 'ContextFlow Reading Notes');
    const cleaned = stripInlineImagesForUri('![shot](data:image/png;base64,AAAA)');
    assert.equal(cleaned, enMessages.obsidian_uri_image_placeholder.message);
    assert.equal(/[\u4e00-\u9fff]/.test(cleaned), false);

    const built = buildObsidianNewUri({
      title: '',
      markdown: '# Notes\n\n![shot](data:image/png;base64,AAAA)\n',
    });
    const parsed = new URL(built.uri);
    assert.equal(parsed.searchParams.get('name'), 'ContextFlow Reading Notes');
    assert.equal(parsed.searchParams.get('content').includes(enMessages.obsidian_uri_image_placeholder.message), true);
  } finally {
    if (prevChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = prevChrome;
  }
});
