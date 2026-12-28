import { copyFileSync, lstatSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDesignTokens } from './design-tokens.mjs';
import { checkUpdateFeed } from './update-feed.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

// 官网发布白名单；不部署整个仓库，也不复制 release 内的旧包或个人配置。
export const websiteFiles = [
  ['store/index.html', 'index.html'],
  ['store/download.html', 'download.html'],
  ['store/site.css', 'site.css'],
  ['store/privacy.html', 'privacy.html'],
  ['store/demo.html', 'demo.html'],
  ['store/try.html', 'try.html'],
  ['store/obsidian-web-highlighter.html', 'obsidian-web-highlighter.html'],
  ['store/readwise-open-source-alternative.html', 'readwise-open-source-alternative.html'],
  ['store/siyuan-web-highlighter.html', 'siyuan-web-highlighter.html'],
  ['store/arxiv-html-paper-highlighter.html', 'arxiv-html-paper-highlighter.html'],
  ['store/local-ai-ollama-web-reader.html', 'local-ai-ollama-web-reader.html'],
  ['store/chrome-web-highlighter-no-account.html', 'chrome-web-highlighter-no-account.html'],
  ['store/claude-code-browser-reading-workflow.html', 'claude-code-browser-reading-workflow.html'],
  ['store/feedback.html', 'feedback.html'],
  ['store/updates.json', 'updates.json'],
  ['store/robots.txt', 'robots.txt'],
  ['store/sitemap.xml', 'sitemap.xml'],
  ['store/sitemap-pages.xml', 'sitemap-pages.xml'],
  ['store/llms.txt', 'llms.txt'],
  ['store/llms-full.txt', 'llms-full.txt'],
  ['store/en/index.html', 'en/index.html'],
  ['store/en/download.html', 'en/download.html'],
  ['store/en/privacy.html', 'en/privacy.html'],
  ['store/en/demo.html', 'en/demo.html'],
  ['store/en/try.html', 'en/try.html'],
  ['store/en/obsidian-web-highlighter.html', 'en/obsidian-web-highlighter.html'],
  ['store/en/readwise-open-source-alternative.html', 'en/readwise-open-source-alternative.html'],
  ['store/en/siyuan-web-highlighter.html', 'en/siyuan-web-highlighter.html'],
  ['store/en/arxiv-html-paper-highlighter.html', 'en/arxiv-html-paper-highlighter.html'],
  ['store/en/local-ai-ollama-web-reader.html', 'en/local-ai-ollama-web-reader.html'],
  ['store/en/chrome-web-highlighter-no-account.html', 'en/chrome-web-highlighter-no-account.html'],
  ['store/en/claude-code-browser-reading-workflow.html', 'en/claude-code-browser-reading-workflow.html'],
  ['assets/mark.svg', 'assets/mark.svg'],
  ['assets/readme/inline-annotation.png', 'assets/inline-annotation.png'],
  ['assets/readme/reading-library.png', 'assets/reading-library.png'],
  ['assets/promo/promo.mp4', 'assets/promo.mp4'],
  ['assets/promo/promo-poster.jpg', 'assets/promo-poster.jpg'],
  ['assets/promo/promo-en.mp4', 'assets/promo-en.mp4'],
  ['assets/promo/promo-poster-en.jpg', 'assets/promo-poster-en.jpg'],
  ['assets/promo/hero-loop.mp4', 'assets/hero-loop.mp4'],
  ['assets/promo/hero-loop-en.mp4', 'assets/hero-loop-en.mp4'],
];

export function stageWebsite(destination) {
  checkDesignTokens();
  checkUpdateFeed();
  const output = resolve(destination);
  for (const [source, target] of websiteFiles) {
    const input = join(root, source);
    if (!lstatSync(input).isFile()) throw new Error(`官网源文件必须为普通文件：${source}`);
    const file = join(output, target);
    mkdirSync(dirname(file), { recursive: true });
    copyFileSync(input, file);
  }
  return output;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`官网静态目录：${stageWebsite(join(root, 'release/website'))}`);
}
