// 纯浏览器 Markdown 导出。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderEventMarkdown, renderArticleMarkdown, renderSourceMarkdown, safeMarkdownFilename } from '../src/core/markdown.js';
import { assetToken } from '../src/core/assets.js';

const enMessages = JSON.parse(readFileSync(new URL('../extension/_locales/en/messages.json', import.meta.url), 'utf8'));
function withEnglishChrome(fn) {
  const prev = globalThis.chrome;
  globalThis.chrome = {
    i18n: {
      getUILanguage: () => 'en-US',
      getMessage: (key, subs) => {
        let msg = enMessages[key]?.message || '';
        if (!msg) return '';
        const list = Array.isArray(subs) ? subs : (subs === undefined ? [] : [subs]);
        for (let i = 0; i < list.length; i++) msg = msg.replaceAll(`$${i + 1}`, String(list[i]));
        return msg;
      },
    },
  };
  try { return fn(); }
  finally {
    if (prev === undefined) delete globalThis.chrome;
    else globalThis.chrome = prev;
  }
}

let pass = 0;
const t = (name, fn) => { try { fn(); console.log(`  ok   ${name}`); pass++; }
  catch (e) { console.log(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; } };
const base = { urlKey: 'u', createdAt: 1, anchor: { start: 1 } };

console.log('浏览器 Markdown 导出\n');

t('翻译与解释保留原文和问题', () => {
  assert.equal(renderEventMarkdown({ ...base, action: 'translate', text: 'source', value: '译文' }),
    '- > source\n\n  译文');
  assert.match(renderEventMarkdown({ ...base, action: 'explain', text: 'source', value: '答案', extra: { question: '为什么' } }),
    /^- \*\*❓ 为什么\*\*\n\n  > source\n\n  答案$/);
});

t('解释的人工图文补充跟在 AI 答案后面', () => {
  const id = 'b'.repeat(64);
  const md = renderEventMarkdown({ ...base, action: 'explain', text: 'source', value: '答案',
    extra: { question: '为什么', supplement: `补充\n\n${assetToken(id, '图表')}` } });
  assert.match(md, /  答案\n\n  \*\*我的补充\*\*\n\n  补充/);
  assert.ok(md.includes(assetToken(id, '图表')));
});

t('deferred 明确导出占位，不伪装成答案', () => {
  assert.match(renderEventMarkdown({ ...base, action: 'translate', text: 'x', value: null, extra: { status: 'deferred' } }), /离线待处理/);
});

t('整篇按速览/批注/解释/翻译/总结组织，每条记录都是列点', () => {
  const md = renderArticleMarkdown({ title: '文章', url: 'https://x', events: [
    { ...base, id: 'n', action: 'note', value: '我的总结' },
    { ...base, id: 't', action: 'translate', text: 'x', value: '译文' },
    { ...base, id: 'e', action: 'explain', text: 'x', value: '解释', extra: { question: '为什么' } },
    { ...base, id: 'h', action: 'highlight', text: 'x', value: null },
    { ...base, id: 'c', action: 'comment', parentId: 'h', value: '批注' },
    { ...base, id: 's', action: 'summary', value: '速览' },
  ] });
  assert.ok(md.indexOf('## 速览') < md.indexOf('## 批注'));
  assert.ok(md.indexOf('## 批注') < md.indexOf('## 解释'));
  assert.ok(md.indexOf('## 解释') < md.indexOf('## 翻译'));
  assert.ok(md.indexOf('## 翻译') < md.indexOf('## 总结'));
  assert.equal(md.split('\n').filter((line) => line.startsWith('- ')).length, 6,
    '每条记录都应只有一个顶层列点');
  assert.match(md, /> 来源：<https:\/\/x\/>/);
});


t('来源链接只允许 http/https 并安全编码', () => {
  assert.equal(renderSourceMarkdown('https://例子.test/a b?q=(x)#一'),
    '> 来源：<https://xn--fsqu00a.test/a%20b?q=(x)#%E4%B8%80>');
  assert.equal(renderSourceMarkdown('javascript:alert(1)'), '');
  assert.equal(renderSourceMarkdown('data:text/html,x'), '');
  assert.equal(renderSourceMarkdown('not a url'), '');
});

t('删除记录不导出', () => {
  const md = renderArticleMarkdown({ title: 'T', url: '', events: [
    { ...base, id: 'd', action: 'note', value: '秘密', deletedAt: 2 },
  ] });
  assert.ok(!md.includes('秘密'));
});

t('文件名清理路径字符并限制长度', () => {
  const f = safeMarkdownFilename('../A:B?'.repeat(20), 'url:key');
  assert.ok(!/[\\/:?]/.test(f));
  assert.ok(f.endsWith('.md'));
  assert.ok([...f.slice(0, -3)].length <= 60);
});

t('英文 Chrome 导出原生英文标题与标签，且默认不含归属页脚', () => {
  withEnglishChrome(() => {
    const md = renderArticleMarkdown({ title: '', url: 'https://example.org/essay', events: [
      { ...base, id: 's', action: 'summary', value: 'Key takeaways' },
      { ...base, id: 'h', action: 'highlight', text: 'Passage', value: null },
      { ...base, id: 'c', action: 'comment', parentId: 'h', value: 'My thought' },
      { ...base, id: 'e', action: 'explain', text: 'Passage', value: 'Answer', extra: { question: '', supplement: 'Extra note' } },
      { ...base, id: 't', action: 'translate', text: 'Passage', value: 'Translation' },
      { ...base, id: 'd', action: 'translate', text: 'Later', value: null, extra: { status: 'deferred' } },
      { ...base, id: 'n', action: 'note', value: 'Final takeaway' },
    ] });
    assert.ok(md.startsWith('# Untitled Article\n\n> Source: <https://example.org/essay>'));
    assert.ok(md.includes('## Overview'));
    assert.ok(md.includes('## Annotations'));
    assert.ok(md.includes('## Explanations'));
    assert.ok(md.includes('## Translations'));
    assert.ok(md.includes('## Summary'));
    assert.ok(md.includes('**My note**'));
    assert.ok(md.includes('⚠ Pending offline'));
    assert.ok(md.includes('**❓ What does this passage mean?**'));
    assert.equal(/[\u4e00-\u9fff]/.test(md), false, '英文 Markdown 导出不得残留中文');
    assert.equal(md.includes('Captured with'), false, '默认不得附加归属页脚');
  });
});

t('renderArticleMarkdown 的可选 attribution 开关默认关闭，开启时附加克制归属行', () => {
  const pure = renderArticleMarkdown({ title: '私有笔记', url: 'https://example.org/a', events: [
    { ...base, id: 'n', action: 'note', value: '核心结论' },
  ] });
  assert.equal(pure.includes('ContextFlow'), false, '默认归属关闭，私有笔记库保持 100% 纯净');

  const withAttrOpt = renderArticleMarkdown({ title: '公开笔记', url: 'https://example.org/a', events: [
    { ...base, id: 'n', action: 'note', value: '核心结论' },
  ] }, { attribution: true });
  assert.match(withAttrOpt, /---\n\n\*由 \[ContextFlow 笺流\]\(https:\/\/pengheliu\.github\.io\/ContextFlow\/\) 原位阅读批注导出\*\n$/);

  const withAttrField = renderArticleMarkdown({ title: '公开笔记', url: 'https://example.org/a', events: [
    { ...base, id: 'n', action: 'note', value: '核心结论' },
  ], attribution: true });
  assert.equal(withAttrField, withAttrOpt);

  withEnglishChrome(() => {
    const enAttr = renderArticleMarkdown({ title: 'Shared Note', url: 'https://example.org/a', events: [
      { ...base, id: 'n', action: 'note', value: 'Takeaway' },
    ] }, { attribution: true });
    assert.match(enAttr, /---\n\n\*Captured with \[ContextFlow\]\(https:\/\/pengheliu\.github\.io\/ContextFlow\/en\/\) — Local-First Web Notes\*\n$/);
  });
});

console.log(`\n${pass} 项通过`);
