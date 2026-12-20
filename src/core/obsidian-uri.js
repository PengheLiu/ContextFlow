// 零桌面端直达 Obsidian：通过 obsidian://new URI 一键新建阅读笔记。
//
// 纯函数模块，零外部依赖、零网络请求。
// 内嵌 base64 图片（或尚未解析的 contextflow-asset 令牌）在发送前自动替换为说明，
// 防止 URI 过长；正文编码后超过长度阈值时自动降级为 &clipboard 模式，
// 由调用方先写入剪贴板再唤起 Obsidian，自动粘贴进新建笔记。

import { t } from './i18n.js';

export const URI_IMAGE_PLACEHOLDER = '*(图片已保存在 ContextFlow 阅读库，可通过「下载 Markdown」或桌面端同步导出)*';
export const DEFAULT_MAX_ENCODED_CHARS = 6000;

const uriImagePlaceholder = () => t('obsidian_uri_image_placeholder', URI_IMAGE_PLACEHOLDER);

const INLINE_IMAGE_RE = /!\[[^\]\r\n]*\]\((?:data:image\/[^)\r\n]+|contextflow-asset:[a-f0-9]{64})\)/gi;
const oneLine = (value) => String(value ?? '').replace(/\s*\n\s*/g, ' ').trim();

/** 将 Markdown 中内嵌的 data:image 或本地附件图片替换为轻量提示文案。 */
export function stripInlineImagesForUri(markdown) {
  const placeholder = uriImagePlaceholder();
  return String(markdown ?? '').replace(INLINE_IMAGE_RE, () => placeholder);
}

/** 清理 Obsidian 笔记文件名中的非法字符（含操作系统与双链保留字符）。 */
export function sanitizeObsidianNoteName(title, fallback = t('obsidian_uri_default_title', 'ContextFlow 阅读笔记')) {
  let name = oneLine(title)
    .replace(/[/\\:*?"<>|#^\[\]\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^\.+|\.+$/g, '')
    .replace(/\.md$/i, '')
    .trim();
  name = [...name].slice(0, 60).join('').replace(/^\.+|\.+$/g, '').trim();
  return name || fallback;
}

/**
 * 构造 obsidian://new URI。
 * 短文使用 content 参数直传；超长文本自动降级为 clipboard 模式并返回待复制正文。
 */
export function buildObsidianNewUri({ title, markdown, vault = '', maxEncodedChars = DEFAULT_MAX_ENCODED_CHARS } = {}) {
  let strippedImages = 0;
  const placeholder = uriImagePlaceholder();
  const cleanMd = String(markdown ?? '').replace(INLINE_IMAGE_RE, () => {
    strippedImages++;
    return placeholder;
  });
  const encodedName = encodeURIComponent(sanitizeObsidianNoteName(title));
  const cleanVault = String(vault ?? '').trim();
  const vaultPart = cleanVault ? `&vault=${encodeURIComponent(cleanVault)}` : '';
  const limit = Number.isFinite(maxEncodedChars) && maxEncodedChars >= 0
    ? maxEncodedChars
    : DEFAULT_MAX_ENCODED_CHARS;
  const encodedContent = encodeURIComponent(cleanMd);

  if (encodedContent.length <= limit) {
    return {
      uri: `obsidian://new?name=${encodedName}&content=${encodedContent}${vaultPart}`,
      mode: 'content',
      clipboardText: '',
      strippedImages,
    };
  }
  return {
    uri: `obsidian://new?name=${encodedName}&clipboard${vaultPart}`,
    mode: 'clipboard',
    clipboardText: cleanMd,
    strippedImages,
  };
}

/** 通过隐藏 <a> 点击安全唤起 obsidian:// 协议，避免弹窗或离开当前阅读页。 */
export function openObsidianUri(uri, container = null) {
  if (typeof uri !== 'string' || !uri.startsWith('obsidian://')) {
    throw new Error('仅允许唤起 obsidian:// 协议链接');
  }
  const doc = container?.ownerDocument || globalThis.document;
  const host = container || doc?.body || doc?.documentElement;
  if (!doc || !host) throw new Error('当前环境无法唤起外部协议');
  const link = doc.createElement('a');
  link.href = uri;
  link.rel = 'noopener';
  link.style.display = 'none';
  host.append(link);
  try { link.click(); }
  finally { link.remove(); }
}
