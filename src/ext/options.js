import { request, sendRuntimeMessage } from './rpc.js';
import { companionCommands } from './setup-commands.js';
import * as api from '../core/api.js';
import { Settings, SETTINGS_CSS } from '../skill/settings.js';
import { BASE } from '../skill/theme.js';
import { wireDisclosure } from '../core/disclosure.js';
import { ReadingLibrary } from './library.js';
import { setupSupport } from './support.js';
import { setupUpdatePage } from './updates.js';
import { applyI18n, isEnglishLocale, t } from '../core/i18n.js';

applyI18n(document);
if (isEnglishLocale()) {
  const enLinks = {
    'https://pengheliu.github.io/ContextFlow/': 'https://pengheliu.github.io/ContextFlow/en/',
    'https://pengheliu.github.io/ContextFlow/demo.html': 'https://pengheliu.github.io/ContextFlow/en/demo.html',
    'https://pengheliu.github.io/ContextFlow/download.html': 'https://pengheliu.github.io/ContextFlow/en/download.html',
    'https://pengheliu.github.io/ContextFlow/feedback.html': 'https://pengheliu.github.io/ContextFlow/feedback.html#in-english',
  };
  for (const link of document.querySelectorAll('a[href]')) {
    const localized = enLinks[link.getAttribute('href')];
    if (localized) link.setAttribute('href', localized);
  }
}

const $ = (id) => document.getElementById(id);
const input = $('pair-token');
const submit = document.querySelector('button[type=submit]');
const connection = $('connect');
const advanced = $('advanced-connection');
const setupKey = 'desktopSetup';
const installKey = 'installedAt';
const DAY_MS = 24 * 60 * 60 * 1000;
let setupTouched = false, connecting = false;
let desktopSetup = { version: 1, consent: false, downloadViewedAt: 0 };
wireDisclosure(connection,{bodyClass:'connection-content',duration:200});
function syncConnectionDisclosureLabel() {
  if (!isEnglishLocale()) return;
  const label = connection.querySelector('summary [data-disclosure-label]');
  if (label) label.textContent = connection.dataset.expanded === 'true' ? t('cf_collapse', '收起') : t('cf_expand', '展开');
}
syncConnectionDisclosureLabel();
connection.querySelector('summary')?.addEventListener('click', () => queueMicrotask(syncConnectionDisclosureLabel));
connection.addEventListener('toggle', syncConnectionDisclosureLabel);
if (connection.disclosure) {
  const origSync = connection.disclosure.sync;
  connection.disclosure.sync = () => { origSync(); syncConnectionDisclosureLabel(); };
}
const commands = companionCommands(chrome.runtime.id);
const readingHelp = () => {
  const visible = location.hash === '#reading-help';
  $('reading-help').hidden = !visible;
  if (visible) $('reading-help').scrollIntoView({ block: 'start' });
};
readingHelp();
addEventListener('hashchange', readingHelp);
for (const [id, command] of Object.entries({
  'directory-command': commands.check, 'install-command': commands.setup,
  'pair-command': commands.pair, 'revoke-command': commands.revoke,
  'restart-command': commands.restart, 'service-command': commands.service,
})) $(id).textContent = command;
const version = chrome.runtime.getManifest().version;
const buildId = typeof __CONTEXTFLOW_BUILD__ === 'string' ? __CONTEXTFLOW_BUILD__ : '';
setupSupport({ request, version, build: buildId });
setupUpdatePage({ request, version });
// 「✓ 扩展已安装」只在安装当天（24h 内）显示，之后换成低调的版本号小字
const badge = $('installed-badge');
if (badge && chrome.storage?.local?.get) {
  chrome.storage.local.get(installKey).then((stored) => {
    const saved = Number(stored?.[installKey]);
    if (Number.isFinite(saved) && saved > 0) {
      if (Date.now() - saved >= DAY_MS) {
        badge.className = 'small';
        badge.style.marginLeft = 'auto';
        badge.textContent = `v${version}`;
      }
    } else {
      chrome.storage.local.set?.({ [installKey]: Date.now() })?.catch?.(() => {});
    }
  }).catch(() => {});
}
let library;
let currentView = '';
function libraryView() {
  const selected=location.hash==='#library';
  const support=location.hash==='#support';
  const updates=location.hash==='#updates';
  const nextView=selected ? 'library' : support ? 'support' : updates ? 'updates' : location.hash==='#connect' ? 'connect' : 'start';
  const viewChanged = currentView && currentView !== nextView;
  currentView = nextView;
  document.body.dataset.view = nextView;
  $('support').hidden=!support;
  $('updates').hidden=!updates;
  $('reading-library').hidden=!selected;
  document.title=selected
    ? t('opt_title_library', '我的阅读库 · ContextFlow')
    : support
      ? t('opt_title_support', '帮助与反馈 · ContextFlow')
      : updates
        ? t('opt_title_updates', '应用更新 · ContextFlow')
        : location.hash==='#connect'
          ? t('opt_title_connect', '连接你的 AI 与笔记 · ContextFlow')
          : t('opt_title_start', '欢迎使用 ContextFlow · 从第一条批注开始');
  for(const link of document.querySelectorAll('.page-nav a')) {
    if(link.dataset.view===document.body.dataset.view)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (viewChanged && location.hash !== '#reading-help') {
    window.scrollTo?.(0, 0);
  }
  if(selected && !library) {
    library=new ReadingLibrary($('reading-library'),{
      version,
      flush:()=>request({type:'cf-flush-reading'}),
      getReviewState:()=>request({type:'cf-review-state'}),
      onReviewAction:action=>request({type:'cf-review-action',action}),
      onJumpToSource:payload=>request({type:'cf-set-pending-jump',...payload}).catch(()=>{}),
    });
    library.action(()=>library.refresh());
  } else if(selected && !library.busy) library.action(()=>library.refresh());
}
libraryView();window.addEventListener('hashchange',libraryView);
const companionDownload = 'https://github.com/PengheLiu/ContextFlow/releases/download/v' + version + '/contextflow-companion-' + version + '.zip';
$('download-companion').href = companionDownload;
$('update-companion').href = companionDownload;
$('download-companion').textContent = t('opt_download_companion_ver', '下载本地服务包 v$1', version);

function desktopProgress() {
  $('connect-desktop').disabled = connecting;
  $('journey-download').dataset.visited = String(!!desktopSetup.downloadViewedAt);
  if (desktopSetup.downloadViewedAt) {
    $('download-progress').textContent = t('opt_download_visited_hint', '已打开过下载页；启动 ContextFlow 桌面端后点击下方「连接桌面端」即可。');
    $('download-desktop').textContent = t('opt_download_reopen_btn', '再次打开下载页 ↗');
  }
}
async function saveDesktopProgress() {
  try { await chrome.storage.local.set({ [setupKey]: desktopSetup }); }
  catch { /* non-critical progress hint */ }
}
desktopProgress();
chrome.storage.local.get(setupKey).then(stored => {
  const value = stored[setupKey];
  if (setupTouched || value?.version !== 1) return;
  desktopSetup = { version: 1, consent: true,
    downloadViewedAt: Number.isFinite(value.downloadViewedAt) && value.downloadViewedAt > 0 ? value.downloadViewedAt : 0 };
  desktopProgress();
}).catch(() => {});
$('download-desktop').addEventListener('click', () => {
  setupTouched = true; desktopSetup.downloadViewedAt = Date.now();
  desktopProgress(); saveDesktopProgress();
});
$('jump-connect').addEventListener('click', () => {
  $('journey-connect').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('connect-desktop').focus({ preventScroll: true });
});

api.setTransport((path, init = {}) => sendRuntimeMessage({ type: 'cf-fetch', path,
  init: { method: init.method, body: init.body } }, { timeoutMs: 25000 })
  .then(result => result || { status: 0, body: { error: t('opt_err_no_response', '本地服务未响应') } })
  .catch(error => ({ status: 0, body: { error: error.message, code: error.code } })));

let paired = false;
let pairingSource = '';
let settings;
let checking = false;
let lastCheck = 0;
function show(message, error = false) {
  $('status').textContent = message;
  $('status').dataset.error = String(error);
}
function progress(cfg) {
  const tr = cfg.translate;
  const model = tr.apiKeySet && tr.model && (tr.provider === 'anthropic' || tr.baseUrl);
  const agentReady = cfg.explain?.backend === 'agent' && !!cfg.agent?.id;
  const notesAuthorized = !!String(cfg.agent?.notesDir || '').trim();
  const checked = cfg.connectionChecks?.model;
  const agentChecked = agentReady ? cfg.connectionChecks?.agents?.[cfg.agent.id] : null;
  const modelStatus = checked
    ? checked.ok
      ? t('opt_prog_model_ok', '模型配置已保存，连接测试已通过')
      : t('opt_prog_model_fail', '模型配置已保存，上次连接测试未通过')
    : t('opt_prog_model_untested', '模型配置已保存（尚未测试当前连接）');
  if (agentReady && !model) {
    const agentStatus = agentChecked?.ok
      ? t('opt_prog_agent_ok', '本地 Agent 已配置（连接测试已通过）')
      : t('opt_prog_agent_saved', '本地 Agent 已配置');
    $('setup-progress').textContent = notesAuthorized
      ? t('opt_prog_agent_with_notes', '$1，已授权笔记库；笔记目的地见「笔记同步」。', agentStatus)
      : t('opt_prog_agent_need_notes', '$1；如需「对照我的笔记」，请在下方「解释与 Agent」授权只读笔记库。', agentStatus);
  } else if (model) {
    $('setup-progress').textContent = t('opt_prog_ready', '$1；笔记目的地见「笔记同步」。', modelStatus);
  } else {
    $('setup-progress').textContent = t('opt_prog_no_model', '本地服务已连接；模型或 Agent 尚未配齐。只同步笔记可跳过 AI，直接设置「笔记同步」。');
  }
  request({ type: 'cf-configuration-changed' }).catch(() => {});
}
async function configuration({ refresh = false } = {}) {
  if (!settings) {
    const shadow = $('configuration').attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = BASE + SETTINGS_CSS + ':host{display:block}.folio{border:1px solid var(--cf-line);border-radius:8px;background:var(--cf-paper)}.save{bottom:0}.folio-kicker{display:none}';
    const mount = document.createElement('div');
    shadow.append(style, mount);
    settings = new Settings(shadow, mount, api, null, { standalone: true, onSaved: progress });
  }
  if (!settings.cfg || (refresh && !settings.dirty && !settings.saving && !settings.modelWorking && !settings.agentWorking)) {
    if (settings.cfg) await settings.loadConfig();
    else await settings.load();
    if (settings.cfg) progress(settings.cfg);
  }
  await settings.checkService();
}
function savedPairing(value, source = pairingSource) {
  paired = value;
  pairingSource = value ? source : '';
  $('check-connection').hidden = !value;
  $('disconnect').hidden = !value;
  $('connection-tools').hidden = !value;
}
async function connectionView(state, service) {
  const connected = state === 'connected' || state === 'update-required';
  const legacy = paired && pairingSource !== 'desktop';
  $('update-help').hidden = state !== 'update-required';
  $('service-version').textContent = service?.serviceVersion || t('opt_version_unknown', '版本未知');
  $('desktop-connect').hidden = connected;
  $('first-setup').hidden = connected || (paired && state !== 'incompatible');
  $('pair-section').hidden = connected || (paired && state === 'unavailable');
  $('restart-help').hidden = !(paired && state === 'unavailable');
  $('next-step').hidden = !connected;
  const messages = {
    connected: t('opt_state_connected', '本地服务已连接。现在可直接配置模型与笔记。'),
    unavailable: t('opt_state_unavailable', '配对信息仍保留，但本地服务没有响应。无需重新安装扩展或重新配对。'),
    unauthorized: legacy
      ? t('opt_state_unauth_legacy', '配对码已失效或被撤销。请在高级与兼容方式中恢复连接。')
      : t('opt_state_unauth_desktop', '浏览器授权已失效或被撤销。请重新连接，并在桌面端批准本次申请。'),
    unpaired: t('opt_state_unpaired', '尚未连接 · 高亮、批注和导出已经可以使用。'),
    incompatible: t('opt_state_incompatible', '本地连接响应不兼容。请核对桌面端与扩展版本后重试。'),
    'update-required': service?.serviceTooOld && service?.requiredServiceVersion
      ? t('opt_state_version_mismatch', '桌面端版本（v$1）低于当前扩展要求（v$2+），请更新桌面端后重启。现有配对、批注和笔记保留。', service.serviceVersion || '?', service.requiredServiceVersion)
      : t('opt_state_update_req', '服务已连接，但版本能力不足：请更新桌面端并重启。现有配对、批注和笔记保留。'),
  };
  $('connection-state').textContent = messages[state] || t('opt_state_unknown', '暂时无法确认连接。请检查本地应用状态后重试。');
  const next = {
    unpaired: t('opt_next_unpaired', '先从官网下载并打开桌面端，再点下方蓝色/橙色「连接桌面端」按钮（网页侧栏顶部或页脚状态行旁也可发起）。基础批注和导出现在就能用。'),
    connected: t('opt_next_connected', '模型、Agent 与笔记各自确认和测试；之后回到文章继续阅读。'),
    unavailable: legacy
      ? t('opt_next_unavail_legacy', '打开原来的命令行服务；下方已展开恢复步骤。也可以安装桌面端并按提示迁移。')
      : t('opt_next_unavail_desktop', '请打开 ContextFlow 桌面端，等服务就绪后点击「检查本地服务连接」。'),
    unauthorized: legacy
      ? t('opt_next_unauth_legacy', '已有配对码不能继续使用。旧服务步骤已展开；桌面端用户也可以在上方重新连接。')
      : t('opt_next_unauth_desktop', '原有批注和笔记保留。重新授权不会自动调用模型或读取笔记。'),
    incompatible: t('opt_next_incompatible', '请更新桌面端后重新检查连接。使用旧命令行服务的用户请查看下方兼容方式。'),
    'update-required': t('opt_next_update_req', '连接和数据保留。请先从官网下载最新桌面端覆盖安装并重启，再测试模型或修改配置。'),
  };
  $('connection-next').textContent = next[state] || t('opt_next_unknown', '基础阅读仍可用。可以稍后重试，或前往帮助与反馈。');
  $('connection-label').textContent = connected
    ? t('opt_conn_label_connected', '本地服务已连接')
    : state === 'unpaired'
      ? t('opt_conn_optional', '按需开启')
      : t('opt_conn_label_action', '连接需要处理');
  $('connection-summary').textContent = connected
    ? t('opt_conn_summary_connected', '模型、Agent 与笔记分开配置；展开查看各自状态')
    : t('opt_conn_summary', '基础批注无需配置，AI 与笔记同步按需连接');
  connection.dataset.connectionState=state;
  if (legacy && ['unauthorized', 'unavailable', 'incompatible'].includes(state)) advanced.open = true;
  if (legacy && state === 'unauthorized') $('repair-pairing').open = true;
  if (connected) await configuration({ refresh: true });
}
async function checkConnection() {
  if (checking || !paired) return;
  checking = true;
  $('check-connection').disabled = true;
  $('connection-state').textContent = t('opt_checking_service', '正在检查本地服务…');
  try { const result = await request({ type: 'cf-check' }); await connectionView(result.state, result.service); }
  catch { $('connection-state').textContent = t('opt_channel_unavail', '扩展通道暂不可用，请重新打开本页后再检查。'); }
  finally {
    checking = false;
    lastCheck = Date.now();
    $('check-connection').disabled = false;
  }
}
function followHash() { if (location.hash === '#connect') { connection.open = true;connection.disclosure.sync(); } }
followHash();
window.addEventListener('hashchange', followHash);
window.addEventListener('focus', () => { if (Date.now() - lastCheck > 5000) checkConnection(); });
$('check-connection').addEventListener('click', checkConnection);
$('connect-desktop').addEventListener('click', async () => {
  const button = $('connect-desktop');
  if (button.disabled || connecting) return;
  connecting = true; desktopProgress(); button.setAttribute('aria-busy', 'true');
  button.textContent = t('cf_waiting_desktop', '等待桌面端批准…');
  $('desktop-status').dataset.error = 'false';
  $('desktop-status').textContent = t('opt_desktop_approve_hint', '请切到 ContextFlow 桌面端点击「允许连接」。');
  try {
    await request({ type: 'cf-connect-native', consent: true });
    savedPairing(true, 'desktop');
    const result = await request({ type: 'cf-check' });
    await connectionView(result.state, result.service);
    if (result.state === 'connected' || result.state === 'update-required') {
      $('desktop-status').textContent = t('opt_desktop_connected', '桌面端已连接，配置和测试记录会在插件与桌面端实时同步。');
      $('next-step').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } else { $('desktop-status').textContent = t('opt_desktop_saved_wait', '授权已保存，但本地服务尚未就绪。请检查桌面端后重试连接检查。'); }
  } catch (error) { $('desktop-status').dataset.error = 'true'; $('desktop-status').textContent = error.message; }
  finally { connecting = false; button.textContent = t('cf_connect_desktop', '连接桌面端'); button.removeAttribute('aria-busy'); desktopProgress(); }
});

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($(button.dataset.copy).textContent);
      $('copy-status').textContent = t('opt_cmd_copied_hint', '命令已复制。先进入服务文件夹再粘贴；目录或 Node.js 版本不对会停止，不执行 npm。');
      button.textContent = t('opt_btn_copied', '已复制');
    } catch {
      button.textContent = t('opt_btn_copy_manual', '请手动复制');
      $('copy-status').textContent = t('opt_cmd_copy_fail', '浏览器未允许复制，请直接选中完整命令复制。');
    }
  });
}
input.addEventListener('input', () => { input.value = input.value.trim(); });
input.addEventListener('paste', (event) => {
  const code = event.clipboardData?.getData('text')?.trim();
  if (/^[A-Za-z0-9_-]{43}$/.test(code || '')) { event.preventDefault(); input.value = code; }
});
$('pair-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  show(t('opt_pair_connecting', '正在连接本机服务…'));
  try {
    await request({ type: 'cf-connect', token: input.value.trim(), consent: $('consent').checked });
    input.value = '';
    savedPairing(true, 'companion');
    const result = await request({ type: 'cf-check' });
    await connectionView(result.state, result.service);
    show(t('opt_pair_success', '连接成功，配对码已安全保存。'));
    $('next-step').scrollIntoView({ block: 'start', behavior: 'smooth' });
  } catch (error) {
    show(error.message, true); // Retain input on failure so a stopped service can be started and retried.
  } finally { submit.disabled = false; }
});
$('disconnect').addEventListener('click', async () => {
  try {
    await request({ type: 'cf-disconnect' });
    savedPairing(false);
    desktopProgress();
    settings = null;
    // Keep the existing ShadowRoot; reuse it on a later pairing rather than attach twice.
    const host = $('configuration');
    if (host.shadowRoot) host.replaceWith(Object.assign(document.createElement('div'), { id: 'configuration' }));
    await connectionView('unpaired');
    $('desktop-status').dataset.error = 'false';
    $('desktop-status').textContent = t('opt_disconnected_msg', '已断开本扩展连接，笔记与模型配置未删除。桌面端授权可在「设置与帮助 → 浏览器授权」中撤销。');
  } catch (error) { show(error.message, true); }
});
request({ type: 'cf-status' }).then(async ({ paired: stored, source }) => {
  savedPairing(stored, source);
  if (stored) { await checkConnection(); }
  else {
    await connectionView('unpaired');
    // 配对前静默探测已安装桌面端版本，若版本过旧提前展示更新提示（不触发桌面端弹窗）
    request({ type: 'cf-probe-native' }).then((probe) => {
      if (paired || !probe?.updateRequired) return;
      $('update-help').hidden = false;
      $('service-version').textContent = probe.serviceVersion || t('opt_version_unknown', '版本未知');
      $('desktop-status').dataset.error = 'true';
      $('desktop-status').textContent = t(
        'opt_prepair_version_mismatch',
        '检测到本机桌面端版本（v$1）低于当前扩展要求（v$2+），请先从官网下载更新桌面端再连接。',
        probe.serviceVersion || '?',
        probe.requiredServiceVersion || '',
      );
    }).catch(() => {});
  }
}).catch((error) => { connection.open = true; show(error.message, true); });
