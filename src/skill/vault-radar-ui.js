// Vault Radar 侧栏共鸣条：克制、纸感、零视觉噪音的本地知识共鸣入口。
//
// 视觉语言与 `src/skill/theme.js` 完全一致：
// - 默认在无共鸣（0 篇命中）且未显式开启空态提示时完全隐藏，零打扰。
// - 命中时在侧栏顶部呈现紧凑可折叠的书签式共鸣条；展开查看最多 5 篇旧笔记摘录、
//   命中词胶囊、Obsidian 跳转链接（严格校验 obsidian:// 协议）及一键「对照这些旧笔记问 AI」。
// - 所有用户笔记内容（标题、摘录、词条、路径）全部使用安全 DOM API（textContent / createTextNode），
//   零 innerHTML 拼接，彻底免疫 XSS。

import { T } from './theme.js';
import { isEnglishLocale, pluralEn, t } from '../core/i18n.js';

function subst(template, subs) {
  let out = String(template ?? '');
  for (let i = 0; i < subs.length; i++) out = out.replaceAll(`$${i + 1}`, String(subs[i] ?? ''));
  return out;
}

function resolveEnglish(localeOverride) {
  if (localeOverride === 'en') return true;
  if (localeOverride === 'zh') return false;
  return isEnglishLocale();
}

function makeTr(isEn) {
  return (key, zhFallback, enFallback, ...subs) => {
    if (isEn) {
      const fromChrome = t(key, '', ...subs);
      return fromChrome || subst(enFallback, subs);
    }
    return t(key, zhFallback, ...subs);
  };
}

function isSafeObsidianUri(uri) {
  return typeof uri === 'string' && /^obsidian:\/\/open\?/i.test(uri.trim());
}

/**
 * 100% XSS-safe 片段高亮：用纯 TextNode 与 <mark class="vr-hl"> 构造摘录，绝不写 innerHTML。
 */
function appendHighlightedSnippet(container, snippet, matchedTerms, doc) {
  const text = String(snippet || '');
  if (!text) return;

  const cleanTerms = [...new Set(
    (Array.isArray(matchedTerms) ? matchedTerms : [])
      .map((term) => String(term || '').trim())
      .filter((term) => term.length >= 1),
  )]
    .sort((a, b) => b.length - a.length)
    .slice(0, 8);

  if (!cleanTerms.length) {
    container.appendChild(doc.createTextNode(text));
    return;
  }

  const escaped = cleanTerms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  let cursor = 0;
  let match;

  while ((match = re.exec(text)) !== null) {
    if (match.index > cursor) {
      container.appendChild(doc.createTextNode(text.slice(cursor, match.index)));
    }
    const mark = doc.createElement('mark');
    mark.className = 'vr-hl';
    mark.textContent = match[0];
    container.appendChild(mark);
    cursor = match.index + match[0].length;
    if (match[0].length === 0) {
      re.lastIndex++;
    }
  }

  if (cursor < text.length) {
    container.appendChild(doc.createTextNode(text.slice(cursor)));
  }
}

export const VAULT_RADAR_CSS = `
  .vr-wrap{margin:10px 0 4px;border:1px solid ${T.line};border-radius:10px;
           background:${T.paperRaised};color:${T.ink};font:12.5px/1.55 ${T.sans};
           overflow:hidden;transition:border-color .16s ${T.easeOut},background .16s ${T.easeOut}}
  .vr-wrap[hidden]{display:none!important}
  .vr-wrap:hover{border-color:${T.lineStrong}}

  .vr-head{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;
           padding:8px 11px;border-radius:0;background:transparent;color:${T.ink};text-align:left;
           font-size:12.5px;font-weight:560;letter-spacing:-.01em}
  .vr-head:hover{background:${T.hover}}
  .vr-head-left{display:flex;align-items:center;gap:7px;min-width:0;flex:1 1 auto}
  .vr-dot{width:7px;height:7px;border-radius:50%;flex:0 0 auto;background:${T.accent};
          box-shadow:0 0 0 3px ${T.accentWash}}
  .vr-badge{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${T.inkSoft}}
  .vr-chev{flex:0 0 auto;width:14px;height:14px;color:${T.quote};
           transition:transform .2s ${T.easeOut}}
  .vr-wrap.is-open .vr-chev{transform:rotate(90deg);color:${T.accent}}

  .vr-body{border-top:1px solid ${T.lineSoft};padding:6px 11px 10px;background:${T.paper}}
  .vr-body[hidden]{display:none!important}

  .vr-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
  .vr-item{padding:8px 0 8px 10px;border-bottom:1px solid ${T.lineSoft};position:relative}
  .vr-item::before{content:'';position:absolute;left:0;top:11px;bottom:10px;width:2px;
                   border-radius:2px;background:${T.accentSoft}}
  .vr-item:last-child{border-bottom:none;padding-bottom:4px}

  .vr-item-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:4px}
  .vr-note-title{font:600 13px/1.38 ${T.serif};color:${T.ink};margin:0;
                 overflow-wrap:anywhere;letter-spacing:-.01em}
  .vr-open{flex:0 0 auto;font:560 11px/1.2 ${T.mono};color:${T.accent};text-decoration:none;
           padding:2px 6px;border-radius:5px;background:${T.accentWash};white-space:nowrap;
           transition:background .15s ${T.easeOut},color .15s ${T.easeOut}}
  .vr-open:hover{background:${T.accentSoft};color:${T.accentHover}}
  .vr-open:focus-visible{outline:2px solid ${T.focusLine};outline-offset:2px}

  .vr-snippet{margin:0;font-size:12px;line-height:1.6;color:${T.quote};overflow-wrap:anywhere}
  .vr-hl{background:${T.accentWash};color:${T.ink};border-radius:3px;padding:0 2px;font-weight:560}

  .vr-terms{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
  .vr-pill{display:inline-block;padding:1px 6px;border-radius:999px;border:1px solid ${T.line};
           background:${T.sunk};color:${T.quote};font:520 10.5px/1.45 ${T.mono}}

  .vr-footer{margin-top:8px;padding-top:8px;border-top:1px solid ${T.lineSoft};
             display:flex;align-items:center;justify-content:flex-end}
  .vr-ask-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;
              width:100%;padding:7px 11px;border-radius:8px;border:1px solid ${T.accent};
              background:${T.accent};color:${T.onAccent};font:600 12.5px/1.35 ${T.sans};
              letter-spacing:-.01em;cursor:pointer;
              transition:background .15s ${T.easeOut},border-color .15s ${T.easeOut},transform .2s ${T.spring}}
  .vr-ask-btn:hover{background:${T.accentHover};border-color:${T.accentHover};color:${T.onAccent}}
  .vr-ask-btn:active{transform:scale(.975)}

  .vr-hint-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px}
  .vr-hint-text{font-size:12px;color:${T.quote};line-height:1.45}
  .vr-hint-btn{flex:0 0 auto;padding:4px 9px;border-radius:7px;border:1px solid ${T.line};
               background:${T.sunk};color:${T.inkSoft};font:580 11.5px/1.3 ${T.sans};cursor:pointer}
  .vr-hint-btn:hover{background:${T.sunkHover};border-color:${T.lineStrong};color:${T.ink}}
`;

function createChevronSvg(doc) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'vr-chev');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(ns, 'path');
  path.setAttribute('d', 'm9 5 7 7-7 7');
  svg.appendChild(path);
  return svg;
}

/**
 * 创建 Vault Radar 侧栏共鸣组件。
 */
export function createVaultRadarWidget({
  doc = globalThis.document,
  matches = [],
  expanded = false,
  configured = true,
  needsReauth = false,
  showEmptyHint = false,
  locale,
  onAskWithVault,
  onOpenNote,
  onConnectVault,
  onReauth,
  onToggle,
} = {}) {
  const state = {
    matches: Array.isArray(matches) ? matches.slice(0, 5) : [],
    expanded: Boolean(expanded),
    configured: Boolean(configured),
    needsReauth: Boolean(needsReauth),
    showEmptyHint: Boolean(showEmptyHint),
    locale,
  };

  const root = doc.createElement('section');
  root.className = 'vr-wrap';
  root.setAttribute('data-cf-vault-radar', 'true');

  const clearChildren = (el) => {
    while (el.firstChild) el.removeChild(el.firstChild);
  };

  const render = () => {
    clearChildren(root);
    const isEn = resolveEnglish(state.locale);
    const tr = makeTr(isEn);
    const topMatches = state.matches.slice(0, 5);

    // 1. 存在共鸣笔记：渲染可折叠书签条 + 最多 5 篇共鸣卡片 + AI 对比入口
    if (topMatches.length > 0) {
      root.hidden = false;
      root.classList.toggle('is-open', state.expanded);
      root.setAttribute('aria-label', tr('vr_region_aria', '本地笔记库共鸣', 'Vault Radar resonance'));

      const count = topMatches.length;
      const badgeText = isEn
        ? tr(
            pluralEn(count, 'vr_badge_one', 'vr_badge_other'),
            '与你笔记库中 $1 篇旧笔记共鸣',
            count === 1 ? 'Resonates with $1 note in your vault' : 'Resonates with $1 notes in your vault',
            count,
          )
        : tr('vr_badge_zh', '与你笔记库中 $1 篇旧笔记共鸣', 'Resonates with $1 notes in your vault', count);

      const headBtn = doc.createElement('button');
      headBtn.type = 'button';
      headBtn.className = 'vr-head';
      headBtn.setAttribute('aria-expanded', state.expanded ? 'true' : 'false');

      const headLeft = doc.createElement('span');
      headLeft.className = 'vr-head-left';

      const dot = doc.createElement('span');
      dot.className = 'vr-dot';
      dot.setAttribute('aria-hidden', 'true');

      const badge = doc.createElement('span');
      badge.className = 'vr-badge';
      badge.textContent = badgeText;

      headLeft.appendChild(dot);
      headLeft.appendChild(badge);
      headBtn.appendChild(headLeft);
      headBtn.appendChild(createChevronSvg(doc));

      const body = doc.createElement('div');
      body.className = 'vr-body';
      body.hidden = !state.expanded;

      const list = doc.createElement('ul');
      list.className = 'vr-list';

      for (const note of topMatches) {
        const li = doc.createElement('li');
        li.className = 'vr-item';

        const itemTop = doc.createElement('div');
        itemTop.className = 'vr-item-top';

        const titleEl = doc.createElement('p');
        titleEl.className = 'vr-note-title';
        titleEl.textContent = String(note?.title || note?.path || '');
        itemTop.appendChild(titleEl);

        if (isSafeObsidianUri(note?.obsidianUri)) {
          const link = doc.createElement('a');
          link.className = 'vr-open';
          link.href = note.obsidianUri.trim();
          link.rel = 'noopener noreferrer';
          link.textContent = tr('vr_open_obsidian', 'Obsidian ↗', 'Obsidian ↗');
          if (typeof onOpenNote === 'function') {
            link.addEventListener('click', (event) => {
              try { onOpenNote(note, event); } catch { /* ignore */ }
            });
          }
          itemTop.appendChild(link);
        }

        li.appendChild(itemTop);

        if (note?.snippet) {
          const snippetEl = doc.createElement('p');
          snippetEl.className = 'vr-snippet';
          appendHighlightedSnippet(snippetEl, note.snippet, note.matchedTerms, doc);
          li.appendChild(snippetEl);
        }

        const terms = Array.isArray(note?.matchedTerms) ? note.matchedTerms.filter(Boolean).slice(0, 4) : [];
        if (terms.length) {
          const pills = doc.createElement('div');
          pills.className = 'vr-terms';
          for (const term of terms) {
            const pill = doc.createElement('span');
            pill.className = 'vr-pill';
            pill.textContent = String(term);
            pills.appendChild(pill);
          }
          li.appendChild(pills);
        }

        list.appendChild(li);
      }

      body.appendChild(list);

      const footer = doc.createElement('div');
      footer.className = 'vr-footer';

      const askBtn = doc.createElement('button');
      askBtn.type = 'button';
      askBtn.className = 'vr-ask-btn';
      askBtn.textContent = tr('vr_ask_ai', '对照这些旧笔记问 AI', 'Ask AI with these notes');
      askBtn.addEventListener('click', () => {
        if (typeof onAskWithVault === 'function') {
          onAskWithVault(topMatches.map((m) => ({ ...m })));
        }
      });

      footer.appendChild(askBtn);
      body.appendChild(footer);

      headBtn.addEventListener('click', () => {
        state.expanded = !state.expanded;
        root.classList.toggle('is-open', state.expanded);
        headBtn.setAttribute('aria-expanded', state.expanded ? 'true' : 'false');
        body.hidden = !state.expanded;
        if (typeof onToggle === 'function') onToggle(state.expanded);
      });

      root.appendChild(headBtn);
      root.appendChild(body);
      return;
    }

    // 2. 已绑定但需重新授权：轻量单行提示
    if (state.configured && state.needsReauth) {
      root.hidden = false;
      root.classList.remove('is-open');
      const row = doc.createElement('div');
      row.className = 'vr-hint-row';

      const txt = doc.createElement('span');
      txt.className = 'vr-hint-text';
      txt.textContent = tr('vr_reauth_hint', '本地笔记库需要重新授权以恢复共鸣', 'Re-authorize your vault to restore note resonance');

      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'vr-hint-btn';
      btn.textContent = tr('vr_reauth_btn', '重新授权', 'Re-authorize');
      btn.addEventListener('click', () => { if (typeof onReauth === 'function') onReauth(); });

      row.appendChild(txt);
      row.appendChild(btn);
      root.appendChild(row);
      return;
    }

    // 3. 显式开启空态引导（未绑定 Vault 时）
    if (!state.configured && state.showEmptyHint) {
      root.hidden = false;
      root.classList.remove('is-open');
      const row = doc.createElement('div');
      row.className = 'vr-hint-row';

      const txt = doc.createElement('span');
      txt.className = 'vr-hint-text';
      txt.textContent = tr('vr_empty_hint', '绑定本地笔记库，阅读时自动浮现相关旧笔记', 'Connect a local vault to surface related past notes while reading');

      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'vr-hint-btn';
      btn.textContent = tr('vr_connect_btn', '选择笔记库', 'Connect vault');
      btn.addEventListener('click', () => { if (typeof onConnectVault === 'function') onConnectVault(); });

      row.appendChild(txt);
      row.appendChild(btn);
      root.appendChild(row);
      return;
    }

    // 4. 默认保持彻底静默（零视觉噪音）
    root.hidden = true;
    root.classList.remove('is-open');
  };

  const update = (next) => {
    if (Array.isArray(next)) {
      state.matches = next.slice(0, 5);
    } else if (next && typeof next === 'object') {
      if (Array.isArray(next.matches)) state.matches = next.matches.slice(0, 5);
      if (typeof next.expanded === 'boolean') state.expanded = next.expanded;
      if (typeof next.configured === 'boolean') state.configured = next.configured;
      if (typeof next.needsReauth === 'boolean') state.needsReauth = next.needsReauth;
      if (typeof next.showEmptyHint === 'boolean') state.showEmptyHint = next.showEmptyHint;
      if (next.locale !== undefined) state.locale = next.locale;
    }
    render();
  };

  const setExpanded = (value) => {
    state.expanded = Boolean(value);
    render();
  };

  const getState = () => ({
    ...state,
    matches: state.matches.map((m) => ({ ...m })),
  });

  const destroy = () => {
    clearChildren(root);
    root.remove();
  };

  render();

  return {
    el: root,
    update,
    setExpanded,
    getState,
    destroy,
  };
}
