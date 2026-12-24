const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

/**
 * electron-builder afterAllArtifactBuild hook.
 * Only activates on signed macOS `--release` builds so `.dmg` installers are
 * notarized and stapled BEFORE tools/package-desktop.mjs computes final SHA-256 digests.
 * Preview, direct (unsigned), and Windows builds return [] immediately.
 */
module.exports = async function afterAllArtifactBuild(buildResult) {
  const root = path.dirname(__dirname);
  const targetFile = path.join(root, 'desktop', 'build', 'target.json');
  if (!fs.existsSync(targetFile)) return [];
  const target = JSON.parse(fs.readFileSync(targetFile, 'utf8'));
  if (target.platform !== 'darwin' || target.channel !== 'release') return [];

  const dmgs = (buildResult.artifactPaths || []).filter(file => typeof file === 'string' && file.endsWith('.dmg'));
  if (!dmgs.length) return [];

  const { notarizeAndStapleDmg } = await import(pathToFileURL(path.join(root, 'tools', 'notarize-mac.mjs')).href);
  for (const dmg of dmgs) {
    notarizeAndStapleDmg(dmg);
  }
  return [];
};
