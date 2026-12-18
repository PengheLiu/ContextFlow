# ContextFlow 中文首发多渠道文案包（Week 1 · 零阻力冷启动）

> **适用版本**：Chrome 扩展 `v1.1.7`（已通过 Chrome 商店审核并公开） + 全平台桌面客户端 `v1.1.7`（macOS ARM64/Intel、Windows x64/ARM64，MIT 开源，独立未签名分发）
> **核心原则**：诚实、克制、开发者口吻；不吹嘘、不刷屏、不夹带私域引流二维码；严格遵守每个社区的版规与内容调性。
> **发布前核对**：所有链接均指向已核实的公开地址，直接复制即可使用。

---

## 核实链接与可直链截图速查

| 用途 | 核实链接 |
| --- | --- |
| GitHub 仓库 | `https://github.com/PengheLiu/ContextFlow` |
| Chrome 商店 | `https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm` |
| 产品官网（中文） | `https://pengheliu.github.io/ContextFlow/` |
| 官网宣传片锚点（1:29） | `https://pengheliu.github.io/ContextFlow/#promo-video` |
| 免配置练习页 | `https://pengheliu.github.io/ContextFlow/demo.html` |
| 桌面端下载页（v1.1.7） | `https://pengheliu.github.io/ContextFlow/download.html` |
| 截图 1 · 空间化阅读工作台 | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png` |
| 截图 2 · Chat2HTML → Chat2Agent | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png` |
| 截图 3 · 无缝同步 Obsidian | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png` |
| 宣传片封面图 | `https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/assets/promo/readme-video-cover.jpg` |

---

## 1. 阮一峰《科技爱好者周刊》（`ruanyf/weekly`）

- **提交入口**：`https://github.com/ruanyf/weekly/issues/new`
- **投稿提示**：保持 250–300 字左右的客观介绍，配 1–2 张清晰实拍截图，不带营销修辞，方便阮老师直接摘编。

### Issue 标题

```text
【开源自荐】ContextFlow：本地优先的浏览器深度阅读工作台（零侵入高亮 + 本地 Agent + 笔记同步）
```

### Issue 正文（约 280 字，直接复制）

```markdown
**ContextFlow** 是一个 MIT 开源、本地优先的 Chrome 阅读工作台，解决长文与论文阅读中「批注破版、网页 AI 困在单页 HTML、读完还要手工整理」的痛点。

1. **零侵入批注与空间连线**：用 CSS Highlight API 四色高亮，不改网页 DOM；1px 避让字形虚线连接原文与侧栏，支持悬停换色、热力标尺与 `Alt+[` / `Alt+]` 巡览。
2. **升级为 Chat2Agent**：按需连桌面端，调用 Claude Code、Codex、OpenCode 等 8 款本地 Agent 或 Ollama，结合域外搜索与授权笔记库作答。
3. **本地优先同步**：无云账号、无遥测，支持离线阅读库、32 MB 备份及单文件同步到 Obsidian、Markdown 与思源笔记。

- GitHub：https://github.com/PengheLiu/ContextFlow
- Chrome 商店：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 官网与 1:29 演示视频：https://pengheliu.github.io/ContextFlow/#promo-video

![ContextFlow 空间化阅读与批注工作台](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

![ContextFlow 从 Chat2HTML 升级为 Chat2Agent](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)
```

---

## 2. HelloGitHub（`521xueweihan/HelloGitHub`）

- **提交入口**：`https://github.com/521xueweihan/HelloGitHub/issues/new?template=submit-cn.yaml`
- **提交前核对**：先在 `https://hellogithub.com` 搜索 `PengheLiu/ContextFlow` 确认尚未收录；描述需原创手写、严格在 `32–256` 字符之间。

| 表单字段 | 可直接粘贴内容 |
| --- | --- |
| **Issue 标题** | `[开源推荐] ContextFlow：本地优先的网页原位批注与 Agent 阅读工作台` |
| **项目地址** | `https://github.com/PengheLiu/ContextFlow` |
| **类别** | `JS` |
| **项目标题**（约 20 字） | `本地优先的网页原位批注与 Agent 阅读工作台` |
| **项目描述**（224 字，严格原创） | `ContextFlow 是一套面向长文与论文阅读的开源浏览器工作台（Chrome 扩展 + 可选桌面配套端）。仅装扩展就能在不修改网页 DOM 的前提下做四色高亮、原位图文批注、离线阅读库检索和 Markdown 导出。按需连接本地桌面端后，可调用本机已安装的 AI 编程 Agent 或 Ollama，结合域外搜索与授权的个人笔记库就地追问，并将整篇阅读记录持续增量同步到 Obsidian、本地 Markdown 目录或思源笔记，无需云端账号。` |

### 表单字段：`亮点`（直接复制）

```markdown
1. **CSS Custom Highlight API 零侵入渲染 + 1px 避让字形连线**：不在原网页塞入 `<span>`，避免破坏 React/Vue 页面排版；展开侧栏时通过 Shadow DOM 绘制 1px 贝塞尔虚线，自动绕开同行文字连接原文与批注卡片，并带边缘热力标尺与 `Alt+[` / `Alt+]` 键盘导航。
2. **突破单页孤岛（Chat2HTML → Chat2Agent）**：区别于只能围绕当前网页文本问答的侧边栏插件，实测适配 Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi 等 8 款本地 Agent 及自有 API/Ollama，让阅读问答能联网查资料并串联历史笔记。
3. **数据主权与权限隔离**：无云账号、无遥测，密钥只保留在本机服务不进扩展；笔记写入目录与 Agent 读取目录分别授权，新 Agent 默认 Safe 受限模式，支持单份最高 32 MB 的本地 JSON 备份与补充恢复。
```

### 表单字段：`截图或演示视频`（直接复制）

```markdown
1:29 产品演示视频：https://pengheliu.github.io/ContextFlow/#promo-video

![空间化阅读工作台](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

![Chat2Agent 本地知识库与域外检索](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)

![一键无缝同步 Obsidian 与 Markdown](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png)
```

---

## 3. V2EX（`/go/create` 分享创造）

- **节点**：`/go/create`（分享创造）
- **版规注意**：严禁公众号/加群二维码、严禁推广口吻；V 友非常看重真实工程细节、架构取舍和对缺点/未签名问题的坦诚披露。

### 标题

```text
做了个开源本地优先的 Chrome 阅读工作台 ContextFlow：零侵入高亮、1px 避让连线，把网页阅读从 Chat2HTML 升级到 Chat2Agent
```

### 正文（直接复制）

```markdown
做这个项目最初是因为自己读技术博客和 arXiv HTML 论文时，一直有两个很不顺手的地方：

1. **高亮和笔记总是两张皮**：传统高亮插件往页面里塞 `<span>`，遇到 React/Vue 站点容易把排版搞坏或刷新就丢；好不容易记了几条想法，读完还是得切窗口复制粘贴到 Obsidian / 思源笔记里重新排版。
2. **大部分网页 AI 插件停留在「Chat2HTML」**：只能把当前网页正文塞进 prompt 孤立问答。一旦我想问「这个方案和最新论文有什么区别？」或者「跟我去年在笔记里记的架构思路冲突在哪？」，单页 AI 根本无从下手。

所以写了一个 MIT 开源、本地优先的工具 **ContextFlow**（Chrome 扩展 + 可选桌面配套端），最近刚发完 `v1.1.7`（Chrome 商店也已审核上线 1.1.7），来 `/go/create` 分享一下设计和踩过的坑。

### 主要做了什么

**1. 浏览器侧：零配置即可用的原位阅读工作台**

- **零 DOM 侵入高亮**：用 `CSS Custom Highlight API` 渲染四色高亮与查询下划线，完全不改动宿主页面 DOM；因为不是真实 DOM 节点，点击/悬停命中通过 `caretPositionFromPoint` + 已解析 Range 集合实现。实测在 41 万字符的 arXiv HTML 全文页上采用单遍归一化索引 + W3C 三层锚点降级（TextPosition → TextQuote → 模糊匹配）来保证刷新恢复和性能。
- **1px 避让字形的贝塞尔空间连线**：常态零干扰；鼠标悬停或双向跳转时，在 Shadow DOM 里画一条 1px 极细虚线连接原文与侧栏卡片。如果高亮在段落行中（右侧还有正文），连线会先沿行间空白水平绕出正文列，再做三次贝塞尔曲线拐向侧栏，尽量不斜穿正文字形；原文滚出视口时自动切换为侧栏边缘的方向胶囊（`↑ 原文在上方` / `↓ 原文在下方`）。
- **收起侧栏也能轻交互**：悬停高亮直接浮现毛玻璃微卡，支持四色原地换色；正文右缘有批注热力标尺，支持 `Alt+[` / `Alt+]` 键盘步进。
- **离线阅读库与导出**：所有基础记录存在扩展私有 IndexedDB，无需账号、无遥测，可按文章一键导出带来源与图片的 Markdown，也支持单份上限 32 MB 的 JSON 完整备份与补充恢复。

**2. 桌面配套端（按需安装）：从 Chat2HTML 升级为 Chat2Agent**

如果只需要高亮、批注和 Markdown 导出，只装 Chrome 扩展就够了。需要 AI 追问或自动同步笔记库时，再按需连上桌面端（内置运行环境，不用手配 Node / CLI，通过 MV3 Native Messaging 一键弹窗授权配对，所有密钥只留在本地服务，不进扩展）：

- **8 款本地 Agent 实测适配**：自动发现并支持一键启用本机已安装的 **Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi**，也支持直连 OpenAI 兼容 / Anthropic 接口与本地 **Ollama / LM Studio**。
- **域外搜索 + 本地笔记串联**：借用本地 Agent 自身的联网能力和独立授权的笔记读取目录，让 AI 带着你过去积累的上下文一起回答当前文章的问题。写入目录与读取目录严格分开授权，新 Agent 默认走 Safe 受限模式。
- **单文件持续增量同步**：支持直接同步到 **Obsidian、本地 Markdown 目录或思源笔记**，同一篇文章后续追加批注或 AI 追问，会持续更新同一份笔记文件，不会每次同步生成一堆重复剪藏。

### 坦诚说几个当前限制

- **桌面端安装包目前未购买商业签名**：`v1.1.7` 提供了 macOS（ARM64 / Intel）和 Windows（x64 / ARM64）四端安装包与 SHA-256 校验，但个人开源项目目前没买 Apple Developer ID / Windows 代码签名，首次打开会触发 Gatekeeper / SmartScreen 拦截。官网下载页给了苹果官方的「仍要打开」三步说明（**切勿关闭 Gatekeeper**）；如果介意未签名二进制，仓库完全 MIT 开源，也可以直接审查源码自己跑。
- **暂不支持 Chrome 内置 PDF 阅读器**：MV3 内容脚本无法注入内置 PDF viewer，读论文目前推荐用 arXiv `/html/` 正文页。
- **本地优先 ≠ AI 完全离线**：不连桌面端或只用 Ollama 时全程本地；如果配置了云端模型或联网 Agent，选中内容、提问及授权读取的笔记会发往你自己配置的服务商。

### 链接与截图

- GitHub：https://github.com/PengheLiu/ContextFlow
- Chrome 商店（1.1.7 已公开）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 官网 & 1:29 演示视频：https://pengheliu.github.io/ContextFlow/#promo-video
- 免配置练习页（装完扩展可直接试高亮和导出）：https://pengheliu.github.io/ContextFlow/demo.html
- 桌面端下载（macOS / Windows）：https://pengheliu.github.io/ContextFlow/download.html

![空间化阅读工作台](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

![Chat2HTML 升级为 Chat2Agent](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)

![一键同步 Obsidian](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png)

欢迎大家提 issue 或拍砖，尤其是各种奇怪排版网页下的高亮恢复、以及不同本地 Agent 版本的兼容问题。
```

---

## 4. LINUX DO（L站 · 开源项目 / AI 工具分享）

- **版规注意**：100% 开源 MIT 合规；**绝不留任何外部群/公众号/返利/邀请链接**；L 站极客群体对本地 CLI Coding Agent 极其熟悉，开篇直接切入 **8 款本地 Agent 接入与协议适配实测**。

### 标题

```text
[MIT 开源] ContextFlow：把本机 8 款 Coding Agent（Claude Code / Codex / OpenCode 等）请进 Chrome 阅读现场，告别 Chat2HTML 孤岛
```

### 正文（直接复制）

```markdown
平时逛技术文档、论文、长文时，本机其实早就装好了 Claude Code、Codex、OpenCode 这些本地 Agent，但回到浏览器里看文章，大多数阅读插件还是传统的「Chat2HTML」——只把当前 DOM 文本喂给单次对话接口，既没法借用本地 Agent 的联网检索，也没法顺手查一下自己本地笔记库里以前写过什么。

于是做了个完全 MIT 开源、本地优先的浏览器阅读工作台 **ContextFlow**（`v1.1.7`，Chrome 扩展 + 可选桌面配套端），核心思路就是把阅读体验从 **Chat2HTML** 升级成 **Chat2Agent**。

### 直接看本地 Agent 适配（8/8 全量实测）

配套桌面端会自动探测本机已安装的 CLI Agent（同时处理了 macOS/Windows GUI 子进程的 Login Shell `PATH` 继承与 `proxyUrl` 代理配置），一键启用并支持后台连接校验、流式输出与会话续接：

| 本地 Agent | 当前已实测适配要点 |
| --- | --- |
| **Claude Code** | 自动发现、流式回答、Safe 只读模式与独立笔记目录授权 |
| **Codex CLI** | 自动发现、流式输出、隔离模型/登录状态变化校验 |
| **Antigravity (`agy 1.5.30+`)** | 适配 `stream-json` 嵌套事件解析 |
| **DeepSeek Harness (`0.3.0-rc.1+`)** | 适配桌面宿主协议与官方账号 / API Key 认证 |
| **OpenCode** | 自动发现、连接校验与多轮追问 |
| **Kimi Code (`2.10.0+`)** | 适配新版安装路径（`~/.kimi-code/bin`）与命令行参数 |
| **ZCode (`0.18.4+`)** | 适配 `--mode guarded` 与 `stream-json` 输出 |
| **Pi (`1.6.0+`)** | 自动发现、连接校验与流式阅读问答 |

除这 8 款本地 Agent 外，也支持直连 OpenAI 兼容 / Anthropic 接口（全 SSE 流式）以及本地 **Ollama / LM Studio** 免 Key 自动探测。

### 为什么不是普通网页插件？几个关键设计

1. **安全与权限边界写死在架构里**：
   - API Key、本地服务凭据绝不放进 Chrome 扩展，只在本地桌面服务持有；
   - 浏览器与本地桌面端走 MV3 `Native Messaging` 一次性配对，需在桌面弹窗人工点「允许连接」，后端校验精确 `chrome-extension://<id>` Origin 白名单 + 自定义预检头 `X-ContextFlow: 1`；
   - **笔记写入目录**与 **Agent 读取目录**分开配置，同步目标不会自动开放给 Agent 读取；新接入 Agent 默认采用 Safe 受限模式，不为了省事自动开 Full 权限。
2. **浏览器侧零侵入阅读体验（不装桌面端也能独立用）**：
   - 基于 `CSS Custom Highlight API` 实现四色零 DOM 侵入高亮，不破坏 React/Vue 站点；
   - 展开侧栏时用 1px 极细贝塞尔虚线绕开正文字形连接原文与批注卡片，收起侧栏可悬停微卡速览/原地换色，右缘带批注热力标尺 + `Alt+[` / `Alt+]` 键盘巡览；
   - 内置离线阅读库、Markdown 导出及单份上限 32 MB 的 JSON 备份与校验恢复；无云账号、无遥测、无广告。
3. **单文件持续增量同步笔记库**：
   - 支持直接同步到 **Obsidian、本地 Markdown 目录或思源笔记**；同一篇文章后续继续批注或 AI 追问，会原地更新同一份文件，避免剪藏碎片化。
   - 多浏览器 Native Messaging 桥接兼容 Chrome / Edge / Arc / Brave / Vivaldi / Chromium / Dia / Tabbit（Chrome 已完整实测）。

### 实话实说的注意事项

- **开源协议**：MIT，源码全公开，无付费墙、无云账号绑定、不内置付费额度（AI 费用取决于你自己配置的 Agent 或模型）。
- **桌面端未签名说明**：`v1.1.7` 提供 macOS（ARM64 / Intel）与 Windows（x64 / ARM64）安装包及 SHA-256 校验，目前未购买商业代码签名 / Apple 公证，首次启动需按系统官方指引放行（不要关闭 Gatekeeper），也可以直接拉源码本地构建或走 Node.js 22.13+ 独立 CLI 路径。
- **已知边界**：不支持 Chrome 内置 PDF 阅读器（论文建议看 arXiv HTML 版）；当前 UI 以中文为主。

### 项目地址

- GitHub 源码：https://github.com/PengheLiu/ContextFlow
- Chrome 商店（1.1.7）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 官网 & 1:29 演示视频：https://pengheliu.github.io/ContextFlow/#promo-video
- 桌面端下载页：https://pengheliu.github.io/ContextFlow/download.html

![Chat2Agent 8 款本地 Agent 接入](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)

![阅读工作台与 1px 空间连线](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

如果佬友们在用上面 8 款 Agent 的新版本时遇到 CLI 参数变动或解析异常，欢迎直接在 GitHub 提 Issue 一起补齐。
```

---

## 5. 笔记生态垂类社区（思源笔记链滴 & Obsidian 中文论坛）

### 5A. 思源笔记链滴社区（`ld246.com`）

- **推荐板块**：开源项目 / 周边生态
- **切入点**：零侵入高亮 + `urlKey` 归一化 + `siyuanBlockId` 单文档持续增量同步 + 本地优先无云端中转。

#### 标题

```text
[开源自荐] ContextFlow：零侵入网页高亮批注 + 同一篇文章持续增量同步到思源笔记（可选接入本地 Agent）
```

#### 正文（直接复制）

```markdown
用思源笔记做阅读沉淀时，我之前一直有一个很头疼的流程问题：看一篇长文或技术文档，用普通剪藏插件只能一次性整篇剪下来；如果过两天回到原网页又补了两条批注、查了一个概念，再同步一次往往会多出一篇重复文档，或者得手工复制回思源里拼接。

**ContextFlow** 最初就是为了打通「浏览器深度阅读 → 思源笔记」而写的开源项目（MIT 协议，本地优先，现已同步支持 Obsidian 与本地 Markdown 目录），目前 Chrome 商店与全平台桌面端已更新到 `v1.1.7`。

### 针对思源笔记用户的核心体验

1. **同一篇文章，持续更新同一份思源文档**
   - 内置 `urlKey` 归一化（自动去掉 `utm_*`、`fbclid`、hash 等追踪参数，arXiv 的 `/abs/` 与 `/html/` 归并到同一篇）并记录同步后的 `siyuanBlockId`。
   - 你在网页上新加一条高亮、写一条原位批注、贴一张截图或追问一次 AI，点击「同步」（或开启批注后防抖自动同步），都会幂等地更新思源里对应的同一份文档，不再产生碎片化的重复剪藏。
2. **思源 Token 绝不进浏览器扩展**
   - 思源 kernel 虽然技术上允许浏览器扩展直连，但那样会把思源 Token 暴露在扩展侧。ContextFlow 采用「Chrome 扩展做无干扰阅读现场 + 配套桌面端负责本地 SQLite 事件流与思源同步」的架构，所有凭据只保存在本机桌面服务里。
3. **零 DOM 侵入高亮与 1px 空间连线**
   - 高亮走 `CSS Custom Highlight API`，不往原网页插 `<span>`，不破坏原站排版；
   - 展开侧栏时，1px 极细虚线自动绕开正文字形，把原文和右侧批注卡片连起来；收起侧栏也能鼠标悬停速览和四色原地换色，支持边缘批注热力标尺与 `Alt+[` / `Alt+]` 键盘巡览。
4. **按需开启 Chat2Agent（仅同步思源无需配置 AI）**
   - 只用思源同步的话，完全不用配置任何大模型；
   - 如果想在阅读现场做解释、速览或对照自己的历史笔记，可以在桌面端一键接入本机已安装的本地 Agent（Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi）或自有 API / Ollama，读取目录与写入目标独立授权，互不越界。

### 使用前提与坦诚说明

- **基础批注免桌面端**：只装 Chrome 扩展即可在任意普通网页做高亮、原位批注、离线阅读库检索和 Markdown 导出，可以先在免配置练习页体验。
- **桌面端安装说明**：同步到思源需要安装配套桌面端（`v1.1.7` 提供 macOS ARM64/Intel 与 Windows x64/ARM64 安装包，内置运行环境无需装 Node）。目前独立安装包未购买商业签名 / Apple 公证，首次打开按系统官方「仍要打开 / 仍要运行」放行即可，源码完全 MIT 开源可自行审查或构建。

### 相关链接

- GitHub 开源仓库：https://github.com/PengheLiu/ContextFlow
- Chrome 商店安装：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 官网 & 1:29 宣传片：https://pengheliu.github.io/ContextFlow/#promo-video
- 练习页（装完扩展 30 秒上手）：https://pengheliu.github.io/ContextFlow/demo.html
- 桌面端下载（macOS / Windows）：https://pengheliu.github.io/ContextFlow/download.html

![ContextFlow 空间化阅读界面](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

欢迎思源社区的同好试用反馈，关于思源块结构、分类排版或同步细节有任何建议，可以直接在帖子下或 GitHub Issues 交流！
```

---

### 5B. Obsidian 中文论坛（`forum-zh.obsidian.md`）

- **推荐板块**：经验分享 / 周边工具
- **切入点**：与 Obsidian Web Clipper 形成互补（不贬低官方剪藏），强调「阅读中持续增量同步同一份 `.md` 文件」+「授权本地 Agent 读你的 Obsidian Vault 辅助当前阅读」。

#### 标题

```text
分享我开源的本地优先阅读工作台 ContextFlow：零侵入网页批注 + 同一篇文章持续同步 Obsidian + 让本地 Agent 结合旧笔记回答问题
```

#### 正文（直接复制）

```markdown
用 Obsidian 做知识库的朋友，大概率都用过官方的 Obsidian Web Clipper——它把整篇文章一次性剪藏进 Vault 非常顺手。

但我在读技术长文、英文博客和论文时，一直有个没被彻底解决的痛点：**「边读边思考」的过程和「最终沉淀进 Vault 的笔记」依然是割裂的**。
- 网页上划了重点、写了想法，往往还要反复切回 Obsidian 复制粘贴；
- 同一篇文章今天读一半、明天又补了几条批注和 AI 问答，重新剪藏就会多出重复文件；
- 更关键的是，阅读新文章时遇到一个概念，我其实在 Obsidian 里记过旧笔记，但网页侧的普通 AI 插件根本看不到我的 Vault。

围绕这三个问题，我做了一套 MIT 开源、本地优先的工具 **ContextFlow**（Chrome 扩展 + 可选桌面端，刚发布 `v1.1.7`），分享一下它在 Obsidian 工作流里的用法。

### 它和传统网页剪藏有什么不同？

1. **专注「阅读现场」，同一篇文章持续增量更新同一份 `.md`**
   - 配套桌面端会读取 Obsidian 已登记的 Vault 列表供你挑选（不扫描整块磁盘，也不偷偷索引正文）。
   - 你在网页上做的四色高亮、原位图文批注、AI 解释与追问，点击「同步」（或开启批注后自动同步），都会持续汇总写回 Vault 里同一篇带原文来源的 Markdown 文件；仅同步 Obsidian 完全不需要配置 AI。
2. **零 DOM 侵入高亮 + 1px 空间连线**
   - 高亮基于浏览器原生的 `CSS Custom Highlight API`，不往网页 DOM 里塞 `<span>`，不破坏原网页样式，刷新页面自动恢复。
   - 展开侧栏时，1px 极细虚线自动绕开正文字形连接原文和右侧记录卡片；收起侧栏也能鼠标悬停速览和原地换色，右缘有整篇批注热力标尺，支持 `Alt+[` / `Alt+]` 键盘巡览。
3. **让过去的 Obsidian 笔记参与此刻的阅读（Chat2Agent）**
   - 如果你在本机装了 Claude Code、Codex、OpenCode、Antigravity、DeepSeek Harness、Kimi Code、ZCode、Pi 等本地 Agent，可以在桌面端一键接入，并**单独授权**一个只读笔记目录。
   - 读到关键段落时就地提问（比如「这篇文章的观点和我 Vault 里之前记的定义有什么冲突？」），本地 Agent 既能联网查域外资料，也能按授权检索你的旧笔记给出带出处的回答，答案顺手又能一起同步回 Vault。
   - 权限边界上：**笔记写入目录**与 **Agent 读取目录**完全分离，新接入 Agent 默认 Safe 受限模式。

### 透明说明（踩坑与边界）

- **只想试基础功能不用装桌面端**：单装 Chrome 扩展就能高亮、写批注、用离线阅读库搜索、以及一键复制/下载 Markdown。
- **桌面端目前未购商业签名**：`v1.1.7` 提供 macOS（Apple Silicon / Intel）与 Windows（x64 / ARM64）四端独立安装包（内置运行环境，免终端命令），但未购买 Apple Developer ID / Windows 签名证书，首次启动需按官网指引走系统官方放行流程（不要关闭 Gatekeeper），也提供 SHA-256 校验与完整 MIT 源码。
- **暂不支持 Chrome 内置 PDF 阅读器**：目前覆盖普通 HTTP/HTTPS 网页与 arXiv HTML 论文页。

### 体验入口

- 官网与 1:29 演示视频：https://pengheliu.github.io/ContextFlow/#promo-video
- Chrome 商店（v1.1.7）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 练习页（装完扩展可直接体验批注与导出）：https://pengheliu.github.io/ContextFlow/demo.html
- 桌面端下载：https://pengheliu.github.io/ContextFlow/download.html
- GitHub 源码（MIT）：https://github.com/PengheLiu/ContextFlow

![一键无缝同步 Obsidian](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png)

![原位批注与 1px 空间虚线](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

如果你也有把「网页阅读批注」和「Obsidian 长期笔记」串起来的习惯，很想听听你的工作流里最在意的 Markdown 格式细节（比如 frontmatter、callout 或文件名规则）！
```

---

## 6. 少数派 Matrix 首发完整长文草稿（约 1,950 字）

- **投稿定位**：方法论先行、真实体验与思考为主，**绝不写成软广**。先系统拆解深度阅读与个人知识库脱节的根源，再自然呈现基于这套理念开源实现的工具方案与边界。
- **配图建议**：文末自然插入 `01-spatial-reading.png`、`02-chat2agent.png`、`04-seamless-obsidian-sync.png` 三张真实界面图，并附官网 `1:29` 演示链接。

---

### 《从 Chat2HTML 到 Chat2Agent：重新设计深度阅读与个人知识库的连接方式》

每天在浏览器里翻过几十篇技术长文、文档和论文，但真正留进个人知识库的理解却少得可怜。

很多人把这归结为「懒得整理」，或者以为换个稍后阅读、装个 AI 总结插件就能解决。把主流高亮、剪藏和网页 AI 工具轮流用过一圈后，我发现问题不在自律，而在工具层的结构性断层：**今天的浏览器阅读流，把「此刻正在读的网页」和「过去积累的个人笔记」彻底隔开了。**

#### 一、深度阅读里的三道裂缝

复盘一次深度阅读，精力大多耗在三个毫无创造力的摩擦点上：

**第一道裂缝：批注要么打断心流，要么破坏原文。**
读到有启发的话，我们需要在旁边记下判断——不是机械摘抄，而是写下「它修正了我之前的哪个假设」。但浏览器缺乏顺手的原生批注层：要么切去笔记软件复制粘贴、心流瞬间断开；要么靠传统插件往页面塞 `<span>`，在 React/Vue 站点上动辄排版错乱、刷新即丢。

**第二道裂缝：我们困在了「Chat2HTML」的单页孤岛里。**
过去两年，绝大多数网页 AI 插件都在重复同一范式：抓出当前页面 HTML 正文，丢给大模型做三段要点摘要，或围绕单页一问一答。我把这种形态称为 **Chat2HTML**。

Chat2HTML 适合扫读资讯，但在深度阅读里很快撞墙。真正值得问的问题，答案往往**不在当前这一页里**：
- **比较定义**：这篇文章的概念前提，和我以前记过的定义有什么变化？
- **寻找冲突**：新证据是否推翻了我半年前的判断？
- **回看演化**：我当初为什么从怀疑转向认同，中间还缺什么验证？
- **召回未解问题**：今天的材料，有没有回答笔记里悬而未决的旧疑问？

困在单页 HTML 里的 AI 既看不到域外研究，也读不到你过去几年的本地笔记，只能礼貌复述作者，关掉标签页什么也没连进认知网络。

**第三道裂缝：一键剪藏越省事，整理债务越重。**
整篇网页一键入库，只会让 Obsidian 或思源笔记堆满几百篇从未再打开的全文副本。分次阅读更尴尬：今天记两条批注，周末再补一段思考，重新剪藏往往又多出一份重复文档。

#### 二、把阅读重新接成一条三步回路

面向长期思考者的阅读流，应该回归一条简洁闭环：

1. **在阅读现场低摩擦留痕，但绝不打扰正文。**
   交互应当「需要时出现，不需要时隐身」：高亮不侵入 DOM，收起侧栏时页面干干净净；悬停或回看时再呈现原文与判断的对应关系。即便不接 AI，记录也应保存在本地，随时可导出带来源的标准 Markdown。
2. **用「单文件持续增量沉淀」取代「一次性全文剪藏」。**
   按文章归并记录：原文摘录、原位批注、粘贴截图与筛选后的问答，都持续写回笔记库里的**同一份文档**，存下你与文章持续对话的演化轨迹。
3. **从 Chat2HTML 升级到 Chat2Agent，让本地工具与旧笔记参与阅读。**
   许多开发者电脑里本就装着具备联网搜索与文件读取能力的本地 Agent。与其在浏览器里另买封闭的云端聊天壳，不如把浏览器当阅读现场，遇到真问题按需调用本机 Agent：一边联网核查域外资料，一边在**单独授权的只读目录**翻查历史笔记，把带出处的回答沉淀回当前记录。

#### 三、开源实践：ContextFlow 与它的边界

沿着这套思路，我写了 MIT 开源、本地优先的阅读工作台 **ContextFlow**（Chrome 扩展 + 可选桌面端），刻意拆成两层：

- **扩展专注安静阅读（零配置、免账号）**：用原生 CSS Custom Highlight API 实现零 DOM 侵入四色高亮；展开侧栏以 1px 极细虚线绕开正文字形连接原文与卡片；收起侧栏也能悬停速览换色，配有右缘热力标尺、`Alt+[` / `Alt+]` 巡览、离线阅读库、Markdown 导出与 32 MB 本地 JSON 备份。
- **桌面端按需连接你的工具**：内置运行环境，一键弹窗配对，将同一篇文章持续同步到 Obsidian、本地 Markdown 目录或思源笔记（仅同步无需 AI）；AI 侧实测适配 Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi 等 8 款本地 Agent 及自有 API / Ollama。密钥绝不进扩展，写入与读取目录严格分离，新 Agent 默认 Safe 受限模式。

![ContextFlow 原位批注与 1px 空间连线界面](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

![从 Chat2HTML 升级为 Chat2Agent 的阅读问答界面](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/02-chat2agent.png)

![阅读记录一键同步至本地 Obsidian 笔记库](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/04-seamless-obsidian-sync.png)

这套方案的边界也值得提前说清楚：基础记录与同步留在本地且无遥测，但启用外部模型或联网 Agent 时，选区、提问及授权读取的笔记片段会发往你自行配置的服务；暂不支持 Chrome 内置 PDF 阅读器（论文建议用 arXiv HTML）；macOS/Windows 桌面端目前未购商业签名，首次打开请按系统官方「仍要打开 / 仍要运行」放行（切勿关闭系统保护）。

#### 结语

阅读的价值不是「又收藏了一篇文章」，而是让今天的新证据校验昨天的理解。下次在网页上划重点时，不妨先在原文旁写一句自己的判断，再让它顺滑地回到你的笔记库。源码见 [GitHub（MIT）](https://github.com/PengheLiu/ContextFlow)，基础扩展在 [Chrome 商店](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm)，完整演示见 [官网 1:29 视频](https://pengheliu.github.io/ContextFlow/#promo-video)。

---

## 7. 掘金技术架构长文大纲 + 完整开篇

- **投稿板块**：前端 / 人工智能（掘金高互动标签：`Chrome扩展` `前端架构` `CSS` `AI Agent` `开源`）
- **定位**：硬核前端与端云/端本地通信工程实践文章，展示真实代码设计与踩坑验证过程。

### 标题

```text
零侵入高亮、1px 避让字形贝塞尔连线与 MV3 安全配对：开源阅读工作台 ContextFlow 架构实践
```

### 完整开篇（可直接作为正文第一段发布）

```markdown
做一个能在任意网页上稳定运行的高亮批注扩展，表面看只需要监听 `mouseup` 再包一层 `<mark>`，真正放到 React/Vue 站点和 40 万字符的 arXiv HTML 论文页里跑一周，才会发现全是深水区：

- 往宿主页面插 `<span>` 会直接破坏虚拟 DOM diff，或者在页面重渲染时被瞬间冲掉；
- 侧栏卡片和原文不在同一视觉平面上，连线如果直接两点拉直线，会斜穿正文字符把读者看晕；
- 如果扩展还想连接本地服务调用本机 Coding Agent 或写入 Obsidian / 思源笔记，API Key 绝不能放进扩展包里，更不能把 `127.0.0.1` 暴露给任意恶意网页。

这篇文章记录我在开发 MIT 开源阅读工作台 **[ContextFlow](https://github.com/PengheLiu/ContextFlow)**（Chrome MV3 扩展 + Electron/Node 桌面配套端）过程中，围绕这四个核心工程问题的真实实现与踩坑实录。想先看最终交互效果的同学，可以先在[产品官网看 1:29 演示视频](https://pengheliu.github.io/ContextFlow/#promo-video)，或者装好[商店扩展](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm)去[练习页](https://pengheliu.github.io/ContextFlow/demo.html)现场试一下。
```

### 技术长文大纲（按模块展开，均对应仓库真实代码）

```markdown
## 一、零 DOM 侵入高亮：CSS Custom Highlight API 在 MV3 ISOLATED World 的实测与性能约束
1. **为什么放弃 `<span>` 包裹**
   - 跨节点选区嵌套地狱、破坏 React/Vue Hydration 与重渲染、触发页面自有 `MutationObserver`。
2. **关键架构实验：ISOLATED World 注册 `CSS.highlights` 到底画不画？**
   - 浏览器规范未明确给出跨 world 绘制保证，且不存在 `getComputedStyle(el, '::highlight(x)')` 可观测接口；
   - 通过独立探针扩展验证 `ISOLATED` 世界的 `CSS.highlights.set(...)` 与 `<mark>` 视觉完全一致，从而确立「单 ISOLATED 内容脚本 + Service Worker 传输隔离」架构，无需暴露 MAIN world 桥接面。
3. **非 DOM 高亮的交互代价与解法**
   - 无法绑定 `click`/`mouseenter`：通过 `document` 级事件 + `caretPositionFromPoint` 反查命中的 Range 集合，重叠时取最短 Range，实现点击定位与收起侧栏时的「悬停即窥 + 四色原地换色」。
4. **417,566 字符 arXiv HTML 页的锚点恢复与性能防线**
   - 页面加载时单遍构建归一化文本索引（`charOffset -> (textNode, nodeOffset)`），避免 N 个高亮重复扫描全文；
   - 参考 W3C Web Annotation Selectors 的三层降级策略：`TextPosition` 快路径 → `TextQuote`（`prefix + exact + suffix`）主力 → 局部窗口 ~10% 编辑距离模糊兜底 → 失败显式标为 `orphan` 不静默丢失；
   - 选区词边界吸附 `snapToWords` 的取舍：只对拉丁字母/数字生效，排除 CJK（避免吞掉整句中文）与连字符/撇号。

## 二、1px 避让字形的贝塞尔空间连线（`src/skill/tether.js` 几何路由）
1. **视觉克制原则**：常态零连线，仅在悬停或双向跳转瞬间通过独立 Shadow DOM 层（`pointer-events: none`、`z-index: 2147483647`）绘制 1px 流动虚线。
2. **避让字形路由算法（`routedTetherPath` vs `bezierPath`）**
   - 判断高亮是否为「行中选区」（右侧仍有同行正文 `trailingOnLine`）或垂直落差较大；
   - 命中时从选区下缘（`src.bottom + 2`）先水平贴行间空白引出至正文列右缘 `columnClearX = blockRight + 8`，再接三次贝塞尔曲线平滑连至侧栏卡片左边框，避免连线斜穿正文字符。
3. **滚动追踪与视口边界降级**
   - 双向跳转后锁定连线 1750ms，通过 `requestAnimationFrame` 逐帧跟随平滑滚动；
   - 当原文滚出视口上方或下方时，自动切换为侧栏左缘毛玻璃方向胶囊（`↑ 原文在上方` / `↓ 原文在下方`）；尊重 `prefers-reduced-motion`。

## 三、MV3 Native Messaging + 本地回环的零密钥泄漏配对
1. **为什么密钥绝不能进 Chrome 扩展**：扩展静态资源边界与恶意页面风险；所有 API Key、Agent 凭据与思源 Token 仅由本地服务持有，扩展只通过 Service Worker 传输 seam（`setTransport`）转发请求，并以自动化测试断言 `token` 绝不出现在 `app.js`。
2. **三道本地服务防线**
   - 精确 Origin 白名单（仅允许精确 `chrome-extension://<id>`，修复通配符 host 段校验漏洞）；
   - 强制自定义头 `X-ContextFlow: 1` 触发 CORS 预检，堵死 `text/plain` 简单 POST 绕过；
   - 动态回环端口 + Bearer token。
3. **短生命周期 Native Host 与竞态安全的弹窗授权**
   - `desktop/native-host.mjs`：Chrome 拉起的短生命周期桥接进程，不持有核心服务，校验协议版本、扩展 ID 白名单后轮询 `/status` 就绪再发起 `/pair`；
   - `desktop/pairing-approval.mjs`：用 `Promise.race` 将系统确认弹窗与请求断连/65 秒超时赛跑，并在最终 `live()` 校验与持久化授权之间不留 `await` 间隙，防止超时或页面取消后仍落盘凭证。

## 四、从 Chat2HTML 到 Chat2Agent：8 款本地 Coding Agent 的统一接入与权限隔离
1. **GUI 桌面端拉起 CLI Agent 的现实坑点**：macOS/Windows GUI 进程缺少终端 Login Shell `PATH`、代理环境变量 `proxyUrl` 透传、各家新版路径与流式事件协议差异（Antigravity `stream-json` 嵌套事件、Kimi Code `~/.kimi-code/bin`、ZCode `--mode guarded`、DeepSeek Harness `0.3.0-rc.1` 等）。
2. **权限显式分离设计**：笔记写入目录 ≠ Agent 读取目录；新接入 Agent 默认 Safe 受限模式，不因连接测试自动升级 Full 权限。

## 五、结语与已知边界
- 附上实测体验入口、MIT 源码仓库（`https://github.com/PengheLiu/ContextFlow`）、坦诚说明未签名桌面端与内置 PDF 限制，欢迎前端与 Agent 方向开发者共同探讨。
```

---

## 8. 知乎高搜索意图问答模板

### 适用高搜索意图问题示例

1. 「Chrome 有哪些好用、能同步到 Obsidian 或思源笔记的网页高亮批注插件？」
2. 「有哪些可以接入本地大模型（Ollama）或 Claude Code / Codex 的浏览器 AI 阅读插件？」
3. 「深度阅读英文长文和 arXiv 论文，有什么不破坏网页排版的批注与笔记工作流？」

### 回答模板（含作者身份透明披露 + 客观竞品对比，直接复制并按具体问题微调首段）

```markdown
> **利益相关披露**：我是开源项目 ContextFlow 的作者。下面会尽量客观地把我自己深度用过的几款主流工具放到同一个维度对比，各有各的最佳适用场景，按你自己的阅读习惯挑最顺手的就行。

如果你只是想「把整篇网页保存下来以后慢慢看」，和你想「在浏览器里边读边批注、追问 AI、并持续同步进自己的本地笔记库」，对应的其实是两套完全不同的工具需求。

### 主流方案客观对比（按核心场景）

| 工具 | 核心强项 | 同步/数据归属 | AI 能力形态 | 最适合谁 |
| --- | --- | --- | --- | --- |
| **Obsidian Web Clipper**（官方） | 轻量、零依赖、自定义模板剪藏整篇文章体验极佳 | 直接写入本地 Obsidian Vault | 模板内可选简单 AI 摘要 | 需要「一次性整篇剪藏」进 Obsidian 的用户 |
| **简悦（SimpRead）** | 阅读模式排版美化极强，生态与自动化导出规则非常成熟 | 支持导出多种笔记软件（部分高级联动需付费/配置同步助手） | 偏阅读器与自动化归档 | 重度依赖「阅读模式」重构杂乱网页排版的读者 |
| **Hypothesis / Glasp** | 公开学术批注与社区共享笔记成熟，社交发现属性强 | 云端账号存储为主，可导出 | 社区高亮发现 + 基础摘要 | 需要公开协同批注、看别人划了哪些重点的读者 |
| **常见侧边栏网页 AI 插件** | 上手门槛最低、开箱内置云端模型，适合快速总结翻译 | 多为云端账号体系，与本地笔记库割裂 | **Chat2HTML**（围绕当前单页正文问答） | 轻度浏览、需要快速扫读总结的日常用户 |
| **ContextFlow**（我开源的） | **零 DOM 侵入高亮**（CSS Highlight API）+ 1px 避让字形连线 + **Chat2Agent**（调用本机 8 款本地 Agent / Ollama 结合个人笔记库问答）+ 单文件持续增量同步 | MIT 开源、本地优先、无云账号；原生同步 Obsidian / Markdown 目录 / 思源笔记 | **Chat2Agent**（可联网检索域外资料 + 按独立授权检索个人笔记库） | 读技术长文/论文、已使用 Obsidian/思源或本机装有本地 Agent 的重度读者 |

### 怎么按需选？

1. **只求「一键整篇剪藏进 Obsidian」**：直接装官方 **Obsidian Web Clipper**，最轻、零学习成本。
2. **特别在意「把丑网页变成干净阅读模式」**：优先看 **简悦**。
3. **希望在原网页上原位批注 + 同一篇文章持续增量同步 + 调用本机 Agent 串联旧笔记**：可以试试我开源的 **ContextFlow**。

### 如果你想试用 ContextFlow，先了解它的特点和边界

- **只装扩展就能用的部分（零配置、免账号）**：四色零侵入高亮（不改网页 DOM、不破坏 React/Vue 排版）、原位图文批注、收起侧栏悬停换色、边缘批注热力标尺 + `Alt+[` / `Alt+]` 键盘巡览、离线阅读库全文检索、Markdown 导出以及 32 MB 本地 JSON 备份。
- **按需装配套桌面端解锁的部分**：
  - 同一篇文章的批注、截图与 AI 问答持续增量同步到 **Obsidian、本地 Markdown 目录或思源笔记**（仅同步笔记无需配置 AI）；
  - 一键调用本机已发现的 **Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi** 等 8 款本地 Agent，或自有 API / Ollama，联网查域外资料并结合你单独授权的笔记目录回答问题。
- **提前说清楚几个不足，避免白折腾**：
  - 不支持 Chrome 内置 PDF 阅读器（看论文建议打开 arXiv 的 `/html/` 版本）；
  - 扩展不内置免费模型额度，AI 能力依赖你自己的 API、Ollama 或本地 Agent；
  - 个人开源项目的 macOS / Windows 桌面安装包（v1.1.7）目前没有购买商业签名与 Apple 公证，首次启动会触发系统拦截，需要按官网指引通过系统「仍要打开 / 仍要运行」放行（切勿关闭系统保护）。

**相关入口（完全 MIT 开源）：**
- 1 分 29 秒功能演示视频：https://pengheliu.github.io/ContextFlow/#promo-video
- Chrome 商店安装：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 免配置练习页：https://pengheliu.github.io/ContextFlow/demo.html
- GitHub 源码：https://github.com/PengheLiu/ContextFlow

![ContextFlow 空间化阅读界面](https://raw.githubusercontent.com/PengheLiu/ContextFlow/main/store/media/01-spatial-reading.png)

如果大家在「网页阅读 → 本地笔记库」这套流程里还有其他卡点，欢迎评论区交流，我也一直根据真实反馈在做迭代。
```

---

## 9. 即刻（2 条 Build-in-Public 动态）

> **发布建议**：即刻偏好真诚、有细节的个人开发者碎碎念，配 1–2 张高清实拍图或 15–30 秒录屏效果最好；可发在「独立开发者」「AI 产品」「效率工具」等相关圈子。

### 动态 1 · 交互细节与工程洁癖（建议配图：`01-spatial-reading.png`）

```text
做开源阅读扩展 ContextFlow 的时候，为了「不打扰阅读」死磕了一个很小的细节：

很多高亮插件会在网页里硬插 <span>，遇到 React 页面容易排版错乱；展开侧栏后，正文和右侧批注又隔着一段距离，眼睛来回找很累。

后来改成两件事：
1. 高亮全走浏览器原生的 CSS Custom Highlight API，完全不碰原网页 DOM；
2. 展开侧栏时，只在鼠标悬停或跳转瞬间画一条 1px 极细贝塞尔虚线——而且如果高亮在段落中间，线条会先沿着行间空白绕出正文列，再弯向侧栏卡片，绝不斜穿正在读的字。收起侧栏也能直接悬停速览和四色换色。

有时候工具顺不顺手，差的真不是多加十个功能，而是「不需要时彻底隐身，需要时刚好出现」。

MIT 开源，Chrome 商店刚通过 1.1.7，官网有个免配置练习页和 1:29 演示视频：
https://pengheliu.github.io/ContextFlow/#promo-video
```

### 动态 2 · 范式思考与独立开发复盘（建议配图：`02-chat2agent.png` + `04-seamless-obsidian-sync.png`）

```text
独立维护 ContextFlow 到 v1.1.7，越来越确定一件事：网页侧的 AI 阅读插件，停在「Chat2HTML」已经到头了。

只把当前网页文本塞给模型做摘要，一旦遇到「这和我以前记过的笔记冲突在哪？」或者「最新论文怎么评价这个方案？」，单页 AI 根本接不住。

这一版把本地桌面端补齐了 macOS（ARM64/Intel）和 Windows（x64/ARM64）四端包，把本机 8 款本地 Coding Agent（Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi）全量实测跑通，加上 Obsidian / Markdown / 思源笔记的单文件持续增量同步——让浏览器只管安静阅读，把域外搜索和本地笔记库检索交给本机已经装好的 Agent。

顺便踩了个真实小坑：上周 1.1.7 第一次提 Chrome 商店被 Yellow Argon 规则打回，原因居然是商店说明里列了第三方 Agent 品牌清单。老老实实删掉品牌枚举重新送审，当天就通过上线了。

全套 MIT 开源、本地优先、无云账号，欢迎即友试用提建议：
https://github.com/PengheLiu/ContextFlow
```

---

## 10. 小红书（3 组零外链痛点图文 / 短视频文案）

> **小红书铁律**：正文与图片中**严禁出现任何 URL 链接、域名、公众号或二维码**（极易限流或判违规），统一用自然口吻引导读者去 Chrome 应用商店或 GitHub 搜索 **`ContextFlow`**。

---

### 小红书文案 1 · 论文 & 英文长文党痛点图文（5 页图文）

- **标题**：`读完英文长文/论文全忘光？这个免费开源插件救了我`
- **封面大字**：`浏览器读长文/论文｜为什么你总是划完就忘？`
- **配图分镜（5 页）**：
  - P1：封面对比图（左：密密麻麻标签页 + 复制粘贴崩溃；右：`01-spatial-reading.png` 清爽原位高亮 + 1px 虚线连线）
  - P2：痛点页「传统高亮插件改坏网页排版 + 批注散落各处」
  - P3：功能特写「零 DOM 侵入四色高亮 + 悬停换色微卡 + 右缘批注热力标尺」
  - P4：核心亮点「1px 避让字形空间连线 + `Alt+[` / `Alt+]` 键盘巡览，一秒找回上下文」
  - P5：收尾页「全免费 MIT 开源｜无账号无遥测｜本地离线阅读库 + 一键导出 Markdown」

#### 正文（零外链，直接复制）

```text
每次在浏览器里啃英文长文或者 arXiv HTML 论文，是不是都这样👇
划了一堆重点，关掉标签页全忘光；想记点自己的思考，切去笔记软件复制粘贴两分钟，阅读心流直接断掉😭

最近把自己一直打磨的免费开源 Chrome 插件打磨到了 1.1.7，专治「读了等于没读」：

✨ 1. 不破坏网页排版的四色高亮
不用传统插件那种往网页里塞标签的做法，刷新页面高亮稳稳恢复，React/Vue 技术博客也不会被搞乱。

✨ 2. 一条会「绕开文字」的 1px 空间虚线
平时界面干干净净；鼠标移到高亮或批注上，才会安静拉出一条 1px 极细虚线，自动绕开同行正文，把原文和侧栏卡片连起来！侧栏收起时也能直接悬停看批注、原地换颜色。

✨ 3. 长文巡览神器：热力标尺 + 快捷键
页面右边缘有一条极细的批注分布标尺，哪里划过重点一眼定位，按 Alt+[ 和 Alt+] 就能像翻书一样逐条回看。

✨ 4. 本地优先，离线也能全文搜
不需要注册账号、没有广告和云端追踪，所有批注和截图都存在本地阅读库，读完一键导出带来源的 Markdown，还能直接同步回 Obsidian、本地目录或思源笔记。

✅ 免费且完全开源（MIT）
🔍 感兴趣的朋友可以直接在 Chrome 应用商店或 GitHub 搜索「ContextFlow」体验，仅装扩展就能用基础高亮、批注和 Markdown 导出！

#论文阅读神器 #效率工具推荐 #Chrome插件 #Obsidian #思源笔记 #开源项目 #深度学习方法 #科研日常
```

---

### 小红书文案 2 · Obsidian / 思源笔记重度用户痛点图文（5 页图文）

- **标题**：`求求了！别再边看网页边复制粘贴进 Obsidian 了`
- **封面大字**：`网页阅读 → Obsidian｜零搬运同步流`
- **配图分镜（5 页）**：
  - P1：封面图（`04-seamless-obsidian-sync.png` 特写）
  - P2：痛点拆解「普通整篇剪藏 = 笔记库堆满未读垃圾；分次读同一篇 = 重复生成好几个文件」
  - P3：解法 1「在原文旁写判断、贴截图，只保留真正有价值的上下文」
  - P4：解法 2「一篇文章持续更新同一份 Markdown 文件，Obsidian / 思源 / 本地目录都支持」
  - P5：进阶玩法「还能单独授权只读目录，让本地 AI 结合你过去的笔记一起回答新文章问题」

#### 正文（零外链，直接复制）

```text
用 Obsidian 和思源笔记的朋友，你们有没有过同款烦恼：
用剪藏插件把整篇网页一键存进库里，结果三个月过去一篇都没再打开过；
如果只摘录重点，边看网页边切窗口复制粘贴、手工补来源链接，整理成本比看文章还高🥲

我现在用的是这套「浏览器原位批注 + 单文件持续同步」流程，体验顺滑太多了：

📌 第一步：在网页原文旁直接留判断
读到关键段落就地四色高亮、写批注、粘截图，不用切窗口。

📌 第二步：同一篇文章，持续更新同一份笔记
连上配套本地桌面端后，点一下同步（也可以开批注后自动同步），原文摘录、你的批注、来源链接会自动按结构汇总到 Obsidian、本地 Markdown 文件夹或思源笔记里的同一份文件！今天读一半、明天补两条思考，不会生成一堆重复文件，也不需要配置任何 AI。

📌 第三步（进阶）：让旧笔记参与新阅读
如果电脑里本来就装了 Claude Code、Codex、OpenCode 这类本地 Agent，或者本地跑着 Ollama，可以单独授权读取你的笔记目录——读新文章遇到疑问时，AI 不只看当前网页，还能结合你以前记过的笔记帮你对比观点！

全套开源免费、本地优先、没有云账号。
🔍 去 Chrome 应用商店或 GitHub 搜「ContextFlow」就能找到（只用高亮和 Markdown 导出连桌面端都不用装）。

#Obsidian #思源笔记 #个人知识管理 #第二大脑 #Markdown #开源工具 #Chrome扩展 #阅读笔记
```

---

### 小红书文案 3 · 极客 / AI 进阶用户短视频口播脚本（45 秒，竖屏适配）

- **标题**：`为什么你装的网页 AI 总结插件，越用越鸡肋？`
- **画面来源**：直接使用 `promo.mp4` 竖屏裁切/画中画展示（前 10 秒痛点对照 + 中 25 秒实机演示原位批注与 Chat2Agent 8 款本地 Agent + 后 10 秒一键同步 Obsidian 结尾）

#### 45 秒口播文案（零外链，直接照念）

```text
【00-08s · 强痛点开场】
有没有发现，市面上大部分网页 AI 插件，其实都卡在「Chat2HTML」的死胡同里？

【08-18s · 拆解本质】
它们只能盯着当前这一页的正文给你写三段套话摘要。一旦你想问：「这个观点和最新研究有什么冲突？」「和我自己笔记库里去年记的思路差在哪？」单页 AI 根本答不上来。

【18-32s · 解决方案演示】
所以我开源了一个本地优先的浏览器阅读工作台，把阅读从 Chat2HTML 升级成了 Chat2Agent。
平时在网页上零侵入高亮、写批注、用 1px 极细虚线连起原文和边栏；遇到真问题，直接调用你电脑里本来就装好的 Claude Code、Codex、OpenCode、Kimi Code 等 8 款本地 Agent，或者本地 Ollama——既能联网查域外资料，也能按你单独授权的目录翻查你的旧笔记。

【32-45s · 闭环 + 自然搜索引导】
读完点一下，原文、批注、AI 问答直接增量同步回 Obsidian、本地 Markdown 或思源笔记，一篇文章持续更新同一份文件。
全套 MIT 开源、无账号无遥测，感兴趣直接去 Chrome 商店或者 GitHub 搜「ContextFlow」就能免费用。

#AIAgent #ClaudeCode #本地大模型 #Chrome插件 #开源软件 #知识管理 #Obsidian #程序员效率工具
```

---

## 11. B站（3 条视频分镜与完整标题 / 标签 / 简介）

> **素材基础**：基于仓库现有 `assets/promo/promo.mp4`（实测精确时长 `89.03s` / `1:29`，1920×1080，30fps，含真人语音讲解与字幕）进行直接首发与二次精准剪辑，零重拍成本！

### 现有 `1:29` 原片真实时间轴参考

| 时间段 | 画面与字幕内容 |
| --- | --- |
| `00:00 - 00:05` | 开场痛点提问：每天在浏览器里读论文、文档与长文？ |
| `00:05 - 00:13` | 痛点 1：反复切窗复制粘贴，读完懒得整理归档 |
| `00:13 - 00:21` | 痛点 2：传统 Chat2HTML 插件困在单页孤岛，域外资料与历史笔记无从下手 |
| `00:21 - 00:29` | 理念揭示：ContextFlow — 从 Chat2HTML 升级到 Chat2Agent |
| `00:29 - 00:37` | 演示 1：零侵入原文高亮、原位批注，实时收录右侧阅读边栏 |
| `00:37 - 00:45` | 演示 2：收起侧栏悬停回看、四色即点即换、边缘批注热力标尺 |
| `00:45 - 00:49` | 演示 3：展开边栏 1px 避让字形极细虚线空间连线 |
| `00:49 - 00:57` | 演示 4：就地发起 Chat2Agent（域外检索 + 授权本地笔记库问答） |
| `00:57 - 01:13` | 演示 5：配套桌面端自动发现 8 款本地 Agent + 自有 API / Ollama（macOS & Windows） |
| `01:13 - 01:21` | 演示 6：一键无缝同步 Obsidian / 本地 Markdown，自动归档 |
| `01:21 - 01:29` | 品牌收尾：读过的，成为自己的理解（免费开源 · 本地优先） |

---

### B站视频 1 · 完整首发版（直接使用原片 `00:00–01:29`）

- **推荐分区**：科技 → 软件应用 / 计算机技术
- **封面**：直接使用 `assets/promo/readme-video-cover.jpg`（可叠加醒目大字：`告别 Chat2HTML｜8 款本地 Agent 接入浏览器阅读`）
- **标题**：`别再只和当前网页聊天了！我开源了一个能调用本地 8 款 AI Agent 的 Chrome 深度阅读工作台`
- **标签**：`Chrome插件` `开源项目` `AI Agent` `Claude Code` `Obsidian` `思源笔记` `效率工具` `本地优先` `知识管理` `论文阅读`

#### 简介（直接复制）

```text
每天在浏览器里读论文、技术文档和长文，你是不是也受够了：
1）边读边切窗口复制粘贴，读完懒得整理；
2）传统网页 AI 插件停留在「Chat2HTML」，只能盯着当前单页孤立作答，查不了域外资料，也看不到你过去的笔记？

于是我做了一个完全免费、MIT 开源、本地优先的浏览器深度阅读工作台 ContextFlow（v1.1.7），把网页阅读从 Chat2HTML 升级为 Chat2Agent！

【视频章节】
00:00 深度阅读者的两个老大难
00:13 为什么传统「Chat2HTML」插件不够用
00:21 ContextFlow：升级为 Chat2Agent
00:29 零 DOM 侵入高亮、原位批注与右侧阅读边栏
00:37 收起侧栏悬停换色与边缘批注热力标尺
00:45 1px 避让字形空间虚线指引
00:49 Chat2Agent：联网检索域外资料 + 串联本地知识库
00:57 8 款本地 Agent 实测接入（macOS / Windows）
01:13 一键无缝同步 Obsidian / Markdown / 思源笔记
01:21 总结与开源获取方式

【核心特性】
- 仅装扩展即可用：零 DOM 侵入四色高亮（CSS Custom Highlight API）、1px 避让虚线、悬停换色微卡、边缘热力标尺、Alt+[/] 键盘巡览、离线阅读库、Markdown 导出、32 MB JSON 备份。
- 可选配套桌面端：自动发现本机 8 款本地 Agent（Claude Code、Codex、Antigravity、DeepSeek Harness、OpenCode、Kimi Code、ZCode、Pi）与 Ollama / 自有 API；一键增量同步至 Obsidian、本地 Markdown 目录或思源笔记（一篇文章持续更新同一份文件）。
- 隐私与透明说明：MIT 开源、无云账号、无遥测；笔记写入目录与 Agent 读取目录严格分离。当前桌面端独立安装包未购商业签名，首次打开请按官网指引通过系统官方放行（切勿关闭系统保护）。

【相关链接】
- GitHub 开源地址：https://github.com/PengheLiu/ContextFlow
- Chrome 商店安装：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
- 官网 & 免配置练习页：https://pengheliu.github.io/ContextFlow/
- 桌面端下载（macOS / Windows）：https://pengheliu.github.io/ContextFlow/download.html

觉得有帮助欢迎一键三连支持开源项目，有任何兼容或体验建议欢迎评论区或 GitHub Issue 留言！
```

#### 置顶评论模板

```text
感谢观看！放一下直达入口（全套 MIT 开源免费，无云端账号）：
1. Chrome 商店直装（基础高亮/批注/Markdown 导出免配置）：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
2. 装完可直接试手的免配置练习页：https://pengheliu.github.io/ContextFlow/demo.html
3. 桌面配套端下载（macOS ARM64/Intel + Windows x64/ARM64，解锁 8 款本地 Agent 与 Obsidian/思源同步）：https://pengheliu.github.io/ContextFlow/download.html
4. GitHub 源码（欢迎点 Star / 提 Issue）：https://github.com/PengheLiu/ContextFlow
```

---

### B站视频 2 · 痛点反转型快剪（约 46 秒，适合 Story / 推荐流冷启动）

- **剪辑方案**：从 `promo.mp4` 精准裁取 4 段拼接（总长 ~46s）：
  1. `00:13 - 00:29`（16s）：痛点直击「传统 Chat2HTML 插件困在单页孤岛 → 升级 Chat2Agent」
  2. `00:49 - 01:13`（24s）：就地发起 Chat2Agent + 8 款本地 Agent 桌面端一键接入
  3. `01:21 - 01:27`（6s）：开源本地优先收尾定版
- **标题**：`【45秒看懂】传统网页 AI 插件的死胡同：为什么你需要从 Chat2HTML 升级到 Chat2Agent？`
- **标签**：`AI Agent` `Claude Code` `Codex` `OpenCode` `Chrome插件` `开源` `大模型` `效率神器`

#### 简介（直接复制）

```text
装了一堆网页 AI 总结插件，最后发现它们只能盯着当前单页 HTML 复述要点？
如果电脑里本来就有 Claude Code、Codex、OpenCode、DeepSeek Harness、Kimi Code、Antigravity、ZCode、Pi 这些本地 Agent，不如直接把它们请进浏览器阅读现场！

ContextFlow（MIT 开源 · 本地优先）：
- 浏览器内零侵入高亮批注 + 就地发起 Chat2Agent
- 借用本地 Agent 联网搜寻域外资料 + 独立授权检索个人本地笔记库
- 读完一键同步 Obsidian / Markdown / 思源笔记

完整 1:29 演示与下载入口：https://pengheliu.github.io/ContextFlow/#promo-video
GitHub 源码：https://github.com/PengheLiu/ContextFlow
Chrome 商店：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
```

---

### B站视频 3 · Obsidian / 笔记党零搬运工作流快剪（约 52 秒）

- **剪辑方案**：从 `promo.mp4` 精准裁取 4 段拼接（总长 ~52s）：
  1. `00:05 - 00:13`（8s）：痛点切入「边读网页边切窗复制粘贴，读完懒得归档」
  2. `00:29 - 00:49`（20s）：零侵入四色高亮 + 悬停换色微卡 + 热力标尺 + 1px 避让字形空间虚线
  3. `01:13 - 01:29`（16s）：一键无缝同步 Obsidian / 本地 Markdown + 开源收尾（可加 8s 结尾字幕卡提示练习页）
- **标题**：`告别边看网页边复制粘贴！开源 Chrome 零侵入高亮 + 1px 空间连线 + 一键增量同步 Obsidian`
- **标签**：`Obsidian` `思源笔记` `Markdown` `Chrome插件` `知识管理` `开源项目` `论文笔记` `效率工具`

#### 简介（直接复制）

```text
用 Obsidian、思源笔记或纯本地 Markdown 记阅读笔记，最怕的不是没工具剪藏，而是「剪藏完一堆重复整页网页，真正的思考和批注却散在别处」。

开源本地优先阅读工作台 ContextFlow 的解法：
- 零 DOM 侵入四色高亮（CSS Custom Highlight API），不破坏原网页排版
- 1px 避让字形贝塞尔虚线，只在悬停/跳转时安静连接原文与侧栏卡片
- 收起侧栏也能悬停速览换色，附带边缘热力标尺 + Alt+[/] 键盘巡览
- 同一篇文章的批注、截图与来源持续增量同步回 Obsidian / Markdown / 思源笔记同一份文件（仅同步笔记无需配置 AI）

Chrome 商店安装：https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm
免配置练习页：https://pengheliu.github.io/ContextFlow/demo.html
桌面端下载（macOS / Windows）：https://pengheliu.github.io/ContextFlow/download.html
GitHub 源码（MIT）：https://github.com/PengheLiu/ContextFlow
```

---

## 12. GitHub Issue #1（`@Lynne515`）温暖感谢回复草稿

- **对应页面**：`https://github.com/PengheLiu/ContextFlow/issues/1`
- **背景核实**：`@Lynne515` 于 2026 年 9 月用英文发了仓库的第一条社区鼓励 Issue（标题 `what a awsome plugin`，正文 `👍🏻`），作者此前已回复过 `Thanks!`。因此补充回复优先使用自然、真诚的**英文**（下方附中文对照方便核对语感），完全无强迫感。

### 直接可粘贴回复（英文原稿）

```markdown
Hi @Lynne515 — just wanted to circle back and thank you again for dropping the very first bit of encouragement on this repo back in September. That genuinely kept me going through a lot of late-night iterations.

A lot has landed since then, and **v1.1.7** is now live on the Chrome Web Store and GitHub Releases:
- **Spatial reading polish**: 1px hairline Bézier tether that routes around inline text instead of crossing glyphs, hover-peek cards with instant 4-color recoloring when the sidebar is collapsed, an edge minimap rail, and `Alt+[` / `Alt+]` stepping.
- **Chat2Agent upgrade**: optional desktop companion (macOS ARM64/Intel & Windows x64/ARM64) supporting 8 local coding agents (`Claude Code`, `Codex`, `Antigravity`, `DeepSeek Harness`, `OpenCode`, `Kimi Code`, `ZCode`, `Pi`) plus BYOK APIs & Ollama, alongside continuous single-file sync to Obsidian, local Markdown folders, and SiYuan.

If you're still using ContextFlow and get a chance to try v1.1.7, I'd love to hear how it holds up in your daily reading — or if anything feels rough around the edges. And if it's been helpful, leaving a quick honest review on the [Chrome Web Store](https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm) would really help other readers discover it (zero pressure at all!).

Thanks again for being here from the very beginning!
```

### 中文语感对照（仅供作者核对，不必贴出）

> 嗨 @Lynne515 — 特地回来再次感谢你九月时在仓库留下的第一条鼓励，那条留言真的给了我很多继续深夜打磨的动力。
> 从那以后项目更新了不少，现在 **v1.1.7** 已经在 Chrome 商店和 GitHub Releases 正式上线了（列举 1px 避让字形连线、悬停换色、边缘热力标尺、Chat2Agent 8 款本地 Agent 与 Obsidian/Markdown/思源同步）。
> 如果你还在用 ContextFlow 并且有空体验 1.1.7，非常欢迎告诉我日常阅读里用起来顺不顺手、还有哪些糙的地方。如果它确实帮到了你，方便的时候在 Chrome 商店留一条真实评价会很帮助更多读者发现它（完全没有任何压力！）。再次感谢从一开始就在这里支持！
