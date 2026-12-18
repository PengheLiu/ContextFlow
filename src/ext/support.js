import { offlineStorageStats } from '../core/offline-store.js';
import { diagnosticReport, DIAGNOSTIC_GUIDANCE } from '../core/diagnostics.js';
import { isEnglishLocale, t } from '../core/i18n.js';

export const TROUBLESHOOTING_URL = 'https://github.com/PengheLiu/ContextFlow/blob/main/docs/TROUBLESHOOTING.md';
export const FEEDBACK_URL_ZH = 'https://pengheliu.github.io/ContextFlow/feedback.html';
export const FEEDBACK_URL_EN = 'https://pengheliu.github.io/ContextFlow/feedback.html#in-english';
export const BUG_REPORT_BASE = 'https://github.com/PengheLiu/ContextFlow/issues/new';
export const MAX_BUG_REPORT_URL_LEN = 8000;

export function shortBrowserInfo(ua = globalThis.navigator?.userAgent || '') {
  const s = String(ua || '');
  const version = s.match(/(?:Chrome|Chromium)\/(\d+\.\d+\.\d+)/)?.[1] || '';
  let brand = 'Chrome';
  if (/Edg\//i.test(s)) brand = 'Edge';
  else if (/Brave/i.test(s)) brand = 'Brave';
  else if (/Vivaldi/i.test(s)) brand = 'Vivaldi';
  else if (/Arc\//i.test(s)) brand = 'Arc';
  else if (/Chromium\//i.test(s) && !/Chrome\//i.test(s)) brand = 'Chromium';
  return version ? `${brand} ${version}` : brand;
}

/**
 * 构造预填 GitHub bug_report.yml 的链接：
 * 仅携带扩展版本、精简浏览器版本和已脱敏的诊断 JSON，总长度严格控制在 8KB 以内；
 * 绝不携带当前网页 URL、文章正文、笔记、密钥或完整 UA。
 */
export function buildBugReportUrl({ version = '', browser = '', report = '' } = {}) {
  const safeVersion = typeof version === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version.trim())
    ? version.trim() : '';
  const safeBrowser = String(browser || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 64);
  const params = new URLSearchParams({ template: 'bug_report.yml' });
  if (safeVersion) params.set('extension_version', safeVersion);
  if (safeBrowser) params.set('browser', safeBrowser);
  const baseUrl = `${BUG_REPORT_BASE}?${params.toString()}`;
  const rawReport = typeof report === 'string' ? report.trim() : '';
  if (!rawReport) return baseUrl;

  const fullParams = new URLSearchParams(params);
  fullParams.set('diagnostics', rawReport);
  const fullUrl = `${BUG_REPORT_BASE}?${fullParams.toString()}`;
  if (fullUrl.length <= MAX_BUG_REPORT_URL_LEN) return fullUrl;

  // 二分截断 diagnostics，确保最终编码后的 URL 严格 <= 8000 字符
  const suffix = '\n... (truncated)';
  let lo = 0, hi = rawReport.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const tryParams = new URLSearchParams(params);
    tryParams.set('diagnostics', rawReport.slice(0, mid) + suffix);
    if (`${BUG_REPORT_BASE}?${tryParams.toString()}`.length <= MAX_BUG_REPORT_URL_LEN) lo = mid;
    else hi = mid - 1;
  }
  const clipped = new URLSearchParams(params);
  if (lo > 0) clipped.set('diagnostics', rawReport.slice(0, lo) + suffix);
  return `${BUG_REPORT_BASE}?${clipped.toString()}`;
}

function localizedGuidance(state) {
  const key = {
    connected: 'diag_guide_connected',
    unpaired: 'diag_guide_unpaired',
    unavailable: 'diag_guide_unavailable',
    unauthorized: 'diag_guide_unauthorized',
    'update-required': 'diag_guide_update_required',
    incompatible: 'diag_guide_incompatible',
    error: 'diag_guide_error',
  }[state] || 'diag_guide_error';
  return t(key, DIAGNOSTIC_GUIDANCE[state] || DIAGNOSTIC_GUIDANCE.error);
}

export function setupSupport({ request, version, build = typeof __CONTEXTFLOW_BUILD__ === 'string' ? __CONTEXTFLOW_BUILD__ : '', storageStats = offlineStorageStats, root = document }) {
  const $ = id => root.getElementById(id);
  let report = null, busy = false;
  const check = $('support-check'), copy = $('support-copy'), status = $('support-status');
  const reportIssueLink = $('support-report-issue');
  const otherFeedbackLink = $('support-other-feedback');
  const browserSummary = shortBrowserInfo(globalThis.navigator?.userAgent || '');

  const syncFeedbackLinks = () => {
    if (reportIssueLink) {
      reportIssueLink.href = buildBugReportUrl({ version, browser: browserSummary, report: report || '' });
    }
    if (otherFeedbackLink) {
      otherFeedbackLink.href = isEnglishLocale() ? FEEDBACK_URL_EN : FEEDBACK_URL_ZH;
    }
  };
  syncFeedbackLinks();

  check.onclick = async () => {
    if (busy) return;
    busy = true; check.disabled = true; copy.disabled = true; report = null;
    $('support-report').textContent = '';
    status.textContent = t('support_checking', '正在检查连接与私有存储，不会调用 AI…');
    const results = await Promise.allSettled([request({ type: 'cf-check' }), storageStats()]);
    const connection = results[0].status === 'fulfilled' ? results[0].value : { state: 'error' };
    const storage = results[1].status === 'fulfilled' ? results[1].value : null;
    // Only the three-part Chromium version is useful for compatibility. Exclude
    // platform, full user agent, extension ID and all account information.
    const browserVersion = globalThis.navigator?.userAgent?.match(/(?:Chrome|Chromium)\/(\d+\.\d+\.\d+)/)?.[1];
    report = JSON.stringify(diagnosticReport({ extensionVersion: version, build, connection, storage, browserVersion }), null, 2);
    $('support-report').textContent = report;
    syncFeedbackLinks();
    status.textContent = localizedGuidance(connection?.state)
      + (storage
        ? t('support_pending_ops', ' 待保存到本地服务：$1 条操作（不是写入笔记软件的进度）。', storage.pendingOperations)
        : t('support_storage_fail', ' 私有存储检查失败，请先备份能够读取的记录，不要卸载扩展。'));
    check.disabled = false; copy.disabled = false; busy = false;
  };
  copy.onclick = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report);
      status.textContent = t('support_copied', '脱敏报告已复制。可在 GitHub 反馈中粘贴，并自行补充复现步骤；请不要附上密钥或私人阅读内容。');
    } catch {
      status.textContent = t('support_copy_fail', '浏览器未允许复制，请手动选中下方报告复制。');
      $('support-report').focus();
    }
  };
}
