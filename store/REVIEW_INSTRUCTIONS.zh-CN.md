# 1.2.2 审核指引与提交回执

本次已向原 Chrome 应用商店条目（ID：`aemncphfnlpbhlddifhohpgegejjejfm`）提交的 **1.2.2** 扩展更新（**2026-12-28 14:43** 送审）已于 **2026-12-29** 通过审核并公开发布，**2026-12-30** 已在公开商店页面核实生效；`product/release.json` 的 `publishedExtension` 与官网 `store/updates.json` 已同步至 **1.2.2**；桌面客户端独立安装包保持已公开的 **1.2.0**。

另外两项官方分发渠道亦于 **2026-12-30** 核实公开发布上线：
- **Microsoft Edge Add-ons 商店（1.2.2 · 已公开发布）**：**2026-12-28 17:22** 使用同一冻结扩展包 `contextflow-chrome-1.2.2.zip`（SHA-256 `4cc99fb1dadc949c83e63e72282e98dabd03bf39d1a0f0b3e20cbdc1de91dfe7`）完成首次提审，**2026-12-30** 核实通过审核并上线公开页面 `https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb`（HTTP 200，Store ID：`0RDCKF19HDJ9`，CRX ID：`ccfceamocjajbcjaaghhkelkhimhgfnb`，Product ID：`dc5988b2-4356-4c7b-9c33-c2f66d0965a0`，覆盖 241 个市场，双语 Listing 为 `English` 与 `Chinese (China)`）。已同步回填官网首页、`README.md` / `README.en.md` 与 `llms.txt`。
- **Obsidian 官方社区插件目录（`contextflow-reading` 1.0.1 · 已公开发布）**：独立 MIT 仓库 `PengheLiu/obsidian-contextflow-reading` 于 **2026-12-28** 上架并在同日发布 **1.0.1** 修复 `minAppVersion`（`1.7.2`）与弃用 `setDynamicTooltip`；**2026-12-30** 核实 **1.0.1** 已通过自动审校并上线公开目录 `https://community.obsidian.md/plugins/contextflow-reading`（累计 17 次官方目录下载 / 25 次 GitHub `main.js` 下载）。

实际上传文件为 `contextflow-chrome-1.2.2.zip`（13 个文件，含 `_locales/en/messages.json` 与 `_locales/zh_CN/messages.json`），SHA-256 为 `4cc99fb1dadc949c83e63e72282e98dabd03bf39d1a0f0b3e20cbdc1de91dfe7`。本版保持 manifest 权限集合与 1.2.1 完全一致，主要更新：修复 6 项首日易用性问题（存量页首点工具栏吞点击竞态、编辑器/输入区误触浮条与默认静默办公站点、零批注页面停止回访打扰、微信/知乎易变参数归一避免丢高亮、arXiv PDF 一键转 HTML 精读、桌面原生探活协议修复与温和评价引导优化），并同步替换 5 张真实网页中文实拍本地化截图、5 张英文全球截图、新版 `440×280` 与 `1400×560` 宣传图以及精简后的双语标题与详情。

历史审核记录：2026-12-20 21:32 提交 **1.2.1**（SHA-256 `fb16c8029b2ac64f321aa2c4f89c567aaeef95b39f791b2c303a571889cdb94d`），2026-12-21 核实通过审核并公开发布；2026-12-19 09:36 提交 **1.2.0**（SHA-256 `0cdf9381014b901fcba0552db55422830d05208a0ff26ff16e934cc81df58599`），当日过审发布；更早回执见[发布准备清单](../docs/RELEASE_READINESS.md)和 [1.1.1 审核归档](./archive/REVIEW_INSTRUCTIONS_1_1_1.md)。

审核测试说明如下（432 字），用户名与密码字段留空。

## 可粘贴说明

无需账号即可测试基础功能。打开 https://pengheliu.github.io/ContextFlow/demo.html 拖选正文点「批注」，写下内容或贴图，刷新确认保留；侧栏可导出 Markdown 或通过 obsidian://new 发送到 Obsidian，也可在「我的阅读库」全文检索。切换 Chrome 语言为英文或中文可验证中英双语界面（_locales/en 与 zh_CN）。在已打开网页点击扩展图标可按需注入侧栏（activeTab/scripting）。卸载或反馈跳转静态无参数页 https://pengheliu.github.io/ContextFlow/feedback.html （零脚本、无追踪）。可选 AI/同步测试：从 https://pengheliu.github.io/ContextFlow/download.html 下载未签名桌面端，点击「连接桌面端」并本地确认，按需授权只读笔记目录体验本地问答与同步。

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
