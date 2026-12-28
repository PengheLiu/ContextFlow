import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOOPBACK_DNR_RULE_IDS,
  ALL_LOOPBACK_DNR_RULE_IDS,
  buildLoopbackDnrRules,
  installLoopbackDnrRules,
  removeLoopbackDnrRules,
} from '../src/ext/direct-dnr.js';

function createMockDnrChrome({ extensionId = 'aemncphfnlpbhlddifhohpgegejjejfm', withDnr = true } = {}) {
  const activeRules = new Map();
  const updateCalls = [];
  return {
    runtime: { id: extensionId },
    ...(withDnr
      ? {
        declarativeNetRequest: {
          async updateSessionRules({ removeRuleIds = [], addRules = [] }) {
            updateCalls.push({ removeRuleIds, addRules });
            for (const id of removeRuleIds) activeRules.delete(id);
            for (const rule of addRules) {
              if (activeRules.has(rule.id)) {
                throw new Error(`Duplicate session rule id: ${rule.id}`);
              }
              activeRules.set(rule.id, rule);
            }
          },
          async getSessionRules() {
            return [...activeRules.values()];
          },
        },
      }
      : {}),
    _activeRules: activeRules,
    _updateCalls: updateCalls,
  };
}

describe('direct-dnr: loopback Origin-stripping session rules', () => {
  it('builds exact rules 91001..91005 strictly scoped to initiatorDomains: [extensionId]', () => {
    const extId = 'aemncphfnlpbhlddifhohpgegejjejfm';
    const rules = buildLoopbackDnrRules(extId);

    assert.equal(rules.length, 5);
    assert.deepEqual(rules.map((r) => r.id), [91001, 91002, 91003, 91004, 91005]);
    assert.deepEqual(ALL_LOOPBACK_DNR_RULE_IDS, [
      LOOPBACK_DNR_RULE_IDS.OLLAMA_IPV4,
      LOOPBACK_DNR_RULE_IDS.OLLAMA_LOCALHOST,
      LOOPBACK_DNR_RULE_IDS.SIYUAN_IPV4,
      LOOPBACK_DNR_RULE_IDS.SIYUAN_LOCALHOST,
      LOOPBACK_DNR_RULE_IDS.LMSTUDIO_IPV4,
    ]);

    assert.deepEqual(rules.map((r) => r.condition.urlFilter), [
      '|http://127.0.0.1:11434/*',
      '|http://localhost:11434/*',
      '|http://127.0.0.1:6806/*',
      '|http://localhost:6806/*',
      '|http://127.0.0.1:1234/*',
    ]);

    for (const rule of rules) {
      assert.deepEqual(rule.condition.initiatorDomains, [extId], 'Rule MUST bind initiatorDomains strictly to extensionId');
      assert.equal(rule.action.type, 'modifyHeaders');
      assert.deepEqual(rule.action.requestHeaders, [{ header: 'Origin', operation: 'remove' }]);
      assert.ok(rule.condition.resourceTypes.includes('xmlhttprequest'));
    }

    assert.throws(() => buildLoopbackDnrRules(''), /extensionId/);
    assert.throws(() => buildLoopbackDnrRules('chrome-extension://abc/'), /extensionId/);
  });

  it('installs and replaces session rules idempotently without duplicate ID failures', async () => {
    const chromeApi = createMockDnrChrome();

    const first = await installLoopbackDnrRules({ chromeApi });
    assert.equal(first.installed, true);
    assert.deepEqual(first.ruleIds, [91001, 91002, 91003, 91004, 91005]);
    assert.equal(chromeApi._activeRules.size, 5);

    // Calling install again replaces atomically via removeRuleIds + addRules.
    const second = await installLoopbackDnrRules({ chromeApi, extensionId: 'customextensionid12345678901234' });
    assert.equal(second.installed, true);
    assert.equal(chromeApi._activeRules.size, 5);
    assert.equal(chromeApi._updateCalls.length, 2);
    assert.deepEqual(chromeApi._updateCalls[1].removeRuleIds, [91001, 91002, 91003, 91004, 91005]);
    for (const rule of chromeApi._activeRules.values()) {
      assert.deepEqual(rule.condition.initiatorDomains, ['customextensionid12345678901234']);
    }

    const removed = await removeLoopbackDnrRules({ chromeApi });
    assert.equal(removed.removed, true);
    assert.equal(chromeApi._activeRules.size, 0);
  });

  it('degrades to safe no-op when declarativeNetRequest or extensionId is unavailable', async () => {
    const noDnrChrome = createMockDnrChrome({ withDnr: false });
    const res1 = await installLoopbackDnrRules({ chromeApi: noDnrChrome });
    assert.deepEqual(res1, { installed: false, reason: 'unavailable', ruleIds: [] });

    const rmRes = await removeLoopbackDnrRules({ chromeApi: noDnrChrome });
    assert.deepEqual(rmRes, { removed: false, reason: 'unavailable', ruleIds: [] });

    const noIdChrome = createMockDnrChrome({ extensionId: '' });
    const res2 = await installLoopbackDnrRules({ chromeApi: noIdChrome });
    assert.deepEqual(res2, { installed: false, reason: 'missing-extension-id', ruleIds: [] });
    assert.equal(noIdChrome._updateCalls.length, 0);
  });
});
