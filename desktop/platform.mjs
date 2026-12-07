import { homedir } from 'node:os';
import { join, posix, win32 } from 'node:path';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';

export const HOST_NAME = 'io.github.pengheliu.contextflow';
export const EXTENSIONS = ['aemncphfnlpbhlddifhohpgegejjejfm', 'cgimipjfmopjcaedmgccaodjppdpkfjf'];
export const STORE_URL = 'https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm';
export const WEBSITE = 'https://pengheliu.github.io/ContextFlow/';

export function desktopPaths({ platform = process.platform, env = process.env, home = homedir() } = {}) {
  const p = platform === 'win32' ? win32 : posix;
  const state = platform === 'win32'
    ? p.join(env.LOCALAPPDATA || p.join(home, 'AppData', 'Local'), 'ContextFlow')
    : p.join(home, 'Library', 'Application Support', 'ContextFlow');
  // Keep established data in place. Never create a second reading database or
  // silently copy a live SQLite WAL database on first desktop launch.
  return { state, data: env.CONTEXTFLOW_DIR || p.join(home, '.contextflow'),
    bridge: p.join(state, 'desktop-bridge.json'), preferences: p.join(state, 'desktop.json'),
    secret: p.join(state, 'secret-key.bin'), logs: p.join(state, 'logs') };
}

export function nativeManifest(executable, { development = false } = {}) {
  return { name: HOST_NAME, description: 'ContextFlow Desktop browser bridge', path: executable,
    type: 'stdio', allowed_origins: (development ? EXTENSIONS : EXTENSIONS.slice(0, 1)).map(id => `chrome-extension://${id}/`) };
}

export function chromeHostFile({ platform = process.platform, home = homedir(), state, resources } = {}) {
  return platform === 'win32' ? win32.join(resources, 'native-messaging.json')
    : posix.join(home, 'Library', 'Application Support', 'Google', 'Chrome', 'NativeMessagingHosts', `${HOST_NAME}.json`);
}

const MAC_BROWSERS = [
  { support: ['Google', 'Chrome'], always: true },
  { support: ['Google', 'Chrome Beta'], app: '/Applications/Google Chrome Beta.app' },
  { support: ['Google', 'Chrome Canary'], app: '/Applications/Google Chrome Canary.app' },
  { support: ['Chromium'], app: '/Applications/Chromium.app' },
  { support: ['Microsoft Edge'], app: '/Applications/Microsoft Edge.app' },
  { support: ['BraveSoftware', 'Brave-Browser'], app: '/Applications/Brave Browser.app' },
  { support: ['Vivaldi'], app: '/Applications/Vivaldi.app' },
  { support: ['Arc', 'User Data'], app: '/Applications/Arc.app', probe: ['Arc'] },
  { support: ['Arc'], app: '/Applications/Arc.app' },
  { support: ['Dia', 'User Data'], app: '/Applications/Dia.app', probe: ['Dia'] },
  { support: ['Dia'], app: '/Applications/Dia.app' },
  { support: ['Tabbit Browser'], app: '/Applications/Tabbit Browser.app' },
];

const WINDOWS_BROWSER_KEYS = [
  'HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts',
  'HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts',
  'HKCU\\Software\\BraveSoftware\\Brave-Browser\\NativeMessagingHosts',
  'HKCU\\Software\\Chromium\\NativeMessagingHosts',
  'HKCU\\Software\\Vivaldi\\NativeMessagingHosts',
  'HKCU\\Software\\Arc\\NativeMessagingHosts',
  'HKCU\\Software\\Tabbit Browser\\NativeMessagingHosts',
];

export function browserHostTargets({ platform = process.platform, home = homedir(), resources, exists = existsSync } = {}) {
  if (platform === 'win32') {
    const file = chromeHostFile({ platform, home, resources });
    return {
      files: [file],
      registryKeys: WINDOWS_BROWSER_KEYS.map(prefix => `${prefix}\\${HOST_NAME}`),
    };
  }
  const appSupport = posix.join(home, 'Library', 'Application Support');
  const files = [];
  for (const browser of MAC_BROWSERS) {
    const baseDir = posix.join(appSupport, ...browser.support);
    const probeDir = browser.probe ? posix.join(appSupport, ...browser.probe) : baseDir;
    if (browser.always || exists(baseDir) || exists(probeDir) || (browser.app && exists(browser.app))) {
      files.push(posix.join(baseDir, 'NativeMessagingHosts', `${HOST_NAME}.json`));
    }
  }
  return { files: [...new Set(files)], registryKeys: [] };
}

export function atomicJSON(file, data) {
  mkdirSync((process.platform === 'win32' ? win32 : posix).dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  renameSync(temporary, file);
}

export function readJSON(file, fallback = {}) {
  if (!existsSync(file)) return fallback;
  return JSON.parse(readFileSync(file, 'utf8'));
}
