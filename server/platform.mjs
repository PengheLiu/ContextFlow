// All executable resolution is data-only: never ask a login shell to interpret
// aliases, user-controlled paths or model-generated arguments.
import { accessSync, constants, readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { posix, win32, join } from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';

export function findExecutable(name, { platform = process.platform, env = process.env,
  accessible = file => { try { accessSync(file, constants.X_OK); return statSync(file).isFile(); } catch { return false; } } } = {}) {
  const path = platform === 'win32' ? win32 : posix;
  const searchPath = env.PATH || env.Path || '';
  // npm also creates an extensionless POSIX shell shim on Windows. Prefer
  // native/PATHEXT entries, or we would find that unusable file before .cmd.
  const extensions = platform === 'win32' ? [...(env.PATHEXT || '.EXE;.CMD;.BAT;.COM').split(';'), ''] : [''];
  const roots = /[/\\]/.test(name) ? [''] : searchPath.split(platform === 'win32' ? ';' : ':').filter(Boolean);
  for (const root of roots) for (const ext of extensions) {
    const candidate = root ? path.join(root.replace(/^"|"$/g, ''), name + ext.toLowerCase()) : name + ext.toLowerCase();
    if (accessible(candidate)) return candidate;
  }
  return null;
}

export function userToolSearchDirs({ platform = process.platform, home = homedir(), source = process.env,
  exists = platform === process.platform ? existsSync : () => false,
  readdir = platform === process.platform ? readdirSync : () => [] } = {}) {
  const path = platform === 'win32' ? win32 : posix;
  const dirs = [];
  const addIfExists = candidate => {
    try { if (candidate && exists(candidate)) dirs.push(candidate); } catch { /* ignore unreadable dir */ }
  };
  if (platform === 'win32') {
    const appData = source.APPDATA || path.join(home, 'AppData', 'Roaming');
    const localAppData = source.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    for (const candidate of [
      path.join(appData, 'npm'),
      path.join(localAppData, 'pnpm'),
      path.join(home, '.local', 'bin'),
      path.join(home, '.opencode', 'bin'),
      path.join(home, '.kimi-code', 'bin'),
      path.join(home, '.kimi', 'bin'),
      path.join(home, '.zcode', 'bin'),
      path.join(home, '.bun', 'bin'),
      path.join(home, '.volta', 'bin'),
      path.join(home, '.cargo', 'bin'),
      path.join(localAppData, 'Programs', 'Antigravity', 'resources', 'app', 'bin'),
      path.join(localAppData, 'Programs', 'Antigravity', 'bin'),
    ]) addIfExists(candidate);
  } else {
    if (platform === 'darwin') {
      dirs.push('/opt/homebrew/bin', '/usr/local/bin', path.join(home, '.local', 'bin'));
      addIfExists('/opt/homebrew/sbin');
    } else {
      addIfExists(path.join(home, '.local', 'bin'));
    }
    const nvmNodes = path.join(source.NVM_DIR || path.join(home, '.nvm'), 'versions', 'node');
    try {
      if (exists(nvmNodes)) {
        const versions = readdir(nvmNodes)
          .filter(entry => typeof entry === 'string' && !entry.startsWith('.'))
          .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
        for (const version of versions.slice(0, 3)) addIfExists(path.join(nvmNodes, version, 'bin'));
      }
    } catch { /* ignore nvm scan failure */ }
    for (const candidate of [
      path.join(home, '.volta', 'bin'),
      path.join(home, '.local', 'share', 'fnm', 'aliases', 'default', 'bin'),
      ...(platform === 'darwin' ? [
        path.join(home, 'Library', 'Application Support', 'fnm', 'aliases', 'default', 'bin'),
        path.join(home, 'Library', 'pnpm'),
      ] : []),
      path.join(home, '.local', 'share', 'pnpm'),
      path.join(home, '.bun', 'bin'),
      path.join(home, '.npm-global', 'bin'),
      path.join(home, '.npm-packages', 'bin'),
      path.join(home, '.local', 'share', 'mise', 'shims'),
      path.join(home, '.asdf', 'shims'),
      path.join(home, '.opencode', 'bin'),
      path.join(home, '.kimi-code', 'bin'),
      path.join(home, '.kimi', 'bin'),
      path.join(home, '.zcode', 'bin'),
      path.join(home, '.cargo', 'bin'),
      ...(platform === 'darwin' ? [
        '/Applications/Antigravity.app/Contents/Resources/app/bin',
        path.join(home, 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app', 'bin'),
        path.join(home, '.antigravity', 'antigravity', 'bin'),
      ] : []),
    ]) addIfExists(candidate);
  }
  if (source.CONTEXTFLOW_NODE) {
    const nodeDir = path.dirname(source.CONTEXTFLOW_NODE);
    addIfExists(nodeDir);
  }
  return dirs;
}

export function applyProxyEnvironment(env, proxyUrl = '') {
  const clean = String(proxyUrl || '').trim();
  if (!clean) return env;
  for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']) {
    env[key] = clean;
  }
  const existingNoProxy = env.NO_PROXY || env.no_proxy || '';
  const noProxySet = new Set([...existingNoProxy.split(',').map(s => s.trim()).filter(Boolean), '127.0.0.1', 'localhost', '::1']);
  const noProxy = [...noProxySet].join(',');
  env.NO_PROXY = noProxy;
  env.no_proxy = noProxy;
  return env;
}

export function agentEnvironment(source = process.env, extra = {}, platform = process.platform, options = {}) {
  const keys = ['PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'LC_ALL', 'TMPDIR', 'TERM',
    'XDG_CONFIG_HOME', 'CODEX_HOME', 'DSH_HOME', 'CONTEXTFLOW_DSH_BIN', 'CONTEXTFLOW_NODE',
    'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy',
    'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', 'SSL_CERT_DIR',
    'NVM_DIR', 'VOLTA_HOME', 'BUN_INSTALL', 'PNPM_HOME', 'CARGO_HOME',
    'OPENCODE_CONFIG_DIR', 'KIMI_HOME', 'KIMI_CODE_HOME', 'ZCODE_HOME', 'PI_CODING_AGENT_DIR'];
  if (platform === 'win32') keys.push('SystemRoot', 'WINDIR', 'COMSPEC', 'PATHEXT', 'USERPROFILE',
    'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP', 'HOMEDRIVE', 'HOMEPATH', 'USERNAME');
  const env = Object.fromEntries(keys.filter(k => source[k]).map(k => [k, source[k]]));
  if (!env.PATH && source.Path) env.PATH = source.Path;
  if (!env.HOME) env.HOME = source.USERPROFILE || homedir();
  const separator = platform === 'win32' ? ';' : ':';
  const extraDirs = userToolSearchDirs({ platform, home: env.HOME, source, ...options });
  if (extraDirs.length) {
    env.PATH = [...new Set([...(env.PATH || '').split(separator), ...extraDirs].filter(Boolean))].join(separator);
  }
  const { proxyUrl, ...restExtra } = extra || {};
  Object.assign(env, restExtra);
  if (proxyUrl) applyProxyEnvironment(env, proxyUrl);
  return env;
}

const WINDOWS_NPM_PACKAGES = {
  codex: ['@openai/codex'],
  claude: ['@anthropic-ai/claude-code'],
  agy: ['@google/antigravity-cli', '@antigravity/cli', 'antigravity'],
  opencode: ['opencode-ai', 'opencode'],
  zcode: ['@zhipuai/zcode', '@zai-org/zcode', 'zcode'],
  pi: ['@mariozechner/pi-coding-agent', '@earendil-works/pi-coding-agent'],
  gemini: ['@google/gemini-cli'],
};

// npm-installed CLIs normally have a .cmd shim on Windows. Read only the
// standard adjacent package.json's declared bin; never execute arbitrary batch
// text through cmd.exe (which would re-interpret prompt metacharacters).
export function invocation(file, args, { platform = process.platform, env = process.env } = {}) {
  if (platform !== 'win32' || !/\.(cmd|bat)$/i.test(file)) return { file, args };
  const path = win32, name = path.basename(file).replace(/\.(cmd|bat)$/i, '');
  const packageNames = WINDOWS_NPM_PACKAGES[name.toLowerCase()] || [];
  for (const packageName of packageNames) {
    const root = path.join(path.dirname(file), 'node_modules', packageName);
    try {
      const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
      const entry = typeof pkg.bin === 'string' ? pkg.bin : (pkg.bin?.[name] || pkg.bin?.[name.toLowerCase()]);
      const target = entry && path.resolve(root, entry), rel = target && path.relative(root, target);
      if (target && rel && !rel.startsWith('..') && !path.isAbsolute(rel) && existsSync(target)) {
        const node = env.CONTEXTFLOW_NODE || findExecutable('node', { platform, env });
        if (node) return { file: node, args: [target, ...args] };
      }
    } catch { /* try next candidate or fail closed */ }
  }
  throw Object.assign(new Error('此 Agent 使用了不受支持的 Windows 批处理入口，请选择原生 EXE 或标准 npm CLI 安装。'), { code: 'AGENT_SPAWN' });
}

export function spawnAgent(file, args, options = {}) {
  const resolved = invocation(file, args, options);
  return spawn(resolved.file, resolved.args, { ...options, windowsHide: true, detached: process.platform !== 'win32', shell: false });
}

export function execAgent(file, args, options, callback) {
  const resolved = invocation(file, args, options);
  return execFile(resolved.file, resolved.args, { ...options, windowsHide: true, shell: false }, callback);
}
execAgent[promisify.custom] = (file, args, options) => new Promise((resolve, reject) => {
  execAgent(file, args, options, (error, stdout, stderr) => {
    if (error) reject(Object.assign(error, { stdout, stderr }));
    else resolve({ stdout, stderr });
  });
});

export function terminateTree(child, signal = 'SIGTERM', { platform = process.platform, execute = execFile } = {}) {
  if (!child || child.exitCode != null || child.signalCode != null) return;
  if (!child.pid) { try { child.kill(signal); } catch {} return; }
  if (platform === 'win32') {
    // PID is created and retained by this process, never supplied by a page.
    execute('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }, () => {});
  } else {
    try { process.kill(-child.pid, signal); }
    catch { try { child.kill(signal); } catch { /* already exited */ } }
  }
}
