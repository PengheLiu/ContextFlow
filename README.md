<div align="center">

<img src="./assets/mark.svg" alt="" width="64" height="64">

<h1>ContextFlow 笺流</h1>

<h3>别只收藏不看。划词批注，直接长进你的 Obsidian。</h3>

<p>开源免费、免账号的本地优先网页高亮与原位批注工作台。<strong>v2.0.0 现已支持免装桌面端直连</strong>：仅装浏览器扩展即可零侵入四色高亮、原位写批注与 KaTeX 公式、贴截图，直接绑定本地 <strong>Obsidian / Markdown 文件夹</strong>单文件增量同步与直连 <strong>思源笔记内核（Kernel API）</strong>，离线 <strong>Vault Radar</strong> 自动浮现相关旧笔记，并直连本机 <strong>Ollama / LM Studio</strong> 或自有模型 API；按需连接桌面端还可解锁本机 Claude Code / Codex 等 8 款 CLI Agent。</p>

<p>
  <a href="https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm"><strong>Chrome 商店安装 · 免费</strong></a>
  · <a href="https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb"><strong>Edge 商店直装（国内免梯子）</strong></a>
  · <a href="https://community.obsidian.md/plugins/contextflow-reading"><strong>Obsidian 官方社区插件</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/try.html">免安装在线试玩</a>
  · <a href="https://pengheliu.github.io/ContextFlow/">产品官网</a>
  · <a href="https://pengheliu.github.io/ContextFlow/download.html">桌面端下载</a>
  · <a href="./README.en.md">English</a>
</p>

<p><sub>MIT 开源免费 · 免账号零遥测 · 兼容 Chrome / Edge / Arc / Brave · Obsidian &amp; 思源笔记 · 8 款本地 Agent</sub></p>

</div>

> **3 秒看懂 v2.0.0 体验层次**：① **仅装扩展（免桌面端直连 · 已在 Chrome 商店公开发布 `v2.0.0`）**就能划词高亮、原位批注、直接绑定本地 Obsidian / Markdown 目录持续单文件同步、开启离线 **Vault Radar** 旧笔记共鸣、直连思源内核与本地 Ollama / 自有 AI，并搭配 [Obsidian 官方社区插件 `ContextFlow Reading`](https://community.obsidian.md/plugins/contextflow-reading) 闭环回看；② **按需连接桌面端**再解锁本机 Claude Code / Codex 等 8 款本地 CLI Agent。

## 产品演示

<a href="https://pengheliu.github.io/ContextFlow/#promo-video">
  <img src="./assets/promo/readme-video-cover.jpg" alt="ContextFlow 笺流 v1.2 产品演示（1:41）：网页划词批注直写 Obsidian、一键「对照我的笔记」、8 款本地 Agent 与思源笔记持续同步" width="100%">
</a>

<p align="center">
  <a href="https://pengheliu.github.io/ContextFlow/#promo-video"><strong>▶ 观看完整演示（1:41 · 真人语音讲解 + 字幕）</strong></a>
  · <a href="https://pengheliu.github.io/ContextFlow/assets/promo.mp4">直接播放 MP4</a>
  · <a href="https://pengheliu.github.io/ContextFlow/try.html">10 秒免安装在线试玩 →</a>
</p>

---

## 核心能力

### 1. 网页原文旁沉浸式精读（装扩展即用）
- **零 DOM 侵入四色高亮**：基于标准 CSS Custom Highlight API 渲染，不破坏 React / Vue 或 arXiv HTML 论文公式排版。
- **原位边栏批注 + 离线 KaTeX**：在原文旁写想法、贴截图或写数学公式；1px 细虚线按需相连原文与卡片，滚出视口自动变为方向提示。
- **悬停速览与键盘巡览**：收起侧栏也能悬停高亮看批注与一键换色；右缘批注标尺配合 `Alt+[` / `Alt+]` 快速跳转。
- **直接带走笔记**：一键 `obsidian://new` 发往 Obsidian、复制 / 下载带来源的 Markdown，或生成高清「笺流」阅读分享卡片 PNG。

<img src="./assets/readme/inline-annotation.png" alt="真实操作界面：零侵入原文高亮、空间虚线指引、边缘批注标尺与右侧阅读记录" width="100%">

### 2. 让本地 AI 带着你的历史笔记一起读（可选桌面端）
- **不只问当前这一页**：在原文旁调用本机已安装的 **Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi**（或主流 API / **Ollama / LM Studio**），一键「对照我的笔记」检索授权目录里的历史观点与域外资料。[了解产品理念 →](./docs/PRODUCT.md)
- **多轮追问与版本留存**：AI 流式回答与你自己的补充留在同一条记录里，支持最多 5 个历史回答版本。

### 3. 单文件持续增量同步 + 离线阅读库
- **持续更新同一份笔记**：同一篇文章隔周重读、补充批注，幂等写回同一份 **Obsidian / 本地 Markdown 文件**或 **思源笔记文档（Kernel API）**，告别重复剪藏副本。
- **跨文章离线阅读库**：按原文、问题或想法全文检索并回跳原页，支持单份上限 **32 MB** 的本地 JSON 完整备份与非破坏性恢复。

<img src="./assets/readme/reading-library.png" alt="我的阅读库：跨文章检索、实时预览、Markdown 下载与完整备份" width="100%">

---

## 快速开始

### 30 秒上手（仅需浏览器扩展）

1. **安装扩展**：前往 [Chrome 应用商店](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm) 或 [Microsoft Edge Add-ons 商店（国内免梯子直装）](https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb) 免费安装（兼容 Chrome、Edge、Arc、Brave、Tabbit）。Obsidian 用户还可在社区插件市场搜索安装配套官方插件 [ContextFlow Reading](https://community.obsidian.md/plugins/contextflow-reading)，在库内直接回看高亮与每日阅读闪回。
2. **划词写批注**：打开任意文章或 [互动练习页](https://pengheliu.github.io/ContextFlow/demo.html)，拖选正文点「批注」或选颜色高亮。
3. **带进 Obsidian / Markdown**：展开右侧栏点底部「Obsidian」或「下载」，立即获得带原文来源的结构化笔记。

### 按需开启本机 Agent 与持续同步（可选桌面端）

1. 在 [官网下载页](https://pengheliu.github.io/ContextFlow/download.html) 获取 **桌面端 v1.2.0**（macOS Apple Silicon / Intel & Windows x64 / ARM64，内置运行环境，免装 Node.js / Git）；macOS 开发者也可用 Homebrew 安装：`brew tap pengheliu/tap && brew trust pengheliu/tap && brew install --cask pengheliu/tap/contextflow`。
2. 打开桌面端，在扩展「连接与设置」点「连接桌面端」，在桌面弹窗确认「允许连接」。
3. 选择本机 Agent / 模型或 **Obsidian Vault / 思源笔记 / 本地 Markdown 目录**，回到网页即可对照旧笔记并持续同步。

| 能力 | 需要准备 |
| --- | --- |
| 高亮、原位批注、KaTeX 公式、截图、金句卡、`obsidian://new`、Markdown 导出、阅读库 | 仅安装浏览器扩展 |
| 单文件持续同步到 Obsidian / 本地 Markdown / 思源笔记 | 连接桌面端 + 笔记目录（无需配置 AI） |
| AI 速览、解释、追问与「对照我的笔记」 | 连接桌面端 + 自有 LLM 或本地 Agent（读旧库需单独授权只读目录） |
| 划词翻译 | 连接桌面端 + LLM 配置（翻译需配置 LLM） |

<details>
<summary><strong>安装安全、版本要求与适用范围说明</strong></summary>

- **扩展版本要求**：桌面一键连接需要 **ContextFlow Chrome 扩展 1.1.0 或更高版本**。下载前请在扩展「连接与设置」确认有「连接桌面端」入口；商店可安装版本以实际页面为准。没有入口时，可先继续高亮、批注与 Markdown 导出，不要卸载扩展。
- **独立分发说明**：当前 macOS（ARM64 / Intel，macOS 13.5+）与 Windows（x64 / ARM64，Windows 10/11）安装包均未购买商业代码签名 / Apple 公证；SHA-256 仅校验文件完整性。若系统拦截，macOS 请按 [Apple 官方「仍要打开」指引](https://support.apple.com/zh-cn/102445) 放行（切勿关闭 Gatekeeper），Windows SmartScreen 请点「更多信息 → 仍要运行」。
- **备份与边界**：浏览器阅读库支持单份上限 **32 MB** 的未加密 JSON 备份与补充恢复（不含密钥、配置或外部笔记）；卸载扩展会清除浏览器内记录，建议定期备份。完整能力边界见 [能力范围与已知限制](./docs/CAPABILITIES.md) 与 [桌面端验收范围](./docs/DESKTOP.md)。
- **高级命令行路径**：如需自行运行 CLI 服务（需 Node.js 22.13+），见 [完整使用指南](./docs/GETTING_STARTED.md#高级兼容路径命令行服务)。

</details>

---

## 场景指南与客观对比

- [Obsidian 网页高亮与 Web Clipper 对比（2026）](https://pengheliu.github.io/ContextFlow/obsidian-web-highlighter.html) · [Claude Code 联动 Obsidian 深度阅读](https://pengheliu.github.io/ContextFlow/claude-code-browser-reading-workflow.html) · [免账号纯本地网页高亮插件](https://pengheliu.github.io/ContextFlow/chrome-web-highlighter-no-account.html) · [思源笔记网页高亮与 Kernel API 同步](https://pengheliu.github.io/ContextFlow/siyuan-web-highlighter.html) · [Readwise / 五彩插件开源免费替代](https://pengheliu.github.io/ContextFlow/readwise-open-source-alternative.html) · [arXiv HTML 论文网页高亮与公式批注](https://pengheliu.github.io/ContextFlow/arxiv-html-paper-highlighter.html) · [本地 AI 与 Ollama / Claude Code 阅读工作台](https://pengheliu.github.io/ContextFlow/local-ai-ollama-web-reader.html)

---

## 隐私原则

- **本地优先，零云端账号**：阅读记录留在浏览器私有存储与你自己的本地目录，零广告、零遥测。
- **权限显式分离**：笔记写入目录与 Agent 只读目录分开授权，新 Agent 默认 Safe 受限模式。

[隐私政策](https://pengheliu.github.io/ContextFlow/privacy.html) · [反馈与排障](https://pengheliu.github.io/ContextFlow/feedback.html) · [完整使用指南](./docs/GETTING_STARTED.md) · [版本更新说明](./docs/UPDATES.md) · [架构与安全设计](./DESIGN.md) · [开发指南](./docs/DEVELOPMENT.md) · [发行记录](https://github.com/PengheLiu/ContextFlow/releases) · [MIT License](./LICENSE)

<sub>当前源码候选版本 v1.2.2，Chrome 应用商店公开版本 v1.2.1，桌面端独立安装包公开版本 v1.2.0；可安装版本以各分发页面为准。</sub>
