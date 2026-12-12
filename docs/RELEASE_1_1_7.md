# ContextFlow 1.1.7

- **从 Chat2HTML 到 Chat2Agent · 8 款本地 Agent 全部实测适配**：
  - 完整验证并修复 **Codex CLI**、**Claude Code**、**Antigravity (`agy 1.5.30+`)**、**DeepSeek Harness (`0.3.0-rc.1+`)**、**OpenCode**、**Kimi Code (`2.10.0+`)**、**ZCode (`0.18.4+`)**、**Pi (`1.6.0+`)** 八大本地 Agent 的自动探测、连接校验与真实阅读问答。
  - 修复 Antigravity `stream-json` 嵌套事件解析、Kimi Code 官方新版安装目录（`~/.kimi-code/bin`）与命令行参数、ZCode `--mode guarded` + `stream-json` 输出适配，以及 DeepSeek Harness `0.3.0-rc.1` 桌面宿主与认证协议兼容。
- **空间化阅读与批注体验全面精修**：
  - 1px 极细虚线避让字形路由：行中标注沿文字下方空白水平绕出再连向侧栏，不再遮挡原文字符；滚出视口平滑切换方向胶囊。
  - 侧栏阅读记录卡片重构为两段式编辑排版（轻量头部 + 单行悬浮操作 + 纸面直落批注 + 按需展开补充/贴图），消除框套框与视觉噪音。
  - 新增收起侧栏时的「悬停即窥 + 四色即点即换」微卡、边缘热力标尺与 `Alt+[` / `Alt+]` 键盘巡览；官网、桌面端与插件 H5 页面统一升级至现代编辑式设计语言。
- **官网视频首屏重构 & 四端桌面安装包全覆盖**：
  - 官网首页与 GitHub README 同步上线剧场式 `1:29` 真人语音讲解故事宣传片（含字幕与章节进度轨），完整呈现 `Chat2HTML → Chat2Agent`、8 款本地 Agent 逐一介绍与一键无缝同步本地笔记库的核心价值；Chrome 商店商品详情与全套宣传图同步焕新。
  - 桌面客户端正式同步提供 **macOS Apple Silicon (ARM64)**、**macOS Intel (x64)**、**Windows x64** 与 **Windows ARM64** 四端独立安装包及对应 SHA-256 校验文件。

升级桌面端前请先完成或取消运行中的任务，从应用菜单退出旧版后再从[官网下载页](https://pengheliu.github.io/ContextFlow/download.html)（或应用内更新入口）下载并覆盖安装。现有配置、阅读记录与浏览器授权完整保留。当前四端独立安装包未使用商业代码签名 / Apple 公证。

桌面版独立分发；Chrome 扩展更新由 [Chrome 商店](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm)审核和分发。
