// Zero-Desktop 直连配置管理（仅在受信任扩展上下文 chrome.storage.local 中读写）。
//
// 安全不变量（与 server/config.mjs 对齐）：
//   1. getDirectConfigPublic() 永不返回 apiKey / token 明文，只返回 *Set 布尔位
//   2. saveDirectConfig() 中留空 apiKey / token 保留旧密钥，除非显式传 clearApiKey / clearToken
//   3. hostPatternForBaseUrl() 严格拒绝非 http(s)、凭据 URL、畸形地址与除回环外的私网 IP
import { LLM_PRESETS, findPreset, findPresetForConfig } from '../core/llm-presets.js';

export { LLM_PRESETS, findPreset, findPresetForConfig };

export const DIRECT_CONFIG_STORAGE_KEY = 'directConfig';
export const VALID_MODES = Object.freeze(['auto', 'direct', 'desktop']);
export const VALID_PROVIDERS = Object.freeze(['openai', 'anthropic']);

export const DEFAULT_DIRECT_CONFIG = Object.freeze({
  mode: 'auto',
  llm: Object.freeze({
    preset: '',
    provider: 'openai',
    baseUrl: '',
    apiKey: '',
    model: '',
    enabled: false,
  }),
  siyuan: Object.freeze({
    origin: 'http://127.0.0.1:6806',
    token: '',
    notebookId: '',
    docPathPrefix: '/ContextFlow',
    enabled: false,
  }),
});

const CTRL_OR_SPACE_RE = /[\u0000-\u0020\u007f]/;

function configError(message, code = 'BAD_DIRECT_CONFIG') {
  return Object.assign(new Error(message), { code });
}

function parseIpv4(hostname) {
  const parts = hostname.split('.');
  if (parts.length !== 4) return null;
  const nums = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums;
}

function isDisallowedIpv4(octets) {
  const [a, b] = octets;
  if (a === 127) return !(octets[1] === 0 && octets[2] === 0 && octets[3] === 1);
  if (a === 0) return true;                            // 0.0.0.0/8 unspecified
  if (a === 10) return true;                           // 10.0.0.0/8 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true;   // 100.64.0.0/10 CGNAT
  if (a === 169 && b === 254) return true;             // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;    // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 168) return true;             // 192.168.0.0/16 RFC1918
  if (a === 192 && b === 0 && (octets[2] === 0 || octets[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;                           // multicast / reserved / broadcast
  return false;
}

function isDisallowedIpv6(hostname) {
  const inner = hostname.slice(1, -1).toLowerCase();
  // Reject all IPv6 literals for external APIs except rejected private ranges;
  // IPv6 private/link-local/ULA/unspecified/IPv4-mapped/multicast are always blocked.
  if (inner === '::1') return true; // Chrome match patterns do not reliably match IPv6 literals; use 127.0.0.1/localhost
  if (inner === '::' || inner === '0:0:0:0:0:0:0:0') return true;
  if (inner.startsWith('::ffff:')) return true;        // IPv4-mapped IPv6
  if (/^f[cd][0-9a-f]{2}:/.test(inner)) return true;   // fc00::/7 ULA
  if (/^fe[89ab][0-9a-f]:/.test(inner)) return true;   // fe80::/10 link-local
  if (/^ff[0-9a-f]{2}:/.test(inner)) return true;      // ff00::/8 multicast
  return false;
}

export function isLoopbackHostname(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === '127.0.0.1' || h === 'localhost';
}

export function isLoopbackBaseUrl(baseUrl) {
  const raw = String(baseUrl || '').trim();
  if (!raw || CTRL_OR_SPACE_RE.test(raw)) return false;
  try {
    const u = new URL(raw);
    return (u.protocol === 'http:' || u.protocol === 'https:') && isLoopbackHostname(u.hostname);
  } catch {
    return false;
  }
}

/** 静态 host_permissions 已覆盖 http://127.0.0.1/*；http://localhost/* 走按需 optional_host_permissions。 */
export function isStaticLoopbackBaseUrl(baseUrl) {
  const raw = String(baseUrl || '').trim();
  if (!raw || CTRL_OR_SPACE_RE.test(raw)) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' && u.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

/**
 * 将 Base URL 规范化为 Chrome optional_host_permissions 所需的源模式（不含端口与路径）：
 *   https://api.deepseek.com/v1 -> https://api.deepseek.com/*
 *   http://127.0.0.1:11434/v1   -> http://127.0.0.1/*
 * 拒绝非 http(s)、携带认证信息、畸形 URL，以及除 127.0.0.1/localhost 外的私网与局域网地址。
 */
export function hostPatternForBaseUrl(baseUrl) {
  if (typeof baseUrl !== 'string') {
    throw configError('服务地址必须是字符串 / Base URL must be a string', 'BAD_BASE_URL');
  }
  const raw = baseUrl.trim();
  if (!raw || raw.length > 2048 || CTRL_OR_SPACE_RE.test(raw)) {
    throw configError('服务地址格式无效 / Invalid base URL', 'BAD_BASE_URL');
  }
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw configError('服务地址格式无效，请填写 http:// 或 https:// 开头的完整地址 / Malformed base URL', 'BAD_BASE_URL');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw configError('仅支持 http:// 或 https:// 协议 / Only http(s) URLs are allowed', 'BAD_BASE_URL');
  }
  if (u.username || u.password) {
    throw configError('服务地址不得包含用户名或密码 / Credentials in URL are not allowed', 'BAD_BASE_URL');
  }
  if (u.search || u.hash) {
    throw configError('服务地址不得包含查询参数或锚点 / Query and hash are not allowed in base URL', 'BAD_BASE_URL');
  }
  const hostname = u.hostname.toLowerCase();
  if (!hostname || hostname.includes('*')) {
    throw configError('服务主机名无效 / Invalid hostname', 'BAD_BASE_URL');
  }

  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    if (isDisallowedIpv6(hostname)) {
      throw configError('不允许使用该 IPv6 地址，本机服务请使用 127.0.0.1 或 localhost / Disallowed IPv6 host', 'BAD_BASE_URL');
    }
    return `${u.protocol}//${hostname}/*`;
  }

  const ipv4 = parseIpv4(hostname);
  if (ipv4) {
    if (isDisallowedIpv4(ipv4)) {
      throw configError('不允许访问局域网或保留 IP 地址，本机请使用 127.0.0.1 / Private LAN IPs are not allowed', 'BAD_BASE_URL');
    }
    return `${u.protocol}//${hostname}/*`;
  }

  if (hostname === 'localhost') {
    return `${u.protocol}//localhost/*`;
  }

  if (
    !hostname.includes('.')
    || hostname.startsWith('.')
    || hostname.endsWith('.')
    || hostname.includes('..')
    || hostname.endsWith('.local')
    || hostname.endsWith('.internal')
    || hostname.endsWith('.localhost')
  ) {
    throw configError('不允许使用局域网或无后缀主机名 / Private or single-label hostnames are not allowed', 'BAD_BASE_URL');
  }

  return `${u.protocol}//${hostname}/*`;
}

function resolveStorage(storage) {
  const target = storage || globalThis.chrome?.storage?.local;
  if (!target || typeof target.get !== 'function' || typeof target.set !== 'function') {
    throw configError('扩展私有存储不可用 / Extension storage is unavailable', 'STORAGE_UNAVAILABLE');
  }
  return target;
}

function normalizeDocPathPrefix(raw) {
  const s = String(raw ?? '').trim().replace(/\\+/g, '/').replace(/\/+/g, '/');
  if (!s) return '/ContextFlow';
  if (s === '/') return '/';
  const withSlash = s.startsWith('/') ? s : `/${s}`;
  const trimmed = withSlash.replace(/\/+$/, '');
  return trimmed || '/';
}

function normalizeSiYuanOrigin(raw) {
  const s = String(raw ?? '').trim().replace(/\/+$/, '');
  if (!s) return DEFAULT_DIRECT_CONFIG.siyuan.origin;
  hostPatternForBaseUrl(s);
  return s;
}

export function normalizeDirectConfig(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mode = VALID_MODES.includes(src.mode) ? src.mode : 'auto';

  const rawLlm = src.llm && typeof src.llm === 'object' ? src.llm : {};
  const presetId = typeof rawLlm.preset === 'string' && LLM_PRESETS.some((p) => p.id === rawLlm.preset)
    ? rawLlm.preset
    : '';
  const presetObj = presetId ? findPreset(presetId) : null;
  const provider = VALID_PROVIDERS.includes(rawLlm.provider)
    ? rawLlm.provider
    : (presetObj?.provider || 'openai');
  const baseUrl = typeof rawLlm.baseUrl === 'string'
    ? rawLlm.baseUrl.trim().replace(/\/+$/, '')
    : (presetObj?.baseUrl || '');
  const apiKey = typeof rawLlm.apiKey === 'string' ? rawLlm.apiKey.trim() : '';
  const model = typeof rawLlm.model === 'string'
    ? rawLlm.model.trim()
    : (presetObj?.defaultModel || '');
  const llmEnabled = Boolean(rawLlm.enabled);

  const rawSy = src.siyuan && typeof src.siyuan === 'object' ? src.siyuan : {};
  let origin = DEFAULT_DIRECT_CONFIG.siyuan.origin;
  if (typeof rawSy.origin === 'string' && rawSy.origin.trim()) {
    try {
      origin = normalizeSiYuanOrigin(rawSy.origin);
    } catch {
      origin = DEFAULT_DIRECT_CONFIG.siyuan.origin;
    }
  }
  const token = typeof rawSy.token === 'string' ? rawSy.token.trim() : '';
  const notebookId = typeof rawSy.notebookId === 'string' ? rawSy.notebookId.trim() : '';
  const docPathPrefix = typeof rawSy.docPathPrefix === 'string' && rawSy.docPathPrefix.trim()
    ? normalizeDocPathPrefix(rawSy.docPathPrefix)
    : DEFAULT_DIRECT_CONFIG.siyuan.docPathPrefix;
  const syEnabled = Boolean(rawSy.enabled);

  return {
    mode,
    llm: {
      preset: presetId || findPresetForConfig({ provider, baseUrl }),
      provider,
      baseUrl,
      apiKey,
      model,
      enabled: llmEnabled,
    },
    siyuan: {
      origin,
      token,
      notebookId,
      docPathPrefix,
      enabled: syEnabled,
    },
  };
}

export function isDirectLlmConfigured(llm = {}) {
  if (!llm || llm.enabled === false) return false;
  if (!llm.model) return false;
  if (llm.provider === 'anthropic') return Boolean(llm.apiKey);
  if (!llm.baseUrl) return false;
  return Boolean(llm.apiKey || isLoopbackBaseUrl(llm.baseUrl));
}

export function isDirectSiYuanConfigured(siyuan = {}) {
  if (!siyuan || siyuan.enabled === false) return false;
  return Boolean(siyuan.origin && siyuan.token && siyuan.notebookId);
}

/** 绝对不含任何密钥明文的公开视图（安全返回给设置页与内容脚本）。 */
export function toPublicDirectConfig(cfg) {
  const norm = normalizeDirectConfig(cfg);
  return {
    mode: norm.mode,
    llm: {
      preset: norm.llm.preset,
      provider: norm.llm.provider,
      baseUrl: norm.llm.baseUrl,
      model: norm.llm.model,
      enabled: norm.llm.enabled,
      apiKeySet: Boolean(norm.llm.apiKey),
      isLocal: isLoopbackBaseUrl(norm.llm.baseUrl),
      configured: isDirectLlmConfigured(norm.llm),
    },
    siyuan: {
      origin: norm.siyuan.origin,
      notebookId: norm.siyuan.notebookId,
      docPathPrefix: norm.siyuan.docPathPrefix,
      enabled: norm.siyuan.enabled,
      tokenSet: Boolean(norm.siyuan.token),
      configured: isDirectSiYuanConfigured(norm.siyuan),
    },
  };
}

/** 仅限受信任后台（Service Worker）内部调用：返回包含密钥的完整规范配置。 */
export async function getDirectConfig(storage) {
  const target = resolveStorage(storage);
  const stored = await target.get(DIRECT_CONFIG_STORAGE_KEY);
  return normalizeDirectConfig(stored?.[DIRECT_CONFIG_STORAGE_KEY]);
}

/** 对外安全读取：永不返回 apiKey 或 token 明文。 */
export async function getDirectConfigPublic(storage) {
  return toPublicDirectConfig(await getDirectConfig(storage));
}

/**
 * 合并保存直连配置，严格校验输入并保护已有密钥：
 *   - 留空 apiKey/token 默认保留原密钥
 *   - 仅当显式传入 clearApiKey: true / clearToken: true 时才清空对应密钥
 * 返回公开视图（不含密钥明文）。
 */
export async function saveDirectConfig(storage, patch = {}) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw configError('配置补丁格式无效 / Invalid direct config patch');
  }
  const target = resolveStorage(storage);
  const current = await getDirectConfig(target);

  let mode = current.mode;
  if (Object.hasOwn(patch, 'mode')) {
    if (!VALID_MODES.includes(patch.mode)) {
      throw configError(`不支持的运行模式：${patch.mode} / Unsupported mode`);
    }
    mode = patch.mode;
  }

  const nextLlm = { ...current.llm };
  if (patch.llm !== undefined) {
    if (!patch.llm || typeof patch.llm !== 'object' || Array.isArray(patch.llm)) {
      throw configError('llm 配置格式无效 / Invalid llm config');
    }
    const p = patch.llm;
    const presetChanged = Object.hasOwn(p, 'preset') && p.preset !== current.llm.preset;
    if (Object.hasOwn(p, 'preset')) {
      const pid = String(p.preset ?? '').trim();
      if (pid && !LLM_PRESETS.some((item) => item.id === pid)) {
        throw configError(`未知模型预设：${pid} / Unknown LLM preset`);
      }
      nextLlm.preset = pid;
      const presetObj = pid ? findPreset(pid) : null;
      if (presetObj && presetChanged) {
        if (!Object.hasOwn(p, 'provider')) nextLlm.provider = presetObj.provider;
        if (!Object.hasOwn(p, 'baseUrl') && presetObj.baseUrl) nextLlm.baseUrl = presetObj.baseUrl;
        if (!Object.hasOwn(p, 'model') && !nextLlm.model && presetObj.defaultModel) nextLlm.model = presetObj.defaultModel;
      }
    }
    if (Object.hasOwn(p, 'provider')) {
      if (!VALID_PROVIDERS.includes(p.provider)) {
        throw configError(`不支持的模型接口类型：${p.provider} / Unsupported provider`);
      }
      nextLlm.provider = p.provider;
    }
    if (Object.hasOwn(p, 'baseUrl')) {
      const trimmed = String(p.baseUrl ?? '').trim().replace(/\/+$/, '');
      if (trimmed) hostPatternForBaseUrl(trimmed);
      nextLlm.baseUrl = trimmed;
    }
    if (Object.hasOwn(p, 'model')) {
      nextLlm.model = String(p.model ?? '').trim().slice(0, 256);
    }
    if (Object.hasOwn(p, 'enabled')) {
      nextLlm.enabled = Boolean(p.enabled);
    }
    if (p.clearApiKey === true) {
      nextLlm.apiKey = '';
    } else if (Object.hasOwn(p, 'apiKey')) {
      const incomingKey = String(p.apiKey ?? '').trim();
      if (incomingKey) nextLlm.apiKey = incomingKey;
    }
    if (!Object.hasOwn(p, 'preset')) {
      nextLlm.preset = findPresetForConfig(nextLlm);
    }
  }

  const nextSiyuan = { ...current.siyuan };
  if (patch.siyuan !== undefined) {
    if (!patch.siyuan || typeof patch.siyuan !== 'object' || Array.isArray(patch.siyuan)) {
      throw configError('siyuan 配置格式无效 / Invalid siyuan config');
    }
    const s = patch.siyuan;
    if (Object.hasOwn(s, 'origin')) {
      nextSiyuan.origin = normalizeSiYuanOrigin(s.origin);
    }
    if (Object.hasOwn(s, 'notebookId')) {
      nextSiyuan.notebookId = String(s.notebookId ?? '').trim().slice(0, 128);
    }
    if (Object.hasOwn(s, 'docPathPrefix')) {
      nextSiyuan.docPathPrefix = normalizeDocPathPrefix(s.docPathPrefix);
    }
    if (Object.hasOwn(s, 'enabled')) {
      nextSiyuan.enabled = Boolean(s.enabled);
    }
    if (s.clearToken === true) {
      nextSiyuan.token = '';
    } else if (Object.hasOwn(s, 'token')) {
      const incomingToken = String(s.token ?? '').trim();
      if (incomingToken) nextSiyuan.token = incomingToken;
    }
  }

  const next = { mode, llm: nextLlm, siyuan: nextSiyuan };
  await target.set({ [DIRECT_CONFIG_STORAGE_KEY]: next });
  return toPublicDirectConfig(next);
}

/**
 * 检查是否已拥有该 Base URL 的扩展 host 权限。
 * http://127.0.0.1/* 已由静态 host_permissions 覆盖，无需动态申请；
 * http://localhost/* 及外部 HTTPS 接口通过 optional_host_permissions 按需校验。
 */
export async function hasHostPermission(baseUrl, chromeApi = globalThis.chrome) {
  const pattern = hostPatternForBaseUrl(baseUrl);
  if (isStaticLoopbackBaseUrl(baseUrl)) return true;
  if (!chromeApi?.permissions?.contains) return false;
  return Boolean(await chromeApi.permissions.contains({ origins: [pattern] }));
}

/**
 * 按需为外部 LLM API 或 localhost 源申请 optional_host_permissions（必须在用户手势上下文中调用）。
 * http://127.0.0.1/* 直接放行，不触发权限弹窗。
 */
export async function ensureHostPermission(baseUrl, chromeApi = globalThis.chrome) {
  const pattern = hostPatternForBaseUrl(baseUrl);
  if (isStaticLoopbackBaseUrl(baseUrl)) return true;
  if (await hasHostPermission(baseUrl, chromeApi)) return true;
  if (!chromeApi?.permissions?.request) return false;
  return Boolean(await chromeApi.permissions.request({ origins: [pattern] }));
}

/** 根据模式与桌面配对状态计算实际生效执行通道。 */
export function resolveExecutionMode(directConfig, { desktopPaired = false } = {}) {
  const norm = normalizeDirectConfig(directConfig);
  if (norm.mode === 'desktop') return 'desktop';
  if (norm.mode === 'direct') return 'direct';
  if (desktopPaired) return 'desktop';
  if (isDirectLlmConfigured(norm.llm) || isDirectSiYuanConfigured(norm.siyuan)) return 'direct';
  return 'unconfigured';
}
