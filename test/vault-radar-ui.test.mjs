import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import { VAULT_RADAR_CSS, createVaultRadarWidget } from '../src/skill/vault-radar-ui.js';

function createDoc() {
  const dom = new JSDOM('<!doctype html><html><body><div id="mount"></div></body></html>');
  return dom.window.document;
}

describe('Vault Radar UI widget', () => {
  it('uses canonical theme CSS variables and stays completely hidden when 0 matches by default', () => {
    assert.match(VAULT_RADAR_CSS, /var\(--cf-paper/);
    assert.match(VAULT_RADAR_CSS, /var\(--cf-accent/);
    assert.match(VAULT_RADAR_CSS, /var\(--cf-line/);

    const doc = createDoc();
    const widget = createVaultRadarWidget({ doc, matches: [] });
    doc.getElementById('mount').appendChild(widget.el);

    assert.equal(widget.el.hidden, true);
    assert.equal(widget.el.children.length, 0);
  });

  it('renders bilingual ZH/EN badge text, expands/collapses cleanly, and invokes onAskWithVault', () => {
    const doc = createDoc();
    const askedPayloads = [];
    const openedNotes = [];
    const sample = [
      {
        path: 'notes/bm25.md',
        title: '离线 BM25 笔记检索',
        score: 7.4,
        snippet: '在本地知识库中离线 BM25 可以毫秒级召回相关旧笔记。',
        matchedTerms: ['bm25', '离线', '笔记'],
        obsidianUri: 'obsidian://open?vault=Brain&file=notes%2Fbm25',
      },
      {
        path: 'notes/rag.md',
        title: 'Local RAG Architecture',
        score: 5.1,
        snippet: 'Combine sparse BM25 ranking with LLM synthesis.',
        matchedTerms: ['bm25', 'rag'],
        obsidianUri: 'obsidian://open?vault=Brain&file=notes%2Frag',
      },
    ];

    const widget = createVaultRadarWidget({
      doc,
      matches: sample,
      locale: 'zh',
      onAskWithVault: (items) => askedPayloads.push(items),
      onOpenNote: (item, event) => { event?.preventDefault?.(); openedNotes.push(item); },
    });
    doc.getElementById('mount').appendChild(widget.el);

    assert.equal(widget.el.hidden, false);
    const badge = widget.el.querySelector('.vr-badge');
    assert.equal(badge.textContent, '与你笔记库中 2 篇旧笔记共鸣');

    const headBtn = widget.el.querySelector('.vr-head');
    const body = widget.el.querySelector('.vr-body');
    assert.equal(headBtn.getAttribute('aria-expanded'), 'false');
    assert.equal(body.hidden, true);

    // Click to expand
    headBtn.click();
    assert.equal(headBtn.getAttribute('aria-expanded'), 'true');
    assert.equal(body.hidden, false);
    assert.equal(widget.el.classList.contains('is-open'), true);

    const items = widget.el.querySelectorAll('.vr-item');
    assert.equal(items.length, 2);
    assert.ok(widget.el.querySelectorAll('mark.vr-hl').length >= 2);
    assert.ok(widget.el.querySelectorAll('.vr-pill').length >= 3);

    const openLink = widget.el.querySelector('.vr-open');
    assert.equal(openLink.getAttribute('href'), 'obsidian://open?vault=Brain&file=notes%2Fbm25');
    openLink.click();
    assert.equal(openedNotes.length, 1);
    assert.equal(openedNotes[0].path, 'notes/bm25.md');

    const askBtn = widget.el.querySelector('.vr-ask-btn');
    assert.equal(askBtn.textContent, '对照这些旧笔记问 AI');
    askBtn.click();
    assert.equal(askedPayloads.length, 1);
    assert.equal(askedPayloads[0].length, 2);
    assert.equal(askedPayloads[0][0].title, '离线 BM25 笔记检索');

    // Click again to collapse
    headBtn.click();
    assert.equal(headBtn.getAttribute('aria-expanded'), 'false');
    assert.equal(body.hidden, true);

    // Switch to English (plural & singular)
    widget.update({ locale: 'en' });
    assert.equal(widget.el.querySelector('.vr-badge').textContent, 'Resonates with 2 notes in your vault');
    assert.equal(widget.el.querySelector('.vr-ask-btn').textContent, 'Ask AI with these notes');

    widget.update({ matches: [sample[0]], locale: 'en' });
    assert.equal(widget.el.querySelector('.vr-badge').textContent, 'Resonates with 1 note in your vault');
  });

  it('caps rendered items to 5 and renders all untrusted note text strictly XSS-safe', () => {
    const doc = createDoc();
    const xssMatches = Array.from({ length: 7 }, (_, i) => ({
      path: `evil/${i}.md`,
      title: `<img src=x onerror="window.__xss=1"> Note ${i}`,
      score: 10 - i,
      snippet: `Unsafe <script>window.__xss=2</script> and <svg onload=alert(1)> bm25 text`,
      matchedTerms: ['<script>', 'bm25'],
      obsidianUri: i === 0 ? 'javascript:alert(1)' : `obsidian://open?vault=V&file=evil%2F${i}`,
    }));

    const widget = createVaultRadarWidget({ doc, matches: xssMatches, expanded: true, locale: 'en' });
    doc.getElementById('mount').appendChild(widget.el);

    assert.equal(widget.el.querySelectorAll('.vr-item').length, 5, 'must cap rendered matches at 5');
    assert.equal(widget.el.querySelector('script'), null, 'must never inject <script>');
    assert.equal(widget.el.querySelector('img'), null, 'must never inject <img>');
    assert.equal(widget.el.querySelector('a[href^="javascript:"]'), null, 'must reject javascript: URI');

    const firstTitle = widget.el.querySelector('.vr-note-title').textContent;
    assert.ok(firstTitle.includes('<img src=x onerror="window.__xss=1">'));

    const validLinks = widget.el.querySelectorAll('a.vr-open');
    assert.equal(validLinks.length, 4, 'only the 4 valid obsidian:// URIs should render links');
  });

  it('supports optional empty-hint and needs-reauth modes only when explicitly enabled', () => {
    const doc = createDoc();
    let connectClicks = 0;
    let reauthClicks = 0;
    const widget = createVaultRadarWidget({
      doc,
      matches: [],
      configured: false,
      showEmptyHint: true,
      locale: 'zh',
      onConnectVault: () => { connectClicks++; },
      onReauth: () => { reauthClicks++; },
    });
    doc.getElementById('mount').appendChild(widget.el);

    assert.equal(widget.el.hidden, false);
    widget.el.querySelector('.vr-hint-btn').click();
    assert.equal(connectClicks, 1);

    widget.update({ configured: true, needsReauth: true, showEmptyHint: false });
    assert.equal(widget.el.hidden, false);
    widget.el.querySelector('.vr-hint-btn').click();
    assert.equal(reauthClicks, 1);

    widget.destroy();
    assert.equal(doc.getElementById('mount').children.length, 0);
  });
});
