# 1.1.7 审核指引

2026-12-12 21:17（北京时间）首次提交的 1.1.7 草稿因 Chrome 应用商店「垃圾内容和商店中的排名」（参考 ID：`Yellow Argon`——中文说明中列举多个第三方本地 Agent 品牌名称）被拒。已于 **2026-12-14 10:13（北京时间）** 清理商店说明、测试说明及宣传图中的第三方品牌词列表，在原商店条目（`aemncphfnlpbhlddifhohpgegejjejfm`）重新提交 1.1.7 审核并勾选通过后自动发布，后台回执显示「状态：待审核」。公开商店当前版本记录保持 **1.1.6**，待 1.1.7 通过审核并在公开页面核实上线后再同步更新 `product/release.json` 与 `store/updates.json`。

冻结功能源码为 `5b0c5c6b847fd12358fb7fcb1c495effa40b8827`。上传文件为 `contextflow-chrome-1.1.7.zip`（11 个顶层文件），SHA-256 为 `308b7358784f2831283bdc0e6e1dc77b50b3059098494b98118cdd1cf79e838c`。本次重新送审同步更新了精简无关键字堆砌的商品详情说明（1,463 字）、替换第 3 张截图为桌面端配套界面 [03-desktop-companion.png](./media/03-desktop-companion.png)，并同步更新了 `440×280` 小型宣传图块与 `1400×560` 顶部宣传图块；manifest 权限集合与 1.1.6 完全一致，无新增权限。本版改动和验证范围见[更新说明](../docs/RELEASE_1_1_7.md)和[发布准备清单](../docs/RELEASE_READINESS.md)。

历史回执见[发布准备清单](../docs/RELEASE_READINESS.md)和 [1.1.1 审核归档](./archive/REVIEW_INSTRUCTIONS_1_1_1.md)。

后台保存的审核说明如下（361 字，2026-12-14 保存），用户名与密码字段留空。

## 可粘贴说明

无需账号即可测试基础功能。打开 https://pengheliu.github.io/ContextFlow/demo.html ，选中正文点「批注」，写下内容或贴图，刷新确认保留；侧栏可一键导出 Markdown。点击「我的阅读库」搜索关键词，可看到列表与预览实时高亮定位。在已打开的普通网页点击扩展图标可即时注入激活（仅当前标签页，使用 activeTab 与 scripting）。可选 AI / 同步测试：从 https://pengheliu.github.io/ContextFlow/download.html 下载对应桌面端（提供 macOS 与 Windows 安装包，未签名），点击「连接桌面端」并在桌面端「允许连接」，可一键启用本机已发现的本地 Agent 或自有模型，体验流式解释与笔记自动同步。

## 权限与远程代码理由

- `activeTab` 与 `scripting`：仅在用户主动点击浏览器工具栏的 ContextFlow 图标、且当前标签页为安装前已打开的普通 `http/https` 网页时，向该当前标签页注入已随包打包的本地 `app.js`，避免用户刷新页面；不会在后台静默向其他标签页注入或读取未激活页面。
- `alarms`：定期检查官方公开版本清单，最多每 6 小时自动检查一次，发现已发布新版后提示更新。任务不调用 AI、不发送阅读内容或凭据，不自动重载扩展或刷新阅读页面。
- `https://pengheliu.github.io/ContextFlow/*`：仅读取固定公开 JSON `https://pengheliu.github.io/ContextFlow/updates.json`。请求不附带文章、笔记、密钥、配对凭据或设备标识；校验响应中的版本、平台和固定目标网址，不下载或执行远程代码。
- `storage`：保存站点偏好、本机配对凭证和版本检查结果；凭证只向受信任的扩展上下文开放，不使用 Chrome 同步存储。阅读记录和图片位于扩展自己的 IndexedDB。
- `nativeMessaging`：在用户主动点击连接后，唤醒本机 ContextFlow 客户端并由客户端确认该浏览器授权。不用于任意命令执行，不遍历其他 Chrome 用户配置，不读取浏览器历史；基础功能无需桌面端。
- `http://127.0.0.1/*`：受配对认证的本机回环连接（支持动态端口以防 7317 冲突），用于用户自己的 AI、Agent 及笔记同步；不是开发者远程采集端点。
- 不使用远程代码。所有脚本与 Markdown / 数学渲染依赖均随 ZIP 打包；公开版本 JSON 和 AI 回答只作为数据处理，不通过 `eval`、远程脚本或动态远程导入执行。

## 提交前及提交后核对

- 原商店 ID 为 `aemncphfnlpbhlddifhohpgegejjejfm`。已核对上传包版本（1.1.7）、11 个顶层文件、SHA-256，以及 manifest 无 `key` 和维护者凭据。
- manifest 权限与 1.1.6 完全一致（`storage`、`nativeMessaging`、`alarms`、`activeTab`、`scripting`、`http://127.0.0.1/*`、`https://pengheliu.github.io/ContextFlow/*`）。
- 隐私政策为 https://pengheliu.github.io/ContextFlow/privacy.html 。网站内容、功能涉及的 URL / 标题及认证信息按真实用途披露；不勾选“不处理任何用户数据”，不宣称所有 AI 请求离线，也不提供私人账号、API key、配对码或 Agent 凭据。
- 已于 2026-12-14 10:13（北京时间）完成 `Yellow Argon` 元数据整改（移除说明、测试说明及宣传图中的第三方品牌枚举）并在原条目重新提交 1.1.7 审核，后台状态为「待审核」，勾选通过后自动发布。
- 实际公开后再更新 `publishedExtension.version` 和官网更新清单。
