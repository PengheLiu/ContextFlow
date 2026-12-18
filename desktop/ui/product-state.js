// Discovery is not authorization, and an existing path is not a verified sync.
import { destinationIdentity } from '../../src/core/destination.js';
export const STEPS = ['connect', 'tools', 'read', 'notes', 'finish'];
export function noteDestination(cfg) {
  if (!cfg) return null;
  const backend = cfg.sync?.backend || 'markdown';
  if (backend === 'obsidian') return cfg.obsidian?.vaultPath ? { backend, name: 'Obsidian', path: cfg.obsidian.vaultPath, folder: cfg.obsidian.folder || '' } : null;
  if (backend === 'siyuan') return cfg.siyuan?.notebookId ? { backend, name: '思源笔记', path: cfg.siyuan.notebookId, folder: cfg.siyuan.docPathPrefix || '' } : null;
  return cfg.markdown?.dir ? { backend, name: 'Markdown 文件夹', path: cfg.markdown.dir, folder: cfg.markdown.folder || '' } : null;
}
export function productState(snapshot = {}, cfg = null) {
  const service = snapshot.service || {}, journey = snapshot.journey || {};
  const running = service.state === 'running';
  const preparing = !service.state || ['starting', 'stopping'].includes(service.state) || service.state === 'stopped' && !service.message;
  const pairingError = !!snapshot.pairingError;
  const connections = pairingError ? null : snapshot.pairings?.length || 0;
  const usesAgent = cfg?.explain?.backend === 'agent';
  const check = usesAgent ? cfg?.connectionChecks?.agents?.[cfg?.agent?.id] : cfg?.connectionChecks?.model;
  const answer = snapshot.readingStatus?.ai;
  const failedAfterAnswer = check?.ok === false && (!answer?.lastAnswerAt || !check.checkedAt || check.checkedAt >= answer.lastAnswerAt);
  const answered = answer?.verified === true && !failedAfterAnswer;
  const tested=check?.ok===true && (!answer?.failedAt || check.checkedAt>answer.failedAt);
  const ai = { ok: running && (tested || answered), checked: !!check, answered: running && answered, name: usesAgent ? (cfg?.agent?.id || '本地 Agent') : (cfg?.translate?.model || '模型连接'),
    label: !running ? '等待本地连接' : answered ? '已完成网页回答' : tested ? '回答测试通过' : answer?.failedAt ? '需要重新验证' : check ? '测试未通过' : '尚未验证',
    detail: answered ? '当前回答方式已在网页完成实际回答。' : tested ? '连接测试已通过，可直接在阅读中使用。' : answer?.failedAt ? '最近一次连接或回答失败，请检查程序与登录后重试。' : '支持 8 款本地 Agent、主流 API 与本地 Ollama / LM Studio。' };
  const destination = noteDestination(cfg), matched = !!destination && journey.destination === destinationIdentity(cfg);
  const verified = running && matched && journey.notesVerified === true;
  const confirmed = matched && (journey.notesConfirmed === true || verified);
  const unchanged = running && matched && snapshot.readingStatus?.sync?.completed === true && snapshot.readingStatus.sync.changed === false;
  const notesDir = String(cfg?.agent?.notesDir || '').trim();
  const readGranted = !!notesDir;
  const notesRead = {
    path: notesDir,
    granted: readGranted,
    relevant: usesAgent,
    ok: running && readGranted,
    label: !running ? '等待本地连接' : readGranted ? '已授权只读目录' : '尚未授权读取',
    detail: readGranted
      ? (usesAgent
        ? `本地 Agent 可只读检索此目录中的历史笔记（与写入目标分开确认）：${notesDir}`
        : `已保存只读目录（启用本地 Agent 后用于「对照我的笔记」）：${notesDir}`)
      : (usesAgent
        ? '已启用本地 Agent，尚未授权读取笔记库。授权后可在网页旁「对照我的笔记」。'
        : '启用本地 Agent 并授权只读目录后，阅读时可「对照我的笔记」（与写入目标分开确认）。'),
  };
  const notes = { destination, confirmed, verified,
    label: !running ? '等待本地连接' : verified ? '已验证写入' : unchanged ? '同步完成 · 无新改动' : confirmed ? '位置已确认 · 待同步' : '尚未确认位置',
    detail: verified ? '已记录当前写入目标的一次真实同步成功。如需让 Agent 读取历史笔记，请确认「笔记库读取授权」。'
      : unchanged ? '同步已完成，当前没有新增或改写内容。'
      : confirmed ? (cfg?.sync?.autoSync ? '已设为写入目标并开启自动同步；如需让 Agent 读取历史笔记，请再单独授权读取。' : '已设为批注写入目标，在网页侧栏点「同步」即可写回同一份文件；如需让 Agent 读取历史笔记，请再单独授权读取。')
      : '设置阅读批注的写入目标（持续写回同一份文件）；如需让本地 Agent 读取历史笔记，请再单独授权读取。' };
  const browser = { count: connections, error: pairingError, ok: running && !pairingError && connections > 0,
    label: pairingError ? '授权记录需处理' : connections ? `已授权 ${connections} 个浏览器` : '尚未授权',
    detail: pairingError ? '授权记录无法读取，连接已暂停；请在「设置 → 浏览器授权」查看处理指引。'
      : connections ? '已与浏览器连通，可在任意网页侧栏直接使用 AI 与同步。' : '在平时阅读的 Chrome 窗口里，点侧栏底部状态栏的橙色「连接桌面端」，或扩展设置页里的「连接桌面端」按钮，再回到本窗口点「允许连接」。' };
  let action;
  if (pairingError) action = { kind: 'support', label: '查看处理指引', title: '浏览器授权记录需要处理', detail: browser.detail };
  else if (!running) action = preparing ? { kind: 'none', label: '正在准备本地连接…', title: '正在准备你的阅读环境', detail: '窗口已就绪，本地连接正在后台准备。' }
    : { kind: 'support', label: '检查本地连接', title: '先恢复本地连接', detail: service.message || '阅读批注和下载不受影响；AI 与笔记同步需要本地连接。' };
  else if (!connections) action = { kind: 'browser', label: '查看连接指引', title: '在浏览器里点「连接桌面端」', detail: '在平时阅读的 Chrome 窗口里，点侧栏底部状态栏的橙色「连接桌面端」，或扩展设置页里的「连接桌面端」按钮，再回到本窗口点「允许连接」。' };
  else if (!journey.dismissed) action = { kind: 'setup', label: '继续首次准备', title: '接着完成你的阅读设置', detail: '可以随时跳过 AI 或笔记设置，之后随时回来修改。' };
  else if (!confirmed && destination) action = { kind: 'notes', label: '选择笔记保存位置', title: '阅读记录，保存到你选择的地方', detail: '设置阅读批注的写入目标（持续写回同一份文件）；如需让本地 Agent 读取历史笔记，请再单独授权读取。' };
  else action = { kind: 'practice', label: '去网页开始阅读', title: '准备好了，回到阅读吧', detail: ai.ok ? '划选文字即可流式解释与翻译，想法就地批注。' : '高亮、批注与下载可直接使用；需要 AI 时一键启用即可。' };
  return { running, preparing, browser, ai, notesRead, notes, action };
}
