// 品牌资源生成器。
//
// 标记的几何只在这里定义一次 —— 之前 mark/logo/logo-dark/icon 各存了一份
// 相同路径，改一处就会走形。
//
// 用法：node tools/gen-assets.mjs        生成 SVG
//      node tools/gen-assets.mjs --png  再渲染 PNG（需要本机装了 Chrome）
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const C = {
  paper: '#f7f7f5',
  line: '#dfded6',
  ink: '#141413',       // 墨黑主正文行与字标
  quiet: '#b5b2a6',     // 次正文行
  toolbarQuiet: '#7a7870', // 16px 工具栏高对比次正文行
  accent: '#be3c0c',    // v1.2 编辑朱红（高亮行 · 引线 · 边笺）
  fold: '#f2b9a5',      // 边笺右上折角浅朱红
  slipLines: '#f7f7f5', // 边笺内文字行
  sub: '#5e5d57',
  // 深色底变体
  dInk: '#ecebe5', dQuiet: '#9d9a90', dAccent: '#ff7238', dFold: '#ffbfa6', dSlipLines: '#ffffff', dSub: '#a8a59b',
};

/**
 * 方案 A「朱笺引流」品牌标记（24×24）：
 * 左侧是墨黑与高亮朱红的正文行，一缕精致虚线引流至右侧折角「朱红边笺」——
 * 一眼读懂「在原文旁写批注」的产品核心。
 */
const mark = ({ ink, quiet, accent, fold, slipLines, compact = false }) => compact ? `
    <path d="M2 6h7.8" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>
    <path d="M2 12h7" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M2 18h6.4" stroke="${quiet}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M11.2 12 C12.4 12, 12.6 9.4, 13.8 9.4" stroke="${accent}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M15.8 4 H19.6 L22.4 6.8 V18.2 A1.8 1.8 0 0 1 20.6 20 H15.8 A1.8 1.8 0 0 1 14 18.2 V5.8 A1.8 1.8 0 0 1 15.8 4 Z" fill="${accent}"/>
    <path d="M19.6 4 V6.0 A0.8 0.8 0 0 0 20.4 6.8 H22.4 Z" fill="${fold}"/>
    <path d="M16.3 10.6h3.8M16.3 14.2h2.6" stroke="${slipLines}" stroke-width="1.55" stroke-linecap="round"/>` : `
    <path d="M2 6.2h7.6" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M2 11.4h6.8" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M2 16.6h6.2" stroke="${quiet}" stroke-width="2.0" stroke-linecap="round"/>
    <path d="M10.8 11.4 C12.4 11.4, 12.6 8.4, 14.3 8.4" stroke="${accent}" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="1.9 1.6"/>
    <path d="M16.2 4.2 H19.8 L22.5 6.9 V17.4 A1.8 1.8 0 0 1 20.7 19.2 H16.2 A1.8 1.8 0 0 1 14.4 17.4 V6.0 A1.8 1.8 0 0 1 16.2 4.2 Z" fill="${accent}"/>
    <path d="M19.8 4.2 V6.1 A0.8 0.8 0 0 0 20.6 6.9 H22.5 Z" fill="${fold}"/>
    <path d="M16.4 10.3h3.9M16.4 13.6h2.7" stroke="${slipLines}" stroke-width="1.45" stroke-linecap="round"/>`;

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const SANS_CJK = "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', sans-serif";
const SERIF_CJK = "Georgia, 'Songti SC', 'Noto Serif CJK SC', serif";

const files = {
  'mark.svg': `<!-- ContextFlow 笺流标记 · 方案 A「朱笺引流」（几何定义见 tools/gen-assets.mjs，勿手改） -->
<svg width="24" height="24" viewBox="0 0 24 24" fill="none"
     xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ContextFlow">${mark(C)}
</svg>
`,

  'logo.svg': logo({ ink: C.ink, quiet: C.quiet, accent: C.accent, fold: C.fold, slipLines: C.slipLines, sub: C.sub, variant: '浅色底' }),
  'logo-dark.svg': logo({ ink: C.dInk, quiet: C.dQuiet, accent: C.dAccent, fold: C.dFold, slipLines: C.dSlipLines, sub: C.dSub, variant: '深色底' }),

  'icon.svg': `<!-- ContextFlow 笺流方形图标：桌面端应用图标 / 商店图标 / 头像（勿手改） -->
<svg width="512" height="512" viewBox="0 0 512 512" fill="none"
     xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ContextFlow">
  <rect width="512" height="512" rx="112" fill="${C.paper}"/>
  <rect x="4" y="4" width="504" height="504" rx="108" stroke="${C.line}" stroke-width="8"/>
  <g transform="translate(80 86) scale(14.5)">${mark(C)}
  </g>
</svg>
`,

  /**
   * 浏览器工具栏图标。与 icon.svg 的区别是紧贴边界、去背景框与微调小尺寸线宽：
   * 16px 工具栏格子下墨黑正文行、朱红高亮、连线与折角朱红边笺保持极高辨识度。
   */
  'toolbar.svg': `<!-- ContextFlow 笺流工具栏图标（几何见 tools/gen-assets.mjs，勿手改） -->
<svg width="24" height="24" viewBox="0 0 24 24" fill="none"
     xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ContextFlow">${mark({
       ink: C.ink, quiet: C.toolbarQuiet, accent: C.accent, fold: C.fold, slipLines: '#ffffff', compact: true,
     })}
</svg>
`,
};

if (process.argv.includes('--cover')) {
  files['cover.svg'] = cover({ bg: '#141413', ink: C.dInk, quiet: C.dQuiet, accent: C.dAccent, fold: C.dFold, slipLines: C.dSlipLines, sub: C.dSub, hint: '#7d7a72' });
  files['cover-light.svg'] = cover({ bg: C.paper, ink: C.ink, quiet: C.quiet, accent: C.accent, fold: C.fold, slipLines: C.slipLines, sub: C.sub, hint: '#7a7870' });
}

function logo({ ink, quiet, accent, fold, slipLines, sub, variant }) {
  return `<!-- ContextFlow 笺流横版标志 · ${variant}（勿手改，见 tools/gen-assets.mjs） -->
<svg width="500" height="84" viewBox="0 0 500 84" fill="none"
     xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ContextFlow 笺流 — 带着本地笔记与 Agent，在网页原文旁批注思考">
  <g transform="translate(10 19) scale(1.95)">${mark({ ink, quiet, accent, fold, slipLines })}
  </g>
  <text x="72" y="45" font-family="${SANS}" font-size="31" font-weight="650" letter-spacing="-0.5">
    <tspan fill="${ink}">Context</tspan><tspan fill="${accent}">Flow</tspan>
  </text>
  <text x="256" y="44" font-family="${SERIF_CJK}" font-size="25" font-weight="600" fill="${ink}" letter-spacing="1.5">笺流</text>
  <text x="73" y="67" font-family="${SANS_CJK}" font-size="13.5"
        fill="${sub}" letter-spacing="0.4">带着本地笔记与 Agent，在网页原文旁批注思考</text>
</svg>
`;
}

function cover({ bg, ink, quiet, accent, fold, slipLines, sub, hint }) {
  const SHIFT = -46;
  return `<!-- ContextFlow 笺流封面 16:9（勿手改，见 tools/gen-assets.mjs） -->
<svg width="1920" height="1080" viewBox="0 0 1920 1080" fill="none"
     xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ContextFlow 笺流 — 带着本地笔记与 Agent，在网页原文旁批注思考">
  <rect width="1920" height="1080" fill="${bg}"/>
  <g transform="translate(0 ${SHIFT})">
    <g transform="translate(420 400) scale(11.6)">${mark({ ink, quiet, accent, fold, slipLines })}
    </g>
    <text x="742" y="512" font-family="${SANS}" font-size="128"
          font-weight="650" letter-spacing="-3">
      <tspan fill="${ink}">Context</tspan><tspan fill="${accent}">Flow</tspan>
    </text>
    <text x="748" y="622" font-family="${SANS_CJK}" font-size="48"
          fill="${sub}" letter-spacing="3">带着本地笔记与 Agent，在网页原文旁批注思考</text>
    <text x="960" y="754" text-anchor="middle" font-family="${SANS_CJK}"
          font-size="32" fill="${hint}" letter-spacing="1.2">原位空间批注 · 本地知识库与 Agent 联动 · 持续增量写回 Obsidian / 思源笔记 / Markdown</text>
  </g>
</svg>
`;
}

mkdirSync('assets', { recursive: true });
for (const [name, body] of Object.entries(files)) {
  writeFileSync(`assets/${name}`, body);
  console.log(`  assets/${name}`);
}

if (!process.argv.includes('--png')) {
  console.log('\n加 --png 可一并渲染 PNG');
  process.exit(0);
}

const CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/Chromium',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find(existsSync);

if (!CHROME) {
  console.error('未找到 Chrome/Chromium，跳过 PNG 渲染（SVG 已生成）');
  process.exit(0);
}

// headless 截图：透明底，靠 device-scale-factor 出高清图
const shots = [
  ['logo.svg', 'logo.png', 500, 84, 3],
  ['logo-dark.svg', 'logo-dark.png', 500, 84, 3],
  ['icon.svg', 'icon-512.png', 512, 512, 1],
  ['mark.svg', 'mark-240.png', 24, 24, 10],
  // 工具栏图标要多尺寸：Chrome 按 DPI 与位置挑，只给一个大图会被降采样糊掉
  ['toolbar.svg', 'toolbar-16.png', 24, 24, 16 / 24],
  ['toolbar.svg', 'toolbar-32.png', 24, 24, 32 / 24],
  ['toolbar.svg', 'toolbar-48.png', 24, 24, 2],
  ['toolbar.svg', 'toolbar-128.png', 24, 24, 128 / 24],
];
if (process.argv.includes('--cover')) {
  shots.unshift(['cover.svg', 'cover.png', 1920, 1080, 1], ['cover-light.svg', 'cover-light.png', 1920, 1080, 1]);
}
for (const [src, out, w, h, dpr] of shots) {
  execFileSync(CHROME, [
    '--headless', '--disable-gpu', '--hide-scrollbars',
    '--default-background-color=00000000',
    `--force-device-scale-factor=${dpr}`,
    `--window-size=${w},${h}`,
    `--screenshot=assets/${out}`,
    `file://${process.cwd()}/assets/${src}`,
  ], { stdio: 'ignore' });
  console.log(`  assets/${out}  ${Math.round(w * dpr)}x${Math.round(h * dpr)}`);
}
