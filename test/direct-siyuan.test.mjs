import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
import { assetToken } from '../src/core/assets.js';
import {
  SiYuanError,
  createMemorySiYuanStore,
  createIndexedDbSiYuanStore,
  makeSiYuanClient,
  detectSiYuanDirect,
  listSiYuanNotebooks,
  listSiYuanPaths,
  renderSiYuanEvent,
  syncArticleDirectToSiYuan,
} from '../src/ext/direct-siyuan.js';
import { saveDirectConfig } from '../src/ext/direct-config.js';
import { createDirectRouter } from '../src/ext/direct-router.js';

globalThis.indexedDB = indexedDB;
globalThis.IDBKeyRange = IDBKeyRange;

const DAY = (d) => new Date(2026, 7, d, 12).getTime();

const makeEvent = (overrides = {}) => ({
  id: 'ev-1',
  urlKey: 'arxiv:2402.03300',
  url: 'https://arxiv.org/html/2402.03300',
  title: 'DeepSeekMath: Pushing Limits',
  action: 'highlight',
  text: 'Group Relative Policy Optimization',
  value: null,
  anchor: { start: 0 },
  createdAt: DAY(19),
  ...overrides,
});

/**
 * 模拟思源内核 HTTP 服务，记录所有真实块结构、属性、父子关系与 FormData 附件上传。
 */
function createFakeSiYuanServer({ validToken = 'test-siyuan-token-xyz', notebooks = [{ id: 'nb1', name: 'Reading', closed: false }, { id: 'nb2', name: 'Archived', closed: true }] } = {}) {
  let seq = 0;
  const calls = [];
  const uploads = [];
  const docsById = new Map();       // docId -> { hpath, parentID, box }
  const idsByHpath = new Map();     // hpath -> [docId]
  const blocks = new Map();         // blockId -> { md, root, type, previousID, parentID }
  const attrs = new Map();          // blockOrDocId -> { ... }
  const order = [];                 // chronological inserted block IDs
  const docChildren = new Map();    // docId -> ordered [blockId]

  const addDoc = (hpath, parentID = null, box = 'nb1') => {
    const id = `doc-${++seq}`;
    docsById.set(id, { hpath, parentID, box });
    const list = idsByHpath.get(hpath) || [];
    list.push(id);
    idsByHpath.set(hpath, list);
    docChildren.set(id, []);
    return id;
  };

  const firstDoc = (hpath) => idsByHpath.get(hpath)?.[0] || null;
  const rootOf = (id) => (blocks.has(id) ? blocks.get(id).root : id);
  const typeOf = (id) => (blocks.has(id) ? blocks.get(id).type : (docsById.has(id) ? 'd' : null));

  function runSql(stmt) {
    if (/SELECT DISTINCT hpath FROM blocks/.test(stmt)) {
      const box = stmt.match(/box='([^']*)'/)?.[1];
      return [...docsById.values()]
        .filter((d) => !box || d.box === box)
        .map((d) => ({ hpath: d.hpath }));
    }
    if (/SELECT id FROM blocks/.test(stmt) && /hpath=/.test(stmt)) {
      const hpath = stmt.match(/hpath='([^']*)'/)?.[1];
      const box = stmt.match(/box='([^']*)'/)?.[1];
      for (const [id, doc] of docsById) {
        if (doc.hpath === hpath && (!box || doc.box === box)) return [{ id }];
      }
      return [];
    }
    const names = stmt.match(/name IN \(([^)]*)\)/)
      ? stmt.match(/name IN \(([^)]*)\)/)[1].split(',').map((x) => x.trim().replace(/'/g, ''))
      : (stmt.match(/name='([^']*)'/) ? [stmt.match(/name='([^']*)'/)[1]] : null);
    const val = stmt.match(/value='([^']*)'/)?.[1];
    const root = stmt.match(/root_id='([^']*)'/)?.[1];
    const wantType = stmt.match(/b\.type='([a-z])'/)?.[1] || null;
    if (!names) return [];
    for (const [bid, a] of attrs) {
      if (root && rootOf(bid) !== root && bid !== root) continue;
      if (wantType && typeOf(bid) !== wantType) continue;
      for (const n of names) {
        if (val === undefined ? Object.hasOwn(a, n) : a[n] === val) {
          return [{ block_id: bid }];
        }
      }
    }
    return [];
  }

  const fetchImpl = async (url, init = {}) => {
    const parsed = new URL(url);
    const path = parsed.pathname;

    if (path === '/api/system/version') {
      return new Response(JSON.stringify({ code: 0, msg: '', data: '3.1.20' }), { status: 200 });
    }

    const auth = init.headers?.Authorization || '';
    if (auth !== `Token ${validToken}`) {
      // 真实思源内核行为：鉴权失败返回 HTTP 200 + 空 body！
      return new Response('', { status: 200 });
    }

    if (path === '/api/asset/upload') {
      assert.ok(init.body instanceof FormData, 'Expected FormData for /api/asset/upload');
      const dir = init.body.get('assetsDirPath');
      const file = init.body.get('file[]');
      assert.equal(dir, '/assets/');
      assert.ok(file instanceof Blob, 'Expected Blob in file[]');
      const filename = file.name || 'upload.png';
      const bytes = new Uint8Array(await file.arrayBuffer());
      uploads.push({ filename, mime: file.type, size: bytes.length });
      const storedPath = `assets/${filename}`;
      return new Response(JSON.stringify({
        code: 0, msg: '', data: { errFiles: [], succMap: { [filename]: storedPath } },
      }), { status: 200 });
    }

    const payload = JSON.parse(init.body || '{}');
    calls.push({ path, payload });

    let data = {};
    switch (path) {
      case '/api/notebook/lsNotebooks':
        data = { notebooks };
        break;
      case '/api/filetree/getIDsByHPath':
        data = [...(idsByHpath.get(payload.path) || [])];
        break;
      case '/api/filetree/createDocWithMd': {
        const parts = payload.path.split('/').filter(Boolean);
        let prefix = '';
        let parent = payload.parentID || null;
        for (const part of parts.slice(0, -1)) {
          prefix += `/${part}`;
          parent = firstDoc(prefix) || addDoc(prefix, parent, payload.notebook);
        }
        data = addDoc(payload.path, payload.parentID || parent, payload.notebook);
        break;
      }
      case '/api/block/insertBlock': {
        const { previousID, parentID, data: md } = payload;
        if (parentID && blocks.get(parentID)?.type === 'h') {
          return new Response(JSON.stringify({
            code: -1, msg: 'heading is a leaf block and cannot have children', data: null,
          }), { status: 200 });
        }
        if (previousID && !blocks.has(previousID) && !docsById.has(previousID)) {
          return new Response(JSON.stringify({
            code: -1, msg: `previousID ${previousID} not found`, data: null,
          }), { status: 200 });
        }
        const id = `blk-${++seq}`;
        const root = parentID ?? rootOf(previousID);
        blocks.set(id, {
          md, root, previousID: previousID || null, parentID: parentID || null,
          type: /^#{1,6}\s/.test(String(md)) ? 'h' : 'p',
        });
        order.push(id);
        const list = docChildren.get(root) || [];
        if (previousID && list.includes(previousID)) {
          list.splice(list.indexOf(previousID) + 1, 0, id);
        } else {
          // 真实内核行为：只传 parentID 时插到文档开头！
          list.unshift(id);
        }
        docChildren.set(root, list);
        data = [{ doOperations: [{ id }] }];
        break;
      }
      case '/api/block/updateBlock': {
        if (!blocks.has(payload.id)) {
          return new Response(JSON.stringify({ code: -1, msg: 'block not found', data: null }), { status: 200 });
        }
        blocks.get(payload.id).md = payload.data;
        data = {};
        break;
      }
      case '/api/attr/setBlockAttrs':
        attrs.set(payload.id, { ...(attrs.get(payload.id) || {}), ...payload.attrs });
        data = {};
        break;
      case '/api/query/sql':
        data = runSql(payload.stmt);
        break;
      default:
        data = {};
    }

    return new Response(JSON.stringify({ code: 0, msg: '', data }), { status: 200 });
  };

  return {
    fetchImpl,
    calls,
    uploads,
    docsById,
    idsByHpath,
    blocks,
    attrs,
    order,
    docChildren,
    firstDoc,
    count: (path) => calls.filter((c) => c.path === path).length,
    mdOf: (id) => blocks.get(id)?.md,
    docBlocksMd: (docId) => (docChildren.get(docId) || []).map((id) => blocks.get(id)?.md),
    addDoc,
    seedLegacyHeadingAttr(docId, text, attrObj) {
      const id = `blk-${++seq}`;
      blocks.set(id, { md: text, root: docId, type: 'h', previousID: null, parentID: docId });
      attrs.set(id, attrObj);
      return id;
    },
  };
}

describe('direct-siyuan: single-block rendering and Kernel API auth', () => {
  it('renders every event into exactly one list block without blank lines or nested quote blocks', () => {
    const cases = [
      makeEvent({ action: 'highlight', text: 'First passage' }),
      makeEvent({ action: 'comment', value: 'Sharp insight\n\nSecond paragraph' }),
      makeEvent({ action: 'summary', text: '', value: 'Line 1\n\nLine 2' }),
      makeEvent({ action: 'note', value: 'Summary A\n\nSummary B' }),
      makeEvent({ action: 'translate', text: 'Threat model', value: '威胁模型' }),
      makeEvent({ action: 'explain', text: 'GRPO', value: 'Ans 1\n\nAns 2', extra: { question: 'What is GRPO?', supplement: 'My thought\n\nMore' } }),
    ];

    for (const ev of cases) {
      const md = renderSiYuanEvent(ev);
      assert.ok(md.startsWith('- '), `${ev.action} must start with '- '`);
      assert.ok(!/\n\s*\n/.test(md), `${ev.action} must not contain blank lines`);
      assert.ok(!md.split('\n').some((l) => l.trimStart().startsWith('>')), `${ev.action} must not contain quote block`);
    }
  });

  it('detects empty-body HTTP 200 auth rejection and never leaks token', async () => {
    const server = createFakeSiYuanServer({ validToken: 'real-token' });
    const badToken = 'wrong-secret-token-777';
    const client = makeSiYuanClient({ origin: 'http://127.0.0.1:6806', token: badToken, fetchImpl: server.fetchImpl });

    await assert.rejects(
      () => client('/api/notebook/lsNotebooks', {}),
      (err) => {
        assert.ok(err instanceof SiYuanError);
        assert.equal(err.code, 'SIYUAN_AUTH');
        assert.equal(err.message.includes(badToken), false);
        return true;
      },
    );

    await assert.rejects(
      () => client.uploadAsset({ id: 'a'.repeat(64), mime: 'image/png', blob: new Blob(['x'], { type: 'image/png' }) }),
      (err) => err instanceof SiYuanError && err.code === 'SIYUAN_AUTH',
    );
  });

  it('probes loopback only in detectSiYuanDirect and lists open notebooks & paths', async () => {
    const server = createFakeSiYuanServer({ validToken: 'tok-1' });
    const ok = await detectSiYuanDirect({ origin: 'http://127.0.0.1:6806', token: 'tok-1', notebookId: 'nb1' }, { fetchImpl: server.fetchImpl });
    assert.equal(ok.running, true);
    assert.equal(ok.version, '3.1.20');
    assert.equal(ok.configured, true);

    let externalTouched = false;
    const blocked = await detectSiYuanDirect(
      { origin: 'https://evil.example.com', token: 'tok-1', notebookId: 'nb1' },
      { fetchImpl: async () => { externalTouched = true; return new Response('{}'); } },
    );
    assert.equal(externalTouched, false);
    assert.equal(blocked.running, false);

    const nbs = await listSiYuanNotebooks({ origin: 'http://127.0.0.1:6806', token: 'tok-1' }, { fetchImpl: server.fetchImpl });
    assert.deepEqual(nbs, [{ id: 'nb1', name: 'Reading' }]);

    server.addDoc('/ContextFlow/2026-08-19/Paper', null, 'nb1');
    const paths = await listSiYuanPaths({ origin: 'http://127.0.0.1:6806', token: 'tok-1', notebookId: 'nb1' }, { fetchImpl: server.fetchImpl });
    assert.deepEqual(paths, ['/', '/ContextFlow', '/ContextFlow/2026-08-19', '/ContextFlow/2026-08-19/Paper']);
  });
});

describe('direct-siyuan: idempotent IndexedDB sync, comment ordering, recovery & asset upload', () => {
  it('syncs article with IndexedDB store, maintains heading order, idempotency, in-place update, and daily index', async () => {
    const server = createFakeSiYuanServer({ validToken: 'tok-sync' });
    const store = createIndexedDbSiYuanStore({ dbName: `cf-sy-test-${Date.now()}-${Math.random()}` });
    const cfg = {
      siyuan: {
        origin: 'http://127.0.0.1:6806',
        token: 'tok-sync',
        notebookId: 'nb1',
        docPathPrefix: '/ContextFlow',
        enabled: true,
      },
    };
    const article = {
      urlKey: 'arxiv:2402.03300',
      url: 'https://arxiv.org/html/2402.03300',
      title: 'DeepSeekMath',
    };
    const events = [
      makeEvent({ id: 'sm1', action: 'summary', text: '', value: 'GRPO overview', anchor: null }),
      makeEvent({ id: 'h1', action: 'highlight', text: 'First highlight', anchor: { start: 10 } }),
      makeEvent({ id: 'h2', action: 'highlight', text: 'Second highlight', anchor: { start: 90 } }),
      makeEvent({ id: 'ex1', action: 'explain', text: 'GRPO', value: 'Eliminates critic', extra: { question: 'Why GRPO?' }, anchor: { start: 40 } }),
      makeEvent({ id: 'tr1', action: 'translate', text: 'Policy', value: '策略', anchor: { start: 50 } }),
      makeEvent({ id: 'n1', action: 'note', value: 'Initial summary note', anchor: null }),
    ];

    try {
      // 1. Initial sync
      const r1 = await syncArticleDirectToSiYuan({ cfg, article, events, store, fetchImpl: server.fetchImpl });
      assert.equal(r1.ok, true);
      assert.equal(r1.inserted, 6);
      assert.equal(r1.updated, 0);
      assert.equal(r1.sourceChanged, true);
      assert.equal(r1.indexChanged, true);

      // Date index doc created BEFORE article doc.
      const createCalls = server.calls.filter((c) => c.path === '/api/filetree/createDocWithMd');
      assert.equal(createCalls.length, 2);
      assert.equal(createCalls[0].payload.path, '/ContextFlow/2026-08-19');
      assert.equal(createCalls[1].payload.path, '/ContextFlow/2026-08-19/DeepSeekMath');
      assert.equal(server.docsById.get(r1.docId).parentID, r1.indexDocId);

      // Document order preserves source block -> 速览 -> 批注 -> 解释 -> 翻译 -> 总结.
      const docBlocks = server.docBlocksMd(r1.docId);
      assert.match(docBlocks[0], /^> .+<https:\/\/arxiv\.org\/html\/2402\.03300>/);
      const headings = docBlocks.filter((m) => m.startsWith('## '));
      assert.deepEqual(headings, ['## 速览', '## 批注', '## 解释', '## 翻译', '## 总结']);

      // Daily index contains link to article doc with custom-contextflow-idx attr.
      const idxBlocks = server.docBlocksMd(r1.indexDocId);
      assert.equal(idxBlocks.length, 1);
      assert.equal(idxBlocks[0], `- [DeepSeekMath](siyuan://blocks/${r1.docId})`);

      // 2. Idempotent re-sync produces zero writes.
      const insBefore = server.count('/api/block/insertBlock');
      const updBefore = server.count('/api/block/updateBlock');
      const docBefore = server.count('/api/filetree/createDocWithMd');
      const r2 = await syncArticleDirectToSiYuan({ cfg, article, events, store, fetchImpl: server.fetchImpl });
      assert.equal(r2.inserted, 0);
      assert.equal(r2.updated, 0);
      assert.equal(r2.sourceChanged, false);
      assert.equal(r2.indexChanged, false);
      assert.equal(server.count('/api/block/insertBlock'), insBefore);
      assert.equal(server.count('/api/block/updateBlock'), updBefore);
      assert.equal(server.count('/api/filetree/createDocWithMd'), docBefore);

      // 3. Editing an existing note updates in-place via updateBlock without duplicating blocks.
      const editedEvents = events.map((e) => (e.id === 'n1' ? { ...e, value: 'Revised summary note' } : e));
      const r3 = await syncArticleDirectToSiYuan({ cfg, article, events: editedEvents, store, fetchImpl: server.fetchImpl });
      assert.equal(r3.updated, 1);
      assert.equal(r3.inserted, 0);
      assert.equal(server.count('/api/block/updateBlock'), updBefore + 1);
      assert.equal(server.count('/api/block/insertBlock'), insBefore);
      assert.ok(server.docBlocksMd(r1.docId).includes('- Revised summary note'));
      assert.ok(!server.docBlocksMd(r1.docId).includes('- Initial summary note'));

      // 4. Late comment on h1 is placed right after h1 (before h2), NOT at the tail of comments!
      const withLateComment = [
        ...editedEvents,
        makeEvent({ id: 'c1', action: 'comment', parentId: 'h1', value: 'Comment attached to h1', anchor: { start: 10 }, createdAt: DAY(20) }),
      ];
      const r4 = await syncArticleDirectToSiYuan({ cfg, article, events: withLateComment, store, fetchImpl: server.fetchImpl });
      assert.equal(r4.inserted, 1);
      assert.equal(server.count('/api/filetree/createDocWithMd'), docBefore, 'Cross-day comment must not create a new doc');
      const afterCommentBlocks = server.docBlocksMd(r1.docId);
      const h1Idx = afterCommentBlocks.indexOf('- *First highlight*');
      const c1Idx = afterCommentBlocks.indexOf('- 💬 Comment attached to h1');
      const h2Idx = afterCommentBlocks.indexOf('- *Second highlight*');
      assert.ok(h1Idx >= 0 && c1Idx === h1Idx + 1 && h2Idx === c1Idx + 1,
        `Comment should sit immediately between h1 and h2: ${JSON.stringify(afterCommentBlocks)}`);

      // 5. Clearing local artdocs triggers b.type='d' reverse lookup without creating a duplicate doc.
      await store.putArtDoc(article.urlKey, '');
      const withExtra = [
        ...withLateComment,
        makeEvent({ id: 'h3', action: 'highlight', text: 'Third highlight', anchor: { start: 140 }, createdAt: DAY(20) }),
      ];
      const r5 = await syncArticleDirectToSiYuan({ cfg, article, events: withExtra, store, fetchImpl: server.fetchImpl });
      assert.equal(r5.docId, r1.docId);
      assert.equal(r5.inserted, 1);
      assert.equal(server.count('/api/filetree/createDocWithMd'), docBefore);

      // 6. Manually deleted block in SiYuan falls back to re-insert without throwing.
      const n1Sync = await store.getSynced('n1');
      assert.ok(n1Sync?.blockId);
      server.blocks.delete(n1Sync.blockId);
      const afterManualDelEvents = withExtra.map((e) => (e.id === 'n1' ? { ...e, value: 'Recovered note after manual delete' } : e));
      const r6 = await syncArticleDirectToSiYuan({ cfg, article, events: afterManualDelEvents, store, fetchImpl: server.fetchImpl });
      assert.equal(r6.inserted, 1);
      assert.equal(r6.updated, 0);
      assert.ok(server.docBlocksMd(r1.docId).includes('- Recovered note after manual delete'));

      // 7. Manually deleted daily index link self-heals on unchanged sync.
      const idxEntry = [...server.attrs.entries()].find(([, a]) => a['custom-contextflow-idx'] === article.urlKey);
      assert.ok(idxEntry);
      server.attrs.delete(idxEntry[0]);
      server.blocks.delete(idxEntry[0]);
      const r7 = await syncArticleDirectToSiYuan({ cfg, article, events: afterManualDelEvents, store, fetchImpl: server.fetchImpl });
      assert.equal(r7.inserted, 0);
      assert.equal(r7.updated, 0);
      assert.equal(r7.indexChanged, true);
    } finally {
      await store.close();
    }
  });

  it('disambiguates same-title different-urlKey articles and avoids double slash for root prefix', async () => {
    const server = createFakeSiYuanServer({ validToken: 'tok-dup' });
    const store = createMemorySiYuanStore();
    const cfg = {
      siyuan: { origin: 'http://127.0.0.1:6806', token: 'tok-dup', notebookId: 'nb1', docPathPrefix: '/', enabled: true },
    };

    const r1 = await syncArticleDirectToSiYuan({
      cfg,
      article: { urlKey: 'https://example.com/1', url: 'https://example.com/1', title: 'Same Title' },
      events: [makeEvent({ id: 'd1', urlKey: 'https://example.com/1', title: 'Same Title', action: 'note', value: 'First' })],
      store,
      fetchImpl: server.fetchImpl,
    });
    const r2 = await syncArticleDirectToSiYuan({
      cfg,
      article: { urlKey: 'https://example.com/2', url: 'https://example.com/2', title: 'Same Title' },
      events: [makeEvent({ id: 'd2', urlKey: 'https://example.com/2', title: 'Same Title', action: 'note', value: 'Second' })],
      store,
      fetchImpl: server.fetchImpl,
    });

    assert.notEqual(r1.docId, r2.docId);
    const p1 = server.docsById.get(r1.docId).hpath;
    const p2 = server.docsById.get(r2.docId).hpath;
    assert.equal(p1, '/2026-08-19/Same Title');
    assert.match(p2, /^\/2026-08-19\/Same Title \([0-9a-f]{8}\)$/);
    assert.ok(!p1.includes('//') && !p2.includes('//'));
  });

  it('ignores legacy custom-ctxit-urlkey placed on a heading block (requires b.type="d")', async () => {
    const server = createFakeSiYuanServer({ validToken: 'tok-legacy' });
    const store = createMemorySiYuanStore();
    const dayDoc = server.addDoc('/ContextFlow/2026-08-19', null, 'nb1');
    const legacyHeadingId = server.seedLegacyHeadingAttr(dayDoc, '## Old Daily Heading', {
      'custom-ctxit-urlkey': 'arxiv:legacy-1',
    });

    const cfg = {
      siyuan: { origin: 'http://127.0.0.1:6806', token: 'tok-legacy', notebookId: 'nb1', docPathPrefix: '/ContextFlow', enabled: true },
    };
    const res = await syncArticleDirectToSiYuan({
      cfg,
      article: { urlKey: 'arxiv:legacy-1', url: 'https://arxiv.org/abs/2401.00001', title: 'Legacy Paper' },
      events: [makeEvent({ id: 'lg-n1', urlKey: 'arxiv:legacy-1', action: 'note', value: 'Fresh note', createdAt: DAY(19) })],
      store,
      fetchImpl: server.fetchImpl,
    });
    assert.notEqual(res.docId, legacyHeadingId, 'Must not attach to heading block');
    assert.equal(res.inserted, 1);
    assert.equal(server.mdOf(legacyHeadingId), '## Old Daily Heading');
  });

  it('uploads pasted image Blob via FormData once and caches asset ref across re-syncs', async () => {
    const server = createFakeSiYuanServer({ validToken: 'tok-asset' });
    const store = createMemorySiYuanStore();
    const pngBytes = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('direct-siyuan-img')]);
    const assetId = createHash('sha256').update(pngBytes).digest('hex');
    const blob = new Blob([pngBytes], { type: 'image/png' });

    const cfg = {
      siyuan: { origin: 'http://127.0.0.1:6806', token: 'tok-asset', notebookId: 'nb1', docPathPrefix: '/ContextFlow', enabled: true },
    };
    const events = [
      makeEvent({
        id: 'ex-img',
        urlKey: 'https://example.com/fig',
        url: 'https://example.com/fig',
        title: 'Figure Paper',
        action: 'explain',
        text: 'Figure 1',
        value: 'Shows convergence curve',
        extra: { question: 'Explain Fig 1', supplement: `Key figure: ${assetToken(assetId, 'Fig1')}` },
      }),
    ];

    const r1 = await syncArticleDirectToSiYuan({
      cfg,
      article: { urlKey: 'https://example.com/fig', url: 'https://example.com/fig', title: 'Figure Paper' },
      events,
      getAsset: async (id) => (id === assetId ? { id, mime: 'image/png', name: 'fig1.png', blob } : null),
      store,
      fetchImpl: server.fetchImpl,
    });
    assert.equal(r1.inserted, 1);
    assert.equal(server.uploads.length, 1);
    assert.equal(server.uploads[0].filename, `${assetId}.png`);
    assert.equal(server.uploads[0].size, pngBytes.length);
    assert.ok(server.docBlocksMd(r1.docId).some((m) => m.includes(`![Fig1](assets/${assetId}.png)`)));

    // Updating the same event text reuses cached asset ref without re-uploading!
    const updatedEvents = [{ ...events[0], value: 'Shows faster convergence curve' }];
    const r2 = await syncArticleDirectToSiYuan({
      cfg,
      article: { urlKey: 'https://example.com/fig', url: 'https://example.com/fig', title: 'Figure Paper' },
      events: updatedEvents,
      getAsset: async () => { throw new Error('Should not re-fetch already-uploaded asset'); },
      store,
      fetchImpl: server.fetchImpl,
    });
    assert.equal(r2.updated, 1);
    assert.equal(server.uploads.length, 1);
  });

  it('routes cf-direct-siyuan-* messages through direct-router with proper permission boundaries', async () => {
    const server = createFakeSiYuanServer({ validToken: 'tok-router' });
    const store = createMemorySiYuanStore();
    const data = {};
    const storage = {
      async get(key) { return typeof key === 'string' ? { [key]: data[key] } : { ...data }; },
      async set(obj) { Object.assign(data, obj); },
    };
    await saveDirectConfig(storage, {
      mode: 'direct',
      siyuan: { origin: 'http://127.0.0.1:6806', token: 'tok-router', notebookId: 'nb1', docPathPrefix: '/ContextFlow', enabled: true },
    });

    const chromeApi = { runtime: { id: 'abcdefghijklmnopabcdefghijklmnop' }, storage: { local: storage } };
    const offline = {
      async listOfflineEvents(urlKey) {
        return [makeEvent({ id: 'rt-1', urlKey, url: 'https://example.com/post', title: 'Router Post', action: 'highlight', text: 'Important point' })];
      },
      async getOfflineArticle(urlKey) {
        return { urlKey, url: 'https://example.com/post', title: 'Router Post' };
      },
      async getOfflineAsset() { return null; },
    };
    const router = createDirectRouter({ chromeApi, offline, fetchImpl: server.fetchImpl, siyuanStore: store });

    // Page cannot list notebooks/paths.
    await assert.rejects(
      () => router.handleDirectMessage({ type: 'cf-direct-siyuan-notebooks' }, {}, 'page'),
      /设置页/,
    );
    const nbs = await router.handleDirectMessage({ type: 'cf-direct-siyuan-notebooks' }, {}, 'settings');
    assert.deepEqual(nbs, [{ id: 'nb1', name: 'Reading' }]);

    // Page can trigger direct sync using offline store hydration.
    const syncRes = await router.handleDirectMessage({
      type: 'cf-direct-siyuan-sync',
      urlKey: 'https://example.com/post',
    }, {}, 'page');
    assert.equal(syncRes.ok, true);
    assert.equal(syncRes.inserted, 1);
  });
});
