import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const version = value => /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(value || '') ? value : 'unknown';
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const sanitizeBuildId = value => {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!/^[0-9a-f]{7,64}$/i.test(raw)) return 'unknown';
  return raw.toLowerCase().slice(0, raw.length <= 8 ? raw.length : 8);
};

function readGitShortHash(gitDir) {
  if (typeof gitDir !== 'string' || !gitDir) return '';
  try {
    const head = readFileSync(join(gitDir, 'HEAD'), 'utf8').trim();
    if (/^[0-9a-f]{7,40}$/i.test(head)) return head.toLowerCase().slice(0, 7);
    const refMatch = head.match(/^ref:\s*([A-Za-z0-9._/-]+)$/);
    if (!refMatch) return '';
    const ref = refMatch[1];
    try {
      const refHash = readFileSync(join(gitDir, ...ref.split('/')), 'utf8').trim();
      if (/^[0-9a-f]{7,40}$/i.test(refHash)) return refHash.toLowerCase().slice(0, 7);
    } catch { /* try packed-refs */ }
    const packed = readFileSync(join(gitDir, 'packed-refs'), 'utf8');
    for (const line of packed.split(/\r?\n/)) {
      if (!line || line.startsWith('#') || line.startsWith('^')) continue;
      const [hash, name] = line.trim().split(/\s+/);
      if (name === ref && /^[0-9a-f]{7,40}$/i.test(hash || '')) return hash.toLowerCase().slice(0, 7);
    }
  } catch { /* no git directory in packaged builds */ }
  return '';
}

export function resolveBuildId({ gitDir = '', buildMeta = null, fallbackHash = '' } = {}) {
  for (const candidate of [buildMeta?.gitCommit, buildMeta?.commit, buildMeta?.buildId]) {
    if (typeof candidate === 'string' && /^[0-9a-f]{7,40}$/i.test(candidate.trim())) {
      return candidate.trim().toLowerCase().slice(0, 7);
    }
  }
  const gitHash = readGitShortHash(gitDir);
  if (gitHash) return gitHash;
  if (typeof fallbackHash === 'string' && /^[0-9a-f]{7,64}$/i.test(fallbackHash.trim())) {
    return fallbackHash.trim().toLowerCase().slice(0, 8);
  }
  return 'unknown';
}

export function diagnosticReport(snapshot = {}) {
  const service = snapshot.service || {}, health = service.health || {};
  return {
    format: 'ContextFlowDesktopDiagnostics', schemaVersion: 1,
    appVersion: version(snapshot.version), buildId: sanitizeBuildId(snapshot.buildId || snapshot.build),
    serviceVersion: version(health.serviceVersion),
    platform: ['darwin', 'win32'].includes(snapshot.platform) ? snapshot.platform : 'unknown',
    architecture: ['arm64', 'x64'].includes(snapshot.architecture) ? snapshot.architecture : 'unknown',
    service: ['stopped', 'starting', 'running', 'stopping', 'external', 'error', 'unavailable'].includes(service.state) ? service.state : 'error',
    owned: service.owned === true, bridgeReady: snapshot.bridgeReady === true,
    systemIntegration: { trayAvailable: snapshot.systemIntegration?.trayAvailable === true,
      trayPlacement: ['clear', 'obscured', 'offscreen', 'unknown', 'unavailable'].includes(snapshot.systemIntegration?.trayPlacement) ? snapshot.systemIntegration.trayPlacement : 'unknown',
      dockVisible: snapshot.platform === 'darwin' ? snapshot.systemIntegration?.dockVisible === true : null,
      windowVisible: snapshot.systemIntegration?.windowVisible === true },
    pairingStorage: snapshot.pairingError ? 'unreadable' : 'ready',
    browserConnections: snapshot.pairingError ? null : count(snapshot.pairings?.length),
    capabilities: ['llm.models', 'llm.test', 'llm.draft', 'jobs.abort', 'jobs.stream', 'agent.test', 'connection.checks']
      .filter(capability => health.capabilities?.includes(capability)),
    tasks: { running: count(health.jobs?.running), queued: count(health.jobs?.queued) },
    records: { total: count(health.stats?.total), articles: count(health.stats?.articles) },
  };
}
