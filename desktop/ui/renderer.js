import * as api from '../../src/core/api.js';
import { Settings, SETTINGS_CSS } from '../../src/skill/settings.js';
import { BASE } from '../../src/skill/theme.js';
import { STEPS, productState, noteDestination } from './product-state.js';
import { destinationIdentity } from '../../src/core/destination.js';
import { installInputModality } from './focus.js';

const ICONS = {
  home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
  spark: '<path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z"/>',
  folder: '<path d="M3 7h7l2 2h9v11H3z"/><path d="M3 7V4h7l2 3h8v2"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="3" fill="currentColor" stroke="none"/>',
  browser: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  reading: '<path d="M12 6C8 3 4 4 2 5v15c3-1 7-1 10 1 3-2 7-2 10-1V5c-2-1-6-2-10 1zM12 6v15"/><path d="M5 9h4M5 12h4M16 9h3M16 12h3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  update: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>',
  updateArrow: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4"/>',
};
// Desktop changes only the shared form's density and placement. Brand colors,
// focus states and status meanings come from the same tokens as the extension.
const DESKTOP_FORM_CSS = `
  :host{display:block}
  .folio-kicker{display:none}
  .chapter-deck{padding:0;background:none;gap:12px}
  .chapter{
    border-radius:14px!important;border-color:var(--cf-line-soft)!important;
    box-shadow:inset 0 1px 0 var(--cf-specular),0 1px 2px rgba(20,20,19,.035);
    transition:border-color .18s var(--cf-motion-ease-out);
  }
  .chapter[data-expanded=true]{border-color:var(--cf-line)!important}
  .folio{font-size:13.5px;font-weight:500;letter-spacing:-.01em}
  .chapter-head{padding:15px 18px;transition:background .16s var(--cf-motion-ease-out)}
  .chapter-head:hover{background:var(--cf-hover)}
  .chapter-body{padding:16px 18px 20px}
  .chapter button,.save>button,.desktop-field-picker{
    border-radius:var(--cf-radius-control);font-size:12px;font-weight:550;
    box-shadow:inset 0 1px 0 var(--cf-specular);
  }
  .chapter button,.desktop-field-picker{
    transition:background .16s var(--cf-motion-ease-out),border-color .16s var(--cf-motion-ease-out),
      transform .26s var(--cf-motion-spring);
  }
  .chapter button:active:not(:disabled),.save>button:active:not(:disabled),.desktop-field-picker:active:not(:disabled){
    transform:scale(.965);transition-duration:45ms;transition-timing-function:var(--cf-motion-press-ease);
  }
  .desktop-field-picker{
    align-self:flex-start;justify-self:start;padding:5px 12px;margin-top:4px;
    border:1px solid var(--cf-line);
    background:var(--cf-paper-raised);color:var(--cf-accent);cursor:pointer;min-height:30px;
  }
  .desktop-field-picker:hover:not(:disabled){background:var(--cf-sunk-hover);border-color:var(--cf-line-strong)}
  .desktop-field-picker:focus-visible{outline:2.5px solid var(--cf-focus-line);outline-offset:2px}
  .destination{display:none}
  .desktop-form[data-dirty=true]{padding-bottom:6px}
  .save{
    position:sticky;bottom:0;border:1px solid var(--cf-line-strong);border-radius:12px;
    margin-top:16px;padding:10px 14px 10px 16px;
    background:var(--cf-glass-raised);
    backdrop-filter:blur(18px) saturate(160%);-webkit-backdrop-filter:blur(18px) saturate(160%);
    box-shadow:inset 0 1px 0 var(--cf-specular),var(--cf-shadow-float);
  }
  .save::before{display:none}
  .save>button{
    color:var(--cf-on-accent);min-height:32px;padding:6px 15px;font-weight:600;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28);
  }
  .save>button:hover:not(:disabled){background:var(--cf-accent-hover);border-color:var(--cf-accent-hover);color:var(--cf-on-accent);transform:translateY(-1px)}
  .desktop-form:not([data-dirty=true]) .save{display:none}
  .settings-toast{position:static;inset:auto;transform:none;margin:12px 0 0;max-width:100%;width:auto;overflow-wrap:anywhere;border-radius:10px}
  .settings-toast.bad{background:var(--cf-bad-soft);color:var(--cf-bad)}
  .settings-status{margin-bottom:12px;border-radius:10px}
  .settings-status:not(.bad){display:none}
  .chapter-state{border-radius:999px;padding:2px 9px;font-variant-numeric:tabular-nums}
  .chapter-state[data-state=ok]{background:var(--cf-ok-soft);color:var(--cf-ok)}
  @media(max-width:650px){
    .chapter-head{padding:14px 12px}.chapter-body{padding:16px 12px}
    .chapter-meta{max-width:150px}.save{padding:10px 12px}
  }
  @media(prefers-reduced-motion:reduce){
    *,*::before,*::after{transition:none!important;animation:none!important}
  }
`;

export function startDesktopUI({ desktop = window.contextflowDesktop, serviceAPI = api, root = document, poll = true } = {}) {
  const win = root.defaultView, $ = id => root.getElementById(id);
  const disposeInputModality = installInputModality({ root });
  const darkMedia = typeof win.matchMedia === 'function' ? win.matchMedia('(prefers-color-scheme: dark)') : null;
  const syncTheme = () => {
    const tone = darkMedia?.matches ? 'dark' : 'light';
    root.documentElement.dataset.theme = tone;
    const host = $('configuration');
    if (host) host.dataset.theme = tone;
  };
  syncTheme();
  darkMedia?.addEventListener?.('change', syncTheme);
  serviceAPI.setTransport?.((path, init) => desktop.request(path, { method: init?.method, body: init?.body }));
  let current, cfg, settings, loadingSettings, refreshing, refreshAgain = false, activePage = 'home', initialized = false, disposed = false;
  let activeSettingsTab = 'general';
  let pairingSignature = '', recoverySignature = '', discoverySignature = '', readGrantSignature = '', explicitPageRequested = false, liveUpdates;
  const busyButtons = new Set();
  const verifyingCandidates = new Set();
  const localModelErrors = new Map();
  let suppressSaveNotice = false;
  let readGrantDeferred = false;
  let readGrantPrompted = false;
  let lastShownPairingWarning = '';
  let refreshQueued = false;
  function requestRefresh() {
    if (disposed || refreshQueued) return;
    refreshQueued = true;
    queueMicrotask(() => { refreshQueued = false; if (!disposed) refresh(); });
  }
  const make = (tag, className, text) => { const el = root.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; };
  for (const placeholder of root.querySelectorAll('[data-icon]')) placeholder.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[placeholder.dataset.icon] || ICONS.info}</svg>`;
  for (const button of root.querySelectorAll('nav [data-page]')) button.setAttribute('aria-label', button.textContent.trim());
  let toastTimer = null;
  function clearToastTimer() {
    if (toastTimer) { win.clearTimeout(toastTimer); toastTimer = null; }
  }
  function notice(message, error = false, { persist = error, durationMs = 4500 } = {}) {
    clearToastTimer();
    $('toast').hidden = false; $('toast').dataset.error = String(error);
    $('toast').setAttribute('role', error ? 'alert' : 'status'); $('toast-message').textContent = message;
    if (!error && !persist && durationMs > 0) {
      toastTimer = win.setTimeout(() => {
        toastTimer = null;
        if (!disposed) $('toast').hidden = true;
      }, durationMs);
      toastTimer?.unref?.();
    }
  }
  $('dismiss-toast').onclick = () => { clearToastTimer(); $('toast').hidden = true; };
  const skipLink = root.querySelector('.skip-link');
  const skipFocus = event => {
    if (event.target === skipLink && root.documentElement.dataset.inputModality !== 'keyboard') skipLink.blur();
  };
  root.addEventListener('focusin', skipFocus);
  if (root.activeElement === skipLink) skipLink.blur();
  if (skipLink) skipLink.onclick = event => { event.preventDefault(); $('main').focus({ preventScroll: true }); };
  async function perform(button, operation) {
    if (button.disabled || disposed) return;
    busyButtons.add(button); button.disabled = true; button.setAttribute('aria-busy', 'true');
    try { await operation(); } catch (error) { notice(error.message || '操作未完成，请重试。', true); }
    finally { busyButtons.delete(button); button.disabled = false; button.removeAttribute('aria-busy'); if (!disposed) await refresh(); }
  }
  function badge(id, text, state = '') { $(id).textContent = text; $(id).dataset.state = state; }
  function mode() { return activePage === 'notes' || activePage === 'setup' && current?.journey?.step === 'notes' ? 'notes' : 'ai'; }
  function showDraft() {
    const dirty = !!settings?.dirty;
    if (settings) settings.form.dataset.dirty = String(dirty);
    $('draft-note').dataset.dirty = String(dirty);
    $('draft-note').textContent = dirty ? '有未保存的更改。切换页面会保留草稿；「保存更改」会提交 AI 与笔记的全部未保存改动。' : 'AI 与笔记共用一份配置。切换页面保留草稿；「保存更改」会提交所有未保存的改动。';
    renderConfirmation(); renderJourney();
  }
  async function configuration({ force = false } = {}) {
    const running = current?.service?.state === 'running'; $('settings-unavailable').hidden = running;
    if (!running) return;
    if (loadingSettings) return loadingSettings;
    if (!settings) {
      syncTheme();
      const shadow = $('configuration').attachShadow({ mode: 'open' }), style = make('style');
      style.textContent = BASE + SETTINGS_CSS + DESKTOP_FORM_CSS;
      const mount = make('div'); shadow.append(style, mount);
      const settingsAPI = { ...serviceAPI, getConfig: async () => cfg || serviceAPI.getConfig() };
      settings = new Settings(shadow, mount, settingsAPI, null, { standalone: true, desktop: true,
        chooseFolder: target => desktop.chooseFolder(target), chooseAgent: () => desktop.chooseAgent(),
        onSaved: saved => {
          cfg = saved;
          if (mode() === 'notes' && noteDestination(saved)) {
            desktop.onboarding?.({ notesConfirmed: true, expectedDestination: destinationIdentity(saved) })
              .then(updated => { if (updated && current) current.journey = updated; renderConfirmation(); renderJourney(); })
              .catch(() => {});
          }
          if (!suppressSaveNotice) notice('更改已保存，浏览器扩展与桌面端即时同步。');
          showDraft();
          if (current) { renderDiscovery(); renderReadGrant(); }
        },
        onStateChange: () => {
          showDraft();
          if (current) { renderDiscovery(); renderReadGrant(); }
          if (settings && !settings.dirty && !settings.saving && !settings.modelWorking && !settings.agentWorking) requestRefresh();
        },
      });
      for (const event of ['input', 'change']) mount.addEventListener(event, () => queueMicrotask(showDraft));
    }
    if (!settings.cfg || force && !settings.dirty && !settings.modelWorking && !settings.agentWorking && !settings.saving && !settings.detecting && !settings.sh.activeElement?.matches('input,select,button')) {
      loadingSettings = settings.load();
      try { await loadingSettings; } finally { loadingSettings = null; }
    }
    settings.setPresentation(mode()); showDraft();
  }
  function parkWorkspace() {
    if ($('agent-read-grant') && $('agent-read-grant').parentElement !== $('settings-workspace')) {
      $('agent-discovery').insertAdjacentElement('afterend', $('agent-read-grant'));
    }
    if ($('settings-workspace').parentElement !== $('workspace-parking')) $('workspace-parking').append($('settings-workspace'));
  }
  async function placeWorkspace({ force = false } = {}) {
    const onSetupRead = activePage === 'setup' && current?.journey?.step === 'read';
    if (onSetupRead) {
      parkWorkspace();
      if ($('agent-read-grant') && $('setup-read-slot') && $('agent-read-grant').parentElement !== $('setup-read-slot')) {
        $('setup-read-slot').append($('agent-read-grant'));
      }
      await configuration({ force });
      renderReadGrant();
      return;
    }
    if ($('agent-read-grant') && $('agent-read-grant').parentElement !== $('settings-workspace')) {
      $('agent-discovery').insertAdjacentElement('afterend', $('agent-read-grant'));
    }
    let target;
    if (activePage === 'ai') target = 'ai-slot';
    if (activePage === 'notes') target = 'notes-slot';
    if (activePage === 'setup' && ['tools', 'notes'].includes(current?.journey?.step)) target = `setup-${current.journey.step}-slot`;
    if (!target) { parkWorkspace(); return; }
    if ($('settings-workspace').parentElement !== $(target)) $(target).append($('settings-workspace'));
    const notes = mode() === 'notes'; $('agent-discovery').hidden = notes; $('note-discovery').hidden = !notes; $('note-confirmation').hidden = !notes;
    if (notes && $('settings-workspace').firstElementChild !== $('note-confirmation')) $('settings-workspace').prepend($('note-confirmation'));
    await configuration({ force });
    renderReadGrant();
  }
  const SETTINGS_PAGES = new Set(['ai', 'notes', 'support']);
  const SETTINGS_TABS = {
    general: { title: '通用与后台', intro: '重新运行首次配置、管理登录后自动启动、菜单栏常驻与本地服务运行状态。' },
    browser: { title: '浏览器授权', intro: '查看与管理已授权连接 ContextFlow 笺流的浏览器实例。' },
    data: { title: '数据与恢复', intro: '创建本机恢复点、打开数据与日志目录或导出脱敏诊断。' },
    updates: { title: '关于与更新', intro: '查看当前版本、检查更新、应用内下载校验安装或访问在线指南。' },
  };
  function selectSettingsTab(tab) {
    const next = SETTINGS_TABS[tab] ? tab : 'general';
    activeSettingsTab = next;
    for (const pane of root.querySelectorAll('[data-settings-pane]')) {
      pane.hidden = pane.dataset.settingsPane !== next;
    }
    if ($('settings-panel-title')) $('settings-panel-title').textContent = SETTINGS_TABS[next].title;
    if ($('settings-panel-intro')) $('settings-panel-intro').textContent = SETTINGS_TABS[next].intro;
  }
  function syncNav() {
    const inSettings = SETTINGS_PAGES.has(activePage);
    if ($('sidebar-workspace')) $('sidebar-workspace').hidden = inSettings;
    if ($('sidebar-settings')) $('sidebar-settings').hidden = !inSettings;
    for (const button of root.querySelectorAll('nav [data-page]')) {
      const target = button.dataset.page;
      const tab = button.dataset.settingsTab;
      const active = target === 'support'
        ? activePage === 'support' && tab === activeSettingsTab
        : target === (activePage === 'setup' ? 'home' : activePage);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }
  async function page(name, { focus = true, force = false, tab } = {}) {
    if (!['home', 'setup', 'ai', 'notes', 'support'].includes(name)) return;
    activePage = name;
    if (name === 'support') selectSettingsTab(tab || activeSettingsTab);
    for (const section of root.querySelectorAll('main>section[data-view]')) section.hidden = section.dataset.view !== name;
    syncNav();
    await placeWorkspace({ force });
    $('main').scrollTop = 0;
    if (focus) root.querySelector(`main>[data-view="${name}"] h1`)?.focus({ preventScroll: true });
  }
  async function journey(patch) {
    const updated = await desktop.onboarding(patch);
    if (updated?.step) current.journey = updated;
    else current.journey = { ...current.journey, ...patch };
    await refresh();
  }
  function currentStep() { const step = current?.journey?.step; return STEPS.includes(step) ? step : 'connect'; }
  async function goStep(step) { await journey({ step, dismissed: false }); renderJourney(); await page('setup'); }
  for (const button of root.querySelectorAll('[data-page]')) button.onclick = () => perform(button, () => page(button.dataset.page, { force: true, tab: button.dataset.settingsTab }));
  if ($('open-settings')) $('open-settings').onclick = () => perform($('open-settings'), () => page('ai', { force: true }));
  if ($('exit-settings')) $('exit-settings').onclick = () => perform($('exit-settings'), () => page('home', { force: true }));
  function nextIncompleteStep() {
    const state = productState(current, cfg);
    if (!state.browser.ok) return 'connect';
    if (!state.ai.ok) return 'tools';
    if (cfg?.explain?.backend === 'agent' && !state.notesRead.granted) return 'read';
    if (!state.notes.confirmed) return 'notes';
    return currentStep();
  }
  async function openReadGrantFlow() {
    readGrantDeferred = false;
    readGrantPrompted = true;
    await page('ai', { force: true, focus: false });
    renderReadGrant();
    $('agent-read-grant')?.scrollIntoView?.({ block: 'center', behavior: 'auto' });
    $('agent-read-grant')?.focus?.({ preventScroll: true });
  }
  for (const button of root.querySelectorAll('[data-step]')) button.onclick = () => perform(button, () => goStep(button.dataset.step));
  $('resume-setup').onclick = () => perform($('resume-setup'), () => goStep(currentStep()));
  if ($('home-resume-setup')) $('home-resume-setup').onclick = () => perform($('home-resume-setup'), () => goStep(nextIncompleteStep()));
  if ($('notes-read-action')) $('notes-read-action').onclick = () => perform($('notes-read-action'), openReadGrantFlow);
  if ($('go-read-grant')) $('go-read-grant').onclick = () => perform($('go-read-grant'), openReadGrantFlow);
  if ($('reopen-setup')) $('reopen-setup').onclick = () => perform($('reopen-setup'), () => goStep('connect'));
  $('defer-setup').onclick = () => perform($('defer-setup'), async () => { await journey({ dismissed: true }); await page('home'); notice('准备进度已保留，随时可从「继续首次准备」接着设置。'); });
  $('setup-back').onclick = () => perform($('setup-back'), () => goStep(STEPS[Math.max(0, STEPS.indexOf(currentStep()) - 1)]));
  $('setup-skip').onclick = () => perform($('setup-skip'), () => goStep(STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(currentStep()) + 1)]));
  $('setup-next').onclick = () => perform($('setup-next'), async () => {
    const state = productState(current, cfg), step = currentStep();
    const readNeedsChoice = step === 'read' && cfg?.explain?.backend === 'agent' && !!cfg?.agent?.id && !state.notesRead.granted && !readGrantDeferred;
    if (step === 'connect' && !state.browser.ok
      || step === 'tools' && (!state.ai.ok || settings?.dirty || settings?.saving || settings?.agentWorking || settings?.modelWorking)
      || readNeedsChoice || (step === 'read' && (settings?.dirty || settings?.saving))
      || step === 'notes' && (!state.notes.confirmed || settings?.dirty || settings?.saving)) {
      throw new Error('请先完成当前步骤，或点击「暂时跳过」稍后再配置。');
    }
    if (currentStep() === 'finish') { await journey({ dismissed: true }); await page('home'); await desktop.action('practice'); }
    else await goStep(STEPS[STEPS.indexOf(currentStep()) + 1]);
  });
  async function action(name) {
    if (name === 'browser' && current?.pairingError) throw new Error('浏览器授权记录需要处理，请在「设置 → 浏览器授权」查看处理指引。原文件未修改。');
    const result = await desktop.action(name);
    if (name === 'diagnostics' && result) notice('脱敏诊断已导出；未包含文章、网址、密钥或原始日志。');
    if (name === 'browser') notice('已打开连接指引。请在你平时阅读的 Chrome 窗口里点「连接桌面端」（侧栏底部状态栏橙色按钮或扩展设置页），再回到本窗口点「允许连接」。');
    return result;
  }
  for (const button of root.querySelectorAll('[data-action]')) button.onclick = () => perform(button, () => action(button.dataset.action));
  async function showUpdates() {
    await page('support', { tab: 'updates', focus: false });
    $('updates-card').scrollIntoView?.({ block: 'center', behavior: 'auto' });
    $('updates-card').focus({ preventScroll: true });
  }
  $('update-prompt').onclick = () => perform($('update-prompt'), showUpdates);
  $('check-updates').onclick = () => perform($('check-updates'), async () => {
    if (current) { current.updates = { ...current.updates, checking: true }; renderUpdates(); }
    const result = await desktop.updates('check');
    if (result && current) { current.updates = result; renderUpdates(); }
  });
  $('download-update').onclick = () => perform($('download-update'), () => desktop.updates('download'));
  if ($('download-artifact')) $('download-artifact').onclick = () => perform($('download-artifact'), async () => {
    const result = await desktop.updates('download-artifact');
    if (result && current) { current.updates = result; liveUpdates = result; renderUpdates(); }
    notice('安装包已下载并通过 SHA-256 校验，可点击「退出旧版并打开安装器」完成升级。');
  });
  if ($('install-update')) $('install-update').onclick = () => perform($('install-update'), () => desktop.updates('install-downloaded'));
  for (const button of root.querySelectorAll('[data-discover]')) button.onclick = () => perform(button, async () => { await desktop.discover({ fresh: true }); notice('已重新检查本机工具；发现结果不代表已经授权或测试通过。'); });
  $('home-primary').onclick = () => perform($('home-primary'), async () => {
    const kind = productState(current, cfg).action.kind;
    if (['setup', 'notes', 'ai', 'support'].includes(kind)) {
      await page(kind, kind === 'support' ? { tab: current?.pairingError ? 'browser' : 'general' } : {});
      if (kind === 'support') {
        if (current?.pairingError) { $('pairing-repair-guide').open = true; $('pairing-repair-guide').scrollIntoView?.({ block: 'start' }); }
        else $('service-controls').open = true;
      }
    }
    else if (kind !== 'none') await action(kind);
  });
  $('setup-pairing-help').onclick = () => perform($('setup-pairing-help'), async () => {
    await page('support', { tab: 'browser' }); $('pairing-repair-guide').open = true; $('pairing-repair-guide').scrollIntoView?.({ block: 'start' });
  });
  $('open-at-login').onchange = () => perform($('open-at-login'), async () => { await desktop.preferences({ openAtLogin: $('open-at-login').checked }); notice('登录启动设置已更新。'); });
  $('create-recovery').onclick = () => perform($('create-recovery'), async () => { await desktop.recovery('create'); notice('本机恢复点已创建，本地服务已重新启动。浏览器离线记录与笔记目的地文件不在恢复点范围内。'); });
  $('confirm-notes').onclick = () => perform($('confirm-notes'), async () => {
    if (settings?.dirty || settings?.saving || !productState(current, cfg).notes.destination) throw new Error('请先保存笔记位置，再确认使用。');
    await journey({ notesConfirmed: true, expectedDestination: destinationIdentity(cfg) }); notice('保存位置已确认，尚未自动写入。请在网页侧栏点击「同步」，完成真实写入验证。');
    if (!$('verify-sync').hidden) $('verify-sync').focus();
  });
  $('edit-notes').onclick = () => perform($('edit-notes'), async () => {
    await configuration(); if (!settings?.cfg) throw new Error('请先恢复本地连接。');
    const chapter = settings.$('s-chapter-archive'); chapter.open = true; chapter.disclosure?.sync();
    const field = settings.$(settings.$('s-backend').value === 'obsidian' ? 's-vaultPath' : settings.$('s-backend').value === 'siyuan' ? 's-origin' : 's-mdDir');
    field.focus(); field.scrollIntoView?.({ block: 'center', behavior: 'auto' });
  });

  function renderConfirmation() {
    if (!current) return;
    const state = productState(current, cfg), notes = state.notes, dirty = !!settings?.dirty;
    $('note-confirmation').dataset.state = !dirty && notes.verified ? 'verified' : !dirty && notes.confirmed ? 'confirmed' : 'pending';
    $('note-confirm-title').textContent = notes.verified ? '当前写入目标已验证写入' : notes.confirmed ? '写入目标已确认，下一步在网页同步' : '确认批注写入目标';
    $('note-confirm-detail').textContent = dirty ? '有尚未保存的改动。请先保存，再确认最终写入目标。' : notes.detail;
    $('note-confirm-path').textContent = notes.destination ? `${notes.destination.name} · ${notes.destination.path}${notes.destination.folder ? ` · ${notes.destination.folder}` : ''}` : '尚未保存有效的批注写入目标。';
    $('confirm-notes').hidden = notes.confirmed && !dirty;
    $('confirm-notes').disabled = !state.running || dirty || !!settings?.saving || !notes.destination;
    $('verify-sync').hidden = !notes.confirmed || dirty;
    $('verify-sync').textContent = notes.verified ? '回到阅读页面' : '去网页验证同步';
    const showReadLink = state.running && !state.notesRead.granted;
    if ($('note-read-separation-hint')) $('note-read-separation-hint').hidden = !showReadLink;
    if ($('go-read-grant')) $('go-read-grant').hidden = !showReadLink;
  }
  function renderJourney() {
    if (!current) return;
    const step = currentStep(), index = STEPS.indexOf(step), state = productState(current, cfg);
    for (const button of root.querySelectorAll('[data-step]')) {
      if (button.dataset.step === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
      button.dataset.complete = String(button.dataset.step === 'connect' ? state.browser.ok
        : button.dataset.step === 'tools' ? state.ai.ok
        : button.dataset.step === 'read' ? state.notesRead.granted
        : button.dataset.step === 'notes' ? state.notes.confirmed : false);
    }
    for (const name of STEPS) $(`setup-${name}`).hidden = name !== step;
    $('setup-back').disabled = index === 0;
    $('setup-skip').hidden = step === 'finish';
    $('setup-skip').textContent = step === 'connect' ? '暂不连接'
      : step === 'tools' ? '稍后配置 AI'
      : step === 'read' ? '暂不授权读取'
      : '稍后选择写入目标';
    $('setup-next').textContent = step === 'finish' ? '完成，去练习阅读' : '继续';
    const formBusy = !!(settings?.saving || settings?.agentWorking || settings?.modelWorking);
    const readNeedsChoice = cfg?.explain?.backend === 'agent' && !!cfg?.agent?.id && !state.notesRead.granted && !readGrantDeferred;
    const blocked = step === 'connect' ? !state.browser.ok
      : step === 'tools' ? !state.ai.ok || !!settings?.dirty || formBusy
      : step === 'read' ? readNeedsChoice || !!settings?.dirty || formBusy
      : step === 'notes' ? !state.notes.confirmed || !!settings?.dirty || formBusy : false;
    $('setup-next').disabled = blocked || busyButtons.has($('setup-next'));
    const hint = $('setup-next-hint');
    if (hint) {
      hint.hidden = !blocked;
      hint.textContent = formBusy ? '正在完成测试或保存，请稍候…' : step === 'tools' ? settings?.dirty ? '测试当前选择并保存更改后，即可继续。' : '请先测试所选回答方式；也可以选择「稍后配置 AI」。'
        : step === 'read' ? settings?.dirty ? '请先保存未提交的更改，再继续。' : '请选择要授权读取的笔记库，或点击「暂不授权读取」稍后再配置。'
        : step === 'notes' ? settings?.dirty ? '先保存当前笔记位置，再确认使用。' : '请确认批注写入目标；确认不会自动写入笔记。'
          : state.browser.error ? '浏览器授权记录需要处理。请查看处理指引；基础批注与导出仍可用。' : '请先在你平时阅读的 Chrome 窗口里点「连接桌面端」，再回到本窗口点「允许连接」。';
    }
    const browserStatus = $('setup-browser-status');
    browserStatus.replaceChildren();
    if (state.browser.error) {
      browserStatus.textContent = state.browser.detail;
      browserStatus.dataset.error = 'true';
      browserStatus.dataset.state = '';
    } else if (!state.running) {
      browserStatus.textContent = current.service?.message || '等待本地连接准备完成…';
      browserStatus.dataset.error = String(!state.preparing);
      browserStatus.dataset.state = '';
    } else if (state.browser.count) {
      browserStatus.textContent = `${state.browser.label}。可以继续选择 AI。`;
      browserStatus.dataset.error = 'false';
      browserStatus.dataset.state = 'ok';
    } else if (current.bridgeReady) {
      const dot = make('span', 'waiting-dot');
      dot.setAttribute('aria-hidden', 'true');
      browserStatus.append(dot, make('span', '', '等待浏览器连接…'));
      browserStatus.dataset.error = 'false';
      browserStatus.dataset.state = 'waiting';
    } else {
      browserStatus.textContent = '本地浏览器连接尚未就绪，请重新打开应用或在「设置 → 浏览器授权」检查。';
      browserStatus.dataset.error = 'true';
      browserStatus.dataset.state = '';
    }
    $('setup-pairing-help').hidden = !state.browser.error;
    const summary = $('finish-summary'); summary.replaceChildren();
    for (const [label, value, ok] of [
      ['浏览器', state.browser.label, state.browser.ok],
      ['AI 回答（可选）', state.ai.label, state.ai.ok],
      ['笔记库读取授权（可选）', state.notesRead.label, state.notesRead.ok],
      ['笔记写入目标（可选）', state.notes.label, state.notes.verified],
    ]) {
      const row = make('div', 'finish-row'); row.append(make('span', '', label)); const status = make('span', 'badge', value); status.dataset.state = ok ? 'ok' : label === '浏览器' && state.browser.error ? 'bad' : ''; row.append(status); summary.append(row);
    }
    const setupComplete = (current.journey?.step === 'finish' && current.journey?.dismissed)
      || (state.browser.ok && (state.ai.ok || state.notes.confirmed));
    $('resume-setup').hidden = setupComplete;
    $('resume-setup').textContent = current.journey?.dismissed ? '继续首次准备' : '返回首次准备';
    const readRequired = cfg?.explain?.backend === 'agent';
    const coreReady = state.browser.ok && state.ai.ok && state.notes.confirmed && (!readRequired || state.notesRead.granted);
    if ($('home-resume-setup')) {
      const showHomeResume = state.running && !state.browser.error && !coreReady && state.action.kind !== 'setup';
      $('home-resume-setup').hidden = !showHomeResume;
      const remaining = [!state.browser.ok, !state.ai.ok, ...(readRequired ? [!state.notesRead.granted] : []), !state.notes.confirmed].filter(Boolean).length;
      $('home-resume-setup').textContent = `继续首次准备（剩余 ${remaining} 项）→`;
    }
  }
  function renderPairings(rows, error = '') {
    const signature = JSON.stringify([rows, !!error]); if (signature === pairingSignature) return;
    pairingSignature = signature; const list = $('pairings'); list.replaceChildren();
    $('pairing-repair-guide').hidden = !error;
    if (error) { const message = make('p', 'inline-status', '授权记录无法读取，数量暂不可确认。原文件已保留；连接与撤销已暂停。请按下方指引处理。'); message.dataset.error = 'true'; message.setAttribute('role', 'alert'); list.append(message); return; }
    if (!rows.length) { list.append(make('p', 'empty-state', '还没有已授权的浏览器。基础批注与下载不需要连接。')); return; }
    for (const row of rows) {
      const article = make('article', 'pairing-row'), copy = make('div'), button = make('button', '', '撤销');
      copy.append(make('strong', '', row.label), make('small', '', `安装编号 ${row.instanceId?.slice(0, 8) || '旧版'} · ${new Date(row.updatedAt).toLocaleDateString()}`));
      button.type = 'button'; button.setAttribute('aria-label', `撤销 ${row.label} 的服务访问权限`);
      button.onclick = () => perform(button, async () => { await desktop.revoke(row.id, row.instanceId); notice('此浏览器的服务访问权限已撤销，阅读记录与笔记保留。'); });
      article.append(copy, button); list.append(article);
    }
  }
  function renderRecovery(rows) {
    const signature = JSON.stringify(rows); if (signature === recoverySignature) return;
    recoverySignature = signature; $('recovery-points').replaceChildren();
    for (const row of rows) {
      const article = make('article', 'pairing-row'), title = make('div', '', new Date(row.createdAt).toLocaleString()), button = make('button', '', '恢复');
      button.type = 'button'; button.onclick = () => perform(button, async () => {
        if (await desktop.recovery('restore', row.id)) {
          settings = null; loadingSettings = null; const replacement = make('div'); replacement.id = 'configuration'; $('configuration').replaceWith(replacement);
          notice('已恢复本机数据。请重新核对模型连接与笔记目的地；浏览器授权和已写入笔记不回退。');
        }
      }); article.append(title, button); $('recovery-points').append(article);
    }
  }
  const canTestAgent = row => (row.connectionTestSupported ?? row.safeSupport !== 'unsupported');
  async function chooseCandidate(kind, row) {
    if (current?.service?.state !== 'running') throw new Error('请等待本地连接就绪，再选择。');
    if (settings?.saving || settings?.modelWorking || settings?.agentWorking || verifyingCandidates.size > 0) throw new Error('请先完成当前保存或测试，再切换工具。');
    const key = kind === 'agents' ? `agents:${row.id}` : kind === 'localModels' ? `localModels:${normalizeUrl(row.baseUrl)}` : '';
    const isOneClickAgent = kind === 'agents' && row.safeSupport !== 'unsupported';
    const canVerifyNow = kind === 'localModels'
      ? typeof serviceAPI.testModel === 'function'
      : isOneClickAgent && canTestAgent(row) && typeof serviceAPI.testAgent === 'function';
    if (canVerifyNow) {
      verifyingCandidates.add(key);
      if (current) renderDiscovery();
    }
    try {
      await configuration();
      if (!settings?.cfg) throw new Error('请等待本地连接就绪，再选择。');
      if (settings.saving || settings.modelWorking || settings.agentWorking) throw new Error('请先完成当前保存或测试，再切换工具。');
      const field = (id, value, event = 'input') => { const el = settings.$(id); el.value = value; el.dispatchEvent(new win.Event(event, { bubbles: true })); return el; };
      if (kind === 'localModels') {
        const baseKey = normalizeUrl(row.baseUrl);
        const alreadyActive = cfg?.explain?.backend === 'llm' && normalizeUrl(cfg?.translate?.baseUrl) === baseKey && !settings.dirty;
        if (!alreadyActive) {
          field('s-exBackend', 'llm', 'change');
          field('s-preset', row.id || '', 'change');
          field('s-provider', 'openai', 'change');
          field('s-baseUrl', row.baseUrl || '');
          if (row.models?.[0]) field('s-model', row.models[0]);
          suppressSaveNotice = true;
          try { cfg = await settings.persist({ silent: true }); }
          finally { suppressSaveNotice = false; }
        }
        localModelErrors.delete(baseKey);
        if (canVerifyNow) {
          if (current) renderDiscovery();
          void settings.testModel().then(result => {
            if (disposed) return;
            if (result?.ok) {
              localModelErrors.delete(baseKey);
              notice(`已启用 ${row.label}${result.model ? `（${result.model}）` : ''}，网页里的「解释」将使用它。`, false, { durationMs: 4200 });
            } else {
              const reason = settings.$('s-modelStatus')?.textContent?.trim() || `本地模型 ${row.label} 验证未通过，请确认本地服务已启动后重试。`;
              localModelErrors.set(baseKey, reason);
              notice(reason, true);
            }
          }).finally(() => {
            verifyingCandidates.delete(key);
            if (!disposed) {
              if (current) renderDiscovery();
              requestRefresh();
            }
          });
        } else {
          notice(`已启用 ${row.label}${row.models?.[0] ? `（${row.models[0]}）` : ''}，网页里的「解释」将使用它。`, false, { durationMs: 4200 });
          if (current) renderDiscovery();
        }
      } else if (kind === 'agents') {
        settings.agents = current.discovery.agents.items; settings.wantAgent = row.id; settings.syncAgentSel();
        if (isOneClickAgent) {
          const alreadyActive = cfg?.explain?.backend === 'agent' && cfg?.agent?.id === row.id && !settings.dirty;
          if (!alreadyActive) {
            field('s-exBackend', 'agent', 'change'); field('s-agent', row.id, 'change');
            field('s-agentExecutable', '');
            settings.$('s-profileSafe').checked = true;
            settings.$('s-profileFull').checked = false;
            settings.syncProfileUi();
            suppressSaveNotice = true;
            try { cfg = await settings.persist({ silent: true }); }
            finally { suppressSaveNotice = false; }
          } else {
            if (settings.$('s-exBackend').value !== 'agent') field('s-exBackend', 'agent', 'change');
            if (settings.$('s-agent').value !== row.id) field('s-agent', row.id, 'change');
          }
          if (canVerifyNow) {
            if (current) renderDiscovery();
            void settings.testAgent().then(() => {
              if (disposed) return;
              const result = settings.agentTests?.get(row.id);
              if (result?.ok) {
                const needsReadGrant = !String(cfg?.agent?.notesDir || '').trim();
                if (needsReadGrant) { readGrantDeferred = false; readGrantPrompted = true; }
                notice(needsReadGrant
                  ? `已启用 ${row.label}，网页里的「解释」将使用它。接下来请在下方选择要授权读取的笔记库。`
                  : `已启用 ${row.label}，网页里的「解释」将使用它。`, false, { durationMs: 4500 });
              } else if (result?.canceled) notice(`已取消 ${row.label} 的连接验证，可随时点击「验证」。`, false, { durationMs: 3600 });
              else if (result) notice(result.message || `${row.label} 验证未通过，请查看原因后重试。`, true);
            }).finally(() => {
              verifyingCandidates.delete(key);
              if (!disposed) {
                if (current) {
                  renderDiscovery();
                  renderReadGrant();
                  if (readGrantPrompted && (activePage === 'ai' || activePage === 'setup' && currentStep() === 'tools')) {
                    $('agent-read-grant')?.scrollIntoView?.({ block: 'nearest', behavior: 'auto' });
                  }
                }
                requestRefresh();
              }
            });
          } else {
            const needsReadGrant = !String(cfg?.agent?.notesDir || '').trim();
            if (needsReadGrant) { readGrantDeferred = false; readGrantPrompted = true; }
            notice(needsReadGrant
              ? `已启用 ${row.label}，网页里的「解释」将使用它。接下来请在下方选择要授权读取的笔记库。`
              : `已启用 ${row.label}，网页里的「解释」将使用它。`, false, { durationMs: 4500 });
            if (current) { renderDiscovery(); renderReadGrant(); }
          }
        } else {
          field('s-exBackend', 'agent', 'change'); field('s-agent', row.id, 'change');
          field('s-agentExecutable', '');
          if (canTestAgent(row)) {
            settings.$('s-testAgent').focus();
            notice(`已选择 ${row.label}。请在高级能力中确认完整权限并测试连接后保存。`);
          } else {
            settings.$('s-agent').focus();
            notice(row.id === 'dsh'
              ? '连接测试需要 DeepSeek Harness 桌面版。请选择桌面版入口；若已安装桌面版，请更新 ContextFlow 后重新检测安装。'
              : `${row.label} 暂不支持连接测试。请选择其他可测试的 Agent；已有配置尚未更改。`, true);
          }
        }
      } else {
        field('s-backend', row.backend || 'obsidian', 'change');
        field(row.backend === 'markdown' ? 's-mdDir' : 's-vaultPath', row.path);
        suppressSaveNotice = true;
        try { cfg = await settings.persist({ silent: true }); }
        finally { suppressSaveNotice = false; }
        await journey({ notesConfirmed: true, expectedDestination: destinationIdentity(cfg) });
        notice(`已将「${row.name}」设为批注写入目标。如需让 Agent 读取历史笔记，请再单独授权读取。`, false, { durationMs: 4500 });
        if (current) { renderDiscovery(); renderReadGrant(); }
      }
      showDraft();
    } catch (error) {
      if (key) verifyingCandidates.delete(key);
      if (current) renderDiscovery();
      throw error;
    }
  }
  const cleanVersion = version => (version && version !== '(取版本失败)' && !/^\(.+\)$/.test(version)) ? version : '';
  const normalizeUrl = value => String(value || '').trim().replace(/\/+$/, '');
  const normalizePath = value => String(value || '').trim().replace(/[\\/]+$/, '');
  const shortBuildId = () => (typeof current?.buildId === 'string' && /^[0-9a-f]{7,16}$/i.test(current.buildId.trim())) ? current.buildId.trim().toLowerCase() : '';
  function activeAgentLabel() {
    const id = cfg?.agent?.id || '';
    const match = current?.discovery?.agents?.items?.find(item => item.id === id);
    return match?.label || id || '本地 Agent';
  }
  function recommendedReadDirs() {
    const out = [], seen = new Set();
    const push = (name, path, reason) => {
      const clean = normalizePath(path);
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push({ name: name || clean.split(/[\\/]/).pop() || clean, path: String(path).trim(), reason });
    };
    const obsPath = cfg?.obsidian?.vaultPath;
    if (obsPath) {
      const match = (current?.discovery?.notes?.items || []).find(item => normalizePath(item.path) === normalizePath(obsPath));
      push(match?.name || obsPath.split(/[\\/]/).pop() || 'Obsidian 库', obsPath, '已启用的 Obsidian 库');
    }
    const discovered = [...(current?.discovery?.notes?.items || [])].filter(row => row.path)
      .sort((a, b) => Number(!!b.open) - Number(!!a.open));
    for (const row of discovered) {
      push(row.name, row.path, row.open ? '当前打开的 Obsidian 库' : '已发现的 Obsidian 库');
    }
    if (cfg?.markdown?.dir) {
      push(cfg.markdown.dir.split(/[\\/]/).pop() || 'Markdown 文件夹', cfg.markdown.dir, '当前批注写入目录');
    }
    return out;
  }
  async function applyAgentNotesDir(dir, displayName = '') {
    await configuration();
    if (!settings?.cfg) throw new Error('请等待本地连接就绪，再设置只读笔记库。');
    if (settings.saving || settings.modelWorking || settings.agentWorking) throw new Error('请先完成当前保存或测试，再修改读取授权。');
    const nextPath = String(dir || '').trim();
    const field = settings.$('s-notesDir');
    field.value = nextPath;
    field.dispatchEvent(new win.Event('input', { bubbles: true }));
    suppressSaveNotice = true;
    try { cfg = await settings.persist({ silent: true }); }
    finally { suppressSaveNotice = false; }
    readGrantDeferred = false;
    readGrantPrompted = false;
    const label = activeAgentLabel();
    if (nextPath) notice(`已授权 ${label} 只读检索「${displayName || nextPath}」（与批注写入目标分开确认）。`, false, { durationMs: 4200 });
    else notice('已撤销笔记库读取授权，本地 Agent 将不再检索你的本地笔记。', false, { durationMs: 4200 });
    showDraft();
    if (current) { renderReadGrant(); renderConfirmation(); renderJourney(); }
  }
  function renderReadGrant() {
    const panel = $('agent-read-grant');
    if (!panel || !current) return;
    const onSetupRead = activePage === 'setup' && currentStep() === 'read';
    const onAiView = activePage === 'ai' || activePage === 'setup' && currentStep() === 'tools';
    const state = productState(current, cfg);
    const hasActiveAgent = cfg?.explain?.backend === 'agent' && !!cfg?.agent?.id;
    const visible = onSetupRead || (onAiView && (hasActiveAgent || readGrantPrompted || state.notesRead.granted));
    panel.hidden = !visible;
    if (!visible) return;
    const recs = recommendedReadDirs();
    const sig = JSON.stringify([visible, onSetupRead, state.running, hasActiveAgent, activeAgentLabel(), state.notesRead.path, readGrantDeferred, readGrantPrompted, recs]);
    if (sig === readGrantSignature) return;
    readGrantSignature = sig;
    const label = hasActiveAgent ? activeAgentLabel() : '本地 Agent';
    const granted = state.notesRead.granted;
    const modeState = granted ? 'granted' : readGrantDeferred && !onSetupRead ? 'deferred' : 'prompt';
    panel.dataset.state = modeState;
    const badgeEl = $('read-grant-badge');
    badgeEl.className = granted ? 'badge badge-check' : 'badge';
    badgeEl.dataset.state = granted ? 'ok' : 'neutral';
    badgeEl.textContent = granted ? '✓ 已授权只读目录' : readGrantDeferred ? '暂不授权' : '尚未授权读取';
    $('read-grant-eyebrow').textContent = granted ? '只读权限已确认（与写入目标分开）' : '下一步 · 只读权限（与写入目标分开）';
    const pathEl = $('read-grant-path');
    pathEl.hidden = !granted;
    pathEl.textContent = granted ? state.notesRead.path : '';
    const list = $('read-grant-candidates');
    list.replaceChildren();
    const recBtn = $('read-grant-recommended');
    const pickBtn = $('read-grant-pick');
    const deferBtn = $('read-grant-defer');
    const revokeBtn = $('read-grant-revoke');
    if (granted) {
      $('read-grant-title').textContent = `${label} 已获准读取以下笔记库`;
      $('read-grant-detail').textContent = '仅授予只读检索权限，供网页里的「对照我的笔记」使用；批注写入目标在「笔记同步」中单独管理。';
      recBtn.hidden = true;
      pickBtn.hidden = false;
      pickBtn.className = '';
      pickBtn.textContent = '更换只读目录…';
      pickBtn.disabled = !state.running;
      deferBtn.hidden = true;
      revokeBtn.hidden = false;
      revokeBtn.disabled = !state.running;
    } else if (modeState === 'deferred') {
      $('read-grant-title').textContent = '暂未授权笔记库读取';
      $('read-grant-detail').textContent = '普通「解释」可直接使用；随时可授权只读目录，让本地 Agent 在阅读旁「对照我的笔记」。';
      recBtn.hidden = !recs.length;
      if (recs.length) {
        recBtn.className = '';
        recBtn.textContent = `授权读取「${recs[0].name}」`;
        recBtn.disabled = !state.running;
      }
      pickBtn.hidden = false;
      pickBtn.className = '';
      pickBtn.textContent = '选择其他目录…';
      pickBtn.disabled = !state.running;
      deferBtn.hidden = true;
      revokeBtn.hidden = true;
    } else {
      $('read-grant-title').textContent = `要让 ${label} 读哪个笔记库？`;
      $('read-grant-detail').textContent = hasActiveAgent
        ? '授权只读目录后，网页里点「对照我的笔记」即可检索你的历史笔记；此处只授予读取权限，不会更改你的批注写入目标。'
        : '当前尚未启用本地 Agent；你仍可提前选定只读笔记库，待启用本地 Agent 后即可在网页旁「对照我的笔记」。';
      for (const [idx, item] of recs.entries()) {
        const row = make('article', 'candidate-row'), copy = make('div', 'candidate-copy'), head = make('div', 'candidate-head');
        const rowActions = make('div', 'candidate-actions');
        if (idx === 0) row.dataset.active = 'true';
        head.append(make('strong', '', item.name));
        if (idx === 0) {
          const pill = make('span', 'badge', '推荐');
          pill.dataset.state = 'neutral';
          head.append(pill);
        }
        copy.append(head, make('small', '', `${item.path} · ${item.reason}`));
        const btn = make('button', idx === 0 ? 'primary' : '', '授权读取');
        btn.type = 'button'; btn.disabled = !state.running;
        btn.setAttribute('aria-label', `授权只读笔记库 ${item.name}`);
        btn.onclick = () => perform(btn, () => applyAgentNotesDir(item.path, item.name));
        rowActions.append(btn);
        row.append(copy, rowActions);
        list.append(row);
      }
      recBtn.hidden = true;
      pickBtn.hidden = false;
      pickBtn.className = recs.length ? '' : 'primary';
      pickBtn.textContent = recs.length ? '选择其他目录…' : '选择只读笔记目录…';
      pickBtn.disabled = !state.running;
      deferBtn.hidden = false;
      deferBtn.disabled = !state.running;
      revokeBtn.hidden = true;
    }
  }
  if ($('read-grant-recommended')) $('read-grant-recommended').onclick = () => perform($('read-grant-recommended'), async () => {
    const rec = recommendedReadDirs()[0];
    if (!rec) throw new Error('暂未发现推荐目录，请点击「选择其他目录…」。');
    await applyAgentNotesDir(rec.path, rec.name);
  });
  if ($('read-grant-pick')) $('read-grant-pick').onclick = () => perform($('read-grant-pick'), async () => {
    const chosen = await desktop.chooseFolder('agent');
    if (!chosen) return;
    await applyAgentNotesDir(chosen);
  });
  if ($('read-grant-defer')) $('read-grant-defer').onclick = () => perform($('read-grant-defer'), async () => {
    readGrantDeferred = true;
    readGrantPrompted = false;
    notice('已暂不授权读取笔记库。随时可在首页「笔记库读取授权」或「AI 与翻译」重新授权。', false, { durationMs: 4200 });
    renderReadGrant();
    renderJourney();
  });
  if ($('read-grant-revoke')) $('read-grant-revoke').onclick = () => perform($('read-grant-revoke'), () => applyAgentNotesDir(''));
  function agentCandidateState(row) {
    const key = `agents:${row.id}`;
    const verifying = verifyingCandidates.has(key) || (cfg?.explain?.backend === 'agent' && cfg?.agent?.id === row.id && !!settings?.agentWorking);
    const active = (cfg?.explain?.backend === 'agent' && cfg?.agent?.id === row.id) || verifying;
    const localTest = settings?.agentTests?.get(row.id);
    const savedCheck = cfg?.connectionChecks?.agents?.[row.id];
    let verified = '', errorMessage = '';
    if (!verifying) {
      if (localTest) {
        if (localTest.ok) verified = 'ok';
        else if (!localTest.canceled) { verified = 'bad'; errorMessage = localTest.message || ''; }
      } else if (savedCheck?.ok === true) verified = 'ok';
      else if (savedCheck?.ok === false) { verified = 'bad'; errorMessage = savedCheck.message || ''; }
    }
    return { active, verifying, verified, errorMessage };
  }
  function localModelCandidateState(server) {
    const baseKey = normalizeUrl(server.baseUrl);
    const key = `localModels:${baseKey}`;
    const matched = cfg?.explain?.backend === 'llm' && normalizeUrl(cfg?.translate?.baseUrl) === baseKey;
    const verifying = verifyingCandidates.has(key) || (matched && !!settings?.modelWorking);
    const active = matched || verifying;
    const localTest = matched ? settings?.modelTest : null;
    const savedCheck = matched ? cfg?.connectionChecks?.model : null;
    let verified = '', errorMessage = '';
    if (!verifying) {
      if (localTest) {
        if (localTest.ok) verified = 'ok';
        else if (!localTest.canceled) { verified = 'bad'; errorMessage = localTest.message || localModelErrors.get(baseKey) || ''; }
      } else if (savedCheck?.ok === true) verified = 'ok';
      else if (savedCheck?.ok === false) { verified = 'bad'; errorMessage = savedCheck.message || localModelErrors.get(baseKey) || ''; }
    }
    return { active, verifying, verified, errorMessage };
  }
  function noteCandidateState(row) {
    const backend = row.backend || 'obsidian';
    const currentPath = backend === 'markdown' ? cfg?.markdown?.dir : cfg?.obsidian?.vaultPath;
    const active = cfg?.sync?.backend === backend && !!row.path && normalizePath(currentPath) === normalizePath(row.path);
    const notesVerified = active && productState(current, cfg).notes.verified;
    return { active, verified: notesVerified ? 'ok' : '' };
  }
  function makeVerifyingButton() {
    const button = make('button', 'verifying-button');
    button.type = 'button';
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    const spinner = make('span', 'spinner');
    spinner.setAttribute('aria-hidden', 'true');
    button.append(spinner, make('span', '', '已启用 · 正在验证…'));
    return button;
  }
  function renderDiscovery() {
    const activeSummary = {
      explain: cfg?.explain?.backend || '', agent: cfg?.agent?.id || '',
      baseUrl: cfg?.translate?.baseUrl || '', model: cfg?.translate?.model || '',
      sync: cfg?.sync?.backend || '', vault: cfg?.obsidian?.vaultPath || '', mdDir: cfg?.markdown?.dir || '',
      syOrigin: cfg?.siyuan?.origin || '', syNb: cfg?.siyuan?.notebookId || '', syTokenSet: !!cfg?.siyuan?.tokenSet,
      notesVerified: productState(current, cfg).notes.verified,
      agentWorking: !!settings?.agentWorking, modelWorking: !!settings?.modelWorking,
      verifying: [...verifyingCandidates].sort(),
      agentChecks: cfg?.connectionChecks?.agents || null, modelCheck: cfg?.connectionChecks?.model || null,
      localAgentTests: settings?.agentTests ? [...settings.agentTests.entries()].map(([k, v]) => [k, !!v?.ok, !!v?.canceled, v?.message || '']) : null,
      localModelTest: settings?.modelTest ? [!!settings.modelTest.ok, localModelErrors.get(normalizeUrl(cfg?.translate?.baseUrl)) || ''] : null,
    };
    const signature = JSON.stringify([current.discovery, current.service?.state, activeSummary]); if (signature === discoverySignature) return;
    discoverySignature = signature;
    const running = productState(current, cfg).running;
    for (const [kind, id] of [['agents', 'agent-candidates'], ['notes', 'note-candidates']]) {
      const list = $(id), discovery = current.discovery?.[kind] || { state: 'idle', items: [] }; list.replaceChildren();
      const rows = (discovery.items || []).filter(row => kind === 'agents' ? row.available : row.path);
      const localServers = kind === 'agents' ? (current.discovery?.localModels?.items || []).filter(row => row.available) : [];
      const syInfo = kind === 'notes' ? (current.discovery?.siyuan?.item || null) : null;
      const syActive = kind === 'notes' && cfg?.sync?.backend === 'siyuan';
      if (discovery.state === 'error' && !localServers.length && !syInfo?.running && !syActive) list.append(make('p', 'empty-state', `自动检查未完成：${discovery.error || '请稍后重试。'} 你仍可在下方手动配置。`));
      else if (!rows.length && !localServers.length && !syInfo?.running && !syActive) list.append(make('p', 'empty-state', !running ? '等待本地连接准备完成…' : ['idle', 'running'].includes(discovery.state) ? '正在检查本机已安装的工具…' : kind === 'agents' ? '暂未找到已安装的本地 Agent。可使用上方模型预设，或安装 Codex / Claude Code / Antigravity / OpenCode / Kimi Code / ZCode / Pi 后重新检查。' : '暂未发现 Obsidian 笔记库或运行中的思源笔记。可在下方连接思源笔记，或选择 Markdown 文件夹。'));
      for (const row of rows) {
        const oneClick = kind === 'agents' ? row.safeSupport !== 'unsupported' : true;
        const status = kind === 'agents' ? agentCandidateState(row) : noteCandidateState(row);
        const article = make('article', 'candidate-row'), copy = make('div', 'candidate-copy'), head = make('div', 'candidate-head');
        const actions = make('div', 'candidate-actions');
        if (status.active) article.dataset.active = 'true';
        if (status.verifying) article.dataset.state = 'verifying';
        else if (status.active) article.dataset.verified = status.verified || (kind === 'agents' ? 'unverified' : 'confirmed');
        head.append(make('strong', '', kind === 'agents' ? row.label : row.name));
        if (kind === 'agents' && status.active && !status.verifying && status.verified === 'bad') {
          const pill = make('span', 'badge', '验证未通过');
          pill.dataset.state = 'bad';
          head.append(pill);
        }
        copy.append(head);
        const ver = kind === 'agents' ? cleanVersion(row.version) : '';
        const detailText = kind === 'agents'
          ? status.active
            ? status.verifying ? `已设为当前回答工具${ver ? ` · ${ver}` : ''} · 正在后台验证连接…`
              : status.verified === 'ok' ? `当前使用${ver ? ` · ${ver}` : ''} · 网页里的「解释」将使用它`
              : status.verified === 'bad' ? `已启用${ver ? ` · ${ver}` : ''} · 需修复连接后才能在网页解释中使用`
              : `已启用${ver ? ` · ${ver}` : ''} · 尚未验证连接`
            : `已安装${ver ? ` · ${ver}` : ''} · ${canTestAgent(row) ? (oneClick ? '点击即保存并验证连接' : '需确认运行权限') : '暂不支持连接测试'}`
          : `${row.path}${row.open ? ' · 当前打开' : ''}${status.active ? ' · 批注写入目标（如需让 Agent 读取，请再单独授权读取）' : ' · 仅设置批注写入目标'}`;
        copy.append(make('small', '', detailText));
        if (kind === 'agents' && status.active && !status.verifying && status.verified === 'bad') {
          const reason = make('p', 'candidate-reason', status.errorMessage || '连接验证未通过，请确认程序已安装并完成登录后重试。');
          reason.setAttribute('role', 'alert');
          copy.append(reason);
        }
        if (kind === 'agents') {
          if (!status.active) {
            const button = make('button', oneClick ? 'primary' : '', oneClick ? '一键启用' : '选择并配置');
            button.type = 'button'; button.disabled = !running;
            button.setAttribute('aria-label', `启用 ${row.label}`);
            button.onclick = () => perform(button, () => chooseCandidate(kind, row));
            actions.append(button);
          } else if (status.verifying) {
            const button = makeVerifyingButton();
            button.setAttribute('aria-label', `${row.label} 已启用，正在验证连接`);
            actions.append(button);
          } else if (status.verified === 'ok') {
            const okBadge = make('span', 'badge badge-check', '✓ 可用');
            okBadge.dataset.state = 'ok';
            actions.append(okBadge);
            if (canTestAgent(row)) {
              const retest = make('button', 'quiet candidate-retest', '重新测试');
              retest.type = 'button'; retest.disabled = !running;
              retest.setAttribute('aria-label', `重新测试 ${row.label}`);
              retest.onclick = () => perform(retest, () => chooseCandidate(kind, row));
              actions.append(retest);
            }
          } else if (status.verified === 'bad') {
            if (canTestAgent(row)) {
              const retry = make('button', '', '重试');
              retry.type = 'button'; retry.disabled = !running;
              retry.setAttribute('aria-label', `重试验证 ${row.label}`);
              retry.onclick = () => perform(retry, () => chooseCandidate(kind, row));
              actions.append(retry);
            }
          } else {
            const unverifiedBadge = make('span', 'badge', '已启用 · 未验证');
            unverifiedBadge.dataset.state = 'neutral';
            actions.append(unverifiedBadge);
            if (canTestAgent(row)) {
              const verifyBtn = make('button', '', '验证');
              verifyBtn.type = 'button'; verifyBtn.disabled = !running;
              verifyBtn.setAttribute('aria-label', `验证 ${row.label} 连接`);
              verifyBtn.onclick = () => perform(verifyBtn, () => chooseCandidate(kind, row));
              actions.append(verifyBtn);
            }
          }
        } else if (!status.active) {
          const button = make('button', 'primary', '设为写入目标');
          button.type = 'button'; button.disabled = !running;
          button.setAttribute('aria-label', `将笔记库 ${row.name} 设为批注写入目标`);
          button.onclick = () => perform(button, () => chooseCandidate(kind, row));
          actions.append(button);
        } else {
          const noteBadge = make('span', status.verified === 'ok' ? 'badge badge-check' : 'badge', status.verified === 'ok' ? '✓ 已验证写入' : '当前写入目标');
          noteBadge.dataset.state = status.verified === 'ok' ? 'ok' : 'neutral';
          actions.append(noteBadge);
        }
        article.append(copy, actions); list.append(article);
      }
      if (kind === 'notes' && running) {
        const syOrigin = syInfo?.origin || cfg?.siyuan?.origin || 'http://127.0.0.1:6806';
        const syVer = cleanVersion(syInfo?.version);
        const syReady = syActive && !!cfg?.siyuan?.notebookId;
        const syVerified = syReady && productState(current, cfg).notes.verified;
        const article = make('article', 'candidate-row');
        const copy = make('div', 'candidate-copy');
        const head = make('div', 'candidate-head');
        const actions = make('div', 'candidate-actions');
        if (syActive) {
          article.dataset.active = 'true';
          article.dataset.verified = syVerified ? 'ok' : 'confirmed';
        }
        head.append(make('strong', '', '思源笔记（Kernel API）'));
        if (syInfo?.running) {
          const runPill = make('span', 'badge badge-check', syVer ? `运行中 · v${syVer}` : '本机运行中');
          runPill.dataset.state = 'ok';
          head.append(runPill);
        }
        copy.append(head);
        const syDetail = syReady
          ? `${syOrigin}${cfg?.siyuan?.docPathPrefix ? ` · ${cfg.siyuan.docPathPrefix}` : ''} · 批注持续增量写回思源笔记`
          : syInfo?.running
            ? `已检测到本机思源服务（${syOrigin}），填入 API Token 并选择笔记本即可开启同步`
            : `支持通过本地 Kernel API（${syOrigin}）按文章持续增量同步到思源笔记`;
        copy.append(make('small', '', syDetail));
        const openSiYuanConfig = async () => {
          await configuration();
          if (!settings?.cfg) return;
          const archiveChapter = settings.$('s-chapter-archive');
          if (archiveChapter) archiveChapter.open = true;
          const backendSel = settings.$('s-backend');
          if (backendSel && backendSel.value !== 'siyuan') {
            backendSel.value = 'siyuan';
            backendSel.dispatchEvent(new win.Event('change', { bubbles: true }));
          }
          const targetField = settings.$('s-syToken')?.placeholder?.includes('已配置') ? settings.$('s-notebook') : settings.$('s-syToken');
          targetField?.scrollIntoView?.({ block: 'center', behavior: 'auto' });
          targetField?.focus?.();
          notice('已切换至思源笔记配置，填入 API Token 并选择笔记本后保存即可。', false, { durationMs: 4200 });
        };
        if (syReady) {
          const noteBadge = make('span', syVerified ? 'badge badge-check' : 'badge', syVerified ? '✓ 已验证写入' : '当前写入目标');
          noteBadge.dataset.state = syVerified ? 'ok' : 'neutral';
          actions.append(noteBadge);
          const adjustBtn = make('button', 'quiet', '调整配置');
          adjustBtn.type = 'button'; adjustBtn.disabled = !running;
          adjustBtn.setAttribute('aria-label', '调整思源笔记同步配置');
          adjustBtn.onclick = () => perform(adjustBtn, openSiYuanConfig);
          actions.append(adjustBtn);
        } else {
          const btn = make('button', syInfo?.running ? 'primary' : '', '配置思源笔记');
          btn.type = 'button'; btn.disabled = !running;
          btn.setAttribute('aria-label', '配置思源笔记同步目标');
          btn.onclick = () => perform(btn, openSiYuanConfig);
          actions.append(btn);
        }
        article.append(copy, actions);
        list.append(article);
      }
      for (const server of localServers) {
        const status = localModelCandidateState(server);
        const article = make('article', 'candidate-row'), copy = make('div', 'candidate-copy'), head = make('div', 'candidate-head');
        const actions = make('div', 'candidate-actions');
        if (status.active) article.dataset.active = 'true';
        if (status.verifying) article.dataset.state = 'verifying';
        else if (status.active) article.dataset.verified = status.verified || 'unverified';
        head.append(make('strong', '', `${server.label} · 本地模型`));
        if (status.active && !status.verifying && status.verified === 'bad') {
          const pill = make('span', 'badge', '验证未通过');
          pill.dataset.state = 'bad';
          head.append(pill);
        }
        copy.append(head);
        copy.append(make('small', '', server.models?.length ? `免 API Key · 已发现 ${server.models.slice(0, 3).join('、')}` : '运行中 · 请先拉取本地模型'));
        if (status.active && !status.verifying && status.verified === 'bad') {
          const reason = make('p', 'candidate-reason', status.errorMessage || '连接验证未通过，请确认本地模型服务已启动后重试。');
          reason.setAttribute('role', 'alert');
          copy.append(reason);
        }
        if (!status.active) {
          const button = make('button', 'primary', '一键启用');
          button.type = 'button'; button.disabled = !running || !server.models?.length;
          button.setAttribute('aria-label', `启用 ${server.label}`);
          button.onclick = () => perform(button, () => chooseCandidate('localModels', server));
          actions.append(button);
        } else if (status.verifying) {
          const button = makeVerifyingButton();
          button.setAttribute('aria-label', `${server.label} 已启用，正在验证连接`);
          actions.append(button);
        } else if (status.verified === 'ok') {
          const okBadge = make('span', 'badge badge-check', '✓ 可用');
          okBadge.dataset.state = 'ok';
          actions.append(okBadge);
          const retest = make('button', 'quiet candidate-retest', '重新测试');
          retest.type = 'button'; retest.disabled = !running;
          retest.setAttribute('aria-label', `重新测试 ${server.label}`);
          retest.onclick = () => perform(retest, () => chooseCandidate('localModels', server));
          actions.append(retest);
        } else if (status.verified === 'bad') {
          const retry = make('button', '', '重试');
          retry.type = 'button'; retry.disabled = !running;
          retry.setAttribute('aria-label', `重试验证 ${server.label}`);
          retry.onclick = () => perform(retry, () => chooseCandidate('localModels', server));
          actions.append(retry);
        } else {
          const unverifiedBadge = make('span', 'badge', '已启用 · 未验证');
          unverifiedBadge.dataset.state = 'neutral';
          actions.append(unverifiedBadge);
          const verifyBtn = make('button', '', '验证');
          verifyBtn.type = 'button'; verifyBtn.disabled = !running;
          verifyBtn.setAttribute('aria-label', `验证 ${server.label} 连接`);
          verifyBtn.onclick = () => perform(verifyBtn, () => chooseCandidate('localModels', server));
          actions.append(verifyBtn);
        }
        article.append(copy, actions); list.append(article);
      }
    }
    for (const button of root.querySelectorAll('[data-discover]')) button.disabled = !running || ['agents', 'notes'].some(key => current.discovery?.[key]?.state === 'running');
  }
  function renderUpdates() {
    const updates = current?.updates || {}, available = updates.state === 'available';
    const checking = !!updates.checking, failed = updates.state === 'error' || !!updates.checkError;
    const downloading = !!updates.downloading, downloaded = !!updates.downloadedPath;
    const version = updates.currentVersion || current?.version || '';
    const prompt = $('update-prompt');
    const showFab = available || downloading || downloaded;
    prompt.hidden = !showFab;
    prompt.dataset.available = String(available);
    if ($('settings-update-dot')) $('settings-update-dot').hidden = !available;
    if ($('sidebar-update-dot')) $('sidebar-update-dot').hidden = !available;
    $('update-prompt-label').textContent = downloaded
      ? `安装 v${updates.latestVersion}`
      : downloading ? '正在下载更新…'
      : available ? `更新至 v${updates.latestVersion}` : '发现新版本';
    const label = available ? `发现 ContextFlow 新版本 ${updates.latestVersion}，点击更新` : '发现新版本，点击更新';
    prompt.setAttribute('aria-label', label);
    prompt.title = label;
    const build = shortBuildId();
    $('update-versions').textContent = `当前 v${version}${build ? `（构建 ${build}）` : ''}${updates.latestVersion ? ` · 已发布 v${updates.latestVersion}` : ''}`;
    badge('update-badge', downloaded ? '已校验就绪' : downloading ? '下载中' : available ? '有新版本' : checking ? '正在检查' : failed ? '检查未完成' : updates.state === 'current' ? '已是最新' : updates.state === 'unsupported' ? '暂无匹配版本' : '尚未检查', available || downloaded ? 'ok' : failed ? 'bad' : '');
    $('update-status').textContent = checking && !available ? '正在检查已发布版本…' : updates.stale && !available ? '暂时无法确认最新版本，请稍后重新检查。' : updates.message || '定期检查公开发布的新版本，也可随时手动检查。';
    const highlightsEl = $('update-highlights');
    if (highlightsEl) {
      const items = Array.isArray(updates.highlights) ? updates.highlights.filter(Boolean) : [];
      highlightsEl.replaceChildren(...items.map(text => make('li', '', text)));
      highlightsEl.hidden = !items.length || !available;
    }
    const progressWrap = $('update-progress');
    if (progressWrap) {
      progressWrap.hidden = !downloading && !downloaded;
      const pct = downloaded ? 100 : Math.max(0, Math.min(100, Number(updates.downloadPercent) || 0));
      $('update-progress-fill').style.width = `${pct}%`;
      $('update-progress-text').textContent = downloaded
        ? `已下载并完成 SHA-256 校验：${updates.artifactName || '新版安装包'}`
        : `正在下载新版安装包… ${pct ? `${pct}%` : ''}`;
    }
    const hasDirectArtifact = available && !!updates.artifactUrl && !!updates.sha256;
    if ($('download-artifact')) {
      $('download-artifact').hidden = !hasDirectArtifact || downloaded;
      $('download-artifact').disabled = downloading || busyButtons.has($('download-artifact'));
      $('download-artifact').textContent = downloading ? '正在下载并校验…' : `下载并校验 v${updates.latestVersion}`;
    }
    if ($('install-update')) {
      $('install-update').hidden = !downloaded;
      $('install-update').disabled = busyButtons.has($('install-update'));
    }
    $('download-update').hidden = !available;
    $('download-update').className = hasDirectArtifact || downloaded ? '' : 'primary';
    $('download-update').textContent = available ? (hasDirectArtifact || downloaded ? '官网下载页 ↗' : `下载 v${updates.latestVersion} ↗`) : '前往官网下载更新 ↗';
    $('check-updates').disabled = checking || downloading || busyButtons.has($('check-updates'));
    $('check-updates').querySelector('span:last-child').textContent = checking ? '正在检查…' : failed ? '重新检查' : '检查更新';
    $('check-updates').setAttribute('aria-busy', String(checking));
    const checked = Number.isFinite(updates.checkedAt) && updates.checkedAt > 0
      ? `上次成功检查：${new Date(updates.checkedAt).toLocaleString('zh-CN')}。` : '';
    const detail = [updates.downloadError || updates.checkError || '', checked, updates.stale && available ? '保留上次发现的新版本；可重新检查后下载。' : ''].filter(Boolean).join(' ');
    $('update-check-detail').hidden = !detail;
    $('update-check-detail').textContent = detail;
    $('update-check-detail').dataset.error = String(failed || !!updates.downloadError);
  }
  async function refresh() {
    if (disposed) return;
    if (refreshing) { refreshAgain = true; return refreshing; }
    refreshing = (async () => {
      try {
        current = await desktop.status();
        if (liveUpdates) current.updates = liveUpdates;
        if (current.service?.state === 'running') cfg = current.configuration || await serviceAPI.getConfig();
        const state = productState(current, cfg);
        const build = shortBuildId();
        $('version').textContent = build ? `v${current.version} · ${build}` : `v${current.version}`;
        if ($('settings-version')) $('settings-version').textContent = `ContextFlow 笺流 v${current.version}${build ? ` (${build})` : ''} · ${current.platform === 'win32' ? 'Windows' : 'macOS'} ${current.architecture}`;
        $('sidebar-status').textContent = state.running ? '本地连接正常' : state.preparing ? '正在准备本地连接' : '本地连接需要处理'; $('sidebar-dot').classList.toggle('ready', state.running);
        badge('service-badge', state.running ? '运行中' : state.preparing ? '准备中' : current.service?.state === 'external' ? '检测到旧服务' : '需要处理', state.running ? 'ok' : state.preparing ? '' : 'bad');
        $('service-message').textContent = current.service?.message || '正在准备本地连接…';
        $('start-service').disabled = state.running || state.preparing; $('takeover').hidden = current.service?.state !== 'external' || current.platform !== 'darwin';
        $('create-recovery').disabled = !state.running || busyButtons.has($('create-recovery'));
        $('open-at-login').checked = !!current.preferences?.openAtLogin;
        const menuPlacement = current.systemIntegration?.trayPlacement;
        $('menu-bar-status').textContent = current.platform === 'darwin'
          ? ['obscured', 'offscreen'].includes(menuPlacement) ? '菜单栏图标可能被刘海或屏幕边界遮挡。可从 Dock 打开；若使用菜单栏管理工具，请将 ContextFlow 设为始终显示。'
            : '点击右上角的 ContextFlow 图标可查看服务与任务状态，或重新打开窗口。若菜单栏空间不足，可从 Dock 打开。'
          : '可从系统托盘查看状态或重新打开窗口。Windows 可能将图标放入任务栏的隐藏图标区域。';
        $('bridge-status').textContent = current.pairingError ? '浏览器授权记录需要处理，连接与撤销已暂停。原文件未修改；本地连接通道状态不代表授权记录可用。' : current.bridgeReady ? '支持 Chrome / Edge / Arc / Brave / Tabbit 等。在平时阅读的 Chrome 窗口里，点侧栏底部状态栏的橙色「连接桌面端」（或扩展设置页里的「连接桌面端」按钮），再回到本窗口点「允许连接」。' : '本地浏览器连接尚未就绪，请重新打开应用或导出诊断。';
        const pairingWarning = String(current.pairingWarning || '').trim();
        for (const id of ['home-pairing-warning', 'setup-pairing-warning', 'browser-pairing-warning']) {
          const el = $(id);
          if (!el) continue;
          el.hidden = !pairingWarning;
          el.textContent = pairingWarning;
          el.dataset.warning = String(!!pairingWarning);
        }
        if (pairingWarning && pairingWarning !== lastShownPairingWarning) {
          lastShownPairingWarning = pairingWarning;
          notice(pairingWarning, true);
        } else if (!pairingWarning) lastShownPairingWarning = '';
        for (const button of root.querySelectorAll('[data-action=browser]')) { button.disabled = !!current.pairingError; button.title = current.pairingError ? '请先查看授权记录处理指引' : ''; }
        const waitingBrowser = state.action.kind === 'browser';
        if ($('home-hero')) $('home-hero').dataset.mode = waitingBrowser ? 'waiting' : 'action';
        if ($('home-eyebrow')) $('home-eyebrow').textContent = waitingBrowser ? '等待连接浏览器' : '下一步';
        $('home-title').textContent = state.action.title; $('home-detail').textContent = state.action.detail;
        if ($('home-waiting-guide')) $('home-waiting-guide').hidden = !waitingBrowser;
        if ($('home-waiting-status')) {
          const statusText = $('home-waiting-status').querySelector('span:last-child');
          if (statusText) statusText.textContent = current.bridgeReady === false ? '本地浏览器连接尚未就绪，请重新打开应用或查看连接指引' : '等待浏览器连接…';
        }
        if ($('home-actions')) $('home-actions').hidden = waitingBrowser;
        $('home-primary').hidden = waitingBrowser;
        $('home-primary').classList.toggle('primary', !waitingBrowser);
        $('home-primary').textContent = state.action.label; $('home-primary').disabled = waitingBrowser || state.action.kind === 'none';
        if ($('browser-tile-action')) $('browser-tile-action').textContent = state.browser.error ? '查看处理指引' : state.browser.ok ? '管理已授权浏览器' : '查看连接与授权';
        badge('browser-badge', state.browser.label, state.browser.ok ? 'ok' : state.browser.error ? 'bad' : ''); $('browser-summary').textContent = state.browser.detail;
        badge('model-badge', state.ai.label, state.ai.ok ? 'ok' : state.ai.checked && state.running ? 'bad' : ''); $('model-summary').textContent = state.ai.detail;
        if ($('notes-read-badge')) {
          badge('notes-read-badge', state.notesRead.label, state.notesRead.ok ? 'ok' : '');
          $('notes-read-summary').textContent = state.notesRead.detail;
          if ($('notes-read-action')) $('notes-read-action').textContent = state.notesRead.granted ? '管理读取授权' : '授权读取笔记库';
        }
        badge('notes-badge', state.notes.label, state.notes.verified ? 'ok' : ''); $('notes-summary').textContent = state.notes.detail;
        renderUpdates();
        renderPairings(current.pairings || [], current.pairingError); renderRecovery(current.recoveryPoints || []); renderDiscovery(); renderReadGrant(); renderJourney(); renderConfirmation();
        if (!initialized) { initialized = true; if (current.startupWarning) notice(current.startupWarning, true); if (!explicitPageRequested) await page(current.journey?.dismissed ? 'home' : 'setup', { focus: false }); }
        else if (['ai', 'notes', 'setup'].includes(activePage)) await placeWorkspace();
      } catch (error) { notice(error.message || '无法读取本地状态，请稍后重试。', true); }
    })();
    try { await refreshing; } finally { refreshing = null; if (refreshAgain) { refreshAgain = false; queueMicrotask(refresh); } }
  }
  const unsubscribeStatus = desktop.onStatusChange?.(requestRefresh);
  const unsubscribeUpdates = desktop.onUpdatesChange?.(updates => {
    if (disposed || !updates || typeof updates !== 'object') return;
    liveUpdates = updates;
    if (current) { current.updates = updates; renderUpdates(); }
  });
  const unsubscribeNavigate = desktop.onNavigate?.(name => {
    if (!['support', 'updates'].includes(name) || disposed) return;
    explicitPageRequested = true;
    (name === 'updates' ? showUpdates() : page(name)).catch(error => notice(error.message, true));
  });
  const onKeyDown = event => {
    if (event.key === 'Escape' && SETTINGS_PAGES.has(activePage) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(root.activeElement?.tagName) && !settings?.sh?.activeElement?.matches?.('input,textarea,select')) {
      event.preventDefault();
      page('home').catch(error => notice(error.message, true));
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === ',' && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      page('ai').catch(error => notice(error.message, true));
    }
  };
  win.addEventListener('keydown', onKeyDown);
  const onFocus = async () => { await refresh(); if (['ai', 'notes', 'setup'].includes(activePage)) await placeWorkspace({ force: true }); };
  win.addEventListener('focus', onFocus);
  const timer = poll ? win.setInterval(() => { if (!root.hidden) refresh(); }, desktop.onStatusChange ? 15000 : 1000) : null;
  const ready = refresh();
  return { ready, refresh, page, settingsTab: tab => page('support', { tab }), get settings() { return settings; }, get state() { return current; },
    dispose() { disposed = true; clearToastTimer(); if (timer) win.clearInterval(timer); unsubscribeStatus?.(); unsubscribeUpdates?.(); unsubscribeNavigate?.(); disposeInputModality(); darkMedia?.removeEventListener?.('change', syncTheme); root.removeEventListener('focusin', skipFocus); win.removeEventListener('keydown', onKeyDown); win.removeEventListener('focus', onFocus); if (settings) { clearTimeout(settings.toastTimer); clearTimeout(settings.messageTimer); } },
  };
}
if (typeof window !== 'undefined' && window.contextflowDesktop) startDesktopUI();
