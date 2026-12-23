import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { LIGHT } from '../src/core/design-tokens.js';
import { stageWebsite, websiteFiles } from '../tools/build-website.mjs';

const directory = mkdtempSync(join(tmpdir(), 'contextflow-website-test-'));
const base = 'https://pengheliu.github.io/ContextFlow/';
const store = 'https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm';
const release = JSON.parse(readFileSync(new URL('../product/release.json', import.meta.url), 'utf8'));
assert.equal(release.desktop.updateMode, 'manual', '桌面客户端不承诺未验收自动安装');
const desktopRelease = release.desktop.platforms['darwin-arm64'];
const resolveStagedPath = pathname => {
  const raw = decodeURIComponent(pathname.slice('/ContextFlow/'.length));
  return !raw ? 'index.html' : raw.endsWith('/') ? `${raw}index.html` : raw;
};
const parseJsonLd = (document, label) => {
  const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
  const types = new Set();
  for (const script of scripts) {
    assert.equal(script.hasAttribute('src'), false, `${label}: JSON-LD 不能引用外部脚本`);
    const parsed = JSON.parse(script.textContent);
    assert.equal(parsed['@context'], 'https://schema.org', `${label}: JSON-LD 必须使用 schema.org`);
    for (const node of Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed]) {
      if (node['@type']) types.add(node['@type']);
    }
  }
  return { scripts, types };
};
const verifyLinksAndMeta = (document, directory, expectedCanonical, expectedAlternates, label, { allowInlineSandboxScript = false } = {}) => {
  assert.equal(document.querySelectorAll('h1').length, 1, `${label}: 必须有且仅有一个 h1`);
  if (allowInlineSandboxScript) {
    assert.equal(document.querySelectorAll('iframe, form, script[src]').length, 0, `${label}: 沙盒禁止外链脚本、iframe 与表单`);
    const inlineScripts = [...document.querySelectorAll('script:not([type="application/ld+json"])')];
    assert.equal(inlineScripts.length, 1, `${label}: 沙盒应仅包含单个内联本地脚本`);
    const code = inlineScripts[0].textContent;
    assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|googletagmanager|google-analytics|plausible|posthog|umami/i, `${label}: 沙盒脚本不得发起网络请求或遥测`);
    new Function(code);
  } else {
    assert.equal(document.querySelectorAll('script:not([type="application/ld+json"]), iframe, form').length, 0, `${label}: 官网保持纯静态，不添加脚本、遥测或账户`);
  }
  const ids = Array.from(document.querySelectorAll('[id]'), element => element.id);
  assert.equal(ids.length, new Set(ids).size, `${label}: 不应有重复的锚点 ID`);
  assert.equal(document.querySelectorAll('main').length, 1, `${label}: 必须包含单个 <main> 语义地标`);
  assert.equal(document.querySelector('meta[name="theme-color"]')?.content, LIGHT.paper, `${label}: theme-color 须与共享纸色一致`);
  const description = document.querySelector('meta[name="description"]')?.content?.trim();
  assert.ok(description, `${label}: 缺少 meta description`);
  const isEnglish = document.documentElement.lang === 'en';
  assert.ok(document.title.length <= (isEnglish ? 66 : 38), `${label}: <title> 过长 (${document.title.length})：${document.title}`);
  assert.ok(description.length <= (isEnglish ? 165 : 108), `${label}: meta description 过长 (${description.length})`);
  assert.equal(document.querySelector('link[rel="canonical"]')?.href, expectedCanonical, `${label}: canonical 不一致`);
  assert.ok(document.querySelector('meta[property="og:title"]')?.content?.trim(), `${label}: 缺少 og:title`);
  assert.ok(document.querySelector('meta[property="og:description"]')?.content?.trim(), `${label}: 缺少 og:description`);
  assert.equal(document.querySelector('meta[property="og:url"]')?.content, expectedCanonical, `${label}: og:url 不一致`);
  const ogImage = document.querySelector('meta[property="og:image"]')?.content;
  assert.ok(ogImage, `${label}: 缺少 og:image`);
  assert.ok(existsSync(join(directory, resolveStagedPath(new URL(ogImage).pathname))), `${label}: og:image 资源缺失`);
  assert.equal(document.querySelector('meta[name="twitter:card"]')?.content, 'summary_large_image', `${label}: 缺少 twitter:card`);
  const alternates = Object.fromEntries(
    [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(link => [link.getAttribute('hreflang'), link.href]),
  );
  assert.deepEqual(alternates, expectedAlternates, `${label}: hreflang 互指配置不一致`);
  assert.ok(document.querySelector('.lang-switch[hreflang]'), `${label}: 顶部导航应包含语言切换入口`);
  for (const element of document.querySelectorAll('[href], img[src], source[src], video[poster]')) {
    const attr = element.hasAttribute('href') ? 'href' : element.hasAttribute('src') ? 'src' : 'poster';
    const href = element.getAttribute(attr);
    const url = new URL(href, document.URL);
    if (attr === 'href' && url.protocol === 'mailto:') continue;
    assert.equal(url.protocol, 'https:', `${label}: 链接必须安全：${href}`);
    if (url.origin !== new URL(base).origin) continue;
    assert.ok(url.pathname.startsWith('/ContextFlow/'), `${label}: 站内资源越界：${href}`);
    const path = resolveStagedPath(url.pathname);
    assert.ok(existsSync(join(directory, path)), `${label}: 资源或链接不可用：${href}`);
    if (url.hash) {
      const targetDOM = new JSDOM(readFileSync(join(directory, path), 'utf8'));
      assert.ok(targetDOM.window.document.getElementById(decodeURIComponent(url.hash.slice(1))), `${label}: 锚点不可用：${href}`);
      targetDOM.window.close();
    }
  }
  return parseJsonLd(document, label);
};
const pageSeoMap = {
  'index.html': {
    canonical: base,
    alternates: { 'zh-CN': base, en: `${base}en/`, 'x-default': `${base}en/` },
  },
  'download.html': {
    canonical: `${base}download.html`,
    alternates: { 'zh-CN': `${base}download.html`, en: `${base}en/download.html`, 'x-default': `${base}en/download.html` },
  },
  'demo.html': {
    canonical: `${base}demo.html`,
    alternates: { 'zh-CN': `${base}demo.html`, en: `${base}en/demo.html`, 'x-default': `${base}en/demo.html` },
  },
  'try.html': {
    canonical: `${base}try.html`,
    alternates: { 'zh-CN': `${base}try.html`, en: `${base}en/try.html`, 'x-default': `${base}en/try.html` },
  },
  'obsidian-web-highlighter.html': {
    canonical: `${base}obsidian-web-highlighter.html`,
    alternates: { 'zh-CN': `${base}obsidian-web-highlighter.html`, en: `${base}en/obsidian-web-highlighter.html`, 'x-default': `${base}en/obsidian-web-highlighter.html` },
  },
  'readwise-open-source-alternative.html': {
    canonical: `${base}readwise-open-source-alternative.html`,
    alternates: { 'zh-CN': `${base}readwise-open-source-alternative.html`, en: `${base}en/readwise-open-source-alternative.html`, 'x-default': `${base}en/readwise-open-source-alternative.html` },
  },
  'siyuan-web-highlighter.html': {
    canonical: `${base}siyuan-web-highlighter.html`,
    alternates: { 'zh-CN': `${base}siyuan-web-highlighter.html`, en: `${base}en/siyuan-web-highlighter.html`, 'x-default': `${base}en/siyuan-web-highlighter.html` },
  },
  'arxiv-html-paper-highlighter.html': {
    canonical: `${base}arxiv-html-paper-highlighter.html`,
    alternates: { 'zh-CN': `${base}arxiv-html-paper-highlighter.html`, en: `${base}en/arxiv-html-paper-highlighter.html`, 'x-default': `${base}en/arxiv-html-paper-highlighter.html` },
  },
  'local-ai-ollama-web-reader.html': {
    canonical: `${base}local-ai-ollama-web-reader.html`,
    alternates: { 'zh-CN': `${base}local-ai-ollama-web-reader.html`, en: `${base}en/local-ai-ollama-web-reader.html`, 'x-default': `${base}en/local-ai-ollama-web-reader.html` },
  },
  'chrome-web-highlighter-no-account.html': {
    canonical: `${base}chrome-web-highlighter-no-account.html`,
    alternates: { 'zh-CN': `${base}chrome-web-highlighter-no-account.html`, en: `${base}en/chrome-web-highlighter-no-account.html`, 'x-default': `${base}en/chrome-web-highlighter-no-account.html` },
  },
  'claude-code-browser-reading-workflow.html': {
    canonical: `${base}claude-code-browser-reading-workflow.html`,
    alternates: { 'zh-CN': `${base}claude-code-browser-reading-workflow.html`, en: `${base}en/claude-code-browser-reading-workflow.html`, 'x-default': `${base}en/claude-code-browser-reading-workflow.html` },
  },
  'privacy.html': {
    canonical: `${base}privacy.html`,
    alternates: { 'zh-CN': `${base}privacy.html`, en: `${base}en/privacy.html`, 'x-default': `${base}en/privacy.html` },
  },
  'en/index.html': {
    canonical: `${base}en/`,
    alternates: { 'zh-CN': base, en: `${base}en/`, 'x-default': `${base}en/` },
  },
  'en/download.html': {
    canonical: `${base}en/download.html`,
    alternates: { 'zh-CN': `${base}download.html`, en: `${base}en/download.html`, 'x-default': `${base}en/download.html` },
  },
  'en/demo.html': {
    canonical: `${base}en/demo.html`,
    alternates: { 'zh-CN': `${base}demo.html`, en: `${base}en/demo.html`, 'x-default': `${base}en/demo.html` },
  },
  'en/try.html': {
    canonical: `${base}en/try.html`,
    alternates: { 'zh-CN': `${base}try.html`, en: `${base}en/try.html`, 'x-default': `${base}en/try.html` },
  },
  'en/obsidian-web-highlighter.html': {
    canonical: `${base}en/obsidian-web-highlighter.html`,
    alternates: { 'zh-CN': `${base}obsidian-web-highlighter.html`, en: `${base}en/obsidian-web-highlighter.html`, 'x-default': `${base}en/obsidian-web-highlighter.html` },
  },
  'en/readwise-open-source-alternative.html': {
    canonical: `${base}en/readwise-open-source-alternative.html`,
    alternates: { 'zh-CN': `${base}readwise-open-source-alternative.html`, en: `${base}en/readwise-open-source-alternative.html`, 'x-default': `${base}en/readwise-open-source-alternative.html` },
  },
  'en/siyuan-web-highlighter.html': {
    canonical: `${base}en/siyuan-web-highlighter.html`,
    alternates: { 'zh-CN': `${base}siyuan-web-highlighter.html`, en: `${base}en/siyuan-web-highlighter.html`, 'x-default': `${base}en/siyuan-web-highlighter.html` },
  },
  'en/arxiv-html-paper-highlighter.html': {
    canonical: `${base}en/arxiv-html-paper-highlighter.html`,
    alternates: { 'zh-CN': `${base}arxiv-html-paper-highlighter.html`, en: `${base}en/arxiv-html-paper-highlighter.html`, 'x-default': `${base}en/arxiv-html-paper-highlighter.html` },
  },
  'en/local-ai-ollama-web-reader.html': {
    canonical: `${base}en/local-ai-ollama-web-reader.html`,
    alternates: { 'zh-CN': `${base}local-ai-ollama-web-reader.html`, en: `${base}en/local-ai-ollama-web-reader.html`, 'x-default': `${base}en/local-ai-ollama-web-reader.html` },
  },
  'en/chrome-web-highlighter-no-account.html': {
    canonical: `${base}en/chrome-web-highlighter-no-account.html`,
    alternates: { 'zh-CN': `${base}chrome-web-highlighter-no-account.html`, en: `${base}en/chrome-web-highlighter-no-account.html`, 'x-default': `${base}en/chrome-web-highlighter-no-account.html` },
  },
  'en/claude-code-browser-reading-workflow.html': {
    canonical: `${base}en/claude-code-browser-reading-workflow.html`,
    alternates: { 'zh-CN': `${base}claude-code-browser-reading-workflow.html`, en: `${base}en/claude-code-browser-reading-workflow.html`, 'x-default': `${base}en/claude-code-browser-reading-workflow.html` },
  },
  'en/privacy.html': {
    canonical: `${base}en/privacy.html`,
    alternates: { 'zh-CN': `${base}privacy.html`, en: `${base}en/privacy.html`, 'x-default': `${base}en/privacy.html` },
  },
};
try {
  stageWebsite(directory);
  assert.equal(websiteFiles.length, new Set(websiteFiles.map(([, target]) => target)).size);
  for (const [, target] of websiteFiles) {
    assert.ok(existsSync(join(directory, target)), `发布资源缺失：${target}`);
    assert.ok(!relative(directory, resolve(directory, target)).startsWith('..'));
  }
  for (const file of [
    'index.html',
    'download.html',
    'privacy.html',
    'demo.html',
    'obsidian-web-highlighter.html',
    'readwise-open-source-alternative.html',
    'siyuan-web-highlighter.html',
    'arxiv-html-paper-highlighter.html',
    'local-ai-ollama-web-reader.html',
    'chrome-web-highlighter-no-account.html',
    'claude-code-browser-reading-workflow.html',
  ]) {
    const html = readFileSync(join(directory, file), 'utf8');
    assert.doesNotMatch(html, /\/Users\/|__CONTEXTFLOW_TOKEN__|cf-test-token-/);
    const dom = new JSDOM(html, { url: new URL(file, base).href });
    const { document } = dom.window;
    assert.equal(document.documentElement.lang, 'zh-CN');
    assert.ok(document.title);
    assert.doesNotMatch(document.body.textContent, /预览|候选/, '官网使用客户端独立分发说明，不保留版本标签或相关旧文案');
    assert.doesNotMatch(document.body.textContent, /(?<![\d.])1\.0(?:\.0)?(?![\d.])|CLI|命令行服务|等待升级|等待商店|旧版|历史兼容/, '官网面向完整新产品，不显示历史迁移或等待升级叙事');
    assert.equal(document.querySelectorAll('a[href*="/blob/v1.0.0/"]').length, 0, '官网不提供历史版本文档CTA');
    assert.doesNotMatch(document.body.textContent, /(?:扩展|Chrome)[^。]*1\.[12][^。]*(?:已上线|已通过审核)/, '不凭桌面分发宣称Chrome更新已上线');
    assert.doesNotMatch(document.body.textContent, /1\.2 起提供/, '1.2.0 同步后不应残留旧版过渡提示');
    const jsonLd = verifyLinksAndMeta(
      document,
      directory,
      pageSeoMap[file].canonical,
      pageSeoMap[file].alternates,
      file,
      { allowInlineSandboxScript: file === 'demo.html' },
    );
    if (file === 'index.html' || file === 'download.html') {
      const requirement = document.querySelector('#desktop-extension-requirement');
      assert.ok(requirement, '下载前应明确一键连接所需扩展版本，而不是让用户安装后猜测入口');
      assert.match(requirement.textContent, /ContextFlow Chrome 扩展 1\.1\.0 或更高版本/);
      assert.match(requirement.textContent, /下载前.*「连接与设置」.*「连接桌面端」入口/);
      assert.match(requirement.textContent, /商店可安装版本以实际页面为准/);
      assert.match(requirement.textContent, /没有入口.*继续高亮、批注与 Markdown 导出.*不要卸载扩展/);
      const downloadAction = file === 'index.html'
        ? document.querySelector('.setup-intro > a[href="download.html"]')
        : document.querySelector('.download-hero .actions a[href="#platforms"]');
      assert.ok(requirement.compareDocumentPosition(downloadAction) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
        '连接要求必须在对应桌面下载行动之前可读');
    }
    if (file === 'index.html') {
      assert.ok(jsonLd.types.has('WebSite') && jsonLd.types.has('SoftwareApplication') && jsonLd.types.has('FAQPage') && jsonLd.types.has('VideoObject') && jsonLd.types.has('HowTo'), '中文首页 JSON-LD 须含 WebSite、SoftwareApplication、FAQPage、VideoObject 与 HowTo');
      assert.ok(document.querySelector('meta[name="google-site-verification"]')?.content?.trim(), '首页应包含 Google Search Console 所有权验证标签');
      const posterPreload = document.querySelector('link[rel="preload"][as="image"][href="assets/promo-poster.jpg"]');
      assert.equal(posterPreload?.getAttribute('fetchpriority'), 'high', '首页应预加载首屏宣传海报');
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), 'en/');
      assert.match(document.body.textContent, /ContextFlow.*笺流/, '中文官网应呈现品牌名 ContextFlow 笺流');
      assert.doesNotMatch(document.body.textContent, /Chat2HTML|Chat2Agent/, '中文首页不应保留自造黑话');
      assert.equal(document.querySelector('.hero-copy .button').href, store);
      const heroActions = [...document.querySelectorAll('.hero-copy .actions a')];
      assert.equal(heroActions.length, 2, '首屏 CTA 应收敛为 2 个主次清晰按钮（扩展优先 + 在线试玩）');
      assert.ok(document.querySelector('.hero-copy a[href="try.html"]'), '首页首屏应提供免安装交互沙盒入口');
      assert.ok(document.querySelector('footer a[href="obsidian-web-highlighter.html"]'), '首页页脚应链接到 Obsidian 对比页');
      assert.ok(document.querySelector('footer a[href="readwise-open-source-alternative.html"]'), '首页页脚应链接到 Readwise 开源替代页');
      assert.ok(document.querySelector('footer a[href="siyuan-web-highlighter.html"]'), '首页页脚应链接到思源笔记同步页');
      assert.ok(document.querySelector('footer a[href="arxiv-html-paper-highlighter.html"]'), '首页页脚应链接到 arXiv 论文批注页');
      assert.ok(document.querySelector('footer a[href="local-ai-ollama-web-reader.html"]'), '首页页脚应链接到本地 AI 阅读页');
      assert.ok(document.querySelector('footer a[href="chrome-web-highlighter-no-account.html"]'), '首页页脚应链接到免账号高亮页');
      assert.ok(document.querySelector('footer a[href="claude-code-browser-reading-workflow.html"]'), '首页页脚应链接到 Claude Code 阅读页');
      assert.ok(document.querySelector('footer a[href="feedback.html"]'), '首页页脚应链接到反馈与排障页');
      assert.ok(document.querySelector('a[href="demo.html"]'));
      assert.ok(document.querySelector('a[href="privacy.html"]'));
      assert.equal(document.querySelectorAll('details > summary').length, 6);
      assert.match(document.body.textContent, /模型费用另计/);
      assert.match(document.body.textContent, /卸载扩展会清除/);
      assert.ok(document.querySelector('a[href="download.html"]'), '桌面端后续步骤从官网承接');
      assert.match(document.body.textContent, /不要求最终用户安装 Node.js/);
      const releaseNotice = document.querySelector('.hero-copy .release-notice');
      assert.equal(releaseNotice.dataset.desktopVersion, desktopRelease.version);
      assert.equal(releaseNotice.dataset.publishedVersion, release.publishedExtension.version);
      assert.ok(releaseNotice.textContent.includes(release.desktop.platforms['darwin-arm64'].version), '公开下载提示绑定实际可下载桌面版本，不能冒充尚未发布的源码候选');
      const tiers = document.querySelector('.two-tiers');
      assert.ok(tiers, '首屏下方应以两层渐进体验替代堆砌胶囊');
      assert.equal(tiers.querySelectorAll('.tier-card').length, 2);
      assert.match(tiers.textContent, /Claude Code.*Codex.*Antigravity.*OpenCode.*Pi/);
      assert.match(document.querySelector('.product-figure figcaption').textContent, /实际阅读界面/);
      const promoVideo = document.querySelector('.product-figure video.product-video');
      assert.ok(promoVideo, '首页主展示区应包含原生宣传视频');
      assert.equal(promoVideo.hasAttribute('autoplay'), false, '首屏宣传视频不应自动下载播放以免拖慢 LCP');
      assert.equal(promoVideo.getAttribute('preload'), 'none', '首屏宣传视频应设置 preload="none" 保护 LCP');
      assert.equal(promoVideo.getAttribute('poster'), 'assets/promo-poster.jpg');
      assert.equal(promoVideo.querySelector('source[type="video/mp4"]')?.getAttribute('src'), 'assets/promo.mp4');
      assert.doesNotMatch(document.body.textContent, /目前通过终端安装和启动|本地服务需要 Node.js 22.13\+/,'CLI 不再是普通用户默认路径');
      assert.equal(document.querySelectorAll('.desktop-journey .journey-steps > li').length, 4);
    }
    if (file === 'download.html') {
      assert.ok(jsonLd.types.has('SoftwareApplication'), '中文下载页 JSON-LD 须含 SoftwareApplication');
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), 'en/download.html');
      const installHelp = document.querySelector(`header a[href="${store}"]`);
      assert.equal(installHelp.textContent, '还没安装扩展？');
      assert.equal(installHelp.classList.contains('button'), false, '已安装用户的下载后续页不应再次强调安装扩展');
      assert.ok(installHelp.classList.contains('text-link'));
      assert.match(document.querySelector('h1').textContent, /阅读留在浏览器/);
      assert.equal(document.querySelectorAll('.download-breadcrumb > li').length, 3);
      assert.match(document.querySelector('.download-breadcrumb li').textContent, /安装 Chrome 扩展/);
      const platforms = [...document.querySelectorAll('[data-platform]')];
      assert.deepEqual(platforms.map(el => el.dataset.platform), ['darwin-arm64', 'darwin-x64', 'win32-x64', 'win32-arm64']);
      assert.deepEqual(platforms.map(el => el.id), ['mac-arm64', 'mac-x64', 'win-x64', 'win-arm64'], '下载页平台卡片应有稳定锚点 ID');
      const trustCard = document.querySelector('#trust-card');
      assert.ok(trustCard, '下载页首屏下载按钮正上方应有 3 行信任卡');
      assert.equal(trustCard.querySelectorAll('li').length, 3);
      assert.match(trustCard.textContent, /MIT/);
      assert.match(trustCard.textContent, /shasum -a 256/);
      assert.match(trustCard.textContent, /Get-FileHash.*-Algorithm SHA256/);
      assert.match(trustCard.textContent, /尚未购买/);
      assert.match(trustCard.textContent, /明确授权/);
      const platformAction = document.querySelector('.download-hero .actions a[href="#platforms"]');
      assert.ok(trustCard.compareDocumentPosition(platformAction) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, '信任卡必须位于下载按钮正上方');
      assert.equal(document.querySelector('#mac-open-guide')?.hasAttribute('open'), true, 'macOS 放行步骤应默认展开');
      assert.equal(document.querySelector('#win-open-guide')?.hasAttribute('open'), true, 'Windows 放行步骤应默认展开');
      assert.ok(document.querySelector('#mac-open-guide a[href*="support.apple.com"]'), 'macOS 放行步骤应链接 Apple 官方指引');
      assert.match(document.querySelector('#mac-open-guide').textContent, /切勿关闭系统保护/);
      assert.match(document.querySelector('#win-open-guide').textContent, /切勿关闭系统保护/);
      let expectedReleaseLinks = 0;
      for (const platform of platforms) {
        const key = platform.dataset.platform;
        const row = release.desktop.platforms[key];
        assert.equal(platform.querySelector('[data-availability]').dataset.availability, row.status);
        if (row.status === 'available-unsigned' || row.status === 'published') {
          assert.equal(platform.querySelector('[data-download="desktop"]').href, row.downloadUrl);
          assert.equal(platform.querySelector('[data-download="checksum"]').href, row.checksumUrl);
          assert.equal(platform.querySelectorAll('a').length, 2);
          expectedReleaseLinks += 2;
          assert.match(row.sha256, /^[a-f0-9]{64}$/);
          assert.ok(platform.textContent.includes(row.sha256), `download.html 缺少 ${key} 的 SHA-256 摘要`);
          if (key.startsWith('darwin-')) {
            assert.match(platform.textContent, /未使用 Developer ID 签名、未通过 Apple 公证/);
          } else {
            assert.match(platform.textContent, /未签名|SmartScreen/);
          }
        } else {
          assert.match(platform.textContent, /尚未公开下载|尚未开放下载/);
          assert.equal(platform.querySelector('a, button'), null, '未开放平台不提供下载按钮');
        }
      }
      assert.equal(document.querySelectorAll('a[download]').length, 0);
      assert.equal(document.querySelectorAll('a[href*="/releases/download/"]').length, expectedReleaseLinks, '安装包及校验链接数须与已开放平台一致');
      assert.equal(desktopRelease.status, 'available-unsigned');
      assert.equal(desktopRelease.signing, 'unsigned-unnotarized');
      assert.match(desktopRelease.sha256, /^[a-f0-9]{64}$/);
      assert.match(document.querySelector('.release-status').textContent, /未使用 Developer ID 签名、未通过 Apple 公证/);
      assert.match(document.querySelector('.release-status').textContent, /不要关闭系统保护/);
      assert.match(document.querySelector('.release-status').textContent, /不代表 Apple 安全认可/);
      assert.equal(document.querySelector('.release-status').dataset.desktopVersion, desktopRelease.version);
      assert.equal(document.querySelector('.release-status').dataset.publishedVersion, release.publishedExtension.version);
      assert.match(document.body.textContent, /不会仅凭浏览器名称猜测你的芯片/);
      assert.match(document.body.textContent, /不会扫描整块磁盘/);
      assert.match(document.body.textContent, /Obsidian 已登记/);
      assert.match(document.body.textContent, /只发送固定短消息/);
      assert.match(document.body.textContent, /隐私与安全性.*仍要打开/);
      assert.doesNotMatch(document.body.textContent, /安装之后，只需一次确认/);
      assert.match(document.querySelector('#connect').textContent, /连接桌面端/);
      assert.match(document.querySelector('#connect').textContent, /允许连接/);
      assert.match(document.querySelector('#connect').textContent, /不需要复制配对码/);
      assert.match(document.querySelector('#connect').textContent, /分别启用 Agent 与授权只读笔记库/);
      assert.match(document.querySelector('#connect').textContent, /允许读取的笔记库/);
      assert.match(document.querySelector('#connect').textContent, /写入目标与读取授权分开确认/);
      assert.doesNotMatch(document.querySelector('#connect').textContent, /生成并复制|重置并复制|连接商店/);
      assert.ok(document.querySelector('a[href="demo.html"]'));
      assert.ok(document.querySelector('a[href="https://github.com/PengheLiu/ContextFlow/blob/main/docs/GETTING_STARTED.md"]'));
      assert.match(document.body.textContent, /桌面端采用手动更新/);
    }
    if (file === 'privacy.html') {
      assert.match(document.body.textContent, /阅读数据库、图片、导出的文件和原始日志本身不宣称加密/);
      assert.match(document.body.textContent, /本机恢复点/);
      assert.match(document.body.textContent, /摘要标识、结果与时间/);
      assert.match(document.body.textContent, /设置与帮助.*浏览器授权/);
      assert.match(document.body.textContent, /不等于撤销服务端授权/);
      assert.match(document.body.textContent, /不截屏、不读取其他应用窗口内容/);
      assert.match(document.body.textContent, /GitHub Pages/);
      assert.match(document.body.textContent, /原始日志不属于脱敏报告/);
      assert.match(document.body.textContent, /不在后台自动下载或安装/);
      assert.doesNotMatch(document.body.textContent, /共享这一授权|生成并复制|重置并复制|连接商店/);
    }
    if (file === 'demo.html') {
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), 'en/demo.html');
      assert.equal(document.querySelectorAll('article').length, 1, 'demo.html 必须保留且仅有单个 article');
      assert.ok(document.getElementById('selection'), 'demo.html 必须保留 #selection 段落');
      assert.doesNotMatch(html, /Chat2HTML|Chat2Agent/, 'demo.html 不应包含自造黑话');
      assert.ok(document.querySelector(`.demo-nav-right a[href="${store}"]`), 'demo.html 顶栏右侧应包含 Chrome 商店安装 CTA');
      assert.ok(document.getElementById('cf-pv-guided-btn'), 'demo.html 应包含一键体验引导按钮');
      assert.match(html, /teardownPreview/, 'demo.html 应包含 teardownPreview 自卸载逻辑');
      assert.match(html, /data-contextflow-installed/, 'demo.html 应包含 data-contextflow-installed 守卫');
      assert.match(html, /data-contextflow-loaded/, 'demo.html 应包含 data-contextflow-loaded 守卫');
      assert.match(html, /CSS\.highlights/, 'demo.html 应使用 CSS.highlights 零 DOM 高亮');
      assert.match(html, /routedTetherPath/, 'demo.html 应包含避让字形的 1px 贝塞尔连线算法');
      assert.match(html, /obsidian:\/\/new\?/, 'demo.html 应支持发送到 Obsidian');
    }
    if (file === 'obsidian-web-highlighter.html') {
      assert.ok(jsonLd.types.has('SoftwareApplication') && jsonLd.types.has('FAQPage'), '中文对比页 JSON-LD 须含 SoftwareApplication 与 FAQPage');
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), 'en/obsidian-web-highlighter.html');
      assert.equal(document.querySelector('meta[name="theme-color"]')?.content, LIGHT.paper);
      assert.match(document.body.textContent, /共存互补/, '对比页应明确与 Obsidian Web Clipper 的共存互补定位');
      assert.doesNotMatch(document.body.textContent, /Chat2HTML|Chat2Agent/);
      const tableText = document.querySelector('table.compare-table')?.textContent || '';
      assert.match(tableText, /ContextFlow.*Obsidian Web Clipper.*Readwise Reader.*Glasp.*Hypothes\.is/s);
      assert.ok(document.querySelector('a[href="try.html"]'));
      assert.ok(document.querySelector(`a[href="${store}"]`));
    }
    if (['readwise-open-source-alternative.html', 'siyuan-web-highlighter.html', 'arxiv-html-paper-highlighter.html', 'local-ai-ollama-web-reader.html', 'chrome-web-highlighter-no-account.html', 'claude-code-browser-reading-workflow.html'].includes(file)) {
      assert.ok(jsonLd.types.has('FAQPage') && jsonLd.types.has('BreadcrumbList'), `${file}: JSON-LD 须含 FAQPage 与 BreadcrumbList`);
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), `en/${file}`);
      assert.doesNotMatch(document.body.textContent, /Chat2HTML|Chat2Agent/);
      assert.ok(document.querySelector('a[href="try.html"]'), `${file}: 应链接到交互沙盒`);
      assert.ok(document.querySelector(`a[href="${store}"]`), `${file}: 应包含 Chrome 商店安装 CTA`);
    }
    dom.window.close();
  }
  {
    const feedbackHtml = readFileSync(join(directory, 'feedback.html'), 'utf8');
    assert.doesNotMatch(feedbackHtml, /\/Users\/|__CONTEXTFLOW_TOKEN__|cf-test-token-/);
    const feedbackDom = new JSDOM(feedbackHtml, { url: new URL('feedback.html', base).href });
    const { document } = feedbackDom.window;
    assert.equal(document.documentElement.lang, 'zh-CN');
    assert.ok(document.title);
    assert.equal(document.querySelector('meta[name="robots"]')?.content, 'noindex', 'feedback.html 必须保持 noindex');
    assert.equal(document.querySelector('link[rel="canonical"]')?.href, `${base}feedback.html`);
    assert.equal(document.querySelectorAll('h1').length, 1);
    assert.equal(document.querySelectorAll('script, iframe, form').length, 0, 'feedback.html 必须保持零脚本、零表单、零 iframe');
    assert.match(document.body.textContent, /ContextFlow.*笺流/);
    assert.doesNotMatch(document.body.textContent, /预览|候选/);
    for (const element of document.querySelectorAll('[href], img[src]')) {
      const attr = element.hasAttribute('href') ? 'href' : 'src';
      const href = element.getAttribute(attr);
      const url = new URL(href, document.URL);
      if (attr === 'href' && url.protocol === 'mailto:') continue;
      assert.equal(url.protocol, 'https:', `feedback.html 链接必须安全：${href}`);
      if (url.origin !== new URL(base).origin) continue;
      assert.ok(url.pathname.startsWith('/ContextFlow/'), `feedback.html 站内资源越界：${href}`);
      const path = resolveStagedPath(url.pathname);
      assert.ok(existsSync(join(directory, path)), `feedback.html 站内链接不可用：${href}`);
      if (url.hash) {
        const targetDOM = new JSDOM(readFileSync(join(directory, path), 'utf8'));
        assert.ok(targetDOM.window.document.getElementById(decodeURIComponent(url.hash.slice(1))), `feedback.html 锚点不可用：${href}`);
        targetDOM.window.close();
      }
    }
    feedbackDom.window.close();
  }
  for (const file of [
    'en/index.html',
    'en/download.html',
    'en/privacy.html',
    'en/demo.html',
    'en/obsidian-web-highlighter.html',
    'en/readwise-open-source-alternative.html',
    'en/siyuan-web-highlighter.html',
    'en/arxiv-html-paper-highlighter.html',
    'en/local-ai-ollama-web-reader.html',
    'en/chrome-web-highlighter-no-account.html',
    'en/claude-code-browser-reading-workflow.html',
  ]) {
    const html = readFileSync(join(directory, file), 'utf8');
    assert.doesNotMatch(html, /\/Users\/|__CONTEXTFLOW_TOKEN__|cf-test-token-/);
    const dom = new JSDOM(html, { url: new URL(file, base).href });
    const { document } = dom.window;
    assert.equal(document.documentElement.lang, 'en', `${file}: lang 必须为 en`);
    assert.ok(document.title, `${file}: 缺少 title`);
    assert.equal(document.querySelector('meta[name="theme-color"]')?.content, LIGHT.paper, `${file}: theme-color 须与共享纸色一致`);
    assert.doesNotMatch(document.body.textContent, /arrive in 1\.2|available from 1\.2/i, `${file}: 1.2.0 同步后不应残留旧版过渡提示`);
    assert.doesNotMatch(document.body.textContent, /连接与设置|连接桌面端|允许连接/, `${file}: 英文页不应泄露中文 UI 按钮文案`);
    const jsonLd = verifyLinksAndMeta(
      document,
      directory,
      pageSeoMap[file].canonical,
      pageSeoMap[file].alternates,
      file,
      { allowInlineSandboxScript: file === 'en/demo.html' },
    );
    if (file === 'en/index.html') {
      assert.ok(jsonLd.types.has('WebSite') && jsonLd.types.has('SoftwareApplication') && jsonLd.types.has('FAQPage') && jsonLd.types.has('VideoObject') && jsonLd.types.has('HowTo'), '英文首页 JSON-LD 须含 WebSite、SoftwareApplication、FAQPage、VideoObject 与 HowTo');
      assert.ok(document.querySelector('meta[name="google-site-verification"]')?.content?.trim(), '英文首页应包含 Google Search Console 所有权验证标签');
      const posterPreload = document.querySelector('link[rel="preload"][as="image"][href="../assets/promo-poster-en.jpg"]');
      assert.equal(posterPreload?.getAttribute('fetchpriority'), 'high', '英文首页应预加载首屏宣传海报');
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), '../');
      assert.doesNotMatch(document.body.textContent, /Chat2HTML|Chat2Agent/, '英文首页不应保留自造黑话');
      assert.equal(document.querySelector('.hero-copy .button').href, store);
      const heroActions = [...document.querySelectorAll('.hero-copy .actions a')];
      assert.equal(heroActions.length, 2, '英文首屏 CTA 应收敛为 2 个主次清晰按钮');
      assert.ok(document.querySelector('.hero-copy a[href="try.html"]'), '英文首页首屏应提供交互沙盒入口');
      assert.ok(document.querySelector('footer a[href="obsidian-web-highlighter.html"]'), '英文首页页脚应链接到 Obsidian 对比页');
      assert.ok(document.querySelector('footer a[href="readwise-open-source-alternative.html"]'), '英文首页页脚应链接到 Readwise 开源替代页');
      assert.ok(document.querySelector('footer a[href="siyuan-web-highlighter.html"]'), '英文首页页脚应链接到 SiYuan 高亮页');
      assert.ok(document.querySelector('footer a[href="arxiv-html-paper-highlighter.html"]'), '英文首页页脚应链接到 arXiv 论文页');
      assert.ok(document.querySelector('footer a[href="local-ai-ollama-web-reader.html"]'), '英文首页页脚应链接到 Local AI 页');
      assert.ok(document.querySelector('footer a[href="chrome-web-highlighter-no-account.html"]'), '英文首页页脚应链接到免账号高亮页');
      assert.ok(document.querySelector('footer a[href="claude-code-browser-reading-workflow.html"]'), '英文首页页脚应链接到 Claude Code 阅读页');
      assert.ok(document.querySelector('a[href="download.html"]'));
      assert.ok(document.querySelector('a[href="demo.html"]'));
      assert.ok(document.querySelector('a[href="privacy.html"]'));
      assert.equal(document.querySelectorAll('details > summary').length, 6);
      const releaseNotice = document.querySelector('.hero-copy .release-notice');
      assert.equal(releaseNotice.dataset.desktopVersion, desktopRelease.version);
      assert.equal(releaseNotice.dataset.publishedVersion, release.publishedExtension.version);
      assert.ok(releaseNotice.textContent.includes(desktopRelease.version));
      const tiers = document.querySelector('.two-tiers');
      assert.ok(tiers, '英文首屏下方应清晰展示两层渐进体验');
      assert.equal(tiers.querySelectorAll('.tier-card').length, 2);
      assert.match(tiers.textContent, /Claude Code.*Codex.*Antigravity.*DeepSeek Harness.*OpenCode.*Kimi Code.*ZCode.*Pi/);
      const promoVideo = document.querySelector('.product-figure video.product-video');
      assert.ok(promoVideo);
      assert.equal(promoVideo.hasAttribute('autoplay'), false, '英文首屏宣传视频不应自动下载播放以免拖慢 LCP');
      assert.equal(promoVideo.getAttribute('preload'), 'none', '英文首屏宣传视频应设置 preload="none" 保护 LCP');
      assert.equal(promoVideo.getAttribute('poster'), '../assets/promo-poster-en.jpg');
      assert.equal(promoVideo.querySelector('source[type="video/mp4"]')?.getAttribute('src'), '../assets/promo-en.mp4');
      const requirement = document.querySelector('#desktop-extension-requirement');
      assert.ok(requirement);
      assert.match(requirement.textContent, /ContextFlow Chrome extension 1\.1\.0 or later/);
      assert.match(requirement.textContent, /do not uninstall the extension/);
      const downloadAction = document.querySelector('.setup-intro > a[href="download.html"]');
      assert.ok(requirement.compareDocumentPosition(downloadAction) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
    }
    if (file === 'en/download.html') {
      assert.ok(jsonLd.types.has('SoftwareApplication'), '英文下载页 JSON-LD 须含 SoftwareApplication');
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), '../download.html');
      const installHelp = document.querySelector(`header a[href="${store}"]`);
      assert.ok(installHelp);
      assert.equal(installHelp.classList.contains('button'), false);
      assert.ok(installHelp.classList.contains('text-link'));
      const requirement = document.querySelector('#desktop-extension-requirement');
      assert.ok(requirement);
      assert.match(requirement.textContent, /ContextFlow Chrome extension 1\.1\.0 or later/);
      assert.match(requirement.textContent, /do not uninstall the extension/);
      const platformAction = document.querySelector('.download-hero .actions a[href="#platforms"]');
      assert.ok(requirement.compareDocumentPosition(platformAction) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
      const trustCard = document.querySelector('#trust-card');
      assert.ok(trustCard, '英文下载页应包含 3 行信任卡');
      assert.equal(trustCard.querySelectorAll('li').length, 3);
      assert.match(trustCard.textContent, /MIT/);
      assert.match(trustCard.textContent, /shasum -a 256/);
      assert.match(trustCard.textContent, /Get-FileHash.*-Algorithm SHA256/);
      assert.ok(trustCard.compareDocumentPosition(platformAction) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
      assert.equal(document.querySelector('#mac-open-guide')?.hasAttribute('open'), true, '英文 macOS 放行步骤应默认展开');
      assert.equal(document.querySelector('#win-open-guide')?.hasAttribute('open'), true, '英文 Windows 放行步骤应默认展开');
      assert.ok(document.querySelector('#mac-open-guide a[href*="support.apple.com"]'));
      assert.match(document.querySelector('#connect').textContent, /Enable an agent & authorize a read-only vault/);
      assert.match(document.querySelector('#connect').textContent, /separately/i);
      assert.match(document.querySelector('.release-status').textContent, /never disable Gatekeeper/i);
      assert.equal(document.querySelector('.release-status').dataset.desktopVersion, desktopRelease.version);
      assert.equal(document.querySelector('.release-status').dataset.publishedVersion, release.publishedExtension.version);
      const platforms = [...document.querySelectorAll('[data-platform]')];
      assert.deepEqual(platforms.map(el => el.dataset.platform), ['darwin-arm64', 'darwin-x64', 'win32-x64', 'win32-arm64']);
      assert.deepEqual(platforms.map(el => el.id), ['mac-arm64', 'mac-x64', 'win-x64', 'win-arm64'], '英文下载页平台卡片应有稳定锚点 ID');
      let expectedReleaseLinks = 0;
      for (const platform of platforms) {
        const key = platform.dataset.platform;
        const row = release.desktop.platforms[key];
        assert.equal(platform.querySelector('[data-availability]').dataset.availability, row.status);
        assert.equal(platform.querySelector('[data-download="desktop"]').href, row.downloadUrl);
        assert.equal(platform.querySelector('[data-download="checksum"]').href, row.checksumUrl);
        assert.ok(platform.textContent.includes(row.sha256), `en/download.html 缺少 ${key} 的 SHA-256 摘要`);
        assert.equal(platform.querySelectorAll('a').length, 2);
        expectedReleaseLinks += 2;
      }
      assert.equal(document.querySelectorAll('a[download]').length, 0);
      assert.equal(document.querySelectorAll('a[href*="/releases/download/"]').length, expectedReleaseLinks);
    }
    if (file === 'en/demo.html') {
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), '../demo.html');
      assert.equal(document.querySelectorAll('article').length, 1, 'en/demo.html 必须保留且仅有单个 article');
      assert.ok(document.getElementById('selection'), 'en/demo.html 必须保留 #selection 段落');
      assert.match(document.querySelector('h1').textContent, /Read More, or Understand Deeper\?/);
      assert.doesNotMatch(html, /Chat2HTML|Chat2Agent/, 'en/demo.html 不应包含自造黑话');
      assert.ok(document.querySelector(`.demo-nav-right a[href="${store}"]`), 'en/demo.html 顶栏右侧应包含 Chrome 商店安装 CTA');
      assert.ok(document.getElementById('cf-pv-guided-btn'), 'en/demo.html 应包含一键体验引导按钮');
      assert.match(html, /teardownPreview/, 'en/demo.html 应包含 teardownPreview 自卸载逻辑');
      assert.match(html, /data-contextflow-installed/, 'en/demo.html 应包含 data-contextflow-installed 守卫');
      assert.match(html, /data-contextflow-loaded/, 'en/demo.html 应包含 data-contextflow-loaded 守卫');
      assert.match(html, /CSS\.highlights/, 'en/demo.html 应使用 CSS.highlights 零 DOM 高亮');
      assert.match(html, /routedTetherPath/, 'en/demo.html 应包含避让字形的 1px 贝塞尔连线算法');
      assert.match(html, /obsidian:\/\/new\?/, 'en/demo.html 应支持发送到 Obsidian');
    }
    if (file === 'en/obsidian-web-highlighter.html') {
      assert.ok(jsonLd.types.has('SoftwareApplication') && jsonLd.types.has('FAQPage'), '英文对比页 JSON-LD 须含 SoftwareApplication 与 FAQPage');
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), '../obsidian-web-highlighter.html');
      assert.match(document.body.textContent, /complement/i);
      assert.doesNotMatch(document.body.textContent, /Chat2HTML|Chat2Agent/);
      const tableText = document.querySelector('table.compare-table')?.textContent || '';
      assert.match(tableText, /ContextFlow.*Obsidian Web Clipper.*Readwise Reader.*Glasp.*Hypothes\.is/s);
      assert.ok(document.querySelector('a[href="try.html"]'));
      assert.ok(document.querySelector(`a[href="${store}"]`));
    }
    if (file === 'en/privacy.html') {
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), '../privacy.html');
      assert.match(document.body.textContent, /local-first|local storage/i);
      assert.match(document.body.textContent, /GitHub Pages/);
    }
    if (['en/readwise-open-source-alternative.html', 'en/siyuan-web-highlighter.html', 'en/arxiv-html-paper-highlighter.html', 'en/local-ai-ollama-web-reader.html', 'en/chrome-web-highlighter-no-account.html', 'en/claude-code-browser-reading-workflow.html'].includes(file)) {
      assert.ok(jsonLd.types.has('FAQPage') && jsonLd.types.has('BreadcrumbList'), `${file}: JSON-LD 须含 FAQPage 与 BreadcrumbList`);
      assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), `../${file.slice(3)}`);
      assert.doesNotMatch(document.body.textContent, /Chat2HTML|Chat2Agent/);
      assert.ok(document.querySelector('a[href="try.html"]'), `${file}: 应链接到交互沙盒`);
      assert.ok(document.querySelector(`a[href="${store}"]`), `${file}: 应包含 Chrome 商店安装 CTA`);
    }
    dom.window.close();
  }
  for (const [file, expectedLang, expectedSwitch, expectedDesktopBadge] of [
    ['try.html', 'zh-CN', 'en/try.html', '连接桌面端后解锁 · 本地 Agent 对照笔记示例'],
    ['en/try.html', 'en', '../try.html', 'Unlocked with Desktop App · Local Agent + Vault Example'],
  ]) {
    const html = readFileSync(join(directory, file), 'utf8');
    assert.doesNotMatch(html, /\/Users\/|__CONTEXTFLOW_TOKEN__|cf-test-token-/);
    assert.doesNotMatch(html, /Chat2HTML|Chat2Agent/, `${file}: 沙盒不应保留自造黑话`);
    assert.ok(html.includes(expectedDesktopBadge), `${file}: 应明确标注桌面端解锁的本地 Agent 示例卡`);
    const dom = new JSDOM(html, { url: new URL(file, base).href });
    const { document } = dom.window;
    assert.equal(document.documentElement.lang, expectedLang);
    assert.equal(document.querySelector('meta[name="theme-color"]')?.content, LIGHT.paper);
    verifyLinksAndMeta(document, directory, pageSeoMap[file].canonical, pageSeoMap[file].alternates, file, { allowInlineSandboxScript: true });
    assert.equal(document.querySelector('.lang-switch')?.getAttribute('href'), expectedSwitch);
    for (const id of ['installed-notice', 'sandbox-stage', 'tether-layer', 'article-body', 'sample-target', 'card-list', 'minimap-dots', 'btn-sample-annotate', 'btn-reset', 'btn-copy-md', 'btn-download-md', 'btn-obsidian', 'cf-float-bar', 'conversion-banner']) {
      assert.ok(document.getElementById(id), `${file}: 缺少沙盒核心元素 #${id}`);
    }
    assert.match(html, /html\[data-contextflow-installed\]\s+\.installed-notice/, `${file}: 应纯 CSS 响应 data-contextflow-installed 显示已安装提示`);
    assert.match(html, /html\[data-contextflow-installed\]\s+\.sandbox-sidebar/, `${file}: 应纯 CSS 响应 data-contextflow-installed 隐藏沙盒侧栏`);
    assert.match(html, /data-contextflow-loaded/, `${file}: 应支持 data-contextflow-loaded 自动卸载`);
    assert.match(html, /MutationObserver/, `${file}: 应通过 MutationObserver 在扩展激活后自动清理沙盒`);
    assert.match(html, /obsidian:\/\/new\?/, `${file}: 沙盒应支持 obsidian://new 导出`);
    assert.ok(document.querySelector(`a[href="${store}"]`), `${file}: 沙盒应包含 Chrome 商店安装转化入口`);
    dom.window.close();
  }
  const llmsTxt = readFileSync(join(directory, 'llms.txt'), 'utf8');
  assert.match(llmsTxt, /^# ContextFlow/m);
  assert.ok(llmsTxt.includes('ContextFlow 笺流'), 'llms.txt 应同步中文品牌名 ContextFlow 笺流');
  assert.ok(llmsTxt.includes('Web Reading Workbench for Local Knowledge & Local Agents'), 'llms.txt 应包含新核心定位');
  assert.doesNotMatch(llmsTxt, /Chat2HTML|Chat2Agent/);
  assert.ok(llmsTxt.includes(store), 'llms.txt 应包含 Chrome 商店链接');
  assert.ok(llmsTxt.includes('https://github.com/PengheLiu/ContextFlow'), 'llms.txt 应包含 GitHub 仓库链接');
  for (const url of [
    `${base}en/`,
    `${base}en/try.html`,
    `${base}en/obsidian-web-highlighter.html`,
    `${base}en/readwise-open-source-alternative.html`,
    `${base}en/siyuan-web-highlighter.html`,
    `${base}en/arxiv-html-paper-highlighter.html`,
    `${base}en/local-ai-ollama-web-reader.html`,
    `${base}en/chrome-web-highlighter-no-account.html`,
    `${base}en/claude-code-browser-reading-workflow.html`,
    `${base}en/download.html`,
    `${base}en/privacy.html`,
    `${base}try.html`,
    `${base}obsidian-web-highlighter.html`,
    `${base}readwise-open-source-alternative.html`,
    `${base}siyuan-web-highlighter.html`,
    `${base}arxiv-html-paper-highlighter.html`,
    `${base}local-ai-ollama-web-reader.html`,
    `${base}chrome-web-highlighter-no-account.html`,
    `${base}claude-code-browser-reading-workflow.html`,
    `${base}download.html`,
    `${base}llms-full.txt`,
  ]) {
    assert.ok(llmsTxt.includes(url), `llms.txt 缺少公开页面链接：${url}`);
  }
  const llmsFullTxt = readFileSync(join(directory, 'llms-full.txt'), 'utf8');
  assert.match(llmsFullTxt, /^# ContextFlow/m);
  assert.ok(llmsFullTxt.length > 3500, 'llms-full.txt 应提供面向 AI 搜索引擎的完整产品与技术参考');
  assert.doesNotMatch(llmsFullTxt, /Chat2HTML|Chat2Agent/);
  assert.ok(llmsFullTxt.includes('SiYuan') || llmsFullTxt.includes('思源'));
  assert.ok(llmsFullTxt.includes('Ollama'));
  const robots = readFileSync(join(directory, 'robots.txt'), 'utf8');
  assert.match(robots, /^User-agent:\s*\*/m);
  assert.match(robots, /^Allow:\s*\//m);
  assert.match(robots, /^User-agent:\s*OAI-SearchBot/m);
  assert.match(robots, /^User-agent:\s*ClaudeBot/m);
  assert.match(robots, /^User-agent:\s*PerplexityBot/m);
  assert.match(robots, /^Sitemap:\s*https:\/\/pengheliu\.github\.io\/ContextFlow\/sitemap\.xml$/m);
  const sitemapXml = readFileSync(join(directory, 'sitemap.xml'), 'utf8');
  assert.doesNotMatch(sitemapXml, /feedback\.html/, 'noindex 的 feedback.html 不应纳入 sitemap.xml');
  const sitemapDom = new JSDOM(sitemapXml, { contentType: 'text/xml' });
  const sitemapDoc = sitemapDom.window.document;
  assert.equal(sitemapDoc.querySelector('parsererror'), null, 'sitemap.xml 必须为合法 XML');
  const urlNodes = [...sitemapDoc.getElementsByTagName('url')];
  const expectedSitemapUrls = Object.values(pageSeoMap).map(row => row.canonical).sort();
  const actualSitemapUrls = urlNodes.map(node => node.getElementsByTagName('loc')[0]?.textContent?.trim()).sort();
  assert.deepEqual(actualSitemapUrls, expectedSitemapUrls, 'sitemap.xml 必须覆盖全部中英文公开页面');
  const videoNodes = [...sitemapDoc.getElementsByTagNameNS('http://www.google.com/schemas/sitemap-video/1.1', 'video')];
  assert.equal(videoNodes.length, 2, 'sitemap.xml 应为中英文首页配置 2 条 Video Sitemap 条目');
  for (const node of urlNodes) {
    const loc = node.getElementsByTagName('loc')[0].textContent.trim();
    const seoEntry = Object.values(pageSeoMap).find(row => row.canonical === loc);
    assert.ok(seoEntry, `sitemap.xml 包含未知 URL：${loc}`);
    assert.ok(existsSync(join(directory, resolveStagedPath(new URL(loc).pathname))), `sitemap.xml URL 对应文件缺失：${loc}`);
    const xhtmlLinks = [...node.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'link')];
    const mapAlternates = Object.fromEntries(xhtmlLinks.map(link => [link.getAttribute('hreflang'), link.getAttribute('href')]));
    assert.deepEqual(mapAlternates, seoEntry.alternates, `sitemap.xml 中 ${loc} 的 hreflang 互指必须与页面一致`);
  }
  sitemapDom.window.close();
  const sitemapPagesXml = readFileSync(join(directory, 'sitemap-pages.xml'), 'utf8');
  const sitemapPagesDom = new JSDOM(sitemapPagesXml, { contentType: 'text/xml' });
  const sitemapPagesDoc = sitemapPagesDom.window.document;
  assert.equal(sitemapPagesDoc.querySelector('parsererror'), null, 'sitemap-pages.xml 必须为合法 XML');
  const actualPagesUrls = [...sitemapPagesDoc.getElementsByTagName('url')]
    .map(node => node.getElementsByTagName('loc')[0]?.textContent?.trim())
    .sort();
  assert.deepEqual(actualPagesUrls, expectedSitemapUrls, 'sitemap-pages.xml 必须覆盖全部 24 个中英文公开页面');
  sitemapPagesDom.window.close();
  const css = readFileSync(join(directory, 'site.css'), 'utf8');
  assert.doesNotMatch(css, /@import|url\(\s*['"]?https?:/i, '无第三方字体、追踪或外部样式依赖');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /\.download-grid\{display:grid;grid-template-columns:repeat\(2/);
  assert.match(css, /\.download-grid\{grid-template-columns:1fr/);
  const listing = readFileSync(new URL('../store/LISTING.zh-CN.md', import.meta.url), 'utf8');
  assert.ok(listing.includes(`当前源码版本 **${release.candidateVersion}**`), '商店资料源稿与历史送审版本分别记录');
  assert.match(listing, /桌面客户端独立分发/);
  assert.match(listing, /未使用 Developer ID 签名、未通过 Apple 公证/);
  assert.doesNotMatch(listing, /预览|候选/);
  assert.match(listing, /点击「连接桌面端」.*确认「允许连接」/);
  assert.doesNotMatch(listing, /1\.0\.0 已提交待审核|后台确认已送审|目前尚未上线/);
  for (const file of ['README.md', 'docs/GETTING_STARTED.md']) {
    const source = readFileSync(file, 'utf8');
    assert.match(source, /https:\/\/pengheliu\.github\.io\/ContextFlow\/download\.html/, `${file} 的桌面入口应统一到官网`);
  }
  for (const file of ['README.md', 'docs/GETTING_STARTED.md']) {
    const source = readFileSync(file, 'utf8');
    assert.match(source, /ContextFlow Chrome 扩展 1\.1\.0 或更高版本/, `${file} 应明确扩展最低版本`);
    assert.match(source, /下载前.*「连接与设置」.*「连接桌面端」入口/);
    assert.match(source, /商店可安装版本以实际页面为准/);
    assert.match(source, /没有入口.*继续高亮、批注与 Markdown 导出.*不要卸载扩展/);
  }
  const gettingStarted = readFileSync('docs/GETTING_STARTED.md', 'utf8');
  assert.doesNotMatch(gettingStarted, /prerelease|v0\.3\.|商店公开记录为扩展 1\.0|等待 1\.1 审核/,
    '用户入门指南说明当前连接要求，不承载历史迁移或审核等待叙事');
  const desktopDoc = readFileSync('docs/DESKTOP.md', 'utf8');
  for (const row of Object.values(release.desktop.platforms)) {
    assert.ok(desktopDoc.includes(row.artifact), `docs/DESKTOP.md 应同步当前四平台产物：${row.artifact}`);
  }
  assert.doesNotMatch(desktopDoc, /未开放安装包/, 'docs/DESKTOP.md 不应保留过时的“未开放安装包”描述');
  const englishReadme = readFileSync('README.en.md', 'utf8');
  assert.match(englishReadme, /https:\/\/pengheliu\.github\.io\/ContextFlow\/en\//, 'README.en.md 官网入口应指向英文版 /en/');
  assert.match(englishReadme, /https:\/\/pengheliu\.github\.io\/ContextFlow\/en\/download\.html/, 'README.en.md 桌面入口应指向英文版 /en/download.html');
  assert.match(englishReadme, /https:\/\/pengheliu\.github\.io\/ContextFlow\/en\/demo\.html/, 'README.en.md 练习文章应指向英文版 /en/demo.html');
  assert.match(englishReadme, /ContextFlow Chrome extension 1\.1\.0 or later/);
  assert.match(englishReadme, /Before downloading.*Connect Desktop/);
  assert.match(englishReadme, /do not uninstall the extension/);
  assert.doesNotMatch(englishReadme, /#版本与发行记录/, '英文入口也应使用指南当前锚点');
  console.log('官网：扩展优先、中英双语站点、桌面下载状态、robots/sitemap/hreflang/JSON-LD、系统架构、无假下载、站内链接/资源、无遥测与兼容路径检查通过');
} finally {
  rmSync(directory, { recursive: true, force: true });
}
