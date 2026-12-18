// 原位批注编辑器。
//
// 与右侧栏不各存一份状态：每次输入先交给 App 的共享草稿，再由 App 镜像到另一处；
// 500ms 停顿或失焦时才持久化，避免每个按键都写 localStorage / IDB / 服务端。
import { T, FLOAT, shadowHost, releaseThemeHost } from './theme.js';
import { EventScope } from './event-scope.js';
import { brandMark, icon } from './icons.js';
import { RichComposer, RICH_COMPOSER_CSS } from './rich-composer.js';
import { t, quoteWrap } from '../core/i18n.js';

const CSS = `${FLOAT}${RICH_COMPOSER_CSS}
  .card{display:none;flex-direction:column;width:min(430px,calc(100vw - 24px));padding:0 0 12px;
        overflow:hidden;border-radius:12px;background:${T.glassRaised}}
  .card::before{content:'';position:absolute;top:0;left:18px;width:44px;height:2px;border-radius:0 0 2px 2px;background:${T.accent}}
  .card.on{display:flex;animation:cf-cmt-in .26s ${T.spring}}
  @keyframes cf-cmt-in{from{opacity:0;transform:translateY(6px) scale(.975)}to{opacity:1;transform:none}}
  .card.recovering{max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px);overflow-y:auto}
  .hd{display:flex;align-items:center;justify-content:space-between;min-height:52px;padding:9px 10px 8px 14px;
      border-bottom:1px solid ${T.lineSoft};background:${T.paper}}
  .hd-lock{display:flex;align-items:center;gap:9px;min-width:0}
  .hd-seal{width:28px;height:28px;display:grid;place-items:center;flex:0 0 auto;border:1px solid ${T.line};
      border-radius:7px;background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular};color:${T.inkSoft}}
  .hd-seal .mk{width:17px;height:17px}
  .hd-copy{display:flex;flex-direction:column;gap:2px;min-width:0}
  .hd-copy b{font-size:13.5px;line-height:1.15;font-weight:680;letter-spacing:-.02em;color:${T.ink}}
  .hd-copy small{font:600 10.5px/1.2 ${T.mono};letter-spacing:.08em;color:${T.quote}}
  .x{all:unset;box-sizing:border-box;cursor:pointer;width:30px;height:30px;border-radius:7px;
     display:grid;place-items:center;color:${T.quote};transition:background .16s ${T.easeOut},color .16s ${T.easeOut},transform .24s ${T.spring}}
  .x .ico{width:16px;height:16px}.x:hover{background:${T.hover};color:${T.ink}}.x:active{transform:scale(.92)}
  .x:focus-visible{outline:2px solid ${T.focusLine};outline-offset:1px}

  .source{margin:15px 16px 0;padding:0 0 0 12px;border-left:2px solid ${T.accent}}
  .eyebrow{font:600 10.5px/1.3 ${T.mono};letter-spacing:.09em;text-transform:uppercase;color:${T.quote}}
  .src{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
       padding-top:6px;font:italic 14px/1.62 ${T.serif};color:${T.quote};overflow-wrap:anywhere}
  .edit{padding:14px 16px 0}
  .edit label{display:block;margin-bottom:6px;font:600 10.5px/1.2 ${T.mono};letter-spacing:.09em;text-transform:uppercase;color:${T.quote}}
  .edit .rc{max-height:min(39vh,330px);padding:8px 11px;border:1px solid ${T.line};border-radius:8px;
       background:${T.paperRaised};overflow-y:auto;transition:border-color .16s ${T.easeOut},box-shadow .16s ${T.easeOut}}
  .edit .rc:focus-within{border-color:${T.focusLine};background:${T.paper};box-shadow:0 0 0 3px ${T.focusRing}}
  .edit .rc-figure{margin-left:0;margin-right:0}.edit .rc-media img{max-height:190px}
  .ft{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 16px 0}
  .state{display:inline-flex;align-items:center;gap:5px;min-width:0;color:${T.quote};font-size:12px}
  .state .ico{width:14px;height:14px;color:${T.accent}}
  .state.saved{color:${T.ok}}.state.saved .ico{color:${T.ok}}
  .state.bad{color:${T.bad}}.state.bad .ico{color:${T.bad}}
  .done{min-height:34px;display:inline-flex;align-items:center;gap:5px;padding:6px 13px;border:1px solid ${T.accent};
        border-radius:var(--cf-radius-control);background:${T.accent};color:${T.onAccent};font-size:13px;font-weight:620;white-space:nowrap;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.26)}
  .done:hover:not(:disabled){background:${T.accentHover};border-color:${T.accentHover};color:${T.onAccent};transform:translateY(-1px)}
  .done .ico{width:14px;height:14px}
  .draft-recovery{margin:12px 16px 0;padding:10px 11px;border:1px solid ${T.line};border-radius:6px;background:${T.paperRaised}}
  .draft-recovery[hidden]{display:none}.draft-actions{display:flex;flex-wrap:wrap;gap:8px}
  .draft-actions button{display:inline-flex;align-items:center;gap:5px;padding:6px 9px;min-height:32px;
    border:1px solid ${T.line};border-radius:var(--cf-radius-control);background:${T.paper};color:${T.ink};font-size:12px}
  .draft-actions button:hover:not(:disabled){background:${T.hover}}.draft-actions .ico{width:14px;height:14px}
  .draft-backup-status{margin:7px 0 0;font-size:11.5px;line-height:1.6;color:${T.quote};overflow-wrap:anywhere}
  .draft-backup-status.bad{color:${T.bad}}
  @media (max-width:420px){
    .hd-copy small{display:none}.source{margin-left:14px;margin-right:14px}.edit{padding-left:14px;padding-right:14px}
    .ft{padding-left:14px;padding-right:14px}.state{max-width:220px}
  }
`;

export class CommentPopover {
  /** @param {{onInput?:function,onCommit?:function,onClose?:function,onCopyDraft?:function,onDownloadDraft?:function}} o */
  constructor(o = {}) {
    this.o = o;
    this.events = new EventScope();
    const sh = shadowHost('tip-comment', CSS, 2147483647);
    sh.innerHTML += `<section class="card" id="c" aria-label="${t('cf_comment_editor_aria', '原位批注编辑器')}">
      <div class="hd">
        <span class="hd-lock"><span class="hd-seal">${brandMark()}</span>
          <span class="hd-copy"><b>${t('comment_title', '批注')}</b><small>${t('comment_sync_sub', '与右侧栏同步')}</small></span></span>
        <button class="x" id="x" type="button" title="${t('cf_collapse', '收起')}" aria-label="${t('cf_comment_close_aria', '收起批注编辑器')}">${icon('close')}</button>
      </div>
      <section class="source"><div class="eyebrow">${t('comment_source_label', '引用原文')}</div><div class="src" id="src"></div></section>
      <div class="edit"><label>${t('comment_thought_label', '你的想法')}</label><div id="q"></div></div>
      <section class="draft-recovery" id="draftRecovery" aria-label="${t('cf_draft_recovery_aria', '备份未保存的批注')}" hidden>
        <div class="draft-actions"><button id="copyDraft" type="button">${icon('copy')}<span>${t('cf_copy_note', '复制批注')}</span></button>
          <button id="downloadDraft" type="button">${icon('download')}<span>${t('cf_download_draft', '下载草稿')}</span></button></div>
        <p class="draft-backup-status" id="draftBackupStatus" role="status" aria-live="polite">${t('cf_draft_memory_warn', '草稿仅保留在当前页面内存中。请先备份，再刷新页面恢复连接。')}</p>
      </section>
      <div class="ft"><span class="state" id="state" role="status">${icon('sync')}<span>${t('comment_live_sync', '与右侧栏实时同步')}</span></span>
        <button class="done" id="done" type="button">${icon('check')}<span>${t('comment_done', '完成')}</span></button></div>
    </section>`;
    this.sh = sh;
    this.$ = (id) => sh.getElementById(id);
    this.el = this.$('c');
    this.composer = new RichComposer(this.$('q'), {
      placeholder: t('comment_placeholder', '写下你的想法…'), debounce: 500,
      onInput: (value) => {
        this.dirty = true;
        if (this.recoveryError) this.$('draftBackupStatus').textContent = '内容已修改，请重新复制或下载当前草稿；尚未保存到浏览器。';
        try {
          this.o.onInput?.(this.id, value);
          this.status(t('cf_saving_browser', '正在保存到浏览器…'));
        } catch (e) {
          this.status(t('cf_sync_err', '同步失败：$1', e?.message || e), 'bad');
        }
      },
      onCommit: () => this.commit(),
      onAsset: (file) => this.saveAsset(file),
      resolveAsset: (id) => this.o.resolveAsset?.(id),
    });
    Object.defineProperty(this, 'input', { get: () => this.composer.list.querySelector('.rc-text') });
    this.$('x').onclick = () => this.close();
    this.$('done').onclick = () => {
      const id = this.id, value = this.composer.value();
      const done = (ok) => {
        if (ok && this.id === id && !this.dirty && this.composer.value() === value) {
          this.o.onDone?.(id, value);
          this.close(false);
        }
      };
      const result = this.commit({ retry: true });
      if (result?.then) result.then(done);
      else done(result);
    };
    this.$('copyDraft').onclick = () => { void this.backupDraft('copy'); };
    this.$('downloadDraft').onclick = () => { void this.backupDraft('download'); };

    this.$('q').addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault(); this.$('done').click();
      } else if (e.key === 'Escape') {
        e.preventDefault(); this.close();
      }
    });

    this.events.listen(document, 'click', (e) => {
      if (performance.now() - (this.openedAt ?? 0) < 400) return;
      if (!e.target?.closest?.('[data-contextflow]')) this.close();
    });
  }

  /** @param {DOMRect|object} rect @param {{id:string,source?:string,value?:string}} data */
  open(rect, data) {
    if (this.disposed) return this;
    if (this.recoveryError && this.id) {
      // The old content script cannot restore its runtime by changing selection.
      // Keep the only editable copy available until a real save is confirmed.
      this.el.classList.add('on'); this.status('');
      return this;
    }
    if (this.hasUnsettledAssets) {
      this.el.classList.add('on');
      this.status('', '', '图片处理完成后再切换批注，原位草稿已保留。');
      return this;
    }
    if (!this.open$) {
      let active = document.activeElement;
      while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
      this.returnFocus = active;
    }
    // 极端情况下用户没关上一条就用键盘重新划选：先提交旧草稿，不能因复用组件丢字。
    if (this.open$ && this.id && this.id !== data.id) {
      const previous = this.id;
      const result = this.commit();
      if (result === false || this.pendingSave) {
        this.status(this.pendingSave ? '批注正在保存，请完成后再切换，当前草稿已保留。' : '批注尚未保存成功，请先重试或复制备份。', this.pendingSave ? '' : 'bad');
        return this;
      }
      clearTimeout(this.saveTimer);
      this.o.onClose?.(previous);
    }
    this.id = data.id;
    this.anchorRect = rect;
    this.$('src').textContent = data.source ? quoteWrap(data.source) : '';
    this.composer.setValue(String(data.value ?? ''), true);
    this.dirty = false;
    this.status(t('comment_live_sync', '与右侧栏实时同步'));
    this.el.classList.add('on');
    this.openedAt = performance.now();
    this.grow();
    this.place(rect);
    clearTimeout(this.focusTimer);
    this.focusTimer = setTimeout(() => { if (!this.disposed && this.open$) this.input?.focus(); }, 0);
    return this;
  }

  /** 侧栏输入时反向镜像；只接受当前正在编辑的高亮。 */
  setValue(id, value) {
    if (!this.open$ || id !== this.id) return this;
    if (this.hasUnsettledAssets) {
      this.status('', '', '原位图片草稿已保留，请处理完成后再修改侧栏。');
      return this;
    }
    this.composer.setValue(String(value ?? ''));
    this.dirty = !!this.recoveryError; // A mirrored edit is not proof of durability.
    this.status(t('cf_synced_sidebar_edit', '已同步侧栏修改'), 'saved');
    return this;
  }

  markSaved(id, value) {
    if (this.open$ && id === this.id && (value === undefined || value === this.composer.value())) {
      // Unqualified asset status notifications cannot clear a failed text save.
      if (this.recoveryError && value === undefined) return this;
      if (this.recoveryError) this.dirty = false;
      this.recoveryError = null;
      this.el.classList.remove('recovering');
      this.$('draftRecovery').hidden = true;
      this.status(t('cf_saved_browser', '已保存在浏览器'), 'saved');
    }
    return this;
  }

  get hasUnsettledAssets() { return !!this.composer?.blocks?.some(block => block.pending || block.error); }

  preserveDisconnectedDraft(error) {
    if (error?.code !== 'EXTENSION_CONTEXT_INVALIDATED') return;
    this.recoveryError = error; this.dirty = true;
    this.$('draftRecovery').hidden = false;
    this.el.classList.add('on', 'recovering'); this.status(''); this.place(this.anchorRect);
  }

  status(text, cls = '', assetContext = '') {
    if (this.disposed) return;
    const pending = this.composer?.blocks?.some(block => block.pending);
    const failed = this.composer?.blocks?.find(block => block.error);
    if (this.recoveryError) { text = `保存失败：${this.recoveryError.message}`; cls = 'bad'; }
    else if (pending) { text = `正在保存图片…${assetContext}`; cls = 'saving'; }
    else if (failed) { text = `图片保存失败：${failed.error}。请移除后重新粘贴。${assetContext}`; cls = 'bad'; }
    this.$('done').disabled = !!(pending || failed);
    this.$('done').querySelector('span').textContent = this.recoveryError ? t('cf_retry_save', '重试保存') : t('comment_done', '完成');
    const el = this.$('state');
    el.className = `state${cls ? ` ${cls}` : ''}`;
    el.querySelector('span').textContent = text;
  }

  saveAsset(file) {
    const id = this.id;
    this.status('正在保存图片…');
    let result;
    try { result = this.o.onAsset?.(file); } catch (error) { result = Promise.reject(error); }
    return Promise.resolve(result).catch(error => {
      if (!this.disposed && this.id === id) this.preserveDisconnectedDraft(error);
      throw error;
    }).finally(() => {
      if (this.disposed) return;
      // RichComposer applies pending/error and triggers its commit after the
      // asset promise settles. Refresh after that work, including failures
      // where the composer intentionally does not emit a partial document.
      clearTimeout(this.assetStatusTimer);
      this.assetStatusTimer = setTimeout(() => {
        if (this.disposed || this.id !== id) return;
        if (this.hasUnsettledAssets) this.status('');
        else if (this.dirty || this.pendingSave) this.status('正在保存到浏览器…');
        else this.markSaved(id);
      }, 0);
    });
  }

  async backupDraft(kind) {
    if (this.disposed || !this.recoveryError || this.backupWorking) return false;
    const id = this.id, value = this.composer.value();
    const focus = this.sh.activeElement;
    const button = this.$(kind === 'copy' ? 'copyDraft' : 'downloadDraft');
    const hint = this.$('draftBackupStatus');
    this.backupWorking = true;
    for (const control of [this.$('copyDraft'), this.$('downloadDraft')]) control.disabled = true;
    button.setAttribute('aria-busy', 'true');
    hint.classList.remove('bad'); hint.textContent = kind === 'copy' ? '正在复制当前批注草稿…' : '正在准备草稿文件…';
    try {
      const action = kind === 'copy' ? this.o.onCopyDraft : this.o.onDownloadDraft;
      if (typeof action !== 'function') throw new Error('backup unavailable');
      const result = await action(id, value);
      if (result === false) throw new Error('backup unavailable');
      if (this.disposed || this.id !== id) return false;
      hint.textContent = this.composer.value() !== value
        ? `${kind === 'copy' ? '已复制' : '已准备下载'}操作时的草稿；当前内容又有修改，请再次备份。尚未保存到浏览器。`
        : typeof result === 'string' && result.trim() ? result
          : kind === 'copy' ? '已复制当前批注草稿，尚未保存到浏览器。请确认备份后再刷新。'
            : '草稿文件已准备下载，尚未保存到浏览器。请确认文件后再刷新。';
      if (this.hasUnsettledAssets) hint.textContent += ' 尚未保存的图片不会包含在此次文字备份中。';
      return true;
    } catch {
      if (!this.disposed && this.id === id) {
        hint.classList.add('bad');
        hint.textContent = kind === 'copy' ? '复制未完成。请选中上方文字手动复制，或使用「下载草稿」；不要直接刷新。'
          : '草稿下载未完成。请使用「复制批注」或手动复制上方文字；不要直接刷新。';
      }
      return false;
    } finally {
      this.backupWorking = false;
      if (!this.disposed) {
        for (const control of [this.$('copyDraft'), this.$('downloadDraft')]) control.disabled = false;
        button.removeAttribute('aria-busy');
        if (!this.sh.activeElement && focus?.isConnected) focus.focus({ preventScroll: true });
      }
    }
  }

  commit({ retry = false } = {}) {
    clearTimeout(this.saveTimer);
    if (this.disposed) return this.pendingSave || true;
    if (this.recoveryError && !retry) { this.status(''); return false; }
    if (this.hasUnsettledAssets) { this.status(''); return false; }
    if (!this.dirty || !this.id) return this.pendingSave || true;
    const id = this.id, value = this.composer.value();
    this.dirty = false;
    this.status('正在保存到浏览器…');
    try {
      const result = this.o.onCommit?.(id, value);
      const success = () => { if (id === this.id && !this.dirty) this.markSaved(id, value); return true; };
      const failure = (e) => {
        if (id === this.id && (value === this.composer.value() || e?.code === 'EXTENSION_CONTEXT_INVALIDATED')) {
          this.dirty = true;
          this.preserveDisconnectedDraft(e);
          this.status(`保存失败：${e?.message || e}`, 'bad');
        }
        return false;
      };
      if (!result?.then) return success();
      const pending = Promise.resolve(result).then(success, failure).finally(() => { if (this.pendingSave === pending) this.pendingSave = null; });
      this.pendingSave = pending;
      return pending;
    } catch (e) {
      this.dirty = true;
      this.preserveDisconnectedDraft(e);
      this.status(`保存失败：${e?.message || e}`, 'bad');
      return false;
    }
  }

  grow() {
    for (const ta of this.composer.list.querySelectorAll('.rc-text')) {
      ta.style.height = 'auto'; ta.style.height = `${Math.max(28, ta.scrollHeight + 1)}px`;
    }
  }

  place(rect) {
    const box = this.el.getBoundingClientRect();
    const w = box.width || 430, h = box.height || 260;
    const center = (rect?.left ?? 8) + (rect?.width ?? 0) / 2;
    const left = Math.min(Math.max(8, center - w / 2), Math.max(8, innerWidth - w - 8));
    const below = (rect?.bottom ?? 0) + 10;
    const top = below + h > innerHeight ? Math.max(8, (rect?.top ?? 0) - h - 10) : below;
    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(Math.min(top, Math.max(8, innerHeight - h - 8)))}px`;
  }

  close(commit = true) {
    clearTimeout(this.focusTimer);
    if (!this.open$) return;
    if (this.recoveryError) { this.status(''); return false; }
    if (commit && this.hasUnsettledAssets) {
      this.status('', '', '图片处理完成后再收起，原位草稿已保留。');
      return false;
    }
    if (commit) {
      const result = this.commit();
      if (result === false) return false;
      if (result?.then) {
        const id = this.id, value = this.composer.value();
        return result.then(ok => {
          if (ok && this.id === id && !this.dirty && this.composer.value() === value) this.close(false);
          return ok;
        });
      }
    }
    clearTimeout(this.saveTimer);
    const id = this.id;
    const restoreFocus = !!this.sh.activeElement;
    this.el.classList.remove('on');
    this.o.onClose?.(id);
    if (restoreFocus && this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
  }

  get open$() { return !!this.el?.classList.contains('on'); }

  /** The owning App flushes first; retiring a UI must not commit a second time. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.events.dispose();
    clearTimeout(this.saveTimer); clearTimeout(this.focusTimer); clearTimeout(this.assetStatusTimer); clearTimeout(this.composer?.saveTimer);
    this.el.classList.remove('on'); this.returnFocus = null; this.id = null;
    releaseThemeHost(this.sh.host); this.sh.host.remove();
  }
}
