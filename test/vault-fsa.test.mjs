import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
import { JSDOM } from 'jsdom';

import {
  PERMISSION_TIMEOUT_MS,
  createMemoryVaultStorage,
  createIdbVaultStorage,
  queryHandlePermission,
  chooseVaultTarget,
  saveVaultTargetHandle,
  reauthorizeVaultTarget,
  getVaultStatus,
  clearVaultTarget,
  scanVaultDirectory,
  scanAndIndexVault,
  queryVault,
  syncArticleToVault,
  buildObsidianNewUri,
} from '../src/ext/vault-fsa.js';
import { handleOffscreenMessage, OFFSCREEN_TARGET } from '../src/ext/offscreen.js';
import { initReauthPage } from '../src/ext/reauth.js';
import { assetToken } from '../src/core/assets.js';

globalThis.IDBKeyRange = IDBKeyRange;

class MockFileHandle {
  constructor(name, dir) {
    this.name = name;
    this.kind = 'file';
    this.dir = dir;
  }

  async getFile() {
    const entry = this.dir.files.get(this.name);
    if (!entry) throw Object.assign(new Error('missing'), { name: 'NotFoundError' });
    const data = entry.data;
    const size = typeof data === 'string'
      ? new TextEncoder().encode(data).byteLength
      : (data?.size ?? 0);
    return {
      name: this.name,
      size: entry.sizeOverride ?? size,
      lastModified: entry.lastModified,
      text: async () => {
        this.dir.rootStats.textReads++;
        if (typeof data === 'string') return data;
        return data.text();
      },
    };
  }

  async createWritable() {
    let next = '';
    return {
      write: async (chunk) => { next = chunk; },
      close: async () => {
        this.dir.setFile(this.name, next, { lastModified: Date.now() });
      },
    };
  }
}

class MockDirHandle {
  constructor(name = 'MyVault', rootStats = { textReads: 0 }) {
    this.name = name;
    this.kind = 'directory';
    this.files = new Map();
    this.dirs = new Map();
    this.permission = 'granted';
    this.queryHandler = null;
    this.requestHandler = null;
    this.rootStats = rootStats;
  }

  setFile(name, data, { lastModified = 1700000000000, sizeOverride } = {}) {
    this.files.set(name, { data, lastModified, sizeOverride });
    return this;
  }

  deleteFile(name) {
    this.files.delete(name);
    return this;
  }

  addDir(name) {
    const sub = new MockDirHandle(name, this.rootStats);
    this.dirs.set(name, sub);
    return sub;
  }

  async queryPermission(opts) {
    if (this.queryHandler) return this.queryHandler(opts);
    return this.permission;
  }

  async requestPermission(opts) {
    if (this.requestHandler) return this.requestHandler(opts);
    return this.permission;
  }

  async getFileHandle(name, opts = {}) {
    if (!this.files.has(name) && !opts.create) {
      throw Object.assign(new Error(`NotFound: ${name}`), { name: 'NotFoundError' });
    }
    return new MockFileHandle(name, this);
  }

  async getDirectoryHandle(name, opts = {}) {
    if (!this.dirs.has(name) && !opts.create) {
      throw Object.assign(new Error(`NotFoundDir: ${name}`), { name: 'NotFoundError' });
    }
    if (!this.dirs.has(name)) this.dirs.set(name, new MockDirHandle(name, this.rootStats));
    return this.dirs.get(name);
  }

  async *values() {
    for (const dir of this.dirs.values()) yield dir;
    for (const name of this.files.keys()) yield new MockFileHandle(name, this);
  }
}

describe('scanVaultDirectory & incremental cache', () => {
  it('skips .obsidian, .trash, .git, node_modules, dotfiles, non-md and oversized files', async () => {
    const vault = new MockDirHandle('Notes');
    vault.setFile('welcome.md', '# Welcome\n\nObsidian offline BM25 resonance note.', { lastModified: 1000 });
    vault.setFile('image.png', 'binary-png', { lastModified: 1000 });
    vault.setFile('.hidden.md', '# Secret\n\nShould be skipped.', { lastModified: 1000 });
    vault.setFile('huge.md', '# Huge\n\nToo large', { lastModified: 1000, sizeOverride: 1024 * 1024 });

    vault.addDir('.obsidian').setFile('workspace.md', '# Internal');
    vault.addDir('.trash').setFile('deleted.md', '# Trashed');
    vault.addDir('.git').setFile('HEAD.md', '# Git');
    vault.addDir('node_modules').setFile('readme.md', '# Pkg');
    vault.addDir('papers').setFile('attention.md', '# Attention Is All You Need\n\nSelf-attention mechanism.', { lastModified: 2000 });

    const first = await scanVaultDirectory(vault);
    assert.equal(first.totalFiles, 2);
    assert.equal(first.skippedOversized, 1);
    assert.deepEqual(first.changedNotes.map((n) => n.path).sort(), ['papers/attention.md', 'welcome.md']);
    assert.equal(first.unchangedCount, 0);
    assert.equal(vault.rootStats.textReads, 2);

    // Warm rescan: unchanged files must NOT be re-read; modified & deleted files are detected
    vault.dirs.get('papers').setFile('attention.md', '# Attention Updated\n\nFlashAttention tiling.', { lastModified: 3000 });
    vault.deleteFile('welcome.md');
    vault.setFile('new-idea.md', '# New Idea\n\nZero-desktop direct sync.', { lastModified: 4000 });

    const second = await scanVaultDirectory(vault, { prevFileMeta: first.fileMeta });
    assert.equal(second.unchangedCount, 0);
    assert.deepEqual(second.removedPaths, ['welcome.md']);
    assert.deepEqual(second.changedNotes.map((n) => n.path).sort(), ['new-idea.md', 'papers/attention.md']);

    // Third rescan with zero modifications must perform 0 textReads
    const readsBefore = vault.rootStats.textReads;
    const third = await scanVaultDirectory(vault, { prevFileMeta: second.fileMeta });
    assert.equal(third.unchangedCount, 2);
    assert.equal(third.changedNotes.length, 0);
    assert.equal(third.removedPaths.length, 0);
    assert.equal(vault.rootStats.textReads, readsBefore, 'warm scan must skip file.text() for unchanged files');
  });
});

describe('3-second permission guard & coded errors', () => {
  it('defaults to 3000ms and treats hanging queryPermission as timeout -> NEEDS_REAUTH', async () => {
    assert.equal(PERMISSION_TIMEOUT_MS, 3000);
    const storage = createMemoryVaultStorage();
    const hangingDir = new MockDirHandle('DisconnectedNAS');
    hangingDir.queryHandler = () => new Promise(() => {}); // hangs forever

    await saveVaultTargetHandle({ mode: 'obsidian', handle: hangingDir, storage, permissionTimeoutMs: 40 });

    const perm = await queryHandlePermission(hangingDir, { mode: 'readwrite', timeoutMs: 40 });
    assert.equal(perm, 'timeout');

    const status = await getVaultStatus({ mode: 'obsidian', storage, permissionTimeoutMs: 40 });
    assert.equal(status.configured, true);
    assert.equal(status.permission, 'timeout');
    assert.equal(status.needsReauth, true);

    await assert.rejects(
      () => syncArticleToVault({
        mode: 'obsidian',
        article: { urlKey: 'https://a.test/1', title: 'Test', url: 'https://a.test/1' },
        events: [{ id: 'h:1', action: 'highlight', text: 'quote', createdAt: 100 }],
        storage,
        permissionTimeoutMs: 40,
      }),
      (err) => err.code === 'NEEDS_REAUTH' && err.permission === 'timeout',
    );
  });

  it('throws NEEDS_REAUTH on prompt, NO_VAULT_TARGET when unbound, and FS_UNSUPPORTED without picker', async () => {
    const storage = createMemoryVaultStorage();
    await assert.rejects(
      () => chooseVaultTarget({ mode: 'obsidian', picker: undefined, storage }),
      (err) => err.code === 'FS_UNSUPPORTED',
    );
    await assert.rejects(
      () => syncArticleToVault({
        mode: 'obsidian',
        article: { urlKey: 'https://a.test/1', title: 'Test' },
        events: [{ id: 'h:1', action: 'highlight', text: 'quote' }],
        storage,
      }),
      (err) => err.code === 'NO_VAULT_TARGET',
    );

    const dir = new MockDirHandle('PromptVault');
    dir.permission = 'prompt';
    await saveVaultTargetHandle({ mode: 'obsidian', handle: dir, storage });

    await assert.rejects(
      () => syncArticleToVault({
        mode: 'obsidian',
        article: { urlKey: 'https://a.test/1', title: 'Test', url: 'https://a.test/1' },
        events: [{ id: 'h:1', action: 'highlight', text: 'quote' }],
        storage,
      }),
      (err) => err.code === 'NEEDS_REAUTH' && err.permission === 'prompt',
    );

    // Reauthorize grants access
    dir.requestHandler = async () => { dir.permission = 'granted'; return 'granted'; };
    const after = await reauthorizeVaultTarget({ mode: 'obsidian', storage });
    assert.equal(after.permission, 'granted');
    assert.equal(after.needsReauth, false);
  });
});

describe('syncArticleToVault (idempotent merge, assets, date index, clean clip, collision safety)', () => {
  it('syncs single file idempotently, writes date index + pasted image assets, and preserves clean clipped article block', async () => {
    const storage = createMemoryVaultStorage();
    const vault = new MockDirHandle('SecondBrain');
    // Seed an unrelated note with the same title to verify collision protection
    vault.setFile('DeepSeekMath.md', '# Someone else note\n\nDo not overwrite me!');
    await saveVaultTargetHandle({ mode: 'obsidian', handle: vault, storage });

    const assetId = 'a'.repeat(64);
    const pngBlob = new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4])], { type: 'image/png' });

    const article = {
      urlKey: 'arxiv:2402.03300',
      title: 'DeepSeekMath',
      url: 'https://arxiv.org/abs/2402.03300',
      text: 'Full clean article body explaining Group Relative Policy Optimization (GRPO) without a critic model.',
    };
    const ev1 = {
      id: 'h:1',
      urlKey: article.urlKey,
      url: article.url,
      title: article.title,
      action: 'highlight',
      text: 'GRPO foregoes the critic model',
      anchor: { start: 10 },
      createdAt: Date.UTC(2026, 2, 15, 8, 0, 0),
    };
    const ev2 = {
      id: 'note:1',
      urlKey: article.urlKey,
      url: article.url,
      title: article.title,
      action: 'note',
      value: `Key insight\n\n${assetToken(assetId, 'GRPO Chart')}`,
      anchor: { start: 20 },
      createdAt: Date.UTC(2026, 2, 15, 8, 5, 0),
    };

    const first = await syncArticleToVault({
      mode: 'obsidian',
      article,
      events: [ev1, ev2],
      getAssetBlob: async (id) => (id === assetId ? { blob: pngBlob, mime: 'image/png' } : null),
      includeCleanArticle: true,
      storage,
    });

    assert.equal(first.ok, true);
    assert.equal(first.backend, 'obsidian');
    assert.equal(first.inserted, 2);
    assert.equal(first.updated, 0);
    assert.notEqual(first.fileName, 'DeepSeekMath.md', 'must avoid colliding with unrelated note');
    assert.equal(vault.files.get('DeepSeekMath.md').data, '# Someone else note\n\nDo not overwrite me!');

    const syncedMd = vault.files.get(first.fileName).data;
    assert.match(syncedMd, /<!-- cf:art arxiv:2402\.03300 -->/);
    assert.match(syncedMd, /source: "https:\/\/arxiv\.org\/abs\/2402\.03300"/);
    assert.match(syncedMd, /## 原文摘存/);
    assert.match(syncedMd, /Group Relative Policy Optimization/);
    assert.match(syncedMd, new RegExp(`!\\[GRPO Chart\\]\\(assets/contextflow/${assetId}\\.png\\)`));

    // Image written to assets/contextflow/<id>.png
    const assetDir = vault.dirs.get('assets')?.dirs.get('contextflow');
    assert.ok(assetDir?.files.get(`${assetId}.png`)?.data instanceof Blob);

    // Date index created with Obsidian wikilink
    const indexMd = vault.files.get(first.indexName).data;
    assert.match(indexMd, new RegExp(`\\[\\[${first.fileName.replace(/\.md$/, '')}\\]\\]`));

    // Re-sync identically -> zero mutations
    const second = await syncArticleToVault({
      mode: 'obsidian',
      article,
      events: [ev1, ev2],
      getAssetBlob: async (id) => (id === assetId ? { blob: pngBlob, mime: 'image/png' } : null),
      includeCleanArticle: true,
      storage,
    });
    assert.equal(second.inserted, 0);
    assert.equal(second.updated, 0);
    assert.equal(second.clipChanged, false);
    assert.equal(vault.files.get(first.fileName).data, syncedMd);

    // Adding a 3rd event (explain in its own section) inserts cleanly BEFORE the clipped article section
    const ev3 = {
      id: 'ex:1',
      urlKey: article.urlKey,
      url: article.url,
      title: article.title,
      action: 'explain',
      text: 'GRPO foregoes the critic model',
      value: 'Saves 50% GPU memory during RLHF!',
      extra: { question: 'Why skip critic?' },
      anchor: { start: 11 },
      createdAt: Date.UTC(2026, 2, 15, 9, 0, 0),
    };
    const third = await syncArticleToVault({
      mode: 'obsidian',
      article,
      events: [ev1, ev2, ev3],
      getAssetBlob: async (id) => (id === assetId ? { blob: pngBlob, mime: 'image/png' } : null),
      includeCleanArticle: true,
      storage,
    });
    assert.equal(third.inserted, 1);
    const updatedMd = vault.files.get(first.fileName).data;
    assert.ok(updatedMd.indexOf('Saves 50% GPU memory') < updatedMd.indexOf('## 原文摘存'));

    // Tombstone deletion preserves user-edited text, removes marker, and reports conflict only once
    vault.setFile(first.fileName, updatedMd.replace('Saves 50% GPU memory during RLHF!', 'My manually refined insight!'));
    const fourth = await syncArticleToVault({
      mode: 'obsidian',
      article,
      events: [ev1, ev2, { ...ev3, deletedAt: Date.now() }],
      getAssetBlob: async (id) => (id === assetId ? { blob: pngBlob, mime: 'image/png' } : null),
      includeCleanArticle: true,
      storage,
    });
    assert.equal(fourth.preserved, 1);
    assert.equal(fourth.conflicts, 1);
    assert.match(vault.files.get(first.fileName).data, /My manually refined insight!/);
    assert.ok(!vault.files.get(first.fileName).data.includes('cf:ex:1'));

    const fifth = await syncArticleToVault({
      mode: 'obsidian',
      article,
      events: [ev1, ev2, { ...ev3, deletedAt: Date.now() }],
      getAssetBlob: async (id) => (id === assetId ? { blob: pngBlob, mime: 'image/png' } : null),
      includeCleanArticle: true,
      storage,
    });
    assert.equal(fifth.conflicts, 0);
  });

  it('supports markdown mode with standard links and English clipped article heading', async () => {
    const storage = createMemoryVaultStorage();
    const folder = new MockDirHandle('MarkdownNotes');
    await saveVaultTargetHandle({ mode: 'markdown', handle: folder, storage });

    const res = await syncArticleToVault({
      mode: 'markdown',
      article: {
        urlKey: 'https://blog.test/local-first',
        title: 'Local First Software',
        url: 'https://blog.test/local-first',
        text: 'Users should own their data locally on disk.',
      },
      events: [{
        id: 'h:lf1',
        action: 'highlight',
        text: 'Users should own their data locally',
        createdAt: Date.UTC(2026, 4, 1, 12, 0, 0),
      }],
      includeCleanArticle: true,
      locale: 'en',
      storage,
    });

    assert.equal(res.backend, 'markdown');
    const docMd = folder.files.get(res.fileName).data;
    assert.match(docMd, /## Clipped Article/);
    const idxMd = folder.files.get(res.indexName).data;
    assert.match(idxMd, /\[Local First Software\]\(Local%20First%20Software\.md\)/);
  });

  it('persists targets, articles, eventStates, and radarCache cleanly in IndexedDB (fake-indexeddb)', async () => {
    const originalClone = globalThis.structuredClone;
    globalThis.structuredClone = (v) => v;
    try {
      const idbStorage = createIdbVaultStorage(indexedDB);
      const vault = new MockDirHandle('IdbVault');
      vault.setFile('past-note.md', '# Local BM25 Notes\n\nOffline bilingual search across Obsidian vault.', { lastModified: 5000 });

      await chooseVaultTarget({ mode: 'obsidian', picker: async () => vault, storage: idbStorage });
      const scan = await scanAndIndexVault({ mode: 'obsidian', storage: idbStorage });
      assert.equal(scan.ok, true);
      assert.equal(scan.noteCount, 1);

      const queried = await queryVault({
        mode: 'obsidian',
        query: { title: 'Offline BM25 Obsidian Search', minScore: 0.5 },
        autoScan: false,
        storage: idbStorage,
      });
      assert.equal(queried.ok, true);
      assert.equal(queried.matches.length, 1);
      assert.equal(queried.matches[0].obsidianUri, 'obsidian://open?vault=IdbVault&file=past-note');

      await clearVaultTarget({ mode: 'obsidian', storage: idbStorage });
      const afterClear = await getVaultStatus({ mode: 'obsidian', storage: idbStorage });
      assert.equal(afterClear.configured, false);
    } finally {
      globalThis.structuredClone = originalClone;
    }
  });

  it('builds obsidian://new zero-config fallback URI with vaultName', () => {
    const res = buildObsidianNewUri({
      title: 'My Reading Note',
      markdown: '# My Reading Note\n\nHello world',
      vaultName: 'Personal Vault',
    });
    assert.equal(res.mode, 'content');
    assert.match(res.uri, /^obsidian:\/\/new\?name=My%20Reading%20Note&content=/);
    assert.match(res.uri, /&vault=Personal%20Vault$/);
  });
});

describe('offscreen.js & reauth.js integration', () => {
  it('dispatches all offscreen vault actions cleanly', async () => {
    const storage = createMemoryVaultStorage();
    const vault = new MockDirHandle('OffscreenVault');
    vault.setFile('llm.md', '# Local Ollama Guide\n\nRun Llama and DeepSeek offline via localhost.', { lastModified: 100 });
    await saveVaultTargetHandle({ mode: 'obsidian', handle: vault, storage });

    const status = await handleOffscreenMessage({ target: OFFSCREEN_TARGET, action: 'vault-status', mode: 'obsidian' }, { storage });
    assert.equal(status.configured, true);
    assert.equal(status.name, 'OffscreenVault');

    const scan = await handleOffscreenMessage({ target: OFFSCREEN_TARGET, action: 'vault-scan', mode: 'obsidian' }, { storage });
    assert.equal(scan.ok, true);
    assert.equal(scan.noteCount, 1);
    assert.equal(scan.index, undefined, 'offscreen scan response should stay lightweight without full index');

    const radar = await handleOffscreenMessage({
      target: OFFSCREEN_TARGET,
      action: 'vault-radar-query',
      mode: 'obsidian',
      query: { title: 'Ollama DeepSeek offline', minScore: 0.5 },
    }, { storage });
    assert.equal(radar.ok, true);
    assert.equal(radar.matches.length, 1);
    assert.equal(radar.matches[0].path, 'llm.md');

    const sync = await handleOffscreenMessage({
      target: OFFSCREEN_TARGET,
      action: 'vault-sync',
      mode: 'obsidian',
      article: { urlKey: 'https://test.dev/a', title: 'Synced Note', url: 'https://test.dev/a' },
      events: [{ id: 'h:9', action: 'highlight', text: 'Important quote', createdAt: 1700000000000 }],
    }, { storage });
    assert.equal(sync.ok, true);
    assert.equal(sync.inserted, 1);

    const cleared = await handleOffscreenMessage({ target: OFFSCREEN_TARGET, action: 'vault-clear', mode: 'obsidian' }, { storage });
    assert.equal(cleared.ok, true);
  });

  it('reauth.js grants permission on 1 click, notifies SW cf-vault-reauth-done, and closes popup', async () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <h1 id="reauth-title"></h1>
      <p id="reauth-desc"></p>
      <div id="reauth-folder" hidden></div>
      <button id="reauth-primary"></button>
      <button id="reauth-switch" hidden></button>
      <button id="reauth-cancel"></button>
      <p id="reauth-status"></p>
    </body></html>`, { url: 'https://ext.test/reauth.html?mode=obsidian&intent=reauth&requestId=req-42&lang=en' });

    const storage = createMemoryVaultStorage();
    const vault = new MockDirHandle('ResearchVault');
    vault.permission = 'prompt';
    vault.requestHandler = async () => { vault.permission = 'granted'; return 'granted'; };
    await saveVaultTargetHandle({ mode: 'obsidian', handle: vault, storage });

    const sent = [];
    let closed = false;
    dom.window.close = () => { closed = true; };

    const chromeMock = {
      runtime: {
        sendMessage: (msg, cb) => { sent.push(msg); cb?.({ ok: true }); },
      },
    };

    const ctrl = await initReauthPage({
      doc: dom.window.document,
      win: dom.window,
      chromeApi: chromeMock,
      storage,
      closeDelayMs: 10,
    });

    assert.equal(ctrl.isPickOnly, false);
    assert.equal(dom.window.document.getElementById('reauth-folder').textContent, 'ResearchVault');
    assert.match(dom.window.document.getElementById('reauth-primary').textContent, /Grant access/);

    await ctrl.runPrimary();
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(sent.length, 1);
    assert.equal(sent[0].type, 'cf-vault-reauth-done');
    assert.equal(sent[0].ok, true);
    assert.equal(sent[0].name, 'ResearchVault');
    assert.equal(sent[0].requestId, 'req-42');
    assert.equal(closed, true);
  });

  it('reauth.js supports intent=pick (showDirectoryPicker) and cancel notification', async () => {
    const dom = new JSDOM(`<!doctype html><html><body>
      <h1 id="reauth-title"></h1>
      <p id="reauth-desc"></p>
      <div id="reauth-folder" hidden></div>
      <button id="reauth-primary"></button>
      <button id="reauth-switch" hidden></button>
      <button id="reauth-cancel"></button>
      <p id="reauth-status"></p>
    </body></html>`, { url: 'https://ext.test/reauth.html?mode=obsidian&intent=pick&requestId=pick-7' });

    const storage = createMemoryVaultStorage();
    const picked = new MockDirHandle('PickedObsidian');
    dom.window.showDirectoryPicker = async () => picked;
    let closed = false;
    dom.window.close = () => { closed = true; };

    const sent = [];
    const chromeMock = { runtime: { sendMessage: (msg, cb) => { sent.push(msg); cb?.({ ok: true }); } } };

    const ctrl = await initReauthPage({
      doc: dom.window.document,
      win: dom.window,
      chromeApi: chromeMock,
      storage,
      closeDelayMs: 5,
    });
    assert.equal(ctrl.isPickOnly, true);
    await ctrl.runPrimary();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(sent[0].ok, true);
    assert.equal(sent[0].name, 'PickedObsidian');
    assert.equal(closed, true);

    // Cancel notifies SW cleanly
    closed = false;
    await ctrl.runCancel();
    assert.equal(sent[1].ok, false);
    assert.equal(sent[1].cancelled, true);
    assert.equal(closed, true);
  });
});
