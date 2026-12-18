// 配置与密钥。所有密钥只存在于本地服务，绝不进入扩展/脚本代码（DESIGN.md §1 规则 1）。
//
// 面板里的配置界面通过 GET/POST /config 读写这里。关键约束：
// GET 永不回传任何密钥明文，只回 *Set 布尔位 —— 脚本跑在页面 MAIN world，
// 回传的明文等于交给页面 JS。
import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { normalizeRoot } from './paths.mjs';
import { transformSecrets } from './secrets.mjs';

// CONTEXTFLOW_DIR 供测试指向临时目录 —— 同步层的测试要真实读写库和文件，
// 绝不能碰用户 ~/.contextflow 里的阅读记录和密钥。生产环境不设这个变量。
const EXPLICIT_DIR = String(process.env.CONTEXTFLOW_DIR || '').trim();
export const DIR = EXPLICIT_DIR || join(homedir(), '.contextflow');
const LEGACY_DIR = join(homedir(), '.context_it');   // 改名前的目录
const FILE = join(DIR, 'config.json');

export const AGENT_PROFILE_VERSION = 1;
export const FULL_WARNING = '网页与笔记内容可能通过 Prompt Injection 驱动本地 Agent 执行文件写入、命令、Git、MCP 或网络操作。仅在明确需要时开启完整权限。';
const warningHash = () => createHash('sha256').update(FULL_WARNING).digest('hex').slice(0, 16);

/**
 * 一次性迁移：把改名前的 ~/.context_it 整体搬到 ~/.contextflow。
 * 里面有 config.json（含密钥）和 context.db（阅读记录），不能丢。
 * 只在新目录尚不存在时执行，避免覆盖已有数据。
 * 当环境变量 CONTEXTFLOW_DIR 被显式指定时（隔离测试或自定义数据目录），
 * 严禁把 ~/.context_it 迁移进目标目录（D15）。
 */
export function migrateLegacyDir(directory = DIR, legacyDirectory = LEGACY_DIR, { env = process.env } = {}) {
  const configuredDir = String(env?.CONTEXTFLOW_DIR || '').trim() || EXPLICIT_DIR;
  if (configuredDir && (
    legacyDirectory === LEGACY_DIR
    || directory === DIR
    || resolve(directory) === resolve(configuredDir)
  )) {
    return false;
  }
  if (existsSync(directory) || !existsSync(legacyDirectory)) return false;
  try {
    renameSync(legacyDirectory, directory);
    console.log(`[config] 已迁移 ${legacyDirectory} → ${directory}`);
  } catch (e) {
    // 跨卷等情况下 rename 会失败：退而逐个拷贝
    mkdirSync(directory, { recursive: true });
    for (const f of readdirSync(legacyDirectory)) {
      try { writeFileSync(join(directory, f), readFileSync(join(legacyDirectory, f))); } catch { /* 跳过 */ }
    }
    console.log(`[config] 已拷贝 ${legacyDirectory} → ${directory}（旧目录保留，确认无误后可自行删除）`);
  }
  return true;
}

const DEFAULTS = {
  schemaVersion: 2,
  port: 7317,
  // CORS 白名单。支持 * 通配符（只匹配单个 host 段，不跨 . / :）
  allowedOrigins: [
    'https://arxiv.org',
    'https://*.arxiv.org',
    'http://127.0.0.1:7318',
    'http://localhost:7318',
  ],
  // 放行任意 origin。⚠ 打开后白名单与强制预检两道防线同时失效，
  // 必须同时开 requireToken，否则任何网页都能读写你的全部阅读记录。
  allowAnyOrigin: false,
  requireToken: false,

  translate: {
    preset: '',                               // 服务商预设标识（deepseek | openai | anthropic | ollama 等）
    provider: 'openai',                       // 'openai'（OpenAI 兼容网关）| 'anthropic'
    baseUrl: '',                              // OpenAI 兼容无通用默认地址，必须显式配
    apiKey: '',                               // 留空则回退 env ANTHROPIC_API_KEY（本地 Ollama/LM Studio 免密钥）
    model: '',                                // 用配置界面「获取可选模型」挑
    target: '简体中文',
    thinking: false,                          // 开启推理模式。翻译任务通常不需要，默认关
    contextBudget: 60000,                     // 对话总 token 预算，超了从最旧的历史开始丢
    // 原文段上下文长度：正文按这个大小分段供给，只喂到覆盖当前选区为止。
    // 长文一次全塞会让第一次查询等整篇的 prefill；选区仍在已加载区域内时不追加。
    // **0 表示不带正文上下文** —— 这一个数值同时充当开关，不再另设布尔位。
    chunkChars: 5000,
    // 首段额外附上文章结尾的一小段。速览要判断"结论是什么"，只看开头往往抓不到；
    // 而全塞进去就回到"第一次查询要等整篇 prefill"的老问题。0 = 不附。
    tailChars: 1000,
  },

  network: {
    proxyUrl: '',                             // 可选本地代理地址，透传给模型请求与本地 Agent
  },

  // 解释的后端：'llm' 走上面那套；'agent' 走本机已装的编码 agent（异步作业）
  explain: { backend: 'llm' },

  // 本地 agent。id 由配置界面「检测」后选择
  agent: {
    id: '',                                   // codex | claude | antigravity | dsh | opencode | kimicode | zcode | pi
    executable: '',                           // optional absolute executable path
    notesDir: '',                             // 授予**只读**访问的笔记库；空则不授权
    maxTurns: 12,
    timeoutMs: 240000,
    env: {},                                  // 需要代理时在这里给（用户的 claude 别名里就带着）
    // 新安装默认 Safe。旧配置的迁移见 migrate()：保留 Full 行为但持续警告。
    profile: 'safe',
    profileSource: 'new-default',              // new-default | legacy-migrated | user
    fullAccessAcknowledgement: null,
  },

  // 同步后端。加新后端见 server/sync.mjs
  sync: { backend: 'markdown', autoSync: false },

  obsidian: {
    vaultPath: '',                 // vault 根目录；配置界面可自动探测
    folder: '/阅读记录',
  },
  markdown: {
    dir: join(homedir(), 'ContextFlow'),   // 零依赖降级：写到普通目录
    folder: '/阅读记录',
  },

  siyuan: {
    origin: 'http://127.0.0.1:6806',
    token: '',
    notebookId: '',                            // 由用户选择，不携带维护者的笔记本 ID
    docPathPrefix: '/阅读记录',
  },
};

/** 深合并（只处理一层嵌套对象，够用且可预期） */
function merge(base, patch) {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = { ...base[k], ...v };
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function readFile() {
  if (!existsSync(FILE)) return {};
  try { return transformSecrets(JSON.parse(readFileSync(FILE, 'utf8')), 'decode'); }
  catch (e) { if (e.code === 'CONFIG_SECRET_LOCKED') throw e; console.warn(`[config] ${FILE} 解析失败，忽略：${e.message}`); return {}; }
}

function write(cfg) {
  mkdirSync(DIR, { recursive: true });
  const temporary = `${FILE}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(transformSecrets(cfg, 'encode'), null, 2) + '\n', { mode: 0o600 });
  renameSync(temporary, FILE);
}

/** 配置迁移。必须在 defaults merge **之前**看原始字段，否则无法分辨旧用户。 */
export function migrate(saved = {}) {
  const t = { ...(saved.translate || {}) };
  if (!t.apiKey && saved.anthropicApiKey) t.apiKey = saved.anthropicApiKey;
  if (!t.target && saved.translateTarget) t.target = saved.translateTarget;
  const agent = { ...(saved.agent || {}) };

  // 用户选择了兼容：已有 agent 配置保持过去的完整权限行为；新用户默认 Safe。
  // legacy Full 不视为已确认 —— UI 持续显示警告；一旦切 Safe，再切 Full 要正常确认。
  if (!agent.profile) {
    if (agent.id) {
      agent.profile = 'full';
      agent.profileSource = 'legacy-migrated';
    } else {
      agent.profile = 'safe';
      agent.profileSource = 'new-default';
    }
    agent.fullAccessAcknowledgement = null;
  }

  if (!['safe', 'full'].includes(agent.profile)) agent.profile = 'safe';
  if (!['new-default', 'legacy-migrated', 'user'].includes(agent.profileSource)) {
    agent.profileSource = 'user';
  }

  const out = { ...saved, schemaVersion: 2, translate: t, agent };
  // 多后端之前的配置只有 siyuan。若已配好思源 token，就不要被新的
  // markdown 默认值悄悄切走后端 —— 那会让用户以为同步坏了。
  if (!saved.sync && saved.siyuan?.token) out.sync = { backend: 'siyuan' };
  return out;
}

export function fullAckValid(agent) {
  if (agent?.profile !== 'full') return false;
  if (agent.profileSource === 'legacy-migrated') return true;  // 兼容旧行为，但 UI 仍警告
  return fullAckRecorded(agent);
}

function fullAckRecorded(agent) {
  const a = agent?.fullAccessAcknowledgement;
  return !!a && a.version === AGENT_PROFILE_VERSION && a.agentId === agent.id
    && a.warningHash === warningHash() && Number.isFinite(a.acceptedAt);
}

export function loadConfig() {
  migrateLegacyDir();
  mkdirSync(DIR, { recursive: true });
  const saved = migrate(readFile());
  const cfg = merge(DEFAULTS, saved);
  if (!cfg.token) cfg.token = randomBytes(24).toString('base64url');
  if (!existsSync(FILE) || !saved.token) write(cfg);
  // env 只作兜底，不写回文件
  if (!cfg.translate.apiKey && process.env.ANTHROPIC_API_KEY) {
    cfg.translate.apiKey = process.env.ANTHROPIC_API_KEY;
  }
  return cfg;
}

/** 应用来自配置界面的补丁并落盘。返回新配置（内存态）。 */
export function saveConfig(patch) {
  const current = merge(DEFAULTS, migrate(readFile()));
  // 空字符串表示「不改动该密钥」，避免界面回显为空时把已存的 key 清掉
  if (patch?.translate && patch.translate.apiKey === '') delete patch.translate.apiKey;
  if (patch?.siyuan && patch.siyuan.token === '') delete patch.siyuan.token;
  const next = merge(current, patch);
  // Explicit credentials and binary overrides belong to one CLI, not to the
  // dropdown as a whole. Switching Agent must not inherit another CLI's env.
  if (patch?.agent && Object.hasOwn(patch.agent, 'id') && patch.agent.id !== current.agent.id) {
    if (!Object.hasOwn(patch.agent, 'env')) next.agent.env = {};
    if (!Object.hasOwn(patch.agent, 'executable')) next.agent.executable = '';
  }
  if (patch?.agent && Object.hasOwn(patch.agent, 'codexHome')) {
    const value = patch.agent.codexHome;
    const invalidHome = () => Object.assign(new Error('Codex 配置目录请填写绝对路径，或使用 ~/ 开头的用户目录'), { code: 'BAD_AGENT_HOME' });
    if (typeof value !== 'string' || value.length > 4096 || /[\u0000-\u001f\u007f]/.test(value)) throw invalidHome();
    let home;
    try { home = normalizeRoot(value); } catch { throw invalidHome(); }
    if (home && next.agent.id !== 'codex') throw invalidHome();
    if (next.agent.id === 'codex') {
      next.agent.env = { ...next.agent.env };
      if (home) next.agent.env.CODEX_HOME = home;
      else delete next.agent.env.CODEX_HOME;
    }
  }
  // This public form field is an adapter, never a second persisted setting.
  delete next.agent.codexHome;
  next.network = { proxyUrl: validateProxyUrl(next.network?.proxyUrl || '') };
  next.sync = { backend: next.sync.backend, autoSync: !!next.sync?.autoSync };
  next.translate = { ...next.translate, preset: typeof next.translate?.preset === 'string' ? next.translate.preset.trim().slice(0, 40) : '' };
  next.markdown.dir = normalizeRoot(next.markdown.dir);
  next.obsidian.vaultPath = normalizeRoot(next.obsidian.vaultPath);
  next.agent.notesDir = normalizeRoot(next.agent.notesDir);
  next.agent.executable = normalizeRoot(next.agent.executable || '');
  next.schemaVersion = 2;
  next.agent.profile = ['safe', 'full'].includes(next.agent.profile) ? next.agent.profile : 'safe';
  // profileSource 是服务端所有的迁移状态，不能信任页面传来的 legacy-migrated。
  const preservesLegacy = current.agent.profile === 'full'
    && current.agent.profileSource === 'legacy-migrated'
    && next.agent.profile === 'full' && next.agent.id === current.agent.id;
  next.agent.profileSource = preservesLegacy
    ? 'legacy-migrated'
    : (next.agent.profile === 'safe' && current.agent.profileSource === 'new-default'
      ? 'new-default' : 'user');
  // legacy Full 只有在原配置仍是 legacy-migrated 且 agent 未变时才被豁免。一旦用户切
  // 到 Safe 或换 agent，之后再开 Full 必须带有效确认。
  if (next.agent.profile === 'full' && !fullAckValid(next.agent)) {
    throw Object.assign(new Error('开启 Agent 完整权限前必须确认高级风险'), { code: 'AGENT_FULL_ACK' });
  }
  if (patch?.agent?.profile === 'safe') {
    next.agent.fullAccessAcknowledgement = null;
  }
  next.token = current.token;                 // 服务鉴权 token 不允许从界面改
  next.port = current.port;                   // 改端口需重启，不从界面改
  write(next);
  if (!next.translate.apiKey && process.env.ANTHROPIC_API_KEY) {
    next.translate.apiKey = process.env.ANTHROPIC_API_KEY;
  }
  return next;
}

export function validateProxyUrl(raw = '') {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  if (value.length > 512 || /[\u0000-\u0020\u007f]/.test(value)) {
    throw Object.assign(new Error('代理地址格式无效，请填写如 http://127.0.0.1:7890 的有效地址'), { code: 'BAD_PROXY_URL' });
  }
  try {
    const u = new URL(value);
    if (!['http:', 'https:', 'socks5:', 'socks5h:'].includes(u.protocol) || u.search || u.hash) throw new Error('invalid');
    return value;
  } catch {
    throw Object.assign(new Error('代理地址格式无效，请填写 http://、https:// 或 socks5:// 开头的地址'), { code: 'BAD_PROXY_URL' });
  }
}

export function isLocalOpenAIEndpoint(translate = {}) {
  if (translate?.provider !== 'openai' || !translate?.baseUrl) return false;
  try {
    const u = new URL(String(translate.baseUrl).trim());
    return ['http:', 'https:'].includes(u.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname.toLowerCase());
  } catch { return false; }
}

/** 交给前端的安全视图：不含任何密钥明文 */
export function publicView(cfg) {
  return {
    explain: { backend: cfg.explain?.backend || 'llm' },
    network: { proxyUrl: cfg.network?.proxyUrl || '' },
    agent: {
      id: cfg.agent?.id || '',
      executable: cfg.agent?.executable || '',
      codexHome: cfg.agent?.id === 'codex' && typeof cfg.agent?.env?.CODEX_HOME === 'string' ? cfg.agent.env.CODEX_HOME : '',
      codexDefaultHome: process.env.CODEX_HOME || join(homedir(), '.codex'),
      notesDir: cfg.agent?.notesDir || '',
      maxTurns: cfg.agent?.maxTurns ?? 12,
      timeoutMs: cfg.agent?.timeoutMs ?? 240000,
      profile: cfg.agent?.profile || 'safe',
      profileSource: cfg.agent?.profileSource || 'new-default',
      fullAccessAcknowledged: fullAckRecorded(cfg.agent),
      fullWarning: FULL_WARNING,
      fullWarningVersion: AGENT_PROFILE_VERSION,
      fullWarningHash: warningHash(),
    },
    translate: {
      preset: cfg.translate?.preset || '',
      provider: cfg.translate.provider,
      baseUrl: cfg.translate.baseUrl,
      model: cfg.translate.model,
      target: cfg.translate.target,
      thinking: !!cfg.translate.thinking,
      chunkChars: cfg.translate.chunkChars ?? 5000,
      tailChars: cfg.translate.tailChars ?? 1000,
      apiKeySet: !!cfg.translate.apiKey,
      apiKeyFromEnv: !cfg.translate.apiKey ? false
        : cfg.translate.apiKey === process.env.ANTHROPIC_API_KEY,
    },
    sync: { backend: cfg.sync.backend, autoSync: !!cfg.sync?.autoSync },
    obsidian: { vaultPath: cfg.obsidian.vaultPath, folder: cfg.obsidian.folder },
    markdown: { dir: cfg.markdown.dir, folder: cfg.markdown.folder },
    siyuan: {
      origin: cfg.siyuan.origin,
      notebookId: cfg.siyuan.notebookId,
      docPathPrefix: cfg.siyuan.docPathPrefix,
      tokenSet: !!cfg.siyuan.token,
    },
    security: { allowAnyOrigin: cfg.allowAnyOrigin, requireToken: cfg.requireToken },
    configPath: FILE,
  };
}

export const CONFIG_PATH = FILE;

/** Only configuration completeness; this does not assert model connectivity or billing. */
export function setupStatus(cfg) {
  const t = cfg.translate || {};
  const llmConfigured = !!((t.apiKey || isLocalOpenAIEndpoint(t)) && t.model && (t.provider === 'anthropic' || t.baseUrl));
  const explainConfigured = cfg.explain?.backend === 'agent' ? !!cfg.agent?.id : llmConfigured;
  return { llmConfigured, explainConfigured };
}
