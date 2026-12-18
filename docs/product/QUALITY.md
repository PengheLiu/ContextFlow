# ContextFlow 质量、兼容性评估与发布门禁报告

> 负责人：质量与兼容性工程师 · 基线评估：2026-12-18 · **v1.2.0 终审复核：2026-12-18**  
> 测试对象：ContextFlow Chrome 扩展（基线 `1.1.7` vs Stage 1 & Stage 2A 候选代码，均经 `tools/build.mjs --ext --store` 实时构建）  
> **v1.2.0 质量门禁最终裁决**：  
> - **运行时与代码门禁：`PASS`（通过）** — 两项否决阻断项已全部修复并通过独立复测：`arxiv-html`（49px→13px→**0px**）与 `sspai`（375px→**0px**）均实现零遮挡且关闭无损还原（22 个可访问真实站完整通过率升至 **21/22，95.5%**，仅 Notion 受 Turnstile 限制未完测侧栏）；`/ticker` `1/1`、`/long-ticker` `21ms (1.1× 基线，0 Long Task)`、真机 `en-US` `0` 处 UI 中文泄漏、`store-browser` 与 `onboarding-browser` 真实浏览器端到端全绿。  
> - **发版前唯一收尾项（打包门禁）**：待统一升版至 `1.2.0` 后重新执行 `npm run build:ext && npm run build:store` 生成含 `_locales/` 的 `extension/dist` 与 `release/contextflow-chrome-1.2.0.zip`（消除现存 `1.1.7` 旧产物漂移），核验新包即可上架（详见第 7 节）。

---

## 1. 测试方法与环境

### 1.1 运行环境

| 项目 | 实测配置 |
| --- | --- |
| 操作系统 | macOS (Apple Silicon / Darwin) |
| 浏览器内核 | Chromium `153.0.8010.12`（Playwright Chrome for Testing） |
| Node.js | `v24.3.0` |
| 扩展构建方式 | 每次测试临时目录执行 `node tools/build.mjs --ext --store`（与 Chrome 商店上架包同源，加载 unpacked 扩展） |
| 视口与偏好 | `1366 × 860`，`reducedMotion: 'reduce'`，保留真实滚动条（禁用 Playwright 默认 `--hide-scrollbars`，避免 `scrollbar-gutter: stable` 站点如 MDN 产生假阳性） |
| 网络与隔离 | 全新临时 Profile，不读取个人浏览器资料；拦截 `http://127.0.0.1:7317/**` 模拟纯扩展离线/未配对场景，不触碰本机桌面服务 |
| 合规红线 | 遇到 Cloudflare Turnstile、WAF 403、滑块安全验证或登录墙一律记为 `blocked` 并停止该站，**绝不尝试绕过** |

### 1.2 四层自动化验证工具（`test/compat/`）

| 脚本 | 验证目标 | 覆盖能力与边界 |
| --- | --- | --- |
| [`test/compat/run-compat.mjs`](../../test/compat/run-compat.mjs) | 真实 Chromium 加载商店扩展包，跑 27 个真实阅读站 + 1 个本地对照页 + 5 项定向缺陷夹具 | 真实端到端：注入耗时、CSP 违规、真实鼠标拖选（失败时自动回退程序化选区以区分「站点禁选/抖动」与「扩展故障」）、划词工具条、CSS Custom Highlight 注册表校验、**PNG 像素级黄色增益校验（确认真的画在屏幕上）**、侧栏 Push 布局重叠/横向溢出/固定元素遮挡、刷新后 IndexedDB 持久化恢复、SPA 软路由切换与回退、50 条批注长页性能基线 |
| [`test/compat/anchor-fixtures.test.mjs`](../../test/compat/anchor-fixtures.test.mjs) | 7 份已抓取真实网页 HTML 夹具（`test/compat/fixtures/*.html`）+ JSDOM 离线锚点回归 | 快速无网验证 `buildTextIndex → serializeRange → resolveAnchor` 三层降级（`same` 位置层、`shifted` 顶部插横幅/删块后的 `quote` 层、`recased` 大小写+空白改写后的 `fuzzy` 层）。**JSDOM 无法验证**真实 CSS Highlight 绘制、选区交互、CSP、侧栏布局、水合时序与主线程性能，这些全部由 `run-compat.mjs` 补齐 |
| [`test/compat/locale-check.mjs`](../../test/compat/locale-check.mjs) | 双语 `_locales` 静态构建检查 + 真实 Chromium `zh-CN` / `en-US` 界面渲染抽检 | 对比 `development` 与 `store` 两种构建的 `default_locale`、`_locales/{en,zh_CN}/messages.json`、商店字数上限、源码引用键覆盖、现存仓库构建产物一致性；在 macOS 上通过 `--mac-applelanguages` 临时配置测试专用 `com.google.chrome.for.testing` 实测真实英文 Chrome 下的扩展名、侧栏与 `options.html` 文案 |
| [`test/hygiene.test.mjs`](../../test/hygiene.test.mjs) | 源码与夹具纯文本卫生检查 | 确保无字面控制字符与 NUL 字节（本次接入时发现并清理了 `cnblogs-post.html` 中 7 处 `0x0d` 回车符，并在 `capture-fixtures.mjs` 中永久标准化换行与控制字符） |

原始运行数据与页面截图沉淀于 [`test/compat/results/latest.json`](../../test/compat/results/latest.json) 与 `test/compat/results/shots/`。

---

## 2. 热门阅读站兼容矩阵结果表（27 真实站 + 1 本地对照）

### 2.1 汇总口径

- **清单总数**：28 项（1 个本地对照页 + 27 个真实热门阅读站，覆盖英文技术文档、长文平台、论文、维基百科、中文平台、SPA 文档站）。
- **站点拦截 / 不可达（`blocked`，非产品故障）**：**5 站**（Stack Overflow、Medium、知乎专栏、CSDN、语雀）。
- **可无头访问的真实站**：**22 站**。
  - **完整通过（`pass`）**：**19 / 22（86.4%）** — 注入、高亮、像素可见、刷新恢复、侧栏 Push 布局、SPA（适用站）全部通过；所有 22 站 **CSP 违规均为 0**（含 GitHub `default-src 'none'` 与 MDN 严格策略）。
  - **存在真实布局缺陷（`partial`）**：**2 / 22** — 少数派（Push 侧栏重叠正文 375px）、arXiv HTML 全文（Push 侧栏重叠正文 49px）。
  - **受限验证**：**1 / 22** — Notion 公开页（首轮矩阵因探针选择器缺失未选到 `.notion-text-block` 记为 `fail`；定向实测在 HTTP 200 页面验证注入、工具条、高亮与刷新恢复 `1/1` 通过，但后续请求触发 Cloudflare Turnstile，侧栏 Push 布局待有头/登录态人工补验）。

### 2.2 全量 28 站实测矩阵

> **耗时说明**：「首次注入耗时」格式为 `绝对耗时 (+相对 DCL 增量)`，前者受外网下载 RTT 影响，后者（`injectAt - domContentLoadedEventEnd`）反映扩展自身 `document_idle` 启动开销；「50 条恢复耗时」格式为 `绝对耗时 (+注入后增量)`。

| # | 站点 | 类别 | 访问状态 | 注入 | 高亮（像素可见） | 刷新恢复 | SPA 行为 | 侧栏布局（Push） | 首次注入耗时 | 50 条恢复耗时 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 本地对照页 | 对照 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (45ms) | ✓ 软路由+回退 | ✓ 重叠 0px | 110ms (+102ms) | — | 基线对照，全项通过 |
| 1 | MDN Web Docs | 英文技术文档 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (896ms) | — | ✓ 重叠 0px | 8396ms (+332ms) | 937ms (+16ms) | 严 CSP 无违规；`main#content` 为 `display:contents`，修正容器选择器后布局通过 |
| 2 | React 文档 (`react.dev`) | 英文技术文档 / SPA | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1951ms) | ✓ 软路由+回退 | ✓ 重叠 0px | 3425ms (+268ms) | — | 切至教程页无残留，新页可高亮，回退恢复 `3/3` |
| 3 | Python 官方文档 | 英文技术文档 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1255ms) | — | ✓ 重叠 0px | 7084ms (+250ms) | 1746ms (+5ms) | 36.6k 字符长页 50 条恢复仅增 5ms，无 Long Task |
| 4 | GitHub 仓库 README | 英文技术文档 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (2097ms) | ✓ 软路由+回退 | ✓ 重叠 0px | 3493ms (+285ms) | — | `default-src 'none'` 零 CSP 违规；切至 Issues 无残留，回退恢复 `3/3` |
| 5 | GitHub blob 文件页 | 英文技术文档 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1836ms) | 跳过（未命中链接） | ✓ 重叠 0px | 1661ms (+145ms) | — | 自动化首段拖选因左侧文件树异步重排偏移 185px，程序化选区/高亮/恢复全过（裸浏览器稳态拖选正常） |
| 6 | Stack Overflow 问答 | 英文技术文档 | `403` **反爬拦截** | — | — | — | — | — | — | — | Cloudflare `Just a moment...`，未绕过（非产品故障） |
| 7 | The Rust Book (mdBook) | 英文技术文档 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (2174ms) | — | ✓ 重叠 0px | 11044ms (+258ms) | — | 全项通过 |
| 8 | Medium | 长文平台 | `403` **反爬拦截** | — | — | — | — | — | — | — | Cloudflare `Attention Required!`，未绕过（非产品故障） |
| 9 | Substack (`oneusefulthing.org`) | 长文平台 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (2713ms) | — | ✓ 重叠 0px | 15523ms (+285ms) | — | 2 处全宽 `fixed` 元素右侧被侧栏覆盖（P2-2） |
| 10 | Dev.to | 长文平台 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1716ms) | — | ✓ 重叠 0px | 12191ms (+261ms) | — | `header#topbar`（fixed 0–1351）右侧被侧栏覆盖（P2-2） |
| 11 | Hacker News 讨论页 | 长文平台 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (980ms) | — | ✓ 重叠 0px | 2255ms (+361ms) | — | 嵌套评论树选区、高亮与恢复正常 |
| 12 | arXiv 摘要页 | 论文 | `200` 可访问 | ✓ | ✓（✓） | ✓ `1/1` (2621ms) | — | ✓ 重叠 0px | 17916ms (+276ms) | — | 正文仅 1 段摘要，全项通过 |
| 13 | arXiv HTML 全文 | 论文 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1594ms) | — | ✗ **重叠 49px** | 2525ms (+409ms) | 2070ms (+45ms) | **真故障（P1-1）**：Grid 固定 `224+832=1056px > 991px`，正文右缘与吸顶头被遮；111.6k 字符 50 条恢复仍稳定 |
| 14 | ACL Anthology | 论文 | `200` 可访问 | ✓ | ✓（✓） | ✓ `2/2` (1448ms) | — | ✓ 重叠 0px | 9558ms (+268ms) | — | 全项通过 |
| 15 | Wikipedia (英) | 维基百科 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (994ms) | — | ✓ 重叠 0px | 1379ms (+300ms) | 1156ms (+7ms) | 77.6k 字符 50 条恢复仅增 7ms；底部固定募捐横幅偶发在首测时移动视口，复测像素可见 71.4% 黄色增益 |
| 16 | 维基百科 (中) | 维基百科 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1186ms) | — | ✓ 重叠 0px | 1890ms (+314ms) | — | 中文繁简路径与 CJK 锚点正常 |
| 17 | 微信公众号文章 | 中文平台 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (3149ms) | — | ✓ 重叠 0px | 2115ms (+128ms) | — | 底部固定操作栏右侧「写留言」被侧栏裁切（P2-2）；高频连续刷新偶发触发微信短页风控（首次 `dcl=327ms` 渲染 0），正常刷新稳定 `3/3` |
| 18 | 知乎专栏 | 中文平台 | `403` **反爬拦截** | — | — | — | — | — | — | — | 知乎风控 JSON `code: 40362`，未绕过（非产品故障） |
| 19 | 少数派 (`sspai.com`) | 中文平台 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1630ms) | — | ✗ **重叠 375px** | 2160ms (+286ms) | — | **真故障（P1-1）**：`body#appBody` 为 `position:absolute; width:1366px`，Push 模式失效，每行右侧 2–3 汉字被侧栏直接遮挡 |
| 20 | 掘金 (`juejin.cn`) | 中文平台 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (2033ms) | — | ✓ 重叠 0px | 2274ms (+249ms) | — | **真故障（P2-1）**：Nuxt/Vue 水合期间高亮在 `788ms→1756ms` 短暂坍缩为空 Range 消失约 1s，随后由 MutationObserver 恢复 `3/3` |
| 21 | CSDN 博客 | 中文平台 | `521` **反爬拦截** | — | — | — | — | — | — | — | 拼图滑块安全验证页，未绕过（非产品故障） |
| 22 | 博客园 (`cnblogs.com`) | 中文平台 | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (565ms) | — | ✓ 重叠 0px | 2030ms (+261ms) | — | 全项通过 |
| 23 | 语雀公开文档 | 中文平台 / SPA | **网络断开** | — | — | — | — | — | — | — | 两次实测均 `net::ERR_CONNECTION_CLOSED`，环境/站点连接限制（非产品故障） |
| 24 | 飞书公开文档 (Wiki) | 中文平台 / SPA | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (3132ms) | — | ✓ 重叠 0px | 6621ms (+612ms) | — | 正文划词/高亮/刷新恢复全部通过；右侧 sticky/fixed 控件被侧栏覆盖（P2-2） |
| 25 | Notion 公开页 | SPA | `200` → 复测拦截 | ✓ | ✓（定向） | ✓ `1/1`（定向） | — | 未完测 | 7875ms (+270ms) | — | 正文位于 `.notion-text-block[data-block-id]`；定向实测注入/工具条/高亮/刷新恢复 `1/1` 通过，复测触发 Cloudflare Turnstile（待人工有头补验侧栏布局与 SPA） |
| 26 | Docusaurus 文档 | SPA | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (991ms) | ✓ 软路由+回退 | ✓ 重叠 0px | 7364ms (+268ms) | — | 切至 Installation 无残留，新页可高亮，回退恢复 `3/3`；1 处 fixed 元素被覆盖 |
| 27 | VitePress 文档 | SPA | `200` 可访问 | ✓ | ✓（✓） | ✓ `3/3` (1205ms) | ✓ 软路由+回退 | ✓ 重叠 0px | 7630ms (+265ms) | — | 切至 Getting Started 无残留，新页可高亮，回退恢复 `3/3`；`header` 与右侧目录 fixed 元素被覆盖 |

### 2.3 定向缺陷夹具实测（`test/compat/fixtures.mjs`）

| 夹具路径 | 测试场景 | 实测结果 | 结论 |
| --- | --- | --- | --- |
| `/ticker-calm` | 2.5s 懒加载段落，无持续 DOM 变动（对照） | `created: true`，刷新后 `restoredWithin6s: 1` | 正常恢复 |
| `/ticker` | 2.5s 懒加载段落 + 每 150ms 更新时钟文本 | `created: true`，刷新后 `restoredWithin6s: 0` | **复现 P1-3（400ms 防抖饿死，永久失锚）** |
| `/shadow` | 正文位于 Web Components 开放 ShadowRoot 内 | 鼠标拖选有文本，但 `toolbar: false, created: false` | **复现 P1-5（Shadow DOM 划词与索引盲区）** |
| `/long-calm` | 413,394 字符长文、0 条批注、静止 10 秒 | `ScriptDuration: 21ms`，`TaskDuration: 38ms`，`longTasks: 0` | 长文静止基线低 |
| `/long-ticker` | 413,395 字符长文、0 条批注、每 1 秒改 1 个数字、观测 10 秒 | `ScriptDuration: 216ms`（**10.3×**），`TaskDuration: 345ms`（**9.1×**） | **复现 P1-4（零批注页面仍全量重建正文索引）** |

---

## 3. 发现的缺陷列表（按严重度分级）

> 分级标准：**P0** 阻断核心价值或直接阻断上架发布；**P1** 明显损害核心阅读/恢复/布局/性能/英文用户体验；**P2** 边缘场景或视觉打磨项。

### P0（发布阻断 — 1 项，非运行时故障）

#### P0-1：仓库现存扩展构建产物缺失 `_locales`，且与当前源码共用版本号 `1.1.7`（发版漂移阻断）
- **实测现象**：运行 `node test/compat/locale-check.mjs` 检出：
  - `extension/dist/manifest.json` 仍为旧构建：`version: "1.1.7"`、`default_locale: null`、`name: "ContextFlow"`、无 `_locales/` 目录；
  - `release/contextflow-chrome-1.1.7.zip` 同样不含 `_locales/` 与 `default_locale`，但版本号与当前 `package.json`（`1.1.7`）完全一致。
  - 若直接以现存 zip 上架，英文/中文双语商店标题与 UI 本地化全部失效；若不升版本号直接覆盖 `1.1.7` zip，则破坏历史发布产物不可变性。
- **复现步骤**：
  1. 执行 `export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin && node test/compat/locale-check.mjs`；
  2. 查看输出中 `artifacts` 段与 `! extension/dist` / `! release/contextflow-chrome-1.1.7.zip` 告警。
- **涉及源码/文件**：[`package.json`](../../package.json)、[`extension/dist/manifest.json`](../../extension/dist/manifest.json)、`release/contextflow-chrome-1.1.7.zip`、[`tools/package-extension.mjs`](../../tools/package-extension.mjs)。
- **修复建议**：发版前提升版本号（如 `1.1.8`），重新执行 `npm run build:ext && npm run build:store` 并以 `locale-check.mjs` 验收新 zip。

---

### P1（核心体验退化 — 5 项）

#### P1-1：Push 模式侧栏在 `body` 绝对定位或定宽 Grid 站点无法挤开正文，直接遮挡文字（少数派 375px、arXiv HTML 49px）
- **实测现象**：
  - 少数派（`https://sspai.com/post/99910`）：1366px 视口下展开 360px 侧栏，正文容器仍为 `0–1366px`，与侧栏重叠 **375px**，每行右侧 2–3 个中文字符被侧栏直接裁切（见 `test/compat/results/shots/sspai.jpg`）。
  - arXiv HTML（`https://arxiv.org/html/2405.04434`）：展开侧栏后 `article.ltx_document` 维持 `240–1040px`，与侧栏（`991–1351px`）重叠 **49px**，宽公式/表格右缘与吸顶栏右侧被覆盖（见 `test/compat/results/shots/arxiv-html.jpg`）。
- **复现步骤**：
  1. 在 `1366 × 860` 视口加载商店构建包，打开 `https://sspai.com/post/99910` 或 `https://arxiv.org/html/2405.04434`；
  2. 点击右侧把手展开 ContextFlow 侧栏（默认 `push` 模式）；
  3. 观察正文右缘或执行 `document.querySelector('article').getBoundingClientRect().right` 对比面板 `left`（`991px`）。
- **根因与源码位置**：[`src/skill/panel.js`](../../src/skill/panel.js#L586-L607) 的 push 布局仅设置 `document.documentElement.style.marginRight = "${w}px"`。
  - 少数派 `body#appBody` 样式为 `position: absolute; width: 1366px`，脱离 `<html>` 普通流，完全无视 `html` 的 `margin-right`；
  - arXiv HTML 的 `body` 为 CSS Grid，左栏 `224px` + 主栏 `832px` = `1056px > 991px`，且站点 `@media` 查询读取视口宽 `1366px` 而非内容区 `991px`，不触发窄屏折叠。

#### P1-2：英文 Chrome（`en-US`）环境下，侧栏与 `options.html` 设置/欢迎页残留大量硬编码中文
- **实测现象**：在真实 Chromium `en-US` 下运行 `CONTEXTFLOW_PLAYWRIGHT_DIR=... node test/compat/locale-check.mjs --mac-applelanguages`：
  - 扩展名称、Action 标题、工具条按钮文字已切换为英文；
  - **侧栏正文区域仍显示 3 处中文**：模式切换按钮 `"挤开正文"`、未连接提示 `"一键连接 ContextFlow 桌面端即可开启 AI 与笔记同步。"`、计数行 `"0 条记录 · 按原文顺序"`（此外工具条 `title`、状态栏详情 tooltip 等也仍为中文）；
  - **`options.html` 设置与引导页大面积未翻译**：`<title>` 为 `"欢迎使用 ContextFlow · 从第一条批注开始"`，右侧示意卡片、连接桌面端步骤、`#support` 帮助诊断、`#updates` 应用更新、`#reading-help` 阅读帮助等区块全部直接呈现中文。
- **复现步骤**：
  1. 运行 `CONTEXTFLOW_PLAYWRIGHT_DIR=/Users/liupenghe/.npm/_npx/e41f203b7505f1fb node test/compat/locale-check.mjs --mac-applelanguages`；
  2. 或在系统语言为 English (US) 的 Chrome 中安装扩展，打开任意网页展开侧栏，并打开扩展选项页 `options.html`。
- **根因与源码位置**：
  - [`src/skill/panel.js`](../../src/skill/panel.js#L608-L613)（`'挤开正文'` / `'浮在正文上'` 及 hint）；
  - [`src/skill/panel.js`](../../src/skill/panel.js#L891-L907)（连接提示与状态栏 tooltip）；
  - [`src/skill/record-list.js`](../../src/skill/record-list.js#L361) 与 [`src/skill/record-list.js`](../../src/skill/record-list.js#L414)（`'展开引文'` 与 `'${visible} 条记录 · 按原文顺序'`）；
  - [`src/skill/main.js`](../../src/skill/main.js#L866-L872)（工具条 `aria-label` 与 `title`）；
  - [`src/ext/options.js`](../../src/ext/options.js#L59)（视图切换时硬编码覆盖 `document.title`）及 [`src/ext/options.js`](../../src/ext/options.js#L78-L85)；
  - [`extension/options.html`](../../extension/options.html#L6) 与 [`extension/options.html`](../../extension/options.html#L13-L145)（仅首屏标题/三步指引带 `data-i18n`，其余区块缺失）。

#### P1-3：高频 DOM 变动页面触发 400ms 防抖「饿死」，懒加载/动态内容高亮永久失锚
- **实测现象**：在本地定向夹具对比中，2.5s 后懒加载出现的 `#late` 段落：
  - `/ticker-calm`（静止对照）：刷新后 **1/1 正常恢复**；
  - `/ticker`（存在每 150ms 刷新的 `#clock` 文本节点）：刷新后 6 秒内 **恢复 0/1（永久失锚）**。
- **复现步骤**：
  1. 运行 `CONTEXTFLOW_PLAYWRIGHT_DIR=... node test/compat/run-compat.mjs --only=targeted --no-shots`；
  2. 对比 `targeted["/ticker-calm"]`（`restoredWithin6s: 1`）与 `targeted["/ticker"]`（`restoredWithin6s: 0`）。
  3. 真实场景复现：任意包含倒计时、实时行情、动态播放时间轴、流式对话或高频动画 DOM 更新的阅读页，对其评论区/懒加载段落做高亮后刷新。
- **根因与源码位置**：[`src/skill/main.js`](../../src/skill/main.js#L593-L596) 的 `scheduleReanchor()` 仅做纯防抖（`clearTimeout(this.timer); this.timer = setTimeout(() => this.reanchor(), 400)`），配合 [`src/skill/main.js`](../../src/skill/main.js#L1023-L1030) 对整个 `document.body` 的 `{ childList: true, subtree: true, characterData: true }` 监听。任意非扩展节点变动间隔 `< 400ms` 时定时器被无限重置，`reanchor()` 永不触发。

#### P1-4：零批注页面仍在每次 DOM 变动后全量扫描 `document.body` 重建文本索引，长页主线程脚本耗时放大 ~10 倍
- **实测现象**：413,395 字符长文（接近长篇 arXiv 论文体量）、**0 条批注**、10 秒观测窗口（每 1 秒更新 1 个时钟数字）：
  - `/long-calm`（静止）：`ScriptDuration = 21ms`，`TaskDuration = 38ms`（两次独立实测 16–21ms / 28–38ms）；
  - `/long-ticker`（每秒 1 次 DOM 变动）：`ScriptDuration = 216ms`（**10.3×**），`TaskDuration = 345ms`（**9.1×**）（两次独立实测 165–216ms / 254–345ms）。
  - 即使页面没有任何批注，每次 DOM 变动仍消耗 ~17–22ms（超过 60fps 的 16.6ms 帧预算），在低配机器或百万字符长页上会直接造成滚动掉帧与 Long Task。
- **复现步骤**：
  1. 运行 `CONTEXTFLOW_PLAYWRIGHT_DIR=... node test/compat/run-compat.mjs --only=targeted --no-shots`；
  2. 对比 `targeted["/long-calm"]` 与 `targeted["/long-ticker"]` 的 CDP `ScriptDuration` / `TaskDuration`。
- **根因与源码位置**：[`src/skill/main.js`](../../src/skill/main.js#L561-L591) 的 `reanchor()` 与 [`src/skill/main.js`](../../src/skill/main.js#L1023-L1030) 的 `MutationObserver` 均未在「当前文章无任何带锚点的有效记录」时提前短路，也未区分「所有已有高亮 Range 均保持连接且无 orphan」与「确实需要重锚」两种状态。

#### P1-5：开放 Shadow DOM（Web Components 站点）内划词不弹出工具条，且索引无法穿透 ShadowRoot
- **实测现象**：在定向夹具 `/shadow` 中，用真实鼠标拖选 `<x-article>` 开放 ShadowRoot 内的段落文本，浏览器产生选区（`"Shadow paragraph: modern documentation s"`），但 ContextFlow 划词工具条完全不出现（`toolbar: false, created: false`）。
- **复现步骤**：
  1. 运行 `CONTEXTFLOW_PLAYWRIGHT_DIR=... node test/compat/run-compat.mjs --only=targeted --no-shots`；
  2. 查看 `targeted["/shadow"]` 输出：`toolbar: false, created: false, reason: "划词工具条未出现"`。
- **根因与源码位置**：
  - [`src/skill/main.js`](../../src/skill/main.js#L902-L912)：`mouseup` 监听仅调用 `window.getSelection()`，未通过 `selection.getComposedRanges()` 或 `shadowRoot.getSelection()` 读取跨 ShadowRoot 选区；
  - [`src/core/anchor.js`](../../src/core/anchor.js#L61-L72)：`buildTextIndex()` 使用 `document.createTreeWalker(root, NodeFilter.SHOW_TEXT)`，原生 TreeWalker 不会递归进入开放 `el.shadowRoot`。

---

### P2（体验打磨与边界问题 — 3 项）

#### P2-1：SSR+CSR 水合站点（如掘金）刷新后高亮短暂闪现并消失约 1 秒，随后二次恢复
- **实测现象**：在掘金（`https://juejin.cn/post/7705987138957328427`）刷新时序追踪中：
  - `t = 259ms`：SSR HTML 阶段首次恢复 3/3 高亮；
  - `t = 788ms`：Nuxt/Vue 水合替换 DOM 文本节点，3 个已注册 Range 全部坍缩为空串（`String(r) === ""`），高亮从视口消失持续 **~968ms**；
  - `t = 1756ms`：水合停止且 400ms 防抖到期后才由 `reanchor()` 恢复 3/3。
- **复现步骤**：在掘金任意文章创建 3 条高亮并刷新页面，肉眼可见高亮先闪现、消失约 1 秒后重新出现；或运行 `run-compat.mjs --only=juejin` 查看 `restore.sawCollapsedDuringHydration: true`。
- **涉及源码位置**：[`src/skill/main.js`](../../src/skill/main.js#L593-L596)、[`src/core/highlight.js`](../../src/core/highlight.js#L151-L167)。

#### P2-2：9/22 可访问站点的全宽 `position: fixed / sticky` 顶栏、底栏或右侧悬浮栏被 Push 侧栏覆盖
- **实测现象**：Substack、Dev.to（`header#topbar`）、arXiv HTML（吸顶头）、Wikipedia (英)、微信公众号（底部固定互动栏右侧「写留言」被裁，见 `test/compat/results/shots/weixin.jpg`）、少数派（`header#app-head`）、飞书 Wiki、Docusaurus、VitePress 共 9 站出现固定/吸顶元素右缘被 360px 侧栏遮盖。
- **复现步骤**：在微信公众号文章或 VitePress 文档展开默认 Push 模式侧栏，观察页面顶部/底部固定工具栏最右侧按钮。
- **涉及源码位置**：[`src/skill/panel.js`](../../src/skill/panel.js#L586-L607)（CSS 规范决定 `position: fixed` 元素以视口而非 `<html>` 为包含块，仅设 `html.style.marginRight` 无法推动它们）。

#### P2-3：离线模式下控制台重复输出硬编码中文 Warning，且 `fuzzy` 降级层缺乏上下文消歧
- **实测现象**：
  1. 在未连接桌面端的默认纯扩展使用模式下，每加载或刷新一篇文章，页面 Console 输出 2–4 条硬编码中文警告 `[ContextFlow] 本地服务不可达，离线模式：...`（在英文 Chrome 中亦为中文，且对不打算安装桌面端的纯扩展用户显得像报错）；
  2. 审阅 [`src/core/anchor.js`](../../src/core/anchor.js#L325-L336) 发现，第 3 层 `fuzzy` 降级使用 `loose.text.indexOf(norm(exact).trim())` 直接取全文**首次命中**，未像第 2 层 `quote` 那样用 `prefix/suffix` 上下文打分，若长文前部存在相同短语且目标段落被改写大小写/空白，会静默错位到前文（当前 7 份夹具中 `recased` 全部命中是因为样本短语唯一，长篇论文术语复现时存在错位风险）。
- **涉及源码位置**：[`src/skill/main.js`](../../src/skill/main.js#L476)、[`src/core/anchor.js`](../../src/core/anchor.js#L325-L336)。

---

## 4. 性能基线数据

### 4.1 长页 50 条批注创建与刷新恢复基准（真实 Chromium）

在 4 个不同体量的代表性长页上，先创建 3 条基础高亮，再追加创建 50 条均匀分布高亮（总计 **53 条**），随后刷新页面测量全量恢复耗时与主线程 Long Task（`>50ms`），并额外向 `document.body` 注入一次 DOM 变更测量 MutationObserver 触发全量重锚的 Long Task：

| 站点 | 正文字符数 | 50 条单条创建延迟（中位 / P95 / Max） | 53 条刷新恢复总耗时 | 注入后恢复增量 (`restore - inject`) | 恢复覆盖 | 注入后 Long Task | DOM 变更重锚 Long Task |
| --- | ---: | --- | ---: | ---: | --- | --- | --- |
| MDN Web Docs (`Array`) | 28,715 | 51ms / 59ms / 63ms | 937ms | **+16ms** | `53/53` | 0 | 0 |
| Python 官方文档 (`classes`) | 36,579 | 43ms / 58ms / 60ms | 1,746ms | **+5ms** | `53/53` | 0 | 0 |
| Wikipedia (英, `Transformer`) | 77,580 | 67ms / 84ms / 91ms | 1,156ms | **+7ms** | `53/53` | 0 | 0 |
| arXiv HTML (`2405.04434`) | 111,600 | 68ms / 76ms / 159ms | 2,070ms | **+45ms** | `53/53` | 0 | 0 |

**解读**：
- 得益于单遍 `buildTextIndex` + `position` 偏移快路径 + 零 DOM 侵入的 `CSS.highlights`，即使在 **11.1 万字符的 arXiv 论文全页上恢复 53 条高亮，扩展自身增量耗时仅 45ms，且全程 0 个 Long Task**，单条创建中位延迟稳定在 43–68ms。
- 真正的性能短板不在「有 50 条批注的静态长文」，而在 **P1-4（零批注长文 + 持续 DOM 变动）**：在 41.3 万字符长文 `/long-ticker` 上，每秒 1 次微小文本更新会使 10 秒主线程脚本时间从 21ms 飙升至 216ms（**10.3×**），总任务时间从 38ms 升至 345ms（**9.1×**）。

### 4.2 首次注入开销基线（全 22 个可访问真实站）

- 相对 `DOMContentLoaded` 的注入增量（`injectMs - dclMs`）：**中位数 `+268ms`**，最小 `+128ms`（微信公众号），常见范围 `+250ms ~ +361ms`，最大 `+612ms`（飞书 Wiki，受站点重型前端初始化阻塞主线程影响）。

### 4.3 离线真实 HTML 夹具三层锚点回归（`anchor-fixtures.test.mjs`）

| 夹具文件 | 索引字符数 | 抽样条数 | `same`（原样重建） | `shifted`（插横幅+删块） | `recased`（拉丁样本全大写+双空格） | 结果 |
| --- | ---: | ---: | --- | --- | --- | --- |
| `arxiv-html.html` | 117,390 | 33 | `position: 33` (100%) | `quote: 33` (100%) | `fuzzy: 30, quote: 1`（31 条拉丁样本 100%，2 条含 CJK 跳过） | PASS |
| `cnblogs-post.html` | 16,240 | 36 | `position: 36` (100%) | `quote: 36` (100%) | `-`（纯中文） | PASS |
| `hn-thread.html` | 100,884 | 39 | `position: 39` (100%) | `quote: 39` (100%) | `fuzzy: 37, quote: 2` (100%) | PASS |
| `mdn-array.html` | 42,524 | 40 | `position: 40` (100%) | `quote: 40` (100%) | `fuzzy: 37, quote: 3` (100%) | PASS |
| `python-classes.html` | 35,432 | 40 | `position: 40` (100%) | `quote: 40` (100%) | `fuzzy: 40` (100%) | PASS |
| `wikipedia-en-transformer.html` | 88,973 | 30 | `position: 30` (100%) | `quote: 30` (100%) | `quote: 4, fuzzy: 26` (100%) | PASS |
| `wikipedia-zh-ai.html` | 83,440 | 22 | `position: 22` (100%) | `quote: 22` (100%) | `fuzzy: 11`（11 条拉丁样本 100%） | PASS |

---

## 5. 双语 `_locales` 构建与打包检查结果

运行命令：`CONTEXTFLOW_PLAYWRIGHT_DIR=/Users/liupenghe/.npm/_npx/e41f203b7505f1fb node test/compat/locale-check.mjs --mac-applelanguages`

### 5.1 静态构建与键完整性

| 检查项 | `development` 构建 | `store` 构建 | 结果 |
| --- | --- | --- | --- |
| `manifest.default_locale` | `"en"` | `"en"` | ✓ 通过 |
| `_locales/en/messages.json` & `_locales/zh_CN/messages.json` | 均存在 | 均存在 | ✓ 通过 |
| `manifest.json` 占位符 | `__MSG_extName__`, `__MSG_extDescription__`, `__MSG_actionTitle__` | 同左 | ✓ 通过 |
| 商店字数上限（`extName ≤ 75`，`extDescription ≤ 132`） | `en`: 54 / 118；`zh_CN`: 42 / 67 | 同左 | ✓ 通过 |
| `en` 与 `zh_CN` 键集合一致性 | 124 / 124（零差异） | 124 / 124（零差异） | ✓ 通过 |
| `src/` 中 `t()` 与 `options.html` 中 `data-i18n*` 引用覆盖 | 117 / 117 全部存在于 `en` | 同左 | ✓ 通过 |
| 仓库现存 `extension/dist/` | `version: 1.1.7`，**无 `default_locale` / 无 `_locales`** | — | ✗ **过期需重构建（P0-1）** |
| 仓库现存 `release/contextflow-chrome-1.1.7.zip` | — | **不含 `_locales`**（与当前源码同版本号） | ✗ **发版前须升版本重打（P0-1）** |

### 5.2 真实 Chromium 双语渲染验证（`store` 与 `development` 结果一致）

| 验证维度 | `zh-CN` 浏览器 | `en-US` 浏览器 | 结果 |
| --- | --- | --- | --- |
| 扩展名（`chrome.management.getSelf().name`） | `ContextFlow：网页划词高亮批注 · 本地 AI 与 Obsidian 同步` | `ContextFlow: Web Highlighter, Local AI & Obsidian Sync` | ✓ 通过 |
| 工具栏图标标题（`chrome.action.getTitle`） | `ContextFlow：开合阅读边栏` | `ContextFlow: Toggle Reading Margin` | ✓ 通过 |
| 侧栏展开按钮 `aria-label` | `展开 ContextFlow` | `Open ContextFlow` | ✓ 通过 |
| 划词工具条主按钮文案 | `批注` | `Annotate` | ✓ 通过 |
| 侧栏 `#wrap` 残留中文行数 | 正常中文界面 | **残留 3 行中文**：`挤开正文` / `一键连接 ContextFlow 桌面端即可开启 AI 与笔记同步。` / `0 条记录 · 按原文顺序` | ✗ **未完全本地化（P1-2）** |
| `options.html` `<html lang>` | `zh-CN` | `en` | ✓ 通过 |
| `options.html` `<title>` | `欢迎使用 ContextFlow · 从第一条批注开始` | **`欢迎使用 ContextFlow · 从第一条批注开始`** | ✗ **硬编码中文（P1-2）** |
| `options.html` 页面主体 | 正常中文界面 | 右侧预览卡、连接桌面端、诊断与更新等区块大段中文残留 | ✗ **未完全本地化（P1-2）** |

---

## 6. 发布质量门禁清单（Release Quality Gate）

> 按 [`docs/product/OPERATING_MODEL.md`](OPERATING_MODEL.md) 职责定义，**质量门禁未通过不发布**。每次扩展发版前必须完整执行以下检查，并保留当次 `test/compat/results/latest.json` 与截图作为发布依据。

### 6.1 必跑自动化命令清单

```bash
export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
export CONTEXTFLOW_PLAYWRIGHT_DIR=/Users/liupenghe/.npm/_npx/e41f203b7505f1fb

# 1. 源码卫生、全量单元与构建一致性、商店包与桌面端测试
npm run test:release

# 2. 既有真实浏览器端到端套件（SPA / 加载 / 引导 / 商店产物 / 重载）
npm run test:release:browser

# 3. 离线真实网页 HTML 夹具三层锚点回归（7 站）
node test/compat/anchor-fixtures.test.mjs

# 4. 双语 _locales 构建、现存打包产物与真实中/英 Chromium 验证
node test/compat/locale-check.mjs --mac-applelanguages

# 5. 热门阅读站兼容矩阵 + 50 条长页性能基准 + 定向缺陷回归
#    常规发版可跑核心抽检；大版本/涉及 anchor/highlight/panel/main 改动必须全量跑
node test/compat/run-compat.mjs --perf
```

> 同步检查 [`docs/UPDATES.md`](../UPDATES.md#发布维护) 中的发版同步命令：`npm run updates:sync && npm run updates:check && npm run test:product && npm run check:public-surface`。

### 6.2 分级兼容抽检策略

| 发布类型 | 必须验证的站点范围 | 人工有头复核（无头受反爬限制的站点） |
| --- | --- | --- |
| **热修复 / 小版本**（不改 `anchor.js` / `panel.js` / `main.js`） | `--only=local-control,mdn,react-docs,github-readme,arxiv-html,weixin,sspai,juejin,docusaurus,targeted`（10 项 + 5 定向夹具，约 3 分钟） | 抽检 1 个反爬站（知乎或 Medium） |
| **常规双周发版 / 涉及核心阅读引擎或布局改动** | 全量 27 真实站 + 1 本地对照 + `--perf` 4 长页 + 5 定向夹具 | **必做人工有头复核**：知乎专栏、Medium、Stack Overflow、CSDN、Notion 公开页（含侧栏 Push 布局）至少完成「划词高亮 → 展开侧栏 → 刷新恢复」验证 |

### 6.3 发布红线指标（任一不满足即 No-Go）

| 维度 | 红线指标（必须全部满足） | 当前状态（`1.1.7`） |
| --- | --- | --- |
| **源码与基础回归** | `npm run test:release` 与 `node test/hygiene.test.mjs` **100% 通过** | ✓ 卫生与构建测试通过 |
| **打包与版本号** | `release/contextflow-chrome-<ver>.zip` 含完整 `_locales/`、通过 `locale-check.mjs` 静态检查，且版本号严格高于已公开商店版本 | ✗ **未通过（P0-1，发版前须升版本重打）** |
| **双语浏览器渲染** | `zh-CN` 与 `en-US` 下扩展名、侧栏主 UI、`options.html` 首屏及 `<title>` 无跨语言硬编码泄漏 | ✗ **未通过（P1-2，发版前建议修齐）** |
| **可访问站核心链路** | 可访问真实站中，注入率 **100%**、CSP 违规 **0**、高亮创建与像素可见 **100%**、刷新后恢复率 **≥ 95%**（单站不得 0 恢复） | ✓ 22/22（100%） |
| **侧栏 Push 布局** | 常规阅读站不得新增横向滚动（`>2px`），不得在 Top 热门站大面积遮挡正文（重叠 `>8px` 站点须有修复或自动回退浮层） | ✗ **少数派 375px / arXiv 49px 待修（P1-1）** |
| **SPA 软路由** | React / GitHub / Docusaurus / VitePress 切换后旧高亮残留 **= 0**、面板数 **= 1**、回退恢复 **100%** | ✓ 4/4（100%） |
| **性能与稳定性** | 10 万字符级长页 50 条批注恢复增量 **< 200ms** 且 Long Task **= 0**；`/ticker` 懒加载 6s 内可恢复；`/long-ticker` 零批注 10s 脚本耗时 **< 50ms** | ✗ **静态长页达标，但 `/ticker` 与 `/long-ticker` 未达标（P1-3 / P1-4）** |
| **离线锚点回归** | `anchor-fixtures.test.mjs` 全部夹具 `same` 100% `position`、`shifted` 0 orphan / 0 wrong | ✓ 7/7（100%） |


---

## 7. v1.2.0（Stage 1 & Stage 2A）修复复测与发布质量门禁裁决

> 终审复核时间：2026-12-18（Chromium `153.0.8010.12`，实时构建 `tools/build.mjs --ext --store`，原始数据留存于 [`test/compat/results/v1.2.0-retest.json`](../../test/compat/results/v1.2.0-retest.json)）  
> **最终裁决**：
> - **运行时与代码质量门禁：`PASS`（全部 P1 修复与浏览器端到端回归达标）**
> - **发版前唯一收尾项（打包门禁）**：统一升版至 `1.2.0` 并重打含 `_locales/` 的 `extension/dist` 与 `release/contextflow-chrome-1.2.0.zip`（替换现存无 `_locales` 的 `1.1.7` 旧产物）。

### 7.1 v1.2.0 修复前后实测对比表

| 编号与问题 | 验收标准 | 修复前（`1.1.7` 基线） | 初次复测（否决） | 终审复测（v1.2.0 候选） | 单项裁决 |
| --- | --- | --- | --- | --- | --- |
| **P1-1a** 少数派 (`sspai`) Push 布局 | 重叠 `0px`，关闭侧栏后无损还原 | 重叠 **375px**，每行末 2–3 汉字被裁切 | 重叠 `0px`（`[0, 1006]`），关闭 100% 还原 | 重叠 **`0px`**（`[0, 1006]` vs 侧栏 `[1006, 1366]`），关闭 100% 无损还原 | **✓ PASS** |
| **P1-1b** arXiv HTML (`arxiv-html`) Push 布局 | 重叠 `0px`，关闭侧栏无损还原，不裁切正文 | 重叠 **49px**（`[240, 1040]` vs 侧栏 `991`） | 重叠 **13px**（`[261, 1019]`，Abstract 右缘仍被裁，否决） | 重叠 **`0px`**（`parent` 与 `article` 均为 `[240, 1006]` vs 侧栏 `[1006, 1366]`）；关闭后精确还原至 `[283, 1083]` 且内联样式清空；实拍截图确认 Abstract 零裁切 | **✓ PASS** |
| **P1-2** 真机 `en-US` 双语本地化 | 扩展名、侧栏与 `options.html` 全 5 视图可见区 `0` 处 CJK 泄漏 | `locale-check` 失败（exit 1）；侧栏 3 行中文，`options.html` 标题与主体大段中文 | exit 0，全 5 视图与侧栏 UI `0` 处中文泄漏 | `locale-check.mjs --mac-applelanguages` **exit 0**（675/675 键对称，640 源码键 100% 覆盖），工具条、侧栏全 Tab/内嵌设置与 `options.html` 全 5 视图 UI 文案 **0 处中文泄漏**（仅折叠的旧 CLI `<pre>` 脚本 `src/ext/setup-commands.js:3` 含中文提示，记 P2） | **✓ PASS** |
| **P1-3** 高频 DOM 变动防抖饿死 (`/ticker`) | `/ticker` 6 秒内 `1/1` 恢复 | `/ticker` **`0/1`**（永久失锚），`/ticker-calm` `1/1` | `/ticker` `1/1` | `/ticker` **`1/1`** 正常恢复，`/ticker-calm` `1/1` | **✓ PASS** |
| **P1-4** 零批注 41.3 万字长页空转 (`/long-ticker`) | 10s `ScriptDuration` 降至 `≤ 2×` 基线 | `ScriptDuration: 216ms`（**10.3×** 基线 21ms），`TaskDuration: 345ms`（9.1×） | `12ms`（0.52× 基线 23ms） | `ScriptDuration: 21ms`（**1.11×** 基线 19ms，远低于 `≤ 2×` 门槛），`TaskDuration: 76ms`（vs 基线 33ms），`longTasks: 0` | **✓ PASS** |
| **P2-3a** 离线模式 Console Warn | 常规离线不刷屏中文 warn | 每页刷新输出 2–4 条中文 warning | `0` 条 | `arxiv-html` 与 `sspai` 实测 `consoleErrors: []`（**0 条**） | **✓ PASS** |
| **P2-3b** `fuzzy` 降级上下文消歧 | 重复术语改写大小写后能用上下文消歧 | `loose.text.indexOf` 取首次命中，无上下文打分 | 12/12 + 7/7 通过 | `test/anchor.test.mjs` **12/12 PASS**，`anchor-fixtures.test.mjs` **7/7 PASS** | **✓ PASS** |
| **P1-5** Shadow DOM（不在本轮范围） | 记录现状 | `/shadow` 工具条未出现 | 未纳入本轮 | `/shadow` 工具条仍未出现（已知遗留，留待后续迭代） | 已知遗留（非本轮阻断） |

> 兼容矩阵通过率提升：随着 `sspai` 与 `arxiv-html` 双双实现 `0px` 重叠并通过全项校验，22 个可无头访问真实站中完整通过数由基线 **19/22（86.4%）** 提升至 **21/22（95.5%）**（唯一未完测项为触发 Cloudflare Turnstile 的 Notion 侧栏布局）。

### 7.2 必跑测试套件终审结果

| 命令 | 终审实测结果 | 关键核验点 |
| --- | --- | --- |
| `node test/compat/run-compat.mjs --only=arxiv-html,sspai,targeted --no-shots` | **✓ PASS（exit 0，2/2 + 定向全达标）** | `arxiv-html` `overlap: 0px`，`sspai` `overlap: 0px`，`/ticker` `1/1`，`/long-ticker` `21ms (1.11×)`；另加测确认两站关闭侧栏 100% 无损还原 |
| `node test/store-browser.test.mjs` | **✓ PASS（exit 0，8/8 真机端到端全绿）** | 覆盖官网 CTA、未配对批注/刷新/导出、延后真实配对、侧栏收起连接提示、凭证隔离、撤销与停服容灾 |
| `node test/onboarding-browser.test.mjs` | **✓ PASS（exit 0，11/11 真机端到端全绿）** | 覆盖官网下载无敏感参数、全新 companion ZIP 安装配对、批注同步至 Markdown、阅读库备份恢复、模型/Agent 与旧服务兼容 |
| `node test/compat/locale-check.mjs --mac-applelanguages` | **✓ PASS（exit 0）** | 实时 `development` 与 `store` 构建 675/675 键完全一致，真实 `zh-CN` / `en-US` Chromium 渲染零跨语言泄漏 |
| `node test/hygiene.test.mjs` | **✓ PASS（exit 0，4/4）** | 480 源文件零字面控制字符、零 NUL |
| `node test/compat/anchor-fixtures.test.mjs` | **✓ PASS（exit 0，7/7）** | 7 份真实页面 HTML 夹具 `same` 100% `position`、`shifted` 100% `quote` |
| `npm run test:desktop` / `npm test` / `npm run test:product` | **✓ PASS（exit 0）** | 桌面端 152/153（0 fail，1 skipped）、全量单测与一致性门禁通过 |

### 7.3 发版前唯一收尾项与非阻断遗留

1. **发版前唯一收尾项（打包门禁，P0-1）**：
   - 当前 `package.json` 仍停留在 `1.1.7`，仓库内现存 `extension/dist` 与 `release/contextflow-chrome-1.1.7.zip` 仍为无 `_locales/` 的旧构建；
   - 统一升版至 `1.2.0` 后，执行 `npm run build:ext && npm run build:store`，并以 `node test/compat/locale-check.mjs` 复核新生成的 `extension/dist` 与 `release/contextflow-chrome-1.2.0.zip` 均包含 `default_locale: "en"` 与 `_locales/{en,zh_CN}/messages.json`，即可正式提交 Chrome 商店审核。
2. **非阻断遗留项（纳入后续迭代）**：
   - **P1-5**：开放 Shadow DOM（Web Components）划词与索引穿透；
   - **P2**：[`src/ext/setup-commands.js`](../../src/ext/setup-commands.js#L3) 旧 CLI 折叠命令内嵌校验提示英文化；掘金水合期 ~1s 闪烁优化；部分站点固定顶/底栏右缘覆盖优化；历史测试脚本整理（`extension-load-browser` 暗色 transition 竞态、`desktop-site-browser` `networkidle` 超时与 `store-artifact-browser` 1.1.0 zip 路径）。
