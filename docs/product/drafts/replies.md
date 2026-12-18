# 对外回复草稿（仅草稿，需创始人批准后由创始人发布）

> 状态：草稿 · 作者：用户成功与社区 · 2026-12-18
> 规则：不得索要好评；不@未参与的用户；不承诺具体日期。发布前请把 `{{…}}` 占位符替换掉。

## 1. Issue #1 回复草稿

**背景核对（2026-12-18 只读查询）：** [Issue #1](https://github.com/PengheLiu/ContextFlow/issues/1)「what a awsome plugin」，正文 👍🏻，由 @Lynne515 于 2026-09-04 创建；维护者已于 2026-09-11 回复「Thanks!」。所以并不是「未回复」，而是「只简短回复过、没有建立后续联系」。下面的草稿作为**一条跟进回复**，不要关闭这个 Issue，等对方回应后再说。

### 中文 + English（建议一条评论里中英双语都放上）

```markdown
@Lynne515 你好！之前只回了一句 Thanks，现在想认真补上一句：谢谢你。这是 ContextFlow 收到的第一条用户留言，对我们来说意义很大。

ContextFlow 不收集任何使用数据，所以我们其实不知道大家实际怎么用它。想请教你几个小问题，方便的话随便回答一两个就好：

1. 你平时主要用 ContextFlow 读什么？（论文、技术文档、新闻、长文……）
2. 最常用的是哪个功能？有没有哪一步让你觉得别扭，或者差点放弃？
3. 读完之后，你的批注一般会去哪里？（留在浏览器、下载 Markdown、Obsidian 或其他笔记软件……）

另外，我们正在找 10–20 位**种子用户**：可以提前试用新版本，遇到的问题会优先排查，也有直接找到我的渠道。不需要写评价，也不需要推广，只是偶尔聊聊使用感受。如果你感兴趣，在这里回复一声就好；不方便也完全没关系。

再次感谢你的鼓励 🙏

---

Hi @Lynne515! I only said "Thanks" last time, so let me say it properly: thank you. This was the very first message ContextFlow received from a user, and it meant a lot.

ContextFlow collects no usage data, so we honestly don't know how people use it. If you have a minute, I'd love to hear any of these:

1. What do you mostly read with ContextFlow? (papers, docs, news, long-form articles…)
2. Which feature do you use most? Was there any step that felt awkward or almost made you give up?
3. Where do your notes usually end up afterwards? (in the browser, downloaded Markdown, Obsidian or another notes app…)

We're also looking for 10–20 **early users** who'd like to try new versions first, get priority help with any issues, and have a direct line to me. No reviews or promotion expected, just an occasional chat about how it's going. If that sounds interesting, just reply here. No pressure at all.

Thanks again for the encouragement 🙏
```

**发布后跟进：**

- 对方回复使用场景 → 24 小时内回复致谢，记入主题台账（`source:seed` 候选）。
- 对方愿意成为种子用户 → 询问更方便的私下联系方式（邮箱 / 群），**不要在公开 Issue 里索要或留下联系方式**；可请对方发邮件到专用邮箱（启用后）。
- 14 天无回复 → 不再追问。可在 Discussions 开启后，把这个 Issue 转为 Discussion（「分享」分类）并保留。

---

## 2. GitHub Discussions 草稿

### 2.1 分类建议

| 分类 | 格式 | 用途 | 谁能发帖 |
| --- | --- | --- | --- |
| 📣 公告 Announcements | 公告 | 版本发布、重要变更、致谢 | 仅维护者 |
| 🙏 求助 Q&A | 问答（可标记答案） | 安装、连接、使用问题；可确认是 Bug 的转为 Issue | 所有人 |
| 💡 想法 Ideas | 开放讨论 | 功能建议的早期讨论；成熟后转为 `feature_request` Issue | 所有人 |
| 📚 阅读工作流 Show and tell | 开放讨论 | 分享自己的阅读 / 笔记流程、Obsidian 模板、使用技巧 | 所有人 |
| 🌱 种子用户 Early users | 开放讨论 | 招募帖、试用版本反馈汇总（公开部分；私人沟通走私密渠道） | 所有人 |
| 💬 闲聊 General | 开放讨论 | 其他话题 | 所有人 |

不单独设「网站兼容」分类：兼容问题需要可复现的网址和版本信息，直接走 `site_compat.yml` Issue 模板。

开启后，在 `.github/ISSUE_TEMPLATE/config.yml` 的 `contact_links` 中增加：

```yaml
  - name: 求助与讨论 / Q&A
    url: https://github.com/PengheLiu/ContextFlow/discussions/categories/q-a
    about: 不确定是不是 Bug？使用上有疑问？先来这里问问。
```

（分类 slug 以开启后的实际地址为准。）

### 2.2 欢迎帖（置顶，分类：📣 公告）

```markdown
# 欢迎来到 ContextFlow 讨论区 👋 / Welcome!

你好，我是 ContextFlow 的维护者 {{创始人称呼}}。

ContextFlow 是一个在网页原文旁批注、追问和导出 Markdown 的 Chrome 扩展，阅读记录保存在你自己的浏览器里，需要时再连接自己的 AI 和笔记库。我们**不收集任何使用数据**，也没有云端账号——这意味着，你在这里说的每一句话，都是我们了解 ContextFlow 好不好用的唯一方式。

**在这里可以：**

- 🙏 **求助**：安装、连接桌面端、AI 或笔记同步遇到问题，先看看[常见问题与排障](https://github.com/PengheLiu/ContextFlow/blob/main/docs/TROUBLESHOOTING.md)，没解决就来问。
- 💡 **聊想法**：说说你在读什么、想完成什么，比「加一个按钮」更有帮助。
- 📚 **分享工作流**：你怎么读论文、怎么整理到 Obsidian / Markdown / 思源？你的方法可能正好帮到别人。
- 🌱 **成为种子用户**：提前试用新版本，问题优先排查，也有直接找到维护者的渠道。见置顶的招募帖。

**确定是 Bug 或某个网站不能用？** 请用 [Issue 模板](https://github.com/PengheLiu/ContextFlow/issues/new/choose)，它会提示你填写版本和复现步骤，方便我们更快定位。

**请注意隐私：** 讨论区是公开的。请不要贴 API key、配对码、私人笔记、完整配置或阅读备份文件。

我通常会在 2 个工作日内回复。谢谢你来到这里 🙏

---

Hi, I'm {{founder name}}, the maintainer of ContextFlow, a Chrome extension for annotating web articles in place and exporting Markdown, with your reading data kept in your own browser. We collect **no usage data**, so your posts here are how we learn what works. Ask questions in Q&A, share ideas and reading workflows, or join as an early user. For bugs or site compatibility issues, please use the [issue templates](https://github.com/PengheLiu/ContextFlow/issues/new/choose). This forum is public: never post API keys, pairing codes or private notes.
```

### 2.3 种子用户招募帖（置顶，分类：🌱 种子用户）

```markdown
# 招募 10–20 位种子用户 🌱 / Looking for early users

ContextFlow 不收集使用数据，所以我们想找一些愿意偶尔聊聊的读者，一起把它打磨好。

**我们想找：**
- 经常在网页上读长文、论文或技术文档的人；
- 用 Obsidian、Markdown 或思源整理笔记的人尤其欢迎，只用浏览器批注的人也同样欢迎。

**你会得到：**
- 新版本提前试用；
- 问题优先排查，以及一个直接找到维护者的渠道；
- 每月一次可选的 15 分钟线上同步，提前看到设计稿；
- 征得你同意后，在致谢名单中署名（也可以匿名）。

**我们会请你：**
- 每两周试用一下新版本，告诉我们哪里好、哪里不好；
- 方便的话，参加一次 20 分钟的线上聊天。

**不需要**写商店评价，也不需要转发推广——是否评价不影响任何权益。

**怎么加入：** 在本帖留言说说你平时主要读什么、想让 ContextFlow 帮你解决什么。**请不要在公开回复里留下手机号或邮箱**，我会再和你约私下联系的方式。

---

We're looking for 10–20 early users: people who read long articles, papers or docs on the web (Obsidian / Markdown users especially welcome). You get early builds, priority help, a direct line to the maintainer and (with your consent) credit in our thanks list. We ask for occasional feedback and, optionally, one 20-minute chat. No reviews or promotion expected. Reply below with what you read and what you'd like ContextFlow to help with. Please don't post personal contact details publicly.
```

---

## 常用回复模板

> 根据具体情况改写，别原样复制；先感谢，再给结论和下一步。

**需要更多信息（`needs-info`）**

```markdown
谢谢你的反馈！为了复现这个问题，能再补充一下这几项吗：
- 扩展版本（`chrome://extensions` 里可以看到）和浏览器版本；
- 一个可以公开打开、能复现问题的网址；
- 「帮助与诊断」→「运行诊断」→「复制脱敏报告」的内容（只包含版本和计数，粘贴前也请再看一遍）。
如果暂时不方便也没关系，有空时回复就行。
```

**已确认，排入版本**

```markdown
复现了，谢谢你这么清楚的描述！这是我们这边的问题，已排进下一个版本修复。修好之后我会在这里告诉你。在那之前，可以先这样绕过：{{临时办法}}。
```

**已修复，等待商店审核（`fixed-pending-release`）**

```markdown
已在 v{{x.y.z}} 修复，正在等待 Chrome 商店审核（通常需要 1–3 天）。商店上线后我会再来这里告诉你；更新后记得刷新已打开的文章页。
```

**已上线（`released`）**

```markdown
v{{x.y.z}} 已在 Chrome 商店上线，这个问题应该已经解决了：更新后刷新页面即可。如果还有问题，直接在这里回复，我会重新打开。再次感谢你的反馈，也已在更新说明里致谢（如不希望署名请告诉我）🙏
```

**暂时无法复现**

```markdown
我用 {{版本 / 浏览器 / 网址}} 试了几次，暂时没能复现。方便的话能录一段短视频或截图（请遮挡私人内容），或者告诉我从打开页面到出问题的每一步吗？我先保持这个 Issue 打开，14 天内没有新信息的话会先关闭，之后随时可以重新打开。
```

**不打算做（`wontfix`）**

```markdown
谢谢你认真地提出这个想法。我们认真考虑过，暂时不会做，原因是：{{原因，例如与本地优先 / 零遥测承诺冲突，或超出核心范围}}。如果你的目的是{{对方真正想完成的事}}，现在可以这样做：{{替代办法}}。如果之后情况变化，我会回到这里更新。
```

**用户误贴了敏感信息**

```markdown
提醒一下：刚才的内容里包含了 {{API key / 配对码}}，我已经帮你把那部分隐藏了。为了安全，建议尽快在服务提供方那里**作废并重新生成**这个密钥。如果是连接凭据：桌面端用户可以在「设置与帮助 → 浏览器授权」里撤销后重新连接；命令行服务用户重新运行配对命令，旧配对码会立即失效。
```

**一句话反馈 / 卸载原因**

```markdown
谢谢你花时间告诉我们原因，这对我们真的很有帮助。{{针对原因的一句具体回应，例如：这个网站的问题我们已经记下并会测试 / 桌面端连接步骤确实偏多，我们正在简化}}。如果之后愿意再试，或者想多聊几句，随时在这里留言。
```

**Chrome 商店差评回复**

```text
谢谢你的真实反馈，抱歉给你带来了不好的体验。{{具体回应：问题原因 / 已修复的版本 / 临时办法}}。如果方便，可以在 https://pengheliu.github.io/ContextFlow/feedback.html 告诉我们更多细节，我们会尽快跟进。
```

（不请求修改评分；问题修复后再回复一次说明。）
