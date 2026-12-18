// 离线锚点回归：用真实网页 HTML 夹具（test/compat/fixtures/*.html）+ JSDOM 跑
// buildTextIndex → serializeRange → resolveAnchor 全链路，覆盖真实页面结构下的文本归一化。
//
// 场景：
//   same     原样重建索引                → 应全部 position 层命中
//   shifted  顶部插入横幅 + 删掉一个无关块 → 偏移失效，应由 quote 层恢复
//   recased  目标段落大小写/空白被改写    → 应由 fuzzy 层恢复（拉丁文字）
//
// JSDOM 不能验证：真实渲染/CSS Highlight 绘制、选区与工具条交互、CSP、侧栏布局、SPA 路由、
// 懒加载与水合时序、性能。这些由 test/compat/run-compat.mjs（真实 Chromium）负责。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const dir = fileURLToPath(new URL('./fixtures/', import.meta.url));
const files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.html')).sort() : [];
if (!files.length) { console.log('skip: 无夹具（先运行 node test/compat/capture-fixtures.mjs）'); process.exit(0); }

const SAMPLES = 40;
let failures = 0;
const rows = [];

for (const file of files) {
  const html = readFileSync(join(dir, file), 'utf8');
  const fresh = () => {
    const dom = new JSDOM(html);
    const w = dom.window;
    Object.assign(globalThis, { document: w.document, NodeFilter: w.NodeFilter, Node: w.Node, window: w });
    return w.document;
  };
  // anchor.js 读取全局 document / NodeFilter，必须在每次换 DOM 后重新导入同一模块即可（函数内部按调用时读取）
  const { buildTextIndex, serializeRange, resolveAnchor } = await import('../../src/core/anchor.js');

  // 在原始 DOM 上抽样：块级段落中长度足够的文本节点，取中段 24–60 个字符
  let doc = fresh();
  const blocks = [...doc.body.querySelectorAll('p, li, dd, blockquote, td')].filter(el => !el.closest('nav,header,footer,aside,pre,code') && el.textContent.replace(/\s+/g, '').length >= 40);
  const picks = [];
  const step = Math.max(1, Math.floor(blocks.length / SAMPLES));
  for (let b = 0; b < blocks.length && picks.length < SAMPLES; b += step) {
    const walker = doc.createTreeWalker(blocks[b], NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const raw = n.nodeValue;
      if (raw.replace(/\s+/g, '').length < 30 || n.parentElement.closest('code,math,sup,sub,a')) continue;
      const cjk = /[\u4e00-\u9fff]/.test(raw);
      const s = Math.min(raw.length - 10, cjk ? 2 : Math.max(0, raw.indexOf(' ', 3) + 1));
      const e = Math.min(raw.length, s + (cjk ? 16 : 48));
      if (e - s < 8) continue;
      picks.push({ block: b, path: pathOf(n, doc.body), s, e });
      break;
    }
  }
  const index0 = buildTextIndex(doc.body);
  const anchors = picks.map(p => { const r = doc.createRange(); const n = nodeAt(doc.body, p.path); r.setStart(n, p.s); r.setEnd(n, p.e); return { p, a: serializeRange(r, index0) }; }).filter(x => x.a);

  const result = { file, chars: index0.text.length, samples: anchors.length, same: {}, shifted: {}, recased: {} };
  // same
  {
    const idx = buildTextIndex(doc.body);
    for (const { a } of anchors) { const r = resolveAnchor(a, idx); const k = r ? (squash(String(r.range)) === squash(a.exact) ? r.tier : 'wrong') : 'orphan'; result.same[k] = (result.same[k] || 0) + 1; }
  }
  // shifted：新 DOM，顶部插入横幅、删除一个不含样本的块
  {
    doc = fresh();
    const banner = doc.createElement('div'); banner.textContent = 'Cookie notice: we use cookies to improve your experience. 本站使用 Cookie。'.repeat(4);
    doc.body.insertBefore(banner, doc.body.firstChild);
    const all = [...doc.body.querySelectorAll('p, li, dd, blockquote, td')].filter(el => !el.closest('nav,header,footer,aside,pre,code') && el.textContent.replace(/\s+/g, '').length >= 40);
    const victim = all.find((el, i) => !anchors.some(x => x.p.block === i) && i > 0);
    victim?.remove();
    const idx = buildTextIndex(doc.body);
    for (const { a } of anchors) { const r = resolveAnchor(a, idx); const k = r ? (squash(String(r.range)) === squash(a.exact) ? r.tier : 'wrong') : 'orphan'; result.shifted[k] = (result.shifted[k] || 0) + 1; }
  }
  // recased：只对拉丁文字样本，把目标所在文本节点改为大写并加倍空格
  {
    doc = fresh();
    const latin = anchors.filter(x => !/[\u4e00-\u9fff]/.test(x.a.exact));
    for (const { p } of latin) { const n = nodeAt(doc.body, p.path); if (n) n.nodeValue = n.nodeValue.toUpperCase().replace(/ /g, '  '); }
    const idx = buildTextIndex(doc.body);
    for (const { a } of latin) { const r = resolveAnchor(a, idx); const k = r ? (squash(String(r.range)).toLowerCase() === squash(a.exact).toLowerCase() ? r.tier : 'wrong') : 'orphan'; result.recased[k] = (result.recased[k] || 0) + 1; }
  }
  rows.push(result);
  const sameOk = (result.same.position || 0) === anchors.length;
  const shiftedOk = !result.shifted.orphan && !result.shifted.wrong;
  const recasedBad = (result.recased.orphan || 0) + (result.recased.wrong || 0);
  console.log(`${sameOk && shiftedOk ? 'ok  ' : 'FAIL'} ${file.padEnd(32)} ${String(result.chars).padStart(7)} 字符 样本 ${anchors.length}  same=${fmt(result.same)}  shifted=${fmt(result.shifted)}  recased=${fmt(result.recased)}`);
  try {
    assert.ok(anchors.length >= Math.min(10, blocks.length), `${file}: 样本过少 ${anchors.length}`);
    assert.ok(sameOk, `${file}: 原样恢复应全部命中 position 层`);
    assert.ok(shiftedOk, `${file}: 偏移失效后应全部由 quote/fuzzy 恢复`);
    if (recasedBad) console.log(`     注意：${file} 大小写/空白改写后 ${recasedBad} 条未恢复或错位`);
  } catch (e) { failures++; console.error(`     ${e.message}`); }
}

function squash(s) { return s.replace(/\s+/g, ' ').trim(); }
function fmt(o) { return Object.entries(o).map(([k, v]) => `${k}:${v}`).join(',') || '-'; }
function pathOf(node, root) { const path = []; for (let n = node; n && n !== root; n = n.parentNode) path.unshift([...n.parentNode.childNodes].indexOf(n)); return path; }
function nodeAt(root, path) { let n = root; for (const i of path) { n = n?.childNodes[i]; } return n; }

console.log(failures ? `\n${failures} 个夹具未通过` : `\n${rows.length} 个真实页面夹具全部通过`);
process.exitCode = failures ? 1 : 0;
