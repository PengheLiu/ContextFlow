import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { resolveNotaryAuth, notarizeAndStapleDmg, verifySignedMacRelease } from '../tools/notarize-mac.mjs';

test('macOS Hardened Runtime entitlements and electron-builder signing hooks are properly wired', () => {
  const plist = readFileSync(new URL('../desktop/entitlements.mac.plist', import.meta.url), 'utf8');
  assert.match(plist, /<key>com\.apple\.security\.cs\.allow-jit<\/key>\s*<true\/>/);
  assert.match(plist, /<key>com\.apple\.security\.cs\.allow-unsigned-executable-memory<\/key>\s*<true\/>/);
  assert.doesNotMatch(plist, /disable-library-validation|allow-dyld-environment-variables/, 'minimal entitlements without unnecessary library-validation bypass');

  const pkg = JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.build.mac.hardenedRuntime, true);
  assert.equal(pkg.build.mac.notarize, true);
  assert.equal(pkg.build.mac.entitlements, 'entitlements.mac.plist');
  assert.equal(pkg.build.mac.entitlementsInherit, 'entitlements.mac.plist');
  assert.equal(pkg.build.afterAllArtifactBuild, '../tools/after-all-artifacts.cjs');
  assert.ok(pkg.build.mac.binaries.includes('Contents/Resources/runtime/node'));
  assert.ok(pkg.build.mac.binaries.includes('Contents/Resources/native/menu-bar'));

  const workflow = readFileSync(new URL('../.github/workflows/release-desktop.yml', import.meta.url), 'utf8');
  assert.match(workflow, /environment:\s*release/);
  assert.match(workflow, /desktop:prepare -- --release --platform darwin/);
  assert.match(workflow, /node tools\/notarize-mac\.mjs --verify/);
  assert.match(workflow, /if:\s*always\(\)[\s\S]*rm -f "\$RUNNER_TEMP\/AuthKey\.p8"/);
});

test('resolveNotaryAuth validates API Key, Apple ID, and Keychain profiles and fails closed on partial creds', () => {
  assert.equal(resolveNotaryAuth({}), null);
  assert.throws(() => resolveNotaryAuth({ APPLE_API_KEY: '/nonexistent.p8', APPLE_API_KEY_ID: 'ABC' }), /不完整/);
  assert.throws(() => resolveNotaryAuth({ APPLE_API_KEY: '/nonexistent-key-file.p8', APPLE_API_KEY_ID: 'ABC', APPLE_API_ISSUER: 'ISSUER' }), /不存在/);
  assert.throws(() => resolveNotaryAuth({ APPLE_ID: 'dev@example.com' }), /不完整/);

  const dir = mkdtempSync(join(tmpdir(), 'cf-notary-auth-'));
  try {
    const keyFile = join(dir, 'AuthKey.p8');
    writeFileSync(keyFile, 'dummy-key');
    assert.deepEqual(resolveNotaryAuth({ APPLE_API_KEY: keyFile, APPLE_API_KEY_ID: 'KEY123', APPLE_API_ISSUER: 'ISS-456' }), {
      mode: 'api-key',
      args: ['--key', keyFile, '--key-id', 'KEY123', '--issuer', 'ISS-456'],
    });
    assert.deepEqual(resolveNotaryAuth({ APPLE_ID: 'dev@example.com', APPLE_APP_SPECIFIC_PASSWORD: 'pw', APPLE_TEAM_ID: 'TEAM1' }), {
      mode: 'apple-id',
      args: ['--apple-id', 'dev@example.com', '--password', 'pw', '--team-id', 'TEAM1'],
    });
    assert.deepEqual(resolveNotaryAuth({ APPLE_KEYCHAIN_PROFILE: 'cf-notary', APPLE_KEYCHAIN: '/tmp/login.keychain-db' }), {
      mode: 'keychain-profile',
      args: ['--keychain-profile', 'cf-notary', '--keychain', '/tmp/login.keychain-db'],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('notarizeAndStapleDmg and verifySignedMacRelease execute exact Apple notarytool, stapler, codesign, and spctl gates', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cf-notary-run-'));
  try {
    const keyFile = join(dir, 'AuthKey.p8');
    const dmgFile = join(dir, 'ContextFlow-1.2.2-mac-arm64.dmg');
    const appDir = join(dir, 'ContextFlow.app');
    writeFileSync(keyFile, 'dummy-key');
    writeFileSync(dmgFile, 'dummy-dmg');
    mkdirSync(appDir);

    assert.throws(() => notarizeAndStapleDmg(dmgFile, { env: {} }), /缺少 Apple 公证凭据/);
    assert.throws(() => notarizeAndStapleDmg(keyFile, { env: { APPLE_API_KEY: keyFile, APPLE_API_KEY_ID: 'K', APPLE_API_ISSUER: 'I' } }), /\.dmg/);

    const calls = [];
    const runner = (cmd, args) => {
      calls.push([cmd, ...args]);
      return 'accepted\nsource=Notarized Developer ID';
    };

    const res = notarizeAndStapleDmg(dmgFile, {
      env: { APPLE_API_KEY: keyFile, APPLE_API_KEY_ID: 'K1', APPLE_API_ISSUER: 'I1' },
      signingIdentity: 'Developer ID Application: Test (TEAM1)',
      runner,
    });
    assert.equal(res.stapled, true);
    assert.equal(calls.length, 4);
    assert.deepEqual(calls[0], ['/usr/bin/codesign', '--force', '--timestamp', '--sign', 'Developer ID Application: Test (TEAM1)', dmgFile]);
    assert.deepEqual(calls[1], ['/usr/bin/xcrun', 'notarytool', 'submit', dmgFile, '--key', keyFile, '--key-id', 'K1', '--issuer', 'I1', '--wait']);
    assert.deepEqual(calls[2], ['/usr/bin/xcrun', 'stapler', 'staple', dmgFile]);
    assert.deepEqual(calls[3], ['/usr/bin/xcrun', 'stapler', 'validate', dmgFile]);

    const verifyCalls = [];
    const verified = verifySignedMacRelease({
      appPath: appDir,
      dmgPath: dmgFile,
      runner: (cmd, args) => {
        verifyCalls.push([cmd, ...args]);
        return 'accepted';
      },
    });
    assert.deepEqual(verified.checks, ['codesign:app', 'spctl:app', 'stapler:app', 'stapler:dmg', 'spctl:dmg']);
    assert.equal(verifyCalls.length, 5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('afterAllArtifactBuild hook stays silent on non-release or Windows builds', async () => {
  const require = createRequire(import.meta.url);
  const hook = require('../tools/after-all-artifacts.cjs');
  // In workspace without desktop/build/target.json (or with preview channel), returns []
  const targetPath = new URL('../desktop/build/target.json', import.meta.url);
  let shouldSkip = false;
  try {
    const t = JSON.parse(readFileSync(targetPath, 'utf8'));
    shouldSkip = t.platform === 'darwin' && t.channel === 'release';
  } catch {
    shouldSkip = false;
  }
  if (!shouldSkip) {
    assert.deepEqual(await hook({ artifactPaths: ['/tmp/ContextFlow-1.2.0-mac-arm64.dmg'] }), []);
  }
});
