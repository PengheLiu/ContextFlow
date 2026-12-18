// 本地 agent 适配层：统一接入主流本地编码与研究 Agent。
//
// 核心差异化：让用户已安装、已登录的本地 Agent 在受控只读范围内检索个人笔记库，
// 结合当前阅读全文做深度解释与追问，并在未单独配置 API Key 时可作为翻译兜底。
import { createHash, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { tmpdir, homedir } from 'node:os';
import { accessSync, constants, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  runCodex, getCodexSession, closeCodexServers, invalidateCodexNotesSessions,
  resolveCodexExecutable, codexConfigurationIdentity,
} from './codex-app-server.mjs';
import {
  createSafeEmptyCwd, prepareSafeCodexHome, SAFE_EXEC_NON_SHELL_DISABLED_FEATURES,
} from './codex-safe-home.mjs';
import { runDsh, getDshSession, closeDshServers } from './dsh-runtime.mjs';
import { resolveDshInstallation } from './dsh-installation.mjs';
import { canTestDshConnection, DSH_LEGACY_WEB_VERSION } from './dsh-compatibility.mjs';
import { findExecutable, agentEnvironment, execAgent, spawnAgent, terminateTree, invocation } from './platform.mjs';

const execFileAsync = promisify(execAgent);
const err = (msg, code) => Object.assign(new Error(msg), { code });

export const AGENTS = {
  codex: {
    label: 'Codex CLI',
    bin: 'codex',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'verified',
    resumable: true,
    loginHint: '请在终端运行 codex 完成登录，并确认默认模型可用',
  },
  claude: {
    label: 'Claude Code',
    bin: 'claude',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'verified',
    resumable: true,
    loginHint: '请在终端运行 claude 并执行 /login 完成登录',
  },
  antigravity: {
    label: 'Antigravity',
    bin: 'agy',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'verified',
    resumable: false,
    loginHint: '请在终端运行 agy 完成首次登录认证',
  },
  dsh: {
    label: 'DeepSeek Harness',
    bin: 'dsh',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'unsupported',
    resumable: true,
    loginHint: '请在 DeepSeek Harness 桌面版完成登录并确认默认模型可用',
  },
  opencode: {
    label: 'OpenCode',
    bin: 'opencode',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'verified',
    resumable: true,
    loginHint: '请在终端运行 opencode auth login 配置模型服务',
  },
  kimicode: {
    label: 'Kimi Code',
    bin: 'kimi',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'best-effort',
    resumable: true,
    loginHint: '请在终端运行 kimi 完成账号登录或配置 API 密钥',
  },
  zcode: {
    label: 'ZCode',
    bin: 'zcode',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'verified',
    resumable: true,
    loginHint: '请在终端运行 zcode 完成登录并确认 GLM 模型可用',
  },
  pi: {
    label: 'Pi',
    bin: 'pi',
    versionArgs: ['--version'],
    verified: true,
    safeSupport: 'verified',
    resumable: true,
    loginHint: '请在终端运行 pi 并使用 /login 配置模型服务',
  },
};

export const AGENT_IDS = Object.keys(AGENTS);

const AUTH_ERROR_RE = /not logged in|unauthori[sz]ed|authentication|invalid.{0,12}key|no models available|no api key|\b401\b|please.{0,15}login|\/login/i;

function resolveAntigravityExecutable(env = process.env, requested = '') {
  if (requested) return findExecutable(requested, { env }) || requested;
  const fromPath = findExecutable('agy', { env });
  if (fromPath) return fromPath;
  const home = env.HOME || env.USERPROFILE || homedir();
  const candidates = process.platform === 'darwin' ? [
    '/Applications/Antigravity.app/Contents/Resources/app/bin/agy',
    join(home, 'Applications/Antigravity.app/Contents/Resources/app/bin/agy'),
    join(home, '.antigravity/antigravity/bin/agy'),
  ] : [];
  for (const candidate of candidates) {
    try { accessSync(candidate, constants.X_OK); if (statSync(candidate).isFile()) return candidate; } catch { /* try next */ }
  }
  return '';
}

function resolveAgentBinary(id, env, requested = '') {
  const a = AGENTS[id];
  if (!a) return '';
  if (id === 'dsh') return resolveDshInstallation({ env, bin: requested || undefined }).bin;
  if (id === 'codex') {
    const candidate = resolveCodexExecutable(env, requested);
    return findExecutable(candidate, { env }) || (/[/\\]/.test(candidate) ? candidate : '');
  }
  if (id === 'antigravity') return resolveAntigravityExecutable(env, requested);
  return findExecutable(requested || a.bin, { env }) || '';
}

const probeCache = new Map();
const TTL = 10 * 60 * 1000;
const pendingProbes = new Map();

function executableIdentity(path, env) {
  try {
    const call = invocation(path, [], { env });
    const stamps = [...new Set([path, call.file, ...call.args])].map(file => {
      const actual = realpathSync(file), s = statSync(actual);
      if (!s.isFile()) throw new Error('not a file');
      return [actual, s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs];
    });
    return createHash('sha256').update(JSON.stringify(stamps)).digest('hex');
  } catch { return ''; }
}

export function currentExecutionIdentity({ id, path, env = {}, proxyUrl = '' }) {
  const effective = childEnv(env, proxyUrl), program = executableIdentity(path, effective);
  if (!program) return '';
  if (id === 'dsh') {
    const { appPath } = resolveDshInstallation({ env: effective, bin: path });
    if (!appPath) return program;
    const stamp = file => {
      try {
        const actual = realpathSync(file), s = statSync(actual);
        return s.isFile() ? [actual, s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs] : null;
      } catch { return null; }
    };
    return createHash('sha256').update(JSON.stringify([program,
      stamp(`${appPath}/Contents/Resources/app.asar`),
      stamp(`${appPath}/Contents/MacOS/DeepSeek Harness`),
    ])).digest('hex');
  }
  if (id !== 'codex') return program;
  return createHash('sha256').update(JSON.stringify([program, codexConfigurationIdentity(effective)])).digest('hex');
}

function resolveInstallation(id, baseEnv, configuredAgent = {}, proxyUrl = '') {
  const a = AGENTS[id], env = id === configuredAgent.id ? { ...baseEnv, ...configuredAgent.env } : baseEnv;
  const row = {
    id, label: a.label, verified: !!a.verified, safeSupport: a.safeSupport,
    connectionTestSupported: a.safeSupport !== 'unsupported', available: false, path: '', identity: '', version: '',
  };
  try {
    if (id === 'dsh') {
      const installation = resolveDshInstallation({ env, bin: id === configuredAgent.id ? configuredAgent.executable : undefined });
      row.source = installation.source; row.appPath = installation.appPath || '';
      if (!installation.available) return row;
      row.path = installation.bin;
    } else {
      const requested = id === configuredAgent.id ? configuredAgent.executable : '';
      row.path = resolveAgentBinary(id, env, requested);
    }
    row.identity = row.path ? currentExecutionIdentity({ id, path: row.path, env, proxyUrl }) : '';
    row.available = !!row.identity;
  } catch { /* Missing or changed installation is not ready. */ }
  return row;
}

export async function detect(fresh = false, configuredAgent = {}, { proxyUrl = '' } = {}) {
  const env = childEnv({}, proxyUrl);
  const key = createHash('sha256').update(JSON.stringify([configuredAgent.id, configuredAgent.executable, proxyUrl,
    Object.entries({ ...env, ...configuredAgent.env }).sort(([a], [b]) => a.localeCompare(b))])).digest('hex');
  const cached = probeCache.get(key);
  if (!fresh && cached && Date.now() - cached.at < TTL && cached.rows.every(row => {
    const current = resolveInstallation(row.id, env, configuredAgent, proxyUrl);
    return current.available === row.available && current.path === row.path && current.identity === row.identity;
  })) return cached.rows;
  if (pendingProbes.has(key)) return pendingProbes.get(key);
  const pending = probe(env, configuredAgent, proxyUrl).then(r => {
    probeCache.delete(key); probeCache.set(key, { at: Date.now(), rows: r });
    while (probeCache.size > 8) probeCache.delete(probeCache.keys().next().value);
    return r;
  }).finally(() => pendingProbes.delete(key));
  pendingProbes.set(key, pending);
  return pending;
}

async function probe(baseEnv, configuredAgent, proxyUrl = '') {
  return Promise.all(Object.entries(AGENTS).map(async ([id, a]) => {
    const env = id === configuredAgent.id ? { ...baseEnv, ...configuredAgent.env } : baseEnv;
    const row = resolveInstallation(id, baseEnv, configuredAgent, proxyUrl);
    if (!row.available) return row;
    try {
      const { stdout, stderr } = await execFileAsync(row.path, a.versionArgs,
        { timeout: 8000, env, windowsHide: true });
      const text = (stdout || stderr || '').trim().split('\n')[0].slice(0, 60);
      row.version = text || '(取版本失败)';
    } catch {
      row.version = '(取版本失败)';
    }
    if (id === 'dsh') {
      row.connectionTestSupported = canTestDshConnection(row);
      row.readingRuntimeSupported = !row.appPath && row.version === DSH_LEGACY_WEB_VERSION ? true : null;
    }
    return row;
  }));
}

function childEnv(extra = {}, proxyUrl = '') {
  return agentEnvironment(process.env, { ...extra, ...(proxyUrl ? { proxyUrl } : {}) });
}

export function session({ agent = 'codex', contextKey, env = {}, proxyUrl = '', profile = 'safe', notesDir = '', excludeDirs = [], bin }) {
  if (agent !== 'codex' && agent !== 'dsh') return null;
  const getSession = agent === 'dsh' ? getDshSession : getCodexSession;
  return getSession({ contextKey, env: childEnv(env, proxyUrl), profile, notesDir, excludeDirs, bin });
}

export function invalidateNotesSessions() {
  invalidateCodexNotesSessions();
}

export function close() { return Promise.all([closeCodexServers(), closeDshServers()]); }

const ARGV_MAX = 120000;

function argvFor(id, { prompt, sessionId, resume, notesDir, maxTurns = 12, profile = 'safe', connectionTest = false }) {
  const scopedNotes = notesDir && !connectionTest ? notesDir : '';
  const safe = profile === 'safe' || connectionTest;
  switch (id) {
    case 'claude': {
      if (safe) {
        const allow = scopedNotes
          ? ['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch']
          : ['WebFetch', 'WebSearch'];
        const deny = [
          ...(scopedNotes ? [] : ['Read', 'Grep', 'Glob']),
          'Bash', 'Edit', 'Write', 'NotebookEdit', 'Monitor', 'Workflow',
          'Agent', 'Task', 'Skill', 'CronCreate', 'ScheduleWakeup', 'PushNotification',
        ];
        const argv = ['-p', '--verbose', '--output-format', 'stream-json',
          '--permission-mode', 'dontAsk',
          ...(connectionTest ? ['--tools', ''] : ['--tools', ...allow, '--allowedTools', ...allow]),
          '--disallowedTools', ...deny,
          '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
          '--disable-slash-commands', '--no-chrome', '--no-session-persistence',
          '--max-turns', String(maxTurns)];
        if (scopedNotes) argv.push('--add-dir', scopedNotes);
        return { argv, stdin: true, emptyCwd: true };
      }
      const argv = ['-p', '--verbose', '--output-format', 'stream-json',
        '--permission-mode', 'bypassPermissions', '--max-turns', String(maxTurns)];
      if (scopedNotes) argv.push('--add-dir', scopedNotes);
      if (resume && sessionId) argv.push('--resume', sessionId);
      else if (sessionId) argv.push('--session-id', sessionId);
      return { argv, stdin: true };
    }
    case 'codex': {
      const base = ['--json', '--skip-git-repo-check'];
      if (safe) {
        base.push('--sandbox', 'read-only', '--ephemeral', '--ignore-rules');
        base.push(
          '-c', 'project_doc_max_bytes=0',
          '-c', 'project_doc_fallback_filenames=[]',
          '-c', 'allow_login_shell=false',
          '-c', 'history.persistence="none"',
        );
        for (const feature of SAFE_EXEC_NON_SHELL_DISABLED_FEATURES) {
          base.push('-c', `features.${feature}=false`);
        }
        base.push('-c', 'features.skip_host_skill_discovery=true');
        if (!scopedNotes) {
          for (const feature of ['shell_tool', 'unified_exec', 'unified_exec_tty']) {
            base.push('-c', `features.${feature}=false`);
          }
        }
      }
      const argv = ['exec'];
      if (scopedNotes) argv.push('--cd', scopedNotes);
      if (!safe && resume && sessionId) argv.push('resume', sessionId);
      argv.push(...base, '-');
      return { argv, stdin: true, emptyCwd: safe && !scopedNotes, isolateCodexHome: safe };
    }
    case 'antigravity': {
      const flags = ['--output-format', connectionTest ? 'json' : 'stream-json'];
      if (safe) flags.push('--sandbox');
      else flags.push('--dangerously-skip-permissions');
      return { argv: [...flags, '-p', prompt], stdin: false, cwd: scopedNotes || tmpdir(), emptyCwd: safe && !scopedNotes };
    }
    case 'dsh': {
      if (profile === 'safe') throw err('DeepSeek Harness 的安全权限边界未验证，仅可在高级完整权限中使用', 'AGENT_SAFE_UNSUPPORTED');
      return { argv: ['--profile', 'headless', prompt], stdin: false };
    }
    case 'opencode': {
      const argv = ['run', '--format', 'json'];
      if (safe) argv.push('--agent', 'plan');
      else if (resume && sessionId) argv.push('--session', sessionId);
      argv.push(prompt);
      return { argv, stdin: false, cwd: scopedNotes || tmpdir(), emptyCwd: safe && !scopedNotes };
    }
    case 'kimicode': {
      const argv = ['--output-format', 'stream-json'];
      if (!safe) argv.push('--yolo');
      if (scopedNotes) argv.push('--add-dir', scopedNotes);
      if (!safe && resume && sessionId) argv.push('--session', sessionId);
      argv.push('-p', prompt);
      return { argv, stdin: false, cwd: scopedNotes || tmpdir(), emptyCwd: safe && !scopedNotes };
    }
    case 'zcode': {
      const full = !safe;
      const argv = ['--output-format', 'stream-json', '--mode', full ? 'yolo' : 'guarded'];
      if (!full) {
        argv.push(
          '--disallowed-tools',
          ...(scopedNotes ? [] : ['Read', 'Grep', 'Glob', 'LS']),
          'Bash', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'Agent', 'Task', 'Skill',
        );
      }
      if (scopedNotes) argv.push('--cwd', scopedNotes);
      if (full && resume && sessionId) argv.push('--resume', sessionId);
      argv.push('-p', prompt);
      return { argv, stdin: false, cwd: scopedNotes || tmpdir(), emptyCwd: !full && !scopedNotes };
    }
    case 'pi': {
      if (safe) {
        const argv = ['--mode', 'json', '--no-session',
          ...(connectionTest || !scopedNotes ? ['--no-tools'] : ['--tools', 'read,grep,find,ls', '--exclude-tools', 'write,edit,bash,mcp__*']),
          '--no-mcp', '--no-extensions', '--no-skills', '--no-prompt-templates', '--no-context-files', '--no-approve',
          '-p', '--', prompt];
        return { argv, stdin: false, cwd: scopedNotes || tmpdir(), emptyCwd: !scopedNotes };
      }
      const argv = ['--mode', 'json',
        ...(sessionId ? ['--session-id', sessionId] : ['--no-session']),
        '-p', '--', prompt];
      return { argv, stdin: false, cwd: scopedNotes || tmpdir() };
    }
    default:
      throw err(`未知 agent：${id}`, 'BAD_AGENT');
  }
}

function authError(id, detail = '') {
  const a = AGENTS[id] || { label: id };
  const hint = a.loginHint || `请在终端运行 ${a.bin || id} 完成登录`;
  return err(`${a.label} 尚未登录或认证失败：${hint}${detail ? `（${String(detail).slice(0, 120)}）` : ''}`, 'AGENT_AUTH');
}

function extractContentText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter(block => block && (block.type === 'text' || (typeof block.text === 'string' && !block.type)))
    .map(block => String(block.text || ''))
    .join('');
}

function createStreamObserver(id, onEvent) {
  let buffer = '', textAcc = '', blockTexts = new Map();
  const emitStatus = text => onEvent?.({ type: 'status', text: String(text || '').slice(0, 200) });
  const emitAnswer = text => { const trimmed = String(text || '').trim(); if (trimmed) onEvent?.({ type: 'answer', text: trimmed }); };

  function handleJson(row) {
    if (!row || typeof row !== 'object') return;
    if (id === 'claude') {
      if (row.type === 'assistant' && Array.isArray(row.message?.content)) {
        for (const block of row.message.content) {
          if (block?.type === 'thinking') emitStatus('正在分析…');
          else if (block?.type === 'tool_use') emitStatus(`正在查询资料（${block.name || '工具'}）…`);
          else if (block?.type === 'text' && block.text) { textAcc = String(block.text); emitAnswer(textAcc); }
        }
      } else if (row.type === 'stream_event' && row.event?.type === 'content_block_delta') {
        if (row.event.delta?.type === 'text_delta') {
          textAcc += String(row.event.delta.text || '');
          emitAnswer(textAcc);
        } else if (row.event.delta?.type === 'thinking_delta') emitStatus('正在分析…');
      }
      return;
    }
    if (id === 'codex') {
      if (row.type === 'item.started' && row.item?.type) emitStatus('正在读取或检索资料…');
      else if (row.type === 'item.completed' && row.item?.type === 'agent_message') {
        emitAnswer(row.item.text ?? row.item.message ?? '');
      }
      return;
    }
    if (id === 'pi') {
      if (row.type === 'message_start' && row.message?.role === 'assistant') blockTexts.clear();
      else if (row.type === 'message_update' && row.assistantMessageEvent) {
        const ev = row.assistantMessageEvent;
        if (ev.type === 'text_delta') {
          const idx = ev.contentIndex ?? 0;
          blockTexts.set(idx, (blockTexts.get(idx) || '') + String(ev.delta || ''));
          emitAnswer([...blockTexts.entries()].sort(([a], [b]) => a - b).map(([, v]) => v).join(''));
        } else if (ev.type === 'thinking_start' || ev.type === 'thinking_delta') emitStatus('正在分析…');
        else if (ev.type === 'toolcall_start') emitStatus(`正在检索资料（${ev.toolName || '工具'}）…`);
      } else if (row.type === 'message_end' && row.message?.role === 'assistant') {
        const full = extractContentText(row.message.content);
        if (full) emitAnswer(full);
      }
      return;
    }
    if (id === 'opencode') {
      if (row.type === 'text' && row.part?.text) { textAcc += String(row.part.text); emitAnswer(textAcc); }
      else if (row.type === 'tool_use' || row.type === 'tool' || row.part?.type === 'tool') emitStatus('正在检索相关资料…');
      return;
    }
    if (id === 'kimicode') {
      if (row.role === 'assistant' || row.type === 'assistant' || row.type === 'message') {
        const content = row.content ?? row.message?.content;
        if (Array.isArray(content)) {
          if (content.some(part => part?.type === 'think' || part?.type === 'thinking')) emitStatus('正在思考…');
          if (content.some(part => part?.type === 'tool_use')) emitStatus('正在检索相关资料…');
        }
        if (Array.isArray(row.tool_calls) && row.tool_calls.length) emitStatus('正在检索相关资料…');
        const extracted = extractContentText(content);
        if (extracted) { textAcc = extracted; emitAnswer(textAcc); }
      } else if (typeof row.delta === 'string') {
        textAcc += row.delta; emitAnswer(textAcc);
      }
      return;
    }
    if (id === 'antigravity' || id === 'zcode') {
      if (row.event === 'step_update' && row.step_update) {
        const su = row.step_update;
        if (typeof su.text_delta === 'string' && su.text_delta) {
          textAcc += su.text_delta;
          emitAnswer(textAcc);
        } else if (su.step_type && !['user_input', 'agent_response'].includes(su.step_type)) {
          emitStatus('正在检索相关资料…');
        }
        return;
      }
      if (row.event === 'result' && row.result && typeof row.result === 'object') {
        if (typeof row.result.response === 'string' && row.result.response.trim()) emitAnswer(row.result.response);
        return;
      }
      if (row.type === 'tool_use' || row.type === 'tool_call') emitStatus('正在检索相关资料…');
      else if (typeof row.delta === 'string') { textAcc += row.delta; emitAnswer(textAcc); }
      else if (row.type === 'turn.completed' && typeof row.payload?.response === 'string') {
        emitAnswer(row.payload.response);
      } else {
        const candidate = (typeof row.result === 'string' ? row.result : row.result?.response) ?? row.response ?? row.output ?? row.text ?? extractContentText(row.content ?? row.message?.content);
        if (typeof candidate === 'string' && candidate.trim()) emitAnswer(candidate);
      }
    }
  }

  return {
    push(chunk) {
      if (!onEvent) return;
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        let line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        const trimmed = line.trim();
        if (!trimmed.startsWith('{')) continue;
        try { handleJson(JSON.parse(trimmed)); } catch { /* ignore partial/non-JSON line */ }
      }
    },
  };
}

function parseJsonLines(text) {
  const rows = [];
  for (let line of text.split('\n')) {
    if (line.endsWith('\r')) line = line.slice(0, -1);
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try { rows.push(JSON.parse(trimmed)); } catch { /* ignore */ }
  }
  return rows;
}

function parseOut(id, stdout) {
  const text = String(stdout || '');
  const tryJson = s => { try { return JSON.parse(s); } catch { return null; } };

  if (id === 'claude') {
    const full = tryJson(text);
    const rows = full ? [full] : parseJsonLines(text);
    const r = full?.type === 'result' ? full : rows.findLast(row => row?.type === 'result');
    if (!r) throw err('Claude Code 未返回有效的结果 JSON，请查看服务端日志', 'AGENT_PARSE');
    if (r.is_error || (r.subtype && r.subtype !== 'success')) {
      const detail = r.result || r.errors?.join('; ') || r.subtype || '未知错误';
      if (AUTH_ERROR_RE.test(detail)) throw authError('claude');
      throw err(`agent 返回错误：${detail}`, 'AGENT_ERROR');
    }
    return {
      answer: String(r.result || '').trim(),
      meta: {
        sessionId: r.session_id, turns: r.num_turns, ms: r.duration_ms,
        costUsd: r.total_cost_usd,
        cacheRead: r.usage?.cache_read_input_tokens ?? 0,
        cacheWrite: r.usage?.cache_creation_input_tokens ?? 0,
        usage: r.usage ? {
          in: r.usage.input_tokens ?? 0,
          out: r.usage.output_tokens ?? 0,
          cacheRead: r.usage.cache_read_input_tokens ?? 0,
          cacheWrite: r.usage.cache_creation_input_tokens ?? 0,
        } : undefined,
        denials: (r.permission_denials || []).length,
      },
    };
  }

  if (id === 'codex') {
    let answer = '', sid = '', usage = null, completed = false, failure = '';
    for (const o of parseJsonLines(text)) {
      if (o.thread_id) sid = o.thread_id;
      if (o.type === 'turn.completed') { completed = true; usage = o.usage || null; }
      if (o.type === 'turn.failed' || o.type === 'error') {
        failure = o.error?.message || o.message || 'Codex 未完成本次任务';
      }
      const it = o.item;
      if (o.type === 'item.completed' && it?.type === 'agent_message') {
        answer = String(it.text ?? it.message ?? '');
      }
      if (o.type === 'item.completed' && it?.type === 'error' && it.message
          && !/bypass-hook-trust/.test(it.message)) {
        failure = it.message;
      }
    }
    if (failure) {
      if (AUTH_ERROR_RE.test(failure)) throw authError('codex');
      throw err(`Codex 执行失败：${failure}`, 'AGENT_ERROR');
    }
    if (!completed) throw err('Codex 未返回成功完成状态，请重试', 'AGENT_PARSE');
    return {
      answer: answer.trim(),
      meta: {
        sessionId: sid,
        cacheRead: usage?.cached_input_tokens ?? 0,
        cacheWrite: usage?.cache_write_input_tokens ?? 0,
        usage: usage ? { in: usage.input_tokens, out: usage.output_tokens,
          cacheRead: usage.cached_input_tokens ?? 0, cacheWrite: usage.cache_write_input_tokens ?? 0 } : undefined,
      },
    };
  }

  if (id === 'pi') {
    const rows = parseJsonLines(text);
    if (!rows.length) throw err('Pi 未返回有效的 JSON 事件流', 'AGENT_PARSE');
    let sid = '', answer = '', usage, failure = '';
    const deltas = new Map();
    for (const row of rows) {
      if (row.type === 'session' && row.id) sid = row.id;
      if (row.type === 'message_start' && row.message?.role === 'assistant') deltas.clear();
      if (row.type === 'message_update' && row.assistantMessageEvent) {
        const ev = row.assistantMessageEvent;
        if (ev.type === 'text_delta') {
          const idx = ev.contentIndex ?? 0;
          deltas.set(idx, (deltas.get(idx) || '') + String(ev.delta || ''));
        } else if (ev.type === 'error') {
          failure = ev.error?.errorMessage || ev.error?.message || String(ev.reason || '');
        }
      }
      if (row.type === 'message_end' && row.message?.role === 'assistant') {
        const m = row.message;
        if (m.stopReason === 'error' || m.errorMessage) failure = m.errorMessage || 'Pi 执行失败';
        const contentText = extractContentText(m.content);
        if (contentText) answer = contentText;
        if (m.usage) {
          usage = {
            in: Number(m.usage.input) || 0,
            out: Number(m.usage.output) || 0,
            cacheRead: Number(m.usage.cacheRead) || 0,
            cacheWrite: Number(m.usage.cacheWrite) || 0,
          };
        }
      }
    }
    if (!answer && deltas.size) {
      answer = [...deltas.entries()].sort(([a], [b]) => a - b).map(([, v]) => v).join('');
    }
    if (failure) {
      if (AUTH_ERROR_RE.test(failure)) throw authError('pi');
      throw err(`Pi 执行失败：${failure}`, 'AGENT_ERROR');
    }
    return { answer: answer.trim(), meta: { sessionId: sid, ...(usage ? { usage, cacheRead: usage.cacheRead, cacheWrite: usage.cacheWrite } : {}) } };
  }

  if (id === 'opencode') {
    const rows = parseJsonLines(text);
    if (!rows.length) {
      if (AUTH_ERROR_RE.test(text)) throw authError('opencode');
      return { answer: text.trim(), meta: {} };
    }
    let answer = '', sid = '', usage, failure = '';
    for (const row of rows) {
      if (row.sessionID) sid = row.sessionID;
      if (row.type === 'error') {
        failure = row.error?.data?.message || row.error?.message || row.message || 'OpenCode 执行失败';
      } else if (row.type === 'text' && row.part?.text) {
        answer += String(row.part.text);
      } else if (row.type === 'step_finish' && row.part?.tokens) {
        const tok = row.part.tokens;
        usage = {
          in: Number(tok.input) || 0,
          out: Number(tok.output) || 0,
          cacheRead: Number(tok.cache?.read) || 0,
          cacheWrite: Number(tok.cache?.write) || 0,
        };
      }
    }
    if (failure) {
      if (AUTH_ERROR_RE.test(failure)) throw authError('opencode');
      throw err(`OpenCode 执行失败：${failure}`, 'AGENT_ERROR');
    }
    return { answer: answer.trim(), meta: { sessionId: sid, ...(usage ? { usage, cacheRead: usage.cacheRead, cacheWrite: usage.cacheWrite } : {}) } };
  }

  if (id === 'kimicode') {
    const rows = parseJsonLines(text);
    if (!rows.length) {
      if (AUTH_ERROR_RE.test(text)) throw authError('kimicode');
      return { answer: text.trim(), meta: {} };
    }
    let answer = '', sid = '', failure = '';
    for (const row of rows) {
      if (row.session_id || row.sessionId) sid = row.session_id || row.sessionId;
      if (row.type === 'error' || row.is_error) {
        failure = row.error?.message || row.message || row.result || 'Kimi Code 执行失败';
      } else if (row.type === 'result' && typeof row.result === 'string') {
        answer = row.result;
      } else if (row.role === 'assistant' || row.type === 'assistant' || row.type === 'message') {
        const extracted = extractContentText(row.content ?? row.message?.content);
        if (extracted) answer = extracted;
      } else if (typeof row.text === 'string' && !row.role) {
        answer += row.text;
      }
    }
    if (failure) {
      if (AUTH_ERROR_RE.test(failure)) throw authError('kimicode');
      throw err(`Kimi Code 执行失败：${failure}`, 'AGENT_ERROR');
    }
    return { answer: answer.trim(), meta: { sessionId: sid } };
  }

  if (id === 'antigravity' || id === 'zcode') {
    const trimmed = text.trim();
    const firstBrace = trimmed.indexOf('{');
    const full = tryJson(trimmed) || (firstBrace > 0 ? tryJson(trimmed.slice(firstBrace)) : null);
    const rows = full ? [full] : parseJsonLines(text);
    if (!rows.length) {
      if (AUTH_ERROR_RE.test(text)) throw authError(id);
      return { answer: text.trim(), meta: {} };
    }
    let answer = '', sid = '', usage, failure = '';
    for (const row of rows) {
      const resObj = row.result && typeof row.result === 'object' ? row.result : null;
      const su = row.step_update && typeof row.step_update === 'object' ? row.step_update : null;
      const foundSid = row.sessionId || row.session_id || row.conversation_id || resObj?.conversation_id || su?.conversation_id;
      if (foundSid) sid = foundSid;
      if (row.is_error || row.status === 'error' || row.type === 'error' || row.type === 'turn.failed'
        || resObj?.is_error || resObj?.status === 'ERROR' || resObj?.status === 'error' || row.event === 'error') {
        failure = row.payload?.error?.message || resObj?.error?.message || resObj?.error || row.error?.message || row.error || row.message || (typeof row.result === 'string' ? row.result : '') || `${AGENTS[id].label} 执行失败`;
      }
      if (typeof row.delta === 'string') answer += row.delta;
      else if (typeof su?.text_delta === 'string') answer += su.text_delta;
      else if (row.type === 'turn.completed' && typeof row.payload?.response === 'string' && row.payload.response.trim()) {
        answer = row.payload.response;
      } else if (resObj && typeof resObj.response === 'string' && resObj.response.trim()) {
        answer = resObj.response;
      } else {
        const candidate = (typeof row.result === 'string' ? row.result : null) ?? row.response ?? row.output ?? row.answer ?? row.text ?? extractContentText(row.content ?? row.message?.content);
        if (typeof candidate === 'string' && candidate.trim()) answer = candidate;
      }
      const u = row.usage || resObj?.usage || su?.usage || row.payload?.usage || row.stats;
      if (u && (Number.isFinite(u.input_tokens ?? u.inputTokens ?? u.prompt_tokens) || Number.isFinite(u.output_tokens ?? u.outputTokens ?? u.completion_tokens))) {
        usage = {
          in: Number(u.input_tokens ?? u.inputTokens ?? u.prompt_tokens) || 0,
          out: Number(u.output_tokens ?? u.outputTokens ?? u.completion_tokens) || 0,
          cacheRead: Number(u.cache_read_input_tokens ?? u.cache_read_tokens ?? u.cached_input_tokens ?? u.cacheReadTokens ?? u.cacheRead) || 0,
          cacheWrite: Number(u.cache_creation_input_tokens ?? u.cache_write_tokens ?? u.cacheWriteTokens ?? u.cacheWrite) || 0,
        };
      }
    }
    if (failure) {
      if (AUTH_ERROR_RE.test(String(failure))) throw authError(id);
      throw err(`${AGENTS[id].label} 执行失败：${failure}`, 'AGENT_ERROR');
    }
    return { answer: answer.trim(), meta: { sessionId: sid, ...(usage ? { usage, cacheRead: usage.cacheRead, cacheWrite: usage.cacheWrite } : {}) } };
  }

  return { answer: text.trim(), meta: {} };
}

export async function run({
  agent, prompt, sessionId, resume = false, notesDir = '', excludeDirs = [], excludePaths = [], excludeUrlKey = '',
  profile = 'safe', maxTurns = 12, timeoutMs = 240000, env = {}, proxyUrl = '', onProgress, onEvent, signal,
  connectionTest = false, contextKey, continuationPrompt, expectedSessionId, contextState, bin,
}) {
  if (signal?.aborted) throw err('已取消', 'ABORTED');
  const a = AGENTS[agent];
  if (!a) throw err(`未知 agent：${agent}`, 'BAD_AGENT');
  const runtimeEnv = childEnv(env, proxyUrl);
  const executable = resolveAgentBinary(agent, runtimeEnv, bin) || bin || a.bin;

  if (profile === 'safe' && a.safeSupport === 'unsupported' && !(agent === 'dsh' && connectionTest)) {
    throw err(`${a.label} 不支持安全档，仅可在高级完整权限中使用`, 'AGENT_SAFE_UNSUPPORTED');
  }
  if (agent === 'codex') {
    try {
      const result = await runCodex({ prompt, continuationPrompt, expectedSessionId,
        contextKey, contextState, bin: executable, env: runtimeEnv, profile, notesDir,
        excludeDirs, excludePaths, excludeUrlKey,
        timeoutMs, signal, onEvent, connectionTest });
      return { ...result, agent };
    } catch (error) {
      if (error.code !== 'CODEX_UNSUPPORTED' || error.submitted !== false) throw error;
      onEvent?.({ type: 'status', text: '当前 Codex 使用兼容模式…' });
      sessionId = undefined;
      resume = false;
    }
  }
  if (agent === 'dsh') {
    try {
      const result = await runDsh({ prompt, continuationPrompt, expectedSessionId,
        contextKey, contextState, bin: executable, env: runtimeEnv, profile, notesDir,
        timeoutMs, signal, onEvent, connectionTest });
      return { ...result, agent };
    } catch (error) {
      if (connectionTest || error.code !== 'DSH_UNSUPPORTED' || error.submitted !== false) throw error;
      onEvent?.({ type: 'status', text: '当前 DSH 使用兼容模式…' });
      sessionId = undefined;
      resume = false;
    }
  }
  const sid = sessionId || (['claude', 'pi'].includes(agent) && profile === 'full' ? randomUUID() : '');
  const spec = argvFor(agent, {
    prompt, sessionId: sid, resume: profile === 'full' && resume, notesDir, maxTurns, profile, connectionTest,
  });
  const { argv, stdin, emptyCwd = false, isolateCodexHome = false } = spec;
  if (!stdin && prompt.length > ARGV_MAX) {
    throw err(
      `${a.label} 当前命令行参数超过 ${ARGV_MAX} 字符上限（本次 ${prompt.length} 字符）。`
      + '请将配置里的「每段字符数」适当调小，或改用支持长流式输入的 Codex / Claude Code。',
      'AGENT_PROMPT_TOO_LONG');
  }

  const tempCwd = emptyCwd ? createSafeEmptyCwd(`contextflow-agent-cwd-${agent}-`) : null;
  const safeCodexHome = isolateCodexHome ? prepareSafeCodexHome(runtimeEnv) : null;
  const effectiveCwd = tempCwd ? tempCwd.path : (spec.cwd || tmpdir());
  const effectiveEnv = safeCodexHome ? safeCodexHome.env : runtimeEnv;
  const cleanupIsolation = () => {
    tempCwd?.cleanup();
    safeCodexHome?.cleanup();
  };

  const startedAt = Date.now();
  const streamObserver = createStreamObserver(agent, onEvent);
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawnAgent(executable, argv, {
        env: effectiveEnv,
        cwd: effectiveCwd,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (e) {
      cleanupIsolation();
      return reject(err(`启动 ${a.bin} 失败：${e.message}`, 'AGENT_SPAWN'));
    }

    let out = '', errBuf = '', done = false, aborted = false, killTimer;
    const terminate = () => {
      terminateTree(child);
      killTimer = setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) terminateTree(child, 'SIGKILL');
      }, 2000);
      killTimer.unref?.();
    };
    const onAbort = () => { if (!done) { aborted = true; terminate(); } };
    signal?.addEventListener('abort', onAbort, { once: true });
    const cleanup = (releaseFiles = false) => {
      clearTimeout(timer); clearTimeout(killTimer); signal?.removeEventListener('abort', onAbort);
      if (releaseFiles) cleanupIsolation();
    };
    child.once('close', () => cleanupIsolation());
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      terminate();
      signal?.removeEventListener('abort', onAbort);
      const tail = errBuf.trim().split('\n').slice(-4).join(' | ').slice(-400);
      reject(err(
        `${a.label} 超过 ${Math.round(timeoutMs / 1000)}s 未返回，已中止`
        + (tail ? `。诊断信息：${tail}` : ''),
        'AGENT_TIMEOUT'));
    }, timeoutMs);

    child.stdout.on('data', (d) => {
      const s = String(d);
      out += s;
      streamObserver.push(s);
    });
    child.stderr.on('data', (d) => {
      const s = String(d);
      errBuf += s;
      if (errBuf.length > 8000) errBuf = errBuf.slice(-8000);
      onProgress?.(s);
    });
    child.on('error', (e) => {
      if (done) return;
      done = true; cleanup(true);
      reject(err(`${a.bin} 执行失败：${e.message}`, 'AGENT_SPAWN'));
    });
    child.on('close', (code) => {
      cleanup(true);
      if (done) return;
      done = true; clearTimeout(timer);
      if (aborted) return reject(err('已取消', 'ABORTED'));
      try {
        const diagnostic = `${out}\n${errBuf}`;
        if (code !== 0 && AUTH_ERROR_RE.test(diagnostic)) {
          throw authError(agent);
        }
        if ((connectionTest || agent === 'codex' || agent === 'dsh') && code !== 0) {
          throw err(`${a.label} 进程异常退出（${code ?? 'signal'}）。请在终端确认 ${a.bin} 能正常运行并已完成登录。`, 'AGENT_ERROR');
        }
        const { answer, meta } = parseOut(agent, out);
        if (!answer) {
          if (AUTH_ERROR_RE.test(diagnostic)) throw authError(agent);
          return reject(err(
            `${a.label} 没有返回内容（退出码 ${code}）${errBuf ? `：${errBuf.trim().slice(-300)}` : ''}`,
            'AGENT_EMPTY'));
        }
        resolve({ answer, agent, sessionId: meta.sessionId || sid, ms: meta.ms ?? (Date.now() - startedAt), ...meta,
          ...(agent === 'dsh' ? { transport: 'dsh-headless', resumed: false } : {}) });
      } catch (e) {
        reject(e.code ? e : err(`解析 ${a.label} 输出失败：${e.message}`, 'AGENT_PARSE'));
      }
    });

    child.stdin.on('error', () => {});
    child.stdin.end(stdin ? prompt : '');
  });
}

export { argvFor as _argvFor, parseOut as _parseOut, createStreamObserver as _createStreamObserver };
