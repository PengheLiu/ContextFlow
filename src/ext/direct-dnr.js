// MV3 declarativeNetRequest 会话规则：零配置剥离扩展发往本机 Ollama / LM Studio / 思源内核的 Origin 头。
//
// 安全边界：
//   - 每条规则必须严格绑定 initiatorDomains: [extensionId]，第三方网页绝不能借此绕过 CORS
//   - 仅匹配精确的本机回环端口（11434 / 6806 / 1234），不触碰任何外部域名或页面资源
//   - 使用固定规则 ID（91001..91005）与原子 removeRuleIds + addRules，重复调用完全幂等

export const LOOPBACK_DNR_RULE_IDS = Object.freeze({
  OLLAMA_IPV4: 91001,
  OLLAMA_LOCALHOST: 91002,
  SIYUAN_IPV4: 91003,
  SIYUAN_LOCALHOST: 91004,
  LMSTUDIO_IPV4: 91005,
});

export const ALL_LOOPBACK_DNR_RULE_IDS = Object.freeze([
  LOOPBACK_DNR_RULE_IDS.OLLAMA_IPV4,
  LOOPBACK_DNR_RULE_IDS.OLLAMA_LOCALHOST,
  LOOPBACK_DNR_RULE_IDS.SIYUAN_IPV4,
  LOOPBACK_DNR_RULE_IDS.SIYUAN_LOCALHOST,
  LOOPBACK_DNR_RULE_IDS.LMSTUDIO_IPV4,
]);

export const LOOPBACK_DNR_TARGETS = Object.freeze([
  Object.freeze({
    id: LOOPBACK_DNR_RULE_IDS.OLLAMA_IPV4,
    service: 'ollama',
    urlFilter: '|http://127.0.0.1:11434/*',
  }),
  Object.freeze({
    id: LOOPBACK_DNR_RULE_IDS.OLLAMA_LOCALHOST,
    service: 'ollama',
    urlFilter: '|http://localhost:11434/*',
  }),
  Object.freeze({
    id: LOOPBACK_DNR_RULE_IDS.SIYUAN_IPV4,
    service: 'siyuan',
    urlFilter: '|http://127.0.0.1:6806/*',
  }),
  Object.freeze({
    id: LOOPBACK_DNR_RULE_IDS.SIYUAN_LOCALHOST,
    service: 'siyuan',
    urlFilter: '|http://localhost:6806/*',
  }),
  Object.freeze({
    id: LOOPBACK_DNR_RULE_IDS.LMSTUDIO_IPV4,
    service: 'lmstudio',
    urlFilter: '|http://127.0.0.1:1234/*',
  }),
]);

const VALID_EXTENSION_DOMAIN_RE = /^[a-z0-9][a-z0-9._-]{0,127}$/i;

function normalizeExtensionId(raw) {
  const value = String(raw || '').trim();
  if (!value || !VALID_EXTENSION_DOMAIN_RE.test(value)) return '';
  return value;
}

/** 构造严格限定于当前扩展 initiatorDomains 的 Origin 剥离规则集。 */
export function buildLoopbackDnrRules(extensionId) {
  const extId = normalizeExtensionId(extensionId);
  if (!extId) {
    throw new Error('安装回环 DNR 规则必须提供合法的 extensionId / Valid extensionId is required');
  }
  return LOOPBACK_DNR_TARGETS.map((target) => ({
    id: target.id,
    priority: 1,
    action: {
      type: 'modifyHeaders',
      requestHeaders: [
        { header: 'Origin', operation: 'remove' },
      ],
    },
    condition: {
      urlFilter: target.urlFilter,
      initiatorDomains: [extId],
      resourceTypes: ['xmlhttprequest', 'other'],
    },
  }));
}

/**
 * 幂等安装/刷新本机回环 Origin 剥离会话规则。
 * 当 declarativeNetRequest API 不可用时安全降级为无操作，绝不抛出未捕获异常。
 */
export async function installLoopbackDnrRules({ chromeApi = globalThis.chrome, extensionId } = {}) {
  const dnr = chromeApi?.declarativeNetRequest;
  if (!dnr || typeof dnr.updateSessionRules !== 'function') {
    return { installed: false, reason: 'unavailable', ruleIds: [] };
  }
  const extId = normalizeExtensionId(extensionId || chromeApi?.runtime?.id);
  if (!extId) {
    return { installed: false, reason: 'missing-extension-id', ruleIds: [] };
  }
  const rules = buildLoopbackDnrRules(extId);
  await dnr.updateSessionRules({
    removeRuleIds: [...ALL_LOOPBACK_DNR_RULE_IDS],
    addRules: rules,
  });
  return {
    installed: true,
    extensionId: extId,
    ruleIds: [...ALL_LOOPBACK_DNR_RULE_IDS],
    rules,
  };
}

/** 卸载本模块管理的会话规则（91001..91005）。 */
export async function removeLoopbackDnrRules({ chromeApi = globalThis.chrome } = {}) {
  const dnr = chromeApi?.declarativeNetRequest;
  if (!dnr || typeof dnr.updateSessionRules !== 'function') {
    return { removed: false, reason: 'unavailable', ruleIds: [] };
  }
  await dnr.updateSessionRules({
    removeRuleIds: [...ALL_LOOPBACK_DNR_RULE_IDS],
  });
  return {
    removed: true,
    ruleIds: [...ALL_LOOPBACK_DNR_RULE_IDS],
  };
}
