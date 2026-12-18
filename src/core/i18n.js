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

/**
 * 读取本地化字符串。
 * 非中文 Chrome 环境下从 _locales 取值，其余环境使用 fallbackZh 并支持 $1/$2 占位替换。
 */
export function t(key, fallbackZh, ...subs) {
  if (isEnglishLocale()) {
    try {
      const args = subs.length ? subs.map((v) => String(v ?? '')) : undefined;
      const msg = globalThis.chrome.i18n.getMessage(key, args);
      if (msg) return msg;
    } catch { /* fallback to Chinese */ }
  }
  return substitute(fallbackZh, subs);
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
