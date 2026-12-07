// LLM 调用底座：支持 OpenAI 兼容网关、Anthropic SDK 与本机免密钥模型服务（Ollama / LM Studio），
// 并支持实时 SSE 流式增量返回（onEvent）与自动回退兼容普通 JSON 响应。
import Anthropic from '@anthropic-ai/sdk';
import { isLocalOpenAIEndpoint } from './config.mjs';

export const err = (msg, code) => Object.assign(new Error(msg), { code });

/** 去掉末尾 /v1，保留向后兼容指纹计算 */
export const trimBase = (u) => String(u || '').trim().replace(/\/+$/, '')
  .replace(/\/(?:chat\/completions|messages|models)$/, '').replace(/\/v1$/, '');

/** 兼容 /v1、/v3、/v4、/v1beta/openai 等不同版本前缀的 OpenAI 兼容网关地址 */
export function openAIEndpoint(baseUrl, resource = 'chat/completions') {
  const cleaned = String(baseUrl || '').trim().replace(/\/+$/, '')
    .replace(/\/(?:chat\/completions|messages|models)$/, '');
  if (/\/(?:v\d+(?:beta\d*)?|openai)$/i.test(cleaned)) return `${cleaned}/${resource}`;
  return `${cleaned}/v1/${resource}`;
}

function validateBase(t) {
  if (!t.baseUrl && t.provider === 'anthropic') return;
  if (!t.baseUrl) throw err('OpenAI 兼容模式必须填写 Base URL（或直接选择上方服务商预设）', 'NO_BASEURL');
  try {
    const url = new URL(t.baseUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('invalid');
  } catch { throw err('Base URL 请填写 http:// 或 https:// 开头的模型服务地址', 'NO_BASEURL'); }
}

/** 临时连接草稿：只允许模型连接字段，不修改配置，也不回传已有密钥。 */
export function modelDraft(cfg, body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw err('模型连接草稿格式不正确', 'BAD_CONFIG');
  const draft = body.translate;
  if (draft === undefined) return cfg;
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) throw err('模型连接草稿格式不正确', 'BAD_CONFIG');
  const translate = { ...cfg.translate };
  for (const key of ['preset', 'provider', 'baseUrl', 'model', 'apiKey']) {
    if (!(key in draft)) continue;
    if (typeof draft[key] !== 'string') throw err('模型连接字段必须是文字', 'BAD_CONFIG');
    translate[key] = draft[key].trim();
  }
  if (!['openai', 'anthropic'].includes(translate.provider)) throw err('不支持的模型接口类型', 'BAD_CONFIG');
  validateBase(translate);
  const endpoint = (t) => trimBase(t.baseUrl || (t.provider === 'anthropic' ? 'https://api.anthropic.com' : ''));
  if (!draft.apiKey?.trim() && !isLocalOpenAIEndpoint(translate) &&
      (translate.provider !== cfg.translate.provider || endpoint(translate) !== endpoint(cfg.translate))) {
    throw err('更换模型服务地址或接口类型后，请重新填写 API key；不会把已保存的密钥发送到新地址', 'NO_API_KEY');
  }
  return { ...cfg, translate };
}

const rejectedThinking = (e) =>
  (e?.status === 400 || e?.status === 422)
  && /thinking|budget_tokens|reasoning|effort/i.test(String(e?.message || ''));

async function viaAnthropic({ baseUrl, apiKey, model, system, messages, maxTokens, thinking, signal, onEvent }) {
  const client = new Anthropic({ apiKey, ...(baseUrl ? { baseURL: trimBase(baseUrl) } : {}) });
  const base = { model, max_tokens: maxTokens, system, messages };

  const attempts = thinking
    ? [{ ...base, thinking: { type: 'adaptive' } },
       { ...base, thinking: { type: 'enabled', budget_tokens: 1024 } },
       base]
    : [base];

  let res, applied = thinking, lastErr;
  const wantStream = typeof onEvent === 'function';
  for (let i = 0; i < attempts.length; i++) {
    try {
      res = await client.messages.create(wantStream ? { ...attempts[i], stream: true } : attempts[i], { signal });
      applied = thinking && i < attempts.length - 1;
      break;
    } catch (e) {
      lastErr = e;
      if (!rejectedThinking(e)) throw e;
    }
  }
  if (!res) throw lastErr;

  if (wantStream && res && typeof res[Symbol.asyncIterator] === 'function') {
    let text = '', stopReason = null;
    let inTok = 0, outTok = 0, cacheRead = 0, cacheWrite = 0;
    for await (const ev of res) {
      if (ev.type === 'message_start' && ev.message?.usage) {
        inTok = ev.message.usage.input_tokens ?? inTok;
        outTok = ev.message.usage.output_tokens ?? outTok;
        cacheRead = ev.message.usage.cache_read_input_tokens ?? cacheRead;
        cacheWrite = ev.message.usage.cache_creation_input_tokens ?? cacheWrite;
      } else if (ev.type === 'content_block_delta') {
        if (ev.delta?.type === 'thinking_delta') onEvent({ type: 'status', text: '正在思考…' });
        else if (ev.delta?.type === 'text_delta' && ev.delta.text) {
          text += ev.delta.text;
          onEvent({ type: 'answer', text: text.trim() });
        }
      } else if (ev.type === 'message_delta') {
        if (ev.delta?.stop_reason) stopReason = ev.delta.stop_reason;
        if (ev.usage?.output_tokens != null) outTok = ev.usage.output_tokens;
      }
    }
    if (stopReason === 'refusal') throw err('模型拒绝了该请求', 'REFUSAL');
    const usage = { in: inTok, out: outTok, cacheRead, cacheWrite };
    onEvent({ type: 'usage', usage });
    return {
      out: text.trim(),
      usage,
      truncated: stopReason === 'max_tokens',
      thinking: thinking ? (applied ? 'on' : 'unsupported') : 'off',
    };
  }

  if (res.stop_reason === 'refusal') throw err('模型拒绝了该请求', 'REFUSAL');
  const out = (res.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  const usage = {
    in: res.usage?.input_tokens ?? 0, out: res.usage?.output_tokens ?? 0,
    cacheRead: res.usage?.cache_read_input_tokens ?? 0,
    cacheWrite: res.usage?.cache_creation_input_tokens ?? 0,
  };
  if (out) onEvent?.({ type: 'answer', text: out });
  return {
    out,
    usage,
    truncated: res.stop_reason === 'max_tokens',
    thinking: thinking ? (applied ? 'on' : 'unsupported') : 'off',
  };
}

async function readOpenAIStream(res, { thinking, applied, onEvent }) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', out = '', finishReason = null, usage = { in: 0, out: 0, cacheRead: 0, cacheWrite: 0 };
  let sawReasoning = false;

  const consumeLine = (rawLine) => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) return false;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return payload === '[DONE]';
    let chunk;
    try { chunk = JSON.parse(payload); } catch { return false; }
    if (chunk.error?.message) throw err(`网关流式错误：${chunk.error.message}`, 'UPSTREAM');
    const choice = chunk.choices?.[0];
    if (choice?.finish_reason) finishReason = choice.finish_reason;
    const delta = choice?.delta || choice?.message || {};
    if ((delta.reasoning_content || delta.reasoning) && !out && !sawReasoning) {
      sawReasoning = true;
      onEvent?.({ type: 'status', text: '正在思考…' });
    }
    if (typeof delta.content === 'string' && delta.content) {
      out += delta.content;
      onEvent?.({ type: 'answer', text: out.trim() });
    }
    if (chunk.usage) {
      const u = chunk.usage;
      usage = {
        in: u.prompt_tokens ?? usage.in,
        out: u.completion_tokens ?? usage.out,
        cacheRead: u.prompt_cache_hit_tokens ?? u.prompt_tokens_details?.cached_tokens ?? usage.cacheRead,
        cacheWrite: u.prompt_cache_miss_tokens ?? usage.cacheWrite,
      };
      onEvent?.({ type: 'usage', usage });
    }
    return false;
  };

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        if (consumeLine(line)) return {
          out: out.trim(), usage, truncated: finishReason === 'length',
          thinking: thinking ? (applied ? 'on' : 'unsupported') : 'off',
        };
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) consumeLine(buffer);
  } finally {
    reader.releaseLock?.();
  }
  return {
    out: out.trim(), usage, truncated: finishReason === 'length',
    thinking: thinking ? (applied ? 'on' : 'unsupported') : 'off',
  };
}

async function viaOpenAI({ baseUrl, apiKey, model, system, messages, maxTokens, thinking, signal, onEvent }) {
  const url = openAIEndpoint(baseUrl, 'chat/completions');
  const wantStream = typeof onEvent === 'function';
  const authHeader = apiKey ? { Authorization: `Bearer ${apiKey}` } : { Authorization: 'Bearer local' };
  const send = (extra, stream = wantStream) => fetch(url, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', ...authHeader },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, ...messages],
      ...(stream ? { stream: true } : {}),
      ...extra,
    }),
  });

  const variants = thinking
    ? [{ reasoning_effort: 'medium' }, { enable_thinking: true }, {}]
    : [{}];

  let res, body, applied = thinking;
  for (let i = 0; i < variants.length; i++) {
    res = await send(variants[i]);
    if (res.ok) {
      applied = thinking && i < variants.length - 1;
      if (wantStream && res.headers?.get?.('content-type')?.includes('text/event-stream') && res.body?.getReader) {
        return readOpenAIStream(res, { thinking, applied, onEvent });
      }
      body = await res.json().catch(() => ({}));
      break;
    }
    body = await res.json().catch(() => ({}));
    const msg = String(body?.error?.message || '');
    const paramIssue = (res.status === 400 || res.status === 422)
      && /reasoning|thinking|stream|unrecognized|unsupported|unknown/i.test(msg);
    if (paramIssue && wantStream && /stream/i.test(msg)) {
      res = await send(variants[i], false);
      body = await res.json().catch(() => ({}));
      if (res.ok) { applied = thinking && i < variants.length - 1; break; }
    }
    if (!paramIssue) throw err(`网关返回 ${res.status}：${msg || '未知错误'}`, 'UPSTREAM');
  }
  if (!res.ok) throw err(`网关返回 ${res.status}：${body?.error?.message || '未知错误'}`, 'UPSTREAM');

  const out = (body.choices?.[0]?.message?.content || '').trim();
  const u = body.usage || {};
  const usage = {
    in: u.prompt_tokens ?? 0, out: u.completion_tokens ?? 0,
    cacheRead: u.prompt_cache_hit_tokens ?? u.prompt_tokens_details?.cached_tokens ?? 0,
    cacheWrite: u.prompt_cache_miss_tokens ?? 0,
  };
  if (out) onEvent?.({ type: 'answer', text: out });
  return {
    out,
    usage,
    truncated: body.choices?.[0]?.finish_reason === 'length',
    thinking: thinking ? (applied ? 'on' : 'unsupported') : 'off',
  };
}

export function requireLLM(cfg) {
  const t = cfg.translate;
  if (!t.apiKey && !isLocalOpenAIEndpoint(t)) {
    throw err('尚未配置模型 API Key（也可选择 Ollama / LM Studio 本机免密钥服务，或启用本地 Agent）', 'NO_API_KEY');
  }
  if (!t.model) throw err('尚未选择模型名称：可在设置中点击「获取模型」或直接输入模型名', 'NO_MODEL');
  validateBase(t);
  return t;
}

export async function chat({ cfg, system, user, messages, maxTokens = 2048, signal, onEvent }) {
  const t = requireLLM(cfg);
  const msgs = messages?.length ? messages : [{ role: 'user', content: user }];
  const args = {
    baseUrl: t.baseUrl, apiKey: t.apiKey, model: t.model,
    system, messages: msgs, maxTokens, thinking: !!t.thinking, signal, onEvent,
  };
  const r = t.provider === 'openai' ? await viaOpenAI(args) : await viaAnthropic(args);
  if (!r.out) throw err('模型返回空内容', 'EMPTY');
  return { ...r, model: t.model };
}

export async function testConnection(cfg) {
  try {
    const result = await chat({ cfg: { ...cfg, translate: { ...cfg.translate, thinking: false } }, system: 'This is a connection check. Reply only OK.', user: 'OK', maxTokens: 128, signal: AbortSignal.timeout(15000) });
    return { ok: true, model: result.model };
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') throw err('模型连接测试超时，请检查服务地址、代理或网络后重试', 'UPSTREAM');
    throw error;
  }
}

export async function listModels(cfg) {
  const t = cfg.translate;
  if (!t.apiKey && !isLocalOpenAIEndpoint(t)) throw err('请先填写 API key 再获取模型列表（本机 Ollama / LM Studio 可直接获取）', 'NO_API_KEY');
  validateBase(t);
  const base = trimBase(t.baseUrl);
  const signal = AbortSignal.timeout(15000);
  try {
    let out;
    if (t.provider === 'openai') {
      const headers = t.apiKey ? { Authorization: `Bearer ${t.apiKey}` } : {};
      const res = await fetch(openAIEndpoint(t.baseUrl, 'models'), { signal, headers });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw err(`网关返回 ${res.status}：${body?.error?.message || ''}`, 'UPSTREAM');
      if (!Array.isArray(body.data)) throw err('模型服务未返回有效的模型列表，也可手动填写模型名称', 'UPSTREAM');
      out = body.data.map((m) => m?.id);
    } else {
      const client = new Anthropic({ apiKey: t.apiKey, ...(base ? { baseURL: base } : {}) });
      out = [];
      for await (const m of client.models.list({ limit: 100 }, { signal })) out.push(m.id);
    }
    return [...new Set(out.filter((name) => typeof name === 'string').map((name) => name.trim()).filter(Boolean))].sort();
  } catch (error) {
    if (signal.aborted || error.name === 'TimeoutError' || error.name === 'AbortError') throw err('获取模型列表超时，请检查服务地址或网络后重试', 'UPSTREAM');
    throw error;
  }
}

/** 仅检测本机回环地址上正在运行的 Ollama / LM Studio 服务，不发起任何外部请求或模型推理。 */
export async function detectLocalModelServers({ fetcher = fetch, timeoutMs = 800 } = {}) {
  const targets = [
    { id: 'ollama', label: 'Ollama', baseUrl: 'http://127.0.0.1:11434/v1', probeUrl: 'http://127.0.0.1:11434/v1/models' },
    { id: 'lmstudio', label: 'LM Studio', baseUrl: 'http://127.0.0.1:1234/v1', probeUrl: 'http://127.0.0.1:1234/v1/models' },
  ];
  return Promise.all(targets.map(async target => {
    try {
      const res = await fetcher(target.probeUrl, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) return { id: target.id, label: target.label, baseUrl: target.baseUrl, available: false, models: [] };
      const body = await res.json().catch(() => ({}));
      const models = Array.isArray(body?.data)
        ? [...new Set(body.data.map(m => typeof m?.id === 'string' ? m.id.trim() : '').filter(Boolean))].slice(0, 50)
        : [];
      return { id: target.id, label: target.label, baseUrl: target.baseUrl, available: true, models };
    } catch {
      return { id: target.id, label: target.label, baseUrl: target.baseUrl, available: false, models: [] };
    }
  }));
}
