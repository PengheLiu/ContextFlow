import { readingLibrarySnapshot, restoreReadingLibrary, getOfflineAsset } from '../core/offline-store.js';
import { libraryArticles, searchLibrary, encodeReadingBackup, decodeReadingBackup, MAX_BACKUP_BYTES } from '../core/reading-library.js';
import { renderArticleMarkdown, safeMarkdownFilename, groupByCategory, CATEGORIES, displayQuestion } from '../core/markdown.js';
import { summarizeArticleCounts, formatArticleCounts } from '../core/reading-records.js';
import { buildSourceJumpUrl } from '../core/reading-jump.js';
import { buildObsidianNewUri, openObsidianUri } from '../core/obsidian-uri.js';
import { REVIEW_URL, GITHUB_REPO_URL, shouldShowReviewPrompt } from '../core/review-prompt.js';
import { t, tp } from '../core/i18n.js';
import { inlineAssetTokens, assetIds, splitAssetDocument } from '../core/assets.js';
import { BASE, T } from '../skill/theme.js';
import { renderMarkdownInto, MARKDOWN_CSS } from '../skill/markdown-view.js';
import { openQuoteCardModal } from '../skill/quote-card.js';

const CSS=`
 [hidden]{display:none!important}
 :host{display:block;container-type:inline-size}.library{color:${T.ink};font:13.5px/1.65 ${T.sans};padding-top:30px}
 h1{font:650 31px/1.3 ${T.serif};letter-spacing:-.03em;margin:0 0 9px}h2{font-size:17px;font-weight:620;letter-spacing:-.015em;line-height:1.45;margin:0;overflow-wrap:anywhere}
 p{margin:7px 0 15px;overflow-wrap:anywhere}.muted{color:${T.quote}}
 .kicker{display:inline-flex;align-items:center;gap:8px;font:600 10.5px/1.2 ${T.mono};color:${T.accent};letter-spacing:.13em;text-transform:uppercase;margin:0 0 10px}
 .kicker::before{content:'';width:16px;height:1.5px;border-radius:2px;background:${T.accent}}
 .library-tools,.preview-tools,.data-actions,.pager{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
 button.action{padding:7px 13px;border:1px solid ${T.line};border-radius:var(--cf-radius-control);background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular},0 1px 2px rgba(20,20,19,.04);font-size:12px;font-weight:560;min-height:36px;color:${T.inkSoft}}
 button.action:hover{border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
 button.primary{background:${T.accent};border-color:${T.accent};color:${T.onAccent};box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 1px 2px rgba(20,20,19,.14)}
 button.primary:hover{background:${T.accentHover};border-color:${T.accentHover};color:${T.onAccent};transform:translateY(-1px)}
 .stats{margin:18px 0 14px;padding:12px 16px;border:1px solid ${T.lineSoft};border-left:2.5px solid ${T.accent};border-radius:12px;background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular},0 1px 2px rgba(20,20,19,.04);color:${T.inkSoft};font:560 12.5px/1.5 ${T.mono};font-variant-numeric:tabular-nums}
 .review-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 14px;padding:10px 14px;border:1px solid ${T.line};border-radius:12px;background:${T.paperRaised};color:${T.inkSoft};font-size:12.5px;line-height:1.5}
 .review-copy{flex:1 1 260px}
 .review-actions{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}
 .review-primary{display:inline-flex;align-items:center;padding:5px 11px;border:1px solid ${T.accent};border-radius:8px;background:${T.accent};color:${T.onAccent};text-decoration:none;font-size:12px;font-weight:580;white-space:nowrap}
 .review-primary:hover{background:${T.accentHover};border-color:${T.accentHover}}
 .review-secondary{display:inline-flex;align-items:center;padding:5px 10px;border:1px solid ${T.line};border-radius:8px;background:${T.paper};color:${T.inkSoft};text-decoration:none;font-size:12px;font-weight:560;white-space:nowrap}
 .review-secondary:hover{border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
 .review-link{padding:4px 7px;font-size:12px;color:${T.quote};white-space:nowrap}
 .review-link:hover{color:${T.ink};background:${T.hover}}
 .library-tools{margin:14px 0 16px;padding:14px 16px;border:1px solid ${T.lineSoft};border-radius:14px;background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular};align-items:end}.search{flex:1;min-width:170px}label{display:block;font:600 10.5px/1.3 ${T.mono};letter-spacing:.07em;text-transform:uppercase;color:${T.quote}}
 input,select{width:100%;min-width:0;margin-top:6px;padding:8px 11px;border:1px solid ${T.line};border-radius:8px;background:${T.paper};color:${T.ink};font:13px ${T.sans};min-height:38px;transition:border-color .16s ${T.easeOut},box-shadow .16s ${T.easeOut},background .16s ${T.easeOut}}
 input:hover,select:hover{border-color:${T.lineStrong}}
 input:focus,select:focus{outline:none;border-color:${T.focusLine};background:${T.paperRaised};box-shadow:0 0 0 3px ${T.focusRing}}
 .results{margin:0 0 11px;color:${T.quote};font:520 11.5px/1.3 ${T.mono};font-variant-numeric:tabular-nums}.library-grid{display:grid;grid-template-columns:minmax(240px, .82fr) minmax(0,1.48fr);gap:18px;align-items:start}
 .article-list{display:grid;gap:9px}.article-button{display:block;width:100%;min-width:0;text-align:left;padding:14px 16px;border:1px solid ${T.lineSoft};border-radius:12px;background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular};transition:border-color .16s ${T.easeOut},background .16s ${T.easeOut},transform .28s ${T.spring},box-shadow .2s ${T.easeOut}}
 .article-button:hover{border-color:${T.lineStrong};transform:translateY(-1.5px);box-shadow:${T.shadowControl}}
 .article-button[aria-pressed=true]{border-color:${T.accent};background:${T.accentWash};box-shadow:inset 2.5px 0 0 ${T.accent},inset 0 1px 0 ${T.specular};transform:none}
 .article-title{display:block;font-weight:630;letter-spacing:-.012em;line-height:1.45;overflow-wrap:anywhere;color:${T.ink}}
 .article-meta,.article-excerpt{display:block;margin-top:5px;font-size:11.5px;color:${T.quote};overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.article-meta{font-family:${T.sans};font-size:11.5px}.article-excerpt{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin-top:7px;line-height:1.6}
 .preview{position:sticky;top:18px;max-height:calc(100vh - 36px);overflow-y:auto;min-width:0;border:1px solid ${T.line};border-radius:16px;background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular},${T.shadowControl};padding:22px 24px}.preview-heading{font:600 20px/1.4 ${T.serif};letter-spacing:-.02em;outline-offset:4px}
 .preview-tools{padding:12px 0 14px;margin-bottom:16px;border-bottom:1px solid ${T.lineSoft};font-size:12px}.preview-tools a{display:inline-flex;align-items:center;padding:6px 11px;border:1px solid ${T.accentSoft};border-radius:8px;background:${T.accentWash};color:${T.accent};text-decoration:none;font-weight:580}.preview-tools a:hover{background:${T.accentSoft}}.preview-body{min-width:0;display:grid;gap:16px}
 .preview-section{display:grid;gap:9px}
 .preview-section-title{margin:0;font:650 11.5px/1.3 ${T.sans};letter-spacing:.04em;color:${T.quote}}
 .lib-card{padding:12px 14px;border:1px solid ${T.lineSoft};border-radius:12px;background:${T.paper};display:grid;gap:8px}
 .lib-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:${T.quote}}
 .lib-card-q{font:620 13px/1.5 ${T.sans};color:${T.ink};margin:0}
 .lib-card-quote{margin:0;padding:1px 0 1px 10px;border-left:2.5px solid var(--card-accent,${T.accent});color:${T.quote};font:13px/1.62 ${T.sans};white-space:pre-wrap;overflow-wrap:anywhere}
 .lib-card-body{min-width:0;font-size:13px;line-height:1.68;color:${T.ink}}
 .lib-card-supp{padding-top:8px;border-top:1px dashed ${T.lineSoft};font-size:12.5px;color:${T.inkSoft}}
 .lib-card-supp-label{font-size:11px;font-weight:620;color:${T.quote};margin-bottom:4px}
 .lib-card-actions{display:inline-flex;align-items:center;gap:6px;margin-left:auto;flex-wrap:wrap}
 .lib-card-action{display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:6px;border:1px solid ${T.lineSoft};background:${T.paperRaised};color:${T.inkSoft};font-size:11.5px;font-weight:560;white-space:nowrap;cursor:pointer}
 .lib-card-action:hover{border-color:${T.lineStrong};background:${T.sunkHover};color:${T.ink}}
 .lib-jump-link{display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:6px;border:1px solid ${T.lineSoft};background:${T.paperRaised};color:${T.accent};text-decoration:none;font-size:11.5px;font-weight:560;white-space:nowrap}
 .lib-jump-link:hover{border-color:${T.accentSoft};background:${T.accentWash}}
 .preview-body figure{margin:10px 0}.preview-body img{max-width:100%;max-height:480px;border:1px solid ${T.line};border-radius:10px;object-fit:contain}.preview-body figcaption{font-size:11.5px;color:${T.quote}}
 .empty{padding:34px 20px;border:1px dashed ${T.line};border-radius:14px;background:${T.paperRaised};text-align:center;color:${T.quote}}.empty strong{display:block;color:${T.inkSoft};font:600 14.5px/1.45 ${T.serif}}.empty p{margin-bottom:0;font-size:12.5px}
 .pager{justify-content:space-between;margin:13px 0;font:520 11.5px/1.3 ${T.mono};color:${T.quote};font-variant-numeric:tabular-nums}.data-box{margin:34px 0 15px;padding:24px 26px;border:1px solid ${T.lineSoft};border-radius:16px;background:${T.paperRaised};box-shadow:inset 0 1px 0 ${T.specular}}.data-box h2{font-family:${T.serif};font-size:21px}
 .notice{position:sticky;top:12px;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border:1px solid ${T.line};border-left:2.5px solid ${T.accent};border-radius:10px;background:${T.glassRaised};backdrop-filter:blur(16px);color:${T.inkSoft};margin:12px 0;font-size:12px;overflow-wrap:anywhere;box-shadow:inset 0 1px 0 ${T.specular},${T.shadowControl}}.notice:empty{display:none}.notice.bad{background:${T.badSoft};color:${T.bad};border-color:${T.bad}}
 .notice-act{padding:3px 9px;border:1px solid ${T.line};border-radius:6px;background:${T.paperRaised};color:${T.accent};font-size:12px;font-weight:600;white-space:nowrap}
 .notice-act:hover{background:${T.accentWash};border-color:${T.accentSoft}}
 .restore-preview{margin-top:16px;padding:18px;border:1px solid ${T.lineStrong};border-radius:12px;background:${T.paper}}.restore-preview p{font-size:12.5px}
 .privacy-note{font-size:11.5px;color:${T.quote};line-height:1.65;margin-top:11px}.preview-body .md{font-size:13px}
 .library-shortcuts{margin:0 0 15px}.library-shortcuts button{padding:3px 0;color:${T.accent};font-size:12px;font-weight:580}
 mark.search-hit{background:${T.warningSoft};color:${T.ink};padding:1px 3px;border-radius:4px;box-shadow:inset 0 0 0 1px ${T.warningLine}}
 mark.search-hit.current{background:${T.accent};color:${T.onAccent};box-shadow:0 0 0 2px ${T.accentSoft}}
 .match-nav{display:inline-flex;align-items:center;gap:5px;margin-left:auto;font:550 11.5px/1 ${T.mono};font-variant-numeric:tabular-nums;color:${T.inkSoft}}
 .match-nav button{padding:3px 8px;min-height:26px;font-size:11px;border:1px solid ${T.line};border-radius:6px;background:${T.paperRaised};color:${T.ink}}
 .match-nav button:hover{background:${T.sunkHover};border-color:${T.lineStrong}}
 @container(max-width:700px){.library-grid{grid-template-columns:minmax(0,1fr)}.preview{position:static;max-height:none;overflow-y:visible;padding:15px}.library-tools{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.library-tools>.search{grid-column:1/-1}.library-tools>button{grid-column:1/-1;justify-self:end}.library h1{font-size:27px}}
`;
const ACCENT_BY_COLOR = { yellow: '#d4a100', green: '#2ea043', blue: '#0a84ff', pink: '#e03e6b', explain: T.accent, translate: T.blue };
const FORMAT_TIME=time=>time ? new Date(time).toLocaleString(globalThis.navigator?.language || undefined,{hour12:false}) : t('lib_time_unknown','时间未记录');
const node=(tag,className,value)=>{const el=document.createElement(tag);if(className)el.className=className;if(value!=null)el.textContent=value;return el;};
const queryTerms=raw=>[...new Set(String(raw || '').trim().split(/\s+/).filter(Boolean))].sort((a,b)=>b.length-a.length);
const buildHighlightRegex=terms=>{
  if(!terms.length)return null;
  const escaped=terms.map(term=>term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  return new RegExp(escaped.join('|'),'gi');
};
const plainText=value=>splitAssetDocument(value || '').map(block=>block.type==='image' ? t('lib_img_token','〔图片：$1〕',block.alt || t('lib_img_screenshot','截图')) : block.value).join('');
function appendHighlighted(target,text,regex,limit={count:0,max:400}) {
  const str=String(text || '');
  if(!regex || !str || limit.count>=limit.max){target.append(document.createTextNode(str));return;}
  regex.lastIndex=0;let last=0,match;
  while((match=regex.exec(str))!==null) {
    if(!match[0]){regex.lastIndex++;continue;}
    if(match.index>last)target.append(document.createTextNode(str.slice(last,match.index)));
    const mark=document.createElement('mark');mark.className='search-hit';mark.textContent=match[0];
    target.append(mark);last=match.index+match[0].length;
    if(++limit.count>=limit.max)break;
  }
  if(last<str.length)target.append(document.createTextNode(str.slice(last)));
}
function highlightElementTree(root,regex,limit={count:0,max:400}) {
  if(!regex || !root)return;
  const textNodes=[];
  const walk=el=>{
    for(let child=el.firstChild;child;child=child.nextSibling) {
      if(child.nodeType===Node.TEXT_NODE){if(child.nodeValue)textNodes.push(child);}
      else if(child.nodeType===Node.ELEMENT_NODE && !['SCRIPT','STYLE','MARK'].includes(child.tagName) && !child.classList?.contains('katex'))walk(child);
    }
  };
  walk(root);
  for(const textNode of textNodes) {
    if(limit.count>=limit.max)break;
    const str=textNode.nodeValue;
    regex.lastIndex=0;
    if(!regex.test(str))continue;
    const frag=document.createDocumentFragment();
    appendHighlighted(frag,str,regex,limit);
    textNode.parentNode?.replaceChild(frag,textNode);
  }
}
function matchingExcerpt(row,terms) {
  const fallbackNote=row.events.find(e=>e.action==='comment' || e.action==='note') || row.events.find(e=>e.value) || row.events[0];
  const fallback=plainText(fallbackNote?.value || fallbackNote?.text || t('lib_saved_record','已保存阅读记录'));
  if(!terms.length)return fallback;
  const candidates=[];
  for(const e of row.events) {
    for(const raw of [e.value,e.text,displayQuestion(e.extra),e.extra?.question,e.extra?.supplement]) {
      const cleaned=plainText(raw).replace(/\s+/g,' ').trim();
      if(cleaned)candidates.push(cleaned);
    }
  }
  if(row.url)candidates.push(row.url);
  const lowerTerms=terms.map(t=>t.toLocaleLowerCase());
  for(const text of candidates) {
    const lower=text.toLocaleLowerCase();
    let best=-1;
    for(const term of lowerTerms) {
      const pos=lower.indexOf(term);
      if(pos!==-1 && (best===-1 || pos<best))best=pos;
    }
    if(best!==-1) {
      const start=Math.max(0,best-24),end=Math.min(text.length,best+110);
      return `${start>0 ? '…' : ''}${text.slice(start,end)}${end<text.length ? '…' : ''}`;
    }
  }
  return fallback;
}

const categoryTitle = (key) => ({
  summary: t('lib_kind_summary', '速览'),
  comments: t('lib_kind_comments', '高亮与想法'),
  explain: t('record_filter_explain', '解释'),
  translate: t('record_filter_translate', '翻译'),
  note: t('panel_tab_notes', '我的笔记'),
})[key] || key;

export class ReadingLibrary {
  constructor(host,{flush=async()=>{},version='',snapshot=readingLibrarySnapshot,restore=restoreReadingLibrary,loadAsset=getOfflineAsset,getReviewState=null,onReviewAction=null,onJumpToSource=null}={}) {
    this.o={flush,version,snapshot,restore,loadAsset,getReviewState,onReviewAction,onJumpToSource};this.urls=new Set();this.page=0;this.articles=[];this.reviewState=null;
    this.sh=host.attachShadow({mode:'open'});
    this.sh.innerHTML=`<style>${BASE}${MARKDOWN_CSS}${CSS}</style><section class="library" aria-labelledby="library-title">
      <h1 id="library-title">${t('lib_title','我的阅读库')}</h1>
      <p class="muted">${t('lib_subtitle','找回读过的原文与自己的想法。不需要本地服务，也不会调用 AI。')}</p>
      <div class="library-shortcuts"><button id="library-jump-data" type="button">${t('lib_jump_backup','备份与恢复 ↓')}</button></div>
      <div class="stats" id="library-stats">${t('lib_loading_stats','正在读取已保存的记录…')}</div>
      <aside class="review-bar" id="library-review" hidden aria-label="${t('review_aria','Chrome 商店评价邀请')}"><span class="review-copy">${t('review_copy','这些阅读记录帮上忙了吗？如果你愿意，在 Chrome 商店留下一条简短评价，能让更多读者发现 ContextFlow。')}</span><span class="review-actions"><a class="review-primary" id="library-review-go" href="${REVIEW_URL}" target="_blank" rel="noopener noreferrer">${t('review_cta','去商店留一条评价 ↗')}</a><a class="review-secondary" id="library-review-star" href="${GITHUB_REPO_URL}" target="_blank" rel="noopener noreferrer">${t('review_github_star','GitHub Star ↗')}</a><button type="button" class="review-link" id="library-review-snooze">${t('review_snooze','14 天后再提醒')}</button><button type="button" class="review-link" id="library-review-dismiss">${t('review_dismiss','不再提示')}</button></span></aside>
      <p class="notice" id="library-notice" role="status" aria-live="polite" aria-atomic="true"></p>
      <div class="library-tools"><label class="search" for="library-query">${t('lib_search_label','搜索全部文章')}<input id="library-query" type="search" maxlength="256" placeholder="${t('lib_search_placeholder','标题、网址、原文、问题或笔记')}" autocomplete="off"></label>
      <label for="library-kind">${t('lib_kind_label','内容类型')}<select id="library-kind"><option value="all">${t('lib_kind_all','全部内容')}</option><option value="comments">${t('lib_kind_comments','高亮与想法')}</option><option value="explain">${t('record_filter_explain','解释')}</option><option value="translate">${t('record_filter_translate','翻译')}</option><option value="summary">${t('lib_kind_summary','速览')}</option><option value="note">${t('panel_tab_notes','我的笔记')}</option></select></label>
      <label for="library-sort">${t('lib_sort_label','排序')}<select id="library-sort"><option value="recent">${t('lib_sort_recent','最近更新')}</option><option value="oldest">${t('lib_sort_oldest','最早更新')}</option><option value="title">${t('lib_sort_title','标题')}</option></select></label>
      <button type="button" class="action" id="library-refresh">${t('lib_refresh','刷新记录')}</button></div>
      <p class="results" id="library-results" role="status" aria-live="polite"></p>
      <div class="library-grid"><div><div class="article-list" id="library-list"></div><div class="pager" id="library-pager" hidden><button type="button" id="library-prev">${t('lib_prev_page','上一页')}</button><span id="library-page"></span><button type="button" id="library-next">${t('lib_next_page','下一页')}</button></div></div>
      <article class="preview" id="library-preview" aria-labelledby="library-preview-title"><h2 class="preview-heading" id="library-preview-title" tabindex="-1">${t('lib_preview_pick','在左侧选择一篇文章')}</h2><div class="preview-tools" id="library-preview-tools" hidden></div><div class="preview-body" id="library-preview-body"></div></article></div>
      <section class="data-box" aria-labelledby="library-data-title"><h2 id="library-data-title">${t('lib_backup_title','备份与恢复')}</h2><p class="muted">${t('lib_backup_desc','卸载扩展会清除浏览器内记录。保留一份备份，换浏览器或重新安装后也能找回。')}</p>
      <div class="data-actions"><button class="action primary" type="button" id="library-backup">${t('lib_backup_download','下载完整备份')}</button><button class="action" type="button" id="library-choose">${t('lib_backup_choose','选择备份文件')}</button><input id="library-file" type="file" accept=".json,application/json" hidden></div>
      <p class="privacy-note">${t('lib_backup_privacy','备份包含当前有效记录、历史回答与引用图片（不含密钥、配对码或缓存全文）；单份上限 32 MB，未加密请妥善保管。')}</p>
      <section class="restore-preview" id="library-restore-preview" aria-labelledby="library-restore-title" hidden><h3 id="library-restore-title">${t('lib_restore_title','确认恢复内容')}</h3><p id="library-restore-info"></p><p>${t('lib_restore_desc','仅补充缺失记录，不覆盖已有或已删除内容，也不会自动触发 AI 或笔记同步。')}</p><div class="data-actions"><button class="action primary" type="button" id="library-restore">${t('lib_restore_confirm','确认补充记录')}</button><button class="action" type="button" id="library-cancel">${t('lib_restore_cancel','取消恢复')}</button></div></section>
      </section></section>`;
    this.$=id=>this.sh.getElementById(id);
    const query=this.$('library-query');
    const search=()=>{
      clearTimeout(this.searchTimer);this.page=0;
      if(this.articles.length<500)this.renderList();
      else this.searchTimer=setTimeout(()=>this.renderList(),120);
    };
    query.oninput=e=>{if(!e.isComposing)search();};
    query.oncompositionend=search;
    query.onkeydown=e=>{if(e.key==='Enter' && this.previewHits?.length){e.preventDefault();this.stepHit(e.shiftKey ? -1 : 1);}};
    for(const id of ['library-kind','library-sort'])this.$(id).onchange=()=>{this.page=0;this.renderList();};
    this.$('library-refresh').onclick=()=>this.action(()=>this.refresh(true));
    this.$('library-jump-data').onclick=()=>{this.$('library-data-title').tabIndex=-1;this.$('library-data-title').focus();this.$('library-data-title').scrollIntoView({block:'start'});};
    this.$('library-prev').onclick=()=>{this.page--;this.renderList();};
    this.$('library-next').onclick=()=>{this.page++;this.renderList();};
    this.$('library-backup').onclick=()=>this.action(()=>this.backup());
    this.$('library-choose').onclick=()=>this.$('library-file').click();
    this.$('library-file').onchange=()=>this.action(()=>this.inspectFile(this.$('library-file').files?.[0]));
    this.$('library-cancel').onclick=()=>this.cancelRestore();
    this.$('library-restore').onclick=()=>this.action(()=>this.restore());
    this.$('library-review-go').onclick=()=>this.handleReviewAction('rate');
    this.$('library-review-star').onclick=()=>this.handleReviewAction('rate');
    this.$('library-review-snooze').onclick=()=>this.handleReviewAction('snooze');
    this.$('library-review-dismiss').onclick=()=>this.handleReviewAction('dismiss');
  }
  notice(message,bad=false,{actionLabel='',onAction=null}={}) {
    const el=this.$('library-notice');
    el.classList.toggle('bad',bad);
    el.setAttribute('role',bad?'alert':'status');
    if(!message){el.textContent='';return;}
    if(actionLabel && typeof onAction==='function') {
      const span=node('span','',message);
      const btn=node('button','notice-act',actionLabel);
      btn.type='button';
      btn.onclick=()=>onAction();
      el.replaceChildren(span,btn);
    } else {
      el.textContent=message;
    }
  }
  async action(fn) {
    if(this.busy)return;this.busy=true;
    const controls=[...this.sh.querySelectorAll('.action')];for(const el of controls){el.disabled=true;el.setAttribute('aria-busy','true');}
    try {await fn();}catch(error){this.notice(error.message || t('lib_action_failed','操作失败，原记录保留，请重试'),true);}
    finally{this.busy=false;for(const el of controls){el.disabled=false;el.removeAttribute('aria-busy');}if(this.focusRestore){this.focusRestore=false;this.$('library-restore').focus();}}
  }
  async refresh(flush=false) {
    if(flush)await this.o.flush();
    const snapshot=await this.o.snapshot();this.articles=libraryArticles(snapshot.events);this.snapshot=snapshot;
    const totals=summarizeArticleCounts(snapshot.events);
    const articlesLabel=tp('lib_article_count_one','lib_article_count_other','$1 篇文章',this.articles.length);
    const itemsLabel=formatArticleCounts(totals,{localOnly:false,emptyLocal:false});
    this.$('library-stats').textContent=this.articles.length ? `${articlesLabel} · ${itemsLabel}` : articlesLabel;
    this.renderList();
    await this.syncReviewPrompt();
  }
  async syncReviewPrompt() {
    if(typeof this.o.getReviewState!=='function'){this.$('library-review').hidden=true;return;}
    try { this.reviewState=await this.o.getReviewState(); }
    catch { this.reviewState=null; }
    this.renderReviewPrompt();
  }
  renderReviewPrompt() {
    const show=!!this.reviewState && shouldShowReviewPrompt({...this.reviewState,annotatedArticles:this.articles.length});
    this.$('library-review').hidden=!show;
  }
  async handleReviewAction(action) {
    this.$('library-review').hidden=true;
    if(typeof this.o.onReviewAction!=='function')return;
    try { this.reviewState=await this.o.onReviewAction(action); }
    catch { /* 非关键提醒状态 */ }
    this.renderReviewPrompt();
  }
  async recordExport() {
    if(typeof this.o.onReviewAction!=='function')return;
    try { this.reviewState=await this.o.onReviewAction('export'); }
    catch { /* 非关键里程碑 */ }
    this.renderReviewPrompt();
  }
  renderList() {
    clearTimeout(this.searchTimer);
    const rawQuery=this.$('library-query').value;
    const terms=queryTerms(rawQuery),regex=buildHighlightRegex(terms);
    const results=searchLibrary(this.articles,rawQuery,this.$('library-kind').value);
    if(this.$('library-sort').value==='oldest')results.reverse();
    if(this.$('library-sort').value==='title')results.sort((a,b)=>a.title.localeCompare(b.title,globalThis.navigator?.language || undefined));
    this.page=Math.min(Math.max(0,this.page),Math.max(0,Math.ceil(results.length/20)-1));
    this.$('library-results').textContent=tp('lib_results_count_one','lib_results_count_other','找到 $1 / $2 篇文章',results.length,this.articles.length);
    const list=this.$('library-list');list.replaceChildren();
    const visible=results.slice(this.page*20,this.page*20+20);
    if(!visible.some(a=>a.key===this.selected))this.selected=visible[0]?.key;
    for(const row of visible) {
      const button=node('button','article-button');button.type='button';button.setAttribute('aria-pressed',String(row.key===this.selected));
      button.setAttribute('aria-controls','library-preview');
      const titleEl=node('span','article-title');appendHighlighted(titleEl,row.title,regex);button.append(titleEl);
      const domain=row.url ? new URL(row.url).hostname : t('lib_url_unavail','原文链接不可用');
      const countText=formatArticleCounts(summarizeArticleCounts(row.events),{localOnly:false,emptyLocal:false});
      button.append(node('span','article-meta',`${domain} · ${countText}`),node('span','article-meta',FORMAT_TIME(row.updatedAt)));
      const excerptEl=node('span','article-excerpt');appendHighlighted(excerptEl,matchingExcerpt(row,terms),regex);button.append(excerptEl);
      button.onclick=()=>{this.selected=row.key;this.renderList();this.$('library-preview-title').focus({preventScroll:true});if(this.sh.host.getBoundingClientRect().width<=700)this.$('library-preview').scrollIntoView({block:'start'});};
      list.append(button);
    }
    if(!results.length) {
      const empty=node('div','empty');empty.append(
        node('strong','',this.articles.length ? t('lib_empty_nomatch_title','没有匹配的文章') : t('lib_empty_first_title','你的第一条批注会出现在这里')),
        node('p','',this.articles.length ? t('lib_empty_nomatch_body','试试更短的关键词，或切回「全部内容」。') : t('lib_empty_first_body','在任意文章写下第一条想法，它会自动出现在这里。'))
      );list.append(empty);
    }
    this.$('library-pager').hidden=results.length<=20;
    this.$('library-prev').disabled=this.page===0;this.$('library-next').disabled=(this.page+1)*20>=results.length;
    this.$('library-page').textContent=t('lib_pager_label','第 $1 / $2 页',this.page+1,Math.max(1,Math.ceil(results.length/20)));
    const selected=results.find(a=>a.key===this.selected);
    const normalizedQuery=terms.join(' ');
    if(this.previewRow!==selected || this.previewQuery!==normalizedQuery){
      this.previewRow=selected;this.previewQuery=normalizedQuery;
      this.renderPreview(selected,terms);
    }
  }
  stepHit(delta) {
    const hits=this.previewHits || [];
    if(!hits.length)return;
    hits[this.hitIndex]?.classList.remove('current');
    this.hitIndex=(this.hitIndex+delta+hits.length)%hits.length;
    const target=hits[this.hitIndex];
    target.classList.add('current');
    if(this.matchCountEl)this.matchCountEl.textContent=t('lib_match_count','第 $1 / $2 处匹配',this.hitIndex+1,hits.length);
    target.scrollIntoView?.({block:'center',behavior:'smooth'});
  }
  renderRichBlocks(container,row,rawValue) {
    const content=String(rawValue || '').slice(0,200000);
    for(const block of splitAssetDocument(content)) {
      if(block.type==='text'){const part=node('div');renderMarkdownInto(part,block.value);container.append(part);continue;}
      const figure=node('figure'),caption=node('figcaption','',block.alt || t('lib_img_attachment','图片附件'));figure.append(caption);container.append(figure);
      Promise.resolve().then(()=>this.o.loadAsset(block.id)).then(asset=>{
        if(this.previewRow!==row || !figure.isConnected)return;
        if(!asset?.blob){caption.textContent=t('lib_img_missing','图片尚未缓存在此扩展中，请在原文章加载后重试');return;}
        const href=URL.createObjectURL(asset.blob);this.urls.add(href);const img=node('img');img.alt=block.alt || t('lib_img_attachment','图片附件');img.src=href;figure.prepend(img);
      }).catch(()=>{if(figure.isConnected)caption.textContent=t('lib_img_error','图片暂不可用，原记录仍保留');});
    }
  }
  makeJumpLink(row,ev,label=t('lib_view_in_source','在原文中查看 ↗')) {
    if(!row?.url)return null;
    const href=buildSourceJumpUrl(row.url,{text:ev?.text || ''});
    if(!href)return null;
    const link=node('a','lib-jump-link',label);
    link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    link.onclick=()=>{
      if(ev)this.o.onJumpToSource?.({urlKey:row.key,recordId:ev.id || '',text:ev.text || ''});
    };
    return link;
  }
  openQuoteCard(row,ev,note='') {
    if(!ev?.text)return null;
    const isHighlight=ev.action==='highlight';
    const color=isHighlight ? (ev.color || 'yellow') : ev.action;
    const dark=globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches===true;
    this.quoteCardModal?.close?.();
    this.quoteCardModal=openQuoteCardModal(this.sh,{
      quote:ev.text,
      note,
      title:row.title,
      url:row.url,
      color,
      theme:dark ? 'dark' : 'paper',
      onExport:()=>{ void this.recordExport(); },
    });
    return this.quoteCardModal;
  }
  makeShareCardButton(row,ev,note='') {
    if(!ev?.text)return null;
    const btn=node('button','lib-card-action',t('lib_share_card','分享卡片'));
    btn.type='button';
    btn.dataset.act='quote-card';
    btn.title=t('btn_quote_card_title','生成分享卡片');
    btn.onclick=()=>this.openQuoteCard(row,ev,note);
    return btn;
  }
  renderPreview(row,terms=[]) {
    this.releaseImages();this.previewHits=[];this.hitIndex=0;this.matchCountEl=null;
    const body=this.$('library-preview-body'),tools=this.$('library-preview-tools'),heading=this.$('library-preview-title');
    body.replaceChildren();tools.replaceChildren();tools.hidden=!row;
    const regex=buildHighlightRegex(terms);
    heading.replaceChildren();
    if(!row){heading.textContent=t('lib_preview_empty','选择文章后，在这里回顾记录');return;}
    appendHighlighted(heading,row.title,regex);
    const firstAnchored=row.events.find(e=>!e.deletedAt && e.text && ['highlight','explain','translate'].includes(e.action));
    if(row.url){
      const href=buildSourceJumpUrl(row.url,{text:firstAnchored?.text || ''});
      const link=node('a','',t('lib_view_in_source','在原文中查看 ↗'));
      link.href=href || row.url;link.target='_blank';link.rel='noopener noreferrer';
      link.onclick=()=>{if(firstAnchored)this.o.onJumpToSource?.({urlKey:row.key,recordId:firstAnchored.id,text:firstAnchored.text});};
      tools.append(link);
    }
    const download=node('button','action',t('lib_download_md','下载 Markdown'));download.type='button';download.onclick=()=>this.action(()=>this.downloadArticle(row));tools.append(download);
    const obsidian=node('button','action',t('lib_send_obsidian','发送到 Obsidian'));obsidian.type='button';obsidian.onclick=()=>this.action(()=>this.sendToObsidian(row));tools.append(obsidian);
    const back=node('button','action',t('lib_back_list','返回列表'));back.type='button';back.onclick=()=>{const selected=this.$('library-list').querySelector('[aria-pressed=true]') || this.$('library-query');selected.focus();selected.scrollIntoView({block:'center'});};tools.append(back);

    const groups=groupByCategory(row.events);
    let totalRenderedChars=0;
    for(const cat of CATEGORIES) {
      const mine=groups.get(cat.key);
      if(!mine?.length)continue;
      const sec=node('section','preview-section');
      sec.append(node('h3','preview-section-title',categoryTitle(cat.key)));
      if(cat.key==='comments') {
        const commentsByParent=new Map();
        const orphanComments=[];
        for(const ev of mine) {
          if(ev.action==='comment') {
            if(ev.parentId){const arr=commentsByParent.get(ev.parentId) || [];arr.push(ev);commentsByParent.set(ev.parentId,arr);}
            else orphanComments.push(ev);
          }
        }
        for(const ev of mine.filter(e=>e.action==='highlight')) {
          const card=node('article','lib-card');
          card.style.setProperty('--card-accent',ACCENT_BY_COLOR[ev.color] || ACCENT_BY_COLOR.yellow);
          const children=commentsByParent.get(ev.id) || [];
          const noteForCard=children.map(c=>String(c.value || '').trim()).filter(Boolean).join('\n\n');
          const head=node('div','lib-card-head');
          head.append(node('span','',FORMAT_TIME(ev.updatedAt || ev.createdAt)));
          const actions=node('span','lib-card-actions');
          const shareBtn=this.makeShareCardButton(row,ev,noteForCard);
          if(shareBtn)actions.append(shareBtn);
          const jump=this.makeJumpLink(row,ev);
          if(jump)actions.append(jump);
          if(actions.childNodes.length)head.append(actions);
          card.append(head);
          if(ev.text) {
            const q=node('blockquote','lib-card-quote',ev.text);
            card.append(q);totalRenderedChars+=ev.text.length;
          }
          for(const c of children) {
            if(!String(c.value || '').trim())continue;
            const cBody=node('div','lib-card-body');
            this.renderRichBlocks(cBody,row,c.value);
            card.append(cBody);totalRenderedChars+=String(c.value).length;
          }
          sec.append(card);
        }
        for(const c of orphanComments) {
          if(!String(c.value || '').trim())continue;
          const card=node('article','lib-card');
          const cBody=node('div','lib-card-body');
          this.renderRichBlocks(cBody,row,c.value);
          card.append(cBody);sec.append(card);
        }
      } else {
        for(const ev of mine) {
          const card=node('article','lib-card');
          if(ACCENT_BY_COLOR[ev.action])card.style.setProperty('--card-accent',ACCENT_BY_COLOR[ev.action]);
          const head=node('div','lib-card-head');
          head.append(node('span','',FORMAT_TIME(ev.updatedAt || ev.createdAt)));
          if(ev.text) {
            const actions=node('span','lib-card-actions');
            const noteForCard=String(ev.extra?.supplement || ev.value || '').trim();
            const shareBtn=this.makeShareCardButton(row,ev,noteForCard);
            if(shareBtn)actions.append(shareBtn);
            const jump=this.makeJumpLink(row,ev);
            if(jump)actions.append(jump);
            if(actions.childNodes.length)head.append(actions);
          }
          card.append(head);
          if(ev.action==='explain') {
            const qTitle=displayQuestion(ev.extra);
            if(qTitle)card.append(node('p','lib-card-q',qTitle));
          }
          if(ev.text) {
            card.append(node('blockquote','lib-card-quote',ev.text));totalRenderedChars+=ev.text.length;
          }
          const val=String(ev.value || '').trim();
          if(val) {
            const cBody=node('div','lib-card-body');
            this.renderRichBlocks(cBody,row,val);
            card.append(cBody);totalRenderedChars+=val.length;
          } else if(ev.extra?.status) {
            card.append(node('p','muted',ev.extra.status==='deferred' ? t('lib_status_deferred','离线待处理') : (ev.extra.error || t('lib_status_incomplete','未完成'))));
          }
          const supp=String(ev.extra?.supplement || '').trim();
          if(supp) {
            const sBox=node('div','lib-card-supp');
            sBox.append(node('div','lib-card-supp-label',t('cf_popover_supplement','我的补充')));
            this.renderRichBlocks(sBox,row,supp);
            card.append(sBox);totalRenderedChars+=supp.length;
          }
          sec.append(card);
        }
      }
      if(sec.children.length>1)body.append(sec);
    }
    if(totalRenderedChars>200000)body.append(node('p','muted',t('lib_preview_truncated','预览仅显示前 20 万字符；下载包含完整记录。')));
    if(regex) {
      highlightElementTree(body,regex);
      const hits=[...this.$('library-preview').querySelectorAll('mark.search-hit')];
      this.previewHits=hits;
      if(hits.length) {
        hits[0].classList.add('current');
        const nav=node('span','match-nav');
        this.matchCountEl=node('span','',t('lib_match_count','第 $1 / $2 处匹配',1,hits.length));
        const prev=node('button','','↑');prev.type='button';prev.title=t('lib_prev_match','上一处匹配');prev.onclick=()=>this.stepHit(-1);
        const next=node('button','','↓');next.type='button';next.title=t('lib_next_match','下一处匹配');next.onclick=()=>this.stepHit(1);
        nav.append(this.matchCountEl,prev,next);
        tools.append(nav);
        hits[0].scrollIntoView?.({block:'center',behavior:'smooth'});
      }
    }
  }
  releaseImages(){for(const url of this.urls)URL.revokeObjectURL(url);this.urls.clear();}
  async downloadArticle(row) {
    await this.o.flush();await this.refresh();
    row=this.articles.find(a=>a.key===row.key);if(!row)throw new Error(t('lib_err_no_records','这篇文章已没有有效记录，请刷新列表'));
    const source=await inlineAssetTokens(renderArticleMarkdown({title:row.title,url:row.url,events:row.events}),this.o.loadAsset);
    if(assetIds(source).length)throw new Error(t('lib_err_img_unavail','部分图片暂不可用，请先在原文章加载后重试，未下载不完整文件'));
    this.download(source,safeMarkdownFilename(row.title,row.key),'text/markdown');
    await this.recordExport();
    this.notice(t('lib_md_downloaded','已生成 Markdown，请确认浏览器下载完成。'));
  }
  async copyText(text) {
    if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return;}
    const ta=document.createElement('textarea');
    ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
    document.body.appendChild(ta);ta.select();
    try { if(!document.execCommand?.('copy'))throw new Error(t('lib_err_clipboard','无法写入剪贴板，请改用「下载 Markdown」')); }
    finally { ta.remove(); }
  }
  openUri(uri) { openObsidianUri(uri,this.sh); }
  async sendToObsidian(row) {
    await this.o.flush();await this.refresh();
    row=this.articles.find(a=>a.key===row.key);if(!row)throw new Error(t('lib_err_no_records','这篇文章已没有有效记录，请刷新列表'));
    const markdown=renderArticleMarkdown({title:row.title,url:row.url,events:row.events});
    const result=buildObsidianNewUri({title:row.title,markdown});
    if(result.mode==='clipboard')await this.copyText(result.clipboardText);
    this.openUri(result.uri);
    await this.recordExport();
    const imageHint=result.strippedImages ? t('lib_obsidian_img_hint','（$1 张图片已保留在阅读库，完整导出请用「下载 Markdown」或桌面端同步）',result.strippedImages) : '';
    this.notice(
      result.mode==='clipboard'
        ? t('lib_obsidian_clipboard_sent','内容较长，已复制正文并尝试打开 Obsidian。没有反应？$1',imageHint)
        : t('lib_obsidian_direct_sent','已尝试打开 Obsidian。没有反应？$1',imageHint),
      false,
      { actionLabel: t('cf_fallback_download','改为下载'), onAction: () => this.action(() => this.downloadArticle(row)) },
    );
  }
  download(source,name,type='application/json') {
    const href=URL.createObjectURL(new Blob([source],{type:`${type};charset=utf-8`})),link=node('a');link.href=href;link.download=name;
    this.sh.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  async backup() {
    this.notice(t('lib_backup_waiting','正在等待网页编辑保存并校验备份图片…'));await this.o.flush();
    const snapshot=await this.o.snapshot({withAssets:true});
    const source=await encodeReadingBackup(snapshot,this.o.version);
    this.download(source,`contextflow-reading-${new Date().toISOString().slice(0,10)}.json`);
    const size=(new Blob([source]).size/(1024*1024)).toFixed(2);
    this.notice(t('lib_backup_done','已生成完整阅读备份：$1 条记录 · $2 张图片 · $3 MB。请确认浏览器下载完成并妥善保管；配置与密钥未导出。',snapshot.events.filter(e=>!e.deletedAt).length,snapshot.assets.length,size));
  }
  async inspectFile(file) {
    this.pendingRestore=null;this.$('library-restore-preview').hidden=true;this.$('library-file').value='';if(!file)return;
    if(file.size>MAX_BACKUP_BYTES)throw new Error(t('lib_err_too_large','备份不能超过 32 MB，原记录未改动'));
    this.notice(t('lib_restore_validating','正在校验全部记录与图片，较大备份可能需要片刻；暂未写入任何记录…'));
    this.pendingRestore=await decodeReadingBackup(await file.text());
    const backup=this.pendingRestore;
    const current=await this.o.snapshot(),ids=new Set(current.events.map(e=>e.id)),deleted=new Set(current.events.filter(e=>e.deletedAt).map(e=>e.id));
    const additions=backup.events.filter(e=>!ids.has(e.id) && !(e.parentId && deleted.has(e.parentId))).length;
    this.$('library-restore-info').textContent=t('lib_restore_info','$1 · $2 篇文章 · $3 条记录 · $4 张图片。预计补充 $5 条、保留已有 $6 条，确认时会再次检查。备份时间：$7。',file.name,backup.articleCount,backup.events.length,backup.assets.length,additions,backup.events.length-additions,FORMAT_TIME(backup.exportedAt));
    this.$('library-restore-preview').hidden=false;this.focusRestore=true;this.notice(t('lib_restore_ready','备份校验通过。请核对内容，确认后才会补充记录。'));
  }
  cancelRestore(){this.pendingRestore=null;this.$('library-restore-preview').hidden=true;this.$('library-file').value='';this.notice(t('lib_restore_canceled','已取消恢复，没有改动阅读记录。'));this.$('library-choose').focus();}
  async restore() {
    if(!this.pendingRestore)return;await this.o.flush();
    const result=await this.o.restore(this.pendingRestore);this.pendingRestore=null;this.$('library-restore-preview').hidden=true;
    await this.refresh();this.notice(t('lib_restore_done','恢复完成：补充 $1 条，保留已有 $2 条。刷新原文章后可查看；未运行 AI 或写入笔记软件。',result.added,result.skipped));this.$('library-choose').focus();
  }
}
