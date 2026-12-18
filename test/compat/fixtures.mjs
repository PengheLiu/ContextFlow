// 本地对照/定向夹具：不依赖外网，验证工具本身与几类已知风险。
const para = (i, text) => `<p id="p${i}">${text}</p>`;
const LOREM = [
  'Close reading depends on keeping a stable reference to the exact sentence that triggered a thought, even after the page reloads.',
  'Annotation tools anchor highlights with a text position selector first, then fall back to a quote selector with prefix and suffix context.',
  'When neither works, a fuzzy match that ignores case and whitespace can still recover many highlights on lightly edited pages.',
  'Single page applications replace the article without reloading, so a reading tool must notice the route change and rescope its records.',
  'Long technical papers can contain hundreds of thousands of characters, which makes a single pass text index essential for performance.',
  'A side panel that pushes the page content to the left must not create horizontal scrolling or hide fixed navigation bars.',
];
const article = (title, n, extra = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<style>body{font:18px/1.7 Georgia,serif;margin:0}header{position:sticky;top:0;background:#fafafa;border-bottom:1px solid #ddd;padding:10px 24px}main{max-width:760px;margin:0 auto;padding:24px}</style></head>
<body><header><a href="/article">Article</a> · <a href="/article-2">Article 2</a></header><main><article><h1>${title}</h1>
${Array.from({ length: n }, (_, i) => para(i, `${i + 1}. ${LOREM[i % LOREM.length]}`)).join('\n')}${extra}</article></main>
<script>
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/article"]');
    if (!a || !window.__spa) return;
    e.preventDefault(); history.pushState({}, '', a.getAttribute('href'));
    document.title = 'SPA ' + a.getAttribute('href');
    document.querySelector('article').innerHTML = '<h1>' + document.title + '</h1>' + ${JSON.stringify(LOREM.map((t, i) => `<p>${i + 1}. Route two: ${t}</p>`).join(''))};
  });
  addEventListener('popstate', () => location.reload());
  window.__spa = true;
</script></body></html>`;

export function fixtureHtml(path) {
  if (path === '/article' || path === '/article-2') return article(path === '/article' ? 'Local control article' : 'Local control article 2', 60);
  // 定向：持续 DOM 变动（时钟每 150ms 更新）+ 懒加载段落（1.5s 后才出现）。
  // /ticker-calm 是对照组：同样懒加载但没有时钟。
  if (path === '/ticker' || path === '/ticker-calm') return `<!doctype html><html><head><meta charset="utf-8"><title>Ticker fixture</title>
<style>body{font:18px/1.7 sans-serif;max-width:760px;margin:24px auto}</style></head><body>
<div id="clock">0</div><main><article><h1>Ticker fixture</h1>
${Array.from({ length: 12 }, (_, i) => para(i, `${i + 1}. ${LOREM[i % LOREM.length]}`)).join('\n')}
<div id="lazy"></div></article></main>
<script>
  let n = 0; ${path === '/ticker' ? "setInterval(() => { document.getElementById('clock').textContent = String(++n); }, 150);" : ''}
  setTimeout(() => { document.getElementById('lazy').innerHTML = '<p id="late">Lazy loaded paragraph: comments and late sections often arrive after the reading tool has already started on the page.</p>'; }, 2500);
</script></body></html>`;
  // 定向性能：约 40 万字符长文（arXiv HTML 量级），/long-ticker 每秒改一次 DOM（时钟、轮播、相对时间常见）。
  if (path === '/long-ticker' || path === '/long-calm') return `<!doctype html><html><head><meta charset="utf-8"><title>Long fixture</title>
<style>body{font:16px/1.6 serif;max-width:860px;margin:24px auto}</style></head><body><div id="clock">0</div><main><article>
${Array.from({ length: 3000 }, (_, i) => `<p>${i + 1}. ${LOREM[i % LOREM.length]}</p>`).join('\n')}</article></main>
<script>let n = 0; ${path === '/long-ticker' ? "setInterval(() => { document.getElementById('clock').textContent = String(++n); }, 1000);" : ''}</script></body></html>`;
  // 定向：正文在开放 Shadow DOM 中（Web Components 站点）。
  if (path === '/shadow') return `<!doctype html><html><head><meta charset="utf-8"><title>Shadow fixture</title></head><body>
<main><h1>Shadow DOM fixture</h1><p id="light">Light DOM paragraph: this sentence is outside any shadow root and should be selectable as usual.</p><x-article></x-article></main>
<script>
  customElements.define('x-article', class extends HTMLElement { connectedCallback() {
    const r = this.attachShadow({ mode: 'open' });
    r.innerHTML = '<style>p{font:18px/1.7 serif}</style><article><p id="inner">Shadow paragraph: modern documentation sites built with web components render the article body inside a shadow root.</p></article>';
  }});
</script></body></html>`;
  return null;
}
