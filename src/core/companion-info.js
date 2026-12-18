// 结合能力标志与最低兼容版本号判断本地服务兼容性，防止新旧端混用出现无解死路。
export const MODEL_DRAFT_CAPABILITY = 'llm.draft';

const SEMVER_RE = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})/;

export function parseSemver(raw) {
  if (typeof raw !== 'string') return null;
  const m = raw.trim().match(SEMVER_RE);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** 比较两个语义化版本：a < b 返回 -1，相等返回 0，a > b 返回 1；任一非法返回 null。 */
export function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

/**
 * 扩展要求的最低兼容桌面端/服务版本：
 * 同一大/次版本号内向前兼容（例如 1.2.x 扩展要求桌面端 >= 1.2.0，1.1.x 要求 >= 1.1.0）。
 */
export function minCompatibleServiceVersion(extensionVersion) {
  const parsed = parseSemver(extensionVersion);
  if (!parsed) return '';
  const [major, minor] = parsed;
  if (major === 0) return '';
  return `${major}.${minor}.0`;
}

export function companionInfo(service, { extensionVersion = '', minServiceVersion = '' } = {}) {
  const serviceVersion = typeof service?.serviceVersion === 'string' ? service.serviceVersion : null;
  const modelDraftSupported = Array.isArray(service?.capabilities) && service.capabilities.includes(MODEL_DRAFT_CAPABILITY);
  const requiredServiceVersion = minServiceVersion || minCompatibleServiceVersion(extensionVersion);
  const cmp = requiredServiceVersion && serviceVersion ? compareSemver(serviceVersion, requiredServiceVersion) : null;
  const serviceTooOld = cmp !== null && cmp < 0;
  return {
    serviceVersion,
    requiredServiceVersion: requiredServiceVersion || null,
    serviceTooOld,
    updateRequired: !modelDraftSupported || serviceTooOld,
    modelDraftSupported,
    agentTestSupported: Array.isArray(service?.capabilities) && service.capabilities.includes('agent.test'),
    agentDraftTestSupported: Array.isArray(service?.capabilities) && service.capabilities.includes('agent.test.draft'),
    codexHomeSupported: Array.isArray(service?.capabilities) && service.capabilities.includes('agent.codex-home.draft'),
    connectionChecksSupported: Array.isArray(service?.capabilities) && service.capabilities.includes('connection.checks'),
    llmConfigured: service?.llmConfigured === true,
    explainConfigured: service?.explainConfigured === true,
  };
}

/**
 * 按当前操作系统与语言生成官网桌面端下载页直达锚点，
 * 避免网页按 UA 猜测芯片架构，直接落到对应系统分组卡片处。
 */
export function desktopDownloadUrl({
  english = false,
  platform = typeof globalThis.navigator?.userAgentData?.platform === 'string'
    ? globalThis.navigator.userAgentData.platform
    : (typeof globalThis.navigator?.platform === 'string' ? globalThis.navigator.platform : ''),
  userAgent = typeof globalThis.navigator?.userAgent === 'string' ? globalThis.navigator.userAgent : '',
} = {}) {
  const base = english
    ? 'https://pengheliu.github.io/ContextFlow/en/download.html'
    : 'https://pengheliu.github.io/ContextFlow/download.html';
  const hint = `${platform} ${userAgent}`;
  if (/mac/i.test(hint)) return `${base}#mac-arm64`;
  if (/win/i.test(hint)) return `${base}#win-x64`;
  return `${base}#platforms`;
}
