import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function runCommand(command, args, { runner = execFileSync, timeout = 900000 } = {}) {
  return runner(command, args, { encoding: 'utf8', timeout, stdio: 'pipe' });
}

/**
 * Resolve Apple notarytool authentication arguments from environment variables.
 * Supports App Store Connect API Key (recommended for CI), Apple ID + App-Specific Password,
 * or a local notarytool Keychain profile. Fails closed on incomplete credential sets.
 */
export function resolveNotaryAuth(env = process.env) {
  const apiKey = env.APPLE_API_KEY?.trim() || '';
  const apiKeyId = env.APPLE_API_KEY_ID?.trim() || '';
  const apiIssuer = env.APPLE_API_ISSUER?.trim() || '';
  if (apiKey || apiKeyId || apiIssuer) {
    if (!apiKey || !apiKeyId || !apiIssuer) {
      throw new Error('Apple API Key 公证配置不完整：必须同时提供 APPLE_API_KEY、APPLE_API_KEY_ID 和 APPLE_API_ISSUER。');
    }
    if (!existsSync(apiKey) || !lstatSync(apiKey).isFile()) {
      throw new Error(`APPLE_API_KEY 指向的 .p8 文件不存在或不是普通文件：${apiKey}`);
    }
    return { mode: 'api-key', args: ['--key', apiKey, '--key-id', apiKeyId, '--issuer', apiIssuer] };
  }

  const appleId = env.APPLE_ID?.trim() || '';
  const password = env.APPLE_APP_SPECIFIC_PASSWORD?.trim() || '';
  const teamId = env.APPLE_TEAM_ID?.trim() || '';
  if (appleId || password || teamId) {
    if (!appleId || !password || !teamId) {
      throw new Error('Apple ID 公证配置不完整：必须同时提供 APPLE_ID、APPLE_APP_SPECIFIC_PASSWORD 和 APPLE_TEAM_ID。');
    }
    return { mode: 'apple-id', args: ['--apple-id', appleId, '--password', password, '--team-id', teamId] };
  }

  const keychainProfile = env.APPLE_KEYCHAIN_PROFILE?.trim() || '';
  const keychain = env.APPLE_KEYCHAIN?.trim() || '';
  if (keychainProfile) {
    return {
      mode: 'keychain-profile',
      args: ['--keychain-profile', keychainProfile, ...(keychain ? ['--keychain', keychain] : [])],
    };
  }

  return null;
}

/**
 * Sign (optional if not already signed), submit to Apple Notary Service,
 * staple the notarization ticket onto the DMG, and validate the stapled ticket.
 */
export function notarizeAndStapleDmg(dmgPath, { env = process.env, runner = execFileSync, signingIdentity = env.APPLE_DMG_SIGNING_IDENTITY?.trim() || '' } = {}) {
  const file = resolve(dmgPath);
  if (!file.endsWith('.dmg')) throw new Error(`只允许对 .dmg 安装包执行公证装订：${basename(file)}`);
  if (!existsSync(file) || !lstatSync(file).isFile()) throw new Error(`待公证的 DMG 文件不存在：${file}`);

  const auth = resolveNotaryAuth(env);
  if (!auth) {
    throw new Error('正式 macOS 签名发行缺少 Apple 公证凭据（请配置 APPLE_API_KEY / APPLE_API_KEY_ID / APPLE_API_ISSUER）。');
  }

  if (signingIdentity) {
    runCommand('/usr/bin/codesign', ['--force', '--timestamp', '--sign', signingIdentity, file], { runner, timeout: 120000 });
  }

  runCommand('/usr/bin/xcrun', ['notarytool', 'submit', file, ...auth.args, '--wait'], { runner, timeout: 1800000 });
  runCommand('/usr/bin/xcrun', ['stapler', 'staple', file], { runner, timeout: 120000 });
  runCommand('/usr/bin/xcrun', ['stapler', 'validate', file], { runner, timeout: 120000 });
  return { file, authMode: auth.mode, stapled: true };
}

/**
 * Strict Gatekeeper, deep code-signing, and notarization ticket verification gate
 * for signed macOS release builds (.app + optional .dmg).
 */
export function verifySignedMacRelease({ appPath, dmgPath = '', runner = execFileSync } = {}) {
  if (!appPath) throw new Error('必须提供 --verify <ContextFlow.app> 路径。');
  const app = resolve(appPath);
  if (!existsSync(app)) throw new Error(`待验证应用不存在：${app}`);

  const checks = [];
  runCommand('/usr/bin/codesign', ['--verify', '--deep', '--strict', '--verbose=2', app], { runner, timeout: 60000 });
  checks.push('codesign:app');

  const spctlOut = runCommand('/usr/sbin/spctl', ['-a', '-vvv', '-t', 'exec', app], { runner, timeout: 60000 });
  checks.push('spctl:app');

  runCommand('/usr/bin/xcrun', ['stapler', 'validate', app], { runner, timeout: 60000 });
  checks.push('stapler:app');

  if (dmgPath) {
    const dmg = resolve(dmgPath);
    if (!existsSync(dmg) || !dmg.endsWith('.dmg')) throw new Error(`待验证 DMG 不存在或扩展名无效：${dmg}`);
    runCommand('/usr/bin/xcrun', ['stapler', 'validate', dmg], { runner, timeout: 60000 });
    checks.push('stapler:dmg');
    runCommand('/usr/sbin/spctl', ['-a', '-t', 'open', '--context', 'context:primary-signature', '-vv', dmg], { runner, timeout: 60000 });
    checks.push('spctl:dmg');
  }

  return { app, dmg: dmgPath ? resolve(dmgPath) : null, checks, spctlOut: String(spctlOut || '').trim() };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const valueOf = flag => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] || '' : '';
  };
  try {
    if (args.includes('--verify')) {
      const appPath = valueOf('--verify');
      const dmgPath = valueOf('--dmg');
      const result = verifySignedMacRelease({ appPath, dmgPath });
      console.log(`macOS 签名与公证核验全部通过：${result.checks.join(', ')}`);
    } else if (args.includes('--notarize-dmg')) {
      const dmgPath = valueOf('--notarize-dmg');
      const result = notarizeAndStapleDmg(dmgPath);
      console.log(`DMG 公证与装订完成（${result.authMode}）：${result.file}`);
    } else {
      console.error('用法：node tools/notarize-mac.mjs --verify <ContextFlow.app> [--dmg <file.dmg>] | --notarize-dmg <file.dmg>');
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
