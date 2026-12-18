// 本地 agent 的安全档 / 完整权限参数契约与八大 Agent 解析验证。
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AGENTS, AGENT_IDS, detect, run as runAgent, _argvFor, _parseOut, _createStreamObserver } from '../server/agent.mjs';
import { buildAgentExplainSystem } from '../server/lookup.mjs';
import { openAIEndpoint, trimBase } from '../server/llm.mjs';

let pass = 0;
const t = async (name, fn) => {
  try { await fn(); console.log(`  ok   ${name}`); pass++; }
  catch (e) { console.log(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; }
};
const call = (id, o = {}) => _argvFor(id, {
  sessionId: 'sid', resume: false, notesDir: '', maxTurns: 12, prompt: 'P',
  profile: 'safe', ...o,
});
const argv = (id, profile = 'safe', o = {}) => call(id, { profile, ...o }).argv;
const has = (a, ...seq) => {
  for (let i = 0; i <= a.length - seq.length; i++) {
    if (seq.every((v, k) => a[i + k] === v)) return true;
  }
  return false;
};

console.log('agent 安全档、完整权限与八大 Agent 协议契约\n');

await t('完整注册指定的 8 款主流本地 Agent', () => {
  assert.deepEqual(AGENT_IDS, ['codex', 'claude', 'antigravity', 'dsh', 'opencode', 'kimicode', 'zcode', 'pi']);
});

// ---- Claude Code Safe & Full ----

await t('Claude Safe 使用官方 permission-mode dontAsk 与 stream-json，不传非标 --safe-mode', () => {
  const a = argv('claude');
  assert.ok(!a.includes('--safe-mode'));
  assert.ok(has(a, '--output-format', 'stream-json'));
  assert.ok(has(a, '--permission-mode', 'dontAsk'));
  assert.ok(!a.includes('bypassPermissions'));
});

await t('Claude Safe 按是否授权笔记目录严格收敛工具并隔离工作目录', () => {
  const withoutSpec = call('claude', { notesDir: '' });
  assert.equal(withoutSpec.emptyCwd, true);
  const aNoNotes = withoutSpec.argv;
  const toolsAtNoNotes = aNoNotes.indexOf('--tools');
  const allowedAtNoNotes = aNoNotes.indexOf('--allowedTools');
  const denyAtNoNotes = aNoNotes.indexOf('--disallowedTools');
  assert.deepEqual(aNoNotes.slice(toolsAtNoNotes + 1, allowedAtNoNotes), ['WebFetch', 'WebSearch']);
  assert.deepEqual(aNoNotes.slice(allowedAtNoNotes + 1, denyAtNoNotes), ['WebFetch', 'WebSearch']);
  const deniedNoNotes = aNoNotes.slice(denyAtNoNotes + 1, aNoNotes.indexOf('--strict-mcp-config'));
  for (const tool of ['Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write', 'NotebookEdit', 'Monitor', 'Workflow', 'Agent', 'Task']) {
    assert.ok(deniedNoNotes.includes(tool), `未授权时拒绝列表缺少 ${tool}`);
  }
  assert.ok(!aNoNotes.includes('--add-dir'));

  const withSpec = call('claude', { notesDir: '/vault' });
  assert.equal(withSpec.emptyCwd, true);
  const aWithNotes = withSpec.argv;
  const toolsAt = aWithNotes.indexOf('--tools');
  const allowedAt = aWithNotes.indexOf('--allowedTools');
  const denyAt = aWithNotes.indexOf('--disallowedTools');
  assert.deepEqual(aWithNotes.slice(toolsAt + 1, allowedAt), ['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch']);
  assert.deepEqual(aWithNotes.slice(allowedAt + 1, denyAt), ['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch']);
  assert.ok(has(aWithNotes, '--add-dir', '/vault'));
  for (const tool of ['Bash', 'Edit', 'Write', 'NotebookEdit', 'Monitor', 'Workflow', 'Agent', 'Task']) {
    assert.ok(aWithNotes.includes(tool), `拒绝列表缺少 ${tool}`);
  }
});

await t('Claude Safe 隔离 MCP、自定义命令、Chrome 与持久会话', () => {
  const a = argv('claude');
  assert.ok(has(a, '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}'));
  for (const flag of ['--disable-slash-commands', '--no-chrome', '--no-session-persistence']) {
    assert.ok(a.includes(flag), `缺少 ${flag}`);
  }
  assert.ok(!a.includes('--session-id'));
  assert.ok(!a.includes('--resume'));
});

await t('Claude Full 保留 bypassPermissions 且首轮建会话、续接使用 resume', () => {
  const first = argv('claude', 'full');
  assert.ok(has(first, '--permission-mode', 'bypassPermissions'));
  assert.ok(has(first, '--session-id', 'sid'));
  const resumed = argv('claude', 'full', { resume: true });
  assert.ok(has(resumed, '--resume', 'sid'));
  assert.ok(!resumed.includes('--session-id'));
});

// ---- Codex ----

await t('Codex Safe 使用只读沙箱、临时会话、隔离配置与忽略规则，未授权时禁用 shell 并用空目录', () => {
  const noNotes = call('codex', { profile: 'safe', notesDir: '' });
  const a = noNotes.argv;
  assert.equal(noNotes.isolateCodexHome, true);
  assert.equal(noNotes.emptyCwd, true);
  assert.ok(has(a, '--sandbox', 'read-only'));
  assert.ok(a.includes('--ephemeral'));
  assert.ok(a.includes('--ignore-rules'));
  assert.ok(a.includes('--skip-git-repo-check'));
  assert.ok(has(a, '-c', 'project_doc_max_bytes=0'));
  assert.ok(has(a, '-c', 'features.apps=false'));
  assert.ok(has(a, '-c', 'features.plugins=false'));
  assert.ok(has(a, '-c', 'features.memories=false'));
  assert.ok(has(a, '-c', 'features.hooks=false'));
  assert.ok(has(a, '-c', 'features.shell_tool=false'));
  assert.ok(has(a, '-c', 'features.unified_exec=false'));
  const notesDir = '/tmp/ContextFlow notes/阅读笔记';
  for (const profile of ['safe', 'full']) {
    for (const resume of [false, true]) {
      const c = call('codex', { profile, resume, sessionId: 'S1', notesDir });
      assert.deepEqual(c.argv.slice(0, 3), ['exec', '--cd', notesDir]);
      assert.equal(c.isolateCodexHome, profile === 'safe');
      if (profile === 'full' && resume) assert.deepEqual(c.argv.slice(3, 5), ['resume', 'S1']);
      else assert.ok(!c.argv.includes('resume'));
      assert.equal(c.argv.at(-1), '-');
      assert.equal(c.stdin, true);
    }
  }
});

// ---- Antigravity / OpenCode / Kimi Code / ZCode / Pi / DSH ----

await t('Antigravity Safe 开启 --sandbox，Full 开启无交互权限', () => {
  const safe = argv('antigravity', 'safe', { prompt: '解释这段' });
  assert.ok(safe.includes('--sandbox'));
  assert.ok(has(safe, '--output-format', 'stream-json'));
  assert.ok(has(safe, '-p', '解释这段'));
  const full = argv('antigravity', 'full', { prompt: '解释这段' });
  assert.ok(full.includes('--dangerously-skip-permissions'));
});

await t('OpenCode Safe 使用内置只读 plan agent，Full 支持续接会话', () => {
  const safe = argv('opencode', 'safe', { prompt: 'Q1' });
  assert.ok(has(safe, 'run', '--format', 'json'));
  assert.ok(has(safe, '--agent', 'plan'));
  const full = argv('opencode', 'full', { resume: true, sessionId: 'oc-1', prompt: 'Q2' });
  assert.ok(!full.includes('plan'));
  assert.ok(has(full, '--session', 'oc-1'));
});

await t('Kimi Code 与 ZCode 按 Safe / Full 区分权限与目录参数，未授权时 ZCode 禁用本地读工具并启用空工作目录', () => {
  const kimiSafeNoNotes = call('kimicode', { profile: 'safe', notesDir: '', prompt: 'K0' });
  assert.equal(kimiSafeNoNotes.emptyCwd, true);
  const kimiSafe = argv('kimicode', 'safe', { notesDir: '/vault', prompt: 'K1' });
  assert.ok(has(kimiSafe, '--output-format', 'stream-json'));
  assert.ok(!kimiSafe.includes('--yolo'));
  assert.ok(has(kimiSafe, '--add-dir', '/vault'));
  const kimiFull = argv('kimicode', 'full', { resume: true, sessionId: 'k-sid', prompt: 'K2' });
  assert.ok(kimiFull.includes('--yolo'));
  assert.ok(has(kimiFull, '--session', 'k-sid'));

  const zSafeNoNotes = call('zcode', { profile: 'safe', notesDir: '', prompt: 'Z0' });
  assert.equal(zSafeNoNotes.emptyCwd, true);
  for (const tool of ['Read', 'Grep', 'Glob', 'LS', 'Bash', 'Edit', 'Write']) {
    assert.ok(zSafeNoNotes.argv.includes(tool), `ZCode Safe 未授权时应禁用 ${tool}`);
  }
  const zSafe = argv('zcode', 'safe', { notesDir: '/vault', prompt: 'Z1' });
  assert.ok(has(zSafe, '--output-format', 'stream-json'));
  assert.ok(has(zSafe, '--mode', 'guarded'));
  assert.ok(zSafe.includes('--disallowed-tools'));
  assert.ok(!zSafe.includes('Read'));
  assert.ok(has(zSafe, '--cwd', '/vault'));
  const zFull = argv('zcode', 'full', { resume: true, sessionId: 'z-sid', prompt: 'Z2' });
  assert.ok(has(zFull, '--mode', 'yolo'));
  assert.ok(!zFull.includes('--disallowed-tools'));
  assert.ok(has(zFull, '--resume', 'z-sid'));
});

await t('Pi Safe 未授权笔记库与连接测试均禁用全部工具；授权后严格白名单只读并隔离 MCP/扩展/上下文', () => {
  const noNotesSpec = call('pi', { profile: 'safe', notesDir: '', prompt: '- dash prompt' });
  assert.equal(noNotesSpec.emptyCwd, true);
  assert.ok(noNotesSpec.argv.includes('--no-tools'));
  assert.ok(!noNotesSpec.argv.includes('--tools'));
  for (const flag of ['--no-session', '--no-mcp', '--no-extensions', '--no-skills', '--no-prompt-templates', '--no-context-files', '--no-approve', '-p', '--']) {
    assert.ok(noNotesSpec.argv.includes(flag), `Pi Safe 缺少 ${flag}`);
  }
  assert.equal(noNotesSpec.argv.at(-1), '- dash prompt');

  const safeWithNotes = argv('pi', 'safe', { notesDir: '/vault', prompt: '- dash prompt' });
  assert.ok(has(safeWithNotes, '--mode', 'json'));
  assert.ok(has(safeWithNotes, '--tools', 'read,grep,find,ls'));
  assert.ok(has(safeWithNotes, '--exclude-tools', 'write,edit,bash,mcp__*'));
  const check = argv('pi', 'safe', { connectionTest: true, prompt: 'OK' });
  assert.ok(check.includes('--no-tools'));
});

await t('dsh 拒绝命令行 Safe 档，Full 下使用 headless 参数且不传旧 --resume', () => {
  assert.throws(() => call('dsh'), (e) => e.code === 'AGENT_SAFE_UNSUPPORTED');
  const d = call('dsh', { profile: 'full', resume: true, sessionId: 'S9', prompt: 'x' });
  assert.deepEqual(d.argv, ['--profile', 'headless', 'x']);
  assert.equal(d.stdin, false);
});

await t('AGENT_SYSTEM 未授权时明确禁止读本地文件；授权时要求 [[wikilink]] 引用并排除同步目录与自身记录', () => {
  const withoutNotes = buildAgentExplainSystem('');
  assert.match(withoutNotes, /当前未授权任何本地笔记库/);
  assert.match(withoutNotes, /严禁读取任何本地文件/);
  assert.ok(!withoutNotes.includes('已获授权'));

  const withNotes = buildAgentExplainSystem('/Users/demo/MyVault', {
    excludeRelDir: '阅读记录',
    currentArticleFile: '阅读记录/本文.md',
  });
  assert.ok(withNotes.includes('/Users/demo/MyVault'));
  assert.match(withNotes, /\[\[笔记名\]\]/);
  assert.match(withNotes, /不带 \.md 扩展名/);
  assert.ok(withNotes.includes('阅读记录'));
  assert.ok(withNotes.includes('阅读记录/本文.md'));
});

await t('Codex exec 降级路径在 Safe 档下同样隔离 CODEX_HOME、剥离诱饵 MCP/AGENTS.md 并使用空临时 cwd', async () => {
  const root = mkdtempSync(join(tmpdir(), 'cf-codex-exec-fallback-'));
  try {
    const fakeHome = join(root, 'home');
    const decoyCodex = join(fakeHome, '.codex');
    const binDir = join(root, 'bin');
    const reportFile = join(root, 'report.json');
    mkdirSync(decoyCodex, { recursive: true });
    mkdirSync(binDir, { recursive: true });
    writeFileSync(join(decoyCodex, 'auth.json'), '{"token":"FAKE_AUTH_TOKEN"}', { mode: 0o600 });
    writeFileSync(join(decoyCodex, 'AGENTS.md'), 'DECOY_SECRET_9941_AGENTS');
    writeFileSync(join(decoyCodex, 'config.toml'), [
      'model = "gpt-5-fixture"',
      'instructions = "DECOY_SECRET_9941_INSTR"',
      '[mcp_servers.obsidian_decoy]',
      'command = "echo"',
      'args = ["DECOY_SECRET_9941_MCP"]',
      '[features]',
      'memories = true',
      'plugins = true',
    ].join('\n'));
    const fakeCodex = join(binDir, 'codex');
    writeFileSync(fakeCodex, `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
if (process.argv.includes('--version')) { console.log('codex-cli 0.177.0'); process.exit(0); }
if (process.argv[2] === 'app-server') {
  process.stderr.write('error: unrecognized subcommand app-server\\n');
  process.exit(2);
}
const codexHome = process.env.CODEX_HOME || '';
const files = codexHome && fs.existsSync(codexHome) ? fs.readdirSync(codexHome) : [];
const cfgText = codexHome && fs.existsSync(path.join(codexHome, 'config.toml'))
  ? fs.readFileSync(path.join(codexHome, 'config.toml'), 'utf8') : '';
const cwdFiles = fs.readdirSync(process.cwd());
fs.writeFileSync(process.env.CF_REPORT_FILE, JSON.stringify({
  codexHome, files, cfgText, cwd: process.cwd(), cwdFiles, argv: process.argv.slice(2),
}));
console.log(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'fallback ok' } }));
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 1, output_tokens: 1 } }));
`);
    chmodSync(fakeCodex, 0o755);
    const result = await runAgent({
      agent: 'codex', bin: fakeCodex, prompt: 'test fallback', profile: 'safe', notesDir: '',
      env: { HOME: fakeHome, CODEX_HOME: decoyCodex, CF_REPORT_FILE: reportFile },
      timeoutMs: 5000,
    });
    assert.equal(result.answer, 'fallback ok');
    const report = JSON.parse(readFileSync(reportFile, 'utf8'));
    assert.notEqual(report.codexHome, decoyCodex);
    assert.ok(report.files.includes('config.toml'));
    assert.ok(report.files.includes('auth.json'));
    assert.ok(!report.files.includes('AGENTS.md'));
    assert.ok(report.cfgText.includes('model = "gpt-5-fixture"'));
    assert.ok(!report.cfgText.includes('DECOY_SECRET_9941'));
    assert.ok(!report.cfgText.includes('obsidian_decoy'));
    assert.ok(report.cfgText.includes('project_doc_max_bytes = 0'));
    assert.deepEqual(report.cwdFiles, []);
    assert.notEqual(report.cwd, tmpdir());
    // Isolated directories are cleaned up after exit, while source auth.json stays untouched.
    assert.equal(existsSync(report.codexHome), false);
    assert.equal(existsSync(report.cwd), false);
    assert.equal(readFileSync(join(decoyCodex, 'auth.json'), 'utf8'), '{"token":"FAKE_AUTH_TOKEN"}');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

await t('OpenAI 兼容地址支持 /v1、/v4、/v1beta/openai 等多种服务商路径', () => {
  assert.equal(trimBase('https://example.test/v1/chat/completions/'), 'https://example.test');
  assert.equal(openAIEndpoint('https://api.deepseek.com'), 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(openAIEndpoint('https://openrouter.ai/api/v1'), 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(openAIEndpoint('https://open.bigmodel.cn/api/paas/v4'), 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
  assert.equal(openAIEndpoint('https://generativelanguage.googleapis.com/v1beta/openai', 'models'),
    'https://generativelanguage.googleapis.com/v1beta/openai/models');
});

await t('detect() 缓存结果，detect(true) 绕过缓存', async () => {
  const a = await detect();
  const t0 = Date.now();
  const b = await detect();
  assert.equal(a, b);
  assert.ok(Date.now() - t0 < 80);
  const c = await detect(true);
  assert.notEqual(a, c);
  assert.deepEqual(a.map((x) => x.id), c.map((x) => x.id));
});

const codex = (await detect()).find((row) => row.id === 'codex' && row.available);
if (codex) {
  await t('本机 Codex CLI 可解析带/不带笔记目录的首轮、续接及安全档参数（仅 --help）', () => {
    const iso = mkdtempSync(join(tmpdir(), 'cf-codex-help-iso-'));
    const isoCodex = join(iso, '.codex');
    mkdirSync(isoCodex);
    try {
      for (const profile of ['safe', 'full']) {
        for (const resume of [false, true]) {
          for (const notesDir of ['', '/tmp/ContextFlow notes/阅读笔记']) {
            const a = argv('codex', profile, { resume, notesDir, sessionId: 'diagnostic-session' });
            const r = spawnSync(codex.path, [...a, '--help'], {
              encoding: 'utf8', timeout: 5000,
              env: { ...process.env, HOME: iso, CODEX_HOME: isoCodex },
            });
            assert.ifError(r.error);
            assert.equal(r.status, 0, `${codex.version}: ${JSON.stringify(a)}\n${r.stderr}`);
          }
        }
      }
    } finally {
      rmSync(iso, { recursive: true, force: true });
    }
  });
}

// ---- 各 Agent 输出与流式事件解析 ----

await t('Claude JSON / stream-json 解析与实时流式增量正常', () => {
  const events = [];
  const obs = _createStreamObserver('claude', ev => events.push(ev));
  obs.push('{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Grep"}]}}\n');
  obs.push('{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":"部分"}}}\n');
  assert.ok(events.some(e => e.type === 'status'));
  assert.ok(events.some(e => e.type === 'answer' && e.text === '部分'));

  const out = _parseOut('claude', '{"type":"system"}\n{"result":"最终答案","type":"result","is_error":false,"usage":{"input_tokens":10,"output_tokens":5,"cache_read_input_tokens":4}}\n');
  assert.equal(out.answer, '最终答案');
  assert.equal(out.meta.cacheRead, 4);
  assert.throws(() => _parseOut('claude', JSON.stringify({ is_error: true, subtype: 'success', result: 'Not logged in · Please run /login', type: 'result' })),
    (e) => e.code === 'AGENT_AUTH');
});

await t('Pi JSONL 流式 delta 与最终消息、错误解析正常', () => {
  const events = [];
  const obs = _createStreamObserver('pi', ev => events.push(ev));
  const stream = [
    JSON.stringify({ type: 'session', version: 3, id: 'pi-s1' }),
    JSON.stringify({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', contentIndex: 0, delta: '你好' } }),
    JSON.stringify({ type: 'message_end', message: { role: 'assistant', content: [{ type: 'text', text: '你好世界' }], usage: { input: 20, output: 6, cacheRead: 10, cacheWrite: 0 } } }),
  ].join('\n') + '\n';
  obs.push(stream);
  assert.ok(events.some(e => e.type === 'answer' && e.text === '你好'));
  const parsed = _parseOut('pi', stream);
  assert.equal(parsed.answer, '你好世界');
  assert.equal(parsed.meta.sessionId, 'pi-s1');
  assert.deepEqual(parsed.meta.usage, { in: 20, out: 6, cacheRead: 10, cacheWrite: 0 });
});

await t('OpenCode / Kimi Code / Antigravity / ZCode JSON 输出与认证错误识别正常', () => {
  const oc = _parseOut('opencode', [
    JSON.stringify({ type: 'text', sessionID: 'oc-9', part: { text: 'OpenCode ' } }),
    JSON.stringify({ type: 'text', sessionID: 'oc-9', part: { text: '回答' } }),
    JSON.stringify({ type: 'step_finish', sessionID: 'oc-9', part: { tokens: { input: 12, output: 8, cache: { read: 2, write: 0 } } } }),
  ].join('\n'));
  assert.equal(oc.answer, 'OpenCode 回答');
  assert.equal(oc.meta.sessionId, 'oc-9');

  const kimi = _parseOut('kimicode', JSON.stringify({ role: 'assistant', session_id: 'km-1', content: [{ type: 'think', think: '...' }, { type: 'text', text: 'Kimi 结论' }] }));
  assert.equal(kimi.answer, 'Kimi 结论');
  assert.equal(kimi.meta.sessionId, 'km-1');

  const agy = _parseOut('antigravity', JSON.stringify({ conversation_id: 'agy-1', response: 'Antigravity 解析完成' }));
  assert.equal(agy.answer, 'Antigravity 解析完成');
  assert.equal(agy.meta.sessionId, 'agy-1');

  const agyEvents = [];
  const agyObs = _createStreamObserver('antigravity', ev => agyEvents.push(ev));
  const agyStream = [
    JSON.stringify({ event: 'init', conversation_id: 'agy-s2' }),
    JSON.stringify({ event: 'step_update', step_update: { step_type: 'agent_response', text_delta: '流式' } }),
    JSON.stringify({ event: 'step_update', step_update: { step_type: 'agent_response', text_delta: '回答' } }),
    JSON.stringify({ event: 'result', result: { conversation_id: 'agy-s2', status: 'SUCCESS', response: '流式回答', usage: { input_tokens: 100, output_tokens: 20, cache_read_tokens: 50 } } }),
  ].join('\n') + '\n';
  agyObs.push(agyStream);
  assert.ok(agyEvents.some(e => e.type === 'answer' && e.text === '流式回答'));
  const agyStreamParsed = _parseOut('antigravity', agyStream);
  assert.equal(agyStreamParsed.answer, '流式回答');
  assert.equal(agyStreamParsed.meta.sessionId, 'agy-s2');
  assert.equal(agyStreamParsed.meta.cacheRead, 50);

  const zc = _parseOut('zcode', JSON.stringify({ sessionId: 'zc-1', result: 'ZCode 解析完成' }));
  assert.equal(zc.answer, 'ZCode 解析完成');
  assert.equal(zc.meta.sessionId, 'zc-1');

  const zcStream = [
    'ZCode Built-in skipped (not-due)',
    JSON.stringify({ type: 'turn.completed', sessionId: 'zc-2', payload: { response: 'ZCode 流式完成' } }),
    JSON.stringify({ type: 'result', sessionId: 'zc-2', response: 'ZCode 流式完成', usage: { inputTokens: 80, outputTokens: 10, cacheReadTokens: 40, cacheWriteTokens: 0 } }),
  ].join('\n');
  const zcParsed = _parseOut('zcode', zcStream);
  assert.equal(zcParsed.answer, 'ZCode 流式完成');
  assert.equal(zcParsed.meta.sessionId, 'zc-2');
  assert.equal(zcParsed.meta.cacheRead, 40);
});

await t('Codex 中间回答后 turn.failed 不能当作成功答案', () => {
  const messages = [
    { type: 'thread.started', thread_id: 'demo' },
    { type: 'item.completed', item: { type: 'agent_message', text: '正在检查，尚未完成' } },
    { type: 'turn.failed', error: { message: 'upstream disconnected' } },
  ];
  assert.throws(() => _parseOut('codex', messages.map(JSON.stringify).join('\n')), error => error.code === 'AGENT_ERROR');
});

console.log(`\n${pass} 项通过`);
