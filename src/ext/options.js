import { request, sendRuntimeMessage } from './rpc.js';
import { companionCommands } from './setup-commands.js';
import * as api from '../core/api.js';
import { Settings, SETTINGS_CSS } from '../skill/settings.js';
import { BASE } from '../skill/theme.js';
import { wireDisclosure } from '../core/disclosure.js';
import { ReadingLibrary } from './library.js';
import { setupSupport } from './support.js';
import { setupUpdatePage } from './updates.js';
import { applyI18n, isEnglishLocale, registerEnFallbacks, t } from '../core/i18n.js';
import {
  LLM_PRESETS,
  findPreset,
  findPresetForConfig,
  ensureHostPermission,
  isLoopbackBaseUrl,
} from './direct-config.js';
import {
  chooseVaultTarget,
  reauthorizeVaultTarget,
  clearVaultTarget,
} from './vault-fsa.js';

registerEnFallbacks({
  opt_dw_eyebrow: 'Zero-Desktop Direct · Recommended',
  opt_dw_title: 'Zero-Desktop Direct Setup (Recommended · 60s)',
  opt_dw_subtitle: 'No Desktop Companion needed: bind your local Obsidian / Markdown folder for Vault Radar & single-file sync, connect AI / local Ollama, or sync directly to SiYuan Kernel.',
  opt_dw_vault_title: 'Obsidian / Local Markdown',
  opt_dw_vault_desc: 'Single-file incremental sync plus offline Vault Radar resonance across your past notes.',
  opt_dw_vault_mode_aria: 'Vault target type',
  opt_dw_vault_mode_obsidian: 'Obsidian Vault',
  opt_dw_vault_mode_markdown: 'Markdown Folder',
  opt_dw_vault_choose: 'Choose Vault Folder',
  opt_dw_vault_reauth: 'Re-authorize',
  opt_dw_vault_rescan: 'Rebuild Radar Index',
  opt_dw_vault_clear: 'Disconnect',
  opt_dw_vault_clip: 'Include clean article text when syncing (full-text clipping)',
  opt_dw_vault_unbound: 'Not connected',
  opt_dw_vault_unsupported: 'Unsupported in this browser',
  opt_dw_vault_ready_count: 'Connected · $1 notes · Vault Radar ready',
  opt_dw_vault_ready_zero: 'Connected · Vault Radar ready',
  opt_dw_vault_needs_reauth: 'Needs re-auth · $1',
  opt_dw_vault_folder_meta: 'Folder: $1',
  opt_dw_vault_picking: 'Select your vault folder in the dialog…',
  opt_dw_vault_scanning: 'Indexing Markdown notes for Vault Radar…',
  opt_dw_vault_bound_ok: 'Connected “$1” ($2 notes indexed). Vault Radar is ready.',
  opt_dw_vault_bound_simple: 'Connected “$1”. Single-file sync is ready.',
  opt_dw_vault_reauth_ok: 'Re-authorized “$1”. Vault Radar & sync restored.',
  opt_dw_vault_rescan_ok: 'Radar index refreshed: $1 notes indexed.',
  opt_dw_vault_cleared: 'Disconnected local vault folder. Existing files were not deleted.',
  opt_dw_vault_cancelled: 'Folder selection cancelled.',
  opt_dw_vault_clip_saved: 'Full-text clipping preference saved.',
  opt_dw_llm_title: 'AI Model & Local Ollama',
  opt_dw_llm_desc: 'Stream directly from DeepSeek, OpenAI, Claude, Gemini, or local Ollama / LM Studio — zero Desktop Companion required.',
  opt_dw_llm_detect: 'Detect Local Ollama / LM Studio',
  opt_dw_llm_detecting: 'Scanning local Ollama & LM Studio…',
  opt_dw_llm_detected_label: 'Detected local models',
  opt_dw_llm_preset_label: 'Provider preset',
  opt_dw_llm_baseurl_label: 'Base URL',
  opt_dw_llm_model_label: 'Model',
  opt_dw_llm_apikey_label: 'API Key',
  opt_dw_llm_apikey_saved: 'Saved (leave blank to keep)',
  opt_dw_llm_test: 'Test Connection',
  opt_dw_llm_testing: 'Testing connection…',
  opt_dw_llm_save: 'Save & Enable',
  opt_dw_llm_saving: 'Saving…',
  opt_dw_llm_unconfigured: 'Not configured',
  opt_dw_llm_enabled: 'Active · $1',
  opt_dw_llm_saved_off: 'Saved (disabled)',
  opt_dw_llm_detect_found: 'Detected $1 running ($2 models found).',
  opt_dw_llm_detect_empty: 'Detected $1 running, but no models are installed yet.',
  opt_dw_llm_detect_none: 'No running Ollama (11434) or LM Studio (1234) detected.',
  opt_dw_llm_test_ok: 'Connection verified · $1 ($2 ms)',
  opt_dw_llm_test_fail: 'Connection test failed: $1',
  opt_dw_llm_saved_ok: 'Direct AI saved and enabled ($1).',
  opt_dw_perm_denied: 'Domain permission was not granted. Action cancelled.',
  opt_dw_llm_need_model: 'Please enter a model name first.',
  opt_dw_sy_title: 'Direct SiYuan Kernel',
  opt_dw_sy_desc: 'Connect directly to local SiYuan Kernel API without Desktop Companion for idempotent daily & article sync.',
  opt_dw_sy_detect: 'Detect Local SiYuan',
  opt_dw_sy_detecting: 'Checking local SiYuan Kernel…',
  opt_dw_sy_origin_label: 'SiYuan Origin',
  opt_dw_sy_token_label: 'API Token',
  opt_dw_sy_token_placeholder: 'Copy API Token from SiYuan Settings → About',
  opt_dw_sy_notebook_label: 'Target Notebook',
  opt_dw_sy_notebook_placeholder: 'Click Load Notebooks first…',
  opt_dw_sy_load_nb: 'Load Notebooks',
  opt_dw_sy_loading_nb: 'Loading…',
  opt_dw_sy_prefix_label: 'Doc Path Prefix',
  opt_dw_sy_save: 'Save SiYuan Config',
  opt_dw_sy_unconfigured: 'Not configured',
  opt_dw_sy_enabled: 'Active',
  opt_dw_sy_running: 'SiYuan detected (v$1).',
  opt_dw_sy_not_running: 'Local SiYuan Kernel not detected. Open SiYuan and try again.',
  opt_dw_sy_nb_loaded: 'Loaded $1 notebooks.',
  opt_dw_sy_nb_empty: 'No open notebooks found in SiYuan.',
  opt_dw_sy_need_nb: 'Please load and select a target notebook first.',
  opt_dw_sy_saved_ok: 'Direct SiYuan sync saved and enabled.',
  opt_desktop_tier_eyebrow: 'Optional Advanced Tier',
  opt_desktop_tier_note: 'Optional advanced tier: connect Desktop Companion to unlock 8 local CLI Agents including Claude Code & Codex.',
  opt_native_perm_denied: 'Local desktop communication permission was not granted. Connection cancelled.',
});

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
    if (chrome.permissions?.contains && chrome.permissions?.request) {
      const hasNative = await chrome.permissions.contains({ permissions: ['nativeMessaging'] }).catch(() => true);
      if (!hasNative) {
        const granted = await chrome.permissions.request({ permissions: ['nativeMessaging'] }).catch(() => false);
        if (!granted) {
          $('desktop-status').dataset.error = 'true';
          $('desktop-status').textContent = t('opt_native_perm_denied', '未授予桌面端本地通信权限，已取消连接。');
          return;
        }
      }
    }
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

// ---------- v2.0 免桌面端直连配置（3 卡片工作台） ----------
function setupDirectWorkbench() {
  if (!$('direct-workbench')) return;

  const setStatus = (id, message, { error = false, tone = '' } = {}) => {
    const el = $(id);
    if (!el) return;
    el.textContent = message || '';
    el.dataset.error = String(Boolean(error));
    if (tone) el.dataset.tone = tone;
    else delete el.dataset.tone;
  };

  const setPill = (id, text, tone = '') => {
    const el = $(id);
    if (!el) return;
    el.textContent = text;
    if (tone) el.dataset.tone = tone;
    else delete el.dataset.tone;
  };

  const notifyConfigChanged = () => {
    request({ type: 'cf-configuration-changed' }).catch(() => {});
  };

  // --- Card 1: Obsidian / 本地 Markdown Vault + Vault Radar ---
  let vaultMode = 'obsidian';
  let vaultState = null;

  const renderVaultCard = (status) => {
    const s = (status && typeof status === 'object') ? status : {
      configured: false,
      supported: typeof globalThis.showDirectoryPicker === 'function',
      mode: vaultMode,
      name: '',
      needsReauth: false,
      noteCount: 0,
    };
    vaultState = s;
    const isObsidian = vaultMode === 'obsidian';
    $('dw-vault-mode-obsidian')?.setAttribute('aria-pressed', String(isObsidian));
    $('dw-vault-mode-markdown')?.setAttribute('aria-pressed', String(!isObsidian));

    if (!s.supported && !s.configured) {
      setPill('dw-vault-pill', t('opt_dw_vault_unsupported', '当前浏览器不支持'), 'warn');
    } else if (s.configured && s.needsReauth) {
      setPill('dw-vault-pill', t('opt_dw_vault_needs_reauth', '需要重新授权 · $1', s.name || vaultMode), 'warn');
    } else if (s.configured) {
      const count = Number(s.noteCount) || 0;
      setPill(
        'dw-vault-pill',
        count > 0
          ? t('opt_dw_vault_ready_count', '已绑定 · $1 篇笔记 · Vault Radar 就绪', count)
          : t('opt_dw_vault_ready_zero', '已绑定 · Vault Radar 就绪'),
        'ok',
      );
    } else {
      setPill('dw-vault-pill', t('opt_dw_vault_unbound', '未绑定'));
    }

    const folderEl = $('dw-vault-folder');
    if (folderEl) {
      folderEl.hidden = !s.configured;
      folderEl.textContent = s.configured
        ? t('opt_dw_vault_folder_meta', '目录：$1', s.name || vaultMode)
        : '';
    }
    if ($('dw-vault-reauth')) $('dw-vault-reauth').hidden = !(s.configured && s.needsReauth);
    if ($('dw-vault-rescan')) $('dw-vault-rescan').hidden = !(s.configured && !s.needsReauth);
    if ($('dw-vault-clear')) $('dw-vault-clear').hidden = !s.configured;
    if (typeof s.includeCleanArticle === 'boolean' && $('dw-vault-clip')) {
      $('dw-vault-clip').checked = s.includeCleanArticle;
    }
  };

  const loadVaultCard = async (mode) => {
    const payload = mode ? { type: 'cf-vault-status', mode } : { type: 'cf-vault-status' };
    const res = await request(payload).catch(() => null);
    if (res && typeof res === 'object') {
      if (res.mode === 'obsidian' || res.mode === 'markdown') vaultMode = res.mode;
      renderVaultCard(res);
    } else {
      renderVaultCard({
        configured: false,
        supported: typeof globalThis.showDirectoryPicker === 'function',
        mode: mode || vaultMode,
      });
    }
  };

  for (const btn of document.querySelectorAll('#dw-card-vault [data-vault-mode]')) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.vaultMode === 'markdown' ? 'markdown' : 'obsidian';
      if (next === vaultMode) return;
      vaultMode = next;
      setStatus('dw-vault-status', '');
      void loadVaultCard(vaultMode);
    });
  }

  $('dw-vault-choose')?.addEventListener('click', async () => {
    const btn = $('dw-vault-choose');
    if (btn.disabled) return;
    btn.disabled = true;
    setStatus('dw-vault-status', t('opt_dw_vault_picking', '请在系统窗口选择笔记库文件夹…'), { tone: 'muted' });
    try {
      const picked = await chooseVaultTarget({ mode: vaultMode });
      const includeCleanArticle = Boolean($('dw-vault-clip')?.checked);
      renderVaultCard({ ...picked, includeCleanArticle });
      await request({ type: 'cf-vault-prefs-save', mode: vaultMode, includeCleanArticle }).catch(() => null);
      setStatus('dw-vault-status', t('opt_dw_vault_scanning', '正在扫描笔记建立 Vault Radar 索引…'), { tone: 'muted' });
      const scan = await request({ type: 'cf-vault-scan', mode: vaultMode, force: false }).catch(() => null);
      if (scan && typeof scan === 'object' && scan.ok) {
        const noteCount = Number(scan.noteCount) || 0;
        renderVaultCard({ ...picked, includeCleanArticle, noteCount, scannedAt: scan.scannedAt || Date.now(), needsReauth: false });
        setStatus('dw-vault-status', t('opt_dw_vault_bound_ok', '已绑定「$1」，索引 $2 篇笔记，Vault Radar 已就绪。', picked.name || vaultMode, noteCount));
      } else {
        setStatus('dw-vault-status', t('opt_dw_vault_bound_simple', '已绑定「$1」，单文件直连同步已就绪。', picked.name || vaultMode));
      }
      notifyConfigChanged();
    } catch (err) {
      if (err?.name === 'AbortError') {
        setStatus('dw-vault-status', t('opt_dw_vault_cancelled', '已取消选择文件夹。'), { tone: 'muted' });
      } else {
        setStatus('dw-vault-status', err?.message || String(err), { error: true });
      }
    } finally {
      btn.disabled = false;
    }
  });

  $('dw-vault-reauth')?.addEventListener('click', async () => {
    const btn = $('dw-vault-reauth');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const result = await reauthorizeVaultTarget({ mode: vaultMode });
      const scan = await request({ type: 'cf-vault-scan', mode: vaultMode, force: false }).catch(() => null);
      const noteCount = (scan && typeof scan === 'object' && scan.ok)
        ? (Number(scan.noteCount) || 0)
        : (Number(result?.noteCount) || 0);
      renderVaultCard({ ...result, noteCount, needsReauth: false });
      setStatus('dw-vault-status', t('opt_dw_vault_reauth_ok', '已重新授权「$1」，同步与旧笔记共鸣已恢复。', result.name || vaultMode));
      notifyConfigChanged();
    } catch (err) {
      if (err?.name === 'AbortError') {
        setStatus('dw-vault-status', t('opt_dw_vault_cancelled', '已取消选择文件夹。'), { tone: 'muted' });
      } else {
        setStatus('dw-vault-status', err?.message || String(err), { error: true });
      }
    } finally {
      btn.disabled = false;
    }
  });

  $('dw-vault-rescan')?.addEventListener('click', async () => {
    const btn = $('dw-vault-rescan');
    if (btn.disabled) return;
    btn.disabled = true;
    setStatus('dw-vault-status', t('opt_dw_vault_scanning', '正在扫描笔记建立 Vault Radar 索引…'), { tone: 'muted' });
    try {
      const scan = await request({ type: 'cf-vault-scan', mode: vaultMode, force: true });
      const noteCount = Number(scan?.noteCount) || 0;
      renderVaultCard({ ...(vaultState || {}), configured: true, mode: vaultMode, needsReauth: false, noteCount, scannedAt: scan?.scannedAt || Date.now() });
      setStatus('dw-vault-status', t('opt_dw_vault_rescan_ok', '雷达索引已重建：共索引 $1 篇笔记。', noteCount));
      notifyConfigChanged();
    } catch (err) {
      setStatus('dw-vault-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
    }
  });

  $('dw-vault-clear')?.addEventListener('click', async () => {
    const btn = $('dw-vault-clear');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      await request({ type: 'cf-vault-clear', mode: vaultMode }).catch(() => null);
      await clearVaultTarget({ mode: vaultMode }).catch(() => null);
      renderVaultCard({
        configured: false,
        supported: typeof globalThis.showDirectoryPicker === 'function',
        mode: vaultMode,
        name: '',
        needsReauth: false,
        noteCount: 0,
      });
      setStatus('dw-vault-status', t('opt_dw_vault_cleared', '已解绑本地笔记库，原有本地文件未被删除。'), { tone: 'muted' });
      notifyConfigChanged();
    } catch (err) {
      setStatus('dw-vault-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
    }
  });

  $('dw-vault-clip')?.addEventListener('change', async () => {
    const includeCleanArticle = Boolean($('dw-vault-clip')?.checked);
    try {
      await request({ type: 'cf-vault-prefs-save', mode: vaultMode, includeCleanArticle });
      setStatus('dw-vault-status', t('opt_dw_vault_clip_saved', '已保存全文剪藏选项。'));
      notifyConfigChanged();
    } catch (err) {
      setStatus('dw-vault-status', err?.message || String(err), { error: true });
    }
  });

  // --- Card 2: AI 模型与本地 Ollama（免桌面端直连） ---
  const presetSelect = $('dw-llm-preset');
  const detectedWrap = $('dw-llm-detected-wrap');
  const detectedSelect = $('dw-llm-detected-models');
  let llmState = {
    preset: 'deepseek',
    provider: 'openai',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    enabled: false,
    apiKeySet: false,
  };

  if (presetSelect) {
    presetSelect.replaceChildren();
    for (const preset of LLM_PRESETS) {
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = preset.label;
      presetSelect.append(opt);
    }
  }

  const syncApiKeyPlaceholder = () => {
    const keyInput = $('dw-llm-api-key');
    if (!keyInput) return;
    const presetObj = findPreset(presetSelect?.value || '');
    if (llmState.apiKeySet) {
      keyInput.placeholder = t('opt_dw_llm_apikey_saved', '已保存（留空保留）');
    } else {
      keyInput.placeholder = presetObj?.keyPlaceholder || 'sk-...';
    }
  };

  const applyPresetSelection = (presetId, { overwriteFields = true } = {}) => {
    const presetObj = findPreset(presetId);
    if (!presetObj) return;
    llmState.preset = presetObj.id;
    llmState.provider = presetObj.provider;
    if (overwriteFields) {
      if (presetObj.baseUrl) $('dw-llm-base-url').value = presetObj.baseUrl;
      else if (presetObj.id === 'custom') $('dw-llm-base-url').value = '';
      if (presetObj.defaultModel) $('dw-llm-model').value = presetObj.defaultModel;
      else if (presetObj.id === 'ollama' || presetObj.id === 'lmstudio') {
        if (!$('dw-llm-model').value.trim()) $('dw-llm-model').value = '';
      }
    }
    syncApiKeyPlaceholder();
  };

  const renderLlmCard = (llm) => {
    if (!llm || typeof llm !== 'object') return;
    const presetId = llm.preset || findPresetForConfig(llm) || 'deepseek';
    const presetObj = findPreset(presetId);
    llmState = {
      preset: presetId,
      provider: llm.provider || presetObj?.provider || 'openai',
      baseUrl: llm.baseUrl ?? presetObj?.baseUrl ?? '',
      model: llm.model ?? '',
      enabled: Boolean(llm.enabled),
      apiKeySet: Boolean(llm.apiKeySet),
    };
    if (presetSelect) presetSelect.value = presetId;
    if ($('dw-llm-base-url')) $('dw-llm-base-url').value = llmState.baseUrl;
    if ($('dw-llm-model')) $('dw-llm-model').value = llmState.model;
    if ($('dw-llm-api-key')) $('dw-llm-api-key').value = '';
    syncApiKeyPlaceholder();

    const ready = Boolean(llm.configured ?? (
      llmState.enabled && llmState.model && (llmState.provider === 'anthropic'
        ? llmState.apiKeySet
        : Boolean(llmState.baseUrl && (llmState.apiKeySet || isLoopbackBaseUrl(llmState.baseUrl))))
    ));
    if (ready) {
      setPill('dw-llm-pill', t('opt_dw_llm_enabled', '已启用 · $1', llmState.model), 'ok');
    } else if (llmState.model || llmState.apiKeySet) {
      setPill('dw-llm-pill', t('opt_dw_llm_saved_off', '已保存（未启用）'));
    } else {
      setPill('dw-llm-pill', t('opt_dw_llm_unconfigured', '未配置'));
    }
  };

  const readLlmDraft = () => {
    const presetId = presetSelect?.value || 'custom';
    const presetObj = findPreset(presetId);
    const baseUrl = ($('dw-llm-base-url')?.value || '').trim();
    const model = ($('dw-llm-model')?.value || '').trim();
    const apiKey = ($('dw-llm-api-key')?.value || '').trim();
    const provider = presetObj ? presetObj.provider : (llmState.provider || 'openai');
    return { preset: presetId, provider, baseUrl, model, apiKey };
  };

  const ensurePermissionIfNeeded = async (url, statusId) => {
    const targetUrl = String(url || '').trim();
    if (!targetUrl || isLoopbackBaseUrl(targetUrl)) return true;
    try {
      const granted = await ensureHostPermission(targetUrl, globalThis.chrome);
      if (!granted) {
        setStatus(statusId, t('opt_dw_perm_denied', '未授予访问该域名的扩展权限，已取消操作。'), { error: true });
        return false;
      }
      return true;
    } catch (err) {
      setStatus(statusId, err?.message || String(err), { error: true });
      return false;
    }
  };

  presetSelect?.addEventListener('change', () => {
    applyPresetSelection(presetSelect.value, { overwriteFields: true });
    setStatus('dw-llm-status', '');
  });

  detectedSelect?.addEventListener('change', () => {
    const opt = detectedSelect.selectedOptions?.[0];
    if (!opt) return;
    if (opt.dataset.preset && presetSelect) {
      presetSelect.value = opt.dataset.preset;
      llmState.preset = opt.dataset.preset;
      llmState.provider = 'openai';
    }
    if (opt.dataset.baseUrl && $('dw-llm-base-url')) {
      $('dw-llm-base-url').value = opt.dataset.baseUrl;
    }
    if ($('dw-llm-model')) $('dw-llm-model').value = opt.value;
    syncApiKeyPlaceholder();
  });

  $('dw-llm-detect')?.addEventListener('click', async () => {
    const btn = $('dw-llm-detect');
    if (btn.disabled) return;
    btn.disabled = true;
    setStatus('dw-llm-status', t('opt_dw_llm_detecting', '正在探测本机 Ollama 与 LM Studio…'), { tone: 'muted' });
    try {
      const res = await request({ type: 'cf-direct-llm-detect' });
      const ollama = res?.ollama || { running: false, models: [] };
      const lmstudio = res?.lmstudio || { running: false, models: [] };
      const entries = [];
      for (const m of (ollama.models || [])) {
        entries.push({ preset: 'ollama', service: 'Ollama', baseUrl: ollama.baseUrl || 'http://127.0.0.1:11434/v1', model: m });
      }
      for (const m of (lmstudio.models || [])) {
        entries.push({ preset: 'lmstudio', service: 'LM Studio', baseUrl: lmstudio.baseUrl || 'http://127.0.0.1:1234/v1', model: m });
      }
      if (entries.length) {
        if (detectedSelect && detectedWrap) {
          detectedSelect.replaceChildren();
          for (const item of entries) {
            const opt = document.createElement('option');
            opt.value = item.model;
            opt.textContent = `${item.service}: ${item.model}`;
            opt.dataset.preset = item.preset;
            opt.dataset.baseUrl = item.baseUrl;
            detectedSelect.append(opt);
          }
          detectedWrap.hidden = false;
        }
        const first = entries[0];
        if (presetSelect) presetSelect.value = first.preset;
        llmState.preset = first.preset;
        llmState.provider = 'openai';
        if ($('dw-llm-base-url')) $('dw-llm-base-url').value = first.baseUrl;
        if ($('dw-llm-model')) $('dw-llm-model').value = first.model;
        syncApiKeyPlaceholder();
        setStatus('dw-llm-status', t('opt_dw_llm_detect_found', '检测到 $1 运行中（发现 $2 个本地模型）。', first.service, entries.length));
      } else if (ollama.running || lmstudio.running) {
        const svc = ollama.running ? 'Ollama' : 'LM Studio';
        const presetId = ollama.running ? 'ollama' : 'lmstudio';
        if (presetSelect) presetSelect.value = presetId;
        applyPresetSelection(presetId, { overwriteFields: true });
        if (detectedWrap) detectedWrap.hidden = true;
        setStatus('dw-llm-status', t('opt_dw_llm_detect_empty', '检测到 $1 运行中，但尚未拉取本地模型。', svc), { tone: 'muted' });
      } else {
        if (detectedWrap) detectedWrap.hidden = true;
        setStatus('dw-llm-status', t('opt_dw_llm_detect_none', '未检测到运行中的 Ollama (11434) 或 LM Studio (1234)。'), { tone: 'muted' });
      }
    } catch (err) {
      setStatus('dw-llm-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
    }
  });

  $('dw-llm-test')?.addEventListener('click', async () => {
    const btn = $('dw-llm-test');
    if (btn.disabled) return;
    const draft = readLlmDraft();
    if (!draft.model) {
      setStatus('dw-llm-status', t('opt_dw_llm_need_model', '请先填写模型名称。'), { error: true });
      return;
    }
    btn.disabled = true;
    setStatus('dw-llm-status', t('opt_dw_llm_testing', '正在测试模型连接…'), { tone: 'muted' });
    try {
      const targetUrl = draft.provider === 'anthropic' ? (draft.baseUrl || 'https://api.anthropic.com') : draft.baseUrl;
      if (!(await ensurePermissionIfNeeded(targetUrl, 'dw-llm-status'))) return;
      const result = await request({ type: 'cf-direct-llm-test', draft, llm: draft });
      if (result?.ok) {
        setStatus('dw-llm-status', t('opt_dw_llm_test_ok', '连接正常 · $1（$2 ms）', result.model || draft.model, result.latencyMs ?? 0));
      } else {
        setStatus('dw-llm-status', t('opt_dw_llm_test_fail', '测试失败：$1', result?.error || '未知错误'), { error: true });
      }
    } catch (err) {
      setStatus('dw-llm-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
    }
  });

  $('dw-llm-save')?.addEventListener('click', async () => {
    const btn = $('dw-llm-save');
    if (btn.disabled) return;
    const draft = readLlmDraft();
    if (!draft.model) {
      setStatus('dw-llm-status', t('opt_dw_llm_need_model', '请先填写模型名称。'), { error: true });
      return;
    }
    btn.disabled = true;
    setStatus('dw-llm-status', t('opt_dw_llm_saving', '正在保存…'), { tone: 'muted' });
    try {
      const targetUrl = draft.provider === 'anthropic' ? (draft.baseUrl || 'https://api.anthropic.com') : draft.baseUrl;
      if (!(await ensurePermissionIfNeeded(targetUrl, 'dw-llm-status'))) return;
      const llmPatch = {
        preset: draft.preset,
        provider: draft.provider,
        baseUrl: draft.baseUrl,
        model: draft.model,
        enabled: true,
        ...(draft.apiKey ? { apiKey: draft.apiKey } : {}),
      };
      const saved = await request({ type: 'cf-direct-config-save', patch: { llm: llmPatch } });
      if (saved?.llm) renderLlmCard(saved.llm);
      else renderLlmCard({ ...llmPatch, apiKeySet: Boolean(draft.apiKey || llmState.apiKeySet), configured: true });
      setStatus('dw-llm-status', t('opt_dw_llm_saved_ok', '已保存并启用直连模型（$1）。', draft.model));
      notifyConfigChanged();
    } catch (err) {
      setStatus('dw-llm-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
    }
  });

  // --- Card 3: 思源笔记直连（免桌面端 Kernel API） ---
  const nbSelect = $('dw-sy-notebook');
  const pathList = $('dw-sy-path-list');
  let syState = {
    origin: 'http://127.0.0.1:6806',
    notebookId: '',
    docPathPrefix: '/ContextFlow',
    enabled: false,
    tokenSet: false,
  };

  const ensureNotebookOption = (id, name = '') => {
    if (!nbSelect || !id) return;
    if (![...nbSelect.options].some((o) => o.value === id)) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = name || id;
      nbSelect.append(opt);
    }
    nbSelect.value = id;
  };

  const renderSiYuanCard = (sy) => {
    if (!sy || typeof sy !== 'object') return;
    syState = {
      origin: sy.origin || 'http://127.0.0.1:6806',
      notebookId: sy.notebookId || '',
      docPathPrefix: sy.docPathPrefix || '/ContextFlow',
      enabled: Boolean(sy.enabled),
      tokenSet: Boolean(sy.tokenSet),
    };
    if ($('dw-sy-origin')) $('dw-sy-origin').value = syState.origin;
    if ($('dw-sy-prefix')) $('dw-sy-prefix').value = syState.docPathPrefix;
    if ($('dw-sy-token')) {
      $('dw-sy-token').value = '';
      $('dw-sy-token').placeholder = syState.tokenSet
        ? t('opt_dw_llm_apikey_saved', '已保存（留空保留）')
        : t('opt_dw_sy_token_placeholder', '在思源「设置 → 关于」复制 API Token');
    }
    if (syState.notebookId) ensureNotebookOption(syState.notebookId);
    const configured = Boolean(sy.configured ?? (syState.enabled && syState.tokenSet && syState.notebookId));
    setPill('dw-sy-pill', configured ? t('opt_dw_sy_enabled', '已启用') : t('opt_dw_sy_unconfigured', '未配置'), configured ? 'ok' : '');
  };

  const loadSiYuanPathSuggestions = async (origin, token, notebookId) => {
    if (!pathList || !notebookId) return;
    try {
      const paths = await request({
        type: 'cf-direct-siyuan-paths',
        origin,
        ...(token ? { token } : {}),
        notebookId,
      });
      if (!Array.isArray(paths)) return;
      pathList.replaceChildren();
      for (const p of paths) {
        const opt = document.createElement('option');
        opt.value = String(p);
        pathList.append(opt);
      }
    } catch { /* non-critical autocomplete */ }
  };

  $('dw-sy-detect')?.addEventListener('click', async () => {
    const btn = $('dw-sy-detect');
    if (btn.disabled) return;
    btn.disabled = true;
    setStatus('dw-sy-status', t('opt_dw_sy_detecting', '正在探测本机思源笔记…'), { tone: 'muted' });
    try {
      const origin = ($('dw-sy-origin')?.value || '').trim() || 'http://127.0.0.1:6806';
      const res = await request({ type: 'cf-direct-siyuan-detect', origin });
      if (res?.running) {
        if (res.origin && $('dw-sy-origin')) $('dw-sy-origin').value = res.origin;
        setStatus('dw-sy-status', t('opt_dw_sy_running', '检测到本机思源运行中（v$1）。', res.version || '?'));
      } else {
        setStatus('dw-sy-status', t('opt_dw_sy_not_running', '未检测到本机思源运行，请先打开思源笔记。'), { tone: 'muted' });
      }
    } catch (err) {
      setStatus('dw-sy-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
    }
  });

  $('dw-sy-load-nb')?.addEventListener('click', async () => {
    const btn = $('dw-sy-load-nb');
    if (btn.disabled) return;
    const origin = ($('dw-sy-origin')?.value || '').trim() || 'http://127.0.0.1:6806';
    const token = ($('dw-sy-token')?.value || '').trim();
    btn.disabled = true;
    const prevLabel = btn.textContent;
    btn.textContent = t('opt_dw_sy_loading_nb', '读取中…');
    try {
      if (!(await ensurePermissionIfNeeded(origin, 'dw-sy-status'))) return;
      const notebooks = await request({
        type: 'cf-direct-siyuan-notebooks',
        origin,
        ...(token ? { token } : {}),
      });
      if (!Array.isArray(notebooks) || !notebooks.length) {
        setStatus('dw-sy-status', t('opt_dw_sy_nb_empty', '思源中没有已打开的笔记本。'), { tone: 'muted' });
        return;
      }
      if (nbSelect) {
        const previous = nbSelect.value || syState.notebookId;
        nbSelect.replaceChildren();
        for (const nb of notebooks) {
          const opt = document.createElement('option');
          opt.value = nb.id;
          opt.textContent = nb.name || nb.id;
          nbSelect.append(opt);
        }
        nbSelect.value = notebooks.some((n) => n.id === previous) ? previous : notebooks[0].id;
        void loadSiYuanPathSuggestions(origin, token, nbSelect.value);
      }
      setStatus('dw-sy-status', t('opt_dw_sy_nb_loaded', '已读取 $1 个笔记本。', notebooks.length));
    } catch (err) {
      setStatus('dw-sy-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  });

  nbSelect?.addEventListener('change', () => {
    const origin = ($('dw-sy-origin')?.value || '').trim() || 'http://127.0.0.1:6806';
    const token = ($('dw-sy-token')?.value || '').trim();
    if (nbSelect.value) void loadSiYuanPathSuggestions(origin, token, nbSelect.value);
  });

  $('dw-sy-save')?.addEventListener('click', async () => {
    const btn = $('dw-sy-save');
    if (btn.disabled) return;
    const origin = ($('dw-sy-origin')?.value || '').trim() || 'http://127.0.0.1:6806';
    const token = ($('dw-sy-token')?.value || '').trim();
    const notebookId = nbSelect?.value || '';
    const docPathPrefix = ($('dw-sy-prefix')?.value || '').trim() || '/ContextFlow';
    if (!notebookId) {
      setStatus('dw-sy-status', t('opt_dw_sy_need_nb', '请先读取并选择目标笔记本。'), { error: true });
      return;
    }
    btn.disabled = true;
    try {
      if (!(await ensurePermissionIfNeeded(origin, 'dw-sy-status'))) return;
      const syPatch = {
        origin,
        ...(token ? { token } : {}),
        notebookId,
        docPathPrefix,
        enabled: true,
      };
      const saved = await request({ type: 'cf-direct-config-save', patch: { siyuan: syPatch } });
      if (saved?.siyuan) renderSiYuanCard(saved.siyuan);
      else renderSiYuanCard({ ...syPatch, tokenSet: Boolean(token || syState.tokenSet), configured: true });
      setStatus('dw-sy-status', t('opt_dw_sy_saved_ok', '思源直连配置已保存并启用。'));
      notifyConfigChanged();
    } catch (err) {
      setStatus('dw-sy-status', err?.message || String(err), { error: true });
    } finally {
      btn.disabled = false;
    }
  });

  // 初始化三张直连卡片（只读加载，绝不自动测试或自动保存）
  applyPresetSelection('deepseek', { overwriteFields: true });
  void loadVaultCard();
  request({ type: 'cf-direct-config-get' }).then((cfg) => {
    if (!cfg || typeof cfg !== 'object') return;
    if (cfg.llm) renderLlmCard(cfg.llm);
    if (cfg.siyuan) renderSiYuanCard(cfg.siyuan);
  }).catch(() => {});
}

setupDirectWorkbench();
