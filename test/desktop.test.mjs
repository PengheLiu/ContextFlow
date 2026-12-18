import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { desktopPaths, nativeManifest, chromeHostFile, browserHostTargets } from '../desktop/platform.mjs';
import { validateRequest, encodeNative, decodeNative } from '../desktop/protocol.mjs';
import { diagnosticReport, resolveBuildId } from '../desktop/diagnostics.mjs';

test('macOS and Windows own independent platform locations but retain existing data', () => {
  const mac = desktopPaths({ platform: 'darwin', home: '/Users/test', env: {} });
  assert.equal(mac.data, '/Users/test/.contextflow');
  const win = desktopPaths({ platform: 'win32', home: 'C:\\Users\\中文', env: { LOCALAPPDATA: 'D:\\Local' } });
  assert.equal(win.data, 'C:\\Users\\中文\\.contextflow'); assert.equal(win.state, 'D:\\Local\\ContextFlow');
  assert.match(chromeHostFile({ platform: 'win32', resources: 'C:\\ContextFlow\\resources' }), /native-messaging\.json$/);
  const macTargets = browserHostTargets({
    platform: 'darwin',
    home: '/Users/test',
    exists: p => p.includes('Tabbit Browser') || p.includes('Arc'),
  });
  assert.ok(macTargets.files.some(f => f.includes('Google/Chrome/NativeMessagingHosts/')));
  assert.ok(macTargets.files.some(f => f.includes('Tabbit Browser/NativeMessagingHosts/')));
  assert.ok(macTargets.files.some(f => f.includes('Arc/User Data/NativeMessagingHosts/')));
  const winTargets = browserHostTargets({ platform: 'win32', resources: 'C:\\ContextFlow\\resources' });
  assert.ok(winTargets.registryKeys.some(k => k.includes('Microsoft\\Edge')));
  assert.ok(winTargets.registryKeys.some(k => k.includes('Tabbit Browser')));
});
test('Production native manifest allowlists the store extension only', () => {
  const manifest = nativeManifest('/Applications/ContextFlow.app/Contents/MacOS/ContextFlow');
  assert.deepEqual(manifest.allowed_origins, ['chrome-extension://aemncphfnlpbhlddifhohpgegejjejfm/']);
  assert.equal(nativeManifest('/dev', { development: true }).allowed_origins.length, 2);
});
test('Desktop IPC service proxy rejects arbitrary URLs, methods and traversal', () => {
  assert.equal(validateRequest('/agents/detect?fresh=1').method, 'GET');
  assert.equal(validateRequest('/llm/test', { method: 'POST', body: '{}' }).body, '{}');
  for (const path of ['https://evil.test/config', '//evil.test/health', '/config/../health', '/jobs/%2e%2e', '/health#x', '/events']) assert.throws(() => validateRequest(path));
  assert.throws(() => validateRequest('/config', { method: 'PATCH' }));
  assert.throws(() => validateRequest('/config', { method: 'POST', body: {} }));
});
test('Native protocol handles fragmented UTF-8 messages and bounds memory', () => {
  const data = encodeNative({ label: 'Chrome · 阅读' });
  assert.equal(decodeNative(data.subarray(0, 2)), null);
  assert.equal(decodeNative(data.subarray(0, 5)), null);
  assert.equal(decodeNative(data).value.label, 'Chrome · 阅读');
  const invalid = Buffer.alloc(4); invalid.writeUInt32LE(2 ** 30); assert.throws(() => decodeNative(invalid), /过大/);
});
test('Diagnostic export allowlists data rather than deleting a few known secrets', () => {
  const secret = 'PRIVATE_URL_PATH_API_KEY';
  const report = diagnosticReport({ version: '1.0.0', buildId: secret, dataDir: secret, pairings: [{ label: secret, token: secret }],
    service: { state: secret, message: secret, health: { serviceVersion: secret, stats: { total: 3, url: secret }, jobs: { running: 1, label: secret } } } });
  assert.ok(!JSON.stringify(report).includes(secret)); assert.equal(report.records.total, 3); assert.equal(report.tasks.running, 1);
  assert.equal(report.buildId, 'unknown');
  assert.equal(diagnosticReport({ version: '1.2.0', buildId: 'ABE150D' }).buildId, 'abe150d');
  const gitRoot = mkdtempSync(join(tmpdir(), 'cf-build-id-'));
  try {
    mkdirSync(join(gitRoot, 'refs/heads'), { recursive: true });
    writeFileSync(join(gitRoot, 'HEAD'), 'ref: refs/heads/main\n');
    writeFileSync(join(gitRoot, 'refs/heads/main'), 'abe150d1234567890abcdef1234567890abcdef1\n');
    assert.equal(resolveBuildId({ gitDir: gitRoot, fallbackHash: 'ffffffffffffffff' }), 'abe150d');
    assert.equal(resolveBuildId({ buildMeta: { gitCommit: '1234567890abcdef' }, gitDir: gitRoot }), '1234567');
    assert.equal(resolveBuildId({ fallbackHash: 'deadbeef001122334455' }), 'deadbeef');
  } finally { rmSync(gitRoot, { recursive: true, force: true }); }
});
test('Desktop ships a sandboxed local UI with narrow preload and accessible states', () => {
  const html = readFileSync(new URL('../desktop/ui/index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html), document = dom.window.document;
  assert.match(document.querySelector('[http-equiv="Content-Security-Policy"]').content, /connect-src 'none'/);
  assert.equal(document.querySelectorAll('#sidebar-workspace nav [data-page]').length, 1);
  assert.ok(document.querySelector('#open-settings'));
  assert.equal(document.querySelectorAll('#sidebar-settings nav [data-page]').length, 6);
  assert.equal(document.querySelector('#toast').getAttribute('aria-live'), 'polite');
  const preload = readFileSync(new URL('../desktop/preload.cjs', import.meta.url), 'utf8');
  assert.ok(!preload.includes('send:')); assert.ok(!preload.includes('token:'));
  const main = readFileSync(new URL('../desktop/main.mjs', import.meta.url), 'utf8');
  assert.match(main, /sandbox: true/); assert.match(main, /contextIsolation: true/); assert.match(main, /nodeIntegration: false/);
  dom.window.close();
});
