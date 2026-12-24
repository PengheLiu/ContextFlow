# macOS 签名公证与 Windows 代码签名上线指南

本仓库已经提前配齐 **Hardened Runtime 权限**、**Electron + 内置 Node 24 + 原生 `menu-bar` 深度签名**、**`.app` + `.dmg` 双层公证装订**、**三道系统级验签门禁**以及 **GitHub Actions 签名发布流**。当你准备好完成 Apple Developer 付费注册（\$99/年）或通过免费开源的 SignPath Foundation 审核后，只需按本文配置 Secrets 并触发工作流，即可彻底消除 macOS 与 Windows 的安装风险提示。

---

## 一、仓库内已就绪的工程能力

- **Hardened Runtime 权限清单**：[`desktop/entitlements.mac.plist`](../desktop/entitlements.mac.plist) 已配置最小必要权限（`allow-jit` + `allow-unsigned-executable-memory`，适配 Electron 45 与内置 Node 24；零冗余第三方动态库豁免）。
- **深度签名清单**：[`desktop/package.json`](../desktop/package.json) 已声明 `hardenedRuntime: true`、`notarize: true` 及嵌套可执行文件白名单（`Contents/Resources/runtime/node`、`Contents/Resources/native/menu-bar`）。
- **DMG 公证与装订钩子**：[`tools/after-all-artifacts.cjs`](../tools/after-all-artifacts.cjs) + [`tools/notarize-mac.mjs`](../tools/notarize-mac.mjs) 仅在 `--release` 渠道自动触发，于最终 `.sha256` 校验计算之前完成 `.dmg` 的 Apple `notarytool` 公证与 `stapler` 票据装订，确保摘要与已装订安装包字节完全一致。
- **受保护签名发布流**：[`.github/workflows/release-desktop.yml`](../.github/workflows/release-desktop.yml) 绑定 GitHub Environment `release`，打包后自动执行：
  1. `codesign --verify --deep --strict --verbose=2 ContextFlow.app`
  2. `spctl -a -vvv -t exec ContextFlow.app`（及 DMG Gatekeeper 评估）
  3. `xcrun stapler validate ContextFlow.app` 与 `xcrun stapler validate ContextFlow-*.dmg`

---

## 二、macOS 彻底消除风险提示（唯一付费项：\$99/年）

### 第 1 步：注册 Apple Developer Program（需付费）
1. 访问 <https://developer.apple.com/programs/enroll/>，使用个人 Apple ID 报名 **Apple Developer Program**（个人账号即可，无需注册公司，年费 **\$99 / 约 ¥688**，通常 1–2 个工作日审核通过）。

### 第 2 步：导出两份凭据（本地约 5 分钟）
1. **生成 Developer ID Application 证书（`.p12`）**：
   - 登录 <https://developer.apple.com/account/resources/certificates/list> → 点击 `+` → 选择 **Developer ID Application**（**不要**选 Apple Development 或 Mac App Distribution）。
   - 按向导用 macOS「钥匙串访问」生成 CSR 并下载 `.cer`，双击导入登录钥匙串。
   - 在「钥匙串访问 → 我的证书」找到 `Developer ID Application: ...`，右键导出为 `DeveloperID.p12` 并设置强密码，然后转 base64 复制（勿提交仓库）：
     ```bash
     base64 -i DeveloperID.p12 | pbcopy
     ```
2. **生成 App Store Connect API Key（`.p8`）**：
   - 登录 <https://appstoreconnect.apple.com/access/integrations/api> → 点击 `+` 生成团队密钥（角色选 **Developer** 或 **App Manager** 即可），下载 `AuthKey_XXXXXXXXXX.p8`（仅可下载一次），记下页面的 **Issuer ID** 和 **Key ID**。
   - 将 `.p8` 转 base64 复制：
     ```bash
     base64 -i AuthKey_XXXXXXXXXX.p8 | pbcopy
     ```

### 第 3 步：写入 GitHub Environment Secrets
打开仓库 **Settings → Environments**，新建名为 **`release`** 的 Environment（建议勾选 *Required reviewers* 防止误触发），添加以下 **5 个 Secrets**：

| Secret 名称 | 填写内容 |
| --- | --- |
| `CSC_LINK` | `DeveloperID.p12` 的单行 base64 字符串 |
| `CSC_KEY_PASSWORD` | 导出 `.p12` 时设置的密码 |
| `APPLE_API_KEY_B64` | `AuthKey_*.p8` 的单行 base64 字符串 |
| `APPLE_API_KEY_ID` | App Store Connect API Key ID（10 位字母数字） |
| `APPLE_API_ISSUER` | App Store Connect Issuer ID（UUID 格式） |

### 第 4 步：触发签名公证构建并发布新版
1. 先升级版本号（例如 `1.2.2`，不复用历史未签名 tag `v1.2.0`）。
2. 在 GitHub **Actions → Signed desktop release (macOS notarized + Windows) → Run workflow**，保持 `build_mac: true` 运行。
3. 待 `macos-15`（ARM64）与 `macos-15-intel`（x64）两个 job 全部通过 `codesign` / `spctl` / `stapler` 绿灯后，下载 artifact 并在干净 Mac 上完成下载 → 打开验证。
4. 发布新 GitHub Release，将 `product/release.json`、`store/download.html`、`store/en/download.html` 与 [`PengheLiu/homebrew-tap`](https://github.com/PengheLiu/homebrew-tap) 升级为正式签名版，并向官方 `homebrew/homebrew-cask` 提交收录 PR（全网用户可直接 `brew install --cask contextflow`）。

---

## 三、零成本渠道：Homebrew Tap 与 Windows 免费 EV 签名

### 1. 自建 Homebrew Tap（已上线，免费）
- 仓库：<https://github.com/PengheLiu/homebrew-tap>
- 每次发新版桌面端，只需更新 `Casks/contextflow.rb` 中的 `version` 与两个架构的 `sha256`（与 GitHub Release `.sha256` 完全一致）。

### 2. Windows 免费开源代码签名：SignPath Foundation（\$0）
ContextFlow 为 MIT 开源项目且构建全在 GitHub Actions 公开执行，已满足 [SignPath Foundation](https://signpath.org/open-source) 免费 EV 证书签名条件。提交申请时可直接参考以下信息：
- **Repository**：`https://github.com/PengheLiu/ContextFlow`
- **License**：MIT（OSI-approved, no commercial dual-licensing, no proprietary code）
- **Build System**：GitHub Actions（`.github/workflows/desktop.yml` & `.github/workflows/release-desktop.yml`, GitHub-hosted runners only）
- **Artifacts to Sign**：Windows NSIS installers (`ContextFlow-*-win-x64.exe`, `ContextFlow-*-win-arm64.exe`)
- **Homepage & Releases**：`https://pengheliu.github.io/ContextFlow/` & `https://github.com/PengheLiu/ContextFlow/releases`

审核通过后，在 `release-desktop.yml` 的 `win-release` job 末尾接入 `signpath/github-action-submit-signing-request@v3` 即可零费用消除 Windows SmartScreen 拦截。
