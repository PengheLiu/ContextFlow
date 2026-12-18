// ContextFlow 热门阅读站兼容矩阵 —— 真实 Chromium + 已构建的 unpacked 扩展（商店构建）。
//
// 用法：
//   export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
//   CONTEXTFLOW_PLAYWRIGHT_DIR=/path/to/runtime node test/compat/run-compat.mjs [选项]
//     --only=mdn,arxiv-html    只跑部分站点（id 见 sites.mjs）
//     --perf                   对 perf:true 的长页追加 50 条标注创建/恢复基准
//     --locale=zh-CN|en-US     浏览器 UI 语言（默认 zh-CN）
//     --headed                 有头模式（人工复核；默认无头）
//     --out=<file.json>        结果输出（默认 test/compat/results/latest.json）
//     --no-shots               不保存截图
//
// 每次运行：临时目录构建 `tools/build.mjs --ext --store`（与上架包同源），全新浏览器资料，
// 拦截 127.0.0.1:7317 以免触碰本机桌面服务；不读取个人浏览器资料。
// 遇到验证码 / 反爬 / 403 一律记为 blocked 并停止该站，绝不尝试绕过。
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { SITES } from './sites.mjs';
import { fixtureHtml } from './fixtures.mjs';
import { diffStats } from './png.mjs';
import * as P from './probes.mjs';

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const runtime = process.env.CONTEXTFLOW_PLAYWRIGHT_DIR;
if (!runtime) throw new Error('Set CONTEXTFLOW_PLAYWRIGHT_DIR to a runtime containing playwright (e.g. ~/.npm/_npx/<hash>/node_modules).');
const { chromium } = createRequire(join(resolve(runtime), 'package.json'))(process.env.CONTEXTFLOW_PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../..', import.meta.url));
const outFile = resolve(root, args.out || 'test/compat/results/latest.json');
const shotDir = join(dirname(outFile), 'shots');
const SHOTS = !args['no-shots'];
if (SHOTS) mkdirSync(shotDir, { recursive: true });
mkdirSync(dirname(outFile), { recursive: true });
const LOCALE = args.locale || 'zh-CN';
const only = args.only ? new Set(String(args.only).split(',')) : null;
const sites = SITES.filter(s => !only || only.has(s.id));
const K = 3;                         // 每站基础标注条数
const PERF_N = 50;
const VIEW = { width: 1366, height: 860 };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const temporary = mkdtempSync(join(tmpdir(), 'contextflow-compat-'));
const config = join(temporary, 'empty-config'); mkdirSync(config);
const extension = join(temporary, 'extension');
const fixture = createServer((req, res) => {
  const html = fixtureHtml(new URL(req.url, 'http://x').pathname);
  if (!html) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'" });
  res.end(html);
});

const results = [];
let context, worker;

async function savedHighlights(sinceMs) {
  return worker.evaluate((since) => new Promise((resolve, reject) => {
    const request = indexedDB.open('contextflow-offline');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('events')) { db.close(); resolve([]); return; }
      const read = db.transaction('events').objectStore('events').getAll();
      read.onsuccess = () => { db.close(); resolve(read.result.filter(e => !e.deletedAt && e.action === 'highlight' && e.createdAt >= since).map(e => ({ url: e.url, urlKey: e.urlKey, text: e.text }))); };
      read.onerror = () => { db.close(); reject(read.error); };
    };
  }), sinceMs);
}

const snap = page => page.evaluate(P.highlightSnapshot);
async function waitCount(page, predicate, timeout) {
  const t0 = Date.now(); let s;
  do { s = await snap(page).catch(() => ({ total: -1, texts: [] })); if (predicate(s.total)) return s; await sleep(60); } while (Date.now() - t0 < timeout);
  return s;
}

async function createHighlight(page, i, { real = false, pixel = false } = {}) {
  const res = { i };
  const geo0 = await page.evaluate(P.targetGeometry, i);
  if (!geo0) return { ...res, ok: false, reason: '目标文本不可见/无几何信息' };
  await page.mouse.move(3, VIEW.height - 3);
  await sleep(350);
  // 滚动后懒加载/吸顶头会让布局继续移动：拖选前重新量一次，避免按旧坐标点到别处（GitHub 实测）
  const geo = await page.evaluate(([n]) => window.__cfTargets?.[n] && (() => { const r = window.__cfTargets[n]; const rects = [...r.getClientRects()].filter(x => x.width > 0 && x.height > 0); return rects.length ? { first: { x: rects[0].left, y: rects[0].top, h: rects[0].height }, last: { x: rects.at(-1).right, y: rects.at(-1).top, h: rects.at(-1).height } } : null; })(), [i]) || geo0;
  const before = (await snap(page)).total;
  let beforeShot, box;
  if (pixel) { box = await page.evaluate(P.boxOf, i); beforeShot = await page.screenshot(); }
  if (real) {
    await page.mouse.move(geo.first.x + 1, geo.first.y + geo.first.h / 2);
    await page.mouse.down();
    await page.mouse.move(geo.last.x - 1, geo.last.y + geo.last.h / 2, { steps: 12 });
    await page.mouse.up();
    await sleep(80);
    res.selected = await page.evaluate(P.selectionText);
    res.dragOk = res.selected.length >= 5;
    if (!res.dragOk) res.programmatic = await page.evaluate(P.programmaticSelect, i);
  } else {
    res.programmatic = await page.evaluate(P.programmaticSelect, i);
  }
  const tb = page.locator('[data-contextflow="toolbar"] #tb');
  try { await tb.waitFor({ state: 'visible', timeout: 3000 }); res.toolbar = true; }
  catch { return { ...res, toolbar: false, ok: false, reason: '划词工具条未出现' }; }
  const t0 = Date.now();
  try { await page.locator('[data-contextflow="toolbar"] button.sw[data-c="yellow"]').click({ timeout: 3000 }); }
  catch (e) { return { ...res, ok: false, reason: `点击高亮色块失败：${e.message.split('\n')[0]}` }; }
  const after = await waitCount(page, n => n > before, 5000);
  res.latencyMs = Date.now() - t0;
  res.ok = after.total > before;
  if (!res.ok) res.reason = 'CSS.highlights 未新增';
  if (pixel && res.ok) {
    await page.mouse.move(3, VIEW.height - 3);
    await sleep(450);
    const box2 = await page.evaluate(P.boxOf, i);
    res.scrolledDuringCreate = Math.abs(box2.y - box.y) > 2;
    const afterShot = await page.screenshot();
    res.pixel = diffStats(beforeShot, afterShot, { x: box2.x, y: box2.y, width: box2.width, height: box2.height });
    res.visible = res.pixel.yellowGain > 0.08 || res.pixel.changed > 0.15;
  }
  return res;
}

async function navigate(page, url) {
  const r = { };
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    r.status = resp?.status() ?? null;
    r.csp = resp?.headers()['content-security-policy'] || resp?.headers()['content-security-policy-report-only'] || null;
  } catch (e) { r.error = e.message.split('\n')[0]; return r; }
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => { r.loadTimeout = true; });
  await sleep(1500);
  r.finalUrl = page.url();
  r.title = await page.title().catch(() => '');
  const body = await page.evaluate(() => (document.body?.innerText || '').slice(0, 3000)).catch(() => '');
  const m = `${r.title}\n${body}`.match(P.BLOCK_PATTERNS);
  if ((r.status && r.status >= 400) || (m && body.length < 2500)) r.blocked = m ? m[0] : `HTTP ${r.status}`;
  return r;
}

async function runSite(site, base) {
  const url = site.url.startsWith('local:') ? base + site.url.slice(6) : site.url;
  const out = { id: site.id, name: site.name, category: site.category, url, checks: {}, notes: [], consoleErrors: [], pageErrors: 0 };
  const page = await context.newPage();
  page.on('console', m => { const t = m.text(); if (/ContextFlow/.test(t) && (m.type() === 'error' || m.type() === 'warning')) out.consoleErrors.push(`${m.type()}: ${t.slice(0, 300)}`); if (/\[ContextFlow\] 就绪/.test(t)) out.readyLogged = true; });
  page.on('pageerror', () => { out.pageErrors++; });
  const siteStart = Date.now() - 5;
  try {
    const nav = await navigate(page, url);
    Object.assign(out, { http: nav.status, finalUrl: nav.finalUrl, title: nav.title, cspHeader: nav.csp ? nav.csp.slice(0, 160) : null });
    if (nav.error) { out.status = 'blocked'; out.notes.push(`无法访问：${nav.error}`); return out; }
    if (nav.blocked) {
      out.status = 'blocked'; out.notes.push(`站点拦截自动化浏览器（${nav.blocked}），未尝试绕过`);
      if (SHOTS) await page.screenshot({ path: join(shotDir, `${site.id}-blocked.jpg`), type: 'jpeg', quality: 40 }).catch(() => {});
      return out;
    }

    // 1. 注入
    const injected = await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached', timeout: 15000 }).then(() => true, () => false);
    const timing = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] || {};
      return { injectAt: window.__cf?.injectAt, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, csp: window.__cf?.csp || [],
        hosts: [...document.querySelectorAll('[data-contextflow]')].map(h => h.dataset.contextflow) };
    });
    out.checks.inject = injected;
    out.perf = { injectMs: timing.injectAt && Math.round(timing.injectAt), dclMs: Math.round(timing.dcl || 0), loadMs: Math.round(timing.load || 0) };
    out.cspViolations = timing.csp.filter(v => /chrome-extension|contextflow/i.test(`${v.blocked} ${v.source} ${v.sample}`) || v.directive?.startsWith('style'));
    if (timing.hosts.includes('startup-error')) out.notes.push('出现启动失败提示（startup-error）');
    if (!injected) { out.status = 'fail'; out.notes.push('15s 内未出现 ContextFlow 面板宿主'); return out; }

    // 2. 选取目标 + 创建 K 条高亮（第 1 条用真实鼠标拖选 + 像素校验）
    const picked = await page.evaluate(P.pickTargets, { count: K, rootSelector: site.root, cjk: !!site.cjk });
    out.content = { root: picked.root, rootChars: picked.rootChars, blocks: picked.blocks, bodyChars: picked.bodyChars };
    out.targets = picked.targets.map(t => t.text);
    if (!picked.targets.length) { out.status = 'fail'; out.notes.push('未找到可选正文段落（可能正文在 iframe / Shadow DOM / canvas 中，或需登录）'); return out; }
    const created = [];
    for (let i = 0; i < picked.targets.length; i++) created.push(await createHighlight(page, i, { real: i === 0, pixel: i === 0 }));
    out.create = created.map(c => ({ ok: c.ok, dragOk: c.dragOk, toolbar: c.toolbar, latencyMs: c.latencyMs, visible: c.visible, pixel: c.pixel, reason: c.reason, selected: c.selected?.slice(0, 60) }));
    const first = created[0];
    out.checks.realSelection = first.dragOk !== false;
    out.checks.highlight = created.every(c => c.ok);
    out.checks.highlightVisible = first.visible === true;
    if (first.dragOk === false) out.notes.push('真实鼠标拖选未产生选区（页面禁选或拦截），已用程序化选区兜底继续');
    const nCreated = created.filter(c => c.ok).length;

    // 3. 侧栏
    const before = await page.evaluate(P.layoutMetrics, site.root);
    const wrapVisible = before.panel?.visible;
    if (!wrapVisible) {
      await page.locator('[data-contextflow="panel"] #panelToggle').click({ timeout: 4000 }).catch(e => out.notes.push(`展开按钮点击失败：${e.message.split('\n')[0]}`));
    }
    await page.locator('[data-contextflow="panel"] #wrap').waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    await sleep(700);
    const after = await page.evaluate(P.layoutMetrics, site.root);
    const ptext = await page.evaluate(P.panelText);
    const stillHl = (await snap(page)).total;
    out.layout = { before: { hOverflow: before.hOverflow, content: before.content }, after };
    const newOverflow = after.hOverflow - Math.max(0, before.hOverflow);
    out.checks.panelOpen = !!after.panel?.visible && after.panel.width > 200;
    out.checks.panelOnTop = after.onTop === true;
    out.checks.panelListsRecord = out.targets[0] ? ptext.replace(/\s+/g, ' ').includes(out.targets[0].slice(0, 12)) : false;
    out.checks.layout = out.checks.panelOpen && out.checks.panelOnTop && newOverflow <= 2 && after.overlap <= 8 && after.content.width >= 300;
    if (newOverflow > 2) out.notes.push(`打开侧栏后新增横向滚动 ${newOverflow}px`);
    if (after.overlap > 8) out.notes.push(`正文与侧栏重叠 ${after.overlap}px（push 模式未挤开正文）`);
    if (after.onTop === false) out.notes.push('侧栏被页面元素遮挡（elementFromPoint 不是 ContextFlow）');
    if (after.fixedCovered.length) out.notes.push(`被侧栏覆盖的固定/吸顶元素：${after.fixedCovered.slice(0, 3).join('; ')}`);
    if (stillHl < nCreated) out.notes.push(`打开侧栏后高亮数量从 ${nCreated} 变为 ${stillHl}`);
    if (SHOTS) await page.screenshot({ path: join(shotDir, `${site.id}.jpg`), type: 'jpeg', quality: 45 }).catch(() => {});

    // 4. 刷新恢复
    const saved = await (async () => { const t0 = Date.now(); let s = []; do { s = await savedHighlights(siteStart); if (s.length >= nCreated) break; await sleep(150); } while (Date.now() - t0 < 5000); return s; })();
    out.saved = saved.length;
    if (saved[0]) out.urlKey = saved[0].urlKey;
    if (nCreated > 0) {
      await page.evaluate(n => sessionStorage.setItem('__cfTarget', String(n)), nCreated).catch(() => {});
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
      await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
      const s = await (async () => {
        const t0 = Date.now(); let cur, sawCollapsed = false;
        do {
          cur = await snap(page).catch(() => ({ total: -1, texts: [] }));
          const nonEmpty = (cur.texts || []).filter(x => x.length > 0).length;
          if (cur.total >= nCreated && nonEmpty === 0) sawCollapsed = true;
          if (cur.total >= nCreated && nonEmpty >= nCreated) { cur.sawCollapsed = sawCollapsed; return cur; }
          await sleep(60);
        } while (Date.now() - t0 < 15000);
        cur.sawCollapsed = sawCollapsed;
        return cur;
      })();
      const norm = t => t.replace(/\s+/g, ' ').trim();
      const want = created.map((c, i) => c.ok ? norm(out.targets[i]) : null).filter(Boolean);
      const matched = want.filter(w => s.texts.some(t => t.includes(w) || (w.includes(t) && t.length >= w.length * 0.8))).length;
      const t = await page.evaluate(() => ({ at: window.__cf?.hlReachedAt, first: window.__cf?.firstHlAt, dcl: performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd }));
      out.restore = { expected: want.length, rendered: s.total, matched, sawCollapsedDuringHydration: !!s.sawCollapsed, restoreMs: t.at && Math.round(t.at), firstMs: t.first && Math.round(t.first), dclMs: Math.round(t.dcl || 0) };
      out.checks.restore = matched === want.length && want.length > 0;
      if (s.sawCollapsed) out.notes.push('刷新水合期间高亮短暂坍缩为空 Range，随后由 MutationObserver 重新锚定恢复');
      if (!out.checks.restore) out.notes.push(`刷新后恢复 ${matched}/${want.length}（渲染 ${s.total}）`);
    }

    // 5. SPA 站内软路由
    if (site.spa) {
      const spa = {};
      await page.evaluate(() => { window.__cfMarker = 1; });
      const href0 = page.url();
      const link = page.locator(site.spa.link).first();
      const hasLink = await link.count().then(n => n > 0);
      if (!hasLink) { spa.skipped = '未找到站内链接'; }
      else {
        await link.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        await link.click({ timeout: 5000 }).catch(e => { spa.clickError = e.message.split('\n')[0]; });
        await page.waitForURL(u => u.href !== href0, { timeout: 10000 }).catch(() => { spa.noUrlChange = true; });
        if (spa.clickError || spa.noUrlChange) {
          spa.skipped = spa.clickError ? `点击站内链接失败：${spa.clickError}` : '点击站内链接未触发 URL 变化';
        } else {
        await sleep(2500);
        spa.to = page.url();
        spa.soft = await page.evaluate(() => window.__cfMarker === 1).catch(() => false);
        const m = await page.evaluate(P.layoutMetrics, site.root);
        spa.panels = m.hosts.filter(h => h === 'panel').length;
        spa.toolbars = m.hosts.filter(h => h === 'toolbar').length;
        spa.leftoverHighlights = (await snap(page)).total;
        const p2 = await page.evaluate(P.pickTargets, { count: 1, rootSelector: site.root, cjk: !!site.cjk });
        if (p2.targets.length) { const c = await createHighlight(page, 0); spa.newPageHighlight = c.ok; spa.newPageReason = c.reason; }
        else spa.newPageHighlight = 'n/a（新页面无可选正文段落）';
        await page.goBack({ timeout: 15000 }).catch(e => { spa.backError = e.message.split('\n')[0]; });
        await sleep(2500);
        const back = await waitCount(page, n => n >= nCreated, 8000);
        spa.backUrl = page.url();
        spa.restoredAfterBack = back.total;
        spa.ok = spa.panels === 1 && spa.toolbars <= 1 && spa.leftoverHighlights === 0 && spa.newPageHighlight !== false && back.total >= nCreated;
        }
      }
      out.spa = spa;
      out.checks.spa = spa.skipped ? null : spa.ok;
      if (spa.leftoverHighlights > 0) out.notes.push(`SPA 切换后旧文章高亮残留 ${spa.leftoverHighlights} 条`);
      if (spa.panels > 1) out.notes.push(`SPA 切换后出现 ${spa.panels} 个面板`);
    }

    // 6. 长页性能（--perf）
    if (site.perf && args.perf) out.perfBench = await perfBench(page, site, nCreated);
  } catch (e) {
    out.notes.push(`运行异常：${e.message.split('\n')[0]}`);
  } finally {
    const c = out.checks;
    const core = [c.inject, c.highlight, c.highlightVisible, c.restore, c.layout];
    out.status ||= core.every(Boolean) && c.spa !== false ? 'pass' : (c.inject && c.highlight ? 'partial' : 'fail');
    await page.close().catch(() => {});
  }
  return out;
}

async function perfBench(page, site, existing) {
  const r = {};
  await page.goto(page.url(), { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
  await waitCount(page, n => n >= existing, 10000);
  const picked = await page.evaluate(P.pickTargets, { count: PERF_N, rootSelector: site.root, cjk: !!site.cjk, offset: 1 });
  const lat = [];
  for (let i = 0; i < picked.targets.length; i++) { const c = await createHighlight(page, i); if (c.ok) lat.push(c.latencyMs); }
  lat.sort((a, b) => a - b);
  r.created = lat.length; r.bodyChars = picked.bodyChars;
  r.createLatency = { median: lat[Math.floor(lat.length / 2)], p95: lat[Math.floor(lat.length * 0.95)], max: lat.at(-1) };
  const total = (await snap(page)).total;
  await sleep(1500);
  await page.evaluate(n => sessionStorage.setItem('__cfTarget', String(n)), total);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  const s = await waitCount(page, n => n >= total, 20000);
  await sleep(1000);
  const t = await page.evaluate(() => ({ at: window.__cf?.hlReachedAt, inject: window.__cf?.injectAt, lt: window.__cf?.longtasks || [] }));
  r.restore = { expected: total, rendered: s.total, injectMs: t.inject && Math.round(t.inject), restoreMs: t.at && Math.round(t.at),
    longTasksAfterInject: t.lt.filter(([st]) => st >= (t.inject || 0) - 5).map(([, d]) => d) };
  // 一次页面 DOM 变动触发的全量重建（MutationObserver → 400ms 防抖 → reanchor）
  const mark = await page.evaluate(() => { const now = performance.now(); const p = document.createElement('span'); p.textContent = ' '; document.body.appendChild(p); return now; });
  await sleep(1500);
  const lt2 = await page.evaluate(() => window.__cf?.longtasks || []);
  r.mutationReanchorLongTasks = lt2.filter(([st]) => st >= mark).map(([, d]) => d);
  return r;
}

// 定向缺陷探测（本地夹具）
async function targeted(base) {
  const out = {};
  // A. 持续 DOM 变动下懒加载内容的高亮能否恢复（对照：无时钟）
  for (const path of ['/ticker-calm', '/ticker']) {
    const page = await context.newPage();
    const r = {};
    try {
      await page.goto(base + path); await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached' });
      await page.locator('#late').waitFor({ timeout: 8000 });
      await sleep(600);
      await page.evaluate(() => { const r = document.createRange(); const t = document.querySelector('#late').firstChild; r.setStart(t, 0); r.setEnd(t, 40); window.__cfTargets = [r]; });
      const c = await createHighlight(page, 0);
      r.created = c.ok;
      await sleep(800);
      await page.reload(); await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached' });
      await page.locator('#late').waitFor({ timeout: 8000 });
      const s = await waitCount(page, n => n >= 1, 6000);
      r.restoredWithin6s = s.total;
    } catch (e) { r.error = e.message.split('\n')[0]; }
    out[path] = r; await page.close();
  }
  // B. 正文位于开放 Shadow DOM 中
  {
    const page = await context.newPage(); const r = {};
    try {
      await page.goto(base + '/shadow'); await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached' });
      await page.evaluate(() => { const t = document.querySelector('x-article').shadowRoot.querySelector('#inner').firstChild; const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, 40); window.__cfTargets = [r]; });
      const c = await createHighlight(page, 0, { real: true });
      r.dragSelected = c.selected; r.toolbar = c.toolbar; r.created = c.ok; r.reason = c.reason;
    } catch (e) { r.error = e.message.split('\n')[0]; }
    out['/shadow'] = r; await page.close();
  }
  // C. 长页 + 周期性 DOM 变动：未做任何标注时，扩展是否仍反复全量重建文本索引（主线程长任务）
  for (const path of ['/long-calm', '/long-ticker']) {
    const page = await context.newPage(); const r = {};
    try {
      await page.goto(base + path); await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached', timeout: 20000 });
      await sleep(2000);
      const cdp = await context.newCDPSession(page); await cdp.send('Performance.enable');
      const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
      const m0 = await metric();
      const mark = await page.evaluate(() => performance.now());
      await sleep(10000);
      const m1 = await metric();
      r.scriptMs = Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000); r.taskMs = Math.round((m1.TaskDuration - m0.TaskDuration) * 1000);
      const lt = await page.evaluate(m => (window.__cf?.longtasks || []).filter(([st]) => st >= m).map(([, d]) => d), mark);
      r.window = '10s'; r.longTasks = lt.length; r.longTaskMs = lt.reduce((a, b) => a + b, 0); r.maxMs = Math.max(0, ...lt);
      r.bodyChars = await page.evaluate(() => document.body.innerText.length);
    } catch (e) { r.error = e.message.split('\n')[0]; }
    out[path] = r; await page.close();
  }
  return out;
}

try {
  await new Promise(ready => fixture.listen(0, '127.0.0.1', ready));
  const base = `http://127.0.0.1:${fixture.address().port}`;
  execFileSync(process.execPath, ['tools/build.mjs', '--ext', '--store'], { cwd: root, env: { ...process.env, CONTEXTFLOW_DIR: config, CONTEXTFLOW_EXT_DIR: extension }, stdio: 'pipe' });
  const manifest = JSON.parse(readFileSync(join(extension, 'manifest.json'), 'utf8'));
  context = await chromium.launchPersistentContext(join(temporary, 'profile'), {
    channel: 'chromium', executablePath: process.env.CONTEXTFLOW_CHROMIUM_PATH || undefined,
    // Playwright 默认 --hide-scrollbars：对 `scrollbar-gutter: stable` 的站点（如 MDN）会预留 15px 却不画滚动条，
    // 固定定位的面板右缘落入不可命中的 gutter，造成“展开按钮点不到”的假阳性。保留真实滚动条。
    ignoreDefaultArgs: ['--hide-scrollbars'],
    headless: !args.headed, viewport: VIEW, locale: LOCALE, reducedMotion: 'reduce',
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, `--lang=${LOCALE}`],
  });
  context.setDefaultTimeout(10000);
  await context.route('http://127.0.0.1:7317/**', route => route.abort());
  await context.addInitScript({ content: P.INIT_SCRIPT.replace('hlTarget: 0', "hlTarget: Number(sessionStorage.getItem('__cfTarget')) || 0") });
  worker = context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://'))
    || await context.waitForEvent('serviceworker', { predicate: w => w.url().startsWith('chrome-extension://'), timeout: 15000 });
  const browserVersion = context.browser()?.version() || (await worker.evaluate(() => navigator.userAgent));
  console.log(`Chromium ${browserVersion} · 扩展 ${manifest.version} · 语言 ${LOCALE} · ${sites.length} 站`);
  for (const site of sites) {
    const t0 = Date.now();
    let timer;
    const budget = site.perf && args.perf ? 420000 : 240000;
    const r = await Promise.race([runSite(site, base), new Promise(done => { timer = setTimeout(() => done({ id: site.id, name: site.name, category: site.category, url: site.url, status: 'fail', checks: {}, notes: [`站点测试超时 ${budget / 1000}s`] }), budget); })]);
    clearTimeout(timer);
    r.durationMs = Date.now() - t0;
    results.push(r);
    const c = r.checks || {};
    console.log(`${r.status.padEnd(7)} ${site.id.padEnd(15)} inject=${c.inject} hl=${c.highlight} visible=${c.highlightVisible} drag=${c.realSelection} restore=${r.restore ? `${r.restore.matched}/${r.restore.expected}` : '-'} panel=${c.layout} spa=${c.spa ?? '-'} injectMs=${r.perf?.injectMs ?? '-'} ${r.notes.join(' | ')}`);
    writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), browser: browserVersion, extensionVersion: manifest.version, locale: LOCALE, results }, null, 2));
  }
  if (!only || only.has('targeted')) {
    const t = await targeted(base);
    console.log('定向探测', JSON.stringify(t));
    writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), browser: browserVersion, extensionVersion: manifest.version, locale: LOCALE, results, targeted: t }, null, 2));
  }
  const counted = results.filter(r => r.status !== 'blocked' && r.id !== 'local-control');
  console.log(`通过 ${counted.filter(r => r.status === 'pass').length}/${counted.length}（不含 blocked ${results.filter(r => r.status === 'blocked').length} 站与本地对照）→ ${outFile}`);
} finally {
  await context?.close().catch(() => {});
  fixture.closeAllConnections?.();
  await new Promise(done => fixture.close(done));
  rmSync(temporary, { recursive: true, force: true });
}
