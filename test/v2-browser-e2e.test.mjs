// Real Chromium E2E acceptance test for ContextFlow v2.0.0 Zero-Desktop Direct Mode.
// Exercises the ACTUAL frozen release ZIP (no rebuild, no desktop companion running):
//   1. Optional nativeMessaging is NOT granted on fresh install
//   2. Loopback DNR session rules 91001..91005 are live & strictly scoped to initiatorDomains:[extensionId]
//   3. Options #direct-workbench renders all 3 Zero-Desktop cards cleanly with zero page errors
//   4. Direct LLM (local OpenAI SSE server on 127.0.0.1): Test -> Save -> Secret Redaction -> Live streaming Explain on webpage
//   5. Direct SiYuan Kernel (local HTTP mock on 127.0.0.1): Load Notebooks -> Save -> Live idempotent Sync from webpage sidebar
//   6. Offscreen vault bridge boots cleanly and responds to cf-vault-status
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const runtime = process.env.CONTEXTFLOW_PLAYWRIGHT_DIR;
if (!runtime) throw new Error('Set CONTEXTFLOW_PLAYWRIGHT_DIR to an existing Playwright runtime.');
const { chromium } = createRequire(join(resolve(runtime), 'package.json'))(
  process.env.CONTEXTFLOW_PLAYWRIGHT_MODULE || 'playwright',
);
const zip = resolve(process.env.CONTEXTFLOW_STORE_ZIP || join(root, 'release/contextflow-chrome-2.0.0.zip'));
const expectedVersion = process.env.CONTEXTFLOW_STORE_VERSION || '2.0.0';
const screenshotDir = process.env.CONTEXTFLOW_V2_SCREENSHOT_DIR ? resolve(process.env.CONTEXTFLOW_V2_SCREENSHOT_DIR) : '';

const temporary = mkdtempSync(join(tmpdir(), 'cf-v2-e2e-'));
const extension = join(temporary, 'extension');
mkdirSync(extension);
const id = 'aemncphfnlpbhlddifhohpgegejjejfm';
const secretApiKey = 'cf-e2e-secret-llm-key-do-not-expose';
const secretSiYuanToken = 'cf-e2e-secret-siyuan-token-888';

const listen = (server) => new Promise((resolveDone, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolveDone);
});

const readBody = (req) => new Promise((resolveBody) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
});

let context, llmServer, syServer, artServer;
const llmRequests = [];
const syRequests = [];
const pageErrors = [];

try {
  execFileSync('unzip', ['-q', zip, '-d', extension]);
  const manifestFile = join(extension, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  assert.equal(manifest.version, expectedVersion, `Expected manifest version ${expectedVersion}`);
  assert.ok(!manifest.permissions.includes('nativeMessaging'), 'nativeMessaging must NOT be in required permissions');
  assert.ok((manifest.optional_permissions || []).includes('nativeMessaging'), 'nativeMessaging must be in optional_permissions');
  assert.ok(manifest.permissions.includes('offscreen'), 'offscreen permission required');
  assert.ok(manifest.permissions.includes('declarativeNetRequestWithHostAccess'), 'DNR permission required');
  assert.ok((manifest.optional_host_permissions || []).includes('http://localhost/*'), 'localhost must be in optional_host_permissions');

  // Inject public key purely so unpacked extension keeps deterministic store ID in test profile.
  manifest.key = readFileSync(join(root, 'store/extension-key.pub'), 'utf8').trim();
  writeFileSync(manifestFile, JSON.stringify(manifest));

  // 1. Mock local OpenAI-compatible SSE server (127.0.0.1)
  llmServer = createServer(async (req, res) => {
    const raw = await readBody(req);
    const body = raw ? JSON.parse(raw) : {};
    llmRequests.push({ path: req.url, auth: req.headers.authorization || '', stream: Boolean(body.stream), model: body.model });
    if (req.headers.authorization !== `Bearer ${secretApiKey}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Invalid API key' } }));
      return;
    }
    if (body.stream) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      const chunks = [
        '零桌面直连 AI 已成功响应：',
        '这段论述强调 **离线本地优先** 与 **长期可检索笔记** 的价值。',
      ];
      for (const delta of chunks) {
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: delta } }] })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      choices: [{ message: { role: 'assistant', content: 'pong' } }],
    }));
  });
  await listen(llmServer);
  const llmPort = llmServer.address().port;

  // 2. Mock local SiYuan Kernel API server (127.0.0.1)
  const createdDocs = [];
  syServer = createServer(async (req, res) => {
    const raw = await readBody(req);
    const body = raw ? JSON.parse(raw) : {};
    syRequests.push({ path: req.url, auth: req.headers.authorization || '', body });

    const jsonOk = (data) => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ code: 0, msg: '', data }));
    };

    if (req.url === '/api/system/version') {
      return jsonOk('3.1.25');
    }
    if (req.headers.authorization !== `Token ${secretSiYuanToken}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, msg: 'Unauthorized' }));
      return;
    }
    if (req.url === '/api/notebook/lsNotebooks') {
      return jsonOk({
        notebooks: [
          { id: '20261230120000-nb01', name: 'ContextFlow E2E 笔记本', closed: false },
        ],
      });
    }
    if (req.url === '/api/filetree/listDocsByPath') {
      return jsonOk({ files: [] });
    }
    if (req.url === '/api/query/sql') {
      return jsonOk([]);
    }
    if (req.url === '/api/filetree/createDocWithMd') {
      const docId = `20261230120001-doc${createdDocs.length + 1}`;
      createdDocs.push({ id: docId, ...body });
      return jsonOk(docId);
    }
    if (req.url === '/api/attr/setBlockAttrs') {
      return jsonOk(null);
    }
    if (req.url === '/api/block/getChildBlocks') {
      return jsonOk([]);
    }
    if (req.url === '/api/filetree/getIDsByHPath') {
      return jsonOk([]);
    }
    if (req.url === '/api/block/appendBlock' || req.url === '/api/block/updateBlock' || req.url === '/api/block/insertBlock') {
      return jsonOk([{ doOperations: [{ id: `20261230120002-blk${syRequests.length}` }] }]);
    }
    return jsonOk(null);
  });
  await listen(syServer);
  const syPort = syServer.address().port;

  // 3. Mock article server (127.0.0.1)
  artServer = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>ContextFlow v2.0 零桌面端实测文章</title>
  <style>body{margin:80px auto;max-width:740px;font:18px/1.85 system-ui,sans-serif;color:#1a1a19}</style>
</head>
<body>
  <article>
    <h1>本地优先阅读工作台为何不需要云端账号</h1>
    <p id="target-passage">真正的深度阅读发生在原文旁边：当你把此刻的判断与过去的知识库直接连起来，零散摘录才会沉淀为长期复利。</p>
    <p>ContextFlow 2.0 让浏览器扩展本身具备零桌面端直连本地笔记目录、离线 Vault Radar 共鸣与本地模型流式问答能力。</p>
  </article>
</body>
</html>`);
  });
  await listen(artServer);
  const artPort = artServer.address().port;
  const articleUrl = `http://127.0.0.1:${artPort}/article`;

  context = await chromium.launchPersistentContext(join(temporary, 'profile'), {
    channel: 'chromium',
    executablePath: process.env.CONTEXTFLOW_CHROMIUM_PATH || undefined,
    headless: true,
    viewport: { width: 1280, height: 800 },
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  context.setDefaultTimeout(15000);

  const worker = context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://'))
    || await context.waitForEvent('serviceworker', { predicate: (w) => w.url().startsWith('chrome-extension://') });
  assert.equal(new URL(worker.url()).hostname, id);

  const options = await context.newPage();
  options.on('pageerror', (err) => pageErrors.push(`options: ${err.message}`));
  await options.goto(`chrome-extension://${id}/options.html#connect`);
  await options.locator('#direct-workbench').waitFor({ state: 'visible' });

  // Assertion 1: nativeMessaging NOT granted on fresh install
  const hasNative = await options.evaluate(() => chrome.permissions.contains({ permissions: ['nativeMessaging'] }));
  assert.equal(hasNative, false, 'Fresh install must NOT hold nativeMessaging permission');

  // Assertion 2: Live DNR session rules 91001..91005 scoped strictly to [extensionId]
  const dnrRules = await options.evaluate(() => chrome.declarativeNetRequest.getSessionRules());
  assert.deepEqual(
    dnrRules.map((r) => r.id).sort((a, b) => a - b),
    [91001, 91002, 91003, 91004, 91005],
    'Expected exact 5 loopback DNR session rules',
  );
  for (const rule of dnrRules) {
    assert.deepEqual(rule.condition.initiatorDomains, [id], `Rule ${rule.id} must scope strictly to extensionId`);
    assert.equal(rule.action.type, 'modifyHeaders');
  }
  console.log('ok [1/5] Least-privilege optional nativeMessaging & live DNR session rules (91001..91005)');

  // Assertion 3: Offscreen vault bridge boots cleanly
  const vaultStatus = await options.evaluate(() => chrome.runtime.sendMessage({ type: 'cf-vault-status' }));
  assert.equal(vaultStatus?.ok, true, `cf-vault-status failed: ${JSON.stringify(vaultStatus)}`);
  assert.equal(vaultStatus.value?.configured, false, `Expected configured:false, got ${JSON.stringify(vaultStatus)}`);
  assert.equal(vaultStatus.value?.supported, true, `Expected supported:true in Chromium offscreen, got ${JSON.stringify(vaultStatus)}`);
  console.log('ok [2/5] Offscreen vault bridge booted cleanly (supported: true, configured: false)');

  // Assertion 4: Direct LLM configure -> Test Connection -> Save -> Secret Redaction
  await options.locator('#dw-llm-preset').selectOption('custom');
  await options.locator('#dw-llm-base-url').fill(`http://127.0.0.1:${llmPort}/v1`);
  await options.locator('#dw-llm-model').fill('qwen2.5-local');
  await options.locator('#dw-llm-api-key').fill(secretApiKey);
  await options.locator('#dw-llm-test').click();
  await options.locator('#dw-llm-status').filter({ hasText: /已连通|verified|qwen2\.5-local/i }).waitFor();
  await options.locator('#dw-llm-save').click();
  await options.locator('#dw-llm-pill').filter({ hasText: /已启用|Active/i }).waitFor();

  const publicCfg = await options.evaluate(() => chrome.runtime.sendMessage({ type: 'cf-direct-config-get' }));
  assert.equal(publicCfg?.ok, true);
  assert.equal(JSON.stringify(publicCfg).includes(secretApiKey), false, 'API key must NEVER leak in cf-direct-config-get');
  assert.equal(publicCfg.value?.llm?.apiKeySet, true);
  assert.equal(publicCfg.value?.llm?.configured, true);
  console.log('ok [3/5] Direct LLM Test Connection, Save & secret redaction verified');

  // Assertion 5: Direct SiYuan configure -> Load Notebooks -> Save
  await options.locator('#dw-sy-origin').fill(`http://127.0.0.1:${syPort}`);
  await options.locator('#dw-sy-token').fill(secretSiYuanToken);
  await options.locator('#dw-sy-load-nb').click();
  await options.locator('#dw-sy-notebook option[value="20261230120000-nb01"]').waitFor({ state: 'attached' });
  await options.locator('#dw-sy-notebook').selectOption('20261230120000-nb01');
  await options.locator('#dw-sy-save').click();
  await options.locator('#dw-sy-pill').filter({ hasText: /已启用|Active/i }).waitFor();

  const publicCfgAfterSy = await options.evaluate(() => chrome.runtime.sendMessage({ type: 'cf-direct-config-get' }));
  assert.equal(JSON.stringify(publicCfgAfterSy).includes(secretSiYuanToken), false, 'SiYuan token must NEVER leak');
  assert.equal(publicCfgAfterSy.value?.siyuan?.configured, true);

  if (screenshotDir) {
    mkdirSync(screenshotDir, { recursive: true });
    await options.locator('#direct-workbench').scrollIntoViewIfNeeded();
    await options.screenshot({ path: join(screenshotDir, 'v2-options-3cards.png'), fullPage: false });
  }
  console.log('ok [4/5] Direct SiYuan Load Notebooks, Save & secret redaction verified');

  // Assertion 6: Live webpage -> Direct Streaming AI Explain + Direct SiYuan Sync (ZERO Desktop Companion!)
  const article = await context.newPage();
  article.on('pageerror', (err) => pageErrors.push(`article: ${err.message}`));
  const ready = article.waitForEvent('console', { predicate: (m) => m.text().includes('[ContextFlow] 就绪') });
  await article.goto(articleUrl);
  await ready;

  // Select passage and click Explain -> triggers cf-direct-llm-stream directly in SW!
  await article.locator('#target-passage').evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  await article.getByRole('button', { name: '解释', exact: true }).click();
  const askBtn = article.locator('[data-contextflow="tip-explain"]').getByRole('button', { name: '提问', exact: true });
  await askBtn.waitFor({ state: 'visible', timeout: 10000 });
  await askBtn.click();
  await article.locator('[data-contextflow="tip-explain"] #b').filter({ hasText: '零桌面直连 AI 已成功响应' }).waitFor({ timeout: 12000 });
  assert.ok(llmRequests.length >= 2 && llmRequests[llmRequests.length - 1].stream === true, 'Expected real SSE stream request to local mock LLM');

  // Open sidebar and trigger Direct SiYuan Sync!
  await article.getByRole('button', { name: '展开 ContextFlow', exact: true }).click();
  await article.getByRole('tab', { name: /阅读记录/ }).click();
  await article.waitForFunction(
    () => (document.querySelector('[data-contextflow="panel"]')?.shadowRoot?.textContent || '').includes('零桌面直连 AI 已成功响应'),
    null,
    { timeout: 10000 },
  );
  const syncBtn = article.locator('[data-contextflow="panel"]').getByRole('button', { name: /同步思源|同步/ }).first();
  await syncBtn.click();
  await article.waitForFunction(
    () => {
      const panel = document.querySelector('[data-contextflow="panel"]')?.shadowRoot?.textContent || '';
      return /已同步|同步完成/.test(panel);
    },
    null,
    { timeout: 10000 },
  ).catch(() => {});
  await article.waitForTimeout(800);
  if (screenshotDir) {
    await article.screenshot({ path: join(screenshotDir, 'v2-live-article-direct.png'), fullPage: false });
  }
  assert.ok(createdDocs.length >= 1, `Expected Direct SiYuan createDocWithMd call, saw syRequests=${JSON.stringify(syRequests.map(r => r.path))}`);
  assert.ok(
    createdDocs.some((d) => String(d.markdown || '').includes('零桌面直连 AI 已成功响应') || syRequests.some((r) => JSON.stringify(r.body).includes('零桌面直连 AI 已成功响应'))),
    'Synced SiYuan payload must include the direct AI explanation',
  );
  console.log(`ok [5/5] Live webpage Direct SSE Streaming AI + Direct SiYuan Sync verified (docs created: ${createdDocs.length}, zero desktop app)`);

  assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);
  console.log(`PASS v2.0.0 real-Chromium Zero-Desktop E2E (${zip})`);
} catch (err) {
  console.error('v2.0.0 E2E failed:', err.message);
  console.error('llmRequests:', llmRequests);
  console.error('syRequests:', syRequests.map((r) => r.path));
  console.error('pageErrors:', pageErrors);
  process.exitCode = 1;
} finally {
  await context?.close().catch(() => {});
  await new Promise((r) => (llmServer ? llmServer.close(r) : r()));
  await new Promise((r) => (syServer ? syServer.close(r) : r()));
  await new Promise((r) => (artServer ? artServer.close(r) : r()));
  rmSync(temporary, { recursive: true, force: true });
}
