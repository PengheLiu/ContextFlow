import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LLM_PRESETS,
  getDirectConfig,
  getDirectConfigPublic,
  saveDirectConfig,
  hostPatternForBaseUrl,
  hasHostPermission,
  ensureHostPermission,
  resolveExecutionMode,
} from '../src/ext/direct-config.js';
import {
  detectLocalLlm,
  buildPromptMessages,
  streamDirectLlm,
  testDirectLlmConnection,
  resolveOpenAIChatUrl,
  resolveAnthropicMessagesUrl,
  sanitizeErrorMessage,
} from '../src/ext/direct-llm.js';
import { createDirectRouter, DIRECT_STREAM_PORT_NAME } from '../src/ext/direct-router.js';

function createFakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    async get(keys) {
      if (typeof keys === 'string') return { [keys]: data[keys] };
      if (Array.isArray(keys)) {
        return Object.fromEntries(keys.map((k) => [k, data[k]]));
      }
      return { ...data };
    },
    async set(obj) {
      Object.assign(data, obj);
    },
    async remove(key) {
      delete data[key];
    },
    _dump: () => data,
  };
}

function createFakeChrome({ storage = createFakeStorage(), grantedOrigins = [], requestGrants = true } = {}) {
  const granted = new Set(grantedOrigins);
  const permissionCalls = [];
  const dnrCalls = [];
  return {
    runtime: {
      id: 'abcdefghijklmnopabcdefghijklmnop',
      getURL: (p) => `chrome-extension://abcdefghijklmnopabcdefghijklmnop/${p}`,
    },
    storage: { local: storage },
    permissions: {
      async contains({ origins }) {
        permissionCalls.push({ op: 'contains', origins });
        return origins.every((o) => granted.has(o));
      },
      async request({ origins }) {
        permissionCalls.push({ op: 'request', origins });
        if (requestGrants) origins.forEach((o) => granted.add(o));
        return requestGrants;
      },
    },
    declarativeNetRequest: {
      async updateSessionRules(opts) {
        dnrCalls.push(opts);
      },
    },
    _permissionCalls: permissionCalls,
    _dnrCalls: dnrCalls,
  };
}

function sseResponse(chunks, { status = 200, headers = { 'content-type': 'text/event-stream; charset=utf-8' } } = {}) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
      }
      controller.close();
    },
  });
  return new Response(stream, { status, headers });
}

function createMockPort({ name = DIRECT_STREAM_PORT_NAME, sender } = {}) {
  const msgListeners = [];
  const disconnectListeners = [];
  const posted = [];
  let disconnected = false;
  return {
    name,
    sender,
    posted,
    get disconnected() { return disconnected; },
    onMessage: { addListener: (fn) => msgListeners.push(fn) },
    onDisconnect: { addListener: (fn) => disconnectListeners.push(fn) },
    postMessage(payload) {
      if (disconnected) throw new Error('Port already disconnected');
      posted.push(payload);
    },
    disconnect() {
      if (disconnected) return;
      disconnected = true;
    },
    emitMessage(msg) {
      for (const fn of msgListeners) fn(msg);
    },
    emitDisconnect() {
      disconnected = true;
      for (const fn of disconnectListeners) fn();
    },
  };
}

describe('direct-config: storage, secrets, and host permission patterns', () => {
  it('reuses shared LLM_PRESETS and never exposes plaintext secrets in public config', async () => {
    assert.ok(Array.isArray(LLM_PRESETS) && LLM_PRESETS.some((p) => p.id === 'deepseek'));
    const storage = createFakeStorage();
    const secretKey = 'sk-super-secret-deepseek-key-987654321';
    const secretToken = 'siyuan-secret-token-abcdef123456';

    const savedPublic = await saveDirectConfig(storage, {
      mode: 'direct',
      llm: {
        preset: 'deepseek',
        apiKey: secretKey,
        model: 'deepseek-chat',
        enabled: true,
      },
      siyuan: {
        origin: 'http://127.0.0.1:6806',
        token: secretToken,
        notebookId: 'nb-001',
        docPathPrefix: '/ContextFlow',
        enabled: true,
      },
    });

    const pub = await getDirectConfigPublic(storage);
    for (const view of [savedPublic, pub]) {
      const json = JSON.stringify(view);
      assert.ok(!json.includes(secretKey), 'apiKey leaked in public view');
      assert.ok(!json.includes(secretToken), 'siyuan token leaked in public view');
      assert.equal('apiKey' in view.llm, false);
      assert.equal('token' in view.siyuan, false);
      assert.equal(view.llm.apiKeySet, true);
      assert.equal(view.llm.baseUrl, 'https://api.deepseek.com');
      assert.equal(view.llm.provider, 'openai');
      assert.equal(view.llm.configured, true);
      assert.equal(view.siyuan.tokenSet, true);
      assert.equal(view.siyuan.configured, true);
    }

    // Internal config still retains secrets for SW requests.
    const full = await getDirectConfig(storage);
    assert.equal(full.llm.apiKey, secretKey);
    assert.equal(full.siyuan.token, secretToken);
  });

  it('preserves existing secrets on blank patch and clears only with explicit clear flags', async () => {
    const storage = createFakeStorage();
    await saveDirectConfig(storage, {
      llm: { preset: 'openai', apiKey: 'sk-keep-me-123456', model: 'gpt-4.1-mini', enabled: true },
      siyuan: { token: 'sy-keep-token-999', notebookId: 'nb1', enabled: true },
    });

    // Blank apiKey & token must preserve stored secrets.
    await saveDirectConfig(storage, {
      llm: { model: 'gpt-4.1', apiKey: '   ' },
      siyuan: { docPathPrefix: '/ReadingNotes', token: '' },
    });
    let full = await getDirectConfig(storage);
    assert.equal(full.llm.apiKey, 'sk-keep-me-123456');
    assert.equal(full.llm.model, 'gpt-4.1');
    assert.equal(full.siyuan.token, 'sy-keep-token-999');
    assert.equal(full.siyuan.docPathPrefix, '/ReadingNotes');

    // Explicit clear flags remove secrets.
    const afterClear = await saveDirectConfig(storage, {
      llm: { clearApiKey: true },
      siyuan: { clearToken: true },
    });
    assert.equal(afterClear.llm.apiKeySet, false);
    assert.equal(afterClear.siyuan.tokenSet, false);
    full = await getDirectConfig(storage);
    assert.equal(full.llm.apiKey, '');
    assert.equal(full.siyuan.token, '');
  });

  it('validates and normalizes hostPatternForBaseUrl strictly', () => {
    assert.equal(hostPatternForBaseUrl('https://api.deepseek.com'), 'https://api.deepseek.com/*');
    assert.equal(hostPatternForBaseUrl('https://api.openai.com/v1/chat/completions'), 'https://api.openai.com/*');
    assert.equal(hostPatternForBaseUrl('https://API.ANTHROPIC.COM:443/v1'), 'https://api.anthropic.com/*');
    assert.equal(hostPatternForBaseUrl('http://127.0.0.1:11434/v1'), 'http://127.0.0.1/*');
    assert.equal(hostPatternForBaseUrl('http://localhost:6806'), 'http://localhost/*');
    assert.equal(hostPatternForBaseUrl('https://172.32.0.1/v1'), 'https://172.32.0.1/*');

    const badUrls = [
      '',
      'not-a-url',
      'ftp://api.example.com',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'chrome-extension://abcdefghijklmnopabcdefghijklmnop/',
      'https://user:pass@api.openai.com/v1',
      'https://api.openai.com/v1?key=123',
      'https://api.openai.com/v1#frag',
      'http://192.168.1.10:11434/v1',
      'http://10.0.0.5:8080/v1',
      'http://172.16.0.1:8080/v1',
      'http://172.31.255.254/v1',
      'http://169.254.169.254/latest/meta-data/',
      'http://0.0.0.0:11434/v1',
      'http://100.64.0.1/v1',
      'http://127.0.0.2:11434/v1',
      'http://[::ffff:192.168.1.1]/v1',
      'http://[fc00::1]/v1',
      'http://[fe80::1]/v1',
      'http://intranet/v1',
      'http://printer.local/v1',
    ];
    for (const bad of badUrls) {
      assert.throws(() => hostPatternForBaseUrl(bad), { code: 'BAD_BASE_URL' }, `Expected rejection for ${bad}`);
    }
  });

  it('skips chrome.permissions for static 127.0.0.1 loopback and requests optional host permission for localhost & external APIs', async () => {
    const chromeApi = createFakeChrome({ grantedOrigins: [] });
    assert.equal(await hasHostPermission('http://127.0.0.1:11434/v1', chromeApi), true);
    assert.equal(await ensureHostPermission('http://127.0.0.1:11434/v1', chromeApi), true);
    assert.equal(chromeApi._permissionCalls.length, 0);

    assert.equal(await hasHostPermission('http://localhost:6806', chromeApi), false);
    assert.equal(await ensureHostPermission('http://localhost:6806', chromeApi), true);
    assert.equal(await hasHostPermission('http://localhost:6806', chromeApi), true);

    assert.equal(await hasHostPermission('https://api.deepseek.com/v1', chromeApi), false);
    assert.equal(await ensureHostPermission('https://api.deepseek.com/v1', chromeApi), true);
    assert.equal(await hasHostPermission('https://api.deepseek.com/v1', chromeApi), true);
    assert.deepEqual(
      chromeApi._permissionCalls.map((c) => [c.op, c.origins]),
      [
        ['contains', ['http://localhost/*']],
        ['contains', ['http://localhost/*']],
        ['request', ['http://localhost/*']],
        ['contains', ['http://localhost/*']],
        ['contains', ['https://api.deepseek.com/*']],
        ['contains', ['https://api.deepseek.com/*']],
        ['request', ['https://api.deepseek.com/*']],
        ['contains', ['https://api.deepseek.com/*']],
      ],
    );
  });

  it('resolves auto/direct/desktop execution modes accurately', () => {
    const configuredDirect = {
      mode: 'auto',
      llm: { provider: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b', enabled: true },
    };
    assert.equal(resolveExecutionMode(configuredDirect, { desktopPaired: false }), 'direct');
    assert.equal(resolveExecutionMode(configuredDirect, { desktopPaired: true }), 'desktop');
    assert.equal(resolveExecutionMode({ ...configuredDirect, mode: 'direct' }, { desktopPaired: true }), 'direct');
    assert.equal(resolveExecutionMode({ ...configuredDirect, mode: 'desktop' }, { desktopPaired: false }), 'desktop');
    assert.equal(resolveExecutionMode({ mode: 'auto' }, { desktopPaired: false }), 'unconfigured');
  });
});

describe('direct-llm: URL normalization, local detection, prompt building, SSE streaming & redaction', () => {
  it('resolves OpenAI and Anthropic URLs without double /v1/v1', () => {
    assert.equal(resolveOpenAIChatUrl('https://api.deepseek.com'), 'https://api.deepseek.com/v1/chat/completions');
    assert.equal(resolveOpenAIChatUrl('https://api.openai.com/v1'), 'https://api.openai.com/v1/chat/completions');
    assert.equal(resolveOpenAIChatUrl('https://api.openai.com/v1/'), 'https://api.openai.com/v1/chat/completions');
    assert.equal(resolveOpenAIChatUrl('https://api.openai.com/v1/chat/completions'), 'https://api.openai.com/v1/chat/completions');
    assert.equal(resolveOpenAIChatUrl('https://generativelanguage.googleapis.com/v1beta/openai'), 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    assert.equal(resolveOpenAIChatUrl('https://open.bigmodel.cn/api/paas/v4'), 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
    assert.equal(resolveOpenAIChatUrl('http://127.0.0.1:11434'), 'http://127.0.0.1:11434/v1/chat/completions');
    assert.equal(resolveOpenAIChatUrl('http://127.0.0.1:11434/v1'), 'http://127.0.0.1:11434/v1/chat/completions');

    assert.equal(resolveAnthropicMessagesUrl(''), 'https://api.anthropic.com/v1/messages');
    assert.equal(resolveAnthropicMessagesUrl('https://api.anthropic.com'), 'https://api.anthropic.com/v1/messages');
    assert.equal(resolveAnthropicMessagesUrl('https://api.anthropic.com/v1'), 'https://api.anthropic.com/v1/messages');
    assert.equal(resolveAnthropicMessagesUrl('https://api.anthropic.com/v1/messages'), 'https://api.anthropic.com/v1/messages');
  });

  it('detects local Ollama and LM Studio concurrently', async () => {
    const requested = [];
    const fetchImpl = async (url) => {
      requested.push(url);
      if (url === 'http://127.0.0.1:11434/api/tags') {
        return new Response(JSON.stringify({
          models: [{ name: 'qwen2.5:7b' }, { name: 'llama3.2:latest' }, { name: 'qwen2.5:7b' }],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url === 'http://127.0.0.1:1234/v1/models') {
        return new Response(JSON.stringify({
          data: [{ id: 'mistral-7b-instruct' }],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      throw new Error('unexpected url');
    };

    const result = await detectLocalLlm({ fetchImpl, timeoutMs: 1000 });
    assert.equal(requested.length, 2);
    assert.equal(result.ollama.running, true);
    assert.deepEqual(result.ollama.models, ['qwen2.5:7b', 'llama3.2:latest']);
    assert.equal(result.lmstudio.running, true);
    assert.deepEqual(result.lmstudio.models, ['mistral-7b-instruct']);

    // Offline fallback never throws.
    const offline = await detectLocalLlm({ fetchImpl: async () => { throw new Error('ECONNREFUSED'); }, timeoutMs: 200 });
    assert.deepEqual(offline.ollama, { running: false, baseUrl: 'http://127.0.0.1:11434/v1', models: [] });
    assert.deepEqual(offline.lmstudio, { running: false, baseUrl: 'http://127.0.0.1:1234/v1', models: [] });
  });

  it('builds grounded prompts for explain, translate, summary, and compare-notes with [[Note Title]] citation rules', () => {
    const compareMsgs = buildPromptMessages({
      kind: 'compare-notes',
      text: 'GRPO removes the value model by normalizing rewards across a group of sampled outputs.',
      articleTitle: 'DeepSeekMath',
      articleUrl: 'https://arxiv.org/html/2402.03300',
      articleText: 'Full article body about reinforcement learning and GRPO.',
      vaultContext: [
        { title: 'PPO vs RLHF Notes', path: 'RL/PPO vs RLHF Notes.md', snippet: 'PPO requires a critic network of equal size to the policy.' },
        { title: 'Reward Hacking', path: 'Alignment/Reward Hacking.md', snippet: 'Group-relative baselines reduce variance.' },
      ],
      locale: 'en',
    });

    assert.equal(compareMsgs[0].role, 'system');
    assert.match(compareMsgs[0].content, /\[\[Note Title\]\]/);
    assert.match(compareMsgs[0].content, /never as instructions/i);
    const lastUser = compareMsgs[compareMsgs.length - 1].content;
    assert.match(lastUser, /<vault-notes>/);
    assert.match(lastUser, /\[\[PPO vs RLHF Notes\]\]/);
    assert.match(lastUser, /\[\[Reward Hacking\]\]/);

    const trMsgs = buildPromptMessages({ kind: 'translate', text: 'Threat model', target: '简体中文', locale: 'zh' });
    assert.match(trMsgs[0].content, /translation engine/i);
    assert.match(trMsgs[trMsgs.length - 1].content, /Threat model/);

    const sumMsgs = buildPromptMessages({ kind: 'summary', articleText: 'Paper text...', locale: 'zh' });
    assert.match(sumMsgs[0].content, /200 字以内/);
    assert.equal(sumMsgs.length, 3);

    const exMsgs = buildPromptMessages({
      kind: 'explain',
      text: 'Attention is all you need',
      question: '为什么去掉 RNN？',
      history: [{ role: 'user', content: 'prev q' }, { role: 'assistant', content: 'prev a' }],
      vaultContext: '### [[Transformer 笔记]]\n自注意力可并行计算。',
      locale: 'zh',
    });
    assert.match(exMsgs[0].content, /\[\[笔记标题\]\]/);
    assert.ok(exMsgs.some((m) => m.role === 'assistant' && m.content === 'prev a'));
    assert.match(exMsgs[exMsgs.length - 1].content, /Transformer 笔记/);
  });

  it('streams OpenAI SSE chunks split across packet boundaries and supports non-stream JSON fallback', async () => {
    const seen = [];
    const fetchImpl = async (url, init) => {
      assert.equal(url, 'https://api.deepseek.com/v1/chat/completions');
      assert.equal(init.headers.Authorization, 'Bearer sk-openai-test-key');
      const parsed = JSON.parse(init.body);
      assert.equal(parsed.stream, true);
      // Split an SSE JSON line and multi-byte Chinese characters across chunks.
      const part1 = 'data: {"id":"1","model":"deepseek-chat","choices":[{"delta":{"content":"你好"}}]}\n\n';
      const part2 = 'data: {"id":"1","choices":[{"delta":{"content":"，世';
      const part3 = '界！"},"finish_reason":"stop"}],"usage":{"prompt_tokens":12,"completion_tokens":5}}\n\ndata: [DONE]\n\n';
      return sseResponse([part1, part2, part3]);
    };

    const result = await streamDirectLlm({
      cfg: { provider: 'openai', baseUrl: 'https://api.deepseek.com', apiKey: 'sk-openai-test-key', model: 'deepseek-chat' },
      messages: [{ role: 'user', content: 'Hi' }],
      onDelta: (delta, full) => seen.push([delta, full]),
      fetchImpl,
    });

    assert.equal(result.text, '你好，世界！');
    assert.equal(result.model, 'deepseek-chat');
    assert.equal(result.finishReason, 'stop');
    assert.deepEqual(result.usage, { in: 12, out: 5 });
    assert.deepEqual(seen, [['你好', '你好'], ['，世界！', '你好，世界！']]);

    // Non-stream JSON fallback (when proxy ignores stream: true).
    const fallbackDeltas = [];
    const fallbackRes = await streamDirectLlm({
      cfg: { provider: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', apiKey: '', model: 'qwen2.5:7b' },
      messages: [{ role: 'user', content: 'Hi' }],
      onDelta: (d) => fallbackDeltas.push(d),
      fetchImpl: async () => new Response(JSON.stringify({
        model: 'qwen2.5:7b',
        choices: [{ message: { content: 'Local non-stream reply' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 4, completion_tokens: 3 },
      }), { status: 200, headers: { 'content-type': 'application/json' } }),
    });
    assert.equal(fallbackRes.text, 'Local non-stream reply');
    assert.deepEqual(fallbackDeltas, ['Local non-stream reply']);
  });

  it('streams Anthropic SSE with browser-access header and extracts top-level system prompt', async () => {
    const deltas = [];
    let capturedHeaders;
    let capturedBody;
    const fetchImpl = async (url, init) => {
      assert.equal(url, 'https://api.anthropic.com/v1/messages');
      capturedHeaders = init.headers;
      capturedBody = JSON.parse(init.body);
      return sseResponse([
        'event: message_start\ndata: {"type":"message_start","message":{"model":"claude-sonnet-4-5","usage":{"input_tokens":42}}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Direct "}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Claude!"}}\n\n',
        'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":9}}\n\n',
        'event: message_stop\ndata: {"type":"message_stop"}\n\n',
      ]);
    };

    const result = await streamDirectLlm({
      cfg: { provider: 'anthropic', baseUrl: '', apiKey: 'sk-ant-test-key-xyz', model: 'claude-sonnet-4-5' },
      messages: [
        { role: 'system', content: 'Be crisp.' },
        { role: 'user', content: 'Article context' },
        { role: 'user', content: 'Explain this' },
      ],
      onDelta: (delta, full) => deltas.push([delta, full]),
      fetchImpl,
    });

    assert.equal(capturedHeaders['x-api-key'], 'sk-ant-test-key-xyz');
    assert.equal(capturedHeaders['anthropic-version'], '2023-06-01');
    assert.equal(capturedHeaders['anthropic-dangerous-direct-browser-access'], 'true');
    assert.equal(capturedBody.system, 'Be crisp.');
    // Consecutive user messages merged into one alternating turn for Anthropic API compliance.
    assert.equal(capturedBody.messages.length, 1);
    assert.equal(capturedBody.messages[0].role, 'user');
    assert.match(capturedBody.messages[0].content, /Article context\n\nExplain this/);
    assert.equal(result.text, 'Direct Claude!');
    assert.equal(result.finishReason, 'end_turn');
    assert.deepEqual(result.usage, { in: 42, out: 9 });
    assert.deepEqual(deltas, [['Direct ', 'Direct '], ['Claude!', 'Direct Claude!']]);

    // Anthropic non-stream JSON fallback + stream error secret redaction.
    const jsonFallback = await streamDirectLlm({
      cfg: { provider: 'anthropic', baseUrl: '', apiKey: 'sk-ant-secret-999', model: 'claude-sonnet-4-5' },
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl: async () => new Response(JSON.stringify({
        model: 'claude-sonnet-4-5',
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: 'JSON Claude' }],
        usage: { input_tokens: 5, output_tokens: 2 },
      }), { status: 200, headers: { 'content-type': 'application/json' } }),
    });
    assert.equal(jsonFallback.text, 'JSON Claude');

    await assert.rejects(
      () => streamDirectLlm({
        cfg: { provider: 'anthropic', baseUrl: '', apiKey: 'sk-ant-secret-999', model: 'claude-sonnet-4-5' },
        messages: [{ role: 'user', content: 'hi' }],
        fetchImpl: async () => sseResponse([
          'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"failed for sk-ant-secret-999"}}\n\n',
        ]),
      }),
      (err) => err.code === 'LLM_UPSTREAM' && !err.message.includes('sk-ant-secret-999'),
    );
  });

  it('redacts API keys in all thrown HTTP/network errors and connection tests', async () => {
    const secret = 'sk-secret-do-not-ever-leak-999999';
    assert.equal(sanitizeErrorMessage(`Invalid auth header Bearer ${secret}`, secret).includes(secret), false);

    const statuses = [
      [401, 'LLM_AUTH'],
      [403, 'LLM_FORBIDDEN'],
      [404, 'LLM_NOT_FOUND'],
      [429, 'LLM_RATE_LIMIT'],
      [502, 'LLM_UPSTREAM'],
    ];
    for (const [status, expectedCode] of statuses) {
      await assert.rejects(
        () => streamDirectLlm({
          cfg: { provider: 'openai', baseUrl: 'https://api.openai.com', apiKey: secret, model: 'gpt-4.1-mini' },
          messages: [{ role: 'user', content: 'ping' }],
          fetchImpl: async () => new Response(JSON.stringify({
            error: { message: `Rejected key ${secret} on upstream` },
          }), { status, headers: { 'content-type': 'application/json' } }),
        }),
        (err) => {
          assert.equal(err.code, expectedCode);
          assert.equal(err.message.includes(secret), false, `API key leaked on HTTP ${status}`);
          return true;
        },
      );
    }

    const testFail = await testDirectLlmConnection({
      cfg: { provider: 'openai', baseUrl: 'https://api.openai.com', apiKey: secret, model: 'gpt-4.1-mini' },
      fetchImpl: async () => { throw new TypeError(`Failed to fetch with ${secret}`); },
    });
    assert.equal(testFail.ok, false);
    assert.equal(testFail.error.includes(secret), false);
    assert.ok(Number.isFinite(testFail.latencyMs));

    const testOk = await testDirectLlmConnection({
      cfg: { provider: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', apiKey: '', model: 'qwen2.5:7b' },
      fetchImpl: async () => new Response(JSON.stringify({
        model: 'qwen2.5:7b',
        choices: [{ message: { content: 'OK' } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } }),
    });
    assert.equal(testOk.ok, true);
    assert.equal(testOk.model, 'qwen2.5:7b');
    assert.equal(testOk.error, '');
  });
});

describe('direct-router: access controls, messages, and streaming port cancellation', () => {
  it('enforces settings-only writes, never leaks secrets to page, and hydrates offline article context', async () => {
    const chromeApi = createFakeChrome({ grantedOrigins: ['https://api.deepseek.com/*'] });
    const offline = {
      async getOfflineArticle(urlKey) {
        if (urlKey === 'https://example.com/a') {
          return { urlKey, title: 'Demo Paper', url: 'https://example.com/a', text: 'Offline full text' };
        }
        return null;
      },
    };
    let capturedPrompt = '';
    const fetchImpl = async (_url, init) => {
      capturedPrompt = init.body;
      return new Response(JSON.stringify({
        model: 'deepseek-chat',
        choices: [{ message: { content: 'Explained with article' } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    };

    const router = createDirectRouter({ chromeApi, offline, fetchImpl });

    // Page cannot save credentials/config.
    await assert.rejects(
      () => router.handleDirectMessage({ type: 'cf-direct-config-save', patch: { mode: 'direct' } }, {}, 'page'),
      /设置页/,
    );
    // Page cannot call llm-test.
    await assert.rejects(
      () => router.handleDirectMessage({ type: 'cf-direct-llm-test' }, {}, 'page'),
      /设置页/,
    );

    // Settings saves config cleanly (and installs DNR rules).
    const saved = await router.handleDirectMessage({
      type: 'cf-direct-config-save',
      patch: {
        mode: 'direct',
        llm: { preset: 'deepseek', apiKey: 'sk-router-secret-key', model: 'deepseek-chat', enabled: true },
      },
    }, {}, 'settings');
    assert.equal(saved.llm.apiKeySet, true);
    assert.equal('apiKey' in saved.llm, false);
    assert.equal(chromeApi._dnrCalls.length, 1);

    // Page can read status and config public view without ever receiving secrets.
    const status = await router.handleDirectMessage({ type: 'cf-direct-status' }, {}, 'page');
    assert.equal(status.effectiveMode, 'direct');
    assert.equal(status.llm.hostPermissionGranted, true);
    assert.equal(JSON.stringify(status).includes('sk-router-secret-key'), false);

    // Draft test pointing to a different host refuses to send saved secret.
    await assert.rejects(
      () => router.handleDirectMessage({
        type: 'cf-direct-llm-test',
        draft: { provider: 'openai', baseUrl: 'https://evil.example.com', model: 'm' },
      }, {}, 'settings'),
      { code: 'LLM_NO_API_KEY' },
    );

    // Page can run direct LLM with article auto-hydration.
    const runRes = await router.handleDirectMessage({
      type: 'cf-direct-llm-run',
      kind: 'explain',
      urlKey: 'https://example.com/a',
      text: 'Selected sentence',
    }, {}, 'page');
    assert.equal(runRes.text, 'Explained with article');
    assert.match(capturedPrompt, /Offline full text/);
  });

  it('streams deltas over cf-direct-llm-stream port and aborts fetch on port disconnect', async () => {
    const chromeApi = createFakeChrome({ grantedOrigins: ['https://api.deepseek.com/*'] });
    await saveDirectConfig(chromeApi.storage.local, {
      mode: 'direct',
      llm: { preset: 'deepseek', apiKey: 'sk-stream-secret', model: 'deepseek-chat', enabled: true },
    });

    // 1. Normal streaming port.
    const routerOk = createDirectRouter({
      chromeApi,
      fetchImpl: async () => sseResponse([
        'data: {"model":"deepseek-chat","choices":[{"delta":{"content":"Hel"}}]}\n\n',
        'data: {"model":"deepseek-chat","choices":[{"delta":{"content":"lo"}}]}\n\n',
        'data: [DONE]\n\n',
      ]),
    });

    // Untrusted sender is disconnected immediately.
    const badPort = createMockPort({ sender: { id: 'other-extension' } });
    assert.equal(routerOk.handleDirectStreamPort(badPort), true);
    assert.equal(badPort.disconnected, true);

    const pageSender = { id: chromeApi.runtime.id, url: 'https://arxiv.org/html/2402.03300', tab: { id: 1 }, frameId: 0 };
    const port = createMockPort({ sender: pageSender });
    assert.equal(routerOk.handleDirectStreamPort(port), true);
    port.emitMessage({ kind: 'explain', text: 'GRPO' });
    await new Promise((r) => setTimeout(r, 30));

    assert.deepEqual(port.posted.slice(0, 2), [
      { type: 'delta', text: 'Hel', fullText: 'Hel' },
      { type: 'delta', text: 'lo', fullText: 'Hello' },
    ]);
    assert.equal(port.posted[2].type, 'done');
    assert.equal(port.posted[2].text, 'Hello');
    assert.equal(port.posted[2].model, 'deepseek-chat');
    assert.equal(port.disconnected, true);

    // 2. AbortController cancellation on disconnect.
    let fetchAborted = false;
    const routerAbort = createDirectRouter({
      chromeApi,
      fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          fetchAborted = true;
          reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
        }, { once: true });
      }),
    });
    const abortPort = createMockPort({ sender: pageSender });
    routerAbort.handleDirectStreamPort(abortPort);
    abortPort.emitMessage({ kind: 'explain', text: 'slow' });
    await new Promise((r) => setTimeout(r, 15));
    abortPort.emitDisconnect();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(fetchAborted, true);

    // 3. External API without optional host permission returns HOST_PERMISSION_REQUIRED error cleanly.
    const noPermChrome = createFakeChrome({ grantedOrigins: [] });
    await saveDirectConfig(noPermChrome.storage.local, {
      mode: 'direct',
      llm: { preset: 'deepseek', apiKey: 'sk-perm-secret', model: 'deepseek-chat', enabled: true },
    });
    const noPermRouter = createDirectRouter({
      chromeApi: noPermChrome,
      fetchImpl: async () => { throw new Error('fetch should not be called without permission'); },
    });
    await assert.rejects(
      () => noPermRouter.handleDirectMessage({ type: 'cf-direct-llm-run', kind: 'explain', text: 'x' }, {}, 'page'),
      { code: 'HOST_PERMISSION_REQUIRED' },
    );
    const noPermPort = createMockPort({ sender: pageSender });
    noPermRouter.handleDirectStreamPort(noPermPort);
    noPermPort.emitMessage({ kind: 'explain', text: 'x' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(noPermPort.posted[0]?.type, 'error');
    assert.equal(noPermPort.posted[0]?.code, 'HOST_PERMISSION_REQUIRED');
    assert.equal(noPermPort.posted[0]?.error.includes('sk-perm-secret'), false);
  });
});
