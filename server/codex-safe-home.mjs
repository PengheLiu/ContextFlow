// Build a ContextFlow-managed isolated CODEX_HOME and empty working directory
// for Codex Safe sessions. Never reads or logs auth.json contents; only links
// auth.json when present and copies strictly allowlisted model/provider settings
// from config.toml while stripping MCP servers, instructions, plugins, hooks,
// skills, projects, and memories.
import {
  chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync,
  readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// CLI --disable flags accepted by Codex CLI across supported versions.
export const SAFE_CLI_DISABLED_FEATURES = [
  'shell_tool', 'unified_exec', 'js_repl', 'code_mode',
  'code_mode_only', 'js_repl_tools_only', 'multi_agent', 'multi_agent_v2', 'computer_use',
];

// Full feature disable list for isolated config.toml, thread/start config, and
// codex exec -c overrides (config keys tolerate newer/older Codex versions).
export const SAFE_CONFIG_DISABLED_FEATURES = [
  ...SAFE_CLI_DISABLED_FEATURES,
  'unified_exec_tty',
  'apps', 'plugins', 'remote_plugin', 'hooks', 'memories',
  'browser_use', 'browser_use_external', 'browser_use_full_cdp_access',
  'in_app_browser', 'in_app_local_automation',
  'skill_mcp_dependency_install', 'view_image', 'sleep_tool', 'goals',
];

// Non-shell features disabled in codex exec fallback even when notesDir is set.
export const SAFE_EXEC_NON_SHELL_DISABLED_FEATURES = SAFE_CONFIG_DISABLED_FEATURES.filter(
  feature => !['shell_tool', 'unified_exec', 'unified_exec_tty'].includes(feature),
);

const MAX_CONFIG_BYTES = 512 * 1024;

const SAFE_TOP_LEVEL_KEYS = new Set([
  'model',
  'model_provider',
  'model_reasoning_effort',
  'model_reasoning_summary',
  'model_verbosity',
  'model_context_window',
  'model_auto_compact_token_limit',
  'model_auto_compact_token_limit_scope',
  'service_tier',
  'forced_login_method',
  'forced_chatgpt_workspace_id',
  'cli_auth_credentials_store',
  'chatgpt_base_url',
  'oss_provider',
  'local_provider',
  'openai_base_url',
  'wire_api',
  'profile',
  'web_search',
]);

const SAFE_PROFILE_KEYS = new Set([
  'model',
  'model_provider',
  'model_reasoning_effort',
  'model_reasoning_summary',
  'model_verbosity',
  'model_context_window',
  'model_auto_compact_token_limit',
  'model_auto_compact_token_limit_scope',
  'service_tier',
  'forced_login_method',
  'forced_chatgpt_workspace_id',
  'chatgpt_base_url',
  'oss_provider',
  'local_provider',
  'openai_base_url',
  'wire_api',
  'web_search',
]);

const SAFE_MODEL_PROVIDER_KEYS = new Set([
  'name',
  'base_url',
  'env_key',
  'env_key_instructions',
  'wire_api',
  'query_params',
  'http_headers',
  'env_http_headers',
  'request_max_retries',
  'stream_max_retries',
  'stream_idle_timeout_ms',
  'requires_openai_auth',
  'experimental_bearer_token',
  'supports_websockets',
  'websocket_base_url',
]);

const SAFE_MODEL_PROVIDER_SUBTABLES = new Set([
  'http_headers',
  'env_http_headers',
  'query_params',
]);

/**
 * Resolve the user's configured source CODEX_HOME from an environment object.
 * Returns null when an explicit env object contains neither CODEX_HOME nor
 * HOME/USERPROFILE (so synthetic unit-test envs never touch real ~/.codex).
 */
export function resolveSourceCodexHome(env = process.env) {
  if (!env || typeof env !== 'object') return null;
  if (typeof env.CODEX_HOME === 'string' && env.CODEX_HOME.trim()) {
    return resolve(tmpdir(), env.CODEX_HOME.trim());
  }
  const userHome = (typeof env.HOME === 'string' && env.HOME.trim())
    || (typeof env.USERPROFILE === 'string' && env.USERPROFILE.trim())
    || '';
  if (!userHome) return null;
  return resolve(tmpdir(), join(userHome, '.codex'));
}

function unescapeBasicString(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\') { out += ch; continue; }
    const next = raw[++i];
    if (next === undefined) break;
    if (next === 'n') out += '\n';
    else if (next === 'r') out += '\r';
    else if (next === 't') out += '\t';
    else if (next === 'b') out += '\b';
    else if (next === 'f') out += '\f';
    else if (next === '"' || next === '\\') out += next;
    else out += next;
  }
  return out;
}

function parseKeyPath(input, start, stopChars) {
  const parts = [];
  let i = start;
  const len = input.length;
  while (i < len) {
    while (i < len && (input[i] === ' ' || input[i] === '\t')) i++;
    if (i >= len) return null;
    let seg = '';
    if (input[i] === '"') {
      i++;
      const begin = i;
      while (i < len && input[i] !== '"') {
        if (input[i] === '\\') i++;
        if (i >= len || input[i] === '\n') return null;
        i++;
      }
      if (i >= len) return null;
      seg = unescapeBasicString(input.slice(begin, i));
      i++;
    } else if (input[i] === '\'') {
      i++;
      const begin = i;
      while (i < len && input[i] !== '\'') {
        if (input[i] === '\n') return null;
        i++;
      }
      if (i >= len) return null;
      seg = input.slice(begin, i);
      i++;
    } else {
      const begin = i;
      while (i < len && /[A-Za-z0-9_-]/.test(input[i])) i++;
      if (i === begin) return null;
      seg = input.slice(begin, i);
    }
    parts.push(seg);
    while (i < len && (input[i] === ' ' || input[i] === '\t')) i++;
    if (i < len && input[i] === '.') { i++; continue; }
    if (stopChars.includes(input[i])) return { parts, next: i };
    return null;
  }
  return null;
}

function consumeTomlValue(text, start) {
  const len = text.length;
  let i = start;
  let depth = 0;
  while (i < len) {
    const ch = text[i];
    if (ch === '"' || ch === '\'') {
      const quote = ch;
      const multi = text[i + 1] === quote && text[i + 2] === quote;
      if (multi) {
        i += 3;
        let closed = false;
        while (i < len) {
          if (quote === '"' && text[i] === '\\') { i += 2; continue; }
          if (text[i] === quote && text[i + 1] === quote && text[i + 2] === quote) {
            i += 3;
            // TOML permits up to 2 extra quote chars inside the closing delimiter.
            let extra = 0;
            while (extra < 2 && text[i] === quote) { i++; extra++; }
            closed = true;
            break;
          }
          i++;
        }
        if (!closed) return null;
      } else {
        i++;
        let closed = false;
        while (i < len) {
          if (quote === '"' && text[i] === '\\') { i += 2; continue; }
          if (text[i] === '\n') return null;
          if (text[i] === quote) { i++; closed = true; break; }
          i++;
        }
        if (!closed) return null;
      }
      continue;
    }
    if (ch === '#') {
      const endOfValue = i;
      while (i < len && text[i] !== '\n') i++;
      if (depth === 0) return { end: endOfValue, next: i < len ? i + 1 : i };
      continue;
    }
    if (ch === '[' || ch === '{') { depth++; i++; continue; }
    if (ch === ']' || ch === '}') {
      if (depth === 0) return null;
      depth--; i++; continue;
    }
    if (ch === '\n' && depth === 0) {
      return { end: i, next: i + 1 };
    }
    i++;
  }
  if (depth !== 0) return null;
  return { end: len, next: len };
}

function formatKeySegment(seg) {
  return /^[A-Za-z0-9_-]+$/.test(seg) ? seg : JSON.stringify(seg);
}

function formatKeyPath(parts) {
  return parts.map(formatKeySegment).join('.');
}

function parseStringScalar(rawValue) {
  const v = rawValue.trim();
  if (v.startsWith('"') && v.endsWith('"') && !v.startsWith('"""') && v.length >= 2) {
    return unescapeBasicString(v.slice(1, -1));
  }
  if (v.startsWith('\'') && v.endsWith('\'') && !v.startsWith('\'\'\'') && v.length >= 2) {
    return v.slice(1, -1);
  }
  return '';
}

function isSafeModelProviderPath(fullPath) {
  if (fullPath[0] !== 'model_providers' || fullPath.length < 3) return false;
  const key = fullPath[2];
  if (!SAFE_MODEL_PROVIDER_KEYS.has(key)) return false;
  if (fullPath.length === 3) return true;
  if (fullPath.length === 4 && SAFE_MODEL_PROVIDER_SUBTABLES.has(key)) return true;
  return false;
}

function isSafeProfilePath(fullPath) {
  return fullPath[0] === 'profiles' && fullPath.length === 3 && SAFE_PROFILE_KEYS.has(fullPath[2]);
}

function parseAllowlistedStatements(rawText, { allowTopLevelProfile = true } = {}) {
  const clean = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const len = clean.length;
  let i = 0;
  let section = { path: [], isArray: false };
  const topLevel = [];
  const sections = new Map();
  let referencedProfile = '';

  const addSectionLine = (sectionPath, line) => {
    const header = formatKeyPath(sectionPath);
    if (!sections.has(header)) sections.set(header, []);
    sections.get(header).push(line);
  };

  while (i < len) {
    while (i < len && (clean[i] === ' ' || clean[i] === '\t' || clean[i] === '\n')) i++;
    if (i >= len) break;
    if (clean[i] === '#') {
      while (i < len && clean[i] !== '\n') i++;
      continue;
    }
    if (clean[i] === '[') {
      const isArray = clean[i + 1] === '[';
      const parsed = parseKeyPath(clean, i + (isArray ? 2 : 1), ']');
      if (!parsed) break;
      let j = parsed.next + 1;
      if (isArray) {
        if (clean[j] !== ']') break;
        j++;
      }
      while (j < len && (clean[j] === ' ' || clean[j] === '\t')) j++;
      if (j < len && clean[j] === '#') while (j < len && clean[j] !== '\n') j++;
      if (j < len && clean[j] !== '\n') break;
      section = { path: parsed.parts, isArray };
      i = j < len ? j + 1 : j;
      continue;
    }

    const parsedKey = parseKeyPath(clean, i, '=');
    if (!parsedKey) break;
    let valStart = parsedKey.next + 1;
    while (valStart < len && (clean[valStart] === ' ' || clean[valStart] === '\t')) valStart++;
    const consumed = consumeTomlValue(clean, valStart);
    if (!consumed) break;
    const rawValue = clean.slice(valStart, consumed.end).trim();
    i = consumed.next;
    if (!rawValue || section.isArray) continue;

    const fullPath = [...section.path, ...parsedKey.parts];
    if (section.path.length === 0) {
      if (parsedKey.parts.length === 1 && SAFE_TOP_LEVEL_KEYS.has(parsedKey.parts[0])) {
        const key = parsedKey.parts[0];
        if (key === 'profile') {
          if (!allowTopLevelProfile) continue;
          const profName = parseStringScalar(rawValue);
          if (profName && /^[A-Za-z0-9._-]+$/.test(profName)) referencedProfile = profName;
          else continue;
        }
        topLevel.push(`${formatKeySegment(key)} = ${rawValue}`);
      } else if (isSafeModelProviderPath(fullPath)) {
        topLevel.push(`${formatKeyPath(parsedKey.parts)} = ${rawValue}`);
      } else if (isSafeProfilePath(fullPath)) {
        topLevel.push(`${formatKeyPath(parsedKey.parts)} = ${rawValue}`);
      }
    } else if (isSafeModelProviderPath(fullPath)) {
      addSectionLine(section.path, `${formatKeyPath(parsedKey.parts)} = ${rawValue}`);
    } else if (isSafeProfilePath(fullPath)) {
      addSectionLine(section.path, `${formatKeyPath(parsedKey.parts)} = ${rawValue}`);
    }
  }

  return { topLevel, sections, referencedProfile };
}

export function buildSafePolicyToml() {
  const featureLines = [
    ...SAFE_CONFIG_DISABLED_FEATURES.map(feature => `${feature} = false`),
    'skip_host_skill_discovery = true',
  ];
  return [
    'sandbox_mode = "read-only"',
    'approval_policy = "never"',
    'project_doc_max_bytes = 0',
    'project_doc_fallback_filenames = []',
    'allow_login_shell = false',
    'check_for_update_on_startup = false',
    '',
    '[history]',
    'persistence = "none"',
    '',
    '[mcp_servers]',
    '',
    '[features]',
    ...featureLines,
    '',
  ].join('\n');
}

/**
 * Sanitize a user's Codex config.toml for Safe execution:
 * keeps only allowlisted model/provider/reasoning/profile entries and appends
 * hard-locked Safe policy overrides (no MCP servers, no project docs, no
 * memories/plugins/apps/hooks/shell/exec).
 */
export function sanitizeCodexConfigToml(rawText = '', { includeSafePolicy = true } = {}) {
  const { topLevel, sections, referencedProfile } = parseAllowlistedStatements(rawText, {
    allowTopLevelProfile: includeSafePolicy,
  });
  const chunks = [];
  if (topLevel.length) chunks.push(topLevel.join('\n'));
  if (includeSafePolicy) {
    chunks.push([
      'sandbox_mode = "read-only"',
      'approval_policy = "never"',
      'project_doc_max_bytes = 0',
      'project_doc_fallback_filenames = []',
      'allow_login_shell = false',
      'check_for_update_on_startup = false',
    ].join('\n'));
  }
  for (const [header, lines] of sections.entries()) {
    if (!lines.length) continue;
    chunks.push(`[${header}]\n${lines.join('\n')}`);
  }
  if (includeSafePolicy) {
    const featureLines = [
      ...SAFE_CONFIG_DISABLED_FEATURES.map(feature => `${feature} = false`),
      'skip_host_skill_discovery = true',
    ];
    chunks.push([
      '[history]',
      'persistence = "none"',
      '',
      '[mcp_servers]',
      '',
      '[features]',
      ...featureLines,
    ].join('\n'));
  }
  return {
    toml: `${chunks.join('\n\n')}\n`,
    referencedProfile,
  };
}

function readConfigIfRegularFile(filePath) {
  try {
    const info = statSync(filePath);
    if (!info.isFile() || info.size > MAX_CONFIG_BYTES) return '';
    return readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

function linkAuthFile(sourceAuth, destAuth) {
  try {
    if (!existsSync(sourceAuth)) return false;
    const real = realpathSync(sourceAuth);
    if (!statSync(real).isFile()) return false;
    try {
      symlinkSync(real, destAuth);
      return true;
    } catch (error) {
      // Windows without Developer Mode may disallow symlinks; copy with 0600 fallback.
      if (process.platform === 'win32' && ['EPERM', 'EACCES'].includes(error.code)) {
        copyFileSync(real, destAuth);
        try { chmodSync(destAuth, 0o600); } catch { /* Windows mode best-effort */ }
        return true;
      }
      return false;
    }
  } catch {
    return false;
  }
}

export function createSafeEmptyCwd(prefix = 'contextflow-safe-cwd-') {
  const path = mkdtempSync(join(tmpdir(), prefix));
  try { chmodSync(path, 0o700); } catch { /* best-effort */ }
  return {
    path,
    cleanup() { try { rmSync(path, { recursive: true, force: true }); } catch { /* ignore */ } },
  };
}

/**
 * Create a fresh ephemeral isolated CODEX_HOME directory for Safe Codex runs.
 * Only auth.json (symlinked, never read) and allowlisted model/provider entries
 * from config.toml are projected into the isolated directory.
 */
export function prepareSafeCodexHome(env = process.env) {
  const root = mkdtempSync(join(tmpdir(), 'contextflow-codex-safe-'));
  try { chmodSync(root, 0o700); } catch { /* best-effort */ }
  const codexHome = join(root, 'codex');
  const xdgConfig = join(root, 'xdg-config');
  const xdgData = join(root, 'xdg-data');
  const xdgCache = join(root, 'xdg-cache');
  for (const dir of [codexHome, xdgConfig, xdgData, xdgCache]) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  const sourceHome = resolveSourceCodexHome(env);
  const rawConfig = sourceHome ? readConfigIfRegularFile(join(sourceHome, 'config.toml')) : '';
  const { toml, referencedProfile } = sanitizeCodexConfigToml(rawConfig, { includeSafePolicy: true });
  writeFileSync(join(codexHome, 'config.toml'), toml, { mode: 0o600 });

  if (sourceHome && referencedProfile && /^[A-Za-z0-9._-]+$/.test(referencedProfile)) {
    const profileFile = `${referencedProfile}.config.toml`;
    const rawProfile = readConfigIfRegularFile(join(sourceHome, profileFile));
    if (rawProfile) {
      const sanitizedProfile = sanitizeCodexConfigToml(rawProfile, { includeSafePolicy: false });
      writeFileSync(join(codexHome, profileFile), sanitizedProfile.toml, { mode: 0o600 });
    }
  }

  let authLinked = false;
  if (sourceHome) {
    authLinked = linkAuthFile(join(sourceHome, 'auth.json'), join(codexHome, 'auth.json'));
  }

  return {
    root,
    codexHome,
    sourceHome,
    authLinked,
    env: {
      ...(env || {}),
      CODEX_HOME: codexHome,
      XDG_CONFIG_HOME: xdgConfig,
      XDG_DATA_HOME: xdgData,
      XDG_CACHE_HOME: xdgCache,
    },
    cleanup() {
      try { rmSync(root, { recursive: true, force: true }); } catch { /* ignore */ }
    },
  };
}
