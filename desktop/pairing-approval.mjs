// Lifetime of one explicit browser approval. A successful dialog is not enough:
// the same request must still be live when its credential is persisted.
export const MIN_EXTENSION_VERSION = '1.2.0';
export const OUTDATED_EXTENSION_MESSAGE = `请在 Chrome 中更新 ContextFlow 扩展到 ${MIN_EXTENSION_VERSION} 或更高版本。`;

export function parseExtensionVersion(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  const match = raw.match(/^(\d+)\.(\d+)\.(\d+)(?:[-+][\w.-]{1,32})?$/);
  if (!match) return null;
  return { raw, major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

export function isExtensionVersionOutdated(value, minVersion = MIN_EXTENSION_VERSION) {
  const current = parseExtensionVersion(value), minimum = parseExtensionVersion(minVersion);
  if (!current || !minimum) return false;
  if (current.major !== minimum.major) return current.major < minimum.major;
  if (current.minor !== minimum.minor) return current.minor < minimum.minor;
  return current.patch < minimum.patch;
}

export function pairingApprovalPrompt({ label = 'Chrome', instanceId = '', extensionVersion = '' } = {}) {
  const parsed = parseExtensionVersion(extensionVersion);
  const outdated = !!parsed && isExtensionVersionOutdated(parsed.raw);
  const shortId = String(instanceId || '').slice(0, 8);
  if (outdated) {
    return {
      outdated: true,
      extensionVersion: parsed.raw,
      warning: `检测到旧版 Chrome 扩展（v${parsed.raw}）：${OUTDATED_EXTENSION_MESSAGE}`,
      buttons: ['去更新扩展（取消连接）', '仍要允许连接'],
      message: `检测到旧版 Chrome 扩展（v${parsed.raw}），建议先更新`,
      detail: `${OUTDATED_EXTENSION_MESSAGE}\n\n${label}\n安装编号：${shortId}\n\n旧版扩展缺少新版连接入口与「对照我的笔记」体验。若暂无法更新，也可点击「仍要允许连接」继续配对（请在 65 秒内确认）。`,
    };
  }
  return {
    outdated: false,
    extensionVersion: parsed?.raw || '',
    warning: '',
    buttons: ['取消', '允许连接'],
    message: '允许这个浏览器连接 ContextFlow 笺流？',
    detail: `${label}${parsed ? `（扩展 v${parsed.raw}）` : ''}\n安装编号：${shortId}\n\n连接后，选中的文章内容会在使用 AI 时发送至你配置的模型或 Agent，笔记会保存到你选择的位置。${parsed ? '' : `\n\n若当前扩展按钮名称与桌面端指引不一致，${OUTDATED_EXTENSION_MESSAGE}`}\n\n请在 65 秒内确认；超时后请回到扩展重新连接。`,
  };
}

export async function approveBrowserPairing({ request, response, ask, grant, outdated = false,
  timeoutMs = 65000, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error('无效的连接申请期限');
  const deadline = now() + timeoutMs, controller = new AbortController();
  const expired = Symbol('expired');
  let reason = '', resolveExpired, timer;
  const expiration = new Promise(resolve => { resolveExpired = resolve; });
  const expire = why => {
    if (reason) return;
    reason = why; controller.abort(); resolveExpired(expired);
  };
  const disconnected = () => expire('disconnected');
  const live = () => {
    if (request.aborted || response.destroyed || response.writableEnded) expire('disconnected');
    else if (now() >= deadline) expire('timeout');
    return !reason;
  };
  const failure = () => ({ ok: false, error: reason === 'timeout'
    ? '连接申请已超时，未授予浏览器权限。请回到扩展，重新点击「连接桌面端」。'
    : '浏览器连接已结束，未授予权限。请回到扩展，重新点击「连接桌面端」。' });
  request.once('aborted', disconnected);
  response.once('close', disconnected);
  timer = setTimer(() => expire('timeout'), timeoutMs);
  timer?.unref?.();
  try {
    if (!live()) return failure();
    // Even a platform dialog which ignores AbortSignal cannot grant later:
    // only the winner of this race can reach the synchronous grant below.
    const answer = await Promise.race([Promise.resolve().then(() => ask(controller.signal)), expiration]);
    if (!live() || answer === expired) return failure();
    if (answer?.response !== 1) {
      return outdated
        ? { ok: false, code: 'EXTENSION_OUTDATED', error: OUTDATED_EXTENSION_MESSAGE }
        : { ok: false, error: '已取消连接，未授予浏览器访问权限。' };
    }
    // No await between final liveness check and the durable write.
    return { ok: true, token: grant(), ...(outdated ? { extensionVersionWarning: OUTDATED_EXTENSION_MESSAGE } : {}) };
  } catch (error) {
    if (!live()) return failure();
    throw error;
  } finally {
    clearTimer(timer);
    request.removeListener('aborted', disconnected);
    response.removeListener('close', disconnected);
  }
}
