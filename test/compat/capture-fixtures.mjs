// 抓取真实页面 HTML 作为离线锚点回归夹具（test/compat/fixtures/）。
// 只在需要更新夹具时手动运行：node test/compat/capture-fixtures.mjs
// 处理：去掉 <script>/<style>/<svg>/<noscript>/注释与内联事件，单文件超过 1.5MB 时在块级边界截断。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = fileURLToPath(new URL('./fixtures/', import.meta.url));
mkdirSync(dir, { recursive: true });
const LIMIT = 1.5 * 1024 * 1024;
export const FIXTURES = [
  { id: 'mdn-array', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array' },
  { id: 'python-classes', url: 'https://docs.python.org/3/tutorial/classes.html' },
  { id: 'arxiv-html', url: 'https://arxiv.org/html/2405.04434' },
  { id: 'wikipedia-zh-ai', url: 'https://zh.wikipedia.org/zh-cn/%E4%BA%BA%E5%B7%A5%E6%99%BA%E8%83%BD' },
  { id: 'wikipedia-en-transformer', url: 'https://en.wikipedia.org/wiki/Transformer_(deep_learning_architecture)' },
  { id: 'cnblogs-post', url: 'https://www.cnblogs.com/netcasewqs/p/24006591' },
  { id: 'weixin-article', url: 'https://mp.weixin.qq.com/s/3i-bOEtM78xKSku5ndqp7Q' },
  { id: 'hn-thread', url: 'https://news.ycombinator.com/item?id=50940325' },
];

function clean(html) {
  let s = html
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, '<svg></svg>')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(on[a-z]+)="[^"]*"/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/<img\b([^>]*?)\ssrcset="[^"]*"/gi, '<img$1');
  if (Buffer.byteLength(s) > LIMIT) {
    let cut = s.lastIndexOf('</p>', Math.floor(LIMIT * 0.95));
    if (cut < 0) cut = Math.floor(LIMIT * 0.95);
    s = `${s.slice(0, cut + 4)}\n<!-- contextflow-fixture: truncated at 1.5MB -->\n</body></html>`;
  }
  return s;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FIXTURES) {
    try {
      const r = await fetch(f.url, { signal: AbortSignal.timeout(30000), headers: { 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' } });
      const html = await r.text();
      if (!r.ok) { console.log(`skip ${f.id}: HTTP ${r.status}`); continue; }
      if (html.length < 20000) { console.log(`skip ${f.id}: 仅 ${html.length} 字节（空壳/验证页，正文由脚本渲染）`); continue; }
      const out = `<!-- source: ${f.url} captured: ${new Date().toISOString().slice(0, 10)} -->\n${clean(html)}`;
      writeFileSync(join(dir, `${f.id}.html`), out);
      console.log(`${f.id}: ${(Buffer.byteLength(out) / 1024).toFixed(0)} KB`);
    } catch (e) { console.log(`skip ${f.id}: ${e.cause?.code || e.message}`); }
  }
}
