// 热门阅读站兼容矩阵的目标清单。
// 选取原则：目标用户（中英文技术/研究/长文深度阅读者）高频站点，每类至少一个代表页。
// URL 尽量选长期稳定的页面；平台首页实时推荐页（掘金/少数派/博客园/HN/Dev.to/Substack）
// 已在 2026-12-18 取样固定为具体文章，失效时更新这里即可。
//
// 字段：
//   id/name/category  报告用
//   url               真实页面
//   root              可选：正文容器选择器（自动探测失败时兜底）
//   spa               可选：{ link } 站内软路由测试；link 为站内另一篇文档的链接选择器
//   perf              长页：--perf 时额外做 50 条标注创建 / 恢复耗时
//   cjk               中文正文：选区取 16–24 个汉字
export const SITES = [
  // —— 本地对照：验证工具本身可用（不依赖外网） ——
  { id: 'local-control', name: '本地对照页', category: '对照', url: 'local:/article', spa: { link: 'a[href="/article-2"]' } },

  // —— 英文技术文档 ——
  { id: 'mdn', name: 'MDN Web Docs', category: '英文技术文档', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array', root: 'article.main-page-content, .reference-layout, .page-layout__main, main#content, main', perf: true },
  { id: 'react-docs', name: 'React 文档 (react.dev)', category: '英文技术文档 / SPA', url: 'https://react.dev/learn/thinking-in-react', root: 'article, main', spa: { link: 'nav a[href="/learn/describing-the-ui"], nav a[href^="/learn/"]:not([href="/learn/thinking-in-react"])' } },
  { id: 'python-docs', name: 'Python 官方文档', category: '英文技术文档', url: 'https://docs.python.org/3/tutorial/classes.html', root: 'div.body, [role=main]', perf: true },
  { id: 'github-readme', name: 'GitHub 仓库 README', category: '英文技术文档', url: 'https://github.com/microsoft/playwright', root: 'article.markdown-body', spa: { link: 'a[href="/microsoft/playwright/issues"], a[href$="/pulls"]' } },
  { id: 'github-blob', name: 'GitHub blob 文件页', category: '英文技术文档', url: 'https://github.com/nodejs/node/blob/main/CONTRIBUTING.md', root: 'article.markdown-body', spa: { link: 'a[href="/nodejs/node/issues"], a[href="/nodejs/node/pulls"]' } },
  { id: 'stackoverflow', name: 'Stack Overflow 问答', category: '英文技术文档', url: 'https://stackoverflow.com/questions/1789945/how-to-check-whether-a-string-contains-a-substring-in-javascript', root: '#mainbar' },
  { id: 'rust-book', name: 'The Rust Book (mdBook)', category: '英文技术文档', url: 'https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html', root: 'main' },

  // —— 长文平台 ——
  { id: 'medium', name: 'Medium', category: '长文平台', url: 'https://medium.com/@karpathy/software-2-0-a64152b37c35', root: 'article' },
  { id: 'substack', name: 'Substack (One Useful Thing)', category: '长文平台', url: 'https://www.oneusefulthing.org/p/the-overhang', root: '.available-content, article' },
  { id: 'devto', name: 'Dev.to', category: '长文平台', url: 'https://dev.to/googleai/how-synthid-hides-a-watermark-in-ai-text-and-why-it-skips-code-475d', root: '#article-body, article' },
  { id: 'hackernews', name: 'Hacker News 讨论页', category: '长文平台', url: 'https://news.ycombinator.com/item?id=50940325', root: 'table.comment-tree, #hnmain' },

  // —— 论文 ——
  { id: 'arxiv-abs', name: 'arXiv 摘要页', category: '论文', url: 'https://arxiv.org/abs/1706.03762', root: '#abs, #content-inner' },
  { id: 'arxiv-html', name: 'arXiv HTML 全文', category: '论文', url: 'https://arxiv.org/html/2405.04434', root: 'article.ltx_document, .ltx_page_content', perf: true },
  { id: 'acl', name: 'ACL Anthology', category: '论文', url: 'https://aclanthology.org/N19-1423/', root: '#main, main' },

  // —— 维基百科 ——
  { id: 'wikipedia-en', name: 'Wikipedia (英)', category: '维基百科', url: 'https://en.wikipedia.org/wiki/Transformer_(deep_learning_architecture)', root: '#mw-content-text', perf: true },
  { id: 'wikipedia-zh', name: '维基百科 (中)', category: '维基百科', url: 'https://zh.wikipedia.org/zh-cn/%E4%BA%BA%E5%B7%A5%E6%99%BA%E8%83%BD', root: '#mw-content-text', cjk: true },

  // —— 中文平台 ——
  { id: 'weixin', name: '微信公众号文章', category: '中文平台', url: 'https://mp.weixin.qq.com/s/3i-bOEtM78xKSku5ndqp7Q', root: '#js_content', cjk: true },
  { id: 'zhihu-zhuanlan', name: '知乎专栏', category: '中文平台', url: 'https://zhuanlan.zhihu.com/p/637491623', root: '.Post-RichTextContainer, .RichText, article', cjk: true },
  { id: 'sspai', name: '少数派', category: '中文平台', url: 'https://sspai.com/post/99910', root: '.article-body, article', cjk: true },
  { id: 'juejin', name: '掘金', category: '中文平台', url: 'https://juejin.cn/post/7705987138957328427', root: '.article-content, .markdown-body, article', cjk: true },
  { id: 'csdn', name: 'CSDN 博客', category: '中文平台', url: 'https://blog.csdn.net/v_JULY_v/article/details/127411638', root: '#content_views, article', cjk: true },
  { id: 'cnblogs', name: '博客园', category: '中文平台', url: 'https://www.cnblogs.com/netcasewqs/p/24006591', root: '#cnblogs_post_body, .post', cjk: true },
  { id: 'yuque', name: '语雀公开文档', category: '中文平台 / SPA', url: 'https://www.yuque.com/yuque/help/about', root: '.ne-viewer-body, article', cjk: true },
  { id: 'feishu', name: '飞书公开文档 (Wiki)', category: '中文平台 / SPA', url: 'https://swcil84qspu.feishu.cn/wiki/Z1sSwb2poijybxkyPEkcDG6enVc', root: '.page-block-children, .docx-page, .render-unit-wrapper', cjk: true },

  // —— SPA 文档站 ——
  { id: 'notion', name: 'Notion 公开页', category: 'SPA', url: 'https://animos-ai.notion.site/LLM-function-calling-e9756cef15b54f7684658fd4e5d1096b', root: '.notion-page-content, main', cjk: true },
  { id: 'docusaurus', name: 'Docusaurus 文档', category: 'SPA', url: 'https://docusaurus.io/docs', root: 'article, main', spa: { link: 'nav a[href="/docs/installation"], aside a[href="/docs/installation"]' } },
  { id: 'vitepress', name: 'VitePress 文档', category: 'SPA', url: 'https://vitepress.dev/guide/what-is-vitepress', root: '.vp-doc, main', spa: { link: 'aside a[href$="/guide/getting-started"], nav a[href$="/guide/getting-started"], a.VPLink[href$="getting-started"]' } },
];
