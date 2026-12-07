import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { win32 } from 'node:path';
import { spawn } from 'node:child_process';

// Reading actions belong in a Chromium browser with the ContextFlow extension,
// even if the OS default browser is Safari.
const MAC_CHROMIUM_BUNDLES = [
  'com.google.Chrome',
  'com.microsoft.edgemac',
  'company.thebrowser.Browser',
  'com.brave.Browser',
  'com.vivaldi.Vivaldi',
  'company.thebrowser.dia',
  'com.tabbit.browser',
];

const WIN_CHROMIUM_PATHS = [
  ['Google', 'Chrome', 'Application', 'chrome.exe'],
  ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
  ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'],
  ['Vivaldi', 'Application', 'vivaldi.exe'],
  ['Tabbit Browser', 'Application', 'tabbit.exe'],
];

export function chromeCommand(url, { platform = process.platform, env = process.env, home = homedir(), exists = existsSync } = {}) {
  if (!['https://pengheliu.github.io/ContextFlow/demo.html'].includes(url)) throw new Error('不允许的阅读地址');
  if (platform === 'darwin') return { file: '/usr/bin/open', args: ['-b', 'com.google.Chrome', url] };
  if (platform === 'win32') {
    const roots = [env.LOCALAPPDATA || win32.join(home, 'AppData', 'Local'), env.ProgramFiles, env['ProgramFiles(x86)']].filter(Boolean);
    for (const segments of WIN_CHROMIUM_PATHS) {
      const file = roots.map(root => win32.join(root, ...segments)).find(exists);
      if (file) return { file, args: [url] };
    }
  }
  return null;
}
export async function openReadingInChrome(url, { execute, spawnProcess = spawn, ...options } = {}) {
  const command = chromeCommand(url, options);
  if (!command) throw new Error('未找到 Chrome 或兼容的 Chromium 浏览器。请回到安装了 ContextFlow 扩展的浏览器打开练习文章：https://pengheliu.github.io/ContextFlow/demo.html');
  try {
    if (command.file === '/usr/bin/open') {
      let lastError;
      for (const bundle of MAC_CHROMIUM_BUNDLES) {
        try { await execute('/usr/bin/open', ['-b', bundle, url]); return true; }
        catch (err) { lastError = err; }
      }
      throw lastError || new Error('open failed');
    }
    await new Promise((resolve, reject) => {
      const child = spawnProcess(command.file, command.args, { stdio: 'ignore', detached: true, windowsHide: true, shell: false });
      child.once('error', reject); child.once('spawn', () => { child.unref(); resolve(); });
    });
  } catch { throw new Error('无法打开浏览器。请回到已安装 ContextFlow 扩展的浏览器中继续阅读，或手动打开练习文章。'); }
  return true;
}
