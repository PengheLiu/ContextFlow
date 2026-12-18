// E2E harness: real Chromium + store-build extension (port-patched) + isolated local service.
// usage: node harness.mjs <step> [...args]
//   pair                       CLI pairing through the shipped options page
//   agent <id> [notesDir|-]    configure explain backend = agent via shipped settings UI
//   ask <chip> <sentence> [tag]  select sentence on demo, click chip (0 notes / 1 external / 2 plain / q:<free text>)
//   annotate <sentence> <text>   highlight + comment
//   sync [tag]                 click side-panel 同步
//   shot <url> <name>          screenshot any url
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const S = process.env.CF_SCRATCH || join(tmpdir(), 'contextflow-e2e');
const REPO = process.env.CF_REPO || resolve(new URL('../../../..', import.meta.url).pathname);
const CFG = process.env.CF_DIR || join(S, 'cfg');
const EXT = process.env.CF_EXT || join(S, 'ext-test');
const PROFILE = process.env.CF_PROFILE || join(S, 'profile');
const DEMO = process.env.CF_DEMO || 'http://127.0.0.1:17419/demo.html';
const SHOTS = join(S, 'shots'); mkdirSync(SHOTS, { recursive: true });
const LOG = join(S, 'logs', 'harness.jsonl');
const PW_DIR = process.env.CONTEXTFLOW_PLAYWRIGHT_DIR;
if (!PW_DIR) throw new Error('请设置 CONTEXTFLOW_PLAYWRIGHT_DIR 指向本地 Playwright 安装目录');
const { chromium } = createRequire(join(PW_DIR, 'node_modules/playwright/package.json'))('playwright');

const SENTENCES = {
  clip: '与其把整篇文章复制进笔记，不如挑选一段关键论述，写清楚它回答了什么问题、与以前的认识有什么不同，以及哪些地方还需要验证。',
  highlight: '高亮保存原文，批注记录理由，而持续积累的个人笔记让这些片段不再孤立。',
  tools: '无论使用 Markdown、Obsidian 还是其他笔记工具，最终留下的都应该是自己能够管理的内容。',
  value: '阅读的价值不止在于获取新的信息，更在于把新的判断与已有知识联系起来。',
};
const record = (row) => { appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n'); console.log(JSON.stringify(row, null, 1)); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const [step, ...args] = process.argv.slice(2);
const context = await chromium.launchPersistentContext(PROFILE, {
  channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, locale: 'zh-CN',
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--lang=zh-CN'],
});
const worker = context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://'))
  || await context.waitForEvent('serviceworker', { timeout: 15000 });
const id = new URL(worker.url()).host;
const errors = [];
const watch = p => { p.on('pageerror', e => errors.push(String(e.message).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errors.push(('console: ' + m.text()).slice(0, 300)); }); return p; };

async function openOptions() {
  const page = watch(await context.newPage());
  await page.goto(`chrome-extension://${id}/options.html#connect`);
  await page.locator('#connect').waitFor({ state: 'attached' }); await sleep(1500);
  if (!await page.locator('#connect').evaluate(el => el.open)) await page.locator('#connect > summary').click();
  return page;
}

async function selectSentence(page, sentence) {
  const ok = await page.evaluate((needle) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = walker.nextNode())) {
      if (n.parentElement?.closest('[data-contextflow]')) continue;
      const i = n.data.indexOf(needle);
      if (i >= 0) {
        n.parentElement.scrollIntoView({ block: 'center' });
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + needle.length);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r);
        return true;
      }
    }
    return false;
  }, sentence);
  if (!ok) throw new Error('sentence not found: ' + sentence);
  await sleep(300);
  await page.evaluate(() => document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })));
  await page.locator('[data-contextflow="toolbar"] #tb').waitFor({ state: 'visible', timeout: 5000 });
}

async function openDemo() {
  const page = watch(await context.newPage());
  await page.goto(DEMO);
  await page.locator('[data-contextflow="panel"]').waitFor({ state: 'attached', timeout: 15000 });
  await sleep(1500);
  return page;
}

try {
  if (step === 'pair') {
    const t0 = Date.now();
    const out = execFileSync(process.execPath, ['tools/pair-extension.mjs', id], { cwd: REPO, env: { ...process.env, CONTEXTFLOW_DIR: CFG }, encoding: 'utf8' });
    const token = out.split('\n').map(s => s.trim()).find(s => /^[A-Za-z0-9_-]{43}$/.test(s));
    const page = await openOptions();
    const state0 = await page.locator('#connection-state').innerText();
    await page.screenshot({ path: join(SHOTS, 'e2e-01-options-unpaired.png'), fullPage: true });
    await page.locator('#advanced-connection > summary').click();
    await page.locator('#pair-token').fill(token);
    await page.locator('#consent').check();
    await page.locator('#pair-form button[type=submit]').click();
    await page.locator('#status').filter({ hasText: /成功|失败|错误|无法|未/ }).waitFor({ state: 'attached', timeout: 30000 });
    const status = await page.locator('#status').innerText();
    await sleep(2000);
    const state1 = await page.locator('#connection-state').innerText();
    await page.screenshot({ path: join(SHOTS, 'e2e-02-options-paired.png'), fullPage: true });
    record({ step, id, state0, status, state1, ms: Date.now() - t0, errors });
  } else if (step === 'agent') {
    const [agentId, notesArg] = args;
    const notesDir = notesArg === '-' ? '' : (notesArg || join(S, 'vault'));
    const t0 = Date.now();
    const page = await openOptions();
    await page.locator('#next-step').waitFor({ state: 'visible', timeout: 20000 });
    const cfgHost = page.locator('#configuration');
    await cfgHost.locator('#s-exBackend').waitFor({ state: 'attached', timeout: 20000 });
    await cfgHost.locator('#s-chapter-explain > summary').click();
    await cfgHost.locator('#s-exBackend').selectOption('agent');
    const tDetect = Date.now();
    await page.waitForFunction((aid) => {
      const sel = document.querySelector('#configuration').shadowRoot.querySelector('#s-agent');
      return [...sel.options].some(o => o.value === aid && !o.disabled);
    }, agentId, { timeout: 60000 });
    const detectMs = Date.now() - tDetect;
    const agentOptions = await cfgHost.locator('#s-agent option').allInnerTexts();
    await cfgHost.locator('#s-agent').selectOption(agentId);
    await cfgHost.locator('#s-notesDir').fill(notesDir);
    await sleep(500);
    await page.screenshot({ path: join(SHOTS, `e2e-03-agent-${agentId}-form.png`), fullPage: true });
    const tTest = Date.now();
    let testStatus = '';
    if (await cfgHost.locator('#s-testAgent').isEnabled()) {
      await cfgHost.locator('#s-testAgent').click();
      for (let i = 0; i < 240; i++) {
        await sleep(1000);
        testStatus = await cfgHost.locator('#s-agentTestStatus').innerText();
        const working = await cfgHost.locator('#s-cancelAgentTest').isVisible();
        if (!working && testStatus && !/正在|测试中|…/.test(testStatus)) break;
      }
    } else testStatus = '(测试按钮不可用)';
    const testMs = Date.now() - tTest;
    await cfgHost.locator('#s-save').click();
    await cfgHost.locator('#s-msg').filter({ hasText: /已保存|失败/ }).waitFor({ timeout: 20000 });
    const saveMsg = await cfgHost.locator('#s-msg').innerText();
    const ready = await cfgHost.locator('#s-agentReady').innerText();
    const runtime = await cfgHost.locator('#s-agentRuntimeStatus').innerText();
    await page.screenshot({ path: join(SHOTS, `e2e-04-agent-${agentId}-saved.png`), fullPage: true });
    record({ step, agentId, notesDir, agentOptions, detectMs, testStatus, testMs, saveMsg, ready, runtime, totalMs: Date.now() - t0, errors });
  } else if (step === 'ask') {
    const [chip, key, tag = ''] = args;
    const page = await openDemo();
    await selectSentence(page, SENTENCES[key] || key);
    await page.locator('[data-contextflow="toolbar"] button[data-a="explain"]').click();
    const pop = page.locator('[data-contextflow="tip-explain"]');
    await pop.locator('#c').waitFor({ state: 'visible', timeout: 10000 });
    await sleep(500);
    const chipsVisible = await pop.locator('#quickChips').isVisible();
    const chipLabels = chipsVisible ? await pop.locator('.qchip').allInnerTexts() : [];
    const preBody = await pop.locator('#b').innerText();
    await page.screenshot({ path: join(SHOTS, `e2e-ask-${tag || key}-0-open.png`) });
    const t0 = Date.now();
    if (chip.startsWith('q:')) { await pop.locator('#q').fill(chip.slice(2)); await pop.locator('#go').click(); }
    else if (chipsVisible) await pop.locator(`.qchip[data-qchip="${chip}"]`).click();
    else throw new Error('chips not visible; body=' + preBody);
    let state = 'timeout', firstProgressMs = null, firstAnswerMs = null, progressSeen = new Set();
    for (let i = 0; i < 3000; i++) {
      await sleep(200);
      const s = await pop.evaluate(host => {
        const r = host.shadowRoot; const b = r.getElementById('b');
        return { again: getComputedStyle(r.getElementById('again')).display !== 'none', bad: b.classList.contains('bad') || !!b.querySelector('.bad'), cls: b.className, text: b.innerText.slice(0, 200), foot: r.getElementById('f').innerText.slice(0, 200) };
      });
      if (s.text) progressSeen.add((s.foot || s.text).slice(0, 60));
      if (firstProgressMs === null && s.text) firstProgressMs = Date.now() - t0;
      if (firstAnswerMs === null && s.text && !/prog/.test(s.cls)) firstAnswerMs = Date.now() - t0;
      if (s.bad || /失败|出错/.test(s.text.slice(0, 12))) { state = 'error'; break; }
      if (s.again) { state = 'done'; break; }
    }
    const ms = Date.now() - t0;
    const answer = await pop.locator('#b').innerText();
    const foot = await pop.locator('#f').innerText();
    await page.screenshot({ path: join(SHOTS, `e2e-ask-${tag || key}-1-done.png`) });
    const out = { step, tag, chip, sentence: key, chipLabels, state, ms, firstProgressMs, firstAnswerMs, foot, progress: [...progressSeen].slice(0, 12), answer, errors };
    writeFileSync(join(S, 'logs', `answer-${tag || key}-${Date.now()}.json`), JSON.stringify(out, null, 2));
    record(out);
  } else if (step === 'annotate') {
    const [key, text] = args;
    const page = await openDemo();
    await selectSentence(page, SENTENCES[key] || key);
    await page.locator('[data-contextflow="toolbar"] button[data-a="comment"]').click();
    await sleep(800);
    const editor = page.locator('[data-contextflow="tip-comment"] textarea').first();
    await editor.click(); await page.keyboard.type(text);
    await sleep(500);
    await page.keyboard.press('Escape');
    await sleep(1500);
    await page.screenshot({ path: join(SHOTS, `e2e-annotate-${key}.png`) });
    record({ step, key, text, errors });
  } else if (step === 'sync') {
    const [tag = ''] = args;
    const page = await openDemo();
    const panel = page.locator('[data-contextflow="panel"]');
    if (!await panel.locator('#wrap').isVisible()) await page.getByRole('button', { name: '展开 ContextFlow', exact: true }).click();
    await panel.locator('#sync').waitFor({ state: 'visible' });
    const t0 = Date.now();
    await panel.locator('#sync').click();
    let msg = '';
    for (let i = 0; i < 100; i++) { await sleep(300); msg = await panel.locator('#syncmsg').innerText(); if (msg) break; }
    await sleep(1000);
    msg = await panel.locator('#syncmsg').innerText();
    await page.screenshot({ path: join(SHOTS, `e2e-sync-${tag}.png`) });
    record({ step, tag, msg, ms: Date.now() - t0, errors });
  } else if (step === 'shot') {
    const [url, name] = args;
    const page = watch(await context.newPage());
    await page.goto(url.replace('EXT', `chrome-extension://${id}`));
    await sleep(2500);
    await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
    record({ step, url, name, errors });
  } else throw new Error('unknown step ' + step);
} catch (e) {
  record({ step, args, fatal: String(e.stack || e).slice(0, 1500), errors });
  process.exitCode = 1;
} finally {
  await context.close();
}
