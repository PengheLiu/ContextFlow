# 1.2 独立桌面分发与当前状态

## 1.2.0 发布核对（2026-12-18）

- [1.2.0 更新说明](./RELEASE_1_2_0.md)记录中文品牌升级「**ContextFlow 笺流**」与阅读工作台定位、723 键全量中英双语 `_locales/en` 与 `_locales/zh_CN`、快捷芯片「对照我的笔记」与 Obsidian `[[wikilink]]` 引用、Codex 与全本地 Agent Safe 档纵深隔离加固（撤销授权即刻生效）、桌面端主流程引导授权只读笔记库（读写权限分离）、留存最小闭环与零脚本静态反馈页 `feedback.html`。
- 6 个 `v1.2.0` 正式产物均已构建完毕并核实精确 SHA-256（四端桌面安装包均为独立未签名分发，不含 Apple Developer ID 公证或商业 Windows 代码签名）：
  - `ContextFlow-1.2.0-mac-arm64.dmg`：`aca39c7012baa8827d2d8d2d873455a19c3133f5f21edfa00cb58b5ae37d62b0`
  - `ContextFlow-1.2.0-mac-x64.dmg`：`501bea8836a3aa137562ee5c92e5bca82df4a173f68eb39216d078cd615e691d`
  - `ContextFlow-1.2.0-win-x64.exe`：`918a636c7cff1e4adb3e6ff297462bbbe9876e3e75483cf85e5d5471d5324177`
  - `ContextFlow-1.2.0-win-arm64.exe`：`4136ea1e60586a142789cef4ec70e621c25d77ff90fb6832dd3fe496bc733aa4`
  - `contextflow-chrome-1.2.0.zip`（13 个文件，含 `_locales/en` 与 `_locales/zh_CN`）：`6d9c10a0bd4433e81b273156cc3e1f4681e96fe1cf68fab1536420cbb3c1ddf2`
  - `contextflow-companion-1.2.0.zip`：`76317620e354af9bee220c7b941d4975172bb6d81814be6b295c487c4a39a83f`
- GitHub 版本标签 `v1.2.0` 对应冻结提交 `63518adcf40d229c32cc8ec1cbc9523ba2fb5d1f`，[GitHub Release v1.2.0](https://github.com/PengheLiu/ContextFlow/releases/tag/v1.2.0) 已公开发布全部 12 个附件（上述 6 个正式产物及 6 个 `.sha256` 校验文件），`product/release.json` 的 `publishedGithub`、四端桌面记录、官网中英文页面（`gh-pages` `74dd5dacf`，Pages Run `50332876755` 成功）与 `store/updates.json` 桌面通道均已同步至 **1.2.0** 并通过 `npm run check:public-surface` 与全站 12 个页面 HTTP 200 验收。
- Chrome 商店公开版本于 2026-12-18 核实为 **1.1.7**；`contextflow-chrome-1.2.0.zip`（含中英双语商品详情、12 张新实机截图与宣传图、432 字测试说明与隐私核对）已于 **2026-12-19 00:02（北京时间 / `2026-12-18T16:02Z`）** 在原商店条目（`aemncphfnlpbhlddifhohpgegejjejfm`）提交审核，后台状态显示「**待审核**」（保留通过后自动发布）。已确认送审不代表审核通过或公开发布；`publishedExtension.version` 保持 **1.1.7**，待审核通过并在公开商店页面核实后再同步更新。见[1.2.0 审核指引与回执](../store/REVIEW_INSTRUCTIONS.zh-CN.md)。

## 1.1.7 发布核对（2026-12-12）

- [1.1.7 更新说明](./RELEASE_1_1_7.md)记录从 `Chat2HTML` 到 `Chat2Agent` 的八大本地 Agent 全量实测修复（Antigravity `1.5.30`、Kimi Code `2.10.0`、ZCode `0.18.4`、DeepSeek Harness `0.3.0-rc.1`、Codex、Claude Code、OpenCode、Pi 8/8 通过探测、连接校验与阅读问答）、1px 避让字形极细虚线与两段式卡片精修、官网与 GitHub README 同步上线的 `1:29` 真人语音讲解故事宣传片（逐一展示 8 款本地 Agent），以及 macOS (ARM64 / Intel) 与 Windows (x64 / ARM64) 四端桌面安装包。GitHub 版本标签 `v1.1.7` 对应冻结提交 `5b0c5c6b847fd12358fb7fcb1c495effa40b8827`。
- GitHub Release `v1.1.7` 的 12 个附件（`ContextFlow-1.1.7-mac-arm64.dmg`、`ContextFlow-1.1.7-mac-x64.dmg`、`ContextFlow-1.1.7-win-x64.exe`、`ContextFlow-1.1.7-win-arm64.exe`、`contextflow-chrome-1.1.7.zip`、`contextflow-companion-1.1.7.zip` 及对应 `.sha256`）均已上传并完成在线校验；官网（`gh-pages` `b4cde491`）已同步 `1:29` 宣传片、1.1.7 四端桌面下载与公开更新清单。
- 1.1.7 商店 ZIP（SHA-256 `308b7358784f2831283bdc0e6e1dc77b50b3059098494b98118cdd1cf79e838c`）于 2026-12-12 21:17 首次提交后因 `Yellow Argon`（说明中枚举第三方 Agent 品牌关键字）被拒；已于 2026-12-14 10:13（北京时间）清理商品详情说明（1,463 字）、测试说明及 3 张宣传图中的第三方品牌枚举并在原条目重新提交，**2026-12-14 通过审核并公开发布（2026-12-18 核实 Chrome 商店公开页面为 1.1.7）**，`product/release.json` 与官网 `updates.json` 已同步更新为 **1.1.7**。见[审核回执与测试说明](../store/REVIEW_INSTRUCTIONS.zh-CN.md)。

## 1.1.6 发布核对（2026-12-07）

- [1.1.6 更新说明](./RELEASE_1_1_6.md)记录八大本地 Agent 全面兼容、直连 LLM 全流式与服务商预设、多浏览器桥接与侧栏一键连接、整窗设置视图与深色模式、阅读库搜索高亮以及应用内更新下载校验。GitHub 版本标签 `v1.1.6` 对应冻结提交 `7bc7036496125ce4f69ca9e720b847de8dcbb600`。
- GitHub Release `v1.1.6` 的六个附件（`ContextFlow-1.1.6-mac-arm64.dmg`、`contextflow-chrome-1.1.6.zip`、`contextflow-companion-1.1.6.zip` 及对应 `.sha256`）均已上传并完成在线 SHA-256 与公开表面核验；官网已同步 1.1.6 Mac ARM64 下载与公开更新清单。
- 1.1.6 商店 ZIP 于 2026-12-07 11:04（北京时间）在原条目提交审核并启用审核通过后自动发布；2026-12-07 11:48（北京时间）核实 Chrome 商店公开页面已上线为 **1.1.6**，官网更新清单 `updates.json` 已同步至 1.1.6。见[审核回执与测试说明](../store/REVIEW_INSTRUCTIONS.zh-CN.md)。

## 1.1.5 发布核对（2026-11-16）

- [1.1.5 更新说明](./RELEASE_1_1_5.md)记录 DSH 的接口检测和两端常驻更新入口。GitHub 版本标签对应提交 `63d35fe3aa5bed4750bbf354d47d4d312e8aa2c8`。
- GitHub Release 的六个附件均与本地大小和 SHA-256 一致。Mac ARM64 DMG 经只读挂载验证，由安装包内置服务和本机 DSH `0.2.2-rc.3` 完成隔离模拟模型测试。官网已核对桌面下载、校验文件及公开更新清单。
- Chrome 扩展 1.1.5 已在原条目提交，后台显示待审核，通过后自动发布。公开商店和更新清单当前记录 1.1.4。见[审核回执与测试说明](../store/REVIEW_INSTRUCTIONS.zh-CN.md)。

## 1.1.4 发布核对（2026-11-13）

- [1.1.4 更新说明](./RELEASE_1_1_4.md)记录 DeepSeek Harness `0.2.2-rc.2` 的阅读会话和连接测试修复。GitHub 发行标签对应提交 `6917096ba37d4311ba9f81c792eff2a2c7506c32`。
- 已核对 Mac ARM64 DMG 及包内服务，并用已安装的 DSH 和本地模拟模型验证流式回答、续问、取消、API Key 和官方账号连接。送审 ZIP 在隔离 Chromium 中通过批注保存与恢复、阅读库、Markdown 导出和本机连接回归。
- 扩展 **1.1.4** 于 2026-11-13 提交并启用审核通过后自动发布，2026-11-16 核实已在 Chrome 商店公开。与 1.1.3 的 manifest 除版本号外一致。见[1.1.4 审核回执](https://github.com/PengheLiu/ContextFlow/blob/856f0ffbdb38f35d28b7716654887e25bc3fac88/store/REVIEW_INSTRUCTIONS.zh-CN.md)。

## 1.1.3 历史发布核对（2026-11-04）

- 本轮 GitHub 与 Mac ARM64 桌面分发使用 **v1.1.3**，冻结功能源码为 `211b5849e6bd6f9db9c30649948ce149e974a74c`；旧版 tag 与附件保留，不覆盖既有发行。
- Chrome 商店公开版本仍为 **1.1.1**。2026-11-04 20:24（北京时间），精确 1.1.3 ZIP 在原条目提交成功，后台显示「已将您的扩展程序提交送审」与「状态：待审核」，保留通过后自动发布。已确认送审，不代表审核通过或上线；公开扩展版本记录保持 1.1.1。
- 官网、README、安装指南与中央桌面下载记录绑定 1.1.3 Mac ARM64 DMG 与 SHA-256；公开版本清单的桌面版本为 1.1.3，插件保持 1.1.1，直到审核通过并核实发布。
- 1.1.3 DMG 大小为 159060875 字节，SHA-256 为 `6807bbbe9948c8d0d37b419b33b028ff0f2378d2bdf930ce5472b8adef9c043e`。只提供已验收的 Mac ARM64 独立分发；不冒充 Developer ID 签名 / Apple 公证，不开放未经实机验收的其他平台。
- 完整自动回归、最终 Chrome ZIP 的浏览器功能流程、真实重载后草稿恢复、更新图标到详情页、共享检查器与桌面更新推送、大小窗口与深浅色布局、安装包内置服务启动均已通过。功能说明见 [1.1.3 更新说明](./RELEASE_1_1_3.md)。这些本地验收不代替远端上传字节核对、Pages 部署确认或 Chrome 审核回执。

## 1.1.2 历史分发记录（2026-11-04）

- Chrome 商店实际页面已核实为 **1.1.1**；本次只发布桌面与配套服务 1.1.2，不提交新的商店版本。
- [GitHub v1.1.2](https://github.com/PengheLiu/ContextFlow/releases/tag/v1.1.2) 已公开为 latest，冻结源码为 `19e0db250e1c523aa30eb9212597263ed5005d35`。原 v1.1.1 的 tag 和附件均保留，附件摘要与更新前一致。
- Mac ARM64 DMG、SHA-256、companion 与官网 ZIP 共六项附件的上传摘要与本地冻结文件一致。匿名 HTTPS 下载完整 DMG 后重算 SHA-256 为 `4d7deb1f2dbacab8616e1daed57bf864b2a7aee1a90b93f8c7d5abd604978827`，与公开校验文件及状态记录一致。
- 当前源码、桌面清单、README 与官网下载引用为 1.1.2；Chrome 与桌面保持独立分发。功能与验证边界见 [1.1.2 更新说明](./RELEASE_1_1_2.md)。
- 本地 `test:release`、真实 DSH rc.5 的隔离连接测试、最终安装包内置服务启动和内容完整性检查通过；冻结源码的 GitHub 核心质量 CI 成功。官网桌面与窄屏、明暗系统外观的浏览器检查通过。以上不代表 Windows / Intel 实机安装、Developer ID 签名或 Apple 公证。

## 1.1.1 历史发行与验收记录

核查日期：2026-10-26。本页区分源码候选、公开产品和待验证条件，不把本机可用写成 Chrome 已审核通过。

## 当前可用的版本

| 入口 | 核实状态 |
| --- | --- |
| Chrome 商店 | 2026-10-26 核实 1.1.0 已发布；1.1.1 于当日 10:16（北京时间）提交成功，待审核，保留通过后自动发布；尚未声明获批或上线 |
| GitHub Release | v1.1.1 已公开为 latest，8 个附件摘要与本地一致；旧 v1.1.0 / v1.0.0 的 tag 和附件均保留 |
| 当前源码 | 1.1.1，preview；本轮配置状态、恢复与发布保护修正版，不覆盖已冻结的 1.1.0 |
| 新桌面端 | Mac ARM64 1.1.1（direct）独立分发，仅允许商店扩展连接；无 Developer ID 签名 / Apple 公证；其他架构未开放下载 |
| 本机验证 | Apple Silicon 冻结 DMG 覆盖安装、真实原生授权 / 撤销重连通过；不是 Intel / Windows 干净实机、签名或公证证明 |

唯一机器可读状态为 [product/release.json](../product/release.json)。README、官网安装提示、下载状态、根目录 / 桌面版本与锁文件都必须与它一致。公开状态带核查日期，离线检查不冒充实时验证。

2026-10-23 初次审查时线上 `download.html` 为 404。本轮 GitHub main / tag、独立 Release 与 Pages 已实际更新，8 个下载文件及 8 个官网文件均通过无登录 HTTPS 字节核验。官网在下载前明确一键连接需要扩展 1.1.0+ 及相应入口，商店可安装版本以实际页面为准；不通过卸载解决缺少入口。三条发布链仍独立；Chrome 已送审由后台成功回执单独确认，不等于审核通过或上线。

## 独立分发的边界

用户选择暂不购买签名证书、直接提供官网下载。这不要求进入 Mac App Store；但不进商店并不消除 Gatekeeper 对下载应用的检查。官网不使用“预览版”标签，直接称“桌面客户端”，同时如实说明未签名、未公证及仅 Apple Silicon 本机验证的范围。参见 [Apple 的安全打开说明](https://support.apple.com/102445)。不提供关闭系统保护的命令，也不承诺未签名应用在其他 Mac 上必然顺利打开。

上一轮桌面、companion、Chrome 和网站 ZIP 统一使用 tag `v1.1.0`，GitHub 标为 prerelease、非 latest，不覆盖 `v1.0.0`，也不伪装成 Chrome 扩展 1.1 已上线。本轮源码候选已递增至 1.1.1；不能用新代码覆盖任何 1.1.0 包或校验和。发布记录用 `available-unsigned` 单独表示“可下载但未签名”，不等于签名发行的 `published`。官网 DMG 与 SHA 必须先实际可访问；Windows x64 只有构建验证，不开放主要下载入口。今后签名与目标系统验收完成后，必须使用更高版本进入严格签名发行，不覆盖此 tag。

官网独立包使用 `desktop:prepare -- --direct`，原生桥接只允许正式商店 ID，不沿用开发构建的额外扩展 ID。Mac 采用匿名 ad-hoc 内容完整性封装并要求整包 `codesign --verify --deep --strict` 通过；这不是 Developer ID 身份认证，也不是 Apple 公证。该渠道不降低未来 `--release` 对证书与验收的要求。

## 本轮修正

- 普通用户先安装 Chrome 扩展，需要 AI / 同步时再从官网下载桌面端。不再把 npm 或手工配置作为默认入门。
- 浏览器授权 → AI 草稿测试 / 显式保存 → 独立笔记位置确认 → 网页实际回答 / 同步，顺序和界面名称一致。
- 桌面连接保持原生流程：由扩展发起申请、桌面端核对来源后明确授权，不新增桌面端生成配对码的功能。新原生权限随 1.1 扩展单独送审。
- 商店公开 1.0 的兼容指南固定到 v1.0.0，避免跟随候选版本点到未发布 ZIP。
- 凭据加密不等于阅读数据加密；浏览器备份、本机恢复点和外部笔记文件范围分别说明。
- 关闭窗口继续运行并保留 Mac Dock；菜单栏状态、授权撤销、官网手动更新与真实界面一致。
- 移除未验证的应用内自动安装：不会为更新先关闭可用的 core / bridge 后等待不确定的安装器。首发不承诺自动更新；未来启用须独立验证签名、架构路由和失败恢复。
- macOS 最低版本设为 13.5，与内置 Node 24 官方运行时一致；基础扩展浏览器要求不因此改变。
- 桌面安装包随包生成 SHA-256 校验文件。校验用于发现文件损坏，不替代发布者签名或可信下载来源。
- 构建所需 Node 许可固定版本及摘要，复用已校验缓存；网络获取限时重试，拒绝错误页面或不匹配内容，不再因一次许可下载超时直接卡住整个平台构建。
- 旧审核与发行记录明确标记为历史，不复用“无新增权限 / 待审核”等过时结论。

## 本轮验证记录

2026-10-25 的 1.1.1 本地修正版完成四端复核：`test:release`、Chromium 全流程、独立 Electron 布局 / 生命周期、已安装 Codex 与 DeepSeek Harness 的隔离协议测试通过。最终 1.1.1 商店 ZIP 直接解压回归通过，新 DMG 经只读挂载验证版本、整包完整性及包内运行时启动。Personal 配置的受限真实连接测试约 12 秒通过，原账号与配置未改变。新增回归覆盖同目录 Codex 模型 / 登录文件变化使旧测试失效、测试中配置变化拒绝沿用结果、授权记录损坏时仍可诊断和恢复，以及同名不同内容产物拒绝覆盖。本轮没有替换个人已安装客户端、更新线上资源或重新提交审核；未将这些本地结果视作新的 Windows 实机或人工原生授权证明。

2026-10-23 至 24 日，本地完整 `test:release`、最终 ZIP 浏览器回归、视觉与生命周期 smoke 通过；实际 Mac 覆盖安装及用户两次原生允许、刷新、撤销 / 重连 / 清理通过。`f71f3dc` 的核心 CI 和 Windows x64 / Mac ARM / Intel 桌面矩阵全部 success，包含真实内置服务启动。官网桌面 / 窄屏、公开资源与无外部自动请求验收通过。证据及边界见[完整审计](./RELEASE_AUDIT_1_1.md)，这些仍不等于 Google 审核通过。

1.1.0 的 Chrome、companion、静态官网 ZIP 和 Mac ARM64 DMG 已公开并附 SHA-256；Windows / Intel 包通过 CI 构建、隔离生命周期和包校验，但没有人工干净安装 / Chrome 注册验收，不提供官网下载。Mac 没有 Developer ID 签名 / 公证，Windows 安装器没有 Authenticode 签名，不宣称受系统信任。经用户明确允许，已备份并正常退出旧应用，从冻结 DMG 覆盖安装本机 1.1；配置、密钥和旧授权保留，测试授权已清理。

独立分发检查必须核对真实 DMG、SHA 与记录一致，以及公开下载与官网返回成功。严格的签名发行门禁仍因 preview 源码渠道及缺少签名证据拒绝通过；不修改门禁来伪造签名、公证或实机报告。

## 可重复的本地检查

```bash
npm ci
npm run check:product
npm run test:product
npm test
npm run test:store-support
npm run desktop:install
npm run test:desktop
npm run desktop:prepare
npm run test:desktop:smoke
```

已安装桌面开发依赖后，可用 `npm run test:release` 顺序重跑核心、产品、桌面和服务包测试。构建待上传 ZIP 与官网后，以已有 Playwright 运行目录设置 `CONTEXTFLOW_PLAYWRIGHT_DIR`，运行 `npm run test:release:browser`；其中产物验收直接解压最终 ZIP，不重建或改写 `sw.js` / `app.js`，只为固定商店 ID 在隔离副本添加公开公钥。它验证真实浏览器与临时 core，但 Native Messaging 的 OS 传输用窄模拟替代，不冒充系统注册 / 用户桌面授权的实机证明。

真实 Mac 原生联调另用显式 opt-in 的 `test/store-native-live-browser.test.mjs`，需要用户现场允许临时浏览器并在桌面仅撤销该测试实例。它不调用模型、不改配置、不同步笔记；不要加入无人值守的默认测试，也不能因省略 opt-in 而宣称该联调通过。

真实网页与扩展验收使用已有的隔离 Playwright / Chromium 环境；命令及范围见[开发指南](./DEVELOPMENT.md)。不能把模拟模型、native callback 或本机截图当作付费模型、OS 指针命中或其他系统的完整验收。GitHub 已配置只读权限的核心质量及跨平台预览构建工作流，但本地通过不代表远端 CI 已执行；推送后须核对实际运行结果，不放置伪造的“已通过”徽章。

构建候选不会公开发布：

```bash
npm run build:store
npm run build:store-support
npm run build:website
npm --prefix desktop run dist -- --mac dmg --arm64 --artifact-subdir candidate-1-1-1
node tools/check-desktop-package.mjs
```

Win x64 必须先 `npm run desktop:prepare -- --platform win32 --arch x64`，再以 `--win nsis --x64 --artifact-subdir candidate-1-1-1` 构建并检查相应 `win-unpacked`。不要并行改写不同平台的 prepare 目录。Mac 生成 EXE 只证明构建 / 结构，不等于 Windows 安装通过。

## 签名正式发行前仍须完成

1. **源码冻结。** 将审阅通过的完整源码提交，使用新版本 tag；不要替换 v1.0.0。保持干净工作区，记录源码 commit 与每个包的 SHA。
2. **Mac。** Developer ID 签名、Apple 公证 / staple、Gatekeeper 验证；13.5+ 目标机器安装、休眠恢复、浏览器连接、读写及覆盖升级保留数据。Intel 必须单独验收，未验收不提供正式下载。
3. **Windows。** 受信任发布者签名；对应架构标准用户安装、路径含空格 / 中文、Chrome Native Messaging、Agent 子进程 / 取消、同步、关闭重开、升级和卸载保留数据的实机验收。x64 不能替代 ARM64。
4. **下载与证据一致。** 签名发行必须提供已验证的系统 / 架构、版本和校验；独立未签名渠道单独披露限制。其他目标继续标未开放，不放假的按钮，不引导关闭系统保护。
5. **公开入口。** 更新 GitHub 文档及 Pages 后执行 `npm run check:public-surface`；它检查已公开 companion / SHA、桌面 DMG / SHA、首页、下载页、隐私与练习页。再以浏览器检查版本、窄屏、FAQ、CTA 和实际资源。
6. **Chrome 候选。** 检查商店 ZIP 没有私人凭据，新增 nativeMessaging 的用途与数据披露匹配；先让匹配桌面 / 兼容服务可下载，再在原条目上传尚未使用的候选版本（本轮源码为 1.1.1）并提交审核。1.1.0 已上传，不用新内容覆盖或重复冒用该版本。没有后台确认不写“已提交”；没有公开版本证据不写“已上线”。

正式门禁用法：

```bash
node tools/check-product-release.mjs --release --manifest /absolute/path/to/release-manifest.json
```

门禁核对真实文件摘要、源码 / tag、目标系统、签名 / 公证和逐项验收报告；缺证据拒绝放行。当前 preview 不满足正式门禁，这是保护，不是可绕过的构建错误。清单示例及字段契约见 [product-release 测试](../test/product-release.test.mjs) 中的 `bundleFixture` / `evidence`。报告不是不可伪造的签名证明：维护者仍须审阅命令输出和真实目标机器记录；门禁不替代 Apple、Microsoft、Chrome 审核或用户的发布授权。

## 发布与回退边界

Chrome 商店更新、GitHub 源码 / Release 和官网是三条独立发布链。只更新官网不会更新已安装扩展；只生成安装包不会让用户能公开下载。

更新前分别导出浏览器阅读备份并保护服务数据 / 桌面密钥。覆盖安装不应重新配对或清空数据；桌面配置已加密后不能直接回退旧 CLI。发现故障先停止推广对应安装包、保留日志的脱敏摘要和冻结产物，不能用“卸载重装 / 删配置”充当通用修复。
