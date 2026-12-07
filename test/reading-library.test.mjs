import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { JSDOM } from 'jsdom';
import * as store from '../src/core/offline-store.js';
import { libraryArticles, searchLibrary, safeReadingUrl, encodeReadingBackup, decodeReadingBackup, BACKUP_FORMAT, MAX_BACKUP_BYTES } from '../src/core/reading-library.js';

const ev=(id,over={})=>({id,urlKey:'https://article.test/a',url:'https://article.test/a',title:'研究与学习',action:'highlight',
  text:'原文内容',value:null,color:'yellow',anchor:{exact:'原文内容',prefix:'前面',suffix:'后面',start:5,end:9},createdAt:100,updatedAt:200,mutationId:'m-'+id,...over});
let pass=0;
const t=async(name,fn)=>{try{await fn();console.log(`  ok   ${name}`);pass++;}catch(error){console.error(`  FAIL ${name}\n${error.stack}`);process.exitCode=1;}};
let backup,image,largeBackup;
await t('跨文章分组与多词搜索覆盖原文、问题、补充和标题；同文不同锚点不丢记录',()=>{
  const rows=libraryArticles([ev('a'),ev('b',{action:'explain',extra:{question:'怎么使用',supplement:'独立思考'},value:'LLM 解释'}),
    ev('c',{urlKey:'b',url:'javascript:alert(1)',title:'别的文章',updatedAt:300,action:'note',value:'我的思考'}),ev('d',{deletedAt:1000})]);
  assert.equal(rows.length,2);assert.equal(rows[1].events.length,2);
  assert.equal(searchLibrary(rows,'研究 思考','explain').length,1);assert.equal(searchLibrary(rows,'原文 使用').length,1);
  assert.equal(searchLibrary(rows,'LLM','note').length,0);assert.equal(rows[0].url,'');
  assert.equal(safeReadingUrl('https://user:password@article.test'),'');
});
await t('图片和历史回答随完整备份往返，不备份密钥、配置、任务或缓存正文',async()=>{
  image=await store.saveOfflineAsset(new Blob(['library-test-png'],{type:'image/png'}),{name:'截图.png'});
  const e=ev('backed-up',{action:'comment',parentId:'parent',value:`想法 ![原文图](contextflow-asset:${image.id})`,
    apiKey:'top-secret',extra:{supplement:'补充',apiKey:'nested-secret',jobId:'private-job',sessionId:'private-session',history:[{at:1,value:'旧回答'}]}});
  backup=await encodeReadingBackup({events:[e,ev('dead',{deletedAt:5})],assets:[image],config:{apiKey:'config-secret'},articles:[{text:'private-full-article'}]},'0.3.3');
  assert.doesNotMatch(backup,/top-secret|nested-secret|private-job|private-session|config-secret|private-full-article/);
  const decoded=await decodeReadingBackup(backup);
  assert.equal(decoded.events.length,1);assert.equal(decoded.articleCount,1);assert.equal(decoded.assets.length,1);
  assert.equal(await decoded.assets[0].blob.text(),'library-test-png');assert.equal(decoded.events[0].extra.history[0].value,'旧回答');
  assert.equal(decoded.events[0].parentId,'parent');assert.equal(decoded.events[0].anchor.start,5);
});
await t('缺图、图片哈希损坏、重复 ID、版本和字段错误被拒绝，不静默导入不完整文件',async()=>{
  const raw=JSON.parse(backup);
  await assert.rejects(()=>decodeReadingBackup(JSON.stringify({...raw,version:9})),/版本/);
  await assert.rejects(()=>decodeReadingBackup('{wrong'),/JSON/);
  await assert.rejects(()=>decodeReadingBackup(JSON.stringify({...raw,assets:[]})),/缺少引用/);
  await assert.rejects(()=>decodeReadingBackup(JSON.stringify({...raw,assets:[{...raw.assets[0],data:btoa('corrupt')}]})),/校验失败/);
  await assert.rejects(()=>decodeReadingBackup(JSON.stringify({...raw,events:[raw.events[0],{...raw.events[0],urlKey:'other'}]})),/重复/);
  await assert.rejects(()=>encodeReadingBackup({events:[raw.events[0],{...raw.events[0],urlKey:'other'}],assets:[]}),/重复/);
  await assert.rejects(()=>decodeReadingBackup(JSON.stringify({...raw,events:[{...raw.events[0],value:{malicious:true}}]})),/格式/);
  await assert.rejects(()=>encodeReadingBackup({events:raw.events,assets:[]}),/图片尚未保存/);
});
await t('未完成 AI 请求恢复为需手动重试，不恢复 job/session；导出不修改源对象',async()=>{
  const pending=ev('pending',{action:'explain',extra:{status:'running',jobId:'unsafe-job',question:'解释',regenerating:true}});
  const serialized=await encodeReadingBackup({events:[pending],assets:[]});
  const decoded=await decodeReadingBackup(serialized);
  assert.equal(decoded.events[0].extra.status,'canceled');assert.equal(decoded.events[0].extra.jobId,null);
  assert.equal(pending.extra.status,'running');assert.equal(pending.extra.jobId,'unsafe-job');
});
await t('恢复原子补充新记录，保留较新的本地内容与 tombstone，不复活被删除的父批注',async()=>{
  await store.saveOfflineEvents([ev('existing',{value:'当前编辑',updatedAt:900}),ev('deleted-parent',{deletedAt:800})],{queue:false});
  const decoded=await decodeReadingBackup(backup);
  const result=await store.restoreReadingLibrary({events:[ev('existing',{value:'旧备份'}),ev('deleted-parent'),ev('new-child',{parentId:'deleted-parent'}),...decoded.events],assets:decoded.assets});
  assert.deepEqual(result,{added:1,skipped:3});
  const rows=(await store.readingLibrarySnapshot()).events;
  assert.equal(rows.find(e=>e.id==='existing').value,'当前编辑');assert.equal(rows.find(e=>e.id==='deleted-parent').deletedAt,800);
  assert.equal(rows.some(e=>e.id==='new-child'),false);assert.ok(rows.some(e=>e.id==='backed-up'));
  assert.equal(await store.operationCount(),1,'只为新导入的阅读内容创建保存操作，不创建 AI 任务或笔记写入');
  const repeated=await store.restoreReadingLibrary(decoded);assert.deepEqual(repeated,{added:0,skipped:1});
});
await t('恢复写入失败时，记录、图片和待保存操作整体回滚',async()=>{
  const before=(await store.readingLibrarySnapshot()).events.length;
  await assert.rejects(()=>store.restoreReadingLibrary({events:[ev('should-rollback')],assets:[{blob:new Blob(['broken'])}]}));
  assert.equal((await store.readingLibrarySnapshot()).events.length,before);
  assert.equal(await store.operationCount(),1);
});
await t('备份快照只读取有效记录引用的图片，不搬入孤立或仅已删除记录的附件',async()=>{
  const orphan=await store.saveOfflineAsset(new Blob(['unused-image'],{type:'image/png'}));
  await store.saveOfflineEvents([ev('dead-image',{deletedAt:1000,value:`![已删除](contextflow-asset:${orphan.id})`})],{queue:false});
  const snapshot=await store.readingLibrarySnapshot({withAssets:true});
  assert.deepEqual(snapshot.assets.map(a=>a.id),[image.id]);
});
await t('旧版可导出的 50001 条有效记录在 32 MB 内可完整导回，不因隐藏条数门槛失效',async()=>{
  const events=Array.from({length:50001},(_,i)=>ev(`many-${i}`,{text:'',anchor:null}));
  const source=largeBackup=await encodeReadingBackup({events,assets:[]},'1.1.0');
  assert.ok(new Blob([source]).size<MAX_BACKUP_BYTES);
  const decoded=await decodeReadingBackup(source);
  assert.equal(decoded.events.length,50001);assert.equal(new Set(decoded.events.map(e=>e.id)).size,50001);
  assert.equal(decoded.events[0].id,'many-0');assert.equal(decoded.events.at(-1).id,'many-50000');
});
await t('旧版可导出的 5001 张有效小图在 32 MB 内可完整导回，图片与历史引用不丢失',async()=>{
  const assets=await Promise.all(Array.from({length:5001},async(_,i)=>{
    const blob=new Blob([`backup-image-${i}`],{type:'image/png'});
    const id=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('');
    return {id,mime:'image/png',name:`图-${i}.png`,blob};
  }));
  const value=assets.map(a=>`![图](contextflow-asset:${a.id})`).join('\n');
  const source=await encodeReadingBackup({events:[ev('many-images',{action:'comment',value,extra:{history:[{at:1,value:`![旧图](contextflow-asset:${assets[0].id})`}]}})],assets},'1.1.0');
  assert.ok(new Blob([source]).size<MAX_BACKUP_BYTES);
  const decoded=await decodeReadingBackup(source);
  assert.equal(decoded.assets.length,5001);assert.equal(decoded.events[0].value,value);
  assert.equal(await decoded.assets.at(-1).blob.text(),'backup-image-5000');
  assert.equal(decoded.events[0].extra.history[0].value,`![旧图](contextflow-asset:${assets[0].id})`);
});
await t('导入和导出保留相同的 32 MB 字节上限，超限不截断也不修改源记录',async()=>{
  const source=' '.repeat(MAX_BACKUP_BYTES+1);
  await assert.rejects(()=>decodeReadingBackup(source),/32 MB/);
  const events=Array.from({length:34},(_,i)=>ev(`oversize-${i}`,{value:'x'.repeat(1_000_000),anchor:null}));
  await assert.rejects(()=>encodeReadingBackup({events,assets:[]}),/32 MB/);
  assert.equal(events.length,34);assert.equal(events.at(-1).value.length,1_000_000);
});

const dom=new JSDOM('<!doctype html><body><div id="library"></div></body>',{pretendToBeVisual:true});
for(const key of ['window','document','HTMLElement','Node','Event'])globalThis[key]=dom.window[key];
globalThis.innerWidth=1200;
const {ReadingLibrary}=await import('../src/ext/library.js');
const make=options=>{document.body.innerHTML='<div id="library"></div>';return new ReadingLibrary(document.getElementById('library'),options);};
await t('阅读库空态、搜索和翻页可用；恶意标题/正文只作为文字；非法链接不导航',async()=>{
  const events=Array.from({length:25},(_,i)=>ev('ui-'+i,{urlKey:'ui-'+i,title:`标题 ${i}`,value:'笔记关键词',updatedAt:100+i}));
  events.push(ev('xss',{urlKey:'xss',url:'javascript:alert(1)',title:'<img src=x onerror=alert(1)>',action:'note',value:'<script>bad()</script>',updatedAt:1000}));
  const ui=make({snapshot:async()=>({events,assets:[]})});await ui.refresh();
  assert.equal(ui.$('library-list').children.length,20);assert.equal(ui.$('library-pager').hidden,false);
  assert.equal(ui.$('library-preview-tools').querySelector('a'),null);assert.equal(ui.sh.querySelector('script,img[onerror]'),null);
  ui.$('library-next').click();assert.equal(ui.$('library-list').children.length,6);
  ui.$('library-query').value='笔记关键词 标题 1';ui.$('library-query').dispatchEvent(new Event('input'));
  assert.equal(ui.page,0);assert.match(ui.$('library-results').textContent,/12 \/ 26/);
  ui.$('library-query').value='无匹配';ui.$('library-query').dispatchEvent(new Event('input'));
  assert.match(ui.$('library-list').textContent,/没有匹配/);
  const empty=make({snapshot:async()=>({events:[],assets:[]})});await empty.refresh();assert.match(empty.$('library-list').textContent,/第一条批注/);
});
await t('选择文件只预览，取消不写入；确认恢复先等待编辑保存，失败保留可重试的预览',async()=>{
  let restores=0,flushes=0;
  const ui=make({snapshot:async()=>({events:[],assets:[]}),flush:async()=>{flushes++;},restore:async()=>{restores++;throw new Error('存储配额不足');}});
  const file={size:backup.length,name:'reading.json',text:async()=>backup};
  await ui.action(()=>ui.inspectFile(file));assert.equal(restores,0);assert.equal(ui.$('library-restore-preview').hidden,false);
  assert.equal(ui.sh.activeElement,ui.$('library-restore'));
  ui.cancelRestore();assert.equal(restores,0);assert.equal(ui.pendingRestore,null);
  await ui.action(()=>ui.inspectFile(file));await ui.action(()=>ui.restore());
  assert.equal(restores,1);assert.equal(flushes,1);assert.ok(ui.pendingRestore);assert.equal(ui.$('library-restore-preview').hidden,false);
  assert.equal(ui.$('library-notice').getAttribute('role'),'alert');assert.match(ui.$('library-notice').textContent,/配额不足/);
  assert.equal(ui.$('library-restore').disabled,false);
});
await t('备份先等待所有编辑保存；保存失败不生成文件且不清空数据',async()=>{
  let downloads=0;
  const ui=make({flush:async()=>{throw new Error('网页尚未保存');},snapshot:async()=>{throw new Error('不应读取');}});
  ui.download=()=>downloads++;await ui.action(()=>ui.backup());assert.equal(downloads,0);
  assert.match(ui.$('library-notice').textContent,/尚未保存/);assert.equal(ui.$('library-backup').disabled,false);
});
await t('备份成功报告实际记录、图片数量与文件体积，不把发起下载当成浏览器已下载完成',async()=>{
  const ui=make({snapshot:async()=>({events:[ev('feedback'),ev('deleted-feedback',{deletedAt:9})],assets:[]})});
  let downloaded;ui.download=source=>{downloaded=source;};await ui.action(()=>ui.backup());
  assert.equal((await decodeReadingBackup(downloaded)).events.length,1);
  assert.match(ui.$('library-notice').textContent,/1 条记录 · 0 张图片 · [\d.]+ MB/);
  assert.match(ui.$('library-notice').textContent,/请确认浏览器下载完成/);
});
await t('大型有效备份也先预览与确认，再在真实单个 IDB 事务完整补充，重复恢复不新增',async()=>{
  const ui=make({snapshot:store.readingLibrarySnapshot,restore:store.restoreReadingLibrary});
  await ui.action(()=>ui.inspectFile({size:new Blob([largeBackup]).size,name:'large-valid.json',text:async()=>largeBackup}));
  assert.match(ui.$('library-restore-info').textContent,/50001 条记录/);
  assert.equal((await store.readingLibrarySnapshot()).events.some(e=>e.id==='many-0'),false,'确认前没有写入');
  await ui.action(()=>ui.restore());
  assert.match(ui.$('library-notice').textContent,/补充 50001 条/);
  const decoded=await decodeReadingBackup(largeBackup);
  assert.deepEqual(await store.restoreReadingLibrary(decoded),{added:0,skipped:50001});
  const rows=(await store.readingLibrarySnapshot()).events.filter(e=>e.id.startsWith('many-'));
  assert.equal(rows.length,50001);assert.ok(rows.some(e=>e.id==='many-50000'));
  assert.ok(rows.every(e=>!e.extra?.jobId),'不会生成或恢复 AI 作业');
});
await t('阅读库预览共用公式与 GFM 渲染，下载不改写 LaTeX 原文',async()=>{
  const value=String.raw`公式 \[L_{\text{Brier}}=(q-c)^2\]，其中 $q$ 是概率。`+'\n\n- [x] 已理解';
  const ui=make({snapshot:async()=>({events:[ev('math',{action:'explain',value})],assets:[]})});await ui.refresh();
  assert.equal(ui.$('library-preview-body').querySelectorAll('math').length,2);
  assert.ok(ui.$('library-preview-body').querySelector('.md-task-checkbox:checked'));
  let downloaded;ui.download=source=>{downloaded=source;};await ui.downloadArticle(ui.articles[0]);
  assert.ok(downloaded.includes(String.raw`\[L_{\text{Brier}}=(q-c)^2\]`));
  assert.ok(!downloaded.includes('<math'));
});
await t('搜索对左侧摘要与右侧预览安全高亮，支持单篇文章即时刷新与匹配跳转',async()=>{
  const events=[
    ev('m1',{urlKey:'single',title:'深入理解 Codex 架构',action:'comment',value:'第一条普通批注',updatedAt:100}),
    ev('m2',{urlKey:'single',title:'深入理解 Codex 架构',action:'explain',text:'Agent 协议细节',value:'这里详细解释了 Codex 架构与 <script> 标签安全',updatedAt:200}),
  ];
  const ui=make({snapshot:async()=>({events,assets:[]})});await ui.refresh();
  assert.equal(ui.sh.querySelectorAll('mark.search-hit').length,0);
  // Single article stays selected, yet preview must re-render with highlights when query changes.
  ui.$('library-query').value='Codex <script>';ui.$('library-query').dispatchEvent(new Event('input'));
  const listMarks=[...ui.$('library-list').querySelectorAll('mark.search-hit')].map(el=>el.textContent);
  assert.ok(listMarks.includes('Codex'));
  assert.ok(listMarks.includes('<script>'));
  assert.equal(ui.sh.querySelector('script'),null,'高亮不能把搜索词解析成 HTML/脚本');
  const previewMarks=[...ui.$('library-preview').querySelectorAll('mark.search-hit')];
  assert.ok(previewMarks.length>=3);
  assert.equal(previewMarks[0].classList.contains('current'),true);
  assert.match(ui.$('library-preview-tools').textContent,/第 1 \/ \d+ 处匹配/);
  ui.stepHit(1);
  assert.equal(previewMarks[0].classList.contains('current'),false);
  assert.equal(previewMarks[1].classList.contains('current'),true);
  assert.match(ui.$('library-preview-tools').textContent,/第 2 \/ \d+ 处匹配/);
  // Clearing query removes all highlights and jumper.
  ui.$('library-query').value='';ui.$('library-query').dispatchEvent(new Event('input'));
  assert.equal(ui.sh.querySelectorAll('mark.search-hit').length,0);
  assert.doesNotMatch(ui.$('library-preview-tools').textContent,/处匹配/);
});
console.log(`\n${pass} 项通过`);
