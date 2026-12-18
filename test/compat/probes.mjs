// 浏览器内执行的探针函数（以字符串注入页面主世界）。
// 主世界看不到 ISOLATED world 的 JS 对象，但 CSS.highlights 注册表是文档级的，
// 主世界可以读到扩展注册的 contextflow-* 高亮及其 Range —— 这正是“是否真的画出来”的依据之一。

/** 导航前注入：记录首次注入时间、CSP 违规、高亮出现时间、长任务。 */
export const INIT_SCRIPT = `(() => {
  if (window.__cf) return;
  const cf = window.__cf = { injectAt: null, csp: [], longtasks: [], firstHlAt: null, hlTarget: 0, hlReachedAt: null };
  try {
    new PerformanceObserver(list => { for (const e of list.getEntries()) cf.longtasks.push([Math.round(e.startTime), Math.round(e.duration)]); })
      .observe({ type: 'longtask', buffered: true });
  } catch {}
  document.addEventListener('securitypolicyviolation', e => cf.csp.push({ directive: e.violatedDirective, blocked: e.blockedURI, source: e.sourceFile, sample: e.sample }), true);
  const seen = () => {
    if (cf.injectAt == null && document.querySelector('[data-contextflow]')) cf.injectAt = performance.now();
  };
  new MutationObserver(seen).observe(document, { childList: true, subtree: true });
  const tick = () => {
    let n = 0;
    try { for (const [name, h] of CSS.highlights) if (/^contextflow-(yellow|green|blue|pink)$/.test(name)) n += h.size; } catch {}
    if (n > 0 && cf.firstHlAt == null) cf.firstHlAt = performance.now();
    if (cf.hlTarget && n >= cf.hlTarget && cf.hlReachedAt == null) cf.hlReachedAt = performance.now();
    if (performance.now() < 60000) setTimeout(tick, 25);
  };
  tick();
})();`;

/** 高亮注册表快照：颜色通道 → 每个 Range 的文本。 */
export function highlightSnapshot() {
  const out = { total: 0, texts: [] };
  try {
    for (const [name, h] of CSS.highlights) {
      if (!/^contextflow-(yellow|green|blue|pink)$/.test(name)) continue;
      for (const r of h) { out.total++; out.texts.push(String(r).replace(/\s+/g, ' ').trim()); }
    }
  } catch (e) { out.error = String(e); }
  return out;
}

/**
 * 在正文中挑选 count 段可选文本（均匀分布），存入 window.__cfTargets。
 * 返回每段的期望文本与所在块的摘要。
 */
export function pickTargets({ count, rootSelector, cjk, offset = 0 }) {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 8) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.1;
  };
  const textLen = (el) => (el.innerText || '').replace(/\s+/g, '').length;
  const candidates = [];
  if (rootSelector) for (const sel of rootSelector.split(',')) { const el = document.querySelector(sel.trim()); if (el) candidates.push(el); }
  for (const sel of ['article', 'main', '[role=main]', '#content', '.markdown-body', '.post', '.article']) {
    const el = document.querySelector(sel); if (el) candidates.push(el);
  }
  let root = candidates.find(el => textLen(el) > 400 && visible(el)) || document.body;
  const bad = 'nav,header,footer,aside,pre,code,button,[contenteditable=true],[data-contextflow],[aria-hidden=true],figure figcaption,table thead,.toc,#toc,.sidebar,form';
  const blocks = [...root.querySelectorAll('p, li, dd, blockquote, td, .comment, .commtext, [data-block-type=text], .notion-text-block, [data-block-id], .ne-p, .text-block, div[class*=paragraph]')]
    .filter(el => !el.closest(bad) && visible(el) && textLen(el) >= (cjk ? 30 : 80))
    .filter(el => ![...el.querySelectorAll('p, li, .notion-text-block, [data-block-id]')].some(child => textLen(child) >= (cjk ? 30 : 80)));
  const want = cjk ? 18 : 48;
  const pickInBlock = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement;
      if (!p || p.closest('code, sup, sub, math, .katex, mjx-container, a, button')) continue;
      const raw = n.nodeValue;
      if (!raw || raw.replace(/\s+/g, '').length < want + 4) continue;
      let s = 0;
      if (!cjk) { const m = raw.slice(1).search(/\s\S/); s = m >= 0 && m < raw.length / 2 ? m + 2 : 0; }
      else s = Math.min(2, raw.length - want);
      while (s < raw.length && /\s/.test(raw[s])) s++;
      let e = Math.min(raw.length, s + want);
      if (!cjk) { const back = raw.lastIndexOf(' ', e); if (back > s + 20) e = back; }
      if (e - s < (cjk ? 8 : 20)) continue;
      const r = document.createRange();
      r.setStart(n, s); r.setEnd(n, e);
      if (!r.getClientRects().length) continue;
      return r;
    }
    return null;
  };
  const out = [], ranges = [];
  const step = Math.max(1, Math.floor(blocks.length / Math.max(1, count)));
  const used = new Set();
  for (let i = offset % Math.max(1, step); i < blocks.length && out.length < count; i += step) {
    if (used.has(i)) continue; used.add(i);
    const r = pickInBlock(blocks[i]);
    if (r) { ranges.push(r); out.push({ text: String(r).replace(/\s+/g, ' ').trim(), block: blocks[i].tagName }); }
  }
  for (let i = 0; i < blocks.length && out.length < count; i++) {
    if (used.has(i)) continue; used.add(i);
    const r = pickInBlock(blocks[i]);
    if (r) { ranges.push(r); out.push({ text: String(r).replace(/\s+/g, ' ').trim(), block: blocks[i].tagName }); }
  }
  window.__cfTargets = ranges;
  return { root: root === document.body ? 'body' : (root.id ? '#' + root.id : root.tagName.toLowerCase() + (root.className && typeof root.className === 'string' ? '.' + root.className.trim().split(/\s+/)[0] : '')),
    rootChars: textLen(root), blocks: blocks.length, targets: out, bodyChars: (document.body.innerText || '').length };
}

/** 把第 i 个目标滚到视口中央并返回它的视口矩形（首尾两个 client rect）。 */
export function targetGeometry(i, scroll = true) {
  const r = window.__cfTargets?.[i];
  if (!r) return null;
  const el = r.startContainer.parentElement;
  if (scroll) el.scrollIntoView({ block: 'center', inline: 'nearest' });
  const rects = [...r.getClientRects()].filter(x => x.width > 0 && x.height > 0);
  if (!rects.length) return null;
  const box = r.getBoundingClientRect();
  return { first: { x: rects[0].left, y: rects[0].top, h: rects[0].height }, last: { x: rects.at(-1).right, y: rects.at(-1).top, h: rects.at(-1).height },
    box: { x: box.left, y: box.top, width: box.width, height: box.height }, vw: innerWidth, vh: innerHeight };
}

export function boxOf(i) {
  const r = window.__cfTargets?.[i];
  if (!r) return null;
  const b = r.getBoundingClientRect();
  return { x: b.left, y: b.top, width: b.width, height: b.height };
}

/** 程序化选区（真实用户拖选被页面阻止时的兜底，用于区分“页面禁选”与“扩展失败”）。 */
export function programmaticSelect(i) {
  const r = window.__cfTargets?.[i];
  if (!r) return false;
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r.cloneRange());
  const el = r.startContainer.parentElement;
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
  return String(sel).length > 0;
}

export function selectionText() { return String(getSelection() || '').replace(/\s+/g, ' ').trim(); }

/** 侧栏布局度量。 */
export function layoutMetrics(rootSelector) {
  const de = document.documentElement;
  let root = null;
  if (rootSelector) for (const sel of rootSelector.split(',')) { const el = document.querySelector(sel.trim()); if (el && el.getBoundingClientRect().width > 0) { root = el; break; } }
  root ||= [...document.querySelectorAll('article, main, [role=main]')].find(el => el.getBoundingClientRect().width > 0) || document.body;
  const rr = root.getBoundingClientRect();
  const host = document.querySelector('[data-contextflow="panel"]');
  const wrap = host?.shadowRoot?.querySelector('#wrap');
  const pr = wrap ? wrap.getBoundingClientRect() : null;
  const wrapVisible = !!(wrap && pr.width > 0 && getComputedStyle(wrap).display !== 'none' && getComputedStyle(wrap).visibility !== 'hidden');
  let onTop = null;
  if (pr && pr.width > 0) {
    const hit = document.elementFromPoint(Math.min(innerWidth - 2, pr.left + pr.width / 2), Math.min(innerHeight - 2, pr.top + Math.min(200, pr.height / 2)));
    onTop = hit === host || !!hit?.closest?.('[data-contextflow]');
  }
  const fixedCovered = [];
  if (pr && pr.width > 0) {
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.position !== 'fixed' && s.position !== 'sticky') continue;
      const b = el.getBoundingClientRect();
      if (b.width < 100 || b.height < 10 || b.bottom < 0 || b.top > innerHeight) continue;
      if (b.right > pr.left + 4 && b.left < pr.left) fixedCovered.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} ${s.position} ${Math.round(b.left)}-${Math.round(b.right)}`);
      if (fixedCovered.length > 5) break;
    }
  }
  return {
    vw: innerWidth, scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, hOverflow: de.scrollWidth - de.clientWidth,
    marginRight: de.style.marginRight || getComputedStyle(de).marginRight,
    content: { left: Math.round(rr.left), right: Math.round(rr.right), width: Math.round(rr.width) },
    panel: pr ? { left: Math.round(pr.left), right: Math.round(pr.right), width: Math.round(pr.width), height: Math.round(pr.height), visible: wrapVisible } : null,
    overlap: pr && wrapVisible ? Math.max(0, Math.round(rr.right - pr.left)) : 0,
    onTop, fixedCovered,
    hosts: [...document.querySelectorAll('[data-contextflow]')].map(h => h.dataset.contextflow),
  };
}

export function panelText() {
  const wrap = document.querySelector('[data-contextflow="panel"]')?.shadowRoot?.querySelector('#wrap');
  return wrap ? wrap.innerText : '';
}

export const BLOCK_PATTERNS = /(captcha|verify you are human|are you a robot|Just a moment|Attention Required|Access denied|unusual traffic|请完成安全验证|安全验证|环境异常|访问异常|人机验证|滑动验证|403 Forbidden|请登录后|登录后查看|拒绝访问)/i;
