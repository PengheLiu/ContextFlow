<div align="center">

<img src="./assets/mark.svg" alt="" width="64" height="64">

<h1>ContextFlow 笺流</h1>

<h3>在网页原文旁，带着你的笔记和本地 AI 一起读。</h3>

<p>面向本地知识库与本地 Agent 用户的浏览器深度阅读工作台。不是“又一个网页剪藏插件”，而是与各类网页剪藏工具共存互补：装上扩展即可零侵入原位批注与导出 Markdown；按需连接桌面端即可调用本机 Claude Code、Codex 等 8 款 Agent 检索历史笔记与域外资料，并将同一篇文章的批注持续增量同步到 <strong>Obsidian、思源笔记（Kernel API）或本地 Markdown 目录</strong>。</p>

<p>
  <a href="https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm"><strong>从 Chrome 商店安装 · 免费</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/try.html"><strong>免安装在线试玩</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/#promo-video"><strong>观看演示 (1:41)</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/">产品官网</a>
  · <a href="https://pengheliu.github.io/ContextFlow/download.html">桌面端下载</a>
  · <a href="./README.en.md">English</a>
</p>

<p><sub>开源免费 · 本地优先 · 与网页剪藏共存互补 · 8 款本地 Agent · 持续增量同步 Obsidian / 思源笔记 / Markdown</sub></p>

</div>

> **两层体验，按需开启。** 装上 Chrome 扩展即可原位批注、检索阅读库与导出 Markdown（零配置）；需要调用本机 Agent 对照历史笔记或持续同步 **Obsidian、思源笔记与本地 Markdown** 时，再按需连接桌面端，无需折腾终端。

## 产品演示

<a href="https://pengheliu.github.io/ContextFlow/#promo-video">
  <img src="./assets/promo/readme-video-cover.jpg" alt="ContextFlow 笺流 v1.2 产品宣传片（1:41）：在网页原文旁原位批注、一键「对照我的笔记」、8 款本地 Agent，以及持续增量同步 Obsidian、思源笔记与本地 Markdown" width="100%">
</a>

<p align="center">
  <a href="https://pengheliu.github.io/ContextFlow/#promo-video"><strong>▶ 前往官网观看完整演示（1:41 · 真人语音讲解 + 字幕）</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/assets/promo.mp4">直接播放 MP4 原片</a>
</p>

<p align="center"><sub>完整演示 ContextFlow 笺流 v1.2：与网页剪藏共存互补定位、免账号原位批注、一键「对照我的笔记」、Claude Code / Codex / Antigravity / DeepSeek Harness / OpenCode / Kimi Code / ZCode / Pi 八款本地 Agent，以及同一文章持续增量同步 Obsidian / 思源笔记 / 本地 Markdown 与离线阅读库回跳。</sub></p>

---

## 为什么是 ContextFlow 笺流？

### 1. 与网页剪藏共存互补的原位阅读工作台
- **零 DOM 侵入高亮**：基于 CSS Custom Highlight API 渲染，不破坏任何网页或 React / Vue 排版。
- **按需连线与清晰记录卡片**：常态零干扰；悬停或双向跳转瞬间以柔和细虚线相连原文锚点与侧栏卡片，滚出视口自动切换为方向胶囊（`↑ 原文在上方` / `↓ 原文在下方`）。
- **悬停查看与原地换色**：收起侧栏也能在正文上悬停速览想法、四色即点即换、一键发起 AI 追问。
- **边缘批注标尺与键盘巡览**：正文右缘按文档比例展示标注分布，支持 `Alt+[` / `Alt+]` 快速在想法间跳转。

<img src="./assets/readme/inline-annotation.png" alt="真实操作界面：零侵入原文高亮、空间虚线指引、边缘批注标尺与右侧阅读记录" width="100%">

<p align="center"><sub>真实阅读界面：原文高亮、按需空间虚线指引、边缘批注标尺与侧栏同步。</sub></p>

### 2. 把本地知识库与本机 Agent 搬到网页正文旁边（连桌面端解锁）
- **不只围绕当前这一页作答**：普通网页 AI 侧栏把思考困在当前单页；连接桌面端后，ContextFlow 笺流直接调用本机 Agent 的联网搜索与文件检索能力，把当前文章、域外资料与你授权的本地笔记摆在同一张桌面上交叉对照。[了解产品理念 →](./docs/PRODUCT.md)
- **8 款本地 Agent 全量实测适配**：一键启用本机已发现的 **Codex、Claude Code、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi**，或接入主流 API 与本地 **Ollama / LM Studio**。
- **就地流式解释、翻译与追问**：AI 回答与你自己的图文补充留在同一条记录里，支持最多 5 个历史版本回看。

### 3. 持续增量写回同一份本地笔记
- **跨文章阅读库**：按原文、问题或笔记全文检索并高亮定位，离线可用、无需云端账号。
- **持续单文档同步与自由导出**：网页剪藏工具负责整篇存档，ContextFlow 笺流负责精读沉淀——装扩展即可复制 / 下载带来源的 Markdown；连接桌面端后原生同步到 **Obsidian（本地 `.md`）、思源笔记（自动探活本机 Kernel API 持续更新同一文档块）或本地 Markdown 目录**，同一篇文章多次补批注始终更新同一份文档。

<img src="./assets/readme/reading-library.png" alt="我的阅读库：跨文章检索、实时预览、Markdown 下载与完整备份" width="100%">

---

## 快速开始

### 基础阅读（仅需扩展，零配置）

1. **安装扩展**：在 [Chrome 应用商店](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm)点击「添加至 Chrome」。
2. **写下第一条批注**：打开任意文章或[练习页](https://pengheliu.github.io/ContextFlow/demo.html)，拖选一句正文点击「批注」或四色高亮。
3. **带走记录**：展开右侧栏点击底部「下载」，即可得到带原文、批注与来源的 Markdown。

### 开启 AI 与笔记同步（可选桌面端）

1. 前往[官网下载页](https://pengheliu.github.io/ContextFlow/download.html)下载对应系统的 **桌面端 v1.2.0**（支持 **macOS Apple Silicon / Intel** 与 **Windows x64 / ARM64**，内置运行环境，无需 Node.js、Git 或终端）；macOS 开发者也可通过 [Homebrew Tap](https://github.com/PengheLiu/homebrew-tap) 安装：`brew tap pengheliu/tap && brew trust pengheliu/tap && brew install --cask pengheliu/tap/contextflow`。
2. 打开桌面端后，在扩展「连接与设置」点击「连接桌面端」，于桌面弹窗点击「允许连接」。
3. 一键启用本机发现的 Agent / 模型或 **Obsidian Vault / 思源笔记 / 本地 Markdown 目录**，回到网页即可流式追问与同步笔记。

| 能力 | 需要准备 |
| --- | --- |
| 高亮、原位批注、悬停换色、截图补充、Markdown 导出、阅读库 | 仅安装 Chrome 扩展 |
| 同步到 Obsidian / Markdown / 思源笔记 | 桌面端连接 + 笔记目录（无需配置 AI） |
| AI 速览、解释、追问 | 桌面端连接 + 自有 LLM 或本地 Agent |
| 划词翻译 | 桌面端连接 + LLM 配置（翻译需配置 LLM） |
| 结合个人笔记回答问题 | 支持读取模式的本地 Agent + 独立授权笔记目录 |

<details>
<summary><strong>安装安全、版本要求与适用范围说明</strong></summary>

- **扩展版本要求**：桌面一键连接需要 **ContextFlow Chrome 扩展 1.1.0 或更高版本**。下载前请在扩展「连接与设置」确认有「连接桌面端」入口；商店可安装版本以实际页面为准。没有入口时，可先继续高亮、批注与 Markdown 导出，不要卸载扩展。
- **独立分发说明**：当前 macOS（ARM64 / Intel，macOS 13.5+）与 Windows（x64 / ARM64，Windows 10/11）安装包均未购买商业代码签名 / Apple 公证；SHA-256 仅校验文件完整性。若系统拦截，macOS 请按 [Apple 官方「仍要打开」指引](https://support.apple.com/zh-cn/102445)放行（切勿关闭 Gatekeeper），Windows SmartScreen 请点「更多信息 → 仍要运行」。
- **备份与边界**：浏览器阅读库支持单份上限 **32 MB** 的未加密 JSON 备份与补充恢复（不含密钥、配置或外部笔记）；卸载扩展会清除浏览器内记录，建议定期备份。完整能力边界见 [能力范围与已知限制](./docs/CAPABILITIES.md) 与 [桌面端验收范围](./docs/DESKTOP.md)。
- **高级命令行路径**：如需自行运行 CLI 服务（需 Node.js 22.13+），见 [完整使用指南](./docs/GETTING_STARTED.md#高级兼容路径命令行服务)。

</details>

---

## 场景指南与生态对比

- [Obsidian 网页高亮与 Web Clipper 对比](https://pengheliu.github.io/ContextFlow/obsidian-web-highlighter.html) · [Claude Code 联动 Obsidian 深度阅读](https://pengheliu.github.io/ContextFlow/claude-code-browser-reading-workflow.html) · [免账号纯本地网页高亮插件](https://pengheliu.github.io/ContextFlow/chrome-web-highlighter-no-account.html) · [思源笔记网页高亮与 Kernel API 同步](https://pengheliu.github.io/ContextFlow/siyuan-web-highlighter.html) · [Readwise / 五彩插件开源免费替代](https://pengheliu.github.io/ContextFlow/readwise-open-source-alternative.html) · [arXiv HTML 论文网页高亮与公式批注](https://pengheliu.github.io/ContextFlow/arxiv-html-paper-highlighter.html) · [本地 AI 与 Ollama / Claude Code 阅读工作台](https://pengheliu.github.io/ContextFlow/local-ai-ollama-web-reader.html)

---

## 数据与隐私原则

- **本地优先，无阅读云账号**：阅读记录保存在扩展私有存储与本机服务，不设集中云端账户，不加入广告或遥测。
- **权限显式分离**：笔记写入目录与 Agent 读取目录分别配置；新 Agent 默认采用 Safe 受限模式，模型费用与数据处理取决于你自行配置的服务。

[隐私政策](https://pengheliu.github.io/ContextFlow/privacy.html) · [反馈与排障](https://pengheliu.github.io/ContextFlow/feedback.html) · [完整使用指南](./docs/GETTING_STARTED.md) · [版本更新说明](./docs/UPDATES.md) · [架构与安全设计](./DESIGN.md) · [开发指南](./docs/DEVELOPMENT.md) · [发行记录](https://github.com/PengheLiu/ContextFlow/releases) · [MIT License](./LICENSE)

<sub>当前源码与 Chrome 应用商店公开版本均为 v1.2.1，桌面端独立安装包公开版本为 v1.2.0；可安装版本以各分发页面为准。</sub>
