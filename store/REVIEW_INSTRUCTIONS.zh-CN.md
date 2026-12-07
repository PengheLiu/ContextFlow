# 1.1.6 审核指引

2026-12-07 11:04（北京时间），1.1.6 已在 ContextFlow 原商店条目提交审核。后台状态显示「状态：待审核」与「该草稿尚待审核。」，审核包版本为 1.1.6，提交时勾选「在“ContextFlow”通过审核后自动发布它」。官网更新清单当前记录商店已核实公开的 **1.1.5**。

冻结功能源码为 `7bc7036496125ce4f69ca9e720b847de8dcbb600`。上传文件为 `contextflow-chrome-1.1.6.zip`，SHA-256 为 `7dccc01ddf4cf796e0593a442425fa7db0d02f51ceb4adf5d63a8631ebef0900`。本版改动和验证范围见[更新说明](../docs/RELEASE_1_1_6.md)和[发布准备清单](../docs/RELEASE_READINESS.md)。

历史回执见[发布准备清单](../docs/RELEASE_READINESS.md)和 [1.1.1 审核归档](./archive/REVIEW_INSTRUCTIONS_1_1_1.md)。

后台保存的审核说明如下，用户名与密码字段留空。相比公开版 1.1.5，本版新增 `activeTab`、`scripting` 权限并将本机回环主机权限由 `http://127.0.0.1:7317/*` 放宽为 `http://127.0.0.1/*` 以支持动态本地端口。

## 可粘贴说明

无需账号即可测试基础功能。打开 https://pengheliu.github.io/ContextFlow/demo.html ，选中正文点「批注」，写下内容或贴图，刷新确认保留；侧栏可一键导出 Markdown。点击「我的阅读库」搜索关键词，可看到列表与预览实时高亮及上下匹配跳转。安装后在已有普通网页点击扩展图标可即时注入激活（仅当前标签页，使用 activeTab 与 scripting）。可选 AI / 同步测试：从 https://pengheliu.github.io/ContextFlow/download.html 安装 Mac ARM64 桌面端（需 macOS 13.5+，未签名/未公证），在侧栏点「开启 AI / 同步」并在桌面端点击「允许连接」，可一键启用本机 Agent 或模型，体验流式解释、翻译与批注自动同步。

## 权限与远程代码理由

- `activeTab` 与 `scripting`：仅在用户主动点击浏览器工具栏的 ContextFlow 图标、且当前标签页为安装前已打开的普通 `http/https` 网页时，向该当前标签页注入已随包打包的本地 `app.js`，避免用户刷新页面；不会在后台静默向其他标签页注入或读取未激活页面。
- `alarms`：定期检查官方公开版本清单，最多每 6 小时自动检查一次，发现已发布新版后提示更新。任务不调用 AI、不发送阅读内容或凭据，不自动重载扩展或刷新阅读页面。
- `https://pengheliu.github.io/ContextFlow/*`：仅读取固定公开 JSON `https://pengheliu.github.io/ContextFlow/updates.json`。请求不附带文章、笔记、密钥、配对凭据或设备标识；校验响应中的版本、平台和固定目标网址，不下载或执行远程代码。
- `storage`：保存站点偏好、本机配对凭证和版本检查结果；凭证只向受信任的扩展上下文开放，不使用 Chrome 同步存储。阅读记录和图片位于扩展自己的 IndexedDB。
- `nativeMessaging`：在用户主动点击连接后，唤醒本机 ContextFlow 客户端并由客户端确认该浏览器授权。不用于任意命令执行，不遍历其他 Chrome 用户配置，不读取浏览器历史；基础功能无需桌面端。
- `http://127.0.0.1/*`：受配对认证的本机回环连接（支持动态端口以防 7317 冲突），用于用户自己的 AI、Agent 及笔记同步；不是开发者远程采集端点。
- 不使用远程代码。所有脚本与 Markdown / 数学渲染依赖均随 ZIP 打包；公开版本 JSON 和 AI 回答只作为数据处理，不通过 `eval`、远程脚本或动态远程导入执行。

## 提交前及提交后核对

- 原商店 ID 为 `aemncphfnlpbhlddifhohpgegejjejfm`。已核对上传包版本（1.1.6）、11 个顶层文件、SHA-256，以及 manifest 无 `key` 和维护者凭据。
- 在 Chrome 开发者控制台的「隐私权做法」中补充说明 `activeTab`、`scripting` 与 `http://127.0.0.1/*` 权限理由。
- 隐私政策为 https://pengheliu.github.io/ContextFlow/privacy.html 。网站内容、功能涉及的 URL / 标题及认证信息按真实用途披露；不勾选“不处理任何用户数据”，不宣称所有 AI 请求离线，也不提供私人账号、API key、配对码或 Agent 凭据。
- 保存后台审核说明，在原条目提交审核。提交后核对 **1.1.6** 和审核状态。
- 实际公开后再更新 `publishedExtension.version` 和官网更新清单。
