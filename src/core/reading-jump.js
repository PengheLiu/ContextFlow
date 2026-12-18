// 从阅读库直达原文定位辅助：生成标准 Text Fragment（#:~:text=...）URL，
// 不需要任何额外权限；扩展内容脚本加载后再按锚点精确定位并闪烁目标句。
import { safeReadingUrl } from './reading-library.js';

/** 提取用于 Text Fragment 的前 ~40 字清洁片段，避免截断代理对或英文单词。 */
export function extractTextFragment(raw, maxChars = 40) {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const chars = [...clean];
  if (chars.length <= maxChars) return clean;
  let cut = chars.slice(0, maxChars).join('');
  // 若末尾处于拉丁单词中间，回退到上一个空格，避免浏览器无法匹配半个单词
  if (/[A-Za-z0-9]$/.test(cut) && /^[A-Za-z0-9]/.test(chars[maxChars] || '')) {
    const sp = cut.lastIndexOf(' ');
    if (sp >= Math.floor(maxChars * 0.45)) cut = cut.slice(0, sp);
  }
  return cut.trim();
}

/** 构造带 #:~:text=... 的原文定位链接；非法 URL 返回空字符串。 */
export function buildSourceJumpUrl(rawUrl, { text = '' } = {}) {
  const safe = safeReadingUrl(rawUrl);
  if (!safe) return '';
  const fragment = extractTextFragment(text, 40);
  if (!fragment) return safe;
  // 按 WICG Text Fragments 规范编码（保留普通文字，额外转义连字符 `-` 防误解析为起止分隔符）
  const encoded = encodeURIComponent(fragment).replace(/-/g, '%2D');
  const u = new URL(safe);
  const existingHash = u.hash ? u.hash.replace(/:~:.*$/, '') : '';
  u.hash = '';
  const base = u.href;
  return existingHash && existingHash !== '#'
    ? `${base}${existingHash}:~:text=${encoded}`
    : `${base}#:~:text=${encoded}`;
}
