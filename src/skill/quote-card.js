// 分享阅读卡片（Reading Quote Card）：纯本地 HTML5 Canvas 2D 排版渲染，零外部请求、零依赖。
//
// 将一条高亮摘录、用户的原位批注与文章出处排成 2× HiDPI 编辑感卡片，
// 支持「暖纸 / 暗黑」双主题预览、一键复制 PNG 到剪贴板或下载 PNG 分享。

import { FONTS } from '../core/design-tokens.js';
import { splitAssetDocument } from '../core/assets.js';
import { browserStorage } from '../core/browser-storage.js';
import { T, shadowHost, releaseThemeHost } from './theme.js';
import { icon } from './icons.js';
import { t } from '../core/i18n.js';

export const CARD_WIDTH = 1080;
export const CARD_FOOTER_LABEL = 'ContextFlow 笺流 · 网页原位批注';
export const CARD_DISCOVERY_LABEL = 'Chrome 扩展 · 开源免费';

const GLOBAL_UI_KEY = 'contextflow:ui-global';

function loadBrandFooterPref() {
  try {
    const raw = browserStorage().getItem(GLOBAL_UI_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && typeof parsed.quoteCardBadge === 'boolean') {
      return parsed.quoteCardBadge;
    }
  } catch { /* ignore */ }
  return true;
}

function saveBrandFooterPref(show) {
  try {
    let existing = {};
    try {
      const raw = browserStorage().getItem(GLOBAL_UI_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') existing = parsed;
      }
    } catch { existing = {}; }
    browserStorage().setItem(GLOBAL_UI_KEY, JSON.stringify({
      ...existing,
      quoteCardBadge: Boolean(show),
    }));
  } catch { /* ignore */ }
}

const PAPER_ACCENTS = Object.freeze({
  yellow: '#d97706',
  green: '#16a34a',
  blue: '#2563eb',
  pink: '#db2777',
  explain: '#be3c0c',
  translate: '#2f65a8',
});

const DARK_ACCENTS = Object.freeze({
  yellow: '#f5b942',
  green: '#4ade80',
  blue: '#60a5fa',
  pink: '#f472b6',
  explain: '#ff7238',
  translate: '#7cb3f4',
});

const CLOSING_PUNCT = /^[，。！？；：、）】》」』”’.,!?;:)\]]$/;
const ASCII_WORD_RE = /^[A-Za-z0-9]+(?:['’_-][A-Za-z0-9]+)*[.,!?;:)\]]*/;

function charUnits(ch) {
  if (ch === ' ' || ch === '\t') return 0.35;
  const cp = ch.codePointAt(0);
  if (cp <= 0x024f || (cp >= 0xff61 && cp <= 0xff9f)) return 0.55;
  return 1;
}

function measureUnits(text) {
  let total = 0;
  for (const ch of text) total += charUnits(ch);
  return total;
}

function tokenizeLine(paragraph) {
  const tokens = [];
  let i = 0;
  while (i < paragraph.length) {
    const ch = paragraph[i];
    if (ch === ' ' || ch === '\t') {
      while (i < paragraph.length && (paragraph[i] === ' ' || paragraph[i] === '\t')) i++;
      tokens.push({ type: 'space', text: ' ', units: 0.35 });
      continue;
    }
    const rest = paragraph.slice(i);
    const wordMatch = rest.match(ASCII_WORD_RE);
    if (wordMatch) {
      const text = wordMatch[0];
      tokens.push({ type: 'word', text, units: measureUnits(text) });
      i += text.length;
      continue;
    }
    const cp = paragraph.codePointAt(i);
    const glyph = String.fromCodePoint(cp);
    tokens.push({
      type: CLOSING_PUNCT.test(glyph) ? 'closing' : 'char',
      text: glyph,
      units: charUnits(glyph),
    });
    i += glyph.length;
  }
  return tokens;
}

function splitLongToken(token, limit) {
  const parts = [];
  let line = '';
  let units = 0;
  for (const ch of token) {
    const u = charUnits(ch);
    if (line && units + u > limit) {
      parts.push(line);
      line = ch;
      units = u;
    } else {
      line += ch;
      units += u;
    }
  }
  if (line) parts.push(line);
  return parts;
}

function truncateLine(line, limit) {
  let chars = [...String(line || '').trimEnd()];
  while (chars.length > 1 && measureUnits(chars.join('')) + 1 > limit + 0.5) {
    chars.pop();
  }
  const trimmed = chars.join('').replace(/[\s，。！？；：、,.!?;:]+$/u, '');
  return `${trimmed || chars.join('')}…`;
}

/**
 * 纯函数 CJK + 拉丁混排换行器，支持标点避头与最大行数截断。
 * @param {string} text
 * @param {number} maxCharsPerLine 按全角字符宽度计量的每行上限
 * @param {number|{maxLines?:number}} [maxLinesOrOpts]
 * @returns {string[]}
 */
export function wrapCardLines(text, maxCharsPerLine = 22, maxLinesOrOpts = 0) {
  const limit = Number.isFinite(maxCharsPerLine) && maxCharsPerLine >= 4 ? maxCharsPerLine : 22;
  const maxLines = typeof maxLinesOrOpts === 'object' && maxLinesOrOpts !== null
    ? (Number(maxLinesOrOpts.maxLines) || 0)
    : (Number(maxLinesOrOpts) || 0);

  const normalized = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized) return [];

  const out = [];
  const paragraphs = normalized.split('\n');
  for (const rawPara of paragraphs) {
    const para = rawPara.trim();
    if (!para) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      continue;
    }
    const tokens = tokenizeLine(para);
    let line = '';
    let units = 0;

    for (const token of tokens) {
      if (token.type === 'space') {
        if (!line) continue;
        if (units + token.units <= limit) {
          line += ' ';
          units += token.units;
        }
        continue;
      }
      if (token.type === 'closing' && line && units + token.units <= limit + token.units) {
        line += token.text;
        units += token.units;
        continue;
      }
      if (line && units + token.units > limit) {
        out.push(line.trimEnd());
        line = '';
        units = 0;
      }
      if (!line && token.units > limit && token.type === 'word') {
        const chunks = splitLongToken(token.text, limit);
        for (let idx = 0; idx < chunks.length - 1; idx++) out.push(chunks[idx]);
        line = chunks[chunks.length - 1];
        units = measureUnits(line);
        continue;
      }
      line += token.text;
      units += token.units;
    }
    if (line.trim()) out.push(line.trimEnd());
  }

  while (out.length && out[out.length - 1] === '') out.pop();
  if (maxLines > 0 && out.length > maxLines) {
    const sliced = out.slice(0, maxLines);
    sliced[maxLines - 1] = truncateLine(sliced[maxLines - 1], limit);
    return sliced;
  }
  return out;
}

/** 安全提取 http/https 来源域名（自动去掉 www. 前缀）。 */
export function extractCardDomain(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

/** 解析卡片主题配色与高亮色条。 */
export function resolveCardPalette(theme = 'paper', color = 'yellow') {
  const resolvedTheme = theme === 'dark' ? 'dark' : 'paper';
  const accents = resolvedTheme === 'dark' ? DARK_ACCENTS : PAPER_ACCENTS;
  const resolvedColor = Object.prototype.hasOwnProperty.call(accents, color) ? color : 'yellow';

  if (resolvedTheme === 'dark') {
    return Object.freeze({
      theme: 'dark',
      color: resolvedColor,
      bg: '#131315',
      surface: '#1b1b1f',
      ink: '#f7f7f5',
      inkSoft: '#d4d4dc',
      muted: '#9d9da8',
      rule: '#2a2a33',
      dot: 'rgba(255, 255, 255, 0.05)',
      brand: '#ff7238',
      glow: 'rgba(255, 114, 56, 0.16)',
      accent: accents[resolvedColor],
    });
  }
  return Object.freeze({
    theme: 'paper',
    color: resolvedColor,
    bg: '#f7f7f5',
    surface: '#ffffff',
    ink: '#141413',
    inkSoft: '#3d3c39',
    muted: '#5e5d57',
    rule: '#e2e1da',
    dot: 'rgba(20, 20, 19, 0.065)',
    brand: '#be3c0c',
    glow: null,
    accent: accents[resolvedColor],
  });
}

function cleanCardNote(note) {
  return splitAssetDocument(String(note ?? ''))
    .map((block) => (block.type === 'image'
      ? t('qc_img_placeholder', '〔附图：$1〕', block.alt || t('cf_rc_img_alt', '图片'))
      : block.value))
    .join('')
    .trim();
}

/** 构造可粘贴到社交平台或笔记的干净配文（纯函数）。 */
export function formatQuoteCardCaption({ quote, note, title, url, showBrandFooter = true } = {}) {
  const rawQuote = String(quote ?? '').trim();
  const cleanedNote = cleanCardNote(note);
  const cleanTitle = String(title ?? '').replace(/\s+/g, ' ').trim();
  const domain = extractCardDomain(url);
  const sourcePart = cleanTitle && domain
    ? `${cleanTitle} (${domain})`
    : (cleanTitle || domain);
  const brand = showBrandFooter !== false ? t('qc_caption_brand', 'ContextFlow 笺流') : '';
  const viaLine = sourcePart && brand
    ? `via ${sourcePart} · ${brand}`
    : sourcePart
      ? `via ${sourcePart}`
      : brand
        ? `via ${brand}`
        : '';

  const parts = [];
  if (rawQuote) parts.push(`“${rawQuote}”`);
  if (cleanedNote) parts.push(`— ${cleanedNote}`);
  if (viaLine) parts.push(viaLine);
  return parts.join('\n\n');
}

/** 计算卡片排版模型与动态高度（纯函数，可在 Node 单测验证布局）。 */
export function prepareQuoteCardModel({ quote, note, title, url, color = 'yellow', theme = 'paper', showBrandFooter = true } = {}) {
  const palette = resolveCardPalette(theme, color);
  const showBrand = showBrandFooter !== false;
  const rawQuote = String(quote ?? '').trim();
  const quoteLines = wrapCardLines(rawQuote || t('qc_default_quote', '网页阅读摘录'), 22, 10);
  const cleanedNote = cleanCardNote(note);
  const noteLines = cleanedNote ? wrapCardLines(cleanedNote, 28, 8) : [];
  const rawTitle = String(title ?? '').replace(/\s+/g, ' ').trim();
  const titleLines = wrapCardLines(rawTitle || t('md_untitled_article', '未命名文章'), 32, 2);
  const domain = extractCardDomain(url);

  const topPad = 108;
  const quoteLineHeight = 58;
  const quoteHeight = Math.max(1, quoteLines.length) * quoteLineHeight;

  const noteLineHeight = 44;
  const noteBlockHeight = noteLines.length
    ? 44 + 1 + 36 + 34 + noteLines.length * noteLineHeight
    : 0;

  const titleLineHeight = 34;
  const brandRowHeight = showBrand ? (52 + 64) : 56;
  const metaHeight = 48 + 1 + 34 + titleLines.length * titleLineHeight + (domain ? 28 : 0) + brandRowHeight;
  const minHeight = showBrand ? 480 : 420;
  const height = Math.max(minHeight, topPad + quoteHeight + noteBlockHeight + metaHeight);

  return {
    width: CARD_WIDTH,
    height,
    palette,
    quoteLines,
    noteLines,
    titleLines,
    domain,
    hasNote: noteLines.length > 0,
    showBrandFooter: showBrand,
    footerLabel: showBrand ? t('qc_footer_brand', CARD_FOOTER_LABEL) : '',
    discoveryLabel: showBrand ? t('qc_footer_discovery', CARD_DISCOVERY_LABEL) : '',
  };
}

function fillRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fill();
}

function drawBrandMark(ctx, x, y, size, inkColor, brandColor) {
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = inkColor;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4, 6.5); ctx.lineTo(16, 6.5);
  ctx.moveTo(4, 17.5); ctx.lineTo(13, 17.5);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = brandColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(4, 12); ctx.lineTo(17.5, 12);
  ctx.stroke();

  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(16.3, 9.2); ctx.lineTo(19.8, 12); ctx.lineTo(16.3, 14.8);
  ctx.stroke();
  ctx.restore();
}

/**
 * 使用纯 HTML5 Canvas 2D 绘制 2× HiDPI 编辑感阅读摘录卡片。
 */
export function renderQuoteCardCanvas({ quote, note, title, url, color = 'yellow', theme = 'paper', showBrandFooter = true } = {}) {
  const model = prepareQuoteCardModel({ quote, note, title, url, color, theme, showBrandFooter });
  const { width, height, palette } = model;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.style.width = '100%';
  canvas.style.height = 'auto';

  const ctx = canvas.getContext?.('2d');
  if (!ctx) return canvas;
  ctx.scale(scale, scale);

  // 1. 背景底色
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // 2. 微妙纸面点阵
  ctx.fillStyle = palette.dot;
  for (let gx = 24; gx < width; gx += 28) {
    for (let gy = 24; gy < height; gy += 28) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. 暗黑主题的朱砂柔光
  if (palette.glow) {
    const grad = ctx.createRadialGradient(width - 140, 96, 16, width - 140, 96, 520);
    grad.addColorStop(0, palette.glow);
    grad.addColorStop(1, 'rgba(19, 19, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // 4. 顶部朱砂书签线
  ctx.fillStyle = palette.brand;
  fillRoundedRect(ctx, 84, 0, 56, 5, 2.5);

  // 5. 编辑感装饰引号
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = palette.theme === 'dark' ? 0.24 : 0.18;
  ctx.font = `700 104px ${FONTS.serif}`;
  ctx.textBaseline = 'top';
  ctx.fillText('“', 74, 34);
  ctx.restore();

  // 6. 左侧高亮色条 + 衬线摘录正文
  const quoteStartY = 108;
  const quoteLineHeight = 58;
  const quoteBlockH = Math.max(1, model.quoteLines.length) * quoteLineHeight;

  ctx.fillStyle = palette.accent;
  fillRoundedRect(ctx, 84, quoteStartY + 6, 6, Math.max(44, quoteBlockH - 14), 3);

  ctx.fillStyle = palette.ink;
  ctx.font = `600 35px ${FONTS.serif}`;
  ctx.textBaseline = 'top';
  let y = quoteStartY;
  for (const line of model.quoteLines) {
    if (line) ctx.fillText(line, 118, y);
    y += quoteLineHeight;
  }

  // 7. 可选的用户原位批注
  if (model.hasNote) {
    y += 44;
    ctx.fillStyle = palette.rule;
    ctx.fillRect(84, y, width - 168, 1);
    y += 37;

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(90, y + 10, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.muted;
    ctx.font = `600 18px ${FONTS.sans}`;
    ctx.fillText(t('qc_note_kicker', '我的批注'), 105, y);
    y += 34;

    ctx.fillStyle = palette.inkSoft;
    ctx.font = `400 26px ${FONTS.sans}`;
    for (const line of model.noteLines) {
      if (line) ctx.fillText(line, 84, y);
      y += 44;
    }
  }

  // 8. 底部文章出处与克制品牌落款
  const bottomTail = model.showBrandFooter ? 150 : 90;
  const footerStartY = Math.max(y + 48, height - (model.titleLines.length * 34 + (model.domain ? 28 : 0) + bottomTail));
  ctx.fillStyle = palette.rule;
  ctx.fillRect(84, footerStartY, width - 168, 1);

  let metaY = footerStartY + 35;
  ctx.fillStyle = palette.inkSoft;
  ctx.font = `600 22px ${FONTS.sans}`;
  for (const line of model.titleLines) {
    if (line) ctx.fillText(line, 84, metaY);
    metaY += 34;
  }

  if (model.domain) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 18px ${FONTS.mono}`;
    ctx.fillText(model.domain, 84, metaY + 2);
  }

  if (model.showBrandFooter) {
    const brandY = height - 66;
    drawBrandMark(ctx, 84, brandY - 2, 24, palette.ink, palette.brand);
    ctx.fillStyle = palette.muted;
    ctx.font = `500 18px ${FONTS.sans}`;
    ctx.fillText(model.footerLabel, 118, brandY);

    if (model.discoveryLabel) {
      ctx.save();
      ctx.fillStyle = palette.muted;
      ctx.globalAlpha = palette.theme === 'dark' ? 0.68 : 0.72;
      ctx.font = `500 16px ${FONTS.mono}`;
      ctx.textAlign = 'right';
      ctx.fillText(model.discoveryLabel, width - 84, brandY + 2);
      ctx.restore();
    }
  }

  return canvas;
}

const MODAL_CSS = `
  .cf-qc-backdrop{
    position:fixed;inset:0;z-index:2147483647;
    display:grid;place-items:center;padding:20px;
    background:rgba(12,12,14,.54);
    backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
    font:13px/1.5 ${T.sans};color:${T.ink};
    animation:cf-qc-fade .18s ${T.easeOut};
  }
  @keyframes cf-qc-fade{from{opacity:0}to{opacity:1}}
  .cf-qc-dialog{
    width:min(540px,100%);max-height:calc(100vh - 40px);
    display:flex;flex-direction:column;gap:14px;padding:18px 20px;
    border:1px solid ${T.line};border-radius:16px;
    background:${T.paperRaised};box-shadow:${T.shadowFloat};
    overflow:hidden;
  }
  .cf-qc-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .cf-qc-title{font:620 15px/1.3 ${T.serif};letter-spacing:-.015em;color:${T.ink};margin:0}
  .cf-qc-head-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}
  .cf-qc-badge-toggle{
    display:inline-flex;align-items:center;gap:5px;padding:4px 9px;min-height:28px;
    border:1px solid ${T.line};border-radius:8px;background:${T.sunk};
    font-size:12px;font-weight:560;color:${T.quote};white-space:nowrap;
  }
  .cf-qc-badge-toggle::before{
    content:'';width:6px;height:6px;border-radius:50%;background:${T.lineStrong};flex:0 0 auto;
  }
  .cf-qc-badge-toggle[aria-pressed=true]{
    border-color:${T.accentSoft};background:${T.accentWash};color:${T.accent};
  }
  .cf-qc-badge-toggle[aria-pressed=true]::before{background:${T.accent}}
  .cf-qc-badge-toggle:hover{border-color:${T.lineStrong};color:${T.ink}}
  .cf-qc-badge-toggle[aria-pressed=true]:hover{border-color:${T.accent};color:${T.accent}}
  .cf-qc-themes{
    display:inline-flex;padding:2px;border:1px solid ${T.line};border-radius:9px;background:${T.sunk};
  }
  .cf-qc-themes button{
    padding:4px 10px;border-radius:7px;font-size:12px;font-weight:560;color:${T.quote};
  }
  .cf-qc-themes button[aria-pressed=true]{
    background:${T.paperRaised};color:${T.ink};box-shadow:0 1px 2px rgba(20,20,19,.08);
  }
  .cf-qc-close{width:28px;height:28px;padding:0;display:grid;place-items:center;color:${T.quote};border-radius:8px}
  .cf-qc-close:hover{background:${T.hover};color:${T.ink}}
  .cf-qc-close .ico{width:15px;height:15px}
  .cf-qc-stage{
    display:grid;place-items:center;overflow:auto;
    padding:12px;border:1px solid ${T.lineSoft};border-radius:12px;background:${T.sunk};
  }
  .cf-qc-stage canvas{
    display:block;max-width:100%;max-height:min(58vh,520px);width:auto!important;height:auto!important;
    border-radius:10px;box-shadow:0 10px 28px -12px rgba(20,20,19,.28);
  }
  .cf-qc-status{min-height:18px;font-size:12px;color:${T.quote};margin:0}
  .cf-qc-status.ok{color:${T.ok}}
  .cf-qc-status.bad{color:${T.bad}}
  .cf-qc-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
  .cf-qc-btn{
    display:inline-flex;align-items:center;gap:6px;padding:8px 14px;min-height:36px;
    border:1px solid ${T.line};border-radius:9px;background:${T.paperRaised};
    font-size:12.5px;font-weight:580;color:${T.inkSoft};
  }
  .cf-qc-btn:hover{border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
  .cf-qc-btn.primary{background:${T.accent};border-color:${T.accent};color:${T.onAccent}}
  .cf-qc-btn.primary:hover{background:${T.accentHover};border-color:${T.accentHover};color:${T.onAccent}}
  .cf-qc-btn .ico{width:14px;height:14px}
`;

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('生成图片失败'))), 'image/png');
      return;
    }
    reject(new Error('当前环境不支持 PNG 导出'));
  });
}

function quoteCardFilename(title) {
  const slug = String(title ?? '')
    .replace(/[/\\:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `contextflow-card${slug ? `-${slug}` : ''}.png`;
}

async function copyPlainText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    if (!document.execCommand?.('copy')) throw new Error('copy-failed');
  } finally {
    ta.remove();
  }
}

/**
 * 在 Shadow DOM 中打开阅读卡片预览弹窗，支持切换主题、角标开关、复制配文、复制图片与下载 PNG。
 */
export function openQuoteCardModal(root, data = {}) {
  const isShadow = root && root.nodeType === 11 && typeof root.appendChild === 'function';
  let mountRoot = root;
  let ownedHost = null;

  if (isShadow) {
    root.querySelector('.cf-qc-backdrop')?.remove();
    if (!root.querySelector('style[data-cf-qc-style]')) {
      const style = document.createElement('style');
      style.setAttribute('data-cf-qc-style', '1');
      style.textContent = MODAL_CSS;
      root.appendChild(style);
    }
  } else {
    document.querySelector('[data-contextflow="quote-card"]')?.remove();
    mountRoot = shadowHost('quote-card', MODAL_CSS, 2147483647);
    ownedHost = mountRoot.host;
  }

  let currentTheme = data.theme === 'dark' ? 'dark' : 'paper';
  let showBrandFooter = typeof data.showBrandFooter === 'boolean' ? data.showBrandFooter : loadBrandFooterPref();
  let currentCanvas = null;
  let closed = false;

  const backdrop = document.createElement('div');
  backdrop.className = 'cf-qc-backdrop';
  backdrop.innerHTML = `
    <div class="cf-qc-dialog" role="dialog" aria-modal="true" aria-label="${t('qc_title', '分享阅读卡片')}">
      <div class="cf-qc-head">
        <h2 class="cf-qc-title">${t('qc_title', '分享阅读卡片')}</h2>
        <div class="cf-qc-head-r">
          <button type="button" class="cf-qc-badge-toggle" data-qc-badge aria-pressed="${showBrandFooter}">${t('qc_badge_toggle', '显示角标')}</button>
          <div class="cf-qc-themes" role="group" aria-label="${t('qc_theme_aria', '选择卡片主题')}">
            <button type="button" data-qc-theme="paper" aria-pressed="${currentTheme === 'paper'}">${t('qc_theme_paper', '暖纸')}</button>
            <button type="button" data-qc-theme="dark" aria-pressed="${currentTheme === 'dark'}">${t('qc_theme_dark', '暗黑')}</button>
          </div>
          <button type="button" class="cf-qc-close" data-qc-close aria-label="${t('qc_close', '关闭')}">${icon('close')}</button>
        </div>
      </div>
      <div class="cf-qc-stage"></div>
      <p class="cf-qc-status" role="status" aria-live="polite"></p>
      <div class="cf-qc-foot">
        <button type="button" class="cf-qc-btn" data-qc-close>${t('qc_close', '关闭')}</button>
        <button type="button" class="cf-qc-btn" data-qc-copy-caption>${icon('copy')}<span>${t('qc_copy_caption', '复制配文')}</span></button>
        <button type="button" class="cf-qc-btn" data-qc-download>${icon('download')}<span>${t('qc_download_png', '下载 PNG')}</span></button>
        <button type="button" class="cf-qc-btn primary" data-qc-copy>${icon('copy')}<span>${t('qc_copy_img', '复制图片')}</span></button>
      </div>
    </div>`;

  const stage = backdrop.querySelector('.cf-qc-stage');
  const statusEl = backdrop.querySelector('.cf-qc-status');
  const setStatus = (msg, kind = '') => {
    statusEl.textContent = msg;
    statusEl.className = `cf-qc-status${kind ? ` ${kind}` : ''}`;
  };

  const renderPreview = () => {
    currentCanvas = renderQuoteCardCanvas({ ...data, theme: currentTheme, showBrandFooter });
    stage.replaceChildren(currentCanvas);
    for (const btn of backdrop.querySelectorAll('[data-qc-theme]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.qcTheme === currentTheme));
    }
    const badgeBtn = backdrop.querySelector('[data-qc-badge]');
    if (badgeBtn) badgeBtn.setAttribute('aria-pressed', String(showBrandFooter));
  };

  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown, true);
    backdrop.remove();
    if (ownedHost) {
      releaseThemeHost(ownedHost);
      ownedHost.remove();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) { close(); return; }
    const closeBtn = e.target.closest?.('[data-qc-close]');
    if (closeBtn) { close(); return; }
    const badgeBtn = e.target.closest?.('[data-qc-badge]');
    if (badgeBtn) {
      showBrandFooter = !showBrandFooter;
      saveBrandFooterPref(showBrandFooter);
      renderPreview();
      setStatus('');
      return;
    }
    const themeBtn = e.target.closest?.('[data-qc-theme]');
    if (themeBtn) {
      currentTheme = themeBtn.dataset.qcTheme === 'dark' ? 'dark' : 'paper';
      renderPreview();
      setStatus('');
    }
  });

  backdrop.querySelector('[data-qc-copy-caption]').onclick = async () => {
    try {
      const caption = formatQuoteCardCaption({ ...data, showBrandFooter });
      await copyPlainText(caption);
      setStatus(t('qc_caption_copied', '配文已复制，可直接粘贴分享。'), 'ok');
      data.onExport?.('quote-card-caption');
    } catch {
      setStatus(t('qc_caption_copy_failed', '无法写入剪贴板，请重试。'), 'bad');
    }
  };

  backdrop.querySelector('[data-qc-copy]').onclick = async () => {
    if (!currentCanvas) return;
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem !== 'function') {
        throw new Error('unsupported');
      }
      const blob = await canvasToBlob(currentCanvas);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setStatus(t('qc_copied', '图片已复制，可直接粘贴分享。'), 'ok');
      data.onExport?.('quote-card-copy');
    } catch {
      setStatus(t('qc_copy_fallback', '当前页面不支持直接复制图片，请点击「下载 PNG」保存分享。'), 'bad');
    }
  };

  backdrop.querySelector('[data-qc-download]').onclick = async () => {
    if (!currentCanvas) return;
    try {
      const filename = quoteCardFilename(data.title);
      const link = document.createElement('a');
      let objectUrl = '';
      try {
        const blob = await canvasToBlob(currentCanvas);
        objectUrl = URL.createObjectURL(blob);
        link.href = objectUrl;
      } catch {
        link.href = currentCanvas.toDataURL('image/png');
      }
      link.download = filename;
      link.style.display = 'none';
      backdrop.append(link);
      try { link.click(); }
      finally {
        link.remove();
        if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
      setStatus(t('qc_downloaded', 'PNG 卡片已下载，可随时分享。'), 'ok');
      data.onExport?.('quote-card-download');
    } catch {
      setStatus(t('qc_download_failed', '下载图片失败，请重试。'), 'bad');
    }
  };

  renderPreview();
  mountRoot.appendChild(backdrop);
  document.addEventListener('keydown', onKeyDown, true);
  backdrop.querySelector('[data-qc-copy]')?.focus?.({ preventScroll: true });

  return {
    close,
    el: backdrop,
    canvas: () => currentCanvas,
    setTheme(theme) {
      currentTheme = theme === 'dark' ? 'dark' : 'paper';
      renderPreview();
    },
    setShowBrandFooter(show) {
      showBrandFooter = Boolean(show);
      saveBrandFooterPref(showBrandFooter);
      renderPreview();
    },
    caption: () => formatQuoteCardCaption({ ...data, showBrandFooter }),
  };
}
