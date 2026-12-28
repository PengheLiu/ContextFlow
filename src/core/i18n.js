// 运行时双语辅助（中 / 英）：
// 仅在 Chrome 扩展上下文且浏览器 UI 语言为非中文时使用 chrome.i18n；
// 在中文浏览器、公开 userscript 及 Node/JSDOM 单测中始终回退到中文文案，
// 保证既有中文界面与全部自动化测试 100% 兼容，同时让英文 Chrome 用户获得原生英文体验。

function substitute(template, subs) {
  let out = String(template ?? '');
  if (!subs.length) return out;
  for (let i = 0; i < subs.length; i++) {
    out = out.replaceAll(`$${i + 1}`, String(subs[i] ?? ''));
  }
  return out;
}

/** 当前是否处于非中文 Chrome 扩展语言环境。 */
export function isEnglishLocale() {
  try {
    const i18n = globalThis.chrome?.i18n;
    if (!i18n || typeof i18n.getMessage !== 'function' || typeof i18n.getUILanguage !== 'function') {
      return false;
    }
    const lang = String(i18n.getUILanguage() || '').trim().toLowerCase();
    if (!lang) return false;
    return !lang.startsWith('zh');
  } catch {
    return false;
  }
}

const EN_FALLBACKS = {
  // v2.0 Reading Workbench Direct AI / Vault Radar / Direct Sync
  cf_direct_streaming: 'Streaming answer…',
  cf_direct_comparing: 'Comparing with your past notes…',
  cf_direct_translating: 'Translating…',
  cf_direct_brief_generating: 'Generating summary…',
  cf_direct_ready_tip: 'Zero-Desktop direct mode active ($1)',
  cf_direct_sync_cancelled: 'Vault authorization cancelled.',
  cf_direct_sync_reauth_tip: 'Click to re-authorize your local vault folder and sync.',
  cf_vault_ask_need_ai: 'Configure Direct AI or connect Desktop Companion to ask AI with your past notes.',
  cf_vault_open_settings: 'Configure AI',
  cf_prompt_compare_vault_notes: 'Compare this reading passage with the related past notes from my vault, highlighting connections, extensions, or contradictions, and cite sources inline with [[Note Title]].',
  cf_chip_bind_vault: 'Connect vault first',
  cf_chip_reauth_vault: 'Re-authorize vault',
  cf_chip_bind_vault_tip: 'Bind a local Obsidian / Markdown folder in settings to compare against your past notes.',
  cf_chip_reauth_vault_tip: 'Click once to restore local vault folder permission.',
  cf_hint_direct_reauth: 'Click once to re-authorize your local vault folder.',
  cf_hint_direct_no_vault: 'Choose an Obsidian / Markdown folder in Extension Settings first.',
  cf_hint_direct_llm_unconf: 'Configure Direct AI or Ollama in Extension Settings first.',
  cf_hint_host_perm: 'Grant model domain permission in Extension Settings before running Direct AI.',
  cf_hint_direct_local_llm: 'Start Ollama or LM Studio on this computer and try again.',
  cf_hint_direct_llm_auth: 'Check your model key in Extension Settings.',
};

/** 供仅在扩展设置页加载的模块注册英文回退文案，避免污染公开 userscript 产物。 */
export function registerEnFallbacks(entries) {
  if (!entries || typeof entries !== 'object') return;
  Object.assign(EN_FALLBACKS, entries);
}

/**
 * 读取本地化字符串。
 * 非中文 Chrome 环境下从 _locales 取值，未收录键回退到 EN_FALLBACKS，其余环境使用 fallbackZh 并支持 $1/$2 占位替换。
 */
export function t(key, fallbackZh, ...subs) {
  if (isEnglishLocale()) {
    try {
      const args = subs.length ? subs.map((v) => String(v ?? '')) : undefined;
      const msg = globalThis.chrome.i18n.getMessage(key, args);
      if (msg) return msg;
    } catch { /* fallback to EN_FALLBACKS / Chinese */ }
    if (Object.prototype.hasOwnProperty.call(EN_FALLBACKS, key)) {
      return substitute(EN_FALLBACKS[key], subs);
    }
  }
  return substitute(fallbackZh, subs);
}

const enPluralRules = typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function'
  ? new Intl.PluralRules('en')
  : null;

/** 英文单复数判定（使用 Intl.PluralRules）。 */
export function pluralEn(count, one, other) {
  const n = Number(count);
  const category = enPluralRules ? enPluralRules.select(Number.isFinite(n) ? n : 0) : (n === 1 ? 'one' : 'other');
  return category === 'one' ? one : other;
}

/**
 * 带单复数的本地化字符串：英文环境按 Intl.PluralRules 在 oneKey / otherKey 间切换，
 * 中文及测试环境直接返回 fallbackZh（$1 自动填入 count）。
 */
export function tp(oneKey, otherKey, fallbackZh, count, ...extraSubs) {
  const n = Number(count);
  const safeCount = Number.isFinite(n) ? n : 0;
  const key = pluralEn(safeCount, oneKey, otherKey);
  return t(key, fallbackZh, safeCount, ...extraSubs);
}

/** 按当前界面语言包裹引文引号：英文用 “...”，中文用 「...」。 */
export function quoteWrap(text) {
  const raw = String(text ?? '');
  if (!raw) return '';
  return isEnglishLocale() ? `“${raw}”` : `「${raw}」`;
}

/**
 * 为声明了 data-i18n* 属性的静态扩展页面注入英文文案；
 * 中文环境或测试环境直接跳过，保留原始中文 DOM 内容。
 */
export function applyI18n(doc = globalThis.document) {
  if (!doc || !isEnglishLocale()) return false;
  const root = doc.documentElement;
  if (root?.tagName === 'HTML') root.lang = 'en';
  for (const el of doc.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    const msg = t(key, '');
    if (msg) el.textContent = msg;
  }
  for (const el of doc.querySelectorAll('[data-i18n-placeholder]')) {
    const key = el.getAttribute('data-i18n-placeholder');
    const msg = t(key, '');
    if (msg) el.setAttribute('placeholder', msg);
  }
  for (const el of doc.querySelectorAll('[data-i18n-title]')) {
    const key = el.getAttribute('data-i18n-title');
    const msg = t(key, '');
    if (msg) el.setAttribute('title', msg);
  }
  for (const el of doc.querySelectorAll('[data-i18n-aria-label]')) {
    const key = el.getAttribute('data-i18n-aria-label');
    const msg = t(key, '');
    if (msg) el.setAttribute('aria-label', msg);
  }
  return true;
}
