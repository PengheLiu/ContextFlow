// ContextFlow 载体入口：划词翻译 / 解释 / 高亮批注 / 全文总结。
//
// 数据流：localStorage 本地镜像（秒开 + 离线）→ 本地服务 SQLite（事实源）→ 笔记（按天汇总）。
//
// 翻译与解释都**存进**本地事件流（要在面板里回看、要在原文留标记），但只有解释
// 参与同步 —— 翻译是纯机器输出，混进笔记会污染喂给 Agent 的信噪比。
// "存" 与 "同步" 是两件事，别把它们合并成一个开关。
//
// UI 分工：右侧停靠面板承载 翻译 / 解释 / 批注 / 总结 四个 tab（panel.js）；
// 页面上只留一个划词工具条和查询浮层。高亮与查询标记都走 CSS Custom Highlight
// API，零 DOM 侵入；点标记跳面板、点面板条目跳原文，双向定位。
// 锚点解析的分层统计显示在面板底栏 —— 那是验证三层降级是否真在工作的唯一手段，别去掉。
//
// 不是每个页面都是阅读页：工具条末端的「停用」把整个插件按页面 / 站点关掉
// （名单与恢复路径见 blocklist.js），boot() 会先查名单再决定要不要启动。

import { buildTextIndex, serializeRange, resolveAnchor, charOffsetOf, boundaryOffset }
  from '../core/anchor.js';
import { Highlighter, COLORS, DARK_COLORS, MARKS, supported } from '../core/highlight.js';
import * as api from '../core/api.js';
import { T, FLOAT, shadowHost, onPageTheme, pageTheme, releaseThemeHost } from './theme.js';
import { Panel } from './panel.js';
import { Popover, ticker } from './popover.js';
import { CommentPopover } from './comment-popover.js';
import { MarkDeleteControl } from './mark-delete.js';
import { SpatialTether } from './tether.js';
import { HoverPeek } from './hover-peek.js';
import { AnnotationMinimap } from './minimap.js';
import { openQuoteCardModal } from './quote-card.js';
import { icon } from './icons.js';
import { cleanQuestion, lookupKey, lookupId, normalizeLookupPart, hashKey } from '../core/lookupkey.js';
import { reconcile } from '../core/reconcile.js';
import {
  available as offlineAvailable, migrateArticleMirror, listOfflineEvents,
  saveOfflineEvents, tombstoneOfflineEvents, applyRemoteEvents, mutationStamp,
  saveOfflineAsset, getOfflineAsset,
  migrateArticleIdentity,
} from '../core/offline-store.js';
import { renderArticleMarkdown, safeMarkdownFilename, displayQuestion } from '../core/markdown.js';
import { summarizeArticleCounts, formatArticleCounts } from '../core/reading-records.js';
import { companionInfo, desktopDownloadUrl } from '../core/companion-info.js';
import { shouldShowRevisitBanner, normalizeProgressEntry } from '../core/reading-progress.js';
import { buildObsidianNewUri, openObsidianUri } from '../core/obsidian-uri.js';
import { formatVaultContextForPrompt } from '../core/vault-radar.js';
import { isEnglishLocale, t } from '../core/i18n.js';
import { assetIds, inlineAssetTokens, splitAssetDocument } from '../core/assets.js';
import { urlKey, articleIdentity, eventIdentityKey } from '../core/urlkey.js';
import { articleSession } from './article-session.js';
import { browserStorage } from '../core/browser-storage.js';
import { randomUUID } from '../core/uuid.js';
import {
  blockedScope, isQuietHost, blockPage, blockSite, showUnblockChip, BlockControl,
} from './blocklist.js';

export const EDITABLE_SELECTOR = 'input, textarea, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], [role="textbox"], .CodeMirror, .monaco-editor, .ProseMirror';

export function isEditableNode(node) {
  if (!node) return false;
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el) return false;
  if (el.isContentEditable === true) return true;
  return Boolean(el.closest?.(EDITABLE_SELECTOR));
}

const MIRROR = 'contextflow:v2:';

// 会在原文留标记的 action。直接由 MARKS 派生，避免两处各写一份而走形。
const MARKED = new Set(Object.keys(MARKS));

const mGet = (k) => { try { return JSON.parse(browserStorage().getItem(MIRROR + k) || '[]'); } catch { return []; } };
const mSet = (k, v) => { try { browserStorage().setItem(MIRROR + k, JSON.stringify(v)); } catch { /* 配额 */ } };

const TOOLBAR_CSS = `${FLOAT}
  .card{display:none;gap:3px;align-items:center;padding:5px 7px;border-radius:11px;
        background:${T.glassRaised};animation:cf-tb-in .24s ${T.spring}}
  @keyframes cf-tb-in{from{opacity:0;transform:translateY(5px) scale(.95)}to{opacity:1;transform:none}}
  .sw{position:relative;width:18px;height:22px;margin:0 1.5px;border-radius:5px;padding:0;
      border:1px solid rgba(20,20,19,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 3px rgba(0,0,0,.08);
      transition:transform .28s ${T.spring},border-color .16s ${T.easeOut},filter .16s ${T.easeOut},box-shadow .16s ${T.easeOut}}
  .sw::after{content:'';position:absolute;left:3px;right:3px;top:3px;height:3px;border-radius:2px;background:rgba(255,255,255,.42)}
  .sw:hover{transform:translateY(-2.5px) scale(1.08);border-color:${T.inkSoft};filter:saturate(1.12);box-shadow:0 4px 10px -3px rgba(0,0,0,.22)}
  .sw:active{transform:scale(.92);transition-duration:45ms;transition-timing-function:${T.pressEase}}
${Object.entries(COLORS).map(([name, color]) => `  .sw[data-c="${name}"]{background:${color}}`).join('\n')}
${Object.entries(DARK_COLORS).map(([name, color]) => `  :host([data-theme=dark]) .sw[data-c="${name}"]{background:${color};border-color:rgba(255,255,255,.18)}`).join('\n')}
  .sep{width:1px;height:20px;background:${T.line};margin:0 4px}
  .txt{display:inline-flex;align-items:center;gap:5px;min-height:30px;border-radius:7px;font-size:12.5px;font-weight:580;letter-spacing:-.01em;padding:5px 8px;background:transparent}
  .txt .ico{width:14px;height:14px;color:${T.quote};transition:color .16s ${T.easeOut},transform .26s ${T.spring}}
  .txt:hover .ico{color:${T.accent};transform:scale(1.08)}
  .txt.off{position:relative;padding:5px 7px}
  .txt.off .off-tip{
    position:absolute;right:0;bottom:calc(100% + 8px);z-index:2;
    padding:4px 8px;border:1px solid ${T.line};border-radius:6px;
    background:${T.paperRaised};color:${T.inkSoft};box-shadow:${T.shadowControl};
    font:540 11.5px/1.35 ${T.sans};white-space:nowrap;
    opacity:0;visibility:hidden;pointer-events:none;transform:translateY(3px);
    transition:opacity .14s ease,transform .14s ease,visibility .14s ease;
  }
  .txt.off:hover .off-tip,.txt.off:focus-visible .off-tip{opacity:1;visibility:visible;transform:none}
`;

export class App {
  constructor({ initialPanelOpen = null } = {}) {
    this.initialPanelOpen = typeof initialPanelOpen === 'boolean' ? initialPanelOpen : null;
    this.pendingPanelToggle = false;
    this.key = urlKey();
    this.identity = articleIdentity();
    this.articleUrl = this.identity.url || location.href;
    this.articleTitle = document.title || '';
    this.items = [...new Map([...(this.identity.legacyKey !== this.key ? mGet(this.identity.legacyKey) : []), ...mGet(this.key)]
      .filter(event => eventIdentityKey(event) === this.key).map(event => [event.id, { ...event, urlKey: this.key }])).values()];
    this.hl = new Highlighter();
    // 正文标记与 UI 用同一明暗判定源：页面实测背景，系统偏好只是兜底。
    this.unsubscribeTheme = onPageTheme((tone) => this.hl.setDark(tone === 'dark'));
    this.index = null;
    this.pos = new Map();          // id → 解析后的文档偏移，用于面板排序
    this.stats = { position: 0, quote: 0, fuzzy: 0, orphan: 0 };
    this.online = false;
    this.pendingCount = 0;
    this.timer = null;
    this.maxWaitTimer = null;
    this.anchoredTexts = new Map();
    this.lastObsidianSentAt = 0;
    this._offlineWarned = false;
    // 批注编辑器与右侧栏共用的即时草稿。事件记录仍是唯一持久化事实源；
    // 这里仅覆盖 500ms 防抖窗口，避免一边输入时另一边显示旧值。
    this.commentDrafts = new Map();
    // lookup id → 当前轮询的 AbortController。删除 pending 记录时用它中止轮询，
    // 也防止已经晚到的结果把已删除记录用稳定 id "复活"。
    this.lookupRuns = new Map();
    // 覆盖上传正文到轮询完成的整个提交窗口，避免连点重复排队。
    this.explainSubmissions = new Map();
    this.translationSubmissions = new Map();
    // v2.0 免桌面端直连能力快照与 Vault Radar 共鸣缓存
    this.directCaps = null;
    this.vaultRadarMatches = [];
    this._vaultRadarQuerySeq = 0;
    this._vaultRadarLoadedFor = '';
  }

  async start() {
    this.retired = false; this.suspended = false;
    if (blockedScope(this.articleUrl)) { this.stopped = true; return; }
    this.stopped = false;
    this.hl = new Highlighter();
    this.unsubscribeTheme?.();
    this.unsubscribeTheme = onPageTheme(tone => this.hl.setDark(tone === 'dark'));
    if (!supported()) return console.error('[ContextFlow] 浏览器不支持 CSS Custom Highlight API');
    if (offlineAvailable()) {
      const migration = await migrateArticleIdentity(this.identity);
      this.identityMigration = migration;
      await migrateArticleMirror(this.key, this.items);
      const durable = await listOfflineEvents(this.key);
      if (durable.length || !this.items.length) this.items = durable;
    }
    if (!this.isCurrentArticle()) return;
    // Do not expose editors until the private article store is readable. A
    // failed startup can then be retried without replacing uncommitted input.
    this.buildToolbar();
    this.markDelete = new MarkDeleteControl((id) => this.deleteMarked(id));
    this.blockMenu = new BlockControl((scope) => this.blockHere(scope));
    this.panel = new Panel(this.handlers());
    if (this.initialPanelOpen !== null) this.panel.toggle(this.initialPanelOpen, false);
    if (this.pendingPanelToggle) this.panel.toggle(!this.panel.open, false);
    this.pendingPanelToggle = false;
    this.tether = new SpatialTether({
      sourceRectOf: (id) => this.hl.anchorRectOf(id),
      sourceMetaOf: (id) => this.hl.anchorMetaOf(id),
      targetRectOf: (id) => this.panel?.recordRectOf?.(id) || null,
      colorOf: (id) => this.styleOf(id),
      panelBounds: () => this.panel?.panelBounds?.() || null,
    });
    this.hoverPeek = new HoverPeek({
      onRecolor: (id, color) => this.recolorHighlight(id, color),
      onOpen: (id) => this.openRecord(id),
      onAsk: (id) => this.askOnHighlight(id),
      onShareCard: (id) => this.openQuoteCard(id),
      onLocatePanel: (id) => this.focusRecordInPanel(id),
      onDelete: (id) => this.deleteMarked(id),
      onHoverChange: (id) => {
        if (id) {
          this.hl.setHover(id);
          this.panel?.setLinkedHover?.(id);
          this.tether?.preview(id);
        } else if (!this._pageHoverId) {
          this.hl.clearHover();
          this.panel?.setLinkedHover?.(null);
          this.tether?.clearPreview();
        }
      },
    });
    this.minimap = new AnnotationMinimap({
      onJump: (id) => this.jumpToRecord(id),
      onHover: (id) => {
        if (id) {
          this.hl.setHover(id);
          this.panel?.setLinkedHover?.(id);
          this.tether?.preview(id);
        } else {
          this.hl.clearHover();
          this.panel?.setLinkedHover?.(null);
          this.tether?.clearPreview();
        }
      },
    });
    const layout = this.panel.layoutState?.();
    if (layout) this.minimap.setRightOffset(layout.open ? layout.width : 0);
    this.reanchor();
    this.wire();
    this.resumePending();          // 接上刷新前没跑完的解释
    this.checkPendingJumpAndRevisit();
    if (this.panel.open) this.autoSummarize();   // 只恢复已有结果或生成入口，不发起 AI。
    // Local records are ready independently of a slow/offline companion. A
    // route switch must never wait for network reconciliation or asset upload.
    this.sync().then(() => { if (this.isCurrentArticle() && this.panel.open) this.autoSummarize(); }).catch(() => {});
    this.refreshCapabilities().catch(() => {});
    if (this.identityMigration?.ambiguous) this.panel.syncMsg('部分历史记录的文章归属无法确认，已原样保留在阅读库；不会自动合并或删除。');
    console.log('[ContextFlow] 就绪', { key: this.key, n: this.items.length, online: this.online });
  }

  isCurrentArticle() {
    if (this.retired || this.suspended || this.stopped || urlKey() !== this.key) {
      if (!this.retired && !this.stopped && urlKey() !== this.key) this.onRouteChange?.();
      return false;
    }
    this.articleTitle = document.title || this.articleTitle;
    return true;
  }

  suspend() {
    if (this.retired) return;
    this.suspended = true; this.hideTb(); this.markDelete?.hide(); this.hoverPeek?.hide(); this.tether?.hide(); this.hl.clear();
    if (this.panel?.sh?.host) { this.panel.sh.host.inert = true; this.panel.sh.host.setAttribute('aria-busy', 'true'); }
  }

  async flushForNavigation() {
    await this.panel?.flushEdits?.();
    // Shared drafts can outlive a blurred/closed composer for one debounce.
    await Promise.all([...this.commentDrafts].map(([id, value]) => this.commitCommentDraft(id, value, 'navigation')));
    if (this.noteDraft != null) { const value = this.noteDraft; await this.saveNote(value); if (this.noteDraft === value) this.noteDraft = null; }
    if (this.failedLocalEvents?.size) await this.persist([...this.failedLocalEvents.values()]);
    await Promise.all(this.localSaves || []);
  }

  guardUnsavedUnload(event) {
    const editors = [this.commentPop?.composer, this.panel?.noteComposer,
      ...(this.panel?.composers?.values?.() || []), ...(this.panel?.lookupComposers?.values?.() || [])];
    const unsaved = this.commentDrafts?.size || this.failedLocalEvents?.size || this.localSaves?.size
      || this.noteDraft != null || this.commentPop?.recoveryError || this.commentPop?.hasUnsettledAssets
      || editors.some(editor => editor?.dirty || editor?.blocks?.some(block => block.pending || block.error));
    if (!unsaved) return false;
    // Let the browser warn on an explicit reload/close; never refresh a host
    // page automatically to repair an invalidated extension context.
    event.preventDefault(); event.returnValue = '';
    return true;
  }

  navigationFailed(error) {
    if (this.panel?.sh?.host) { this.panel.sh.host.inert = false; this.panel.sh.host.removeAttribute('aria-busy'); }
    this.panel?.syncMsg?.(`上一页草稿尚未保存，暂未切换阅读记录：${error.message}。请保留此页，完成图片保存或复制内容备份。`, 'bad');
  }

  hasBackgroundWork() { return !!(this.lookupRuns.size || this.explainSubmissions.size || this.translationSubmissions.size || this.briefBusy); }

  deactivate() {
    this.retired = true; this.suspended = true;
    this._vaultRadarQuerySeq++;
    this.observer?.disconnect(); clearTimeout(this.timer); clearTimeout(this.maxWaitTimer); clearTimeout(this.autoSyncTimer); clearTimeout(this._jumpHoverTimer); clearTimeout(this._progressSaveTimer);
    this.timer = null; this.maxWaitTimer = null; this._progressSaveTimer = null;
    const cancelRaf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;
    if (this._hoverRaf) cancelRaf(this._hoverRaf);
    if (this._scrollRaf) cancelRaf(this._scrollRaf);
    if (this._resizeRaf) cancelRaf(this._resizeRaf);
    this._hoverRaf = 0; this._scrollRaf = 0; this._resizeRaf = 0; this._pageHoverId = null;
    for (const [target, type, listener, options] of this.pageListeners || []) target.removeEventListener(type, listener, options);
    this.pageListeners = [];
    this.unsubscribeTheme?.(); this.unsubscribeTheme = null;
    this.hl.clear(); this.hl._styleEl?.remove();
    this.commentPop?.dispose?.();
    for (const pop of Object.values(this.pops || {})) pop.dispose?.();
    this.tether?.dispose?.(); this.hoverPeek?.dispose?.(); this.minimap?.dispose?.();
    this.quoteCardModal?.close?.(); this.quoteCardModal = null;
    this.markDelete?.dispose?.(); this.blockMenu?.dispose?.(); this.panel?.dispose?.();
    const toolbarHost = this.tb?.getRootNode?.().host;
    releaseThemeHost(toolbarHost); toolbarHost?.remove();
    this.commentPop = null; this.pops = null; this.tether = null; this.hoverPeek = null; this.minimap = null;
    for (const url of this.assetUrls?.values?.() || []) URL.revokeObjectURL(url);
    this.assetUrls?.clear?.();
    // Background callbacks may persist their own article, but cannot repaint or
    // restore the root margin of a new page. This is not a canceled AI request.
    this.panel = { render() {}, renderStatus() {}, renderBrief() {}, renderLookupPreview() {}, syncMsg() {}, setVaultRadarMatches() {}, setVaultRadarReauth() {} };
  }

  /**
   * 切换现有面板。公开userscript重复执行时走这里，避免再次构造整套 UI。
   * DOM 尚未 ready 时先记下意图，Panel 创建后再应用。
   */
  togglePanel(forceOpen) {
    // 已停用的页面：重新执行userscript是用户的主动敲门，接住并给出恢复入口
    if (this.stopped) return showUnblockChip();
    if (this.panel) {
      this.panel.toggle(typeof forceOpen === 'boolean' ? forceOpen : undefined);
      return;
    }
    if (typeof forceOpen === 'boolean') {
      this.initialPanelOpen = forceOpen;
      this.pendingPanelToggle = false;
    } else if (this.initialPanelOpen !== null) {
      this.initialPanelOpen = !this.initialPanelOpen;
    } else {
      this.pendingPanelToggle = !this.pendingPanelToggle;
    }
  }

  handlers() {
    return {
      getItems: () => this.items.filter((e) => e.action === 'highlight'),
      getStats: () => this.stats,
      getNote: () => this.noteDraft ?? this.noteItem()?.value ?? '',
      isOnline: () => this.online,
      getDirectCapabilities: () => this.directCaps,
      onAskWithVault: (matches) => this.askWithVaultRadar(matches),
      onReauthVault: () => this.reauthAndRefreshVault(),
      onConnectVault: () => this.openConnectionSettings?.(),
      canConnectNative: () => typeof this.connectDesktopNative === 'function',
      onConnectNative: async () => { await this.connectDesktopNative?.(); await this.refreshConnection(); },
      canConnectService: () => typeof this.openConnectionSettings === 'function',
      getConnectionIssue: () => this.connectionIssue,
      getServiceCompatibility: () => this.serviceCompatibility,
      onOpenConnection: () => this.openConnectionSettings?.(),
      canOpenLibrary: () => typeof this.openReadingLibrary==='function',
      onOpenLibrary: () => this.openReadingLibrary?.(),
      getUpdateState: () => this.getExtensionUpdates?.(),
      canOpenUpdate: () => typeof this.openUpdateSettings === 'function',
      onOpenUpdate: () => this.openUpdateSettings?.(),
      onConfigurationSaved: () => this.refreshConnection(),
      outbox: () => this.pendingCount,
      positionOf: (id) => this.pos.get(id) ?? Number.MAX_SAFE_INTEGER,
      isOrphan: (id) => !this.hl.has(id),
      colorOf: (id) => COLORS[this.items.find((e) => e.id === id)?.color] ?? COLORS.yellow,
      commentOf: (id) => this.commentValue(id),
      isCommentEditing: (id) => this.editingCommentId === id && !!this.commentPop?.open$,
      onCommentInput: (id, v) => this.updateCommentDraft(id, v, 'panel'),
      onCommentChange: (id, v) => this.commitCommentDraft(id, v, 'panel'),
      onNoteInput: (v) => { this.noteDraft = String(v ?? ''); },
      onNoteChange: async (v) => { await this.saveNote(v); if (this.noteDraft === v) this.noteDraft = null; },
      getLookupSupplement: (id) => this.items.find((e) => e.id === id)?.extra?.supplement ?? '',
      onLookupSupplementInput: (id, v) => this.updateLookupSupplement(id, v, false, 'panel'),
      onLookupSupplementChange: (id, v) => this.updateLookupSupplement(id, v, true, 'panel'),
      onAsset: (file) => this.addAsset(file),
      resolveAsset: (id) => this.resolveAsset(id),
      onDelete: (id) => this.deleteHighlight(id),
      onLocate: (id) => this.locate(id),
      onRecordHover: (id, on) => {
        if (on && id) {
          this.hl.setHover(id);
          this.panel?.setLinkedHover(id);
          this.tether?.preview(id);
        } else {
          this.hl.clearHover();
          this.panel?.setLinkedHover(null);
          this.tether?.clearPreview(id || null);
        }
      },
      onRecolorHighlight: (id, color) => this.recolorHighlight(id, color),
      onAskHighlight: (id) => this.askOnHighlight(id),
      onShareCard: (id) => this.openQuoteCard(id),
      onStepRecord: (delta) => this.stepRecord(delta),
      onLayoutChange: ({ open, width }) => {
        this.minimap?.setRightOffset(open ? width : 0);
        if (!open) this.tether?.hide();
        else this.tether?.draw();
      },
      onPanelScroll: () => this.tether?.draw(),
      api,
      onReanchor: () => this.reanchor(),
      // 只做筛选，排序统一交给 panel 的 byPosition（见 core/order.js）
      getLookups: (kind) => this.items.filter((e) => e.action === kind && !e.deletedAt),
      onDeleteLookup: (id) => this.deleteLookup(id),
      onUndoDelete: () => this.undoDelete(),
      onOpenRecord: (id) => this.openRecord(id),
      onCopyAnswer: (text) => this.copyText(text),
      onCancelLookup: (id) => this.cancelLookup(id),
      onCancelSummary: () => this.cancelSummary(),
      onFlushEdits: () => this.flushInlineEdits(),
      // Panel 构造时会恢复“上次保持展开”的状态；把速览放到微任务，
      // 等 this.panel 完成赋值后再执行，避免刷新时访问尚未挂载的 panel。
      onOpen: () => queueMicrotask(() => { this.autoSummarize(); void this.refreshVaultRadar(); }),
      onSummarize: (fresh) => this.autoSummarize(fresh),
      onRetryLookup: (id) => this.retryLookup(id),
      onCopyMarkdown: () => this.copyMarkdown(),
      onDownloadMarkdown: () => this.downloadMarkdown(),
      onSendToObsidian: () => this.sendToObsidian(),
      onReviewAction: (action) => this.onReviewAction?.(action),
      getSyncBackend: () => this.online ? (this.serviceConfig?.sync?.backend || '') : '',
      onSync: async () => {
        if (!this.online && this.hasDirectSync()) {
          return this.syncDirect();
        }
        await this.flushInlineEdits();
        await api.flushAssets();
        // Another autosave may already hold a queue lease. Wait for its ack,
        // otherwise /sync can run before the last edit reaches the companion.
        const deadline = Date.now() + 8000;
        do {
          await api.flushOutbox();
          if (!await api.outboxSize(this.key)) break;
          if (Date.now() >= deadline) throw new Error('记录已保存在浏览器，但仍有内容待发送；请检查本地服务，稍后再次同步。');
          await new Promise(resolve => setTimeout(resolve, 120));
        } while (true);
        const r = await api.sync(this.key);
        await this.sync();          // 同步后回读，刷新「待同步」计数
        if (r && (r.inserted || r.updated)) this.noteExportSuccess();
        return r;
      },
      onBlock: (scope) => this.blockHere(scope),
    };
  }

  // ---------- 停用 ----------

  /**
   * 用户主动停用：落名单 → 就地撤下 → 弹恢复卡片。
   * 卡片既是确认（看得见"已停用"），也是唯一的反悔出口。
   */
  blockHere(scope) {
    if (scope === 'site') blockSite();
    else blockPage();
    this.stop();
    showUnblockChip(scope);
  }

  /**
   * 就地停用：撤下注入的全部 UI 与标记，但**不刷新页面** ——
   * 被停用的往往不是阅读页（管理后台、编辑器），刷新可能丢掉用户正在编辑的状态。
   * document 上的监听器无法逐个摘除，靠 this.stopped 让残余处理器立即返回；
   * 轮询中的查询直接中止，晚到的结果不该写回一个已经停用的页面。
   */
  stop() {
    this.stopped = true;
    this.observer?.disconnect();
    clearTimeout(this.timer);
    clearTimeout(this.maxWaitTimer);
    this.timer = null;
    this.maxWaitTimer = null;
    clearTimeout(this.autoSyncTimer);
    clearTimeout(this._jumpHoverTimer);
    clearTimeout(this._progressSaveTimer);
    this._progressSaveTimer = null;
    const cancelRaf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;
    if (this._hoverRaf) cancelRaf(this._hoverRaf);
    if (this._scrollRaf) cancelRaf(this._scrollRaf);
    if (this._resizeRaf) cancelRaf(this._resizeRaf);
    this._hoverRaf = 0; this._scrollRaf = 0; this._resizeRaf = 0; this._pageHoverId = null;
    for (const ctl of this.lookupRuns.values()) ctl.abort();
    this.lookupRuns.clear();
    this.briefController?.abort();
    for (const run of this.translationSubmissions.values()) {
      run.canceled = true;
      run.controller?.abort();
    }
    this.translationSubmissions.clear();
    this._vaultRadarQuerySeq++;
    this.unsubscribeTheme?.(); this.unsubscribeTheme = null;
    for (const [target, type, listener, options] of this.pageListeners || []) target.removeEventListener(type, listener, options);
    this.pageListeners = [];
    // 停用 / 重载插件前先提交未落盘的批注，不能丢掉最后 500ms 内的输入。
    this.commentPop?.close();
    for (const pop of Object.values(this.pops || {})) pop.close();
    this.tether?.dispose?.(); this.hoverPeek?.dispose?.(); this.minimap?.dispose?.();
    this.quoteCardModal?.close?.(); this.quoteCardModal = null;
    this.tether = null; this.hoverPeek = null; this.minimap = null;
    for (const url of this.assetUrls?.values?.() || []) URL.revokeObjectURL(url);
    this.assetUrls?.clear?.();
    this.hl.clear();
    // push 模式的面板给 <html> 挂过 margin-right 挤开正文 —— 面板要撤了，
    // 正文必须还回去，否则页面留着一条永远填不上的右白边。
    // 不走 panel.toggle(false)：那会把「面板展开」的记忆也改掉，停用不该动它。
    this.panel?.restorePageAdjustments?.();
    if (this.panel?.rootMarginBefore != null) {
      const root = document.documentElement;
      root.style.marginRight = this.panel.rootMarginBefore;
      root.style.transition = this.panel.rootTransitionBefore || '';
      this.panel.rootMarginBefore = null;
      this.panel.rootTransitionBefore = null;
    }
    // 我们注入的所有宿主元素（工具条、面板、浮层、恢复卡片）都带 data-contextflow
    // 标记，head 里那份高亮样式表也一样 —— 一网打尽，页面上不留痕
    document.querySelectorAll('[data-contextflow]').forEach((el) => el.remove());
    console.log('[ContextFlow] 已停用，恢复方式见恢复卡片或重新运行脚本');
  }

  // ---------- 服务对账 ----------
  hasDirectLlm() {
    return !this.online && Boolean(this.directCaps?.directLlmReady) && typeof this.streamDirectLlm === 'function';
  }

  hasDirectAi() {
    return this.online || this.hasDirectLlm();
  }

  hasDirectVaultSync() {
    return !this.online
      && Boolean(this.directCaps?.vaultReady || this.directCaps?.vaultNeedsReauth)
      && typeof this.syncDirectVault === 'function';
  }

  hasDirectSiYuanSync() {
    return !this.online
      && Boolean(this.directCaps?.directSiYuanReady)
      && typeof this.syncDirectSiYuan === 'function';
  }

  hasDirectSync() {
    return this.hasDirectVaultSync() || this.hasDirectSiYuanSync();
  }

  articleExcerpt(maxChars = 6000) {
    if (typeof document === 'undefined' || !document.body) return '';
    if (!this.index) {
      try { this.index = buildTextIndex(document.body); } catch { /* ignore */ }
    }
    const indexed = this.index?.text || '';
    if (indexed) return indexed.slice(0, maxChars);
    return String(document.body?.innerText || document.body?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxChars);
  }

  directConversationHistory(maxTurns = 6) {
    const turns = [];
    const doneItems = this.items
      .filter((e) => !e.deletedAt && e.value && (e.action === 'summary' || e.action === 'explain'))
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      .slice(-maxTurns);
    for (const ev of doneItems) {
      if (ev.action === 'summary') {
        turns.push({ role: 'user', content: '请总结这篇文章的核心内容。' });
        turns.push({ role: 'assistant', content: String(ev.value).slice(0, 1200) });
      } else {
        const q = ev.extra?.question ? `${ev.text ? `「${String(ev.text).slice(0, 200)}」` : ''} ${ev.extra.question}` : String(ev.text || '').slice(0, 240);
        if (q.trim()) {
          turns.push({ role: 'user', content: q.trim() });
          turns.push({ role: 'assistant', content: String(ev.value).slice(0, 1200) });
        }
      }
    }
    return turns;
  }

  async refreshCapabilities() {
    if (this.retired || this.stopped || typeof this.getCapabilities !== 'function') return null;
    try {
      const caps = await this.getCapabilities();
      if (!this.isCurrentArticle()) return null;
      this.directCaps = caps && typeof caps === 'object' ? caps : null;
      this.panel?.renderStatus?.();
      if (this.directCaps?.vaultReady || this.directCaps?.vaultNeedsReauth) {
        void this.refreshVaultRadar();
      } else {
        this.vaultRadarMatches = [];
        this.panel?.setVaultRadarMatches?.([], { configured: false, needsReauth: false });
      }
      if (this.panel?.open && !this.briefBusy) {
        const hasBrief = this.items.some((e) => e.action === 'summary' && e.value && !e.deletedAt);
        if (!hasBrief && this.hasDirectLlm()) {
          this.panel.renderBrief({
            state: 'idle',
            text: t('cf_brief_on_demand', '按需生成文章要点。生成时会发送正文给你配置的模型或 Agent，可能产生费用。'),
            retry: true,
            initial: true,
          });
        }
      }
      return this.directCaps;
    } catch {
      return null;
    }
  }

  async refreshVaultRadar({ force = false } = {}) {
    if (this.retired || this.stopped || typeof this.queryVaultRadar !== 'function') return null;
    const caps = this.directCaps;
    if (!caps) return null;
    if (caps.vaultNeedsReauth && !caps.vaultReady) {
      this.vaultRadarMatches = [];
      this.panel?.setVaultRadarReauth?.(caps.vaultName || '');
      return null;
    }
    if (!caps.vaultReady) {
      this.vaultRadarMatches = [];
      this.panel?.setVaultRadarMatches?.([], { configured: false, needsReauth: false });
      return null;
    }
    if (!force && this._vaultRadarLoadedFor === this.key && this.vaultRadarMatches.length) {
      return this.vaultRadarMatches;
    }
    const seq = ++this._vaultRadarQuerySeq;
    const mode = caps.vaultMode === 'markdown' ? 'markdown' : 'obsidian';
    try {
      const res = await this.queryVaultRadar({
        mode,
        title: this.articleTitle || document.title || '',
        url: this.articleUrl || location.href,
        urlKey: this.key,
        text: this.articleExcerpt(6000),
        limit: 5,
      });
      if (!this.isCurrentArticle() || seq !== this._vaultRadarQuerySeq) return null;
      if (!res || typeof res !== 'object') return null;
      if (res.needsReauth && (!Array.isArray(res.matches) || !res.matches.length)) {
        this.vaultRadarMatches = [];
        this.panel?.setVaultRadarReauth?.(res.vaultName || caps.vaultName || '');
        return null;
      }
      const matches = Array.isArray(res.matches) ? res.matches : [];
      this.vaultRadarMatches = matches;
      this._vaultRadarLoadedFor = this.key;
      this.panel?.setVaultRadarMatches?.(matches, {
        configured: res.configured !== false,
        needsReauth: Boolean(res.needsReauth),
      });
      return matches;
    } catch {
      return null;
    }
  }

  async reauthAndRefreshVault() {
    if (typeof this.reauthDirectVault !== 'function') {
      this.openConnectionSettings?.();
      return null;
    }
    const mode = this.directCaps?.vaultMode === 'markdown' ? 'markdown' : 'obsidian';
    const res = await this.reauthDirectVault({ mode, intent: 'reauth' });
    await this.refreshCapabilities();
    if (res?.ok) {
      await this.refreshVaultRadar({ force: true });
    }
    return res;
  }

  async syncDirect() {
    await this.flushInlineEdits();
    if (this.localSaves?.size) await Promise.all(this.localSaves);

    if (this.hasDirectVaultSync()) {
      const mode = this.directCaps?.vaultMode === 'markdown' ? 'markdown' : 'obsidian';
      const includeCleanArticle = Boolean(this.directCaps?.includeCleanArticle);
      const syncPayload = {
        urlKey: this.key,
        mode,
        includeCleanArticle,
        article: {
          urlKey: this.key,
          title: this.articleTitle,
          url: this.articleUrl,
          ...(includeCleanArticle ? { text: this.articleExcerpt(50000) } : {}),
        },
        locale: isEnglishLocale() ? 'en' : 'zh',
      };

      if (this.directCaps?.vaultNeedsReauth && !this.directCaps?.vaultReady) {
        if (typeof this.reauthDirectVault !== 'function') {
          throw Object.assign(new Error('文件夹授权已失效，请在扩展设置页重新授权'), { code: 'NEEDS_REAUTH' });
        }
        const reauth = await this.reauthDirectVault({ mode, intent: 'reauth' });
        if (!reauth?.ok) {
          return { cancelled: true, backend: mode, articles: 0, inserted: 0, updated: 0 };
        }
        await this.refreshCapabilities();
      }

      const invokeVaultSync = async () => {
        try {
          return await this.syncDirectVault(syncPayload);
        } catch (err) {
          if (err?.code === 'NEEDS_REAUTH') {
            return { ok: false, code: 'NEEDS_REAUTH', error: err.message };
          }
          throw err;
        }
      };

      let res = await invokeVaultSync();
      if (res && res.ok === false && res.code === 'NEEDS_REAUTH' && typeof this.reauthDirectVault === 'function') {
        const reauth = await this.reauthDirectVault({ mode, intent: 'reauth' });
        if (!reauth?.ok) {
          return { cancelled: true, backend: mode, articles: 0, inserted: 0, updated: 0 };
        }
        await this.refreshCapabilities();
        res = await invokeVaultSync();
      }

      if (res && res.ok === false) {
        throw Object.assign(new Error(res.error || '同步到笔记库失败'), { code: res.code || 'VAULT_SYNC_ERROR' });
      }

      const normalized = {
        ...(res || {}),
        backend: res?.backend || mode,
        articles: res?.articles ?? 1,
        files: res?.files?.length ? res.files : [res?.fileName].filter(Boolean),
      };
      if (normalized.inserted || normalized.updated || normalized.clipChanged) {
        this.noteExportSuccess();
      }
      void this.refreshVaultRadar({ force: true });
      return normalized;
    }

    if (this.hasDirectSiYuanSync()) {
      const res = await this.syncDirectSiYuan(this.key);
      const normalized = {
        ...(res || {}),
        backend: 'siyuan',
        articles: res?.articles ?? 1,
        docs: res?.docs?.length ? res.docs : (res?.docId ? [this.articleTitle || res.docId] : []),
      };
      if (normalized.inserted || normalized.updated) {
        this.noteExportSuccess();
      }
      return normalized;
    }

    throw Object.assign(new Error('尚未配置免桌面端同步目标'), { code: 'NO_VAULT_TARGET' });
  }

  async refreshConnection() {
    if (this.stopped) return;
    await Promise.all([this.sync(), this.refreshCapabilities()]);
    if (this.stopped) return;
    void this.refreshVaultRadar({ force: true });
    if (this.briefBusy) return;
    const hasBrief = this.items.some((event) => event.action === 'summary' && event.value && !event.deletedAt);
    if (!hasBrief && (this.online || this.hasDirectLlm())) this.panel.renderBrief({
      state: 'idle', text: this.online && this.serviceInfo?.explainConfigured === false
        ? '服务已连接。可先同步笔记，需要 AI 时再配置模型。'
        : '连接与配置已更新。需要时点击生成速览，不会因重新连接自动调用模型。',
      configure: this.online && this.serviceInfo?.explainConfigured === false,
      retry: !this.online || this.serviceInfo?.explainConfigured !== false, initial: true,
    });
  }

  async sync() {
    if (this.syncing) return this.syncing;
    this.syncing = this.reconcileService();
    try { await this.syncing; } finally { this.syncing = null; }
  }

  async reconcileService() {
    try {
      this.serviceInfo = await api.health();
      this.online = true;
      const compat = companionInfo(this.serviceInfo, { extensionVersion: this.extensionVersion || '' });
      this.serviceCompatibility = compat;
      this.connectionIssue = compat.updateRequired ? 'UPDATE_REQUIRED' : null;
      this._offlineWarned = false;
      try {
        if (typeof api.getConfig === 'function') this.serviceConfig = await api.getConfig();
      } catch { /* mocked or limited transport */ }
      await api.flushAssets();
      const flushed = await api.flushOutbox();
      if (flushed) console.log(`[ContextFlow] 补发 ${flushed} 条积压`);
      // 取数据前先记下本地都有哪些 id：await 期间用户可能又划了一条，
      // 那条服务端还没有，不能被当成"服务端已删"抹掉。
      const localBefore = new Set(this.items.map((e) => e.id));
      const remote = await api.fetchEvents(this.key);
      const pending = await api.outboxSize(this.key);
      this.pendingCount = pending;
      this.items = reconcile(this.items, remote, { pending, localBefore });
      if (offlineAvailable()) {
        await applyRemoteEvents(remote);
        // 把 reconcile 保住的请求期新增/本地 pending 同样写回 durable store，再吸收其他 tab。
        await saveOfflineEvents(this.items, { queue: false });
        this.items = await listOfflineEvents(this.key);
      }
      mSet(this.key, this.items);
      this.reanchor();
    } catch (e) {
      this.online = false;
      this.serviceCompatibility = null;
      this.connectionIssue = e.code || 'SERVICE_UNAVAILABLE';
      if (!this._offlineWarned && this.connectionIssue !== 'PAIRING_REQUIRED') {
        this._offlineWarned = true;
        console.debug?.('[ContextFlow] 离线模式：', e.message);
      }
    }
    this.panel.render();
    if (!this.retired && this.identityMigration?.deferred) {
      try { this.identityMigration = await migrateArticleIdentity(this.identity); } catch { /* durable alias reads remain available */ }
    }
  }

  /**
   * 把正文交给服务端，作为该文章连续对话的首条消息。
   *
   * **按需上传**，不在页面加载时做。原先是每次加载都传，结果库里堆了一堆
   * Google 搜索页、GitHub、Reddit 的全文 —— 那些页面用户一个字都没标注，
   * 正文却已经存进去了。既浪费，也存了用户没要求存的内容。
   * 现在只在真的要翻译/解释时才传。
   *
   * 直接复用 reanchor 建好的归一化索引 —— 那本来就是"整篇正文的纯文本"，
   * 没必要再写一套抽取逻辑（也不会和锚定用的文本口径不一致）。
   * 本地按内容指纹去重，所以重复调用只有第一次走网络；懒加载补齐后
   * 指纹会变，正文自然重传、对话重开。
   */
  async uploadArticle() {
    if (!this.index && document.body) this.index = buildTextIndex(document.body);
    const text = this.index?.text;
    if (!text || text.length < 200) return;        // 太短的页面没有上下文价值
    if (this.articleHash === this.hashOf(text)) return;
    try {
      const r = await api.putArticle({
        urlKey: this.key, title: this.articleTitle, url: this.articleUrl, text,
      });
      this.articleHash = this.hashOf(text);
      if (r.changed) {
        console.log(`[ContextFlow] 已上传正文 ${r.chars} 字符${r.truncated ? '（已截断）' : ''}`);
      }
    } catch (e) {
      console.warn('[ContextFlow] 正文上传失败，翻译/解释将没有全文上下文：', e.message);
    }
  }

  /** 便宜的本地指纹，只用来避免重复上传，不参与服务端去重 */
  hashOf(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = ((h ^ s.charCodeAt(i)) * 0x01000193) >>> 0;
    return `${s.length}:${h.toString(16)}`;
  }

  persist(events) {
    const stamped = events.map((event) => {
      const next = mutationStamp(event);
      Object.assign(event, next);
      return event;
    });
    mSet(this.key, this.items);
    // api.pushEvents 会把事件与 queued operation 原子写入 IDB，再尝试网络发送。
    let saved, failed;
    const local = new Promise((resolve, reject) => { saved = resolve; failed = reject; });
    let localSaved = false;
    const markLocalSaved = () => {
      localSaved = true;
      for (const event of stamped) this.failedLocalEvents?.delete(event.id);
      saved();
    };
    api.pushEvents(stamped, { onLocalSaved: markLocalSaved }).then(async (ok) => {
      markLocalSaved(); // 非 IndexedDB 载体的兼容兜底。
      this.pendingCount = await api.outboxSize(this.key);
      if (ok !== this.online) { this.online = ok; this.panel.renderStatus(); }
      if (ok && this.serviceInfo?.autoSync && stamped.some(e => e.action !== 'translate' && e.extra?.status !== 'running')) {
        this.scheduleAutoSync();
      }
    }).catch((error) => {
      if (!localSaved) {
        this.failedLocalEvents ??= new Map();
        for (const event of stamped) this.failedLocalEvents.set(event.id, event);
      }
      failed(error);
      this.panel?.syncMsg?.(localSaved ? `记录已保存在浏览器，但服务状态暂无法确认：${error.message}`
        : `浏览器保存失败，请保留当前页面并复制内容备份：${error.message}`, 'bad');
    });
    // 其余即时高亮入口可能不等待；错误已在上方显示，不产生未处理的拒绝。
    local.catch(() => {});
    this.localSaves ??= new Set(); this.localSaves.add(local);
    local.then(() => this.localSaves.delete(local), () => this.localSaves.delete(local));
    return local;
  }

  // ---------- 锚定 ----------
  hasAnchoredRecords() {
    return this.items.some((it) => !it.deletedAt && it.anchor && (it.action === 'highlight' || MARKED.has(it.action)));
  }

  needsReanchorFromMutation() {
    if (!this.hasAnchoredRecords()) return false;
    if (this.stats.orphan > 0) return true;
    for (const it of this.items) {
      if (it.deletedAt || !it.anchor) continue;
      const isHl = it.action === 'highlight';
      if (!isHl && !MARKED.has(it.action)) continue;
      const range = this.hl.items.get(it.id)?.range;
      if (!range || range.collapsed) return true;
      if (!range.startContainer?.isConnected || !range.endContainer?.isConnected) return true;
      const current = String(range);
      if (!current.trim()) return true;
      const prev = this.anchoredTexts?.get(it.id);
      if (prev != null && current !== prev) return true;
    }
    return false;
  }

  reanchor({ fromMutation = false } = {}) {
    clearTimeout(this.timer); this.timer = null;
    clearTimeout(this.maxWaitTimer); this.maxWaitTimer = null;
    if (!this.isCurrentArticle()) return;
    // 零批注页面直接 O(1) 短路：不扫描 document.body，避免超长正文页无谓消耗 CPU。
    if (!this.hasAnchoredRecords()) {
      this.markDelete?.hide();
      this.index = null;
      this.stats = { position: 0, quote: 0, fuzzy: 0, orphan: 0 };
      this.hl.items.clear();
      this.pos.clear();
      this.anchoredTexts?.clear();
      this.hl.render();
      this.panel?.render();
      this.refreshMinimap();
      return;
    }
    // 全部锚点均已连接且内容未变时，跳过与批注无关的高频 DOM 变动扫描。
    if (fromMutation && !this.needsReanchorFromMutation()) return;
    this.markDelete?.hide();        // range 即将全部重建，旧坐标失效
    this.index = buildTextIndex(document.body);
    this.stats = { position: 0, quote: 0, fuzzy: 0, orphan: 0 };
    this.hl.items.clear();
    this.pos.clear();
    this.anchoredTexts ??= new Map();
    this.anchoredTexts.clear();
    for (const it of this.items) {
      if (it.deletedAt || !it.anchor) continue;
      const isHl = it.action === 'highlight';
      // 解释 / 翻译也要在原文留标记，才能点原文跳回右侧条目
      if (!isHl && !MARKED.has(it.action)) continue;
      const res = resolveAnchor(it.anchor, this.index);
      if (res) {
        // 统计只算高亮：状态栏 ok/n 的分母是高亮条数，混入查询记录会出现 5/3 这种数
        if (isHl) this.stats[res.tier]++;
        // 还没拿到结果的画成 pending 样式（更浅），一眼能分出"在跑"与"已回来"
        // #14：写过批注的高亮叠加 1px 细下划线，与纯高亮一目了然
        this.hl.set(it.id, res.range,
          isHl ? (it.color || 'yellow') : (it.value ? it.action : 'pending'),
          { noted: isHl && Boolean(String(this.commentValue(it.id) || '').trim()) });
        this.anchoredTexts.set(it.id, String(res.range));
        // 用解析出的真实位置排序，而不是存下来的旧偏移 —— 页面改版后旧偏移会乱序
        this.pos.set(it.id, charOffsetOf(this.index, res.range.startContainer, res.range.startOffset)
          ?? it.anchor.start ?? 0);
      } else {
        if (isHl) this.stats.orphan++;
        this.pos.set(it.id, it.anchor.start ?? Number.MAX_SAFE_INTEGER);
      }
    }
    this.hl.render();
    this.panel?.render();
    this.refreshMinimap();
    this.tryApplyPendingJump();
  }

  scheduleReanchor() {
    if (!this.isCurrentArticle() || !this.hasAnchoredRecords()) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.reanchor({ fromMutation: true }), 400);
    // 高频局部 DOM 刷新（例如每 150ms 更新的计数器）会反复重置防抖，设置 1200ms 最长等待上限避免饿死。
    if (!this.maxWaitTimer) {
      this.maxWaitTimer = setTimeout(() => this.reanchor({ fromMutation: true }), 1200);
    }
  }

  scheduleAutoSync() {
    if (!this.isCurrentArticle()) return;
    clearTimeout(this.autoSyncTimer);
    this.autoSyncTimer = setTimeout(() => {
      if (!this.isCurrentArticle() || !this.online || !this.serviceInfo?.autoSync || this.panel?.syncing) return;
      this.panel?.doSync?.({ quiet: true })?.catch?.(() => {});
    }, 2500);
  }

  noteItem() { return this.items.find((e) => e.action === 'note'); }
  commentFor(id) { return this.items.find((e) => e.action === 'comment' && e.parentId === id && !e.deletedAt); }
  commentValue(id) {
    return this.commentDrafts.has(id) ? this.commentDrafts.get(id) : (this.commentFor(id)?.value ?? '');
  }

  /** 原位编辑器惰性创建；输入、持久化、关闭三条路径都回到 App 统一分发。 */
  commentTipFor() {
    if (this.commentPop) return this.commentPop;
    this.commentPop = new CommentPopover({
      onInput: (id, v) => this.updateCommentDraft(id, v, 'popover'),
      onCommit: (id, v) => this.commitCommentDraft(id, v, 'popover'),
      onDone: (id) => {
        this.panel?.pulseBadge?.();
        this.panel?.showToast?.(t('cf_toast_comment_saved', '已保存批注'), {
          actionLabel: t('cf_toast_view_sidebar', '在侧栏查看'),
          onAction: () => this.panel?.focusItem?.(id),
        });
      },
      onAsset: (file) => this.addAsset(file),
      resolveAsset: (id) => this.resolveAsset(id),
      onCopyDraft: (id, value) => this.copyCommentDraft(id, value),
      onDownloadDraft: (id, value) => this.downloadCommentDraft(id, value),
      onClose: (id) => {
        if (this.editingCommentId === id) this.editingCommentId = null;
        this.panel?.markCommentEditing(id, false);
      },
    });
    return this.commentPop;
  }

  openCommentEditor(item, rect) {
    if (!item) return;
    this.hoverPeek?.hide();
    const prev = this.editingCommentId;
    const tip = this.commentTipFor();
    tip.open(rect, {
      id: item.id, source: item.text || '', value: this.commentValue(item.id),
    });
    // The previous editor may still own a pending image. Keep its identity and
    // sidebar marker until it is safe to switch, including late asset callbacks.
    if (!tip.open$ || tip.id !== item.id) return false;
    if (prev && prev !== item.id) this.panel?.markCommentEditing(prev, false);
    this.editingCommentId = item.id;
    this.panel?.markCommentEditing(item.id, true);
    return true;
  }

  /**
   * 任一编辑入口的每次按键都先写共享草稿，并立即镜像到另一处；真正持久化由各入口
   * 的 500ms 防抖 / blur 触发 commitCommentDraft，避免按键级网络写入。
   */
  updateCommentDraft(id, raw, source) {
    const value = String(raw ?? '');
    this.commentDrafts.set(id, value);
    if (source === 'panel') this.commentPop?.setValue(id, value);
    else this.panel?.updateCommentDraft(id, value);
  }

  async commitCommentDraft(id, raw, source) {
    this.updateCommentDraft(id, raw, source);
    await this.saveComment(id, raw);
    // 共享草稿只覆盖防抖窗口；落盘后继续以事件记录为唯一事实源，
    // 后续同步进来的更新就不会被一份永久驻留的本地草稿遮住。
    if (this.commentDrafts.get(id) === String(raw ?? '')) {
      this.commentDrafts.delete(id);
      this.commentPop?.markSaved(id, raw);
    }
    this.hl.setNoted(id, Boolean(String(raw ?? '').trim()));
    this.panel?.renderStatus();
    this.refreshMinimap();
  }

  async addAsset(file) {
    const asset = await saveOfflineAsset(file);
    if (!this.assetUrls?.has(asset.id)) {
      this.assetUrls ??= new Map();
      this.assetUrls.set(asset.id, URL.createObjectURL(asset.blob));
    }
    // 本地落盘就是成功；服务没开时保留 uploadedAt=0，下一次 sync() 会补传。
    api.pushAsset(asset).catch((e) => console.warn('[ContextFlow] 附件暂未上传：', e.message));
    return { id: asset.id, alt: file?.name?.replace(/\.[^.]+$/, '') || '截图' };
  }

  async resolveAsset(id) {
    this.assetUrls ??= new Map();
    if (this.assetUrls.has(id)) return this.assetUrls.get(id);
    let asset = await getOfflineAsset(id);
    if (!asset && this.online) {
      try { asset = await api.fetchAsset(id); } catch { /* 服务端也没有：由编辑器显示占位 */ }
    }
    if (!asset?.blob) return null;
    const url = URL.createObjectURL(asset.blob);
    this.assetUrls.set(id, url);
    return url;
  }

  updateLookupSupplement(id, raw, commit, source) {
    const ev = this.items.find((e) => e.id === id);
    if (!ev) return;
    const supplement = String(raw ?? '');
    ev.extra = { ...(ev.extra || {}), supplement };
    mSet(this.key, this.items);
    if (source === 'panel') this.pops?.explain?.setSupplementValue(id, supplement);
    else this.panel?.updateLookupSupplement(id, supplement);
    if (commit) return this.persist([ev]);
  }

  locate(id) {
    const rect = this.hl.rectOf(id);
    if (!rect) return;
    this.stepCursorId = id;
    this.hoverPeek?.hide();
    // 优先让 Range 所在元素自行进入视口：它能同时处理 window 和正文内部滚动容器。
    // 极少数 Range 没有可滚动元素时，再退回页面级坐标定位。
    if (!this.hl.scrollIntoView(id)) {
      scrollTo({ top: scrollY + rect.top - innerHeight * 0.35, behavior: 'smooth' });
    }
    this.hl.flash(id);
    this.tether?.lock(id, 1800);
  }

  styleOf(id) {
    const ev = this.items.find((e) => e.id === id && !e.deletedAt);
    if (!ev) return 'yellow';
    return ev.action === 'highlight' ? (ev.color || 'yellow') : ev.action;
  }

  plainPreview(raw, fallback = '') {
    const blocks = splitAssetDocument(String(raw || ''));
    const text = blocks.map((b) => (b.type === 'image' ? `[图片: ${b.alt || '截图'}]` : b.value))
      .join(' ').replace(/\s+/g, ' ').trim();
    return text || String(fallback || '').replace(/\s+/g, ' ').trim();
  }

  peekDataFor(id) {
    const ev = this.items.find((e) => e.id === id && !e.deletedAt);
    if (!ev) return null;
    if (ev.action === 'highlight') {
      return {
        kind: 'highlight',
        color: ev.color || 'yellow',
        preview: this.plainPreview(this.commentValue(id), ''),
      };
    }
    return {
      kind: ev.action,
      color: ev.action,
      preview: this.plainPreview(ev.value, ev.extra?.progress || ev.extra?.error || ''),
    };
  }

  recolorHighlight(id, color) {
    if (!this.isCurrentArticle() || !(color in COLORS)) return;
    const ev = this.items.find((e) => e.id === id && e.action === 'highlight' && !e.deletedAt);
    if (!ev || (ev.color || 'yellow') === color) return;
    ev.color = color;
    const range = this.hl.rangeOf(id);
    if (range) {
      this.hl.set(id, range, color);
      this.hl.render();
    }
    this.persist([ev]);
    this.panel?.render?.();
    this.refreshMinimap();
    this.tether?.draw();
  }

  askOnHighlight(id) {
    if (!this.isCurrentArticle()) return;
    const ev = this.items.find((e) => e.id === id && !e.deletedAt);
    if (!ev) return;
    const range = this.hl.rangeOf(id);
    if (!range) {
      this.panel?.syncMsg?.('原文暂未定位，无法就该段发起解释。', 'bad');
      return;
    }
    this.hoverPeek?.hide();
    this.locate(id);
    this.doExplain(range);
  }

  focusRecordInPanel(id) {
    const it = this.items.find((x) => x.id === id && !x.deletedAt);
    if (!it) return;
    this.stepCursorId = id;
    if (MARKED.has(it.action)) this.panel?.focusLookup?.(it.action, id);
    else this.panel?.focusItem?.(id);
    this.tether?.lock(id, 1800);
  }

  jumpToRecord(id) {
    if (!this.isCurrentArticle() || !id) return;
    this.locate(id);
    if (this.panel?.open && this.panel.tab === 'records' && !this.panel.settingsOpen) {
      const el = this.panel.records?.reveal?.(id);
      el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      this.panel.setLinkedHover?.(id);
      clearTimeout(this._jumpHoverTimer);
      this._jumpHoverTimer = setTimeout(() => { if (!this._pageHoverId) this.panel?.setLinkedHover?.(null); }, 1400);
    }
    this.tether?.lock(id, 1800);
  }

  orderedLocatedIds() {
    return this.items
      .filter((e) => !e.deletedAt && (e.action === 'highlight' || MARKED.has(e.action)) && this.hl.has(e.id))
      .sort((a, b) => (this.pos.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (this.pos.get(b.id) ?? Number.MAX_SAFE_INTEGER)
        || (a.createdAt || 0) - (b.createdAt || 0))
      .map((e) => e.id);
  }

  stepRecord(delta = 1) {
    if (!this.isCurrentArticle()) return;
    const ids = this.orderedLocatedIds();
    if (!ids.length) return;
    let idx = this.stepCursorId ? ids.indexOf(this.stepCursorId) : -1;
    if (idx < 0) {
      const inView = this.hl.idsInViewport();
      idx = ids.findIndex((id) => inView.has(id));
    }
    const nextIdx = idx < 0
      ? (delta >= 0 ? 0 : ids.length - 1)
      : (idx + delta + ids.length) % ids.length;
    this.jumpToRecord(ids[nextIdx]);
  }

  syncViewportState() {
    if (!this.isCurrentArticle()) return;
    const active = this.hl.idsInViewport();
    this.panel?.setViewportActive?.(active);
    this.minimap?.setActiveIds?.(active);
  }

  refreshMinimap() {
    if (!this.minimap || this.stopped || this.retired) return;
    const doc = document.documentElement;
    const sh = Math.max(globalThis.innerHeight || 800, doc?.scrollHeight || document.body?.scrollHeight || 800);
    const sy = Math.max(0, globalThis.scrollY || doc?.scrollTop || 0);
    const ids = this.orderedLocatedIds();
    const entries = [];
    for (const id of ids) {
      const ev = this.items.find((e) => e.id === id);
      const rect = this.hl.rectOf(id);
      if (!ev || !rect) continue;
      const absTop = sy + rect.top + rect.height / 2;
      const ratio = Math.max(0, Math.min(1, absTop / sh));
      const label = ev.action === 'highlight'
        ? this.plainPreview(this.commentValue(id), ev.text)
        : ev.action === 'explain'
          ? (ev.extra?.question ? `问：${ev.extra.question}` : this.plainPreview(ev.value, ev.text))
          : this.plainPreview(ev.value, ev.text);
      entries.push({
        id,
        ratio,
        style: ev.action === 'highlight' ? (ev.color || 'yellow') : ev.action,
        kind: ev.action,
        label,
      });
    }
    this.minimap.render(entries);
    this.syncViewportState();
  }

  // ---------- 划词工具条 ----------
  buildToolbar() {
    const sh = shadowHost('toolbar', TOOLBAR_CSS, 2147483647);
    sh.innerHTML += `<div class="card r" id="tb" role="toolbar" aria-label="${t('cf_toolbar_aria', '选中文本操作')}">
      ${Object.keys(COLORS).map((c) =>
        `<button class="sw" data-c="${c}" title="${t('btn_highlight_title', '高亮')}" aria-label="${c} ${t('btn_highlight_title', '高亮')}"></button>`).join('')}
      <span class="sep" aria-hidden="true"></span>
      <button class="txt" data-a="comment" title="${t('cf_tb_comment_tip', '高亮并写批注')}">${icon('comment')}<span>${t('btn_annotate', '批注')}</span></button>
      <button class="txt" data-a="explain" title="${t('cf_tb_explain_tip', '就这段内容提问')}">${icon('explain')}<span>${t('btn_explain', '解释')}</span></button>
      <button class="txt" data-a="translate" title="${t('cf_tb_translate_tip', '翻译选中文本')}">${icon('translate')}<span>${t('btn_translate', '翻译')}</span></button>
      <span class="sep" aria-hidden="true"></span>
      <button class="txt off" data-a="disable" title="${t('btn_disable_site', '在此页 / 此站停用')}" aria-label="${t('btn_disable_site', '在此页 / 此站停用')}">${icon('power')}<span class="off-tip" role="tooltip">${t('btn_disable_site', '在此页 / 此站停用')}</span></button>
    </div>`;
    this.tb = sh.getElementById('tb');
    // mousedown + preventDefault：点击若走 click 事件，选区已被清掉
    this.tb.addEventListener('mousedown', (e) => {
      const b = e.target.closest?.('button');
      if (!b) return;
      e.preventDefault();
      if (b.dataset.a === 'disable') {
        // 停用不需要选区，菜单锚定在按钮自身；工具条先留着，方便看清菜单贴着谁
        this.blockMenu?.show(b.getBoundingClientRect());
        return;
      }
      const sel = getSelection();
      if (!sel || sel.isCollapsed) return;
      const range = sel.getRangeAt(0).cloneRange();
      if (b.dataset.c) this.addHighlight(range, b.dataset.c);
      else if (b.dataset.a === 'comment') this.addHighlight(range, 'yellow', true);
      else if (b.dataset.a === 'explain') this.doExplain(range);
      else this.doTranslate(range);
    });
  }

  wire() {
    this.pageListeners = [];
    const listen = (target, type, fn, options) => { target.addEventListener(type, fn, options); this.pageListeners.push([target, type, fn, options]); };
    const win = document.defaultView || globalThis;
    listen(win, 'beforeunload', event => this.guardUnsavedUnload(event));
    listen(document, 'mouseup', (e) => setTimeout(() => {
      if (!this.isCurrentArticle()) return;
      if (isEditableNode(e?.target)) return this.hideTb();
      const sel = getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return this.hideTb();
      const range = sel.getRangeAt(0);
      if (String(range).replace(/\s+/g, '').length < 2) return this.hideTb();
      if (
        isEditableNode(sel.anchorNode)
        || isEditableNode(sel.focusNode)
        || isEditableNode(range.startContainer)
        || isEditableNode(range.endContainer)
        || isEditableNode(range.commonAncestorContainer)
      ) return this.hideTb();
      const a = range.commonAncestorContainer;
      const el = a.nodeType === 1 ? a : a.parentElement;
      if (el?.closest?.('[data-contextflow]')) return this.hideTb();
      const r = range.getBoundingClientRect();
      this.tb.style.display = 'flex';
      // 居中贴在选区上方；上方不够再翻到下方。高度也要量 —— 图标化后工具条
      // 不再恒高，写死偏移会压住第一行文字。
      const box = this.tb.getBoundingClientRect();
      const width = box.width || 292, height = box.height || 48;
      const center = r.left + r.width / 2;
      const left = Math.min(Math.max(8, center - width / 2), Math.max(8, innerWidth - width - 8));
      const above = r.top - height - 10;
      const top = above >= 8 ? above : Math.min(r.bottom + 10, Math.max(8, innerHeight - height - 8));
      this.tb.style.left = `${Math.round(left)}px`;
      this.tb.style.top = `${Math.round(top)}px`;
    }, 0));

    // 翻译面板是常驻的（由 × 或点击页面空白关闭），滚动只收工具条并更新视口同步状态
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
    listen(win, 'scroll', () => {
      this.hideTb();
      if (!this._scrollRaf) {
        this._scrollRaf = raf(() => { this._scrollRaf = 0; this.syncViewportState(); });
      }
      this.scheduleProgressSave();
    }, { passive: true });
    listen(win, 'pagehide', () => this.flushProgressSave());
    listen(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') this.flushProgressSave(); });

    listen(win, 'resize', () => {
      if (!this._resizeRaf) {
        this._resizeRaf = raf(() => { this._resizeRaf = 0; this.refreshMinimap(); });
      }
    }, { passive: true });

    // 正文标记悬停联动：同步点亮侧栏对应卡、连起虚线，并按需浮出悬停微卡
    let lastMove = null;
    listen(document, 'mousemove', (e) => {
      if (!this.isCurrentArticle() || !this.hl.items.size) return;
      if (e.buttons) return;
      if (e.target?.closest?.('[data-contextflow]')) {
        this._pageHoverId = null;
        return;
      }
      lastMove = { x: e.clientX, y: e.clientY };
      if (this._hoverRaf) return;
      this._hoverRaf = raf(() => {
        this._hoverRaf = 0;
        if (!this.isCurrentArticle() || !lastMove) return;
        const sel = getSelection();
        if (sel && !sel.isCollapsed) return;
        const id = this.hl.hitTest(lastMove.x, lastMove.y);
        if (id === this._pageHoverId) return;
        this._pageHoverId = id;
        if (id) {
          this.hl.setHover(id);
          this.panel?.setLinkedHover?.(id);
          this.tether?.preview(id);
          const busyPop = (this.commentPop?.open$ && this.commentPop.id === id)
            || this.pops?.explain?.open$ || this.pops?.translate?.open$
            || this.markDelete?.id === id;
          if (!busyPop) {
            const data = this.peekDataFor(id);
            const rect = this.hl.anchorRectOf(id) || this.hl.rectOf(id);
            if (data && rect) this.hoverPeek?.scheduleShow(id, rect, data, 240);
          }
        } else {
          this.hoverPeek?.scheduleHide(200);
          if (!this.hoverPeek?.pointerInside) {
            this.hl.clearHover();
            this.panel?.setLinkedHover?.(null);
            this.tether?.clearPreview();
          }
        }
      });
    }, { passive: true });

    // 批注快速步进：Alt+[ 上一条，Alt+] 下一条
    listen(document, 'keydown', (e) => {
      if (!this.isCurrentArticle() || !e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code !== 'BracketLeft' && e.code !== 'BracketRight') return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (t?.closest?.('[data-contextflow]')) return;
      e.preventDefault();
      this.stepRecord(e.code === 'BracketRight' ? 1 : -1);
    });

    listen(document, 'click', (e) => {
      if (!this.isCurrentArticle()) return;
      if (e.target?.closest?.('[data-contextflow]')) return;
      const targetEl = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
      if (targetEl?.closest?.('a, button, summary, input, select, textarea')) return;
      if (!getSelection()?.isCollapsed) { this.markDelete?.hide(); return; }
      const id = this.hl.hitTest(e.clientX, e.clientY);
      if (!id) { this.markDelete?.hide(); return; }
      this.stepCursorId = id;
      this.hl.flash(id, 600);
      // 侧栏收起时点击高亮不暴力推开 360px 侧栏，改为原地弹出轻量 HoverPeek 微卡；
      // 用户想展开侧栏时，点微卡里的「侧栏」再定位展开。
      if (!this.panel?.open) {
        this.markDelete?.hide();
        const data = this.peekDataFor(id);
        const rect = this.hl.anchorRectOf(id) || this.hl.rectOf(id);
        if (data && rect) this.hoverPeek?.show(id, rect, data);
        return;
      }
      this.hoverPeek?.hide();
      // 命中的可能是高亮，也可能是解释/翻译标记 —— 后者得切到对应 tab，
      // 否则跳去批注 tab 而那里根本没有这一条，表现为"点了没反应"
      const it = this.items.find((x) => x.id === id);
      const act = it?.action;
      if (MARKED.has(act)) this.panel.focusLookup(act, id);
      else this.panel.focusItem(id);
      this.tether?.lock(id, 1800);

      // 打开 push 模式面板会挤窄正文并触发换行；必须等下一帧再量最后一个视觉碎片，
      // 否则 × 会停在重排前的旧坐标。
      requestAnimationFrame(() => {
        if (!this.isCurrentArticle()) return;
        if (!this.hl.has(id) || !this.items.some((x) => x.id === id)) return;
        const rect = this.hl.endRectOf(id);
        if (!rect) return this.markDelete?.hide();
        const label = act === 'highlight' ? t('cf_del_hl', '删除此高亮')
          : act === 'translate' ? t('cf_del_tr', '删除此翻译记录') : t('cf_del_ex', '删除此解释记录');
        this.markDelete?.show(id, rect, label);
      });
    });

    this.observer = new MutationObserver((muts) => {
      if (!this.hasAnchoredRecords()) return;
      for (const m of muts) {
        const t = m.target, el = t.nodeType === 1 ? t : t.parentElement;
        if (el?.closest?.('[data-contextflow]')) continue;   // 忽略自己造成的变动
        return this.scheduleReanchor();
      }
    });
    this.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  hideTb() { if (this.tb) this.tb.style.display = 'none'; }

  /**
   * 延后到当前手势结束再收工具条。
   * 工具条按钮走 mousedown（为保住选区），若在 mousedown 里同步隐藏按钮，
   * 松手时它已不在布局中，浏览器只能把 click 派发到指针下方的页面元素 ——
   * 于是任何「target 是否属于 [data-contextflow]」的判断都会误判成「点了外面」。
   */
  hideTbSoon() { setTimeout(() => this.hideTb(), 0); }

  // ---------- 高亮 / 评论 / 总结 ----------
  addHighlight(range, color, openComment = false) {
    if (!this.isCurrentArticle()) return;
    // 选区会在持久化前被清掉，原位编辑器所需的坐标必须先快照。
    const commentRect = openComment ? range.getBoundingClientRect() : null;
    // 必须用**新鲜**索引序列化。旧索引是 reanchor() 时建的，若期间 MathJax/懒加载
    // 改过文本节点内容，节点内偏移就整体错位，序列化出的 exact 会两端各差几个字符
    // （实测症状：'have increasingly evolved' 存成 'e increasingly evolve'）。
    this.index = buildTextIndex(document.body);
    const anchor = serializeRange(range, this.index);
    if (!anchor) return console.warn('[ContextFlow] 选区不在正文索引内，未记录');

    // 自检：开了词边界吸附后，引文**本就可能比选区长**（补齐了半个词），
    // 所以判据从"相等"改为"包含"。不包含才说明偏移映射有问题。
    const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
    const sel = norm(String(range));
    if (sel && !norm(anchor.exact).includes(sel)) {
      console.warn('[ContextFlow] 引文未包含选区，偏移映射可能有误\n'
        + `  选区: ${JSON.stringify(sel.slice(0, 80))}\n`
        + `  引文: ${JSON.stringify(norm(anchor.exact).slice(0, 80))}`);
    }
    const ev = {
      id: randomUUID(), urlKey: this.key, url: this.articleUrl,
      title: this.articleTitle, action: 'highlight', text: anchor.exact,
      value: null, color, anchor, parentId: null, createdAt: Date.now(),
    };
    this.items.push(ev);
    this.persist([ev]);
    getSelection()?.removeAllRanges();
    this.hideTbSoon();
    this.reanchor();
    this.panel?.pulseBadge?.();
    // 批注从原文旁开始写，不再强制展开右栏、打断阅读视线；右栏仍会实时拿到同一草稿。
    if (openComment) {
      this.openCommentEditor(ev, commentRect);
    } else if (this.panel && !this.panel.open && !this._firstHighlightGuided) {
      this._firstHighlightGuided = true;
      this.panel.showToast?.(
        t('cf_toast_first_highlight', '已保存高亮 · 展开侧栏查看 1px 连线与导出'),
        {
          duration: 5000,
          actionLabel: t('cf_toast_open_sidebar', '展开侧栏'),
          onAction: () => {
            this.panel?.toggle?.(true);
            this.panel?.select?.('records');
            this.tether?.lock?.(ev.id, 1800);
          },
        },
      );
    }
  }

  saveComment(highlightId, raw) {
    const body = (raw ?? '').trim();
    const parent = this.items.find((e) => e.id === highlightId);
    if (!parent || parent.deletedAt) return; // delayed blur/paste after deletion
    let c = this.commentFor(highlightId);
    if (!c) {
      if (!body) return;
      c = {
        id: randomUUID(), urlKey: this.key, url: this.articleUrl,
        title: this.articleTitle, action: 'comment', text: parent?.text ?? null,
        value: body, color: null, anchor: parent?.anchor ?? null,
        parentId: highlightId, createdAt: Date.now(),
      };
      this.items.push(c);
    } else {
      // 显式重试时，即使内存中的文字相同，也要重做落盘；上次可能因配额失败。
      c.value = body;
      if (!body) c.deletedAt = Date.now();
    }
    const saved = this.persist([c]);
    if (c.deletedAt) this.items = this.items.filter((e) => e.id !== c.id);
    return saved;
  }

  /** 原文上的 × 统一分派到已有删除路径，不复制状态/API 逻辑 */
  deleteMarked(id) {
    const it = this.items.find((e) => e.id === id);
    if (!it) return;
    if (it.action === 'highlight') this.deleteHighlight(id);
    else if (MARKED.has(it.action)) this.deleteLookup(id);
  }

  async deleteHighlight(id) {
    this.markDelete?.hide();
    this.hoverPeek?.hide();
    this.tether?.unlock();
    this.tether?.clearPreview(id);
    if (this.editingCommentId === id) this.commentPop?.close(false);
    const draft = this.commentDrafts.get(id);
    this.commentDrafts.delete(id);
    const h = this.items.find((e) => e.id === id);
    const c = this.commentFor(id);
    const dead = [h, c].filter(Boolean);
    if (!h) return;
    const restore = structuredClone(dead);
    if (draft !== undefined) {
      const comment = restore.find(e => e.action === 'comment');
      if (comment) comment.value = draft;
      else if (draft.trim()) restore.push({ ...h, id: randomUUID(), action: 'comment', parentId: id, value: draft, color: null });
    }
    this.items = this.items.filter((e) => e.id !== id && e.id !== c?.id);
    mSet(this.key, this.items);
    await this.recordDeletion(dead, restore);
    this.reanchor();
  }

  async deleteLookup(id) {
    this.markDelete?.hide();
    this.hoverPeek?.hide();
    this.tether?.unlock();
    this.tether?.clearPreview(id);
    const ev = this.items.find((e) => e.id === id);
    if (!ev) return;
    const jobId = ev?.extra?.jobId;
    // 中止浏览器侧的轮询；服务端作业也 best-effort 取消，别让已删除的问题继续耗额度
    this.lookupRuns.get(id)?.abort();
    this.lookupRuns.delete(id);
    if (ev) this.explainSubmissions.delete(lookupKey(ev));
    if (jobId) api.cancelJob(jobId);
    this.items = this.items.filter((e) => e.id !== id);
    mSet(this.key, this.items);
    await this.recordDeletion([ev]);
    if (this.watching === id) this.tipFor('explain').close();
    this.reanchor();          // 顺带抹掉原文上的标记
  }

  async recordDeletion(events, restore = structuredClone(events)) {
    const entry = { events: restore, at: Date.now() };
    // A stack allows multiple deletions to be recovered in reverse order.
    this.deletedRecords ??= [];
    this.deletedRecords.push(entry);
    if (this.deletedRecords.length > 20) this.deletedRecords.shift();
    try {
      if (offlineAvailable()) {
        const dead = await tombstoneOfflineEvents(events);
        entry.at = Math.max(entry.at, ...dead.map(e => e.updatedAt || 0));
        api.flushOutbox().catch(() => {});
      } else await Promise.all(events.map(e => api.deleteEvent(e)));
      entry.ready = true;
      this.panel?.showUndo?.(events.some(e => e.action === 'highlight')
        ? t('cf_undo_del_comment', '已删除批注 · 可撤销')
        : t('cf_undo_del_record', '已删除记录 · 可撤销'));
    } catch (error) {
      this.deletedRecords = this.deletedRecords.filter(e => e !== entry);
      this.items.push(...restore); this.reanchor();
      throw error;
    }
  }

  async undoDelete() {
    const entry = this.deletedRecords?.at(-1);
    if (!entry?.ready) return;
    const restored = entry.events.map(e => ({ ...structuredClone(e), deletedAt: null,
      updatedAt: Math.max(Date.now(), entry.at + 1, (e.updatedAt || 0) + 1),
      ...(e.extra?.status === 'running' ? { extra: { ...e.extra, status: 'canceled', jobId: null, progress: '', error: '' } } : {}),
    }));
    const before = this.items;
    this.items = [...this.items.filter(e => !restored.some(r => r.id === e.id)), ...restored];
    try { await this.persist(restored); }
    catch (error) { this.items = before; this.reanchor(); throw error; }
    this.deletedRecords.pop(); this.reanchor();
    if (this.deletedRecords.length) queueMicrotask(() => this.panel?.showUndo?.('记录已恢复 · 还可撤销上一次删除'));
    this.panel?.syncMsg?.('记录已恢复，原文定位与笔记同步会一并更新。', 'ok');
    return this.deletedRecords.length;
  }

  openRecord(id) {
    const event = this.items.find(e => e.id === id && !e.deletedAt);
    if (!event) return;
    const range = this.hl.items.get(id)?.range;
    if (!range) {
      this.panel?.syncMsg?.('原文暂未定位，仍可在阅读记录中编辑、重试和复制。', 'bad'); return;
    }
    this.locate(id);
    if (event.action === 'highlight') return this.openCommentEditor(event, range.getBoundingClientRect());
    if (event.action === 'translate') {
      this.tipFor('translate').open(range.getBoundingClientRect()).answer(event.value || '尚无翻译结果'); return;
    }
    this.doExplain(range);
    const pop = this.tipFor('explain');
    if (event.value) pop.answer(event.value);
    pop.focus(displayQuestion(event.extra) || '').supplement?.(id, event.extra?.supplement || '');
    this.syncExplainSubmit(pop);
  }

  // ---------- P1-2：阅读库定位回原文 & 回访上次位置 ----------

  currentScrollMetrics() {
    const doc = document.documentElement;
    const scrollY = Math.max(0, Math.round(window.scrollY || doc?.scrollTop || 0));
    const maxScroll = Math.max(0, (doc?.scrollHeight || 0) - (window.innerHeight || 0));
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
    return { lastScrollRatio: Number(ratio.toFixed(4)), lastScrollY: scrollY };
  }

  scheduleProgressSave() {
    if (!this.isCurrentArticle() || this._progressSaveTimer) return;
    if (summarizeArticleCounts(this.items, (id) => this.commentValue(id)).units <= 0) return;
    this._progressSaveTimer = setTimeout(() => {
      this._progressSaveTimer = null;
      this.flushProgressSave();
    }, 1500);
  }

  flushProgressSave({ promptedAt = null } = {}) {
    if (this.retired || this.stopped) return;
    const counts = summarizeArticleCounts(this.items, (id) => this.commentValue(id));
    if (counts.units <= 0) return;
    const { lastScrollRatio, lastScrollY } = this.currentScrollMetrics();
    const prevPrompted = this._revisitPromptedAt || 0;
    const nextPrompted = promptedAt != null ? promptedAt : prevPrompted;
    this._revisitPromptedAt = nextPrompted;
    const entry = {
      lastScrollRatio,
      lastScrollY,
      lastVisitedAt: Date.now(),
      lastPromptedAt: nextPrompted,
    };
    if (typeof this.saveReadingProgress === 'function') {
      this.saveReadingProgress(this.key, entry).catch(() => {});
    } else {
      try { browserStorage().setItem(`contextflow:prog:${this.key}`, JSON.stringify(entry)); } catch { /* ignore */ }
    }
  }

  async checkPendingJumpAndRevisit() {
    if (this.retired || this.stopped || !this.panel) return;
    // 1. 消费从「我的阅读库」跳转带来的目标记录（Text Fragment 之外的精确锚点定位 + 闪烁）
    let pending = null;
    if (typeof this.consumePendingJump === 'function') {
      try { pending = await this.consumePendingJump(this.key); } catch { /* ignore */ }
    }
    if (!pending) {
      try {
        const raw = globalThis.sessionStorage?.getItem('contextflow:pending-jump');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.urlKey === this.key) {
            pending = { recordId: parsed.recordId || '', text: parsed.text || '' };
            globalThis.sessionStorage.removeItem('contextflow:pending-jump');
          }
        }
      } catch { /* ignore */ }
    }
    if (pending && (pending.recordId || pending.text)) {
      this._pendingJump = pending;
      this.tryApplyPendingJump();
    }

    // 2. 读取上次阅读进度：仅当当前文章存在至少 1 条真实批注/高亮/AI记录（counts.units > 0），
    //    且距上次访问 >= 6 小时、不在顶部时，才显示 1 行回访提示（6s 自动收起，每篇每天最多 1 次）。
    if (this._revisitChecked) return;
    this._revisitChecked = true;
    const counts = summarizeArticleCounts(this.items, (id) => this.commentValue(id));
    if (counts.units <= 0) return;
    let prev = null;
    if (typeof this.getReadingProgress === 'function') {
      try { prev = await this.getReadingProgress(this.key); } catch { /* ignore */ }
    } else {
      try {
        const raw = browserStorage().getItem(`contextflow:prog:${this.key}`);
        if (raw) prev = normalizeProgressEntry(JSON.parse(raw));
      } catch { /* ignore */ }
    }
    const now = Date.now();
    this._revisitPromptedAt = prev?.lastPromptedAt || 0;
    if (!this._pendingJump && prev && shouldShowRevisitBanner(prev, { now })) {
      const countLabel = formatArticleCounts(counts, { localOnly: false, emptyLocal: false });
      this._revisitPromptedAt = now;
      this.flushProgressSave({ promptedAt: now });
      this.panel?.showRevisitBanner?.({
        countLabel,
        onReturn: () => {
          const doc = document.documentElement;
          const maxScroll = Math.max(0, (doc?.scrollHeight || 0) - (window.innerHeight || 0));
          const targetY = maxScroll > 0 && prev.lastScrollRatio > 0
            ? Math.round(prev.lastScrollRatio * maxScroll)
            : prev.lastScrollY;
          const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo?.({ top: Math.max(0, targetY), behavior: reduced ? 'auto' : 'smooth' });
        },
      });
    } else if (!prev) {
      // 首次访问（且已有批注）记录时间戳，不打扰用户
      this.flushProgressSave();
    }
  }

  tryApplyPendingJump() {
    if (!this._pendingJump || this.retired || this.stopped) return false;
    const { recordId, text } = this._pendingJump;
    let targetId = recordId && this.hl.items.has(recordId) ? recordId : '';
    if (!targetId && text) {
      const needle = String(text).replace(/\s+/g, ' ').trim();
      const hit = this.items.find((e) => !e.deletedAt && this.hl.items.has(e.id)
        && String(e.text || '').replace(/\s+/g, ' ').trim().includes(needle.slice(0, 32)));
      if (hit) targetId = hit.id;
    }
    if (!targetId) return false;
    this._pendingJump = null;
    this.hl.jump(targetId);
    return true;
  }

  async cancelLookup(id) {
    const event = this.items.find(e => e.id === id);
    if (!event || event.extra?.status !== 'running') return;
    this.lookupRuns.get(id)?.abort();
    this.lookupRuns.delete(id);
    this.explainSubmissions.delete(lookupKey(event));
    const jobId = event.extra?.jobId;
    this.patchLookup(id, { status: 'canceled', progress: '', error: '', jobId: null });
    if (jobId) api.cancelJob(jobId);
    if (this.watching === id && this.pops?.explain?.open$) {
      const pop = this.pops.explain;
      if (event.value) pop.answer(event.value).foot('已取消重新生成，保留原答案');
      else pop.body('已取消，可重新提问。').foot('');
    }
    this.syncExplainSubmit();
  }

  saveNote(body) {
    let n = this.noteItem();
    if (!n) {
      // id 由 urlKey 派生：同一篇文章的笔记始终 upsert 同一行，不会越写越多
      n = {
        id: `note:2:${hashKey(this.key)}`, urlKey: this.key, url: this.articleUrl,
        title: this.articleTitle, action: 'note', text: null, value: body,
        color: null, anchor: null, parentId: null, createdAt: Date.now(),
      };
      this.items.push(n);
    } else {
      // Retrying an unchanged draft must retry durability after a failed save.
      n.value = body;
    }
    const saved = this.persist([n]);
    this.panel.renderStatus();
    return saved;
  }

  async flushInlineEdits() {
    const supplement = this.pops?.explain?.supplementComposer;
    if ([this.commentPop?.composer, supplement].some(editor => editor?.blocks?.some(block => block.pending || block.error))) {
      throw new Error('原位面板中有图片尚未保存完成，请等待完成或移除失败图片后重试。');
    }
    if (await this.commentPop?.commit() === false) throw new Error('原位批注尚未保存成功，请先重试保存或复制备份。');
    await supplement?.commit();
  }

  // ---------- 划词查询：翻译 / 解释 ----------

  /** 两个浮层惰性创建，避免未用到的功能也注入 DOM */
  tipFor(kind) {
    this.pops ??= {};
    if (this.pops[kind]) return this.pops[kind];
    return (this.pops[kind] = kind === 'translate'
      ? new Popover({ name: 'tip-translate', title: t('btn_translate', '翻译'), showSource: false })
      : new Popover({
        name: 'tip-explain', title: t('btn_explain', '解释'), input: true,
        placeholder: t('cf_explain_placeholder', '想问什么？留空则直接解释这段（Enter 提交）'),
        submitLabel: t('cf_popover_ask', '提问'),
        supplement: true,
        quickPrompts: [
          {
            id: 'check-notes',
            label: t('cf_chip_check_notes', '对照我的笔记'),
            prompt: t('cf_prompt_check_notes', '请检查我授权的本地笔记库中是否记录过相关概念、结论或观点冲突，并注明来源笔记标题。'),
            featured: true,
          },
          {
            id: 'verify-external',
            label: t('cf_chip_verify_external', '查证域外资料'),
            prompt: t('cf_prompt_verify_external', '请结合域外公开资料查证这段观点的背景、依据与常见反例，并说明出处。'),
          },
          {
            id: 'plain-explain',
            label: t('cf_chip_plain_explain', '通俗解释'),
            prompt: t('cf_prompt_plain_explain', '请结合上下文用通俗直白的语言解释这段话的核心意思，并举一个具体例子。'),
          },
        ],
        onSubmit: (q, meta) => this.runExplain(q, false, meta),
        onRefresh: (q, meta) => this.runExplain(q, true, meta),
        onQuestionChange: () => this.syncExplainSubmit(),
        onSupplementInput: (id, value) => this.updateLookupSupplement(id, value, false, 'popover'),
        onSupplementCommit: (id, value) => this.updateLookupSupplement(id, value, true, 'popover'),
        onAsset: (file) => this.addAsset(file),
        resolveAsset: (id) => this.resolveAsset(id),
      }));
  }

  /**
   * 在**选中的那一刻**就把锚点与偏移固定下来。
   *
   * 起因是一条真实记录：页面上第一次解释，anchor 存成了 null —— 原文没有标记、
   * 列表里也排到了最后（无锚点 → 排序回落到末尾）。原因是 doExplain 只克隆了
   * range，而序列化发生在用户打完问题、几秒之后；arxiv HTML 这类页面期间会重排
   * （MathJax / 懒加载），克隆的 range 早已失效，serializeRange 返回 null。
   *
   * 所以：趁 range 还活着立刻算完，之后只用算好的结果。
   */
  snapshot(range) {
    // 必须用新鲜索引 —— 理由同 addHighlight 的注释
    this.index = buildTextIndex(document.body);
    let anchor = null, offset;
    try { anchor = serializeRange(range, this.index); } catch { /* 选区不在索引内 */ }
    try {
      // 用 boundaryOffset 而不是 charOffsetOf：选区起点也可能是元素节点
      offset = boundaryOffset(this.index, range.startContainer, range.startOffset, 'start')
        ?? undefined;
    } catch { /* 同上 */ }
    if (offset === undefined && Number.isInteger(anchor?.start)) offset = anchor.start;
    if (!anchor) console.warn('[ContextFlow] 选区不在正文索引内，该条将没有原文标记');
    return { anchor, offset };
  }

  /** D3：检查当前服务配置是否具备「对照我的笔记」所需条件（本地 Agent + 已授权 notesDir）。 */
  notesCompareStatus() {
    const cfg = this.serviceConfig;
    if (!cfg || typeof cfg !== 'object') return { ready: true, reason: '' };
    if (cfg.explain?.backend !== 'agent') return { ready: false, reason: 'llm' };
    if (!String(cfg.agent?.notesDir || '').trim()) return { ready: false, reason: 'no-notes-dir' };
    return { ready: true, reason: '' };
  }

  /** D3：已连接但未授权笔记库或使用 LLM 时，将首枚芯片切为「先授权笔记库」引导入口，不再发出必然失败的请求。 */
  syncExplainQuickChips(pop = this.pops?.explain) {
    if (!pop?.setQuickPromptState) return;
    if (!this.online) {
      if (this.hasDirectLlm()) {
        if (this.directCaps?.vaultReady) {
          pop.setQuickPromptState(0, null);
        } else if (this.directCaps?.vaultNeedsReauth) {
          pop.setQuickPromptState(0, {
            label: t('cf_chip_reauth_vault', '重新授权笔记库'),
            title: t('cf_chip_reauth_vault_tip', '一键重新授权本地笔记库后即可对照旧笔记'),
            needsAuth: true,
            featured: false,
            onAction: () => { void this.reauthAndRefreshVault(); },
          });
        } else {
          pop.setQuickPromptState(0, {
            label: t('cf_chip_bind_vault', '先绑定笔记库'),
            title: t('cf_chip_bind_vault_tip', '在设置页选择本地 Obsidian / Markdown 文件夹后即可免桌面端对照旧笔记'),
            needsAuth: true,
            featured: false,
            onAction: () => {
              pop?.close?.();
              this.openConnectionSettings?.();
            },
          });
        }
        return;
      }
      pop.setQuickPromptState(0, null);
      return;
    }
    const status = this.notesCompareStatus();
    if (status.ready) {
      pop.setQuickPromptState(0, null);
      return;
    }
    pop.setQuickPromptState(0, {
      label: t('cf_chip_authorize_notes', '先授权笔记库'),
      title: status.reason === 'llm'
        ? t('cf_chip_auth_tip_llm', '当前回答方式为模型 API，切换到本地 Agent 并授权笔记库后可对照历史笔记')
        : t('cf_chip_auth_tip_nodir', '尚未授权只读笔记库目录，点击前往设置授权'),
      needsAuth: true,
      featured: false,
      onAction: () => this.showNotesAuthGuidance(pop, status.reason),
    });
  }

  showNotesAuthGuidance(pop, reason = 'no-notes-dir') {
    const title = reason === 'llm'
      ? t('cf_notes_auth_llm_title', '「对照我的笔记」需要本地 Agent 与授权笔记库')
      : t('cf_notes_auth_nodir_title', '请先授权要检索的本地笔记库');
    const message = reason === 'llm'
      ? t('cf_notes_auth_llm_body', '当前回答方式为模型 API，无法读取本机文件。在设置「解释与 Agent」切换为本地 Agent 并选择只读笔记库目录（或在桌面端直接选择），即可一键对照你的 Obsidian 笔记。')
      : t('cf_notes_auth_nodir_body', '桌面端已连接，但尚未指定「允许读取的笔记库」。在设置「解释与 Agent」选择你的 Obsidian / Markdown 目录（仅只读检索），或直接在 ContextFlow 桌面端授权。');
    pop?.notice?.(message, {
      title,
      ctaLabel: t('cf_open_notes_auth_setting', '前往授权笔记库'),
      onCta: () => {
        pop?.close?.();
        this.panel?.openSettingsSection?.('explain', 's-notesDir');
      },
      secondaryLabel: t('cf_open_desktop_settings', '打开连接与设置'),
      onSecondary: () => {
        pop?.close?.();
        this.openConnectionSettings?.();
      },
      hideInput: false,
    });
  }

  attachNotesAuthActionIfNeeded(pop, answerText) {
    if (!pop?.appendAnswerAction || !answerText) return;
    const status = this.notesCompareStatus();
    const looksUnauthorized = /未授权.*笔记|尚未授权|授权.*笔记库|没有授权.*目录|未发现可检索的本地笔记|notesDir|no authorized notes|authorize.*notes/i.test(answerText);
    if (!status.ready || looksUnauthorized) {
      pop.appendAnswerAction({
        text: t('cf_answer_auth_prompt', '还没有授权可检索的本地笔记库？'),
        buttonLabel: t('cf_open_notes_auth_setting', '前往授权笔记库'),
        onClick: () => {
          pop?.close?.();
          this.panel?.openSettingsSection?.('explain', 's-notesDir');
        },
      });
    }
  }

  async resolveDesktopInstallState() {
    if (this._desktopProbe && (Date.now() - this._desktopProbe.at) < 15000) {
      return this._desktopProbe.result;
    }
    if (typeof this.probeDesktopNative !== 'function') {
      return { installed: true };
    }
    try {
      const result = await Promise.race([
        this.probeDesktopNative(),
        new Promise((resolve) => setTimeout(() => resolve({ installed: false, reason: 'timeout' }), 1200)),
      ]);
      this._desktopProbe = { at: Date.now(), result };
      return result;
    } catch {
      return { installed: false, reason: 'error' };
    }
  }

  async showUnpairedAiHint(pop, { kind = 'explain', range = null } = {}) {
    const title = kind === 'translate'
      ? t('cf_translate_need_desktop', '翻译需要连接桌面端')
      : t('cf_explain_need_desktop', '解释需要连接桌面端');
    const valuePitch = kind === 'explain'
      ? t('cf_unpaired_explain_value', '连上后可一键「对照我的笔记」：在你授权的 Obsidian 库里找呼应、补充或冲突，并注明来源笔记。')
      : t('cf_unpaired_translate_value', '连上桌面端后可用你自己的模型在原文旁即时翻译，支持多语言对照与持续沉淀。');
    const hint = t('cf_ai_need_desktop_body', '桌面端在本机调用你自己的模型或 Agent，选中的文字不会经过 ContextFlow 服务器。高亮、批注和导出现在就能用。');
    const previewChips = kind === 'explain' ? (pop?.o?.quickPrompts || []).map((c) => ({ label: c.label, featured: !!c.featured })) : null;
    const canConnect = typeof this.connectDesktopNative === 'function' || typeof this.openConnectionSettings === 'function';
    const downloadHref = desktopDownloadUrl({ english: isEnglishLocale() });
    const secondaryLabel = range ? t('cf_use_annotate_first', '先只用批注') : '';
    const onSecondary = range ? () => {
      pop?.close?.();
      this.addHighlight(range, 'yellow', false);
    } : null;
    const triggerConnect = () => {
      if (typeof this.panel?.connectFromSidebar === 'function') this.panel.connectFromSidebar();
      else this.openConnectionSettings?.();
    };
    const renderCard = (probe) => {
      const installed = probe?.installed === true;
      const outdated = probe?.updateRequired === true;
      if (outdated) {
        const outMsg = t(
          'cf_unpaired_outdated_body',
          '检测到本机桌面端版本（v$1）低于当前扩展要求（v$2+），请先下载最新桌面端覆盖安装后再连接（原有配置与笔记保留）。',
          probe.serviceVersion || '?',
          probe.requiredServiceVersion || '',
        );
        pop?.notice?.(outMsg, {
          title: t('cf_conn_update_title', '请更新 ContextFlow 桌面端'),
          valuePitch,
          previewChips,
          ctaLabel: t('cf_download_update_btn', '下载最新桌面端 ↗'),
          ctaHref: downloadHref,
          secondaryLabel,
          onSecondary,
          hideInput: true,
        });
        return;
      }
      if (!installed && typeof this.probeDesktopNative === 'function') {
        pop?.notice?.(hint, {
          title,
          valuePitch,
          previewChips,
          ctaLabel: t('cf_download_desktop_cta', '下载桌面端，解锁本地 Agent ↗'),
          ctaHref: downloadHref,
          ctaSubtext: t('cf_download_desktop_subtext', '约 150 MB · 未签名开源包，可自建源码'),
          secondaryLabel,
          onSecondary,
          tertiaryLabel: canConnect ? t('cf_already_installed_connect', '已安装？直接连接') : '',
          onTertiary: canConnect ? triggerConnect : null,
          hideInput: true,
        });
        return;
      }
      pop?.notice?.(hint, {
        title,
        valuePitch,
        previewChips,
        ctaLabel: canConnect ? t('cf_connect_desktop', '连接桌面端') : '',
        onCta: canConnect ? triggerConnect : null,
        secondaryLabel,
        onSecondary,
        hideInput: true,
      });
    };
    this.panel?.nudgeConnection?.();
    if (typeof pop?.notice === 'function') {
      // 同步立刻切换未连接态，避免探测桌面端期间闪现输入框，也保证同步测试立即断言
      pop.setUnpairedMode?.(true);
      if (typeof this.probeDesktopNative !== 'function') {
        renderCard({ installed: true });
        return;
      }
      if (this._desktopProbe && (Date.now() - this._desktopProbe.at) < 15000) {
        renderCard(this._desktopProbe.result);
        return;
      }
      const probe = await this.resolveDesktopInstallState();
      if (!pop.open$ || this.online) return;
      renderCard(probe);
    } else {
      pop?.body?.(hint);
    }
  }

  async doTranslate(range) {
    if (!this.isCurrentArticle()) return;
    this.hoverPeek?.hide();
    const text = String(range).trim();
    const pop = this.tipFor('translate');
    this.hideTbSoon();
    pop.open(range.getBoundingClientRect()).foot('');
    if (!this.hasDirectAi()) {
      this.showUnpairedAiHint(pop, { kind: 'translate', range });
      return;
    }
    const { anchor, offset } = this.snapshot(range);
    const subject = normalizeLookupPart(text);
    const existing = this.translationSubmissions.get(subject);
    if (existing) {
      existing.pop = pop; pop.articleTranslationToken = existing.token;
      pop.body('这段翻译仍在处理中，完成后会保存在当前文章。', 'prog');
      return existing.promise;
    }
    const run = { token: Symbol('translation'), pop };
    this.translationSubmissions.set(subject, run); pop.articleTranslationToken = run.token;
    const tk = ticker(pop, t('cf_direct_translating', '翻译中'));
    const visible = () => this.isCurrentArticle() && run.pop?.open$ && run.pop.articleTranslationToken === run.token;
    run.promise = (async () => {
    try {
      if (!this.online && this.hasDirectLlm()) {
        const ctl = new AbortController();
        run.controller = ctl;
        const res = await this.streamDirectLlm(
          {
            kind: 'translate',
            text,
            urlKey: this.key,
            articleTitle: this.articleTitle,
            articleUrl: this.articleUrl,
            articleText: this.articleExcerpt(6000),
            target: this.target || '',
            locale: isEnglishLocale() ? 'en' : 'zh',
          },
          (_delta, fullText) => {
            if (!run.canceled && !this.stopped && visible()) {
              run.pop.preview?.(fullText, t('cf_direct_translating', '翻译中'));
            }
          },
          ctl.signal,
        );
        if (run.canceled || this.stopped) return;
        const ms = tk.stop();
        if (visible()) {
          run.pop.answer(res.text).foot(this.meta({ model: res.model, ms }));
        }
        this.saveLookup('translate', {
          text,
          value: res.text,
          anchor,
          extra: { target: this.target || '', model: res.model || '', via: 'direct-llm' },
        });
        return;
      }
      await this.uploadArticle();      // 按需：只为真正查过的页面存正文
      if (run.canceled || this.stopped) return;
      const { translation, cached, usage, model, truncated, target, ctx } =
        await api.translate(text, undefined, this.key, offset);
      if (run.canceled || this.stopped) return;
      if (target) this.target = target;
      const ms = tk.stop();
      if (visible()) {
        run.pop.answer(translation).foot(this.meta({ cached, usage, model, truncated, ms, ctx }));
      }
      this.saveLookup('translate', { text, value: translation, anchor,
        extra: { target: this.target || '' } });
    } catch (e) {
      tk.stop();
      if (run.canceled || this.stopped) return;
      const status = (this.online && e.status) || (!this.online && this.hasDirectLlm()) ? 'error' : 'deferred';
      this.saveLookup('translate', {
        text, value: null, anchor,
        extra: { target: this.target || '', offset, status, error: e.message,
          progress: status === 'deferred' ? '离线，已保存；联网后手动重试' : '' },
      });
      if (visible()) run.pop.body(`翻译失败：${e.message}`, 'bad').foot(status === 'deferred'
        ? '已保存到本地；恢复联网后请在「翻译」页点重试，不会自动产生费用'
        : this.hintFor(e));
    } finally { tk.stop(); if (this.translationSubmissions.get(subject) === run) this.translationSubmissions.delete(subject); }
    })();
    return run.promise;
  }

  /** 解释分两步：先弹输入框拿补充问题，再请求。留空也可直接提交。 */
  doExplain(range) {
    if (!this.isCurrentArticle()) return;
    this.hoverPeek?.hide();
    const text = String(range).trim();
    const rect = range.getBoundingClientRect();
    // 锚点在这里就定下来，不留到提交时再算（那时 range 可能已失效）
    this.explainCtx = { text, range, rect, ...this.snapshot(range) };
    this.hideTbSoon();
    const pop = this.tipFor('explain').open(this.explainCtx.rect, text)
      .body('').foot('').showRefresh(false);
    pop.supplement?.(null);
    // 同一段可以问多个问题；重开时恢复最近那次，而不是只找“空问题”的记录。
    const subject = normalizeLookupPart(text);
    const prev = this.items
      .map((e, index) => ({ e, index }))
      .filter(({ e }) => e.action === 'explain' && !e.deletedAt
        && normalizeLookupPart(e.text) === subject)
      .sort((a, b) => (b.e.updatedAt || b.e.createdAt || 0) - (a.e.updatedAt || a.e.createdAt || 0)
      || b.index - a.index)[0]?.e;
    const question = cleanQuestion(prev?.extra?.question);
    const questionDisplay = displayQuestion(prev?.extra) || question;
    const aiReady = this.hasDirectAi();
    if (prev) pop.supplement?.(prev.id, prev.extra?.supplement || '');
    if (prev?.value) {
      pop.setQuickPromptsVisible?.(aiReady);
      this.syncExplainQuickChips(pop);
      pop.answer(prev.value).foot('本地已有回答 · 点击上方重新解释，或修改问题后提问').showRefresh(true);
      if (this.online) this.attachNotesAuthActionIfNeeded(pop, prev.value);
    } else if (prev?.extra?.status === 'running') {
      pop.setQuickPromptsVisible?.(aiReady);
      this.syncExplainQuickChips(pop);
      pop.body(prev.extra.progress || '这段正在解释中…', 'prog');
    } else if (prev?.extra?.status === 'deferred') {
      pop.setQuickPromptsVisible?.(aiReady);
      this.syncExplainQuickChips(pop);
      pop.body('当前离线，记录已保留', 'bad');
    } else if (prev?.extra?.status === 'error') {
      pop.setQuickPromptsVisible?.(aiReady);
      this.syncExplainQuickChips(pop);
      pop.body(`解释失败：${prev.extra.error || '未知错误'}`, 'bad');
    } else if (!aiReady) {
      void this.showUnpairedAiHint(pop, { kind: 'explain', range });
      this.syncExplainSubmit(pop);
      return;
    } else {
      pop.setQuickPromptsVisible?.(true);
      this.syncExplainQuickChips(pop);
    }
    pop.focus(questionDisplay);
    this.syncExplainSubmit(pop);
  }

  /** 按当前选区和输入的问题决定提交含义，不让长答案藏住重试入口。 */
  syncExplainSubmit(pop = this.pops?.explain) {
    if (!pop?.submitState || !this.explainCtx) return;
    const key = lookupKey({ action: 'explain', text: this.explainCtx.text,
      extra: { question: cleanQuestion(pop.question()) } });
    const prev = this.items.find((e) => e.action === 'explain' && !e.deletedAt && lookupKey(e) === key);
    const busy = this.explainSubmissions.has(key) || this.lookupRuns.has(prev?.id);
    const failed = ['error', 'deferred'].includes(prev?.extra?.status);
    pop.submitState(busy ? t('cf_submitting', '处理中…') : prev?.value ? t('cf_popover_reexplain', '重新解释') : failed ? t('record_retry', '重试') : t('cf_popover_ask', '提问'), busy);
    pop.showRefresh(!busy && !!prev?.value);
  }

  async runExplain(question, fresh = false, meta = null) {
    if (!this.isCurrentArticle()) return;
    const pop = this.tipFor('explain');
    const ctx = this.explainCtx;
    // 静默 return 会表现成"点了提问毫无反应"，和卡死无从区分
    if (!ctx) {
      pop.body('选区已丢失，请重新划选后再提问。', 'bad').foot('');
      return;
    }
    if (!this.hasDirectAi() && typeof this.openConnectionSettings === 'function') {
      void this.showUnpairedAiHint(pop, { kind: 'explain', range: ctx.range || null });
      return;
    }
    question = cleanQuestion(question);
    const questionLabel = cleanQuestion(meta?.label || '');
    const seed = { action: 'explain', text: ctx.text, extra: { question } };
    const key = lookupKey(seed);
    const prev = this.items.find((e) => e.action === 'explain' && !e.deletedAt
      && lookupKey(e) === key);
    if (this.explainSubmissions.has(key) || this.lookupRuns.has(prev?.id)) return;
    // 重开只读缓存；主动提交已有问题则明确请求新答案，包括失败后的重试。
    fresh ||= !!prev?.value || ['error', 'deferred'].includes(prev?.extra?.status);
    const submission = Symbol('explain-request');
    this.explainSubmissions.set(key, submission);
    this.syncExplainSubmit(pop);
    pop.foot('').showRefresh(false);
    const tk = ticker(pop, '正在准备上下文');
    try {
      const draft = { text: ctx.text, question, questionLabel, anchor: ctx.anchor, offset: ctx.offset };
      const { id, jobId } = this.beginLookup(draft);
      if (!this.online && this.hasDirectLlm()) {
        if (!this.items.some((e) => e.id === id && e.extra?.status === 'running')) return;
        if (tk.current && pop.open$) {
          pop.supplement?.(id, this.items.find((e) => e.id === id)?.extra?.supplement || '');
        }
        const compareNotes = meta?.chipId === 'check-notes';
        let vaultContext = null;
        if (compareNotes) {
          let matches = this.vaultRadarMatches;
          if (typeof this.queryVaultRadar === 'function' && this.directCaps?.vaultReady) {
            const mode = this.directCaps?.vaultMode === 'markdown' ? 'markdown' : 'obsidian';
            const queried = await this.queryVaultRadar({
              mode,
              title: this.articleTitle || document.title || '',
              url: this.articleUrl || location.href,
              urlKey: this.key,
              text: this.articleExcerpt(6000),
              selection: ctx.text,
              limit: 5,
            }).catch(() => null);
            if (Array.isArray(queried?.matches) && queried.matches.length) matches = queried.matches;
          }
          vaultContext = formatVaultContextForPrompt(matches, { locale: isEnglishLocale() ? 'en' : 'zh' }) || null;
        }
        tk.label(compareNotes ? t('cf_direct_comparing', '正在对照笔记库生成回答…') : t('cf_direct_streaming', '正在生成回答…'));
        await this.streamDirectExplain(id, draft, {
          kind: compareNotes ? 'compare-notes' : 'explain',
          vaultContext,
          pop,
          tk,
        });
        return;
      }
      await this.uploadArticle();
      if (!this.items.some(e => e.id === id && e.extra?.status === 'running')) return;
      if (tk.current && pop.open$) {
        pop.supplement?.(id, this.items.find((e) => e.id === id)?.extra?.supplement || '');
      }
      // 已有作业只附着，不再提交；显示权由 ticker 保证，不覆盖另一个选区。
      if (jobId) {
        tk.label('已在进行中，接着看…');
        await this.followJob(id, jobId, draft, { pop, tk });
      } else {
        tk.label('思考中');
        await this.pollExplain(id, draft, { fresh, pop, tk });
      }
    } catch (e) {
      if (tk.current && pop.open$) pop.body(`解释失败：${e.message}`, 'bad').foot(this.hintFor(e));
    } finally {
      tk.stop();
      if (this.explainSubmissions.get(key) === submission) this.explainSubmissions.delete(key);
      this.syncExplainSubmit(pop);
      if (pop !== this.pops?.explain) this.syncExplainSubmit();
    }
  }

  /** Vault Radar 侧栏一键「对照这些旧笔记问 AI」：复用标准 explain 记录落库、渲染与同步。 */
  async askWithVaultRadar(matches = null) {
    if (!this.isCurrentArticle()) return;
    if (!this.hasDirectAi()) {
      this.panel?.showToast?.(
        t('cf_vault_ask_need_ai', '请先在设置页配置免桌面端 AI 模型或连接桌面端，即可对照旧笔记提问。'),
        {
          duration: 4500,
          actionLabel: t('cf_vault_open_settings', '配置 AI'),
          onAction: () => this.openConnectionSettings?.(),
        },
      );
      return;
    }
    const noteList = Array.isArray(matches) && matches.length ? matches : this.vaultRadarMatches;
    const locale = isEnglishLocale() ? 'en' : 'zh';
    const vaultContext = formatVaultContextForPrompt(noteList, { locale });
    let text = this.articleTitle || this.articleUrl || this.key;
    let anchor = null;
    let offset;
    try {
      const sel = globalThis.getSelection?.();
      if (sel && !sel.isCollapsed && sel.rangeCount) {
        const range = sel.getRangeAt(0);
        const container = range.commonAncestorContainer;
        const el = container?.nodeType === 1 ? container : container?.parentElement;
        if (!el?.closest?.('[data-contextflow]')) {
          const picked = String(range).trim();
          if (picked.length >= 2) {
            text = picked;
            ({ anchor, offset } = this.snapshot(range));
          }
        }
      }
    } catch { /* fall back to article title */ }

    const question = t(
      'cf_prompt_compare_vault_notes',
      '请对照我笔记库中这些相关旧笔记，指出当前文章与旧笔记的呼应、延伸或观点冲突，并用 [[笔记标题]] 注明出处。',
    );
    const questionLabel = t('cf_chip_check_notes', '对照我的笔记');
    const draft = { text, question, questionLabel, anchor, offset };
    const { id } = this.beginLookup(draft);
    this.panel?.toggle?.(true);
    this.panel?.select?.('records');
    this.panel?.focusLookup?.('explain', id);

    if (!this.online && this.hasDirectLlm()) {
      await this.streamDirectExplain(id, draft, {
        kind: 'compare-notes',
        vaultContext: vaultContext || null,
      });
      return;
    }
    await this.uploadArticle();
    await this.pollExplain(id, {
      ...draft,
      question: vaultContext ? `${question}\n\n${vaultContext}` : question,
    }, { fresh: true });
  }

  /** 免桌面端直连 LLM 流式解释/笔记对照：实时写入浮层与侧栏预览，完成后落盘标准 explain 记录。 */
  async streamDirectExplain(id, draft, { kind = 'explain', vaultContext = null, pop = null, tk = null } = {}) {
    const live = () => pop && pop.open$ && this.watching === id && tk?.current !== false;
    const ctl = new AbortController();
    this.lookupRuns.get(id)?.abort();
    this.lookupRuns.set(id, ctl);
    const alive = () => !ctl.signal.aborted && this.items.some((e) => e.id === id);
    if (tk?.current !== false) this.watching = id;
    const progressLabel = kind === 'compare-notes'
      ? t('cf_direct_comparing', '正在对照笔记库生成回答…')
      : t('cf_direct_streaming', '正在生成回答…');
    this.patchLookup(id, { status: 'running', progress: progressLabel, error: '' });
    try {
      const res = await this.streamDirectLlm(
        {
          kind,
          text: draft.text,
          question: draft.question,
          urlKey: this.key,
          articleTitle: this.articleTitle,
          articleUrl: this.articleUrl,
          articleText: this.articleExcerpt(14000),
          history: this.directConversationHistory(),
          vaultContext,
          locale: isEnglishLocale() ? 'en' : 'zh',
        },
        (_delta, fullText) => {
          if (!alive()) return;
          this.panel.renderLookupPreview?.(id, fullText);
          if (live()) {
            tk?.label(progressLabel);
            pop.preview?.(fullText, progressLabel);
          }
        },
        ctl.signal,
      );
      if (!alive()) { tk?.stop(); return; }
      const ms = tk?.stop() ?? 0;
      this.saveLookup('explain', {
        text: draft.text,
        value: res.text,
        anchor: draft.anchor,
        extra: {
          question: draft.question || '',
          ...(draft.questionLabel ? { questionLabel: draft.questionLabel } : {}),
          model: res.model || '',
          via: 'direct-llm',
          ...(kind === 'compare-notes' ? { kind: 'compare-notes' } : {}),
        },
      });
      if (live()) {
        pop.answer(res.text).foot(this.meta({ model: res.model, ms })).showRefresh(true);
      }
    } catch (e) {
      tk?.stop();
      if (ctl.signal.aborted || !this.items.some((x) => x.id === id)) return;
      const status = e.code === 'ABORTED' || e.code === 'LLM_ABORTED' ? 'canceled' : 'error';
      this.patchLookup(id, { status, error: e.message, progress: '' });
      if (live()) pop.body(`解释失败：${e.message}`, 'bad').foot(this.hintFor(e));
    } finally {
      tk?.stop();
      if (!this.lookupRuns.has(id) || this.lookupRuns.get(id) === ctl) this.panel.renderLookupPreview?.(id, '');
      if (this.lookupRuns.get(id) === ctl) {
        this.lookupRuns.delete(id);
        if (this.watching === id) this.watching = null;
      }
      this.syncExplainSubmit();
    }
  }

  /**
   * 落一条待完成的解释记录并返回它的 id。
   * value 留空 —— 服务端的 lookupHistory / findLookup / 同步渲染都要求 value 非空，
   * 所以半成品不会污染对话历史、不会被当成缓存命中、也不会被同步进笔记。
   */
  beginLookup({ text, question, questionLabel = '', anchor, offset }) {
    const seed = { action: 'explain', text, extra: { question: question || '' } };
    const prev = this.items.find((e) => e.action === 'explain' && !e.deletedAt
      && lookupKey(e) === lookupKey(seed));
    const id = prev?.id ?? lookupId(this.key, seed);
    const label = questionLabel || prev?.extra?.questionLabel || '';
    const ev = {
      id, urlKey: this.key, url: this.articleUrl, title: this.articleTitle,
      action: 'explain', text, value: prev?.value || null, color: null,
      anchor: anchor ?? prev?.anchor ?? null, parentId: null,
      extra: { ...prev?.extra, question: question || '', ...(label ? { questionLabel: label } : {}), status: 'running', offset, error: '', progress: '正在准备上下文…',
        ...(prev?.extra?.supplement ? { supplement: prev.extra.supplement } : {}) },
      createdAt: prev?.createdAt ?? Date.now(),
    };
    this.items = [...this.items.filter((e) => e.id !== id), ev];
    this.persist([ev]);
    this.reanchor();
    // 同一段同一问题若已有作业在跑，调用方应当**附着**上去而不是再提交一次
    const busy = prev && !prev.value && prev.extra?.status === 'running' && prev.extra?.jobId;
    return { id, jobId: busy ? prev.extra.jobId : null };
  }

  /** 更新某条查询记录的状态（进度 / 失败原因），只动本地镜像 */
  patchLookup(id, patch) {
    const ev = this.items.find((e) => e.id === id);
    if (!ev) return null;
    // Answer deltas update an isolated preview; unchanged job metadata must not
    // rewrite the whole reading mirror or rerender every record at token speed.
    if (Object.entries(patch).every(([key, value]) => Object.is(ev.extra?.[key], value))) return ev;
    const durable = (patch.status && patch.status !== ev.extra?.status)
      || (patch.jobId && patch.jobId !== ev.extra?.jobId);
    ev.extra = { ...ev.extra, ...patch };
    if (durable) this.persist([ev]);
    mSet(this.key, this.items);
    this.panel.render();
    return ev;
  }

  /**
   * 发起并跟进一次解释。
   * 浮层可以随时关掉 —— 结果回来时写进记录并刷新面板，不依赖浮层还在不在。
   */
  async pollExplain(id, draft, { fresh = false, pop = null, tk = null } = {}) {
    const live = () => pop && pop.open$ && this.watching === id && tk?.current !== false;
    const ctl = new AbortController();
    this.lookupRuns.get(id)?.abort();
    this.lookupRuns.set(id, ctl);
    const alive = () => !ctl.signal.aborted && this.items.some((e) => e.id === id);
    if (tk?.current !== false) this.watching = id;
    try {
      const r = await api.explain({
        text: draft.text, question: draft.question, urlKey: this.key,
        offset: draft.offset, fresh, signal: ctl.signal,
        onProgress: (job) => {
          if (!alive()) return;
          const note = job.queuedAhead
            ? `排队中（前面 ${job.queuedAhead} 个）`
            : (job.progress || '本地 agent 思考中');
          // 进度写进记录，面板上也能看到 —— 浮层关了照样有地方看
          this.patchLookup(id, { status: 'running', progress: note, jobId: job.id });
          this.panel.renderLookupPreview?.(id, job.partialAnswer || '');
          if (live()) {
            tk?.label(note);
            if (job.partialAnswer) pop.preview?.(job.partialAnswer, note);
          }
        },
      });
      if (!alive()) { tk?.stop(); return; }       // 删除/abort 后，晚到结果不得复活记录
      const ms = tk?.stop() ?? 0;
      this.saveLookup('explain', {
        text: draft.text, value: r.answer, anchor: draft.anchor,
        extra: { question: r.question || draft.question || '', ...(draft.questionLabel ? { questionLabel: draft.questionLabel } : {}) },
      });
      if (live()) {
        pop.answer(r.answer).foot(this.meta({ ...r, ms })).showRefresh(r.cached === 'local');
        this.attachNotesAuthActionIfNeeded(pop, r.answer);
      }
    } catch (e) {
      tk?.stop();
      if (ctl.signal.aborted || !this.items.some((x) => x.id === id)) return;
      const status = e.code === 'ABORTED' ? 'canceled' : this.online && e.status ? 'error' : 'deferred';
      this.patchLookup(id, {
        status, error: e.message, progress: status === 'deferred'
          ? '离线，已保存；联网后手动重试' : '',
      });
      if (live()) pop.body(`解释失败：${e.message}`, 'bad').foot(this.hintFor(e));
    } finally {
      tk?.stop();
      if (!this.lookupRuns.has(id) || this.lookupRuns.get(id) === ctl) this.panel.renderLookupPreview?.(id, '');
      if (this.lookupRuns.get(id) === ctl) {
        this.lookupRuns.delete(id);
        if (this.watching === id) this.watching = null;
      }
      this.syncExplainSubmit();
    }
  }

  /**
   * 跟进一个**已存在**的作业（重复点击、或页面刷新后接上）。
   * 与 pollExplain 的区别只有一个：不再 POST，避免为同一个问题排两个作业。
   */
  async followJob(id, jobId, draft, { pop = null, tk = null } = {}) {
    const live = () => pop && pop.open$ && this.watching === id && tk?.current !== false;
    const ctl = new AbortController();
    this.lookupRuns.get(id)?.abort();
    this.lookupRuns.set(id, ctl);
    const alive = () => !ctl.signal.aborted && this.items.some((e) => e.id === id);
    if (tk?.current !== false) this.watching = id;
    try {
      // Replacing a viewer of the same job only detaches the old subscription.
      // Explicit Cancel/Delete actions send their own server-side cancellation.
      const result = await api.waitForJob(jobId, { signal: ctl.signal, cancelOnAbort: false, onProgress: (job) => {
        if (!alive()) return;
        const note = job.queuedAhead ? `排队中（前面 ${job.queuedAhead} 个）` : (job.progress || '本地 agent 思考中');
        this.patchLookup(id, { status: 'running', progress: note, jobId });
        this.panel.renderLookupPreview?.(id, job.partialAnswer || '');
        if (live()) { tk?.label(note); if (job.partialAnswer) pop.preview?.(job.partialAnswer, note); }
      } });
      if (!alive()) return;
      const ms = tk?.stop() ?? 0;
      this.saveLookup('explain', { text: draft.text, value: result.answer, anchor: draft.anchor,
        extra: { question: draft.question || '', ...(draft.questionLabel ? { questionLabel: draft.questionLabel } : {}) } });
      if (live()) {
        pop.answer(result.answer).foot(this.meta({ ...result, ms }));
        this.attachNotesAuthActionIfNeeded(pop, result.answer);
      }
    } catch (e) {
      tk?.stop();
      if (ctl.signal.aborted || !this.items.some((x) => x.id === id)) return;
      const status = e.code === 'ABORTED' ? 'canceled' : this.online && e.status ? 'error' : 'deferred';
      this.patchLookup(id, { status, error: e.message,
        progress: status === 'deferred' ? '离线，已保存；联网后手动重试' : '' });
      if (live()) pop.body(`解释失败：${e.message}`, 'bad').foot(this.hintFor(e));
    } finally {
      tk?.stop();
      if (!this.lookupRuns.has(id) || this.lookupRuns.get(id) === ctl) this.panel.renderLookupPreview?.(id, '');
      if (this.lookupRuns.get(id) === ctl) {
        this.lookupRuns.delete(id);
        if (this.watching === id) this.watching = null;
      }
      this.syncExplainSubmit();
    }
  }

  /**
   * 速览：打开只回看已有结果；明确点击生成才发送正文并调用 AI。
   *
   * **每篇只做一次。** 结果落库（action='summary'，id 由 urlKey 派生），
   * 再打开同一篇直接读缓存。走 agent 时一次要几十秒且花钱，所以绝不能每次
   * 展开面板都重跑 —— this.briefBusy 挡住同一页内的重复触发，服务端的本地缓存
   * 挡住跨页面/跨会话的重复。
   *
   * @param {boolean} [fresh] 点「重新生成」时跳过缓存
   */
  async autoSummarize(fresh = false) {
    if (fresh && !this.isCurrentArticle()) return;
    if (this.briefBusy) return;
    const has = this.items.find((e) => e.action === 'summary' && !e.deletedAt && e.value);
    if (has && !fresh) {
      this.panel.renderBrief({ state: 'ok', text: has.value, retry: true });
      return;
    }
    // 展开侧栏只是查看记录，不代表同意上传正文或调用付费模型。
    // 只有明确点击「生成速览 / 重新生成」才继续下面的网络路径。
    if (!fresh) {
      if (!this.hasDirectAi()) {
        this.panel.renderBrief({
          state: 'idle',
          text: t('cf_brief_need_desktop', '连接桌面端后，可以一键生成文章要点。现在可直接划词批注或写下自己的笔记。'),
          connectDesktop: true,
        });
        return;
      }
      this.panel.renderBrief(this.online && this.serviceInfo?.explainConfigured === false
        ? { state: 'idle', text: t('cf_brief_ai_unconfigured', 'AI 尚未配置，可先写批注与自己的笔记。需要时再配置模型或 Agent。'), configure: true }
        : { state: 'idle', text: t('cf_brief_on_demand', '按需生成文章要点。生成时会发送正文给你配置的模型或 Agent，可能产生费用。'), retry: true, initial: true });
      return;
    }
    if (!this.hasDirectAi()) {
      this.panel.renderBrief({
        state: 'idle',
        text: t('cf_brief_need_desktop', '连接桌面端后，可以一键生成文章要点。现在可直接划词批注或写下自己的笔记。'),
        connectDesktop: true,
      });
      return;
    }
    if (this.online && this.serviceInfo?.explainConfigured === false) {
      if (fresh) {
        try { this.serviceInfo = await api.health(); } catch { /* normal request reports connectivity */ }
      }
      if (this.serviceInfo?.explainConfigured === false) {
        this.panel.renderBrief({ state: 'idle', text: '本地服务已连接。配置模型或本地 Agent 后可以生成 AI 速览；现在可直接批注和同步笔记。', configure: true });
        return;
      }
    }
    const deferred = this.items.find((e) => e.action === 'summary' && !e.deletedAt
      && e.extra?.status === 'deferred');
    if (deferred && !fresh) {
      this.panel.renderBrief({ state: 'err', text: '离线，速览请求已保存；联网后可手动重试', retry: true });
      return;
    }
    // 零批注页短路不会在启动时扫 DOM；这里按需建一次索引。
    if (!this.index && document.body) this.index = buildTextIndex(document.body);
    // 正文太短的页面不值得总结（搜索结果页、仓库首页、列表页）
    const text = this.index?.text || '';
    if (text.length < 200) { this.panel.renderBrief({ state: 'idle', text: '页面正文太短或尚未加载，请等待内容加载后再生成。', retry: true, initial: true }); return; }

    this.briefBusy = true;
    const controller = new AbortController();
    this.briefController = controller;
    const t0 = performance.now();
    this.panel.renderBrief({ state: 'run', text: t('cf_direct_brief_generating', '正在生成速览…'), previous: has?.value });
    try {
      if (!this.online && this.hasDirectLlm()) {
        const locale = isEnglishLocale() ? 'en' : 'zh';
        const vaultContext = this.vaultRadarMatches.length
          ? formatVaultContextForPrompt(this.vaultRadarMatches, { locale })
          : null;
        const r = await this.streamDirectLlm(
          {
            kind: 'summary',
            urlKey: this.key,
            articleTitle: this.articleTitle,
            articleUrl: this.articleUrl,
            articleText: text.slice(0, 16000),
            vaultContext,
            locale,
          },
          (_delta, fullText) => {
            if (!controller.signal.aborted && !this.stopped) {
              this.panel.renderBrief({
                state: 'run',
                text: t('cf_direct_brief_generating', '正在生成速览…'),
                partialAnswer: fullText,
              });
            }
          },
          controller.signal,
        );
        if (controller.signal.aborted || this.stopped) return;
        const ms = (performance.now() - t0).toFixed(0);
        this.saveLookup('summary', {
          text: '',
          value: r.text,
          anchor: null,
          extra: { model: r.model || '', via: 'direct-llm' },
        });
        this.panel.renderBrief({
          state: 'ok',
          text: r.text,
          retry: true,
          meta: this.meta({ model: r.model, ms }),
        });
        return;
      }
      await this.uploadArticle();
      if (controller.signal.aborted) return;
      const r = await api.summarize({
        urlKey: this.key, fresh, signal: controller.signal,
        onProgress: (job) => { if (!controller.signal.aborted) { this.briefJobId = job.id; this.panel.renderBrief({
          state: 'run',
          text: job.queuedAhead ? `排队中（前面 ${job.queuedAhead} 个）`
            : (job.progress || '正在生成速览…'),
          partialAnswer: job.partialAnswer,
        }); } },
      });
      if (controller.signal.aborted || this.stopped) return;
      const ms = (performance.now() - t0).toFixed(0);
      // 落库：速览要作为这条对话的第一轮，后面的解释才接得上
      this.saveLookup('summary', { text: '', value: r.summary, anchor: null, extra: {} });
      this.panel.renderBrief({
        state: 'ok', text: r.summary, retry: true,
        meta: [this.meta({ ...r, ms }), r.degraded].filter(Boolean).join(' · '),
      });
    } catch (e) {
      if (controller.signal.aborted || this.stopped) return;
      if (!has && ((!this.online && !this.hasDirectLlm()) || (!this.hasDirectLlm() && !e.status))) {
        this.saveLookup('summary', { text: '', value: null, anchor: null,
          extra: { status: 'deferred', error: e.message } });
      }
      this.panel.renderBrief({
        state: has ? 'ok' : 'err', retry: true,
        text: has?.value || `速览失败：${e.message}`,
        meta: has ? `重新生成失败，保留原速览：${e.message}` : this.hintFor(e),
      });
    } finally {
      if (this.briefController === controller) {
        this.briefBusy = false;
        this.briefController = null; this.briefJobId = null;
      }
    }
  }

  cancelSummary() {
    if (!this.briefBusy) return;
    this.briefController?.abort();
    if (this.briefJobId) api.cancelJob(this.briefJobId);
    this.briefBusy = false; this.briefController = null; this.briefJobId = null;
    const previous = this.items.find(e => e.action === 'summary' && e.value && !e.deletedAt);
    this.panel.renderBrief(previous
      ? { state: 'ok', text: previous.value, retry: true, meta: '已取消重新生成，保留原速览' }
      : { state: 'idle', text: '已取消。需要时可重新生成。', retry: true, initial: true });
  }

  /** 面板上点「重试」；deferred 永远由用户手动触发，不在重连时自动消费。 */
  async retryLookup(id) {
    if (!this.isCurrentArticle()) return;
    const ev = this.items.find((e) => e.id === id);
    if (!ev || this.lookupRuns.has(id)) return;
    if (ev.action === 'translate') {
      const controller = new AbortController();
      this.lookupRuns.set(id, controller);
      const alive = () => !controller.signal.aborted && this.items.some(e => e.id === id);
      this.patchLookup(id, { status: 'running', progress: '重新提交…', error: '' });
      try {
        if (!this.online && this.hasDirectLlm()) {
          const r = await this.streamDirectLlm(
            {
              kind: 'translate',
              text: ev.text,
              urlKey: this.key,
              articleTitle: this.articleTitle,
              articleUrl: this.articleUrl,
              articleText: this.articleExcerpt(6000),
              target: ev.extra?.target || this.target || '',
              locale: isEnglishLocale() ? 'en' : 'zh',
            },
            (_delta, fullText) => { if (alive()) this.panel.renderLookupPreview?.(id, fullText); },
            controller.signal,
          );
          if (!alive()) return;
          this.saveLookup('translate', {
            text: ev.text,
            value: r.text,
            anchor: ev.anchor,
            extra: { target: ev.extra?.target || this.target || '', model: r.model || '', via: 'direct-llm' },
          });
          return;
        }
        await this.uploadArticle();
        if (!alive()) return;
        const r = await api.translate(ev.text, ev.extra?.target, this.key, ev.extra?.offset);
        if (!alive()) return;
        this.saveLookup('translate', { text: ev.text, value: r.translation, anchor: ev.anchor,
          extra: { target: r.target || ev.extra?.target || '' } });
      } catch (e) {
        if (!alive()) return;
        const status = (this.online && e.status) || (!this.online && this.hasDirectLlm()) ? 'error' : 'deferred';
        this.patchLookup(id, { status, error: e.message,
          progress: status === 'deferred' ? '离线，已保存；联网后手动重试' : '' });
      } finally {
        if (!this.lookupRuns.has(id) || this.lookupRuns.get(id) === controller) this.panel.renderLookupPreview?.(id, '');
        if (this.lookupRuns.get(id) === controller) this.lookupRuns.delete(id);
      }
      return;
    }
    this.patchLookup(id, { status: 'running', progress: '重新提交…', error: '' });
    if (!this.online && this.hasDirectLlm()) {
      const kind = ev.extra?.kind === 'compare-notes' ? 'compare-notes' : 'explain';
      const vaultContext = kind === 'compare-notes' && this.vaultRadarMatches.length
        ? formatVaultContextForPrompt(this.vaultRadarMatches, { locale: isEnglishLocale() ? 'en' : 'zh' })
        : null;
      await this.streamDirectExplain(id, {
        text: ev.text,
        question: ev.extra?.question || '',
        questionLabel: ev.extra?.questionLabel || '',
        anchor: ev.anchor,
        offset: ev.extra?.offset,
      }, { kind, vaultContext });
      return;
    }
    await this.pollExplain(id, {
      text: ev.text, question: ev.extra?.question || '',
      anchor: ev.anchor, offset: ev.extra?.offset,
    }, { fresh: true });
  }

  markdown() {
    return renderArticleMarkdown({ title: this.articleTitle, url: this.articleUrl, events: this.items });
  }

  async portableMarkdown() {
    const text = await inlineAssetTokens(this.markdown(), async (id) => {
      const local = await getOfflineAsset(id);
      if (local) return local;
      if (!this.online) return null;
      try { return await api.fetchAsset(id); } catch { return null; }
    });
    if (assetIds(text).length) throw new Error('有图片附件暂不可用，请联网后重试或使用笔记同步');
    return text;
  }

  noteExportSuccess() {
    const recorded = this.recordExportMilestone?.();
    if (this._sidebarReviewShown || typeof this.getReviewEligibility !== 'function') return;
    Promise.resolve(recorded)
      .catch(() => {})
      .then(() => this.getReviewEligibility?.())
      .then((eligible) => {
        if (eligible && !this._sidebarReviewShown && !this.retired && !this.stopped) {
          this._sidebarReviewShown = true;
          this.panel?.showReviewBar?.();
        }
      })
      .catch(() => {});
  }

  async copyMarkdown() {
    const text = await this.portableMarkdown();
    await this.copyText(text);
    this.noteExportSuccess();
    return t('cf_toast_md_copied', 'Markdown 已复制');
  }

  async copyText(text) {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try {
        if (!document.execCommand?.('copy')) throw new Error('浏览器不允许复制，请使用下载');
      } finally { ta.remove(); }
    }
  }

  commentDraftBackup(id, value) {
    // Emergency text recovery must work after chrome.runtime disappears. Do
    // not flush or resolve attachment data through the disconnected channel.
    const blocks = splitAssetDocument(String(value ?? ''));
    const images = blocks.filter(block => block.type === 'image').length;
    const text = blocks.map(block => block.type === 'text' ? block.value : `[图片未包含：${block.alt || '图片'}]`).join('');
    const source = this.items.find(item => item.id === id)?.text || '';
    return { text, images, markdown: [
      '# 未保存的批注草稿',
      '这是一份手动恢复用的文字草稿，尚未确认写入 ContextFlow 阅读库。',
      `文章：${String(this.articleTitle || '').replace(/[\r\n]+/g, ' ')}`,
      `来源：${this.articleUrl || ''}`,
      ...(source ? ['## 引用原文', String(source).split('\n').map(line => `> ${line}`).join('\n')] : []),
      '## 批注', text,
      ...(images ? [`注意：${images} 张图片未包含在本草稿中，请另外保留图片。`] : []),
    ].join('\n\n') + '\n' };
  }

  async copyCommentDraft(id, value) {
    const draft = this.commentDraftBackup(id, value);
    await this.copyText(draft.text);
    return draft.images ? '批注文字已复制，图片未包含，请另行保留。复制不代表阅读库保存成功。'
      : '批注文字已复制，请先粘贴备份。复制不代表阅读库保存成功。';
  }

  downloadCommentDraft(id, value) {
    const draft = this.commentDraftBackup(id, value);
    const blob = new Blob([draft.markdown], { type: 'text/markdown;charset=utf-8' });
    const href = URL.createObjectURL(blob), link = document.createElement('a');
    try {
      link.href = href; link.download = `未保存批注-${safeMarkdownFilename(this.articleTitle, this.key)}`;
      document.body.appendChild(link); link.click();
    } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(href), 1000); }
    return `已发起文字草稿下载，请确认文件已保存${draft.images ? '；图片未包含，请另行保留' : ''}。这不代表阅读库保存成功。`;
  }

  async downloadMarkdown() {
    const filename = safeMarkdownFilename(this.articleTitle, this.key);
    const blob = new Blob([await this.portableMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const href = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = href; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 0);
    this.noteExportSuccess();
    const stem = filename.replace(/\.md$/i, '');
    return t('cf_toast_downloaded', '已下载《$1》.md', stem);
  }

  async sendToObsidian({ force = false } = {}) {
    const now = Date.now();
    if (!force && this.lastObsidianSentAt && (now - this.lastObsidianSentAt) < 10 * 60 * 1000) {
      return {
        text: t('cf_obsidian_dup_confirm', '再次发送会在 Obsidian 新建一份副本。长期保持同步请用「同步」。'),
        duration: 0,
        actionLabel: t('cf_obsidian_send_anyway', '仍然发送'),
        onAction: async () => {
          const res = await this.sendToObsidian({ force: true });
          this.panel?.notifyAction?.(res);
        },
      };
    }
    const result = buildObsidianNewUri({ title: this.articleTitle, markdown: this.markdown() });
    if (result.mode === 'clipboard') await this.copyText(result.clipboardText);
    openObsidianUri(result.uri, this.panel?.sh);
    this.lastObsidianSentAt = now;
    this.noteExportSuccess();
    const text = result.mode === 'clipboard'
      ? t('cf_obsidian_sent_clipboard', '正文已复制并尝试打开 Obsidian。没有反应？')
      : t('cf_obsidian_sent', '已尝试打开 Obsidian。没有反应？');
    return {
      text,
      duration: 5000,
      actionLabel: t('cf_fallback_download', '改为下载'),
      onAction: async () => {
        const res = await this.downloadMarkdown();
        this.panel?.notifyAction?.(res);
      },
    };
  }

  openQuoteCard(id) {
    const ev = this.items.find((e) => e.id === id && !e.deletedAt);
    if (!ev) return null;
    const isHighlight = ev.action === 'highlight';
    const quote = ev.text || '';
    const note = isHighlight ? (this.commentValue(ev.id) || '') : (ev.extra?.supplement || ev.value || '');
    const color = isHighlight ? (ev.color || 'yellow') : ev.action;
    this.quoteCardModal?.close?.();
    this.quoteCardModal = openQuoteCardModal(this.panel?.sh, {
      quote,
      note,
      title: this.articleTitle,
      url: this.articleUrl,
      color,
      theme: pageTheme() === 'dark' ? 'dark' : 'paper',
      onExport: () => this.noteExportSuccess(),
    });
    return this.quoteCardModal;
  }

  /**
   * 页面加载后接上未完成的解释。
   *
   * 作业只活在服务端内存里，页面一刷新轮询就断了。若不管，那条记录会永远显示
   * "进行中"。这里逐条查一次：还在跑就接着跟，已完成就写回结果，查不到就标成
   * 中断并给重试 —— 三种下场都比"永远转圈"好。
   */
  async resumePending() {
    const pend = this.items.filter((e) => e.action === 'explain' && !e.deletedAt
      && e.extra?.status === 'running');
    for (const ev of pend) {
      if (this.lookupRuns.has(ev.id) || this.explainSubmissions.has(lookupKey(ev))) continue;
      const jobId = ev.extra?.jobId;
      if (!jobId) {
        this.patchLookup(ev.id, { status: 'error', error: '上次未完成（页面已刷新）', progress: '' });
        continue;
      }
      try {
        const job = await api.getJob(jobId);
        if (job.status === 'done' && job.result?.answer) {
          this.saveLookup('explain', {
            text: ev.text, value: job.result.answer, anchor: ev.anchor,
            extra: { question: ev.extra?.question || '' },
          });
        } else if (job.status === 'error' || job.status === 'canceled') {
          this.patchLookup(ev.id, { status: job.status === 'canceled' ? 'canceled' : 'error', error: job.error?.message || '作业已结束' });
        } else {
          // 还在跑 —— 接上去继续跟，别重新提交
          this.followJob(ev.id, jobId, {
            text: ev.text, question: ev.extra?.question || '', anchor: ev.anchor,
          });
        }
      } catch {
        this.patchLookup(ev.id, { status: 'error', error: '作业已过期，可重试', progress: '' });
      }
    }
  }

  meta({ cached, model, truncated, thinking, ctx, via }) {
    // 默认界面只保留会影响用户判断/操作的信息；token、耗时、cache read、
    // 会话续接和 Agent 成本仍在服务端结果与日志里，不再把回答区做成调试控制台。
    if (cached === 'local') {
      const locale = globalThis.navigator?.language || undefined;
      const when = ctx?.cachedAt ? new Date(ctx.cachedAt).toLocaleString(locale, { hour12: false }) : '';
      return `本地已有答案${when ? ` · ${when}` : ''}`;
    }
    if (cached) return '缓存命中';
    return [
      via?.startsWith('agent') ? `${model}（本地 Agent）` : model,
      ctx?.articleTruncated ? '⚠ 正文过长，仅使用前 400k 字符' : null,
      ctx?.truncated ? '⚠ 上下文已截断' : null,
      ctx?.dropped ? `⚠ 已省略 ${ctx.dropped} 轮较早记录` : null,
      thinking === 'unsupported' ? '⚠ 当前模型不支持 think，已自动关闭' : null,
      truncated ? '⚠ 回答可能不完整' : null,
    ].filter(Boolean).join(' · ');
  }

  hintFor(e, { legacy = this.isLegacyService?.() === true } = {}) {
    if (e.code === 'PAIRING_REQUIRED') return t('cf_hint_pairing', '在侧栏点击「连接桌面端」完成连接。批注、复制和下载无需连接。');
    if (e.code === 'NO_FILE_TARGET') return t('cf_hint_no_target', '打开「配置」并选择 Obsidian、思源笔记或本地 Markdown 目录');
    if (e.code === 'FS_PERMISSION') return t('cf_hint_fs_perm', '打开「配置」并点击重新授权');
    if (e.code === 'FS_UNSUPPORTED') return t('cf_hint_fs_unsup', '当前浏览器不支持文件夹写入，可使用底部「下载」');
    if (e.code === 'LLM_BRIDGE_UNAVAILABLE') return t('cf_hint_ai_unavail', 'AI 暂不可用');
    if (e.code === 'LLM_BRIDGE_TIMEOUT') return t('cf_hint_ai_timeout', '本次等待已结束；晚到结果不会写入，可稍后手动重试');
    if (['LLM_BRIDGE_ERROR', 'LLM_BRIDGE_BAD_RESPONSE'].includes(e.code)) return t('cf_hint_ai_retry', 'AI 暂时不可用，请稍后手动重试');
    if (e.code === 'NO_AGENT') return legacy
      ? '在面板「配置」里选一个本地 agent 并点「检测」'
      : t('cf_hint_no_agent', '请在桌面端选择一个本地 Agent 并点「检查」');
    if (e.code === 'AGENT_SPAWN') return legacy
      ? '选中的 agent 没装或不在 PATH 上'
      : t('cf_hint_agent_spawn', '找不到这个 Agent。请在桌面端重新检查已安装的工具');
    if (e.code === 'AGENT_TIMEOUT') return t('cf_hint_agent_timeout', 'Agent 太久没返回；可在设置里调大超时或改用模型 API');
    if (e.code === 'AGENT_AUTH') return t('cf_hint_agent_auth', '这个 Agent 需要先登录：在终端运行 claude 并运行 /login 按提示登录，完成后点「重试」');
    if (['AGENT_EMPTY', 'AGENT_ERROR', 'AGENT_PARSE'].includes(e.code)) return legacy
      ? 'agent 返回异常，看服务端日志'
      : t('cf_hint_agent_err', 'Agent 没有返回可用结果。可在桌面端「数据与恢复 → 运行日志」查看详情');
    if (['NO_API_KEY', 'NO_MODEL', 'NO_BASEURL', 'LLM_NO_API_KEY', 'LLM_NO_MODEL', 'LLM_NO_BASEURL'].includes(e.code)) return t('cf_hint_model_cfg', '在设置里补齐模型连接配置');
    if (e.code === 'NEEDS_REAUTH') return t('cf_hint_direct_reauth', '请一键重新授权本地笔记库文件夹');
    if (e.code === 'NO_VAULT_TARGET') return t('cf_hint_direct_no_vault', '请先在扩展设置页选择 Obsidian / Markdown 笔记库文件夹');
    if (e.code === 'DIRECT_LLM_NOT_CONFIGURED') return t('cf_hint_direct_llm_unconf', '请先在扩展设置页配置免桌面端 AI 模型或本机 Ollama');
    if (e.code === 'HOST_PERMISSION_REQUIRED') return t('cf_hint_host_perm', '请先在扩展设置页点击测试或保存以授予模型域名权限');
    if (e.code === 'LLM_LOCAL_UNAVAILABLE') return t('cf_hint_direct_local_llm', '请确认本机 Ollama 或 LM Studio 正在运行后重试');
    if (e.code === 'LLM_AUTH') return t('cf_hint_direct_llm_auth', '请检查扩展设置页中的模型密钥');
    if (e.status) return t('cf_hint_http_status', '桌面端处理失败（错误 $1）。可在「帮助与诊断」复制报告反馈', e.status);
    return legacy
      ? '本地服务未启动？npm run server'
      : t('cf_hint_desktop_down', '桌面端没有响应。请打开 ContextFlow 桌面端后重试');
  }

  /**
   * 记下查询行为，供面板的「翻译 / 解释」tab 回看。
   * 翻译不进笔记库同步（服务端 db 层按 action 排除），解释会同步。
   */
  saveLookup(action, { text, value, anchor, extra = null }) {
    const draft = { action, text, extra };
    const key = lookupKey(draft);

    // 先按**内容**找已有记录：这样历史上那些随机 uuid 的旧记录也能被原地更新，
    // 不必迁移 id（迁移会牵动 synced 表里的引用）。找不到才用内容派生的稳定 id。
    const prev = this.items.find((e) => e.action === action && !e.deletedAt
      && lookupKey(e) === key);
    if (prev?.extra?.supplement) extra = { ...(extra || {}), supplement: prev.extra.supplement };
    if (prev?.extra?.questionLabel && !extra?.questionLabel) extra = { ...(extra || {}), questionLabel: prev.extra.questionLabel };
    const history = [...(prev?.extra?.history || [])];
    if (prev?.value && value && prev.value !== value) history.push({ value: prev.value, at: prev.updatedAt || prev.createdAt });
    if (history.length) extra = { ...extra, history: history.slice(-5) };

    const ev = {
      id: prev?.id ?? lookupId(this.key, draft),
      urlKey: this.key, url: this.articleUrl, title: this.articleTitle,
      action, text, value, color: null,
      // 锚点由 snapshot() 在选中当时算好（见那里的注释）；缺失时沿用旧记录的
      anchor: anchor ?? prev?.anchor ?? null,
      parentId: null, extra,
      // 保留首次查询时间：列表记的是"你查过什么"，不是"最后一次查的时间"。
      // （列表已改为按文档位置排序，所以这里不再影响顺序，只影响条目上显示的时间，
      //   以及位置相同时的稳定排序。）
      createdAt: prev?.createdAt ?? Date.now(),
    };

    this.items = [...this.items.filter((e) => e.id !== ev.id), ev];
    this.persist([ev]);
    this.reanchor();          // 立刻在原文画出标记，不等下一次 MutationObserver
  }
}

/**
 * 防重复注入。
 *
 * 脚本可能被注入两次（userscript再次点击；扩展重载后旧 content script 仍在）。直接再建
 * shadowHost 会产生两套完整 UI，所以仍用 documentElement 标记做闸。区别是：公开userscript
 * 把“再次执行”解释为切换已有面板，通过固定 DOM 事件通知第一份实例；扩展等普通
 * 入口仍忽略重复注入。
 */
const MARK = 'contextflowLoaded';
const TOGGLE_MARK = 'toggle';
const PANEL_TOGGLE_EVENT = 'contextflow:toggle-panel';

/**
 * 显式启动，**不在模块加载时自动跑**。
 *
 * 两个载体都要在启动前先把传输层配好（扩展入口要 setTransport 换成走 service worker），
 * 若在 import 时就自动启动，那一步永远来不及。
 *
 * @param {{initialPanelOpen?: boolean|null, toggleExisting?: boolean}} options
 * @returns {App|null} 首次启动返回实例；已有实例时返回 null
 */
export function boot({ initialPanelOpen = null, toggleExisting = false, forceQuiet = false, hooks = null } = {}) {
  // 停用名单优先于一切：不建 UI、不订阅、不上传正文，页面上不留任何痕迹。
  const blocked = blockedScope();
  if (blocked) {
    // 首次执行（通常是页面加载）保持绝对安静 —— 否则停用本身就成了新的打扰。
    // userscript载体的「重复执行」是用户主动敲门，这时才弹恢复卡片；
    // 扩展载体的恢复入口在 ext/app.js（点工具栏图标）。
    const loaded = document.documentElement.dataset[MARK];
    if (toggleExisting && loaded === TOGGLE_MARK) {
      showUnblockChip(blocked);
      return null;
    }
    document.documentElement.dataset[MARK] = toggleExisting ? TOGGLE_MARK : '1';
    console.log(`[ContextFlow] 此${blocked === 'site' ? '站点' : '页面'}在停用名单中，未启动`);
    return null;
  }
  if (!forceQuiet && !toggleExisting && isQuietHost()) {
    return null;
  }
  const loaded = document.documentElement.dataset[MARK];
  if (loaded) {
    if (toggleExisting && loaded === TOGGLE_MARK) {
      document.dispatchEvent(new Event(PANEL_TOGGLE_EVENT));
      return null;
    }
    console.warn('[ContextFlow] 本页已在运行，忽略这次重复注入'
      + '（重复注入会产生两套 UI，点击可能落到不可见的那一套上）。刷新页面可重置。');
    return null;
  }
  document.documentElement.dataset[MARK] = toggleExisting ? TOGGLE_MARK : '1';
  let navigationNotice;
  const clearNavigationNotice = () => { releaseThemeHost(navigationNotice); navigationNotice?.host?.remove(); navigationNotice = null; };
  const app = articleSession({
    create: options => {
      const instance = new App(options || { initialPanelOpen });
      if (hooks && typeof hooks === 'object') Object.assign(instance, hooks);
      return instance;
    }, keyOf: urlKey,
    href: () => location.href,
    onTransition: clearNavigationNotice,
    onError: (error, retry, previous, phase) => {
      const startup = phase === 'startup';
      console.warn('[ContextFlow] 阅读记录暂不可用：', error.message);
      if (!document.body) return;
      navigationNotice ??= shadowHost('article-transition', `${FLOAT}.notice{position:fixed;top:14px;left:50%;transform:translateX(-50%);width:min(480px,calc(100vw - 28px));padding:15px;background:${T.paper};color:${T.ink};font:13px/1.6 ${T.sans};border:1px solid ${T.line};border-left:3px solid ${T.bad};border-radius:${T.radius};box-shadow:${T.shadowFloat}}.notice p{margin:7px 0 12px}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions button{border:1px solid ${T.line};background:${T.paperRaised}}`, 2147483647);
      if (!navigationNotice.getElementById('route-notice')) navigationNotice.innerHTML += '<section class="notice" id="route-notice" role="alert"><strong>上一页草稿尚未安全保存</strong><p></p><div class="actions"><button type="button" id="route-retry">重试保存并切换</button><button type="button" id="route-copy">复制上一页记录</button></div></section>';
      navigationNotice.querySelector('strong').textContent = startup ? '暂时无法打开本地阅读记录' : '上一页草稿尚未安全保存';
      navigationNotice.querySelector('p').textContent = startup ? '本地存储暂不可用，现有记录已保留。请重试；持续失败时，可在扩展设置的「帮助与诊断」中检查。' : `${error.message}。记录仍属于上一页；保存成功后再切换，不会写入当前文章。`;
      navigationNotice.getElementById('route-retry').textContent = startup ? '重试打开' : '重试保存并切换';
      navigationNotice.getElementById('route-copy').hidden = startup;
      navigationNotice.getElementById('route-retry').onclick = () => retry();
      navigationNotice.getElementById('route-copy').onclick = async () => {
        try { await previous.copyMarkdown(); navigationNotice.querySelector('strong').textContent = '上一页记录已复制，请妥善保留'; }
        catch (copyError) { navigationNotice.querySelector('p').textContent = copyError.message; }
      };
    },
  });
  if (toggleExisting) {
    document.addEventListener(PANEL_TOGGLE_EVENT, () => app.togglePanel());
  }
  // start 是异步的（要对账、上传正文），但调用方需要立刻拿到实例
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.start(), { once: true });
  } else {
    app.start();
  }
  return app;
}
