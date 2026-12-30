# 2.0.0 审核指引与提交回执

**2026-12-30** 已将冻结扩展包 `contextflow-chrome-2.0.0.zip`（17 个文件，含 `offscreen.js/html`、`reauth.js/html` 与 `_locales/{en,zh_CN}/messages.json`，SHA-256 `cdbdd4c8392c0e0561bc9a551b301494c200741bca45ff810b20a74e12094d16`）同步提交至两大扩展商店，并在提审前将更新后的 `v2.0` 隐私政策部署上线至官网（`gh-pages@760fc453`）：
- **Chrome Web Store（2.0.0 · 待审核）**：**2026-12-30 14:51（北京时间 / `2026-12-30T06:51Z`）** 向原条目（`aemncphfnlpbhlddifhohpgegejjejfm`）提交 **2.0.0** 更新，后台已核实为 **状态：待审核**（审核通过后自动发布）。在公开页核实 2.0.0 上线前，`product/release.json` 的 `publishedExtension` 与官网 `store/updates.json` 保持已核实的公开版本 **1.2.2**。
- **Microsoft Edge Add-ons 商店（2.0.0 · In review）**：**2026-12-30 14:58（北京时间 / `2026-12-30T06:58Z`）** 向已上线条目（Store ID：`0RDCKF19HDJ9` / CRX ID：`ccfceamocjajbcjaaghhkelkhimhgfnb`）提交 **2.0.0** 更新（Submission ID：`1152921505702889035`），Partner Center 后台已核实为 **UPDATE - Version 2.0.0 · In review**（同时 `1.2.2` 保持 **Live**）。
- **Obsidian 官方社区插件（`contextflow-reading`）**：**1.0.1** 已通过自动审校并上线公开目录（`https://community.obsidian.md/plugins/contextflow-reading`，截至 12/30 累计 17 次官方目录下载）；同日已发布 **1.0.2**（`https://github.com/PengheLiu/obsidian-contextflow-reading/releases/tag/1.0.2`），在设置页与 README 中新增 Microsoft Edge Add-ons 直装入口。

**2.0.0 核心变更与实机验收**：零桌面端直连模式（浏览器 File System Access 单文件直写 Obsidian / 本地 Markdown + 离屏离线双语 BM25 **Vault Radar** 旧笔记共鸣 + 直连本机 Ollama / LM Studio / 自有 HTTPS AI 流式问答 + 直连本机思源笔记内核），同时将 `nativeMessaging` 迁入 `optional_permissions` 消除安装期高危警告，并保留可选桌面端 8 款本地 CLI Agent 完整兼容。冻结包 `contextflow-chrome-2.0.0.zip` 已通过真实 Chromium（Google Chrome for Testing）零桌面端端到端验收（`test/v2-browser-e2e.test.mjs` 5/5 通过）。

历史审核记录：
- **1.2.2**：Chrome（2026-12-28 14:43 送审，2026-12-29 过审发布）与 Edge（2026-12-28 17:22 首次送审，2026-12-30 核实过审发布），SHA-256 `4cc99fb1dadc949c83e63e72282e98dabd03bf39d1a0f0b3e20cbdc1de91dfe7`。
- **1.2.1**：2026-12-20 21:32 送审，2026-12-21 过审发布，SHA-256 `fb16c8029b2ac64f321aa2c4f89c567aaeef95b39f791b2c303a571889cdb94d`。
- **1.2.0**：2026-12-19 09:36 送审，当日过审发布，SHA-256 `0cdf9381014b901fcba0552db55422830d05208a0ff26ff16e934cc81df58599`；桌面客户端独立安装包保持已公开的 **1.2.0**。更早回执见[发布准备清单](../docs/RELEASE_READINESS.md)和 [1.1.1 审核归档](./archive/REVIEW_INSTRUCTIONS_1_1_1.md)。

审核测试说明如下（314 字），用户名与密码字段留空。

## 可粘贴说明

无需账号或桌面端即可测试 v2.0 全部核心与零桌面直连功能：1. 打开 https://pengheliu.github.io/ContextFlow/demo.html 拖选正文点「批注」写下内容或贴图，刷新确认保留；侧栏可导出 Markdown、生成卡片或发往 Obsidian，并在阅读库全文检索与备份。2. 打开扩展设置页「连接与设置」可测试 3 张零桌面直连卡片：选定本地文件夹体验单文件同步与离线 Vault Radar（offscreen）、直连本地回环或自有 HTTPS 模型（回环 DNR 与按需域名授权）及思源直连。3. 切换中英文验证双语；在已打开网页点图标验证按需注入；nativeMessaging 为按需可选权限；卸载跳转无参数静态 feedback.html。

## 权限与远程代码理由

- `activeTab` 与 `scripting`：仅在用户主动点击浏览器工具栏的 ContextFlow 图标、且当前标签页为安装前已打开的普通 `http/https` 网页时，向该当前标签页注入已随包打包的本地 `app.js`，避免用户刷新页面；不会在后台静默向其他标签页注入或读取未激活页面。
- `alarms`：定期检查官方公开版本清单，最多每 6 小时自动检查一次，发现已发布新版后提示更新。任务不调用 AI、不发送阅读内容或凭据，不自动重载扩展或刷新阅读页面。
- `https://pengheliu.github.io/ContextFlow/*`：仅读取固定公开 JSON `https://pengheliu.github.io/ContextFlow/updates.json`。请求不附带文章、笔记、密钥、配对凭据或设备标识；校验响应中的版本、平台和固定目标网址，不下载或执行远程代码。
- `storage`：保存站点偏好、本机配对凭证和版本检查结果；凭证只向受信任的扩展上下文开放，不使用 Chrome 同步存储。阅读记录和图片位于扩展自己的 IndexedDB。
- `nativeMessaging`：在用户主动点击连接后，唤醒本机 ContextFlow 客户端并由客户端确认该浏览器授权。不用于任意命令执行，不遍历其他 Chrome 用户配置，不读取浏览器历史；基础功能无需桌面端。
- `http://127.0.0.1/*`：受配对认证的本机回环连接（支持动态端口以防 7317 冲突），用于用户自己的本地 AI 问答及笔记同步；不是开发者远程采集端点。
- 卸载跳转 URL：`chrome.runtime.setUninstallURL` 固定指向纯静态零脚本、无任何查询参数的 `https://pengheliu.github.io/ContextFlow/feedback.html`，不携带设备标识、使用统计或任何用户数据。
- 不使用远程代码。所有脚本、中英双语消息表与 Markdown / 数学渲染依赖均随 ZIP 打包；公开版本 JSON 和 AI 回答只作为数据处理，不通过 `eval`、远程脚本或动态远程导入执行。

## 提交前及提交后核对

- 原商店 ID 为 `aemncphfnlpbhlddifhohpgegejjejfm`。已核对上传包版本（1.2.1）、13 个文件（含 `_locales/en` 与 `_locales/zh_CN`）、SHA-256 `fb16c8029b2ac64f321aa2c4f89c567aaeef95b39f791b2c303a571889cdb94d`，以及 manifest 无 `key` 和维护者凭据。
- manifest 权限与 1.1.7 完全一致（`storage`、`nativeMessaging`、`alarms`、`activeTab`、`scripting`、`http://127.0.0.1/*`、`https://pengheliu.github.io/ContextFlow/*`），新增 `default_locale: "en"`。
- 已复核中英文商店说明、测试说明与宣传图无第三方 AI 品牌关键字枚举，规避垃圾内容与商店排名政策风险。
- 隐私政策为 https://pengheliu.github.io/ContextFlow/privacy.html 。网站内容、功能涉及的 URL / 标题及认证信息按真实用途披露；不勾选“不处理任何用户数据”，不宣称所有 AI 请求离线，也不提供私人账号、API key、配对码或本地服务凭据。
- 提交审核并获得后台确认前不写“已提交”；审核通过并在公开商店页面核实后再更新 `publishedExtension.version` 和官网更新清单。
