// 阅读工作台：阅读记录 / 文章速览 / 我的笔记。
//
// 注：浏览器自带的侧栏属于 browser chrome，页面 JS 无法注入。
// 这里做的是页面内右侧停靠层，视觉上紧贴其左侧。
//
// 两种布局模式（可切换、记忆）：
//   push  —— 给 <html> 加 margin-right，把正文挤到左边，与面板完全不重叠。默认。
//   float —— 浮在正文之上。用于 push 会破坏布局的站点（见 setMode 注释）。
// 宽度可拖左缘调整，写入 localStorage。
//
// 阅读记录一律按「文档中的位置」排序，而不是创建时间 —— 读者的心理模型是
// 「从上往下读」，按时间排会让同一段的记录散落在列表各处，回看时对不上原文。

import { T, shadowHost, releaseThemeHost } from './theme.js';
import { EventScope } from './event-scope.js';
import { guarded, describeError } from './guard.js';
import { MARKS } from '../core/highlight.js';
import { Settings, SETTINGS_CSS } from './settings.js';
import { brandMark, icon } from './icons.js';
import { MARKDOWN_CSS, renderMarkdownInto } from './markdown-view.js';
import { RichComposer, RICH_COMPOSER_CSS } from './rich-composer.js';
import { RecordList, RECORD_CSS } from './record-list.js';
import { createVaultRadarWidget, VAULT_RADAR_CSS } from './vault-radar-ui.js';
import { summarizeArticleCounts, formatArticleCounts } from '../core/reading-records.js';
import { desktopDownloadUrl } from '../core/companion-info.js';
import { REVIEW_URL, GITHUB_REPO_URL } from '../core/review-prompt.js';
import { isEnglishLocale, t, tp } from '../core/i18n.js';

// tab 的顺序、内部键、显示名集中在这里 —— 此前散落在 HTML、select()、
// toggleSettings() 和四个 onclick 里，改一次顺序要同步改四处。
//
// UI navigation is independent of persisted event actions. No data migration.
const TABS = [
  { key: 'records', labelKey: 'panel_tab_records', label: '阅读记录', icon: 'comment' },
  { key: 'brief', labelKey: 'panel_tab_summary', label: '文章速览', icon: 'sparkle' },
  { key: 'note', labelKey: 'panel_tab_notes', label: '我的笔记', icon: 'note' },
];
const TAB_KEYS = TABS.map((t) => t.key);

import { browserStorage } from '../core/browser-storage.js';

const UI_KEY = 'contextflow:ui';
const GLOBAL_UI_KEY = 'contextflow:ui-global';
const MIN_W = 260;
const MAX_FRAC = 0.6;          // 最宽不超过视口 60%

const loadUI = () => {
  let local = {};
  let global = null;
  try { local = JSON.parse(browserStorage().getItem(UI_KEY) || '{}') || {}; } catch { local = {}; }
  try {
    const rawGlobal = browserStorage().getItem(GLOBAL_UI_KEY);
    if (rawGlobal != null) global = JSON.parse(rawGlobal) || {};
  } catch { global = null; }
  // 兼容旧数据：全局键尚未初始化时回退读取站点键中的历史计数/关闭态
  const g = global || {};
  const openCount = Number(global ? g.openCount : local.openCount) || 0;
  const connHintDismissed = !!(global ? g.connHintDismissed : local.connHintDismissed);
  const connHintDismissedIssue = String((global ? g.connHintDismissedIssue : local.connHintDismissedIssue) || '');
  const wasPaired = !!(global ? g.wasPaired : local.wasPaired);
  return {
    width: Number(local.width) || 360,
    mode: local.mode === 'float' ? 'float' : 'push',
    open: !!local.open,
    openCount,
    connHintDismissed,
    connHintDismissedIssue,
    wasPaired,
  };
};
const saveUI = (ui) => {
  try {
    browserStorage().setItem(UI_KEY, JSON.stringify({
      width: ui.width,
      mode: ui.mode,
      open: !!ui.open,
    }));
  } catch { /* 配额 */ }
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
      openCount: Number(ui.openCount) || 0,
      connHintDismissed: !!ui.connHintDismissed,
      connHintDismissedIssue: String(ui.connHintDismissedIssue || ''),
      wasPaired: !!ui.wasPaired,
    }));
  } catch { /* 配额 */ }
};
const appendTransition = (current, extra) => [
  ...String(current || '').split(',').map((x) => x.trim()).filter((x) => x && !x.startsWith('margin-right')),
  extra,
].join(', ');

const PANEL_CSS = `
  .wrap{position:fixed;top:0;right:0;height:100vh;container-type:inline-size;
        background-color:${T.paper};border-left:1px solid ${T.line};
        font:13.5px/1.62 ${T.sans};color:${T.ink};display:flex;flex-direction:column;overflow:hidden;
        transform:translateX(100%);visibility:hidden;pointer-events:none;
        transition:transform .26s ${T.easeOut},visibility 0s linear .26s;
        will-change:transform;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
  .wrap::before{content:'';position:absolute;z-index:3;top:0;left:18px;width:44px;height:2px;border-radius:0 0 2px 2px;background:${T.accent}}
  .wrap.open{transform:translateX(0);visibility:visible;pointer-events:auto;transition-delay:0s}
  .wrap.float{box-shadow:${T.shadowPanel}}

  /* 左缘像书页装订线；只有抓取时才变成强调色。 */
  .grab{position:absolute;left:0;top:0;bottom:0;width:8px;cursor:col-resize;
        z-index:4;background:transparent}
  .grab::after{content:'';position:absolute;left:2px;top:0;bottom:0;width:2px;
        background:transparent;transition:background .16s ${T.easeOut}}
  .grab:hover::after,.grab.on::after{background:${T.accent}}

  header{padding:17px 16px 0;flex:0 0 auto;background:${T.paper}}
  .title{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .brand{display:flex;align-items:center;gap:9px;min-width:0;color:${T.ink}}
  .brand-seal{width:32px;height:32px;display:grid;place-items:center;flex:0 0 auto;
        border:1px solid ${T.line};border-radius:8px;background:${T.paperRaised};
        box-shadow:inset 0 1px 0 ${T.specular},0 1px 2px rgba(20,20,19,.05)}
  .brand-seal .mk{width:19px;height:19px}
  .brand-copy{display:flex;min-width:0;flex-direction:column;gap:2px}
  .brand-name{font-size:14.5px;line-height:1.15;font-weight:680;letter-spacing:-.025em;white-space:nowrap}
  .brand-name em{font-style:normal;color:${T.accent}}
  .brand-sub{font:600 10px/1.2 ${T.mono};letter-spacing:.11em;color:${T.quote};white-space:nowrap}
  .title .r{gap:2px;flex:0 0 auto}
  .title .icon-action{width:30px;height:30px;padding:0;border-radius:8px;display:grid;place-items:center;color:${T.quote}}
  .title .icon-action .ico{width:15px;height:15px}
  .title .icon-action > span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .title .icon-action[hidden]{display:none}
  .title.has-update .update-action{color:${T.accent};background:${T.accentWash};border:1px solid ${T.accentSoft}}

  .tabs{display:flex;align-items:stretch;gap:0;margin:16px -16px 0;padding:0 10px;
        border-bottom:1px solid ${T.lineSoft};overflow-x:auto;scrollbar-width:none}
  .tabs::-webkit-scrollbar{display:none}
  .tab{flex:1 1 0;min-width:52px;display:flex;align-items:center;justify-content:center;gap:5px;
       height:40px;padding:0 5px;border-radius:0;color:${T.quote};font-size:12.5px;font-weight:520;letter-spacing:-.01em;
       position:relative;background:none;white-space:nowrap}
  .tab::after{content:'';position:absolute;left:10px;right:10px;bottom:-1px;height:2px;border-radius:2px;
       background:${T.accent};transform:scaleX(0);opacity:0;
       transition:transform .28s ${T.spring},opacity .16s ${T.easeOut}}
  .tab .ico{width:14.5px;height:14.5px;transition:color .16s ${T.easeOut},transform .26s ${T.spring}}
  .tab:hover{color:${T.ink};background:transparent}
  .tab[aria-selected=true]{color:${T.ink};font-weight:640}
  .tab[aria-selected=true] .ico{color:${T.accent};transform:scale(1.06)}
  .tab[aria-selected=true]::after{transform:scaleX(1);opacity:1}
  .badge{display:inline-grid;place-items:center;min-width:0;height:17px;margin-left:1px;
         color:${T.quote};font:600 11px/17px ${T.mono};font-variant-numeric:tabular-nums;text-align:center;position:relative}
  .badge:empty{display:none}
  .badge.has-content{display:inline-grid;width:6px;min-width:6px;height:6px;border-radius:50%;background:${T.accent}}
  .badge.busy{padding-right:9px}
  .badge.busy::after{content:'';position:absolute;right:0;width:5px;height:5px;border-radius:50%;
        background:${T.accent};animation:cfpulse 1.1s ease-in-out infinite}

  .body{flex:1 1 auto;overflow-y:auto;overflow-x:hidden;padding:0 18px 28px;scrollbar-gutter:stable}
  .pane{display:none}.pane.on{display:block;animation:cfenter .24s ${T.easeOut}}
  @keyframes cfenter{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}

  /* 条目是阅读边栏，不是卡片：编号、细标尺、引文和自己的话构成层级。 */
  .item{--rail:${T.lineStrong};position:relative;padding:19px 0 18px 16px;border-bottom:1px solid ${T.lineSoft};
        transition:background .18s ${T.easeOut}}
  .item::before{content:'';position:absolute;left:0;top:22px;bottom:20px;width:2px;border-radius:2px;background:var(--rail);
        transition:background .18s ${T.easeOut}}
  .item:last-child{border-bottom:none}
  .item.comment{--rail:var(--mark,${T.accent})}
  .item.k-explain{--rail:${T.accent}}
  .item.k-translate{--rail:${T.blue}}
  .item-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;
        color:${T.quote};font-size:12px;font-weight:680;letter-spacing:.065em}
  .item-head.loc{cursor:pointer}.item-head.loc:hover{color:${T.inkSoft}}
  .item-head .kind{color:${T.inkSoft}}
  .item-head .seq{font-variant-numeric:tabular-nums;letter-spacing:.04em}
  .item-head .orphan{color:${T.bad};letter-spacing:0;font-weight:600}
  .src{font:italic 14px/1.72 ${T.serif};color:${T.quote};cursor:pointer;
       display:block;transition:color .14s ease;overflow-wrap:anywhere}
  .src::before{content:'“';color:${T.lineStrong};font-size:20px;line-height:0;margin-right:3px;vertical-align:-2px}
  .src:hover{color:${T.inkSoft}}
  .cmt{margin-top:9px}.cmt .rc-figure{max-width:100%}.cmt .rc-media img{max-height:220px}
  .tools{display:flex;justify-content:flex-end;align-items:center;gap:2px;margin-top:7px;
         opacity:.58;transition:opacity .14s ease}
  .item:hover .tools,.item:focus-within .tools{opacity:1}
  .tools button{font-size:12px;padding:3px 7px}
  .tools .ico{width:14px;height:14px}

  .empty{min-height:min(52vh,430px);display:grid;place-content:center;justify-items:center;
        color:${T.quote};padding:36px 10px;text-align:center;line-height:1.72}
  .empty .empty-icon{width:42px;height:42px;display:grid;place-items:center;margin-bottom:15px;
        border:1px solid ${T.line};border-radius:50%;color:${T.accent};background:${T.paperRaised}}
  .empty .empty-icon .ico{width:19px;height:19px}
  .empty strong{font:600 15px/1.45 ${T.serif};color:${T.inkSoft}}
  .empty span{max-width:230px;margin-top:5px;font-size:12.5px}

  /* 查询标记沿用正文里的线型，原文与记录能一眼配对。 */
  .src.lk{text-decoration-line:underline;text-decoration-thickness:1px;text-underline-offset:5px}
${Object.entries(MARKS).map(([k, m]) => `  .item.k-${k} .src.lk{text-decoration-style:${m.line};text-decoration-color:${m.color}}
  :host([data-theme=dark]) .item.k-${k} .src.lk{text-decoration-color:${m.darkColor || m.color}}`).join("\n")}
  .src.off{cursor:default;opacity:.72;text-decoration-style:solid!important;text-decoration-color:${T.lineSoft}!important}
  .src.off:hover{color:${T.quote}}
  .item.hit{background:${T.accentWash};box-shadow:12px 0 0 ${T.accentWash},-8px 0 0 ${T.accentWash}}
  .item.editing{background:${T.accentWash};box-shadow:12px 0 0 ${T.accentWash},-8px 0 0 ${T.accentWash}}
  .item.editing::before{background:${T.accent}}
  .item-head .edit-state{display:inline-flex;align-items:center;gap:4px;color:${T.accent};letter-spacing:0;font-weight:650}
  .item-head .edit-state .ico{width:13px;height:13px}
  .q2{display:flex;align-items:flex-start;gap:7px;margin-top:10px;font-size:13px;font-weight:650;color:${T.accent}}
  .q2 .ico{width:15px;height:15px;margin-top:2px}
  .st{margin-top:9px;font-size:12.5px;display:flex;align-items:center;gap:7px}
  .st.run{color:${T.quote}}.st.err{color:${T.bad}}
  .st .ico{width:15px;height:15px}.st .dot2{width:6px;height:6px;border-radius:50%;background:${T.accent};flex:0 0 auto;animation:cfpulse 1.1s ease-in-out infinite}
  @keyframes cfpulse{0%,100%{opacity:.28;transform:scale(.82)}50%{opacity:1;transform:scale(1)}}
  .st button{border:1px solid ${T.line};background:transparent;padding:3px 8px;font-size:12px}
  .st button:hover{background:${T.hover}}
  .item.pend .src.lk{text-decoration-style:dotted;text-decoration-color:${T.line}}
  .ans{margin-top:10px}
  .supplement{margin-top:13px;padding-top:10px;border-top:1px dashed ${T.line}}
  .supplement-label{margin-bottom:5px;color:${T.quote};font-size:11.5px;font-weight:680;letter-spacing:.06em}
  .tools .muted{margin-right:auto;font-variant-numeric:tabular-nums}

  /* 速览像编辑批注，不另铺一张卡片。 */
  .brief{position:relative;margin:20px 0 24px;padding:16px 0 18px 16px;border-top:1px solid ${T.line};border-bottom:1px solid ${T.line};
         font:13.5px/1.72 ${T.sans};color:${T.ink};white-space:pre-wrap;overflow-wrap:anywhere}
  .brief::before{content:'';position:absolute;left:0;top:18px;bottom:18px;width:2px;background:${T.accent}}
  .brief:empty{display:none}
  .brief .hd2{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;
              font-size:12px;font-weight:700;letter-spacing:.065em;color:${T.inkSoft}}
  .brief .brief-label{display:inline-flex;align-items:center;gap:6px}
  .brief .brief-label .ico{width:14px;height:14px;color:${T.accent}}
  .brief .hd2 button{font-size:12px;padding:3px 6px;letter-spacing:0}
  .brief .ft{margin-top:9px;font-size:12px;color:${T.quote};font-variant-numeric:tabular-nums}
  .brief.run .txt{color:${T.quote};display:flex;align-items:baseline;gap:7px}
  .brief.run .dot2{width:6px;height:6px;border-radius:50%;background:${T.accent};flex:0 0 auto;position:relative;top:-1px;animation:cfpulse 1.1s ease-in-out infinite}
  .brief.err::before{background:${T.bad}}.brief.err .txt{color:${T.bad}}
  .stream-preview{margin-top:12px;white-space:pre-wrap;overflow-wrap:anywhere;color:${T.inkSoft};font:13.5px/1.72 ${T.sans}}

  .note-head{display:flex;align-items:center;justify-content:space-between;margin:20px 0 10px;
        color:${T.quote};font-size:12px;font-weight:680;letter-spacing:.065em}
  .note-head strong{color:${T.inkSoft};font:inherit}.note-head span:last-child{font-weight:500;letter-spacing:0}
  .note{width:100%;min-height:240px;border:none;border-left:2px solid ${T.line};
        background-color:transparent;
        background-image:repeating-linear-gradient(to bottom,transparent 0,transparent 29px,${T.lineSoft} 29px,${T.lineSoft} 30px);
        padding:3px 12px 12px;font:13.5px/30px ${T.sans};color:${T.ink};outline:none}
  .note:focus-within{border-left-color:${T.accent};box-shadow:none}
  .note .rc-text{line-height:30px;background-image:none}.note .rc-media img{max-height:360px}

  footer{position:relative;flex:0 0 auto;padding:10px 16px 11px;border-top:1px solid ${T.line};background:${T.paper};font-variant-numeric:tabular-nums}
  .item-head.loc:focus-visible,.src[role=button]:focus-visible{outline:2px solid ${T.focusLine};outline-offset:3px;border-radius:3px}
  .wrap.settings-mode > footer{display:none}
  .wrap.settings-mode .connection-note{display:none!important}
  .wrap.settings-mode .review-bar{display:none!important}
  .review-bar{
    flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:6px 8px;flex-wrap:wrap;
    padding:7px 14px;border-top:1px solid ${T.lineSoft};background:${T.paperRaised};
    color:${T.quote};font-size:11.5px;line-height:1.35;
  }
  .review-bar[hidden]{display:none}
  .review-bar .review-actions,.review-bar .review-dismiss-group{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
  .review-bar .review-primary{
    display:inline-flex;align-items:center;padding:3px 8px;border:1px solid ${T.accentSoft};border-radius:6px;
    background:${T.accentWash};color:${T.accent};text-decoration:none;font-size:11.5px;font-weight:600;white-space:nowrap;
  }
  .review-bar .review-primary:hover{background:${T.accentSoft}}
  .review-bar .review-secondary{
    display:inline-flex;align-items:center;padding:3px 7px;border:1px solid ${T.line};border-radius:6px;
    background:${T.paper};color:${T.inkSoft};text-decoration:none;font-size:11.5px;font-weight:540;white-space:nowrap;
  }
  .review-bar .review-secondary:hover{border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
  .review-bar .review-link{
    padding:2px 4px;border:0;background:transparent;color:${T.quote};font-size:11px;white-space:nowrap;border-radius:4px;
  }
  .review-bar .review-link:hover{color:${T.ink};background:${T.hover}}
  .wrap.overlay-open .has-tip .tip,.wrap.overlay-open .stat-tip,
  .wrap:has(.sync-popover:not([hidden])) .has-tip .tip,.wrap:has(.sync-popover:not([hidden])) .stat-tip{
    opacity:0!important;visibility:hidden!important;pointer-events:none!important
  }
  footer .r{justify-content:space-between;gap:6px;flex-wrap:wrap;row-gap:4px}
  .foot-status{display:inline-flex;align-items:center;gap:4px;min-width:0;flex-wrap:wrap}
  .foot-connect{padding:2px 4px;font-size:12px;font-weight:600;color:${T.accent};white-space:nowrap;border-radius:5px}
  .foot-connect:hover{background:${T.accentWash};color:${T.accentHover}}
  .foot-connect[hidden]{display:none}
  #sync{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-size:12.5px;color:${T.inkSoft}}
  #sync .ico{width:14px;height:14px;color:${T.accent}}
  .anchor-stat{position:relative;min-width:0;padding:4px 5px;margin-left:-5px;font-size:12px}
  .stat-main{display:flex;align-items:center;gap:6px;min-width:0;color:${T.quote};white-space:nowrap}
  .stat-main .led{position:relative;width:6.5px;height:6.5px;border-radius:50%;background:${T.quote};flex:0 0 auto}
  .stat-main .led.online{background:${T.ok};box-shadow:0 0 0 2.5px ${T.okSoft}}
  .stat-main .led.online::after{content:'';position:absolute;inset:-3px;border-radius:50%;border:1.5px solid ${T.ok};opacity:0;animation:cf-led-sonar 2.6s ${T.easeOut} infinite}
  @keyframes cf-led-sonar{0%{transform:scale(.75);opacity:.65}70%{transform:scale(2.1);opacity:0}100%{transform:scale(2.1);opacity:0}}
  .connection-note{position:relative;flex:0 0 auto;margin:0 16px 12px;padding:11px 32px 11px 13px;border:1px solid ${T.line};border-radius:10px;font-size:12px;color:${T.quote};background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular}}
  .connection-note[hidden]{display:none}.connection-note strong{display:block;color:${T.inkSoft};font-size:12px}.connection-note p{margin:3px 0 7px;line-height:1.55}
  .connection-dismiss{position:absolute;top:6px;right:6px;width:24px;height:24px;min-width:24px;min-height:24px;padding:0;display:grid;place-items:center;border-radius:6px;color:${T.quote};font-size:14px;line-height:1}
  .connection-dismiss:hover{background:${T.hover};color:${T.ink}}
  .connection-actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
  .connection-note button:not(.connection-dismiss){font-size:12px;color:${T.accent};padding:3px 0;font-weight:600}
  .connection-note button.secondary-link{color:${T.quote};font-weight:500}
  .connection-note button.secondary-link:hover{color:${T.inkSoft}}
  .sync-popover{
    position:absolute;right:12px;bottom:calc(100% + 8px);z-index:20;width:260px;max-width:calc(100% - 24px);
    padding:12px 13px;border:1px solid ${T.line};border-radius:12px;
    background:${T.paperRaised};box-shadow:${T.shadowFloat};
    font:12px/1.55 ${T.sans};color:${T.inkSoft};
  }
  .sync-popover[hidden]{display:none}
  .sync-popover strong{display:block;font-size:12.5px;font-weight:640;color:${T.ink};margin-bottom:3px}
  .sync-popover p{margin:0 0 10px;color:${T.quote};font-size:12px}
  .sync-popover-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
  .sync-popover .primary{padding:5px 10px;min-height:30px;border:1px solid ${T.accent};border-radius:8px;background:${T.accent};color:${T.onAccent};font-size:12px;font-weight:600}
  .sync-popover .primary:hover{background:${T.accentHover};border-color:${T.accentHover};color:${T.onAccent}}
  .sync-popover .secondary{padding:5px 9px;min-height:30px;border:1px solid ${T.line};border-radius:8px;background:${T.paper};color:${T.inkSoft};font-size:12px;font-weight:540}
  .sync-popover .secondary:hover{border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
  .cf-toast{
    position:fixed;z-index:25;right:16px;bottom:64px;
    display:flex;align-items:center;justify-content:space-between;gap:10px;
    max-width:min(328px,calc(100vw - 32px));padding:9px 12px;
    border:1px solid ${T.line};border-radius:var(--cf-radius-control);
    background:${T.paperRaised};color:${T.ink};box-shadow:${T.shadowControl};
    font:12.5px/1.48 ${T.sans};pointer-events:auto;
    animation:cf-toast-in .2s ${T.easeOut};
  }
  .revisit-banner{
    position:fixed;z-index:24;top:101px;right:40px;
    display:inline-flex;align-items:center;gap:8px;max-width:min(420px,calc(100vw - 56px));
    padding:7px 10px 7px 12px;border:1px solid ${T.line};border-radius:999px;
    background:${T.glassRaised};backdrop-filter:blur(16px) saturate(160%);-webkit-backdrop-filter:blur(16px) saturate(160%);
    color:${T.inkSoft};box-shadow:${T.shadowControl};
    font:12px/1.35 ${T.sans};pointer-events:auto;
    animation:cf-toast-in .22s ${T.easeOut};
  }
  .revisit-banner[hidden]{display:none}
  .revisit-copy{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .revisit-go{padding:3px 9px;border-radius:999px;border:1px solid ${T.accentSoft};background:${T.accentWash};color:${T.accent};font-size:11.5px;font-weight:620;white-space:nowrap}
  .revisit-go:hover{background:${T.accentSoft}}
  .revisit-close{width:20px;height:20px;padding:0;display:grid;place-items:center;border-radius:50%;color:${T.quote};font-size:13px;line-height:1}
  .revisit-close:hover{background:${T.hover};color:${T.ink}}
  .cf-toast[hidden]{display:none}
  .cf-toast.bad{border-color:${T.bad};background:${T.badSoft};color:${T.bad}}
  .cf-toast-text{min-width:0;overflow-wrap:anywhere}
  .cf-toast-actions{display:inline-flex;align-items:center;gap:4px;flex:none}
  .cf-toast-act{padding:3px 7px;border-radius:6px;font-size:12px;font-weight:620;color:${T.accent};white-space:nowrap}
  .cf-toast-act:hover{background:${T.accentWash}}
  .cf-toast.bad .cf-toast-act{color:${T.bad}}
  .cf-toast-close{width:22px;height:22px;padding:0;display:grid;place-items:center;border-radius:5px;color:${T.quote};font-size:13px}
  .cf-toast-close:hover{background:${T.hover};color:${T.ink}}
  @keyframes cf-toast-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  @keyframes cf-gn-bump{0%{transform:scale(1)}45%{transform:scale(1.22)}100%{transform:scale(1)}}
  .panel-toggle #gn.bump{animation:cf-gn-bump .36s ${T.spring}}
  .syncmsg .reload-page{margin-left:8px;padding:2px 7px;border:1px solid ${T.line};border-radius:5px;background:${T.paperRaised};color:${T.accent};font-size:11.5px;cursor:pointer}
  .stat-main .warn{color:${T.bad}}
  .stat-tip{position:absolute;left:0;bottom:calc(100% + 10px);z-index:4;width:max-content;max-width:290px;
        padding:10px 11px;border:1px solid ${T.line};border-radius:7px;background:${T.paperRaised};
        color:${T.inkSoft};box-shadow:${T.shadowControl};font:12.5px/1.58 ${T.sans};text-align:left;
        white-space:normal;opacity:0;visibility:hidden;transform:translateY(3px);pointer-events:none;
        transition:opacity .14s ease,transform .14s ease,visibility .14s ease}
  .stat-tip::after{content:'';position:absolute;left:14px;top:100%;width:7px;height:7px;background:${T.paperRaised};border-right:1px solid ${T.line};border-bottom:1px solid ${T.line};transform:translateY(-4px) rotate(45deg)}
  .anchor-stat:hover .stat-tip,.anchor-stat:focus-visible .stat-tip{opacity:1;visibility:visible;transform:translateY(0)}
  .syncmsg{display:none;margin-top:7px;font-size:12px;line-height:1.55;overflow-wrap:anywhere}
  .syncmsg.on{display:block}.syncmsg.bad{color:${T.bad}}.syncmsg.ok{color:${T.quote}}
  .syncmsg .hint{color:${T.quote};display:block;margin-top:2px}

  /* 展开与收起共用同一个固定按钮。手势过程中不替换命中目标，避免 pointerdown
     收起后新出现的展开按钮接到同一次手势，造成面板闪一下又展开。 */
  .panel-toggle{position:fixed;z-index:5;top:96px;right:0;width:32px;height:46px;padding:0;display:grid;place-items:center;
        color:${T.inkSoft};border:1px solid ${T.line};border-right:none;border-radius:10px 0 0 10px;
        background:${T.glassRaised};backdrop-filter:blur(16px) saturate(150%);-webkit-backdrop-filter:blur(16px) saturate(150%);
        box-shadow:inset 0 1px 0 ${T.specular},${T.shadowControl};
        transition:left .26s ${T.easeOut},background .16s ${T.easeOut},color .16s ${T.easeOut},width .24s ${T.spring}}
  .panel-toggle::before{content:'';position:absolute;left:0;top:11px;bottom:11px;width:2px;border-radius:2px;background:${T.accent}}
  .panel-toggle .ico{width:15px;height:15px;transition:transform .26s ${T.spring}}
  .panel-toggle:hover{color:${T.accent};background:${T.paperRaised}}
  .panel-toggle:hover .ico{transform:translateX(-1px)}
  .panel-toggle.open:hover .ico{transform:translateX(1px)}
  .panel-toggle:active{transform:none}.panel-toggle:focus-visible{outline:2px solid ${T.focusLine};outline-offset:2px}
  .panel-toggle .toggle-close{display:none}.panel-toggle.open .toggle-open{display:none}.panel-toggle.open .toggle-close{display:block}
  .panel-toggle #gn{position:absolute;left:-6px;top:-6px;display:grid;place-items:center;min-width:16px;height:16px;padding:0 4px;
        border:1px solid ${T.line};border-radius:999px;background:${T.paperRaised};color:${T.accent};
        box-shadow:0 2px 6px rgba(20,20,19,.12);font:650 9.5px/1 ${T.mono};font-variant-numeric:tabular-nums}
  .panel-toggle #gn:empty,.panel-toggle.open #gn{display:none}

  .foot-actions{display:flex;align-items:center;gap:1px;margin-left:auto;flex-shrink:0}
  .foot-actions button{position:relative;display:inline-flex;align-items:center;gap:4px;padding:5px 5px;white-space:nowrap;color:${T.quote};font-size:11.5px}
  .foot-actions button:hover{color:${T.ink};background:${T.hover}}.foot-actions .ico{width:14px;height:14px}.foot-actions #sync .ico{color:${T.accent}}
  .has-tip .tip{position:absolute;right:0;bottom:calc(100% + 9px);z-index:8;width:230px;padding:9px 10px;border:1px solid ${T.line};border-radius:7px;
        background:${T.paperRaised};color:${T.inkSoft};box-shadow:${T.shadowControl};font:12px/1.55 ${T.sans};text-align:left;white-space:normal;
        opacity:0;visibility:hidden;pointer-events:none;transform:translateY(3px);transition:opacity .14s ease,transform .14s ease,visibility .14s ease}
  .has-tip .tip::after{content:'';position:absolute;right:13px;top:100%;width:7px;height:7px;background:${T.paperRaised};border-right:1px solid ${T.line};border-bottom:1px solid ${T.line};transform:translateY(-4px) rotate(45deg)}
  .has-tip:hover .tip,.has-tip:focus-visible .tip{opacity:1;visibility:visible;transform:none}

  @container (max-width:320px){
    header{padding-left:13px;padding-right:13px}.tabs{margin-left:-13px;margin-right:-13px}
    .brand-sub{display:none}.brand-seal{width:29px;height:29px}.brand-seal .mk{width:17px;height:17px}
    .title .r{gap:0}.brand{gap:6px}.brand-seal{width:24px;height:24px}.brand-name{font-size:13px}
    .title .icon-action{width:28px;height:28px}.body{padding-left:14px;padding-right:14px}.record-controls{margin:0 -14px;padding-left:14px;padding-right:14px}
    .title:has(.update-action:not([hidden])) .brand-seal{display:none}
    footer{padding-left:13px;padding-right:13px}.tab{gap:4px;padding-left:3px;padding-right:3px;font-size:12px}
    .foot-actions .label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.foot-actions button{width:28px;height:28px;justify-content:center;padding:0}
  }
  @media (hover:none){.tools{opacity:1}}
  .grab:focus-visible{outline:2px solid ${T.accent};outline-offset:-2px;background:${T.accentWash}}
  @media(prefers-reduced-motion:reduce){.wrap,.panel-toggle,.grab::after,.cf-toast,.panel-toggle #gn.bump{transition:none!important;animation:none!important}}
  @media(forced-colors:active){.wrap,.panel-toggle{border:1px solid CanvasText}.grab:focus-visible{outline:2px solid Highlight}.grab::after{background:CanvasText}}
${SETTINGS_CSS}
${MARKDOWN_CSS}
${RICH_COMPOSER_CSS}
${RECORD_CSS}
${VAULT_RADAR_CSS}
  #p-records{margin:0 -18px;padding:0 18px}
  #p-records .source-group{min-width:0}
  @container (max-width:320px){
    #p-records{margin:0 -14px;padding:0 14px}
    #p-records .record-controls{margin:0 -14px;padding-left:14px;padding-right:14px}
  }
`;

/**
 * 把服务端的错误翻成"下一步该做什么"（面向桌面端用户去掉终端/开发者术语）。
 */
export function hintFor(msg, { legacy = false } = {}) {
  const m = String(msg || '');
  if (/无此路由/.test(m)) {
    return legacy
      ? '本地服务还是旧版本，重启它：npm run server'
      : t('cf_hint_outdated_desktop', '桌面端版本较旧，请从官网下载更新（数据会保留）');
  }
  if (/未配置/.test(m)) return t('cf_hint_unconfigured', '点上方「配置」补上目标目录或凭据');
  if (/连不上思源|SIYUAN_DOWN|思源没开/.test(m)) return t('cf_hint_siyuan_down', '思源笔记没有打开，启动后再试');
  if (/token 无效/.test(m)) return t('cf_hint_siyuan_token', '在「配置」里重新核对思源笔记 API token');
  if (/越出根目录/.test(m)) return t('cf_hint_path_escape', '「配置」里的子目录不能包含 ../，请修改后重试');
  if (/Failed to fetch|NetworkError|服务不可达/.test(m)) {
    return legacy
      ? '本地服务没在跑：npm run server'
      : t('cf_hint_desktop_unreachable', '桌面端没有响应。请打开 ContextFlow 桌面端后重试');
  }
  return '';
}

export class Panel {
  /** @param {object} h 回调集合，见 main.js handlers() */
  constructor(h) {
    this.h = h;
    this.events = new EventScope(); this.layoutRoot = document.documentElement;
    this.lookupPreviews = new Map();
    this.ui = loadUI();
    // 打开工作台只回看，不自动调用 AI。
    this.tab = 'records';
    this.open = false;
    this.rootMarginBefore = null;
    this.rootTransitionBefore = null;
    this.adjustedEls = new Map();
    this.aiNudgeActive = false;

    const sh = shadowHost('panel', PANEL_CSS);
    sh.innerHTML += `
      <button class="panel-toggle" id="panelToggle" type="button" title="${t('panel_toggle_open', '展开 ContextFlow')}" aria-label="${t('panel_toggle_open', '展开 ContextFlow')}" aria-controls="wrap" aria-expanded="false">
        <span class="toggle-open" aria-hidden="true">${icon('chevron-left')}</span>
        <span class="toggle-close" aria-hidden="true">${icon('chevron-right')}</span><span id="gn"></span>
      </button>
      <div class="revisit-banner" id="revisitBanner" role="status" aria-live="polite" hidden>
        <span class="revisit-copy" id="revisitCopy"></span>
        <button type="button" class="revisit-go" id="revisitGo">${t('cf_revisit_jump', '回到上次位置')}</button>
        <button type="button" class="revisit-close" id="revisitClose" aria-label="${t('cf_dismiss_hint', '关闭提示')}" title="${t('cf_dismiss_hint', '关闭提示')}">×</button>
      </div>
      <div class="cf-toast" id="toast" role="status" aria-live="polite" aria-atomic="true" hidden></div>
      <div class="wrap" id="wrap">
        <div class="grab" id="grab" role="separator" aria-orientation="vertical" tabindex="0" aria-label="${t('cf_grab_aria', '调整侧栏宽度')}" title="${t('cf_grab_title', '拖动或按左右方向键调整宽度；Home 最窄，End 最宽，Enter 复位')}"></div>
        <header>
          <div class="title">
            <span class="brand">
              <span class="brand-seal">${brandMark()}</span>
              <span class="brand-copy"><span class="brand-name">Context<em>Flow</em></span><span class="brand-sub" id="brandSub"></span></span>
            </span>
            <span class="r">
              <button class="icon-action update-action" id="update" type="button" title="${t('opt_updates_title', '应用更新')}" aria-label="${t('opt_updates_title', '应用更新')}" hidden>${icon('update')}</button>
              <button class="icon-action" id="library" type="button" title="${t('cf_library_tip', '跨文章搜索、回顾与备份')}" aria-label="${t('panel_tab_library', '我的阅读库')}" hidden>${icon('folder')}<span>${t('panel_tab_library', '我的阅读库')}</span></button>
              <button class="icon-action" id="cfg" title="${t('cf_cfg_tip', '配置翻译、解释与笔记同步')}" aria-label="${t('panel_settings', '配置')}">${icon('settings')}<span>${t('panel_settings', '配置')}</span></button>
              <button class="icon-action" id="mode" title="${t('cf_mode_tip', '切换面板布局')}" aria-label="${t('cf_mode_tip', '切换面板布局')}"></button>
            </span>
          </div>
          <div class="tabs" role="tablist">
            ${TABS.map((tab) => `<button class="tab" id="t-${tab.key}" role="tab" aria-controls="p-${tab.key}">${icon(tab.icon)}`
              + `<span>${t(tab.labelKey, tab.label)}</span><span class="badge" id="b-${tab.key}"></span></button>`).join('')}
          </div>
        </header>
        <aside class="connection-note" id="connectionNote" hidden><button id="dismissConnectionNote" class="connection-dismiss" type="button" aria-label="${t('cf_dismiss_hint', '关闭提示')}" title="${t('cf_dismiss_hint', '关闭提示')}">×</button><strong>${t('panel_conn_ready', '批注与导出可直接使用')}</strong><p id="connectionHint"></p><div class="connection-actions"><button id="connectService" type="button">${t('cf_connect_desktop', '连接桌面端')}</button><button id="openConnectHelp" class="secondary-link" type="button" hidden>${t('cf_connect_help', '下载桌面端与指南 ↗')}</button></div></aside>
        <div class="body">
          ${TABS.map((tab) => `<div class="pane" id="p-${tab.key}" role="tabpanel" aria-labelledby="t-${tab.key}">${tab.key === 'note'
            ? `<div class="note-head"><strong>${t('panel_note_heading', '你的理解，而非 AI 的回答')}</strong><span>${t('panel_autosave', '自动保存')}</span></div>`
              + '<div class="note" id="note"></div>'
            : tab.key === 'brief' ? '<div class="brief" id="brief"></div>' : ''}</div>`).join('')}
          <div class="set" id="p-set"></div>
        </div>
        <div class="undo-notice" id="undoNotice" hidden><span role="status" aria-live="polite">${t('panel_undo_deleted', '记录已删除')}</span><button type="button" id="undoDelete">${t('panel_undo_btn', '撤销删除')}</button></div>
        <aside class="review-bar" id="reviewBar" role="status" aria-label="${t('review_aria', 'Chrome 商店评价邀请')}" hidden>
          <span class="review-actions">
            <a class="review-primary" id="reviewGo" href="${REVIEW_URL}" target="_blank" rel="noopener noreferrer">${t('cf_sidebar_review_cta', '去 Chrome 商店留评价 ↗')}</a>
            <a class="review-secondary" id="reviewStar" href="${GITHUB_REPO_URL}" target="_blank" rel="noopener noreferrer">${t('review_github_star', 'GitHub Star ↗')}</a>
          </span>
          <span class="review-dismiss-group">
            <button type="button" class="review-link" id="reviewSnooze">${t('review_snooze', '14 天后再提醒')}</button>
            <button type="button" class="review-link" id="reviewDismiss">${t('review_dismiss', '不再提示')}</button>
          </span>
        </aside>
        <footer>
          <div class="sync-popover" id="syncPopover" role="dialog" aria-label="${t('cf_sync_need_desktop', '同步到笔记库需要桌面端')}" hidden>
            <strong>${t('cf_sync_need_desktop', '同步到笔记库需要桌面端')}</strong>
            <p>${t('cf_sync_need_desktop_desc', '桌面端可持续更新同一篇 Obsidian、思源笔记或本地 Markdown 文档。')}</p>
            <div class="sync-popover-actions">
              <button id="syncPopConnect" class="primary" type="button">${t('cf_connect_desktop', '连接桌面端')}</button>
              <button id="syncPopDownload" class="secondary" type="button">${t('cf_fallback_download_md', '改为下载 Markdown')}</button>
            </div>
          </div>
          <div class="r">
            <span class="foot-status">
              <button class="anchor-stat" id="stat" type="button" aria-describedby="stat-tip"></button>
              <button class="foot-connect" id="footConnect" type="button" hidden>${t('cf_connect_desktop', '连接桌面端')}</button>
            </span>
            <span class="foot-actions">
              <button id="copyMd" class="has-tip" type="button" aria-label="${t('btn_copy_md_aria', '复制 Markdown')}" aria-describedby="copy-tip">${icon('copy')}<span class="label">${t('btn_copy_md', '复制')}</span><span class="tip" id="copy-tip" role="tooltip">${t('cf_tip_copy_md', '复制当前文章的速览、翻译、解释、批注和总结；无需本地服务。')}</span></button>
              <button id="downloadMd" class="has-tip" type="button" aria-label="${t('btn_download_md_aria', '下载 Markdown')}" aria-describedby="download-tip">${icon('download')}<span class="label">${t('btn_download_md', '下载')}</span><span class="tip" id="download-tip" role="tooltip">${t('cf_tip_download_md', '把当前文章的全部本地记录下载为 Markdown；离线也可用。')}</span></button>
              <button id="obsidianMd" class="has-tip" type="button" aria-label="${t('btn_obsidian_aria', '发送到 Obsidian')}" aria-describedby="obsidian-tip">${icon('send')}<span class="label">${t('btn_obsidian', 'Obsidian')}</span><span class="tip" id="obsidian-tip" role="tooltip">${t('cf_tip_obsidian', '一键发送到本机 Obsidian 新建笔记；无需桌面端，离线可用。')}</span></button>
              <button id="sync" class="has-tip" type="button" aria-label="${t('btn_sync_aria', '同步到笔记')}" aria-describedby="sync-tip">${icon('sync')}<span class="label" id="syncLabel">${t('btn_sync', '同步')}</span><span class="tip" id="sync-tip" role="tooltip">${t('cf_tip_sync', '同步到当前配置的 Obsidian、思源笔记或本地 Markdown。')}</span></button>
            </span>
          </div>
          <div class="syncmsg" id="syncmsg" role="status" aria-live="polite" aria-atomic="true"></div>
        </footer>
      </div>`;
    this.sh = sh;
    this.$ = (id) => sh.getElementById(id);

    // 指针按下就切换，避免按钮横向移动后浏览器取消 click；真实指针产生的后续
    // click 一律忽略，键盘 Enter / Space 的 click(detail=0)仍正常工作。
    const panelToggle = this.$('panelToggle');
    panelToggle.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      panelToggle.setPointerCapture?.(e.pointerId);
      this.toggle(!this.open);
    });
    panelToggle.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      if (panelToggle.hasPointerCapture?.(e.pointerId)) panelToggle.releasePointerCapture(e.pointerId);
    });
    panelToggle.addEventListener('pointercancel', (e) => {
      e.stopPropagation();
      if (panelToggle.hasPointerCapture?.(e.pointerId)) panelToggle.releasePointerCapture(e.pointerId);
    });
    panelToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.detail === 0) this.toggle(!this.open);
    });
    // 0/0 仍可点击重新解析；工程细节只放 title，普通用户不再直接看到术语。
    this.$('stat').style.cursor = 'pointer';
    this.$('stat').onclick = () => this.h.onReanchor();
    this.$('sync').onclick = this.guard(() => this.doSync());
    this.$('copyMd').onclick = this.guard(async () => {
      await this.flushEdits();
      const res = await this.h.onCopyMarkdown();
      this.notifyAction(res);
      this.maybeShowReviewBar();
    });
    this.$('downloadMd').onclick = this.guard(async () => {
      await this.flushEdits();
      const res = await this.h.onDownloadMarkdown();
      this.notifyAction(res);
      this.maybeShowReviewBar();
    });
    this.$('obsidianMd').onclick = this.guard(async () => {
      await this.flushEdits();
      const res = await this.h.onSendToObsidian?.();
      this.notifyAction(res);
      this.maybeShowReviewBar();
    });
    // 齿轮永远在侧栏内打开设置，不跳新标签页。
    this.$('cfg').onclick = this.guard(() => this.toggleSettings());
    this.$('connectService').onclick = this.guard(() => {
      if (this.h.getConnectionIssue?.() === 'UPDATE_REQUIRED') {
        const url = desktopDownloadUrl({ english: isEnglishLocale() });
        window.open?.(url, '_blank', 'noopener,noreferrer');
        return;
      }
      return this.connectFromSidebar();
    });
    this.$('footConnect').onclick = this.guard(() => this.connectFromSidebar());
    this.$('openConnectHelp').onclick = this.guard(() => this.h.onOpenConnection?.());
    this.$('dismissConnectionNote').onclick = () => this.dismissConnectionNote();
    this.$('syncPopConnect').onclick = this.guard(() => { this.closeSyncPopover(); return this.connectFromSidebar(); });
    this.$('syncPopDownload').onclick = this.guard(async () => {
      this.closeSyncPopover();
      await this.flushEdits();
      this.notifyAction(await this.h.onDownloadMarkdown?.());
    });
    this.sh.addEventListener('click', (e) => {
      const pop = this.$('syncPopover');
      if (pop && !pop.hidden && !pop.contains(e.target) && !this.$('sync')?.contains(e.target)) {
        this.closeSyncPopover();
      }
    });
    this.$('library').onclick=this.guard(async()=>{await this.flushEdits();await this.h.onOpenLibrary?.();});
    // Reviewing an update opens a separate extension page. Keep this article's
    // editor/draft in place even if its save channel is already disconnected.
    this.$('update').onclick = this.guard(() => this.h.onOpenUpdate?.());
    this.$('mode').onclick = () => this.setMode(this.ui.mode === 'push' ? 'float' : 'push');
    for (const k of TAB_KEYS) {
      const button = this.$(`t-${k}`);
      button.onclick = () => this.select(k);
      button.onkeydown = (e) => {
        const index = TAB_KEYS.indexOf(k);
        const next = e.key === 'ArrowRight' ? (index + 1) % TAB_KEYS.length
          : e.key === 'ArrowLeft' ? (index + TAB_KEYS.length - 1) % TAB_KEYS.length
          : e.key === 'Home' ? 0 : e.key === 'End' ? TAB_KEYS.length - 1 : null;
        if (next === null) return;
        e.preventDefault(); this.select(TAB_KEYS[next]); this.$(`t-${TAB_KEYS[next]}`).focus();
      };
    }

    this.composers = new Map();
    this.lookupComposers = new Map();
    this.records = new RecordList(this, this.$('p-records'));
    this.vaultRadar = createVaultRadarWidget({
      doc: document,
      matches: [],
      configured: false,
      needsReauth: false,
      showEmptyHint: false,
      onAskWithVault: (matches) => this.guard(() => this.h.onAskWithVault?.(matches))(),
      onOpenNote: (note, event) => this.h.onOpenVaultNote?.(note, event),
      onConnectVault: () => this.guard(() => this.h.onConnectVault?.())(),
      onReauth: () => this.guard(() => this.h.onReauthVault?.())(),
    });
    const recordsPane = this.$('p-records');
    const groupsEl = recordsPane?.querySelector('.record-groups');
    if (recordsPane) {
      if (groupsEl) recordsPane.insertBefore(this.vaultRadar.el, groupsEl);
      else recordsPane.prepend(this.vaultRadar.el);
    }
    this.$('undoDelete').onclick = this.guard(async () => {
      const button = this.$('undoDelete'); button.disabled = true;
      try { const remaining = await this.h.onUndoDelete?.(); this.$('undoNotice').hidden = !remaining; }
      finally { button.disabled = false; }
    });
    this.$('reviewGo').onclick = () => this.handleReviewBarAction('rate');
    this.$('reviewStar').onclick = () => this.handleReviewBarAction('rate');
    this.$('reviewSnooze').onclick = () => this.handleReviewBarAction('snooze');
    this.$('reviewDismiss').onclick = () => this.handleReviewBarAction('dismiss');
    this.noteComposer = new RichComposer(this.$('note'), {
      value: this.h.getNote?.() || '',
      placeholder: t('panel_note_placeholder', '记下整体理解、与其他工作的关系，以及仍待验证的问题…'),
      onInput: (value) => this.h.onNoteInput?.(value),
      onCommit: (value) => this.h.onNoteChange?.(value),
      onAsset: (file) => this.h.onAsset?.(file),
      resolveAsset: (id) => this.h.resolveAsset?.(id),
    });

    this.wireResize();
    this.bodyEl = this.sh.querySelector('.body');
    this.bodyEl?.addEventListener('scroll', () => this.h.onPanelScroll?.(), { passive: true });
    this.$('wrap').addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (!this.$('syncPopover')?.hidden) { e.preventDefault(); e.stopPropagation(); this.closeSyncPopover(); this.$('sync')?.focus(); return; }
      e.preventDefault(); e.stopPropagation(); this.toggle(false);
    });
    this.events.listen(window, 'resize', () => this.applyLayout());
    this.select('records');
    this.applyLayout();
    if (this.ui.open) this.toggle(true, false);
  }

  /** 配置界面与阅读工作台互斥显示 */
  toggleSettings() {
    if (this.disposed) return;
    const on = !this.settingsOpen;
    this.settingsOpen = on;
    this.toggle(true);
    const folio = on && Settings.folio === true;
    this.$('wrap').classList.toggle('settings-mode', folio);
    this.$('brandSub').textContent = folio ? t('panel_settings', '配置') : '';
    this.$('p-set').classList.toggle('on', on);
    const cfg = this.$('cfg');
    setButtonContent(cfg, on ? 'arrow-left' : 'settings', on ? t('panel_back', '返回') : t('panel_settings', '配置'));
    cfg.setAttribute('aria-label', on ? t('cf_back_records', '返回阅读记录') : t('panel_settings', '配置'));
    cfg.title = on ? t('cf_back_records', '返回阅读记录') : t('cf_cfg_tip', '配置翻译、解释与笔记同步');
    for (const k of TAB_KEYS) this.$(`p-${k}`).classList.toggle('on', !on && this.tab === k);
    this.sh.querySelector('.tabs').style.display = on ? 'none' : 'flex';
    if (on) {
      // onBlock 交给 main.js 的 blockHere 做就地停用（撤 UI、落名单、弹恢复卡）
      if (!this.settings) this.settings = new Settings(this.sh, this.$('p-set'), this.h.api, this.h.onBlock,
        {
          compact: true,
          isOnline: () => this.h.isOnline(),
          onConnectDesktop: () => this.connectFromSidebar(),
          getLayoutMode: () => this.ui.mode,
          onToggleLayout: () => this.setMode(this.ui.mode === 'push' ? 'float' : 'push'),
          onDownloadMarkdown: async () => {
            await this.flushEdits();
            this.notifyAction(await this.h.onDownloadMarkdown?.());
          },
          onOpenFullSettings: this.h.canConnectService?.() ? () => this.h.onOpenConnection?.() : null,
          onSaved: () => this.h.onConfigurationSaved?.(),
        });
      this.settings.load();
    }
    this.renderStatus();
    this.h.onPanelScroll?.();
  }

  /** 打开侧栏内设置并展开/聚焦指定章节字段（用于 D3 授权笔记库直达入口）。 */
  async openSettingsSection(chapter, fieldId) {
    if (this.disposed) return;
    if (!this.settingsOpen) this.toggleSettings();
    else this.toggle(true);
    try { await this.settings?.load?.(); } catch { /* ignore */ }
    this.settings?.focusSection?.(chapter, fieldId);
  }

  dismissConnectionNote() {
    this.ui.connHintDismissed = true;
    const issue = this.h.getConnectionIssue?.();
    if (issue && issue !== 'PAIRING_REQUIRED') this.ui.connHintDismissedIssue = issue;
    else if (this.ui.wasPaired) this.ui.connHintDismissedIssue = 'DISCONNECTED';
    this.aiNudgeActive = false;
    saveUI(this.ui);
    this.renderStatus();
  }

  nudgeConnection() {
    if (this.disposed || this.h.isOnline()) return;
    this.aiNudgeActive = true;
    this.renderStatus();
  }

  syncOverlayState() {
    const active = !this.$('toast')?.hidden || !this.$('syncPopover')?.hidden;
    this.$('wrap')?.classList.toggle('overlay-open', active);
  }

  closeSyncPopover() {
    const pop = this.$('syncPopover');
    if (pop) pop.hidden = true;
    this.syncOverlayState();
  }

  toggleSyncPopover() {
    const pop = this.$('syncPopover');
    if (!pop) return;
    pop.hidden = !pop.hidden;
    this.syncOverlayState();
    if (!pop.hidden) this.$('syncPopConnect')?.focus({ preventScroll: true });
  }

  notifyAction(res) {
    if (!res) return;
    if (typeof res === 'string') { this.showToast(res); return; }
    if (typeof res === 'object' && res.text) {
      this.showToast(res.text, res);
    }
  }

  toastBottomPx() {
    if (!this.open) return '20px';
    const foot = this.sh?.querySelector?.('footer');
    const review = this.$('reviewBar');
    const extra = review && !review.hidden ? (review.offsetHeight || 38) : 0;
    const h = (foot?.offsetHeight || 54) + extra;
    return `${h + 12}px`;
  }

  showReviewBar() {
    if (this.disposed) return;
    const el = this.$('reviewBar');
    if (!el) return;
    this._reviewBarShown = true;
    el.hidden = false;
    const toast = this.$('toast');
    if (toast && !toast.hidden) toast.style.bottom = this.toastBottomPx();
  }

  maybeShowReviewBar() {
    if (this.disposed || this._reviewBarShown || typeof this.h.getReviewEligibility !== 'function') return;
    Promise.resolve()
      .then(() => this.h.getReviewEligibility())
      .then((eligible) => {
        if (eligible && !this.disposed && !this._reviewBarShown) this.showReviewBar();
      })
      .catch(() => {});
  }

  hideReviewBar() {
    const el = this.$('reviewBar');
    if (el) el.hidden = true;
    const toast = this.$('toast');
    if (toast && !toast.hidden) toast.style.bottom = this.toastBottomPx();
  }

  handleReviewBarAction(action) {
    this.hideReviewBar();
    if (action) Promise.resolve(this.h.onReviewAction?.(action)).catch(() => {});
  }

  showToast(text, { kind = 'ok', actionLabel = '', onAction = null, duration = 2400 } = {}) {
    if (this.disposed) return;
    const el = this.$('toast');
    if (!el) return;
    clearTimeout(this._toastTimer);
    if (!text) { el.hidden = true; el.replaceChildren(); this.syncOverlayState(); return; }
    el.className = `cf-toast${kind === 'bad' ? ' bad' : ''}`;
    el.setAttribute('role', kind === 'bad' ? 'alert' : 'status');
    el.style.bottom = this.toastBottomPx();
    const copy = document.createElement('span');
    copy.className = 'cf-toast-text';
    copy.textContent = text;
    const actions = document.createElement('span');
    actions.className = 'cf-toast-actions';
    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cf-toast-act';
      btn.textContent = actionLabel;
      btn.onclick = this.guard(() => { this.hideToast(); return onAction(); });
      actions.append(btn);
    }
    if (kind === 'bad' || duration === 0) {
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'cf-toast-close';
      close.setAttribute('aria-label', t('cf_dismiss_hint', '关闭提示'));
      close.textContent = '×';
      close.onclick = () => this.hideToast();
      actions.append(close);
    }
    el.replaceChildren(copy, ...(actions.childNodes.length ? [actions] : []));
    el.hidden = false;
    this.syncOverlayState();
    if (kind !== 'bad' && duration > 0) {
      this._toastTimer = setTimeout(() => this.hideToast(), duration);
    }
  }

  hideToast() {
    clearTimeout(this._toastTimer);
    const el = this.$('toast');
    if (el) { el.hidden = true; el.replaceChildren(); }
    this.syncOverlayState();
  }

  /** P1-2：文章回访 1 行轻提示（位于把手旁，6 秒自动收起，悬停/聚焦暂停倒计时）。 */
  showRevisitBanner({ countLabel = '', onReturn = null, onDismiss = null, duration = 6000 } = {}) {
    if (this.disposed) return;
    const el = this.$('revisitBanner');
    if (!el) return;
    clearTimeout(this._revisitTimer);
    this.$('revisitCopy').textContent = countLabel
      ? t('cf_revisit_with_count', '上次读到这里 · $1', countLabel)
      : t('cf_revisit_plain', '上次读到这里');
    const go = this.$('revisitGo');
    const close = this.$('revisitClose');
    go.onclick = this.guard(() => {
      this.hideRevisitBanner();
      return onReturn?.();
    });
    close.onclick = () => {
      this.hideRevisitBanner();
      onDismiss?.();
    };
    const arm = () => {
      clearTimeout(this._revisitTimer);
      if (duration > 0) this._revisitTimer = setTimeout(() => this.hideRevisitBanner(), duration);
    };
    el.onmouseenter = () => clearTimeout(this._revisitTimer);
    el.onmouseleave = () => { if (!el.hidden) arm(); };
    el.onfocusin = () => clearTimeout(this._revisitTimer);
    el.onfocusout = () => { if (!el.hidden) arm(); };
    el.style.right = `${(this.open ? this.clampWidth(this.ui.width) : 0) + 40}px`;
    el.hidden = false;
    arm();
  }

  hideRevisitBanner() {
    clearTimeout(this._revisitTimer);
    const el = this.$('revisitBanner');
    if (el) el.hidden = true;
  }

  pulseBadge() {
    if (this.disposed) return;
    const gn = this.$('gn');
    if (!gn) return;
    gn.classList.remove('bump');
    clearTimeout(this._bumpTimer);
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    void gn.offsetWidth;
    gn.classList.add('bump');
    this._bumpTimer = setTimeout(() => gn.classList.remove('bump'), 380);
  }

  async connectFromSidebar() {
    if (!this.h.canConnectNative?.()) return this.h.onOpenConnection?.();
    if (this.connectingNative) return;
    this.connectingNative = true;
    const btn = this.$('connectService'), hint = this.$('connectionHint');
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.textContent = t('cf_waiting_desktop', '等待桌面端批准…');
    hint.textContent = t('cf_waiting_desktop_hint', '请在弹出的 ContextFlow 桌面端窗口中点击「允许连接」。');
    try {
      await this.h.onConnectNative();
      this.nativeConnectError = '';
      this.showToast(t('cf_toast_desktop_connected', '桌面端已连接，可直接使用 AI 与笔记同步。'));
      if (this.settingsOpen) this.settings?.load?.();
    } catch (error) {
      this.nativeConnectError = describeError(error);
      this.aiNudgeActive = true;
      this.$('openConnectHelp').hidden = false;
    } finally {
      this.connectingNative = false;
      btn.disabled = false; btn.removeAttribute('aria-busy');
      this.renderStatus();
    }
  }

  setVaultRadarMatches(matches = [], opts = {}) {
    if (this.disposed || !this.vaultRadar) return;
    this.vaultRadar.update({
      matches: Array.isArray(matches) ? matches : [],
      configured: opts.configured ?? true,
      needsReauth: Boolean(opts.needsReauth),
      showEmptyHint: Boolean(opts.showEmptyHint),
      ...(typeof opts.expanded === 'boolean' ? { expanded: opts.expanded } : {}),
      ...(opts.locale !== undefined ? { locale: opts.locale } : {}),
    });
  }

  setVaultRadarReauth(vaultName = '') {
    if (this.disposed || !this.vaultRadar) return;
    this.vaultRadar.update({
      matches: [],
      configured: true,
      needsReauth: true,
      showEmptyHint: false,
    });
    if (vaultName) this.vaultRadar.el.dataset.vaultName = String(vaultName);
    else delete this.vaultRadar.el.dataset.vaultName;
  }

  directStatus() {
    const caps = this.h.getDirectCapabilities?.();
    if (!caps || typeof caps !== 'object') {
      return {
        hasDirectSync: false,
        syncBackend: '',
        needsVaultReauth: false,
        directLlmReady: false,
        hasAnyDirect: false,
        caps: null,
      };
    }
    const vaultSync = Boolean(caps.vaultReady || caps.vaultNeedsReauth);
    const sySync = Boolean(caps.directSiYuanReady);
    const hasDirectSync = vaultSync || sySync;
    const syncBackend = vaultSync
      ? (caps.vaultMode === 'markdown' ? 'markdown' : 'obsidian')
      : (sySync ? 'siyuan' : '');
    const directLlmReady = Boolean(caps.directLlmReady);
    return {
      hasDirectSync,
      syncBackend,
      needsVaultReauth: Boolean(caps.vaultNeedsReauth && !caps.vaultReady),
      directLlmReady,
      hasAnyDirect: hasDirectSync || directLlmReady,
      caps,
    };
  }

  async doSync({ quiet = false } = {}) {
    if (this.disposed) return;
    const direct = this.directStatus();
    if (this.h.canConnectService?.() && !this.h.isOnline() && !direct.hasDirectSync) {
      if (!quiet) this.toggleSyncPopover();
      return;
    }
    if (this.syncing) return;
    this.syncing = true;
    const button = this.$('sync');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    const label = this.$('syncLabel');
    label.textContent = t('cf_syncing', '同步中…');
    if (!quiet) this.syncMsg('');
    try {
      await this.flushEdits();
      const r = await this.h.onSync();
      if (r?.cancelled) {
        label.textContent = this.syncTargetMeta().label;
        if (!quiet) this.showToast(t('cf_direct_sync_cancelled', '已取消笔记库授权'), { duration: 2400 });
        return;
      }
      const bits = [r.inserted ? `新增 ${r.inserted}` : null,
        r.updated ? `改写 ${r.updated}` : null,
        r.sourceUpdated ? `更新原文链接 ${r.sourceUpdated}` : null,
        r.clipChanged ? '已更新全文剪藏' : null].filter(Boolean);
      label.textContent = bits.length ? t('cf_synced', '已同步') : t('cf_up_to_date', '已是最新');
      const files = r.files || r.docs || (r.fileName ? [r.fileName] : []);
      const where = files.join('、');
      const articles = r.articles ?? 1;
      const backend = { obsidian: 'Obsidian', markdown: 'Markdown', siyuan: t('cf_backend_siyuan', '思源笔记') }[r.backend] || t('cf_backend_notes', '笔记');
      if (!quiet || bits.length) {
        this.showToast(where
          ? (quiet
            ? t('cf_toast_auto_synced', '已自动同步到 $1 · $2 篇 → $3', backend, articles, where)
            : t('cf_toast_synced', '已同步到 $1 · $2 篇 → $3', backend, articles, where))
          : t('cf_toast_sync_noop', '$1 已是最新，没有需要新增或改写的内容。', backend), { duration: 3000 });
      }
      if (r && (r.inserted || r.updated || r.clipChanged)) this.maybeShowReviewBar();
    } catch (e) {
      label.textContent = t('cf_sync_failed', '同步失败');
      const legacy = this.h.isLegacyService?.() === true;
      this.syncMsg(e.message, 'bad', hintFor(e.message, { legacy }));
      console.error('[ContextFlow] 同步到笔记失败：', e.message);
    } finally {
      this.syncing = false;
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
    if (this.disposed) return;
    clearTimeout(this.syncLabelTimer);
    this.syncLabelTimer = setTimeout(() => {
      this.syncLabelTimer = 0;
      const meta = this.syncTargetMeta();
      label.textContent = meta.label;
    }, 2600);
  }

  syncTargetMeta(backend, { needsReauth = false } = {}) {
    let effectiveBackend = backend;
    let reauthNeeded = needsReauth;
    if (effectiveBackend === undefined) {
      if (this.h.isOnline?.()) {
        effectiveBackend = this.h.getSyncBackend?.() || '';
      } else {
        const direct = this.directStatus();
        effectiveBackend = direct.hasDirectSync ? direct.syncBackend : '';
        reauthNeeded = direct.needsVaultReauth;
      }
    }
    if (effectiveBackend === 'siyuan') {
      return {
        label: t('btn_sync_siyuan', '同步思源'),
        aria: t('btn_sync_siyuan_aria', '同步到思源笔记'),
        tip: t('cf_tip_sync_siyuan', '持续增量同步到当前配置的思源笔记笔记本与目录。'),
      };
    }
    if (effectiveBackend === 'obsidian') {
      return {
        label: t('btn_sync_obsidian', '同步 Obsidian'),
        aria: t('btn_sync_obsidian_aria', '同步到 Obsidian'),
        tip: reauthNeeded
          ? t('cf_direct_sync_reauth_tip', '点击一键重新授权本地笔记库文件夹并同步。')
          : t('cf_tip_sync_obsidian', '持续增量同步到当前配置的 Obsidian 笔记库同一份文档。'),
      };
    }
    if (effectiveBackend === 'markdown') {
      return {
        label: t('btn_sync_markdown', '同步本地'),
        aria: t('btn_sync_markdown_aria', '同步到本地 Markdown'),
        tip: reauthNeeded
          ? t('cf_direct_sync_reauth_tip', '点击一键重新授权本地笔记库文件夹并同步。')
          : t('cf_tip_sync_markdown', '持续增量同步到当前配置的本地 Markdown 文件夹。'),
      };
    }
    return {
      label: t('btn_sync', '同步'),
      aria: t('btn_sync_aria', '同步到笔记'),
      tip: t('cf_tip_sync', '同步到当前配置的 Obsidian、思源笔记或本地 Markdown。'),
    };
  }

  async flushEdits() {
    const composers = [this.noteComposer, ...this.composers.values(), ...this.lookupComposers.values()];
    if (composers.some(editor => editor?.blocks?.some(block => block.pending || block.error))) {
      throw new Error('图片尚未保存完成或保存失败，请等待完成或移除失败图片后再导出、同步。');
    }
    await Promise.all(composers.map(editor => editor?.commit()));
    await this.h.onFlushEdits?.();
  }

  /** @param {string} text 空字符串则隐藏 */
  syncMsg(text, kind = '', hint = '') {
    const el = this.$('syncmsg');
    if (!el) return;
    el.className = `syncmsg${text ? ` on ${kind}` : ''}`;
    el.innerHTML = text
      ? esc(text) + (hint ? `<span class="hint">${esc(hint)}</span>` : '')
      : '';
    el.title = text || '';
    el.setAttribute('role', kind === 'bad' ? 'alert' : 'status');
  }

  // ---------- 布局 ----------
  clampWidth(w) {
    const viewport = this.viewportWidth();
    return Math.round(viewport < 700
      ? Math.max(Math.min(MIN_W, viewport - 32), Math.min(w, viewport - 40))
      : Math.max(MIN_W, Math.min(w, viewport * MAX_FRAC)));
  }

  viewportWidth() { return globalThis.visualViewport?.width || document.documentElement.clientWidth || innerWidth; }

  saveInlineStyle(el, props) {
    if (!el?.style) return;
    let saved = this.adjustedEls.get(el);
    if (!saved) {
      saved = {};
      this.adjustedEls.set(el, saved);
    }
    for (const prop of props) {
      if (!(prop in saved)) saved[prop] = el.style[prop];
    }
  }

  restorePageAdjustments() {
    if (this._pushFitRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._pushFitRaf);
    this._pushFitRaf = 0;
    for (const [el, saved] of this.adjustedEls) {
      if (!el?.style) continue;
      for (const [prop, value] of Object.entries(saved)) el.style[prop] = value;
    }
    this.adjustedEls.clear();
  }

  /**
   * 兜底修正：对 body 为 position:absolute/fixed（如少数派）或定宽 Grid/主容器
   * 无视 html.marginRight（如 arXiv HTML）的站点，安全约束容器最大宽度，避免正文被遮挡；
   * 全部改动记录原内联值，关闭侧栏或切浮层时无损恢复。
   */
  applyPushFit(w, viewport) {
    if (this.disposed || !this.open) return;
    const avail = Math.max(200, viewport - w);
    const tol = 2;
    this.restorePageAdjustments();
    const body = document.body;
    if (!body) return;

    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(body) : null;
    const bodyPos = cs?.position || '';
    const bodyRect = body.getBoundingClientRect?.();
    const absBody = bodyPos === 'absolute' || bodyPos === 'fixed';
    if (absBody || (bodyRect && bodyRect.width > 0 && bodyRect.right > avail + tol)) {
      this.saveInlineStyle(body, ['width', 'maxWidth', 'boxSizing', 'right', 'overflowX']);
      body.style.boxSizing = 'border-box';
      body.style.maxWidth = `${avail}px`;
      if (absBody) {
        body.style.width = `${avail}px`;
        body.style.right = `${w}px`;
      }
    }

    const candidates = [...document.querySelectorAll('article, main, [role="main"], #img-content')]
      .filter((el) => !el.closest?.('[data-contextflow]'));
    let mainEl = null;
    for (const el of candidates) {
      const r = el.getBoundingClientRect?.();
      if (r && r.width > 0 && r.right > avail + tol) { mainEl = el; break; }
    }
    if (mainEl) {
      const parent = mainEl.parentElement;
      if (parent && parent !== body && parent !== document.documentElement) {
        const pr = parent.getBoundingClientRect?.();
        if (pr && pr.width > 0 && pr.right > avail + tol) {
          const pLeft = Math.max(0, pr.left);
          const pRoom = Math.floor(avail - pLeft);
          if (pRoom >= 320) {
            this.saveInlineStyle(parent, ['maxWidth', 'width', 'boxSizing', 'minWidth', 'marginLeft', 'marginRight']);
            parent.style.boxSizing = 'border-box';
            parent.style.maxWidth = `${pRoom}px`;
            parent.style.minWidth = '0';
            const prAfter = parent.getBoundingClientRect?.();
            if (prAfter && prAfter.width > 0 && prAfter.right > avail + tol) {
              if (prAfter.left > pr.left + 1) {
                parent.style.marginLeft = '0';
                parent.style.marginRight = '0';
                const pr2 = parent.getBoundingClientRect?.();
                const room2 = Math.floor(avail - Math.max(0, pr2 ? pr2.left : pLeft));
                if (room2 >= 320) parent.style.maxWidth = `${room2}px`;
              } else {
                parent.style.width = `${pRoom}px`;
              }
            }
          }
        }
      }
      const r = mainEl.getBoundingClientRect?.();
      if (r && r.width > 0 && r.right > avail + tol) {
        const left = Math.max(0, r.left);
        const room = Math.floor(avail - left);
        if (room >= 240) {
          this.saveInlineStyle(mainEl, ['maxWidth', 'width', 'boxSizing', 'minWidth', 'marginLeft', 'marginRight']);
          mainEl.style.boxSizing = 'border-box';
          mainEl.style.maxWidth = `${room}px`;
          mainEl.style.minWidth = '0';
          const rAfter = mainEl.getBoundingClientRect?.();
          if (rAfter && rAfter.width > 0 && rAfter.right > avail + tol) {
            if (rAfter.left > r.left + 1) {
              mainEl.style.marginLeft = '0';
              mainEl.style.marginRight = '0';
              const r2 = mainEl.getBoundingClientRect?.();
              const room2 = Math.floor(avail - Math.max(0, r2 ? r2.left : left));
              if (room2 >= 240) {
                mainEl.style.maxWidth = `${room2}px`;
                if (r2 && r2.right > avail + tol) mainEl.style.width = `${room2}px`;
              }
            } else {
              mainEl.style.width = `${room}px`;
            }
          }
        }
      }
      // 再次量测：若极少数定宽不可收缩布局仍超出容差（2px），自动以视觉浮层兜底（不改写用户偏好）
      const afterRect = mainEl.getBoundingClientRect?.();
      if (afterRect && afterRect.width > 0 && afterRect.right > avail + tol) {
        this.$('wrap')?.classList.add('float');
      }
    }
  }

  /**
   * 动态避让页面 fixed / sticky 顶栏（知乎 / GitHub / MDN 等右上角操作区），
   * 最低保留 96px，确保右缘把手不再压住顶栏按钮。
   */
  computeHandleTop(viewport = this.viewportWidth()) {
    const MIN_TOP = 96;
    const vh = globalThis.innerHeight || document.documentElement?.clientHeight || 800;
    const MAX_TOP = Math.min(220, Math.max(MIN_TOP, Math.round(vh * 0.32)));
    if (typeof document.querySelectorAll !== 'function' || typeof getComputedStyle !== 'function') {
      return MIN_TOP;
    }
    let maxBottom = 0;
    const candidates = document.querySelectorAll('header, nav, [role="banner"], [role="navigation"], body > div, body > section');
    for (const el of candidates) {
      if (!el || el.closest?.('[data-contextflow]')) continue;
      let cs;
      try { cs = getComputedStyle(el); } catch { continue; }
      if (!cs || cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      const r = el.getBoundingClientRect?.();
      if (!r || r.width <= 0 || r.height <= 0) continue;
      if (r.top > 24 || r.bottom <= 0 || r.bottom > 200) continue;
      if (r.right < viewport - 64 && r.width < viewport * 0.4) continue;
      if (r.bottom > maxBottom) maxBottom = r.bottom;
    }
    return Math.min(MAX_TOP, Math.max(MIN_TOP, maxBottom > 0 ? Math.ceil(maxBottom) + 12 : MIN_TOP));
  }

  /**
   * push 模式给 <html> 加 margin-right，使正文与面板完全不重叠。
   * 对 body 绝对定位或定宽 Grid 无视 html.marginRight 的站点，自动执行 applyPushFit 约束，
   * 关闭或切到 float 时 100% 恢复原页面内联样式。
   */
  applyLayout() {
    if (this.disposed) return;
    const w = this.clampWidth(this.ui.width);
    const viewport = this.viewportWidth();
    const narrow = viewport < 700;
    const float = narrow || this.ui.mode === 'float';
    const wrap = this.$('wrap');
    wrap.inert = !this.open;
    wrap.setAttribute('aria-hidden', String(!this.open));
    wrap.style.width = `${w}px`;
    wrap.style.left = `${Math.max(0, viewport - w)}px`;
    wrap.classList.toggle('float', float);
    const grab = this.$('grab');
    grab.setAttribute('aria-valuemin', String(this.clampWidth(0)));
    grab.setAttribute('aria-valuemax', String(this.clampWidth(Infinity)));
    grab.setAttribute('aria-valuenow', String(w));
    grab.setAttribute('aria-valuetext', t('cf_width_px', '$1 像素', w));
    // 同一按钮始终存在：收起时贴视口右缘，展开时贴面板左缘。
    // 它是 wrap 的兄弟，既不会被 overflow 裁切，也不会在手势中换成另一个元素。
    const handleTop = this.computeHandleTop(viewport);
    this.$('panelToggle').style.top = `${handleTop}px`;
    this.$('panelToggle').style.right = this.open ? `${w}px` : '0px';
    this.$('panelToggle').style.left = `${Math.max(0, viewport - (this.open ? w : 0) - 31)}px`;
    const toast = this.$('toast');
    if (toast && !toast.hidden) toast.style.bottom = this.toastBottomPx();
    const revisit = this.$('revisitBanner');
    if (revisit) {
      revisit.style.right = `${(this.open ? w : 0) + 40}px`;
      revisit.style.top = `${handleTop + 5}px`;
    }

    const root = document.documentElement;
    if (this.open && !float) {
      if (this._marginRestorePending) {
        clearTimeout(this._marginTimer); root.style.transition = this._marginTransitionRestore || '';
        this._marginRestorePending = false;
      }
      if (this.rootMarginBefore === null) {
        this.rootMarginBefore = root.style.marginRight;
        this.rootTransitionBefore = root.style.transition;
      }
      root.style.transition = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? this.rootTransitionBefore || '' : appendTransition(this.rootTransitionBefore, 'margin-right .26s cubic-bezier(.16,1,.3,1)');
      root.style.marginRight = `${w}px`;
      this.applyPushFit(w, viewport);
      if (typeof requestAnimationFrame === 'function') {
        if (this._pushFitRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._pushFitRaf);
        this._pushFitRaf = requestAnimationFrame(() => {
          this._pushFitRaf = 0;
          if (!this.disposed && this.open && this.ui.mode === 'push' && this.viewportWidth() >= 700) {
            this.applyPushFit(this.clampWidth(this.ui.width), this.viewportWidth());
          }
        });
      }
    } else {
      this.restorePageAdjustments();
      if (this.rootMarginBefore !== null) {
        root.style.transition = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? this.rootTransitionBefore || '' : appendTransition(this.rootTransitionBefore, 'margin-right .26s cubic-bezier(.16,1,.3,1)');
        root.style.marginRight = this.rootMarginBefore;
        const restore = this.rootTransitionBefore;
        clearTimeout(this._marginTimer);
        this._marginRestorePending = true; this._marginTransitionRestore = restore;
        this._marginTimer = setTimeout(() => { root.style.transition = restore || ''; this._marginRestorePending = false; }, 280);
        this.rootMarginBefore = null;
        this.rootTransitionBefore = null;
      }
    }
    const modeLabel = this.ui.mode === 'push' ? t('cf_layout_push', '挤开正文') : t('cf_layout_float', '浮在正文上');
    setButtonContent(this.$('mode'), this.ui.mode === 'push' ? 'dock' : 'float', modeLabel);
    const modeHint = narrow
      ? t('cf_mode_hint_narrow', '窄窗口自动使用浮层，不改变桌面布局偏好')
      : this.ui.mode === 'push'
        ? t('cf_mode_hint_push', '当前挤开正文，点击切换为浮层')
        : t('cf_mode_hint_float', '当前浮在正文上，点击切换为挤开正文');
    this.$('mode').setAttribute('aria-label', modeHint);
    this.$('mode').title = modeHint;
    this.h.onLayoutChange?.({ open: this.open, width: w, float, narrow });
  }

  layoutState() {
    const w = this.clampWidth(this.ui.width);
    const narrow = this.viewportWidth() < 700;
    return { open: this.open, width: w, float: narrow || this.ui.mode === 'float', narrow };
  }

  panelBounds() {
    if (this.disposed || !this.open || this.settingsOpen || this.tab !== 'records') {
      return { open: false, left: 0, top: 0, bottom: 0 };
    }
    const wrapRect = this.$('wrap')?.getBoundingClientRect?.();
    const bodyRect = this.bodyEl?.getBoundingClientRect?.();
    const w = this.clampWidth(this.ui.width);
    const left = wrapRect && (wrapRect.width || wrapRect.left)
      ? wrapRect.left
      : Math.max(0, this.viewportWidth() - w);
    const controlsRect = this.records?.mount?.querySelector?.('.record-controls')?.getBoundingClientRect?.();
    const rawTop = bodyRect && bodyRect.height ? bodyRect.top : 112;
    const top = controlsRect && controlsRect.height ? Math.max(rawTop, controlsRect.bottom) : rawTop;
    const bottom = bodyRect && bodyRect.height ? bodyRect.bottom : (globalThis.innerHeight || 800) - 64;
    return { open: true, left, top, bottom };
  }

  recordRectOf(id) {
    if (this.disposed || !this.open || this.settingsOpen || this.tab !== 'records') return null;
    return this.records?.rectOf?.(id) || null;
  }

  setViewportActive(ids) {
    if (this.disposed) return;
    this.records?.setViewportActive?.(ids);
  }

  setLinkedHover(id) {
    if (this.disposed) return;
    this.records?.setLinkedHover?.(id);
  }

  setMode(mode) {
    this.ui.mode = mode;
    // 先还原旧模式留下的外边距，再按新模式重算
    if (this.rootMarginBefore !== null) {
      document.documentElement.style.marginRight = this.rootMarginBefore;
      document.documentElement.style.transition = this.rootTransitionBefore || '';
      this.rootMarginBefore = null;
      this.rootTransitionBefore = null;
    }
    this.applyLayout();
    saveUI(this.ui);
  }

  wireResize() {
    const grab = this.$('grab');
    grab.addEventListener('keydown', e => {
      const step=e.shiftKey ? 50 : 20;
      const width=e.key==='ArrowLeft' ? this.ui.width+step : e.key==='ArrowRight' ? this.ui.width-step
        : e.key==='Home' ? 0 : e.key==='End' ? Infinity : e.key==='Enter' ? 360 : null;
      if(width===null)return;
      e.preventDefault();this.ui.width=this.clampWidth(width);this.applyLayout();saveUI(this.ui);
    });
    let startX = 0, startW = 0;
    let previousSelection='', dragging = false, pointerId;
    const onMove = (e) => {
      // 往左拖变宽：面板贴右缘，所以用 startX - clientX
      this.ui.width = this.clampWidth(startW + (startX - e.clientX));
      this.applyLayout();
    };
    const cleanup = () => {
      grab.classList.remove('on');
      try { if (pointerId != null) grab.releasePointerCapture?.(pointerId); } catch { /* Already released. */ }
      grab.removeEventListener('pointermove', onMove);
      grab.removeEventListener('pointerup', onUp); grab.removeEventListener('pointercancel', onUp);
      if (dragging) this.layoutRoot.style.userSelect = previousSelection;
      dragging = false; pointerId = null;
    };
    const onUp = () => { cleanup(); if (!this.disposed) saveUI(this.ui); };
    this.cancelResize = cleanup;
    grab.addEventListener('pointerdown', (e) => {
      if(e.button!==undefined && e.button!==0)return;
      e.preventDefault();
      if (this.disposed) return;
      cleanup(); dragging = true; pointerId = e.pointerId;
      startX = e.clientX; startW = this.ui.width;
      grab.classList.add('on');
      grab.setPointerCapture?.(e.pointerId);
      // 拖动时禁选，否则会在正文里拉出选区并弹出工具条
      previousSelection=document.documentElement.style.userSelect;
      document.documentElement.style.userSelect = 'none';
      grab.addEventListener('pointermove', onMove);
      grab.addEventListener('pointerup', onUp, { once: true });
      grab.addEventListener('pointercancel', onUp, { once: true });
    });
    grab.addEventListener('dblclick', () => {           // 双击复位
      this.ui.width = 360; this.applyLayout(); saveUI(this.ui);
    });
  }

  toggle(open = !this.open, notify = true) {
    if (this.disposed) return;
    const was = this.open;
    this.open = open;
    this.ui.open = open;
    if (open && !was && notify) this.ui.openCount = (Number(this.ui.openCount) || 0) + 1;
    if (!open) this.closeSyncPopover();
    if (!open && this.$('wrap').contains(this.sh.activeElement)) this.$('panelToggle').focus({preventScroll:true});
    this.$('wrap').classList.toggle('open', open);
    const panelToggle = this.$('panelToggle');
    panelToggle.classList.toggle('open', open);
    panelToggle.setAttribute('aria-expanded', String(open));
    panelToggle.setAttribute('aria-label', open ? t('panel_toggle_close', '收起 ContextFlow') : t('panel_toggle_open', '展开 ContextFlow'));
    panelToggle.title = open ? t('panel_toggle_close', '收起 ContextFlow') : t('panel_toggle_open', '展开 ContextFlow');
    this.applyLayout();
    saveUI(this.ui);
    if (open) this.render();
    // 从收起变为展开时才通知 —— 这是"打开插件"的时刻
    if (notify && open && !was) this.h.onOpen?.();
  }

  select(tab) {
    // Compatibility for original-source marks and integrations using old keys.
    if (['comments', 'explain', 'translate'].includes(tab)) {
      this.records.select(tab); tab = 'records';
    }
    if (!TAB_KEYS.includes(tab)) return;
    this.tab = tab;
    if (this.settingsOpen) this.toggleSettings();     // 切 tab 即退出配置界面
    for (const k of TAB_KEYS) {
      this.$(`t-${k}`).setAttribute('aria-selected', String(k === tab));
      this.$(`t-${k}`).tabIndex = k === tab ? 0 : -1;
      this.$(`p-${k}`).classList.toggle('on', k === tab);
    }
    if (tab === 'note') this.noteComposer?.setValue(this.h.getNote() ?? '');
    else this.render();
    this.h.onPanelScroll?.();
  }

  /** 定位到某条批注并聚焦其评论框 */
  focusItem(id) {
    this.toggle(true);
    this.select('records');
    const el = this.records.reveal(id);
    if (!el) return;
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    (this.composers.get(id) || this.records.openComposer(id))?.focus();
  }

  /** 原位编辑器输入时只改现有 textarea，不重建列表，因此焦点与滚动位置都不动。 */
  updateCommentDraft(id, value) {
    this.records.syncCommentDraft(id, value);
  }

  /** 原文旁的解释面板输入时，镜像到右栏的“我的补充”，不重建解释条目。 */
  updateLookupSupplement(id, value) {
    this.lookupComposers.get(id)?.setValue(String(value ?? ''));
  }

  /** 右栏可见时标出当前正在哪段原文旁编辑；关闭原位编辑器后恢复定位文案。 */
  markCommentEditing(id, on) {
    const el = this.sh.querySelector(`[data-id="${id}"]`);
    if (!el) return;
    el.classList.toggle('editing', on);
    const state = el.querySelector('.item-head .seq');
    if (!state) return;
    if (on) {
      state.className = 'seq edit-state';
      state.innerHTML = `${icon('sync')}<span>${t('cf_editing_inline', '原文旁编辑')}</span>`;
    } else {
      state.className = 'seq';
      state.innerHTML = el.dataset.orphan === 'true'
        ? `<span class="orphan">${t('record_unlocated', '未定位')}</span>` : t('cf_source_pos', '原文位置');
    }
  }

  /**
   * 从正文的解释/翻译标记跳进来。
   * 必须先 select(kind) 再查 DOM —— select 会重建整个 pane 的 innerHTML，
   * 先拿到的元素引用随即失效。
   */
  focusLookup(kind, id) {
    this.toggle(true);
    this.select('records');
    const el = this.records.reveal(id);
    if (!el) return;
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    el.classList.add('hit');
    clearTimeout(this._hitTimer);
    this._hitTimer = setTimeout(() => el.classList.remove('hit'), 1200);
  }

  /**
   * 把 handler 里的异常摊到界面上（实现见 guard.js）。
   * 之前这里写了 this.guard(...) 却没有实现 —— 那次它发生在速览的成功路径上，
   * 把一次跑成的速览显示成了 "速览失败：this.guard is not a function"。
   */
  guard(fn) { return guarded((...args) => { if (!this.disposed) return fn(...args); }, (e) => this.onHandlerError(e)); }

  onHandlerError(e) {
    this.syncMsg(describeError(e), 'bad');
    if (e?.code === 'EXTENSION_CONTEXT_INVALIDATED') {
      const el = this.$('syncmsg');
      if (el && !el.querySelector('.reload-page')) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'reload-page'; btn.textContent = t('cf_reload_page', '刷新本页恢复');
        btn.onclick = () => location.reload();
        el.append(btn);
      }
    }
    console.error('[ContextFlow] 面板出错：', e);
  }

  /**
   * 速览区。
   * @param {{state:'run'|'ok'|'err', text:string, meta?:string, retry?:boolean}} o
   */
  renderBrief(o) {
    const el = this.$('brief');
    if (!el) return;
    if (!o) { this.briefState = null; el.className = 'brief'; el.innerHTML = ''; return; }
    el.className = `brief ${o.state === 'ok' ? '' : o.state}`;
    // Polling only updates text, never replaces the cancel button mid-click.
    if (o.state === 'run' && this.briefState === 'run') {
      el.querySelector('.brief-progress').textContent = o.text || '';
      const preview = el.querySelector('.stream-preview');
      if (preview) { preview.textContent = o.partialAnswer || ''; preview.hidden = !o.partialAnswer; }
      return;
    }
    this.briefState = o.state;
    // 运行态给一个脉动点：否则进度文字读起来像最终结果，看不出还在跑
    const dot = o.state === 'run' ? '<span class="dot2"></span>' : '';
    const actionBtn = o.state === 'run'
      ? `<button data-act="cancel-brief">${t('cf_brief_cancel', '取消生成')}</button>`
      : o.connectDesktop
        ? `<button data-act="connect-desktop">${t('cf_connect_desktop', '连接桌面端')}</button>`
        : o.configure
          ? `<button data-act="configure-ai">${t('cf_brief_configure', '配置 AI')}</button>`
          : o.retry
            ? `<button class="with-icon" data-act="rebrief">${icon('retry')}<span>${o.initial ? t('cf_brief_generate', '生成速览') : t('cf_brief_regenerate', '重新生成')}</span></button>`
            : '';
    el.innerHTML = `<div class="hd2"><span class="brief-label">${icon('sparkle')}<span>${t('cf_brief_label', 'AI 速览')}</span></span>${actionBtn}</div>`
      + `<div class="txt">${dot}</div>${o.state === 'run' ? '<div class="stream-preview" hidden></div>' : ''}${o.previous ? '<div class="previous-brief" style="margin-top:14px"></div>' : ''}`
      + `${o.meta ? `<div class="ft">${esc(o.meta)}</div>` : ''}`;
    const body = el.querySelector('.txt');
    if (o.previous) renderMarkdownInto(el.querySelector('.previous-brief'), o.previous);
    if (o.state === 'run' && o.partialAnswer) {
      const preview = el.querySelector('.stream-preview'); preview.textContent = o.partialAnswer; preview.hidden = false;
    }
    if (o.state === 'ok') renderMarkdownInto(body, o.text || '');
    else { const text = document.createElement('span'); text.className = 'brief-progress'; text.textContent = o.text || ''; body.append(text); }
    const cancel = el.querySelector('[data-act=cancel-brief]');
    if (cancel) cancel.onclick = this.guard(() => this.h.onCancelSummary?.());
    const b = el.querySelector('[data-act=rebrief]');
    if (b) b.onclick = this.guard(() => this.h.onSummarize?.(true));
    const configure = el.querySelector('[data-act=configure-ai]');
    if (configure) configure.onclick = this.guard(() => this.toggleSettings());
    const connectDesktop = el.querySelector('[data-act=connect-desktop]');
    if (connectDesktop) connectDesktop.onclick = this.guard(() => this.connectFromSidebar());
  }

  renderUpdates() {
    if (this.disposed) return;
    const state = this.h.getUpdateState?.();
    const enabled = this.h.canOpenUpdate?.() === true;
    const available = enabled && (state?.available === true || state?.state === 'available');
    const button = this.$('update');
    button.hidden = !enabled;
    const label = available
      ? (/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(state.latestVersion || '')
        ? t('cf_update_available_ver', '查看可用更新 v$1', state.latestVersion)
        : t('cf_update_available_short', '查看可用更新'))
      : t('opt_updates_title', '应用更新');
    button.title = label; button.setAttribute('aria-label', label);
    this.sh.querySelector('.title').classList.toggle('has-update', available);
  }

  shouldShowConnectionNote({ canConnect, online, issue }) {
    if (this.settingsOpen) return false;
    if (issue === 'UPDATE_REQUIRED') return this.ui.connHintDismissedIssue !== 'UPDATE_REQUIRED';
    if (!canConnect || online) return false;
    if (this.aiNudgeActive) return true;
    if (this.directStatus().hasAnyDirect) return false;
    if (!issue) return false;
    const lostPair = !!this.ui.wasPaired || issue !== 'PAIRING_REQUIRED';
    if (lostPair) {
      return this.ui.connHintDismissedIssue !== issue;
    }
    if (this.ui.connHintDismissed) return false;
    return (Number(this.ui.openCount) || 0) <= 3;
  }

  renderStatus() {
    this.renderUpdates();
    this.$('library').hidden=!this.h.canOpenLibrary?.();
    const s = this.h.getStats();
    const highlights = this.h.getItems() || [];
    const n = highlights.length;
    const ex = this.h.getLookups?.('explain') || [];
    const tr = this.h.getLookups?.('translate') || [];
    const noteText = String(this.h.getNote?.() || '').trim();
    const combinedEvents = [
      ...highlights.map((it) => ({ ...it, action: it.action || 'highlight' })),
      ...ex,
      ...tr,
      ...(noteText ? [{ action: 'note', value: noteText }] : []),
    ];
    const counts = summarizeArticleCounts(combinedEvents, (id) => this.h.commentOf?.(id) || '');
    const online = this.h.isOnline();
    const direct = this.directStatus();
    const box = this.h.outbox();
    const canConnect = this.h.canConnectService?.();
    const canNative = this.h.canConnectNative?.();
    const issue = this.h.getConnectionIssue?.();
    const compat = this.h.getServiceCompatibility?.();
    if (online) {
      this.nativeConnectError = '';
      this.aiNudgeActive = false;
      this.closeSyncPopover();
      if (!this.ui.wasPaired) {
        this.ui.wasPaired = true;
        this.ui.connHintDismissedIssue = '';
        saveUI(this.ui);
      }
    }
    const showNote = this.shouldShowConnectionNote({ canConnect, online, issue });
    const noteBox = this.$('connectionNote');
    noteBox.hidden = !showNote;
    const updateReq = issue === 'UPDATE_REQUIRED';
    this.$('openConnectHelp').hidden = updateReq || !canNative;
    const footConnect = this.$('footConnect');
    if (footConnect) footConnect.hidden = !(canConnect && !online && !direct.hasAnyDirect && !!issue && !showNote);
    const unpaired = issue === 'PAIRING_REQUIRED';
    if (!this.connectingNative) {
      const titleEl = noteBox.querySelector('strong');
      if (titleEl) {
        titleEl.textContent = updateReq
          ? t('cf_conn_update_title', '请更新 ContextFlow 桌面端')
          : t('panel_conn_ready', '批注与导出可直接使用');
      }
      this.$('connectionHint').textContent = updateReq
        ? t('cf_conn_update_body', '当前桌面端版本（v$1）低于扩展要求（v$2+），请先更新桌面端以保持界面和能力一致（配置与笔记保留）。', compat?.serviceVersion || '?', compat?.requiredServiceVersion || '')
        : this.nativeConnectError
          || (unpaired
            ? t('cf_conn_hint_unpaired', '连接本地 ContextFlow 桌面端即可开启 AI 与笔记同步，不影响本地批注。')
            : t('cf_conn_hint_disconnected', '桌面端暂未连接。记录仍保存在本机，可复制或下载。'));
      this.$('connectService').textContent = updateReq
        ? t('cf_download_update_btn', '下载最新桌面端 ↗')
        : t('cf_connect_desktop', '连接桌面端');
    }
    const syncBackend = online ? (this.h.getSyncBackend?.() || '') : (direct.hasDirectSync ? direct.syncBackend : '');
    const syncMeta = this.syncTargetMeta(syncBackend, { needsReauth: !online && direct.needsVaultReauth });
    const syncBtn = this.$('sync');
    if (syncBtn) syncBtn.setAttribute('aria-label', syncMeta.aria);
    const syncTip = this.$('sync-tip');
    if (syncTip) syncTip.textContent = syncMeta.tip;
    if (!this.syncing && !this.syncLabelTimer) {
      const syncLabel = this.$('syncLabel');
      if (syncLabel) syncLabel.textContent = syncMeta.label;
    }
    const obsidianBtn = this.$('obsidianMd');
    if (obsidianBtn) obsidianBtn.hidden = Boolean((online && syncBackend) || (!online && direct.hasDirectSync));
    const localOnly = canConnect && !online && !direct.hasAnyDirect;
    const main = formatArticleCounts(counts, { localOnly });
    const details = n
      ? t('cf_stat_tiers', '精确 $1 · 文本匹配 $2 · 模糊恢复 $3', s.position, s.quote, s.fuzzy)
        + (s.orphan ? ` · ${t('cf_stat_unlocated', '未定位 $1', s.orphan)}` : '')
      : t('cf_stat_reanchor_tip', '点击重新定位正文记录');
    const storageTip = t('panel_storage_note', '编辑自动保存在浏览器；写入笔记软件请点击「同步」。');
    const directBits = [];
    if (!online && direct.directLlmReady) directBits.push(direct.caps?.directLlmModel || 'AI');
    if (!online && direct.caps?.vaultReady) directBits.push(direct.caps?.vaultName || (direct.caps?.vaultMode === 'markdown' ? 'Markdown' : 'Obsidian'));
    else if (!online && direct.caps?.vaultNeedsReauth) directBits.push(t('opt_dw_vault_reauth', '重新授权'));
    if (!online && direct.caps?.directSiYuanReady) directBits.push(t('cf_backend_siyuan', '思源笔记'));
    const connTip = canConnect
      ? (online
        ? t('cf_stat_tip_connected', '桌面端已连接')
        : direct.hasAnyDirect
          ? t('cf_direct_ready_tip', '免桌面端直连已就绪（$1）', directBits.join(' · '))
          : t('cf_stat_tip_local', '记录保存在本机；AI 与笔记同步需连接桌面端'))
      : (online ? t('cf_stat_tip_ai_ready', 'AI 通道可用') : t('cf_stat_tip_offline', '当前离线'));
    const ledOnline = online || direct.hasAnyDirect;
    this.$('stat').innerHTML = `<span class="stat-main">`
      + `<span class="led${ledOnline ? ' online' : ''}"></span><span>${main}</span>`
      + `${s.orphan ? `<span class="warn">${t('cf_stat_unlocated', '未定位 $1', s.orphan)}</span>` : ''}`
      + `${box && (!canConnect || online) ? `<span class="warn">${t('cf_stat_pending', '待发送 $1', box)}</span>` : ''}</span>`
      + `<span class="stat-tip" id="stat-tip" role="tooltip">${details}<br>${storageTip}<br>`
      + `${connTip} · ${t('cf_stat_reanchor_action', '点击重新定位')}</span>`;
    this.$('gn').textContent = n ? String(n) : '';
    // 总结没有"条数"，用一个克制的琥珀点表示已有内容，不再混用字符"·"。
    const hasBrief = (this.h.getLookups?.('summary') || []).some((e) => e.value);
    const hasNote = !!noteText;
    this.$('b-brief').classList.toggle('has-content', hasBrief);
    this.$('b-note').textContent = '';
    this.$('b-note').classList.toggle('has-content', hasNote);
    const running = ex.filter((e) => e.extra?.status === 'running').length;
    // 浮层关掉后，角标仍要诚实地告诉用户有任务在跑；用脉动点而不是“⋯”字符。
    this.$('b-records').textContent = n + ex.length + tr.length || '';
    this.$('b-records').classList.toggle('busy', running > 0);
    this.$('b-records').title = running ? tp('cf_running_count_one', 'cf_running_count', '$1 条正在生成', running) : '';
  }

  showUndo(label = t('panel_undo_deleted', '记录已删除')) {
    this.$('undoNotice').hidden = false;
    this.$('undoNotice').querySelector('span').textContent = label;
  }

  renderLookups(kind) { this.records.select(kind); }

  /** Keep streamed text outside the event model, exports, and offline storage. */
  renderLookupPreview(id, text = '') {
    if (text) this.lookupPreviews.set(id, text); else this.lookupPreviews.delete(id);
    const record = this.records.views.get(id)?.el;
    if (!record) return;
    let preview = record.querySelector('.stream-preview');
    if (!text) { preview?.remove(); return; }
    if (!preview) {
      preview = document.createElement('div'); preview.className = 'stream-preview';
      record.querySelector('.st').after(preview);
    }
    if (preview.textContent !== text) preview.textContent = text;
  }

  render() {
    if (this.disposed) return;
    this.renderStatus();
    if (this.open && this.tab === 'records') {
      this.records.render();
      for (const [id, text] of this.lookupPreviews) this.renderLookupPreview(id, text);
    }
  }

  /** Flushing belongs to the App; removal must not change remembered open state. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.events.dispose(); this.cancelResize?.();
    clearTimeout(this._hitTimer); clearTimeout(this.syncLabelTimer); clearTimeout(this._marginTimer);
    clearTimeout(this._toastTimer); clearTimeout(this._bumpTimer); clearTimeout(this._revisitTimer);
    this.restorePageAdjustments();
    if (this.rootMarginBefore !== null) {
      this.layoutRoot.style.marginRight = this.rootMarginBefore;
      this.layoutRoot.style.transition = this.rootTransitionBefore || '';
    } else if (this._marginRestorePending) this.layoutRoot.style.transition = this._marginTransitionRestore || '';
    this.rootMarginBefore = null; this.rootTransitionBefore = null; this._marginRestorePending = false;
    const editors = new Set([this.noteComposer, ...this.composers.values(), ...this.lookupComposers.values(),
      ...[...this.records.views.values()].map(view => view.composer)]);
    for (const editor of editors) clearTimeout(editor?.saveTimer);
    clearTimeout(this.settings?.toastTimer); clearTimeout(this.settings?.messageTimer);
    this.vaultRadar?.destroy?.();
    releaseThemeHost(this.sh.host); this.sh.host.remove();
  }
}

const setButtonContent = (el, iconName, label) => {
  el.innerHTML = `${icon(iconName)}<span>${label}</span>`;
};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
