# ContextFlow 指标定义与度量体系（Metrics & Attribution Spec）

> 角色：数据与增长分析 · 生效日期：2026-12-18 · 对齐文档：[产品运营体系](./OPERATING_MODEL.md)
> 核心原则：**先留存，后拉新**；**本地优先、扩展零遥测**。在未获得创始人明确批准前，扩展与静态官网绝不静默上报任何用户行为数据，所有度量均基于公开平台统计、Chrome 商店官方托管分析、用户主动提交的反馈及本机展示计数器。

- 自动化快照与周报脚本：[`tools/growth-snapshot.mjs`](../../tools/growth-snapshot.mjs)
- 历史指标台账：[`docs/growth/metrics-log.json`](../growth/metrics-log.json)
- 长期增长执行手册：[`docs/growth/GROWTH_OS.md`](../growth/GROWTH_OS.md)

---

## 1. 指标树（Metrics Tree）

```text
                        [北极星] 周活跃阅读者
             (公开代理：Chrome 商店 Weekly Users 活跃安装数)
                                  ▲
            ┌─────────────────────┼─────────────────────┐
            │                     │                     │
      [留存 Retention]      [激活 Activation]      [口碑 Advocacy]
   W1 / W4 留存代理         7 日内 ≥3 条批注       CWS 评分数 & 星级
   周卸载率 · 升级率        + ≥1 次导出/同步       GitHub Stars / 分享
                                  ▲
                            [获客 Acquisition]
                   CWS 展示次数 · GA4 UTM 分渠道安装
                      GitHub 14d 独立访客与 Referrers
```

> **阶段纪律**：在 `3 → 50` 活跃用户阶段，优先验证「激活」与「留存」（先修好首分钟断点与热门站兼容性），只做小流量渠道测试，不在留存未达标前盲目放量。

### 1.1 指标定义总表

| 层级 | 指标名称 | 精确定义（含无遥测代理口径） | 数据来源 | 采集频率 | 当前值（2026-12-18） | 阶段目标（M1 / M3 / M6） |
| --- | --- | --- | --- | --- | --- | --- |
| **北极星** | **周活跃阅读者**（Weekly Active Readers） | **理想口径**：过去 7 天至少在 1 篇网页完成高亮、批注、回看或导出/同步的独立用户数。<br>**公开代理**：Chrome 商店 `Users`（7 日滚动活跃安装数）。*注意：依据 [Chrome 官方文档](https://developer.chrome.com/docs/webstore/metrics)，该数值统计的是过去 7 天在线检查更新的已安装浏览器数，并不直接证明用户操作过扩展，因此必须与卸载率及种子用户回访交叉验证。* | CWS 公开页（`growth-snapshot.mjs`）+ CWS 开发者后台 `Users`（按地区/语言/OS/版本） | 每周一 | **3**（v1.1.7，单语言 `中文（中国）`） | **M1: 50+**<br>**M3: 300+**<br>**M6: 1,000+** |
| **激活** | **7 日核心激活率** | **核心定义**：安装后 7 天内完成 **「≥3 条批注 + ≥1 次导出或同步（Markdown 复制/下载、Obsidian 一键发送、或桌面端同步）」** 的新用户占比。<br>**无遥测代理组合**：① 首周未卸载率（`1 - 7日卸载/7日安装`）；② 种子用户群 7 日激活打卡率（样本 ≥10 人）；③ 评价邀请触达下界（[`review-prompt.js`](../../src/core/review-prompt.js) 仅在「≥3 篇文章且 ≥1 次导出」或「≥3 次导出」后出现）。 | CWS 后台 `Installs & Uninstalls` + 种子用户追踪（`docs/product/COMMUNITY.md`）+ 卸载反馈页 | 每周一 & 发版 D+7 | 未建立基线（需先导出 CWS 后台 28d CSV + 招募首批 ≥10 名种子用户） | 种子 7 日激活：**≥40% / ≥55% / ≥60%**<br>7 日卸载率：**≤35% / ≤25% / ≤20%** |
| **激活** | **商店页 → 安装转化率** | 进入 Chrome 商店详情页后完成安装确认的比例：`install / page_view`（按整体与分 UTM 渠道拆分）。 | CWS 托管 GA4 属性（自定义 `install` 事件） | 每周一（含 24–48h 归因延迟） | 未开启（待创始人点 Opt in） | 整体：**20%–30%**<br>`try.html` 沙盒来源：**≥35%** |
| **激活（进阶）** | **桌面端配对/下载深度** | 最新版本桌面端二进制下载量（排除 `.sha256`）与 CWS 活跃用户之比：`releases.items[0].binaryDownloads / cws.users`，用于观察 Chat2Agent 进阶需求。 | GitHub Releases（`growth-snapshot.mjs`） | 每周一 | `v1.1.7` 累计 **19** 次二进制下载（基数小，仅作起跑记录） | 稳定后维持 **20%–30%**（不阻断基础扩展激活） |
| **留存** | **W1 / W4 留存率（代理）** | **理想口径**：安装后第 1 周（W1）、第 4 周（W4）仍在活跃阅读的用户比例。<br>**无遥测代理**：① 静默周斜率 `Weekly Users(t) / Weekly Users(t-4)`；② 周卸载率 `本周 Uninstalls / (上周 Weekly Users + 本周 Installs)`；③ 种子用户 W4 真实阅读回访率。 | CWS 后台 `Users` + `Installs & Uninstalls` + 卸载反馈页 + 种子回访 | 每周一（按月复盘队列） | 待补录 CWS 后台 28d 历史 CSV | **W1 ≥65% · W4 ≥45%**<br>周卸载率 **≤8%** |
| **留存（守卫）** | **版本升级覆盖率 & 发版卸载守卫** | 新版本公开发布 D+7 时，CWS `Users` 按版本号拆分中升级到最新版的占比；同时监控发版 72h 内日卸载是否高于过去 14 天均值 1.5 倍。 | CWS 后台 `Users`（by item version）+ 日卸载 | 每次发版 D+3 / D+7 | v1.1.7 已公开（Dec 14） | D+7 升级率 **≥80%**<br>无发版卸载尖峰 |
| **口碑** | **Chrome 商店评分与评分数** | 商店公开页显示的评价总数（`ratingCount`）与星级均值（`rating`），及评分转化率（`ratingCount / cws.users`）。 | CWS 公开页（`growth-snapshot.mjs`） | 每周一 | **0 条（0 / 5）** | **M1: 5–10 条 (≥4.8★)**<br>**M3: 20–35 条**<br>**M6: 60+ 条**（转化 5%–10%） |
| **口碑** | **GitHub Stars / Forks / 外部有效 Issue** | 开源社区认可度与真实参与度。 | GitHub API（`growth-snapshot.mjs`） | 每周一 | **4 Stars · 0 Forks · 1 Issue**（`#1 @Lynne515`） | **M1: 100–250**<br>**M3: 500–1,000**<br>**M6: 1,500–3,000+** |
| **口碑** | **自然提及与自发分享** | 非团队主动发布的博客文章、论坛推荐、社媒提及与 Awesome 列表收录数。 | GitHub `traffic/popular/referrers` + 每周手工检索 `ContextFlow` | 每周一 | **0**（0 个 referrer） | **M1: ≥3 外部来源/周**<br>**M3: ≥10**<br>**M6: 稳定长尾** |
| **获客** | **商店展示次数（Impressions）** | 用户在 Chrome 商店搜索、浏览分类、专题或直达看到 ContextFlow 的次数（按地区/语言拆分，用于决定本地化优先级）。 | CWS 开发者后台 `Impressions` | 每周一 | 待创始人首次登录 CWS 后台补录 | **M1: 500+/周**<br>**M3: 3,000+/周**<br>**M6: 10,000+/周** |
| **获客** | **分渠道商店访问与安装（UTM）** | 各外链渠道通过标准 `utm_source / utm_medium / utm_campaign` 带来的商店页 `page_view` 与 `install` 次数。 | CWS 托管 GA4 属性 | 每周一 | 未开启（待创始人点 Opt in） | 跑通全渠道归因，识别 Top-3 高转化渠道（转化 ≥25%） |
| **获客** | **GitHub 14 天独立访客与来源** | 仓库过去 14 天 `views.uniques` 与 `popular/referrers`（*注：GitHub 仅保留 14 天滚动窗口，必须每周 `--write` 落盘；`clones` 当前 `171/89` 含大量镜像/CI 爬虫，仅作辅助不计入获客 KPI*）。 | GitHub Traffic API（`growth-snapshot.mjs`） | 每周一 | **1 unique view · 0 referrers** | **M1: 1,500+/14d**<br>**M3: 4,000+/14d**<br>**M6: 8,000+/14d** |

---

## 2. “无遥测”承诺下的可观测方案对比

### 2.1 五种方案横向对比

| 方案 | 可观测内容 | 盲区与限制 | 隐私与政策影响 | 研发/运维成本 | 决策归属 |
| --- | --- | --- | --- | --- | --- |
| **(a) Chrome 商店开发者后台 + 官方托管 GA4（UTM 归因）** | 展示次数、日安装/卸载、周活跃安装（均按地区/语言/OS，Users 还可按版本）；开启 GA4 后支持按 `utm_source / utm_medium / utm_campaign` 归因 `page_view` 与 `install` 转化。 | **原生后台本身不拆 UTM**，必须 Opt in GA4；GA4 数据仅保留 **2 个月**、有 **24–48h 延迟**、小样本受去标识化阈值隐藏；`Users` 仅统计安装存活，不代表真实打开使用。 | ✅ **完全符合无遥测承诺**：仅追踪 Google 商店页面访问，扩展与静态官网零脚本、零外发。 | **$0**；创始人登录后台点击 Opt in（5 分钟）+ 工程替换外链 UTM。 | 创始人后台开通 |
| **(b) GitHub 流量与 Release 下载** | Stars、Forks、Issues、14 天 Views/Referrers、最近 3 版各平台安装包与 `.sha256` 独立下载数。 | 14 天滚动窗口过期即丢；`clones` 受机器人/镜像污染；看不到不经 GitHub 直接搜 Chrome 商店的用户。 | ✅ 完全公开/仓库自带统计，零用户隐私风险。 | **$0**；已由 [`tools/growth-snapshot.mjs`](../../tools/growth-snapshot.mjs) 自动化落盘。 | 已就绪（无需审批） |
| **(c) 卸载反馈页（与社区角色协作）** | 通过 `chrome.runtime.setUninstallURL(url)` 在用户卸载后打开静态反馈页，直接收集“为什么走”（站点兼容失败、不会同步 Obsidian、不想装桌面端、找不到入口等）。 | 自愿填写（典型回收率 5%–15%），样本偏情绪极端但定位 P0 断点极准。 | ✅ 兼容无遥测前提：**URL 严禁携带任何用户 ID、批注统计、访问过的网址或设备指纹**（固定静态链接，卸载前零网络请求）。建议在 [`store/privacy.html`](../../store/privacy.html) 补充一行透明说明。 | 极低（静态页 + 零追踪表单或 GitHub Issue 预填模板；社区角色主责）。 | 产品负责人 + 创始人确认隐私披露 |
| **(d) 本地计数器（仅在本机显示，不上传）** | 利用已有 `chrome.storage.local` 统计（如阅读库文章/批注数、[`review-prompt.js`](../../src/core/review-prompt.js) 的 `exportsCount`），在阅读库展示「已积累 N 篇阅读 · M 条批注 · K 次导出」。 | **无法汇总全局激活率**；仅作用于用户自我正反馈、里程碑评价触发，以及用户参加种子访谈时自愿口述/分享。 | ✅ 100% 本地闭环，零外发，强化隐私口碑。 | 极低（复现已有本地状态，约 0.5 人日）。 | 产品负责人 |
| **(e) 用户主动开启的匿名聚合统计（Opt-in Telemetry）** | 精确测量 7 日激活率（≥3 批注 + 1 导出）、各功能使用占比（Obsidian URI vs Markdown 下载 vs 桌面端 Agent）、真实 W1/W4 使用留存。 | 隐私敏感人群 Opt-in 开启率通常仅 **5%–15%**，存在显著幸存者偏差；且需长期维护后端与合规披露。 | ⚠️ **改变“绝对无遥测”品牌承诺**；须修改隐私政策、CWS 开发者后台 Privacy Practices 申报并加产品内显式同意。 | 中等（见 2.3 节成本与风险明细）。 | **创始人专属决策** |

### 2.2 Chrome 商店后台与 UTM 归因核实结论（官方文档）

经核实 Chrome 官方开发者文档（2026-12-18 实时验证可访问）：

1. **原生开发者后台指标** — [Analyze your store listing metrics](https://developer.chrome.com/docs/webstore/metrics)
   - 内置四类报表并全部支持 **CSV 导出**：
     - **Installs and uninstalls**：每日安装与每日卸载（含新老用户），按 **Country（国家/地区）、Language（语言）、Operating System（操作系统）** 维度拆分。
     - **Impressions**：用户在 Chrome 商店搜索、分类/精选浏览或直达页面看到扩展的展示次数。
     - **Users**：周用户留存趋势，按 **Country、Language、OS、Item version（扩展版本）** 拆分。官方文档明确标注：*“The Users stats only captures installations; it doesn't monitor whether users are active or not.”*
   - **关键确认**：原生开发者后台**不直接提供按 UTM 参数拆分的来源报表**；需要通过下述 GA4 集成查看 UTM 来源与转化。

2. **UTM 参数归因与安装转化统计** — [Use your Google Analytics account with the Chrome Web Store](https://developer.chrome.com/docs/webstore/google-analytics)
   - **官方明确支持**在商店链接上附加 `utm_source`、`utm_medium`、`utm_campaign`（例如 `https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm?utm_source=website&utm_medium=sandbox&utm_campaign=en_try`）。
   - **开启方式**：登录 Chrome Web Store Developer Dashboard → 进入 ContextFlow 的 **Store listing** 标签页 → 找到 **Additional metrics** 区域 → 点击 **"Opt in to Google Analytics"**。Google 会自动创建一个以扩展 ID 命名的 GA4 属性（默认授予 `Marketer` 角色；可通过 Publisher 账户邀请 `Viewer` 或经 Looker Studio 共享报表）。
   - **转发的事件与字段**：
     - 商店页访问路径记为 `/webstore/detail/ext/free/EXTENSION_ID/EXTENSION_NAME`，自动上报 `page_view`、`session_start`、`first_visit`、`user_engagement`。
     - **自定义 `install` 事件**：仅当用户点击安装并**确认通过权限弹窗完成安装**后才触发，可在 GA4 `Admin → Conversions / Key events` 中将 `install` 设为转化事件。
     - `utm_source` / `utm_medium` / `utm_campaign` 会同步写入 `page_view` 与 `install` 事件的 `Session source/medium/campaign` 及 `First user source/medium/campaign`，从而精确计算各渠道的安装转化率。
   - **必须遵守的官方限制**：
     - GA4 属性数据保留期固定为 **2 个月**（故必须每周一复盘时录入周报/归档）。
     - 归因字段最终化需 **24–48 小时**（不要在发帖当天看空白字段误判失效）。
     - 默认启用去标识化与小样本阈值隐藏，早期日访问极少时可能暂不展开细分行，需结合 GitHub `referrers` 与人工记录交叉对照。

### 2.3 方案 (e) 用户主动开启匿名统计：最小可行方案、成本与风险（供创始人决策）

> **当前建议**：暂不启用。仅当周活跃用户达到 **≥300** 且种子访谈 + 卸载页已无法解释长尾激活/留存瓶颈时，再提交创始人重审。

- **最小可行方案（MVP 架构）**：
  - **开关与透明告知**：扩展设置页默认 `OFF`（Opt-in），开关旁直接展示完整 JSON 样例，承诺**永不采集**：任何网页 URL/域名/标题、高亮原文、批注文本、AI 对话、API 密钥、笔记库路径、浏览器指纹或跨周期持久设备 ID。
  - **极简事件负载**：仅按周桶/日桶发送离散化计数（例如 `{ schema: 1, version: "1.3.0", locale: "zh-CN", week: "2027-W02", bucket: { highlights: "3-9", exports: "1+", obsidianUri: true, companionPaired: false } }`），服务端只做内存聚合累加，**不落盘 IP、User-Agent 或原始请求日志**。
  - **最小后端**：Cloudflare Workers + D1 聚合计数器表（或 Workers Analytics Engine），无第三方 SaaS 依赖。
- **成本估算**：
  - 基础设施：Cloudflare 免费额度（10 万 req/日）可覆盖 10,000+ 日活，月成本 **$0–$5**。
  - 一次性工程与合规投入：后端 + 扩展开关/脱敏单测约 **2–3 人日**；更新 [`store/privacy.html`](../../store/privacy.html) 与 CWS 开发者后台 Privacy Practices 申报约 **1–2 人日**。
- **核心风险（须创始人权衡）**：
  1. **品牌定位折损（最大风险）**：ContextFlow 面向 Hacker News、`r/LocalLLaMA`、`r/ObsidianMD`、V2EX 的核心信任锚点是「100% 本地优先、无后端、零遥测」。即使默认关闭，源码里出现统计端点也极易在极客社区引发“未来会默认开启”的信任质疑。
  2. **商店合规与审核门槛**：依据 [Chrome Web Store Privacy Policies](https://developer.chrome.com/docs/webstore/program-policies/privacy)、[Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use) 与 [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)，任何外发使用数据均须在商店隐私申报与隐私政策中逐项声明、提供显著产品内知情同意，并接受更严格的商店人工审查。
  3. **权限弹窗导致留存受损风险**：当前扩展 `host_permissions`（见 `tools/build.mjs`）仅包含 `http://127.0.0.1/*` 与 `https://pengheliu.github.io/ContextFlow/*`。若新增统计域名进 `host_permissions`，旧用户自动更新时会被 Chrome 停用并弹窗要求重新授权。如未来实施，工程上必须采用纯标准 CORS `fetch`（不新增 `host_permissions`）或仅在用户勾选时动态申请 `optional_host_permissions`。
  4. **统计偏差**：隐私敏感人群 Opt-in 开启率通常仅 5%–15%，样本偏向深度拥护者，无法替代卸载页与全量 CWS 后台趋势。

### 2.4 推荐组合（现阶段 3 → 300 活跃用户）

**推荐立即落地的零遥测组合：`(a) CWS 后台 + 官方 GA4 UTM` + `(b) GitHub 自动快照` + `(c) 静态卸载反馈页` + `(d) 本机成就计数器 + 种子用户访谈`**，并 **暂缓 `(e)`**。

| 业务问题 | 由谁回答 | 是否违背无遥测 |
| --- | --- | --- |
| 哪个渠道带来最多真实安装？ | **(a) CWS 托管 GA4 + UTM 规范** + **(b) GitHub Referrers** | 否 |
| 新人装完有没有留下来？哪个版本出问题？ | **(a) CWS 后台日安装/日卸载 + Weekly Users（按版本）** | 否 |
| 流失的用户为什么卸载？ | **(c) 静态卸载反馈页** | 否 |
| 7 日内是否真的完成了 ≥3 条批注 + 1 次导出？ | **种子用户群 7 日激活打卡** + **(d) 本机计数器** + **评价里程碑触达** | 否 |
| 桌面端与 8 款本地 Agent 是否有真实需求？ | **(b) GitHub Release 二进制下载量** + **Issue / 社区反馈** | 否 |

---

## 3. 渠道归因规范（UTM Naming Standard）

### 3.1 统一规则

- **基础商品链接（Base URL）**：
  `https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm`
- **编码铁律**：
  1. 全部小写 ASCII，仅使用 `[a-z0-9_]`（统一用下划线 `_` 分词，禁止空格、中文、大小写混用，防止 GA4 报表裂成多行）。
  2. 必填三参数：`utm_source`（平台/载体）、`utm_medium`（流量形态）、`utm_campaign`（具体页面、社区版块或发版批次）。
  3. 同一页面有多个安装按钮时，可按需追加可选参数 `utm_content`（如 `nav`、`hero`、`mid`、`footer`、`banner`），在 GA4 Explore 报表中用 `Session manual ad content` 区分点击位置。
- **严禁加 UTM 的例外位置（必须保持纯净规范 URL）**：
  - 官网 HTML 中 `application/ld+json` 结构化数据的 `downloadUrl` / `installUrl`（供搜索引擎与大模型索引规范链接）。
  - `store/llms.txt`（大模型规范索引入口）。
  - 扩展与桌面端内部更新检测/配对配置：`store/updates.json`、`src/core/updates.js`、`src/ext/updates.js`、`desktop/platform.mjs`（更新校验器白名单锁定固定 URL）。
  - 扩展内评价邀请链接 `src/core/review-prompt.js`（`/reviews` 路径仅作老用户评价跳转，不计入拉新渠道）。
  - 历史发版档案与审核回执：`docs/RELEASE_*.md`、`store/REVIEW*.md`。

### 3.2 标准渠道 UTM 映射表

| 渠道 / 入口 | `utm_source` | `utm_medium` | `utm_campaign` | 可选 `utm_content` | 完整链接示例 |
| --- | --- | --- | --- | --- | --- |
| 官网中文首页 | `website` | `landing` | `zh_home` | `nav` / `hero` / `mid` / `footer` | `...?utm_source=website&utm_medium=landing&utm_campaign=zh_home&utm_content=hero` |
| 官网英文首页 | `website` | `landing` | `en_home` | `nav` / `hero` / `mid` / `footer` | `...?utm_source=website&utm_medium=landing&utm_campaign=en_home&utm_content=hero` |
| 中文免安装沙盒 `try.html` | `website` | `sandbox` | `zh_try` | `nav` / `banner` | `...?utm_source=website&utm_medium=sandbox&utm_campaign=zh_try&utm_content=banner` |
| 英文免安装沙盒 `en/try.html` | `website` | `sandbox` | `en_try` | `nav` / `banner` | `...?utm_source=website&utm_medium=sandbox&utm_campaign=en_try&utm_content=banner` |
| 中文 Obsidian 对比页 | `website` | `seo_compare` | `zh_obsidian` | `nav` / `hero` / `footer` | `...?utm_source=website&utm_medium=seo_compare&utm_campaign=zh_obsidian` |
| 英文 Obsidian 对比页 | `website` | `seo_compare` | `en_obsidian` | `nav` / `hero` / `footer` | `...?utm_source=website&utm_medium=seo_compare&utm_campaign=en_obsidian` |
| 中文 / 英文桌面下载页 | `website` | `download_page` | `zh_download` / `en_download` | `nav` / `footer` | `...?utm_source=website&utm_medium=download_page&utm_campaign=zh_download` |
| GitHub 中文 README | `github` | `readme` | `zh_readme` | `top_cta` / `quickstart` | `...?utm_source=github&utm_medium=readme&utm_campaign=zh_readme` |
| GitHub 英文 README | `github` | `readme` | `en_readme` | `top_cta` / `quickstart` | `...?utm_source=github&utm_medium=readme&utm_campaign=en_readme` |
| GitHub 文档（入门/桌面/配套） | `github` | `docs` | `getting_started` / `desktop` / `companion` | — | `...?utm_source=github&utm_medium=docs&utm_campaign=getting_started` |
| GitHub Issue 互动回复 | `github` | `issue_reply` | `seed_outreach` | — | `...?utm_source=github&utm_medium=issue_reply&utm_campaign=seed_outreach` |
| Hacker News（Show HN） | `hackernews` | `community` | `show_hn_v1_2` | — | `...?utm_source=hackernews&utm_medium=community&utm_campaign=show_hn_v1_2` |
| Reddit（按子版块区分） | `reddit` | `community` | `r_obsidianmd` / `r_claudeai` / `r_localllama` / `r_pkms` | — | `...?utm_source=reddit&utm_medium=community&utm_campaign=r_obsidianmd` |
| Obsidian 官方论坛 | `obsidian_forum` | `community` | `share_showcase` | — | `...?utm_source=obsidian_forum&utm_medium=community&utm_campaign=share_showcase` |
| Product Hunt | `producthunt` | `launch` | `ph_v1_2` | — | `...?utm_source=producthunt&utm_medium=launch&utm_campaign=ph_v1_2` |
| V2EX | `v2ex` | `community` | `create_v1_2` | — | `...?utm_source=v2ex&utm_medium=community&utm_campaign=create_v1_2` |
| 少数派（sspai） | `sspai` | `article` | `pkm_workflow` | — | `...?utm_source=sspai&utm_medium=article&utm_campaign=pkm_workflow` |
| 掘金（Juejin） | `juejin` | `article` | `highlight_agent_eng` | — | `...?utm_source=juejin&utm_medium=article&utm_campaign=highlight_agent_eng` |
| 即刻（Jike） | `jike` | `social` | `launch_v1_2` | — | `...?utm_source=jike&utm_medium=social&utm_campaign=launch_v1_2` |
| 知乎（Zhihu） | `zhihu` | `qa` | `web_highlighter` | — | `...?utm_source=zhihu&utm_medium=qa&utm_campaign=web_highlighter` |
| 小红书（Xiaohongshu） | `xiaohongshu` | `social` | `quote_card` | — | `...?utm_source=xiaohongshu&utm_medium=social&utm_campaign=quote_card` |
| X / Twitter | `x` | `social` | `launch_thread_v1_2` | — | `...?utm_source=x&utm_medium=social&utm_campaign=launch_thread_v1_2` |
| Awesome 列表 / 开源周刊 | `awesome_list` | `directory` | `ruanyf_weekly` / `hellogithub` / `awesome_obsidian` / `awesome_obsidian_zh` / `awesome_claude_code` / `awesome_codex_cli` | — | `...?utm_source=awesome_list&utm_medium=directory&utm_campaign=ruanyf_weekly` |
| YouTube 视频简介/置顶评论 | `youtube` | `video` | `promo_en_1m29`（教程用 `tutorial_<主题>`） | — | `...?utm_source=youtube&utm_medium=video&utm_campaign=promo_en_1m29` |
| B站 视频简介/置顶评论 | `bilibili` | `video` | `promo_zh_1m29`（教程用 `tutorial_<主题>`） | — | `...?utm_source=bilibili&utm_medium=video&utm_campaign=promo_zh_1m29` |

### 3.3 现有链接替换清单（供工程与增长角色后续实施）

> 截至 2026-12-18 盘点全仓，所有面向用户的商店跳转链接均未带 UTM 参数。请按以下优先级实施：

#### 第一批：官网页面（工程角色实施，随官网部署同步上线）

| 文件路径 | 需替换行号（`<a href="...">`） | 建议 UTM | 备注（须保留纯净的位置） |
| --- | --- | --- | --- |
| `store/index.html` | L148 (`nav`), L160 (`hero`), L328 (`mid`), L401 (`footer`) | `utm_source=website&utm_medium=landing&utm_campaign=zh_home&utm_content=<位置>` | **保留 L44–45 JSON-LD 不加 UTM** |
| `store/en/index.html` | L148 (`nav`), L160 (`hero`), L328 (`mid`), L401 (`footer`) | `utm_source=website&utm_medium=landing&utm_campaign=en_home&utm_content=<位置>` | **保留 L44–45 JSON-LD 不加 UTM** |
| `store/try.html` | L276 (`nav`), L344 (`banner`) | `utm_source=website&utm_medium=sandbox&utm_campaign=zh_try&utm_content=<位置>` | 支撑 EXP-A1 沙盒转化实验 |
| `store/en/try.html` | L276 (`nav`), L344 (`banner`) | `utm_source=website&utm_medium=sandbox&utm_campaign=en_try&utm_content=<位置>` | 支撑 EXP-A1 沙盒转化实验 |
| `store/obsidian-web-highlighter.html` | L105 (`nav`), L115 (`hero`), L250 (`footer`) | `utm_source=website&utm_medium=seo_compare&utm_campaign=zh_obsidian&utm_content=<位置>` | **保留 L40 JSON-LD 不加 UTM** |
| `store/en/obsidian-web-highlighter.html` | L105 (`nav`), L115 (`hero`), L250 (`footer`) | `utm_source=website&utm_medium=seo_compare&utm_campaign=en_obsidian&utm_content=<位置>` | **保留 L40 JSON-LD 不加 UTM** |
| `store/download.html` | L60 (`nav`), L145 (`footer`) | `utm_source=website&utm_medium=download_page&utm_campaign=zh_download&utm_content=<位置>` | 保持轻量文本链接样式 |
| `store/en/download.html` | L65 (`nav`), L177 (`footer`) | `utm_source=website&utm_medium=download_page&utm_campaign=en_download&utm_content=<位置>` | 保持轻量文本链接样式 |

#### 第二批：仓库 README 与入门文档（工程/文档角色实施）

| 文件路径 | 需替换行号 | 建议 UTM |
| --- | --- | --- |
| `README.md` | L12 (`top_cta`), L70 (`quickstart`) | `utm_source=github&utm_medium=readme&utm_campaign=zh_readme&utm_content=<位置>` |
| `README.en.md` | L12 (`top_cta`), L70 (`quickstart`) | `utm_source=github&utm_medium=readme&utm_campaign=en_readme&utm_content=<位置>` |
| `docs/GETTING_STARTED.md` | L3 | `utm_source=github&utm_medium=docs&utm_campaign=getting_started` |
| `docs/DESKTOP.md` | L5 | `utm_source=github&utm_medium=docs&utm_campaign=desktop` |
| `store/COMPANION.md` | L9 | `utm_source=github&utm_medium=docs&utm_campaign=companion` |

#### 第三批：待发布渠道文案库（增长与内容角色在对外发布前替换）

| 文件路径 | 涉及数量 | 替换说明 |
| --- | --- | --- |
| `docs/growth/launch-kit/china-wave.md` | 13 处商店链接 | 按 V2EX / 少数派 / 掘金 / 即刻 / 知乎 / 小红书 / B站 / Issue #1 回复各自对应 3.2 节 UTM 替换 |
| `docs/growth/launch-kit/global-wave.md` | 15 处商店链接 | 按 Show HN / Reddit 4 个子版块 / Obsidian Forum / Product Hunt / X / YouTube 各自替换 |
| `docs/growth/launch-kit/awesome-prs.md` | 7 处商店链接 | 按各列表对应的 `utm_campaign` 替换 |

#### ⚠️ 工程实施必须同步更新的自动化测试

目前以下两份测试文件对官网商店按钮的 `href` 做**精确整串相等**断言（不允许带查询参数），工程角色给官网添加 UTM 时需同步把断言升级为「校验 `url.origin + url.pathname === store` 且只允许白名单 `utm_*` 键、全小写下划线格式」：

1. `test/website.test.mjs`：L160 (`index.html`)、L186 (`download.html`)、L259 (`obsidian-web-highlighter.html`)、L277 (`en/index.html`)、L303 (`en/download.html`)、L344 (`en/obsidian-web-highlighter.html`)、L364 (`try.html` & `en/try.html`)。
2. `test/desktop-site-browser.test.mjs`：L123 (`index.html` 主 CTA)、L135–136 (`download.html` 顶部链接)。
3. *已核实兼容*：`test/release-consistency.test.mjs`（L30）使用 `.includes(store)` 检查 `README*.md`，追加 `?utm_...` 不会破坏该测试。

---

## 4. 每周一复盘周报模板（Weekly Review Template）

对齐 [产品运营体系](./OPERATING_MODEL.md#3-节奏) 的周一数据与反馈复盘节奏，每周一早上执行一次命令自动生成含实时快照与环比（对比约 7 天前记录）的 Markdown 草稿，再补录 CWS 后台/GA4 与社区/质量要点即可开会：

```bash
export PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
node tools/growth-snapshot.mjs --write --weekly
# 如仅需基于本地最新已保存快照快速重出草稿（不联网）：
node tools/growth-snapshot.mjs --weekly --offline
```

### 标准复盘模板

```markdown
# ContextFlow 每周一指标与反馈复盘（YYYY-MM-DD）

> 对比基线：YYYY-MM-DD（WoW） · 商店公开版本：`1.x.y` · 商店语言：`...`

## 1. 核心指标快照与环比（WoW）

| 层级 | 指标 | 本周数值 | 环比变化 | 来源 |
| --- | --- | --- | --- | --- |
| 北极星（代理） | Chrome 商店周活跃安装数（Weekly Users） | | | 自动（`growth-snapshot.mjs`） |
| 获客 | Chrome 商店 7 日展示次数（Impressions） | | | 手工（CWS Dashboard CSV） |
| 激活 | Chrome 商店 7 日安装 / 卸载（净增） | | | 手工（CWS Dashboard CSV） |
| 激活 | 商店页 → 安装转化率（GA4 `install / page_view`） | | | 手工（CWS 托管 GA4） |
| 激活 | 种子用户 7 日激活率（≥3 批注 + 1 导出） | | | 手工（社区角色样本） |
| 留存 | 周卸载率 / W1・W4 留存代理 | | | 手工（CWS Dashboard CSV） |
| 留存（守卫） | 最新版升级覆盖率（D+7） | | | 手工（CWS Users by version） |
| 口碑 | Chrome 商店评分数 / 平均星级 | | | 自动（`growth-snapshot.mjs`） |
| 口碑 | GitHub Stars / Forks / Open Issues | | | 自动（`growth-snapshot.mjs`） |
| 获客 | GitHub 14 天独立访问（Views Uniques） | | | 自动（`growth-snapshot.mjs`） |
| 进阶激活 | 最近 3 版安装包下载量（不含 `.sha256`） | | | 自动（`growth-snapshot.mjs`） |

### 分渠道获客与转化（Top 5）
- **GA4 UTM 渠道（Source / Medium / Campaign → `page_view` → `install` → 转化率）**：
  1. `...`
- **GitHub 14 天 Top Referrers**：`...`

## 2. 本周实验与结论

| 实验编号 | 改动/动作 | 核心指标与样本量 | 结论（继续观察 / 达标固化 / 需调整 / 停止） |
| --- | --- | --- | --- |
| EXP-A? | | | |

## 3. 反馈与质量要点

- **卸载反馈 Top 3 原因**（社区角色）：
- **新 Issue / 种子用户访谈原声**（社区角色）：
- **热门阅读站兼容性与 P0/P1 缺陷**（质量角色）：

## 4. 下周重点（产品负责人确认）

- **P0（激活与留存优先）**：
- **P1（体验与兼容性修复）**：
- **小流量渠道验证**（仅在无 P0 阻塞时执行）：
- **需创始人决策 / 后台登录处理**：
```

---

## 5. v1.2.0 激活实验看板（Experiment Board）

> 原则：v1.2.0 的 5 项核心激活改动（`try.html` 沙盒、Obsidian 一键发送、空状态引导、未连接提示、评价邀请）均为面向“首分钟与首周留存”的验证实验。在 3 → 50 用户的早期小样本阶段，任何定量指标必须达到**最低样本量**并与**种子用户定性观察 / 卸载原因**联合判定，禁止对个位数波动下结论。

### 5.1 实验总览

| 编号 | 改动模块 | 状态 | 主验证指标 | 最低样本门槛 | 观察窗口 |
| --- | --- | --- | --- | --- | --- |
| **EXP-A1** | `try.html` 免安装交互沙盒 | `READY`（待 UTM 与 GA4 开通） | GA4 沙盒来源安装转化率 vs 首页直达 | 单组 ≥30 次 `page_view` | UTM 上线后 14 天（D+16 复盘） |
| **EXP-A2** | Obsidian 一键发送（`obsidian://new` 免桌面端） | `READY`（待 v1.2.0 上架） | 首周卸载率 + 种子 7 日激活率 | ≥25 新安装 & ≥10 种子用户 | v1.2.0 覆盖 ≥70% 后 14 天 |
| **EXP-A3** | 侧栏空状态 3 步引导 | `READY`（待 v1.2.0 上架） | 安装 D0–D1 卸载比 + 90 秒首批注完成率 | ≥25 新安装 & ≥10 种子测试 | v1.2.0 上架后 14 天 |
| **EXP-A4** | 温和未连接提示（非报错态） | `READY`（待 v1.2.0 上架） | “以为扩展坏了”反馈占比 + 桌面端下载比 | ≥30 新安装 / 1 个月周期 | v1.2.0 上架后 28 天 |
| **EXP-A5** | 克制里程碑 Chrome 商店评价邀请 | `READY`（待 v1.2.0 上架） | CWS 新增评分数、均分与骚扰差评数 | ≥30 活跃安装 | v1.2.0 上架后 28 天 |

### 5.2 实验详卡

#### EXP-A1：`try.html` 免安装交互沙盒
- **改动位置**：`store/try.html`、`store/en/try.html` 及首页首屏沙盒入口。
- **假设**：用户在不安装扩展、零信任成本的前提下，15 秒内亲手体验「划词批注 → 1px 空间虚线 → Obsidian/Markdown 预览导出」，对核心价值的信心显著高于纯图文介绍，从而提升到达商店页后的安装转化率。
- **指标**：
  - 主指标：GA4 中 `utm_medium=sandbox`（`zh_try` / `en_try`）的 `install / page_view` 安装转化率，对照 `utm_medium=landing`（`zh_home` / `en_home`）。
  - 辅助指标：沙盒页带来的 `install` 占官网总安装的比重。
- **判断标准**：
  - **通过**：沙盒来源安装转化率 **≥ 35%**，或高于首页直达 **≥ +10 个百分点**（两组均 ≥30 次 `page_view`）。
  - **调整信号**：若转化率低于首页直达，排查沙盒交互是否过于复杂、或移动端访客占比过高导致无法安装 Chrome 扩展（在 GA4 按设备类别拆分桌面 vs 移动）。
- **观察窗口**：UTM 替换部署 + 小流量投放启动后 **14 天**（预留 GA4 24–48h 最终化延迟，D+16 输出结论）。

#### EXP-A2：Obsidian 一键发送（免桌面端 `obsidian://new` URI）
- **改动位置**：[`src/core/obsidian-uri.js`](../../src/core/obsidian-uri.js)（短文直传 + 超过 6,000 编码字符自动降级 `&clipboard`）、`src/skill/main.js`、`src/ext/library.js`。
- **假设**：过去“想把笔记同步到 Obsidian 必须先装未签名桌面端”是最大的首周流失悬崖；允许纯扩展用户 1 次点击把 Markdown 送进 Obsidian 后，7 日内完成“≥3 批注 + 1 导出/同步”的激活率与首周留存率将显著上升。
- **指标**：
  - 主指标：v1.2.0 新用户 **7 日卸载率**（对比 v1.1.7 基线）与 **种子用户 7 日核心激活率**。
  - 守卫指标：卸载反馈页中“配置/同步太麻烦”占比；GitHub Issue 中 `obsidian://new` 协议失败/图片丢失/剪贴板降级困惑反馈数。
- **判断标准**：
  - **通过**：种子样本（≥10 人）7 日激活率 **≥ 50%**，且 CWS 首周卸载率环比下降 **≥ 10 个百分点**（或绝对值 **≤ 30%**）。
  - **热修信号**：若因未装 Obsidian、Vault 未打开、或超长文本剪贴板模式未提示清晰导致 ≥2 例失败反馈，立即补充引导文案与失败回退下载。
- **观察窗口**：v1.2.0 在 Chrome 商店公开且版本升级覆盖率 ≥70% 后的 **14 天**。

#### EXP-A3：侧栏空状态 3 步引导
- **改动位置**：`src/skill/record-list.js`（空列表时展示 01 拖选批注 / 02 悬停换色与 1px 虚线 / 03 底部免桌面端带走笔记）。
- **假设**：新装用户首次打开侧栏看到空白列表容易迷茫并当场卸载；明确 3 步动作能把首次“Aha 时刻”压缩到 90 秒内，降低安装 48 小时内的快速流失（D0–D1 Churn）。
- **指标**：
  - 主指标：CWS 后台 **48 小时卸载/安装比**（对比发版前基线）与 **种子用户首次实操 90 秒内独立完成首条批注比例**。
  - 辅助指标：卸载页“不知道怎么用/界面看不懂”占比。
- **判断标准**：
  - **通过**：种子用户中 **≥ 80%** 在无人工提示下 90 秒内完成第 1 条批注；且安装后 48 小时卸载/安装比 **≤ 20%**（样本 ≥25 次安装）。
  - **调整信号**：若超过 20% 种子用户仍找不到如何唤出侧栏（说明断点在空状态之前，即工具栏固定/点击图标步骤），由体验设计角色补充安装后自动打开 `demo.html` 引导。
- **观察窗口**：v1.2.0 公开上架后 **14 天**。

#### EXP-A4：温和未连接提示（非报错态）
- **改动位置**：`src/skill/main.js`（`unpaired_ai_title`）、`src/skill/popover.js`、`src/ext/options.js`（明确告知基础高亮、批注、导出均已可用，本地 AI 与自动同步按需连接桌面端）。
- **假设**：新用户在未配对桌面端时点击 AI 解释/追问，如果看到红色报错会误以为“插件装坏了”直接卸载；改为温和的能力分层引导后，可消除误解型卸载，同时不削弱真正需要本地 Agent 用户的桌面端安装意愿。
- **指标**：
  - 主指标：卸载反馈页与 GitHub Issue 中“连不上/报错不能用/必须装客户端”类投诉占比。
  - 守卫指标：桌面端安装包下载量 / CWS 活跃用户数维持 **≥ 15%**。
- **判断标准**：
  - **通过**：因误把未连接当报错引发的差评或 Issue 为 **0**，卸载反馈相关项 **< 10%**，桌面端下载比保持健康。
  - **调整信号**：若用户普遍没意识到需要桌面端才能使用本机 8 款 Agent，强化提示卡片中的“为什么需要桌面端”一句话说明与官网下载直达。
- **观察窗口**：v1.2.0 公开上架后 **28 天**。

#### EXP-A5：克制里程碑 Chrome 商店评价邀请
- **改动位置**：[`src/core/review-prompt.js`](../../src/core/review-prompt.js)、`src/ext/library.js`（严格满足 `(annotatedArticles >= 3 && exportsCount >= 1) || exportsCount >= 3` 且未关闭/未在 14 天延后期内，仅在「我的阅读库」呈现单行温和邀请）。
- **假设**：仅在用户通过多次批注与导出获得明确回报后再发出单行可永久关闭的邀请，能以零骚扰成本打破 `0 评分` 的信任冷启动。
- **指标**：
  - 主指标：Chrome 商店新增评分数（`ratingCount`）与星级均值（`rating`）。
  - 守卫指标：吐槽“索要好评/弹窗打扰”的 1–3★ 差评数必须为 **0**；上线后周卸载率无异常抬升。
- **判断标准**：
  - **通过**：v1.2.0 上线 28 天内新增 **≥ 5 条真实评价**（或在 50+ 活跃用户阶段实现 **评分数 / 活跃用户 ≥ 8%**），均分 **≥ 4.8★**，且骚扰类负评为 **0**。
  - **调整信号**：若活跃用户已达 ≥30 但 28 天新增评分仍 <2 条，说明仅在「我的阅读库」展示曝光过低（很多用户只在侧栏完成导出而不常进阅读库），可在保持相同里程碑门槛前提下评估在导出成功提示旁增加极轻入口。
- **观察窗口**：v1.2.0 公开上架后 **28 天**（自然使用达到 3 篇文章 + 1 次导出通常需 3–14 天积累）。

---

## 6. 需要创始人登录与决策的事项清单

### 6.1 建议立即完成（仅登录点击，无需改代码，不影响无遥测承诺）

1. **开启 Chrome 商店官方托管 GA4**：登录 Chrome Web Store Developer Dashboard → ContextFlow → `Store listing` → `Additional metrics` → 点击 **"Opt in to Google Analytics"**（解锁 UTM 渠道归因与 `install` 安装转化统计）。
2. **标记 GA4 `install` 为关键转化事件**：开启后登录 `https://analytics.google.com/` → 进入自动创建的扩展 ID 属性 → `Admin → Conversions / Key events` → 新增并保存 `install`。
3. **补录首批 28 天基线 CSV**：在 Chrome Web Store 开发者后台导出最近 28 天的 `Impressions`、`Installs & Uninstalls`、`Users` CSV 发给数据角色，建立 v1.2.0 发布前基线。

### 6.2 需要创始人拍板的战略/合规决策

1. **是否引入方案 (e)「用户主动开启的匿名聚合统计」**：数据角色建议 **现阶段暂缓（至 ≥300 活跃用户再重估）**，守住“零遥测、无后端”的社区核心信任优势。
2. **卸载反馈页（方案 c）的隐私说明口径**：随社区角色卸载反馈页上线 `chrome.runtime.setUninstallURL` 前，需确认在 [`store/privacy.html`](../../store/privacy.html) 中补充“卸载后仅打开固定静态反馈页、不附带任何个人或使用数据”的披露语句。
