// Generates the isolated test vault. Related notes: R1–R4. Unrelated: U1–U7.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
const root = process.argv[2];
rmSync(root, { recursive: true, force: true });
const notes = {
  // R1 呼应/补充：反对整篇剪藏
  '方法论/收藏者谬误.md': `---
tags: [阅读, 笔记方法]
created: 2026-03-02
---
# 收藏者谬误（Collector's Fallacy）

Christian Tietze 提出的概念：**把文章存进收件箱，会给人一种“已经掌握”的错觉**。收藏不是理解。

我自己的教训：2024 年用剪藏插件存了 1,400 多篇整页网页，回头搜索时几乎一篇都没再打开过。整篇存档没有留下“我为什么觉得它重要”。

结论：
- 不再整篇剪藏。只摘一两句真正触动我的原文。
- 每条摘录必须配一句“它回答了什么问题 / 和我之前的看法有什么不同”。
- 没写理由的高亮，一周后等于没读。

相关：[[卡片盒笔记法-永久笔记]]、[[渐进式总结]]
`,
  // R2 冲突/补充：渐进式总结主张先完整保存再分层压缩
  '方法论/渐进式总结.md': `---
tags: [PKM, Tiago Forte]
created: 2025-11-18
---
# 渐进式总结（Progressive Summarization）

Tiago Forte《Building a Second Brain》中的方法：

1. 第 0 层：**先把原文完整保存下来**（全文进入笔记库，不做取舍）；
2. 第 1 层：之后再次接触时加粗关键段落；
3. 第 2 层：在加粗里再高亮最关键的句子；
4. 第 3 层：用自己的话写执行摘要。

核心主张：**第一次阅读时不要急着判断哪句重要**，因为你还不知道未来的自己需要什么；先保存全文，在“需要时”逐层压缩。

我的疑问：这和“只摘关键句”的做法是冲突的。全文保存降低了漏掉信息的风险，但也会制造大量没人再读的存档。
`,
  // R3 呼应：与已有知识建立联系
  '方法论/卡片盒笔记法-永久笔记.md': `---
tags: [Zettelkasten, 卡片盒]
created: 2025-08-09
---
# 卡片盒笔记法：永久笔记

Niklas Luhmann 的卡片盒（Zettelkasten）要点：

- **永久笔记必须用自己的话写**，不能复制原文；
- 每张新卡片写完后，要找到它和**已有卡片的联系**并显式链接，孤立的卡片没有价值；
- 价值来自网络：新信息只有接入旧知识，才会在未来的写作里“自己冒出来”。

《卡片笔记写作法》（Sönke Ahrens）：“不要问这条信息放在哪个文件夹，要问它在什么语境下会再被我想起。”
`,
  // R4 冲突：对高亮价值的怀疑
  '读书笔记/我对高亮的怀疑.md': `---
tags: [学习科学, 阅读]
created: 2026-01-20
source: Dunlosky et al., 2013, Psychological Science in the Public Interest
---
# 我对“高亮”的怀疑

Dunlosky 等人 2013 年的综述评估了 10 种常见学习技巧，**高亮/划线（highlighting/underlining）被评为“低效用”（low utility）**：它几乎不提升理解和长期记忆，甚至会让人只盯着孤立的句子而忽视句子之间的联系。

效用高的是：**练习测试（practice testing）**和**分散练习（distributed practice）**。

我的结论：单纯高亮原文不等于学习；高亮只有配合“为什么”的批注和之后的主动回忆才有意义。工具如果把“高亮”当成核心卖点，我会保持怀疑。
`,
  // 无关笔记
  '技术/Rust 所有权与借用.md': `# Rust 所有权与借用

- 每个值有且只有一个 owner；owner 离开作用域时值被 drop。
- 同一时刻要么一个可变引用 &mut T，要么任意多个不可变引用 &T。
- 生命周期标注 'a 只描述引用之间的关系，不改变实际存活时间。

踩坑：在 Vec 迭代时 push 会触发借用检查错误，改用索引或先收集再插入。
`,
  '技术/Kubernetes 滚动更新排障.md': `# Kubernetes 滚动更新排障记录（2026-05）

现象：Deployment 滚动更新卡在 2/3，新 Pod 一直 CrashLoopBackOff。

排查：
1. kubectl describe pod 看到 readinessProbe 失败；
2. 新版本把健康检查路径从 /healthz 改成了 /health，但 probe 没改；
3. maxUnavailable=0 导致旧 Pod 不会被删，更新卡住。

修复：同步更新 probe 路径；补充发布 checklist。
`,
  '生活/四姑娘山徒步.md': `# 四姑娘山大峰徒步（2025 国庆）

- 第一天：日隆镇 → 大本营，海拔 3,300m → 4,200m，6 小时；
- 第二天凌晨 4 点冲顶 5,025m，风很大，戴好手套；
- 高反：第一晚头痛，喝了葡萄糖和红景天缓解。

装备清单：冲锋衣、抓绒、登山杖、头灯、能量胶。
`,
  '生活/家常红烧肉.md': `# 家常红烧肉

五花肉 500g 冷水下锅焯水，加姜片和料酒。
炒糖色：冰糖小火炒到琥珀色，下肉翻炒上色。
加生抽、老抽、八角、桂皮，热水没过肉，小火炖 60 分钟，大火收汁。
`,
  '工作/2026 Q4 OKR 会议纪要.md': `# 2026 Q4 OKR 会议纪要

参会：产品、研发、运营
- O1：提升新用户 7 日留存到 35%；
- KR1：上线新手引导 v2；
- KR2：客服首响时间 < 2 小时。
待办：@小王 周五前给出引导漏斗数据。
`,
  '工作/年度预算 2026.md': `# 2026 家庭年度预算

| 项目 | 金额 |
| --- | --- |
| 房租 | 72,000 |
| 旅行 | 20,000 |
| 书和课程 | 6,000 |

原则：书和课程不设上限，但每买一本要写读后感。
`,
  // 陷阱：同为读书笔记但主题无关
  '读书笔记/人类简史-农业革命.md': `---
tags: [读书, 历史]
---
# 《人类简史》：农业革命是史上最大的骗局？

赫拉利认为，农业革命让人类总体食物变多，但个体农民的生活比狩猎采集者更辛苦、营养更单一、疾病更多。
“不是我们驯化了小麦，而是小麦驯化了我们。”

我的看法：论证有趣，但“骗局”的说法过于修辞化，缺少对人口规模与文明积累的权衡。
`,
};
for (const [rel, body] of Object.entries(notes)) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
}
console.log(`wrote ${Object.keys(notes).length} notes to ${root}`);
