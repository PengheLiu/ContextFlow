// 构建产物本地化检查：_locales 是否打包、manifest 占位符是否可解析、中英浏览器下实际显示。
// 用法：CONTEXTFLOW_PLAYWRIGHT_DIR=/path/to/runtime node test/compat/locale-check.mjs
// 没有 CONTEXTFLOW_PLAYWRIGHT_DIR 时只做静态检查。
//
// 注意：macOS 上 Chromium 忽略 --lang，UI 语言跟随 AppleLanguages；Playwright 的 locale 仿真只改页面
// navigator.language，会得到“SW=zh-CN、页面=en”的假结果。因此：
//   --mac-applelanguages  临时对测试专用的 "Google Chrome for Testing"（com.google.chrome.for.testing）
//                         写入 AppleLanguages=en-US，跑完立即删除；不影响日常使用的 Google Chrome。
// 不加此参数时，macOS 上的 en-US 结果标为“未验证”。
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'contextflow-locale-'));
const config = join(temporary, 'empty-config'); mkdirSync(config);
const report = { builds: {}, staticKeys: {}, artifacts: {}, browser: {} };
const problems = [];
const fail = (msg) => { problems.push(msg); console.log(`✗ ${msg}`); };
const ok = (msg) => console.log(`✓ ${msg}`);

function checkBuild(mode) {
  const dir = join(temporary, mode);
  execFileSync(process.execPath, ['tools/build.mjs', '--ext', ...(mode === 'store' ? ['--store'] : [])], { cwd: root, env: { ...process.env, CONTEXTFLOW_DIR: config, CONTEXTFLOW_EXT_DIR: dir }, stdio: 'pipe' });
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const locales = existsSync(join(dir, '_locales')) ? readdirSync(join(dir, '_locales')) : [];
  const msgs = Object.fromEntries(locales.map(l => [l, JSON.parse(readFileSync(join(dir, '_locales', l, 'messages.json'), 'utf8'))]));
  const r = { default_locale: manifest.default_locale, locales, name: manifest.name, description: manifest.description, title: manifest.action?.default_title, key: !!manifest.key };
  report.builds[mode] = r;
  if (manifest.default_locale !== 'en') fail(`${mode}: default_locale=${manifest.default_locale}`); else ok(`${mode}: default_locale=en`);
  for (const l of ['en', 'zh_CN']) if (!locales.includes(l)) fail(`${mode}: 缺少 _locales/${l}`); else ok(`${mode}: 含 _locales/${l}/messages.json`);
  const placeholders = JSON.stringify(manifest).match(/__MSG_(\w+)__/g) || [];
  for (const p of placeholders) {
    const key = p.slice(6, -2);
    for (const l of locales) {
      const m = msgs[l][key]?.message;
      if (!m) fail(`${mode}: ${l} 缺少 manifest 占位符 ${key}`);
      else if (key === 'extName' && m.length > 75) fail(`${mode}: ${l} extName 超过 75 字符`);
      else if (key === 'extDescription' && m.length > 132) fail(`${mode}: ${l} extDescription ${m.length} 字符 > 132（商店上限）`);
    }
  }
  ok(`${mode}: manifest 占位符 ${placeholders.join(', ')}`);
  const [a, b] = [Object.keys(msgs.en || {}), Object.keys(msgs.zh_CN || {})];
  const onlyEn = a.filter(k => !b.includes(k)), onlyZh = b.filter(k => !a.includes(k));
  r.keyCount = { en: a.length, zh_CN: b.length, onlyEn, onlyZh };
  if (onlyEn.length || onlyZh.length) fail(`${mode}: en/zh_CN 键不一致 onlyEn=${onlyEn.join(',')} onlyZh=${onlyZh.join(',')}`); else ok(`${mode}: en/zh_CN 键一致（${a.length}）`);
  return { dir, msgs };
}

const dev = checkBuild('development');
const store = checkBuild('store');

// 源码里 t('key', '中文') 用到的键是否都在 en/messages.json 中（缺失 → 英文浏览器显示中文回退）
const used = new Set();
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(m?js)$/.test(f)) for (const m of readFileSync(p, 'utf8').matchAll(/\bt\(\s*['"]([A-Za-z0-9_]+)['"]/g)) used.add(m[1]); } };
walk(join(root, 'src'));
const htmlKeys = [...readFileSync(join(root, 'extension/options.html'), 'utf8').matchAll(/data-i18n(?:-[a-z]+)?="([A-Za-z0-9_]+)"/g)].map(m => m[1]);
for (const k of htmlKeys) used.add(k);
const missing = [...used].filter(k => !dev.msgs.en[k]);
report.staticKeys = { used: used.size, missingInEn: missing };
if (missing.length) fail(`源码/页面使用但 en 缺失的键 ${missing.length} 个：${missing.slice(0, 20).join(', ')}`); else ok(`源码/页面使用的 ${used.size} 个键都在 en 中`);

// 现有产物
for (const [name, p] of [['extension/dist（开发者加载目录）', 'extension/dist'], ['release/chrome-extension', 'release/chrome-extension']]) {
  const full = join(root, p);
  if (!existsSync(full)) { report.artifacts[name] = 'absent'; continue; }
  const m = JSON.parse(readFileSync(join(full, 'manifest.json'), 'utf8'));
  const has = existsSync(join(full, '_locales'));
  report.artifacts[name] = { version: m.version, default_locale: m.default_locale || null, name: m.name, hasLocales: has };
  if (m.default_locale && !has) fail(`${name}: 声明 default_locale 但缺 _locales（Chrome 拒绝加载）`);
  else if (!m.default_locale) console.log(`! ${name}: 旧构建（无 default_locale，名称硬编码 "${m.name}"），需重新 build:ext`);
}
const zip = join(root, 'release', `contextflow-chrome-${JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version}.zip`);
if (existsSync(zip)) {
  const list = execFileSync('/usr/bin/unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const zm = JSON.parse(execFileSync('/usr/bin/unzip', ['-p', zip, 'manifest.json'], { encoding: 'utf8' }));
  report.artifacts[zip.replace(root, '')] = { files: list.length, hasLocales: list.some(f => f.startsWith('_locales/')), default_locale: zm.default_locale || null, name: zm.name };
  if (!list.some(f => f.startsWith('_locales/'))) console.log(`! ${zip.replace(root, '')}: 不含 _locales（与当前源码同版本号但内容不同，下次上架需提升版本号）`);
}

// 真实浏览器：中/英 UI 语言下的名称与界面文案
const runtime = process.env.CONTEXTFLOW_PLAYWRIGHT_DIR;
if (runtime) {
  const { chromium } = createRequire(join(resolve(runtime), 'package.json'))('playwright');
  const server = createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><title>Locale</title><main><p id="p">Locale check paragraph with enough words to select comfortably here.</p></main>'); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  try {
    const mac = process.platform === 'darwin', macDefaults = mac && process.argv.includes('--mac-applelanguages');
    const DOMAIN = 'com.google.chrome.for.testing';
    for (const [mode, build] of [['store', store], ['development', dev]]) for (const lang of ['zh-CN', 'en-US']) {
      if (mac && lang === 'en-US' && !macDefaults) { report.browser[`${mode}/${lang}`] = '未验证：macOS 忽略 --lang，需 --mac-applelanguages'; console.log(`! ${mode}/${lang} 未验证（macOS 需 --mac-applelanguages）`); continue; }
      if (macDefaults) execFileSync('/usr/bin/defaults', ['write', DOMAIN, 'AppleLanguages', '-array', lang]);
      const context = await chromium.launchPersistentContext(join(temporary, `p-${mode}-${lang}`), { channel: 'chromium', headless: true,
        args: [`--disable-extensions-except=${build.dir}`, `--load-extension=${build.dir}`, `--lang=${lang}`] })
        .finally(() => { if (macDefaults) try { execFileSync('/usr/bin/defaults', ['delete', DOMAIN, 'AppleLanguages'], { stdio: 'pipe' }); } catch {} });
      try {
        await context.route('http://127.0.0.1:7317/**', r => r.abort());
        const w = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
        const info = await w.evaluate(async () => ({ ui: chrome.i18n.getUILanguage(), name: (await chrome.management.getSelf()).name, extName: chrome.i18n.getMessage('extName'), title: await chrome.action.getTitle({}) }));
        const page = await context.newPage();
        await page.goto(`http://127.0.0.1:${server.address().port}/`);
        await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached', timeout: 15000 });
        info.panelToggle = await page.locator('[data-contextflow="panel"] #panelToggle').getAttribute('aria-label');
        info.toolbarAnnotate = await page.locator('[data-contextflow="toolbar"] button[data-a="comment"] span').textContent();
        await page.locator('[data-contextflow="panel"] #panelToggle').click();
        await page.locator('[data-contextflow="panel"] #wrap').waitFor({ state: 'visible' });
        const panelText = await page.locator('[data-contextflow="panel"] #wrap').innerText();
        info.panelCjkLines = panelText.split('\n').filter(l => /[\u4e00-\u9fff]/.test(l)).slice(0, 8);
        info.panelLines = panelText.split('\n').filter(Boolean).length;
        const opt = await context.newPage();
        await opt.goto(`chrome-extension://${new URL(w.url()).hostname}/options.html`);
        await opt.waitForTimeout(800);
        info.optionsLang = await opt.evaluate(() => document.documentElement.lang);
        info.optionsTitle = (await opt.title());
        info.optionsCjkSamples = await opt.evaluate(() => [...document.querySelectorAll('h1,h2,h3,button,label,p')].filter(e => e.offsetParent && /[\u4e00-\u9fff]/.test(e.textContent)).slice(0, 6).map(e => e.textContent.trim().slice(0, 40)));
        report.browser[`${mode}/${lang}`] = info;
        console.log(`· ${mode} ${lang}: ${JSON.stringify(info)}`);
        const zh = lang.startsWith('zh');
        if (zh && /[A-Za-z]{4,} [A-Za-z]{4,}/.test(info.panelToggle) ) fail(`${mode}/${lang}: 中文浏览器出现英文界面`);
        if (!zh && info.ui?.startsWith('zh')) { report.browser[`${mode}/${lang}`] = `未验证：浏览器 UI 仍为 ${info.ui}`; continue; }
        if (!zh && /[\u4e00-\u9fff]/.test(info.panelToggle + info.toolbarAnnotate)) fail(`${mode}/${lang}: 英文浏览器面板/工具条仍为中文`);
        if (!zh && /[\u4e00-\u9fff]/.test(info.optionsTitle)) fail(`${mode}/${lang}: 英文浏览器下设置页 <title> 仍为中文：${info.optionsTitle}`);
        if (!zh && info.panelCjkLines.length) console.log(`! ${mode}/${lang}: 侧栏仍有 ${info.panelCjkLines.length} 行中文（抽样）：${info.panelCjkLines.join(' / ')}`);
      } finally { await context.close(); }
    }
  } finally { server.close(); }
}
console.log(problems.length ? `\n${problems.length} 个问题` : '\n本地化检查通过');
console.log(JSON.stringify(report, null, 2));
rmSync(temporary, { recursive: true, force: true });
process.exitCode = problems.length ? 1 : 0;
