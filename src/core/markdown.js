// 浏览器与服务端共用的纯 Markdown 语义。
// 不含文件系统标记；浏览器导出默认只写用户能读懂的正文。
import { t } from './i18n.js';

const oneLine = (s) => String(s ?? '').replace(/\s*\n\s*/g, ' ').trim();
const quote = (s) => oneLine(s).split('\n').map((l) => `> ${l}`).join('\n');

// 快捷芯片发问时，将完整指令映射回简洁短标题，避免 40+ 字长提示词外露到侧栏和同步笔记。
const PRESET_PROMPT_TITLES = [
  ['请检查我授权的本地笔记库中是否记录过相关概念、结论或观点冲突，并注明来源笔记标题。', '对照我的笔记'],
  ['Check my authorized local notes for related concepts, conclusions, or conflicting views, and cite the source note titles.', 'Compare with my notes'],
  ['请结合域外公开资料查证这段观点的背景、依据与常见反例，并说明出处。', '查证域外资料'],
  ['Verify the background, evidence, and common counterexamples of this claim using external sources, and cite them.', 'Verify externally'],
  ['请结合上下文用通俗直白的语言解释这段话的核心意思，并举一个具体例子。', '通俗解释'],
  ['Explain the core idea of this passage in plain, accessible language with a concrete example.', 'Explain simply'],
];

/** 解释记录面向用户的简洁问题标题（优先芯片短名，兼容已存在的长提示词记录）。 */
export function displayQuestion(extra) {
  const explicit = oneLine(extra?.questionLabel);
  if (explicit) return explicit;
  const raw = oneLine(extra?.question);
  if (!raw) return '';
  for (const [prompt, label] of PRESET_PROMPT_TITLES) {
    if (raw === prompt) return label;
  }
  return raw;
}

/** 可见、可点击且不会被危险 scheme 伪装的原文链接。 */
export function renderSourceMarkdown(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    return t('md_source_line', '> 来源：<$1>', url.href);
  } catch { return ''; }
}

export const CATEGORIES = [
  { key: 'summary', labelKey: 'md_cat_summary', label: '速览', actions: ['summary'] },
  { key: 'comments', labelKey: 'md_cat_comments', label: '批注', actions: ['highlight', 'comment'] },
  { key: 'explain', labelKey: 'md_cat_explain', label: '解释', actions: ['explain'] },
  { key: 'translate', labelKey: 'md_cat_translate', label: '翻译', actions: ['translate'] },
  { key: 'note', labelKey: 'md_cat_note', label: '总结', actions: ['note'] },
];

const at = (e) => e.anchor?.start ?? Number.MAX_SAFE_INTEGER;

export function groupByCategory(events) {
  const live = events.filter((e) => !e.deletedAt);
  const out = new Map();
  for (const c of CATEGORIES) {
    let mine = live.filter((e) => c.actions.includes(e.action));
    if (!mine.length) continue;
    if (c.key === 'comments') {
      const hs = mine.filter((e) => e.action === 'highlight').sort((a, b) => at(a) - at(b));
      const cs = mine.filter((e) => e.action === 'comment');
      mine = hs.flatMap((h) => [h, ...cs.filter((x) => x.parentId === h.id)]);
      mine.push(...cs.filter((x) => !mine.includes(x)));
    } else mine.sort((a, b) => at(a) - at(b));
    out.set(c.key, mine);
  }
  return out;
}

/** 把一条记录包成列表项；后续段落缩进后仍属于同一条记录。 */
const listItem = (markdown) => {
  const lines = String(markdown ?? '').trim().split('\n');
  if (!lines[0]) return '';
  return lines.map((line, i) => i === 0 ? `- ${line}` : (line ? `  ${line}` : '')).join('\n');
};

export function renderEventMarkdown(ev) {
  const v = String(ev.value ?? '').trim();
  if (!v && ev.extra?.status) {
    const why = ev.extra.status === 'deferred'
      ? t('md_status_deferred', '离线待处理')
      : (ev.extra.error || t('md_status_incomplete', '未完成'));
    return listItem(`⚠ ${why}`);
  }
  switch (ev.action) {
    case 'highlight': return listItem(quote(ev.text));
    case 'comment': return v ? listItem(`💬 ${v}`) : '';
    case 'summary': return v ? listItem(v) : '';
    case 'note': return v ? listItem(v) : '';
    case 'translate': return v ? listItem(`${quote(ev.text)}\n\n${v}`) : '';
    case 'explain': {
      const q = displayQuestion(ev.extra) || t('md_default_explain_question', '这段在讲什么');
      const supplement = String(ev.extra?.supplement ?? '').trim();
      const suppHeading = t('md_my_supplement', '我的补充');
      return v ? listItem(`**❓ ${q}**\n\n${quote(ev.text)}\n\n${v}`
        + (supplement ? `\n\n**${suppHeading}**\n\n${supplement}` : '')) : '';
    }
    default: return '';
  }
}

export function renderArticleMarkdown({ title, url, events, attribution } = {}, { attribution: optAttribution = false } = {}) {
  const includeAttribution = Boolean(attribution ?? optAttribution);
  const source = renderSourceMarkdown(url);
  const lines = [`# ${oneLine(title) || t('md_untitled_article', '未命名文章')}`, ...(source ? ['', source] : [])];
  const groups = groupByCategory(events || []);
  for (const c of CATEGORIES) {
    const mine = groups.get(c.key);
    if (!mine?.length) continue;
    const blocks = mine.map(renderEventMarkdown).filter(Boolean);
    if (!blocks.length) continue;
    lines.push('', `## ${t(c.labelKey, c.label)}`, '', blocks.join('\n\n'));
  }
  if (includeAttribution) {
    lines.push(
      '',
      '---',
      '',
      t('md_export_attribution', '*由 [ContextFlow 笺流](https://pengheliu.github.io/ContextFlow/) 原位阅读批注导出*'),
    );
  }
  return lines.join('\n').trim() + '\n';
}

export function safeMarkdownFilename(title, urlKey = '') {
  // 用转义写控制字符，不能把字面 NUL 放进源码（Git 会把文件判成二进制）。
  let s = oneLine(title).replace(/[/\\:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  s = [...s].slice(0, 60).join('').replace(/^\.+|\.+$/g, '').trim();
  if (!s) s = `context-${String(urlKey).replace(/[^a-z0-9_-]/gi, '').slice(0, 12) || 'article'}`;
  return `${s}.md`;
}
