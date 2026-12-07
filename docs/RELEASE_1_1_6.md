# ContextFlow 1.1.6

- **全面兼容八大本地 Agent**：新增与完善对 Codex CLI、Claude Code、Antigravity（`agy`）、DeepSeek Harness、OpenCode、Kimi Code（`kimi`）、ZCode、Pi 的自动发现、一键启用、后台连接校验、流式回答与会话续接支持；补齐 GUI 子进程 Login Shell `PATH` 与代理配置（`proxyUrl`），修复笔记目录路径注入与多关键词笔记检索。
- **LLM 全流式 + 服务商预设 + 本地模型免 Key**：直连 OpenAI 兼容 / Anthropic 接口支持实时 SSE 流式输出，内置 11 个主流服务商预设及 Ollama / LM Studio 免 API Key 自动探测，翻译在未配置独立模型时支持已授权 Agent 自动兜底。
- **安装上手与交互全面重构**：
  - 多浏览器 Native Messaging 桥接注册（Chrome / Edge / Arc / Brave / Vivaldi / Chromium / Dia / Tabbit）与动态回环端口发现。
  - 支持在网页阅读侧栏一键发起桌面端连接，点击扩展图标即可动态注入并激活安装前已打开的网页；新增「批注后自动同步」防抖开关。
  - 桌面端重构为整窗沉浸式设置视图（左下角设置入口 + 左侧 6 项统一分类 + macOS 原生分组行与滑动开关），补齐跟随系统的深色模式，候选 Agent / 笔记库卡片支持四态高亮与一键启用。
  - 修复「我的阅读库」搜索体验：左侧智能截取命中上下文高亮，右侧预览实时高亮匹配词并支持自动定位与 `↑` / `↓` 逐条跳转。
- **更顺滑的升级闭环**：Chrome 扩展支持在保存全部页面草稿后一键应用更新；桌面端支持在「关于与更新」查看更新亮点、应用内流式下载与 SHA-256 校验，并支持一键退出旧版并打开安装器；发现新版本时在右下角以悬浮箭头提示，更新完成自动消失。

升级桌面端前请先完成或取消运行中的任务，从应用菜单退出旧版后再从[官网下载页](https://pengheliu.github.io/ContextFlow/download.html)（或应用内更新入口）下载并覆盖安装。现有配置、阅读记录与浏览器授权完整保留。Apple Silicon Mac 安装包要求 macOS 13.5 或更高版本，未使用 Developer ID 签名、未通过 Apple 公证。

桌面版独立分发；Chrome 扩展更新由 [Chrome 商店](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm)审核和分发。
