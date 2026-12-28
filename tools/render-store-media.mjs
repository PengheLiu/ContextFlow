// Reproducible high-fidelity renderer for ContextFlow store screenshots,
// promo tiles, README product shots, and lightweight H.264 promo videos.
//
// Usage:
//   node tools/render-store-media.mjs --images   # Render all 16 PNG assets
//   node tools/render-store-media.mjs --videos   # Render 3 MP4 demo videos
//   node tools/render-store-media.mjs --all      # Render both images & videos
//
// Environment overrides (optional):
//   CONTEXTFLOW_PLAYWRIGHT_DIR  Directory containing playwright package.json
//   CONTEXTFLOW_CHROMIUM_PATH   Path to Chrome / Chromium executable
//   CONTEXTFLOW_KATEX_DIR       Path to katex/dist directory

import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ARGS = new Set(process.argv.slice(2));
const RUN_IMAGES = ARGS.has('--images') || ARGS.has('--all') || (!ARGS.has('--videos'));
const RUN_VIDEOS = ARGS.has('--videos') || ARGS.has('--all');

// ---------------------------------------------------------------------------
// Dependency discovery (Playwright, Chrome, KaTeX)
// ---------------------------------------------------------------------------

function findPlaywright() {
  const candidates = [];
  if (process.env.CONTEXTFLOW_PLAYWRIGHT_DIR) {
    candidates.push(join(resolve(process.env.CONTEXTFLOW_PLAYWRIGHT_DIR), 'package.json'));
  }
  candidates.push(join(ROOT, 'package.json'));
  const npxDir = join(homedir(), '.npm', '_npx');
  if (existsSync(npxDir)) {
    for (const entry of readdirSync(npxDir)) {
      const pkg = join(npxDir, entry, 'node_modules', 'playwright', 'package.json');
      if (existsSync(pkg)) candidates.push(join(npxDir, entry, 'package.json'));
    }
  }
  for (const pkgPath of candidates) {
    if (!existsSync(pkgPath)) continue;
    try {
      const req = createRequire(pkgPath);
      return req('playwright');
    } catch { /* try next */ }
  }
  throw new Error('Playwright not found. Set CONTEXTFLOW_PLAYWRIGHT_DIR or install playwright.');
}

function findChrome() {
  const candidates = [
    process.env.CONTEXTFLOW_CHROMIUM_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return undefined;
}

function findKatexDist() {
  const candidates = [
    process.env.CONTEXTFLOW_KATEX_DIR,
    join(ROOT, 'node_modules', 'katex', 'dist'),
    join(homedir(), 'workspace', 'ContextFlow', 'node_modules', 'katex', 'dist'),
  ].filter(Boolean);
  // Also inspect git common dir parent for worktree checkouts
  try {
    const commonDir = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim();
    const mainRoot = resolve(ROOT, commonDir, '..');
    candidates.push(join(mainRoot, 'node_modules', 'katex', 'dist'));
  } catch { /* ignore */ }
  for (const p of candidates) {
    if (existsSync(join(p, 'katex.min.js')) && existsSync(join(p, 'katex.min.css'))) return p;
  }
  throw new Error('KaTeX dist not found. Run npm install or set CONTEXTFLOW_KATEX_DIR.');
}

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
};

function startAssetServer(katexDist) {
  let currentHtml = '<!doctype html><html><body></body></html>';
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/scene') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(currentHtml);
        return;
      }
      if (urlPath.startsWith('/katex/')) {
        const rel = urlPath.slice('/katex/'.length).replace(/\.\./g, '');
        const full = join(katexDist, rel);
        if (existsSync(full) && statSync(full).isFile()) {
          res.writeHead(200, {
            'Content-Type': MIME[extname(full)] || 'application/octet-stream',
            'Access-Control-Allow-Origin': '*',
          });
          res.end(readFileSync(full));
          return;
        }
      }
      res.writeHead(404);
      res.end('Not found');
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolveServer({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
        setHtml: (html) => { currentHtml = html; },
      });
    });
  });
}

// ---------------------------------------------------------------------------
// Forbidden copy safety guard (guarantees zero demo / unauthorized artifacts)
// ---------------------------------------------------------------------------

const FORBIDDEN_PATTERNS = [
  /demo\.html/i,
  /示例页面/,
  /练习文章/,
  /阅读练习/,
  /示例回答/,
  /本地隔离演示/,
  /等待连接/,
  /尚未授权/,
  /notes\.example\.org/i,
  /Lorem ipsum/i,
];

function assertCleanHtml(label, html) {
  for (const rx of FORBIDDEN_PATTERNS) {
    assert.ok(!rx.test(html), `[QA] Forbidden copy ${rx} detected in ${label}`);
  }
}

// ---------------------------------------------------------------------------
// Shared SVG Brand Marks & Icons (exact geometry from tools/gen-assets.mjs)
// ---------------------------------------------------------------------------

function cfMarkSvg({ size = 22, dark = false } = {}) {
  const ink = dark ? '#ecebe5' : '#141413';
  const quiet = dark ? '#9d9a90' : '#b5b2a6';
  const accent = dark ? '#ff7238' : '#be3c0c';
  const fold = dark ? '#ffbfa6' : '#f2b9a5';
  const slip = dark ? '#ffffff' : '#f7f7f5';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 6.2h7.6" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M2 11.4h6.8" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M2 16.6h6.2" stroke="${quiet}" stroke-width="2.0" stroke-linecap="round"/>
    <path d="M10.8 11.4 C12.4 11.4, 12.6 8.4, 14.3 8.4" stroke="${accent}" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="1.9 1.6"/>
    <path d="M16.2 4.2 H19.8 L22.5 6.9 V17.4 A1.8 1.8 0 0 1 20.7 19.2 H16.2 A1.8 1.8 0 0 1 14.4 17.4 V6.0 A1.8 1.8 0 0 1 16.2 4.2 Z" fill="${accent}"/>
    <path d="M19.8 4.2 V6.1 A0.8 0.8 0 0 0 20.6 6.9 H22.5 Z" fill="${fold}"/>
    <path d="M16.4 10.3h3.9M16.4 13.6h2.7" stroke="${slip}" stroke-width="1.45" stroke-linecap="round"/>
  </svg>`;
}

function cfAppIconTile(size = 48) {
  return `<div style="width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.24)}px;background:#f7f7f5;border:1.5px solid #dfded6;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.22),inset 0 1px 0 #fff;flex:none;">
    ${cfMarkSvg({ size: Math.round(size * 0.66) })}
  </div>`;
}

// Mini SVG comparing PPO vs GRPO architecture (pasted figure inside arXiv note card!)
function grpoMiniDiagramSvg(lang) {
  const isZh = lang === 'zh';
  return `<svg viewBox="0 0 296 76" width="100%" height="76" xmlns="http://www.w3.org/2000/svg" style="display:block;border-radius:7px;background:#faf9f6;border:1px solid #e7e5dc;">
    <g font-family="-apple-system,PingFang SC,sans-serif" font-size="8.5" font-weight="600">
      <text x="10" y="15" fill="#7a7870" font-size="7.5" letter-spacing="0.04em">${isZh ? 'PPO vs GRPO 显存结构对比' : 'PPO vs GRPO Memory Overhead'}</text>
      <!-- PPO Row -->
      <text x="10" y="34" fill="#5e5d57">PPO</text>
      <rect x="44" y="23" width="44" height="16" rx="4" fill="#ebe9e1" stroke="#d5d2c7"/>
      <text x="66" y="33.5" text-anchor="middle" fill="#3d3c39" font-size="7.5">Policy</text>
      <rect x="93" y="23" width="40" height="16" rx="4" fill="#ebe9e1" stroke="#d5d2c7"/>
      <text x="113" y="33.5" text-anchor="middle" fill="#3d3c39" font-size="7.5">Ref</text>
      <rect x="138" y="23" width="46" height="16" rx="4" fill="#ebe9e1" stroke="#d5d2c7"/>
      <text x="161" y="33.5" text-anchor="middle" fill="#3d3c39" font-size="7.5">Reward</text>
      <rect x="189" y="23" width="56" height="16" rx="4" fill="#fee2e2" stroke="#fca5a5"/>
      <text x="217" y="33.5" text-anchor="middle" fill="#b91c1c" font-size="7.5">Value Critic</text>
      <text x="253" y="34" fill="#b91c1c" font-size="7.5">2× VRAM</text>
      <!-- GRPO Row -->
      <text x="10" y="59" fill="#be3c0c">GRPO</text>
      <rect x="44" y="48" width="44" height="16" rx="4" fill="#fef3ed" stroke="#f3b69d"/>
      <text x="66" y="58.5" text-anchor="middle" fill="#be3c0c" font-size="7.5">Policy</text>
      <rect x="93" y="48" width="40" height="16" rx="4" fill="#fef3ed" stroke="#f3b69d"/>
      <text x="113" y="58.5" text-anchor="middle" fill="#be3c0c" font-size="7.5">Ref</text>
      <rect x="138" y="48" width="46" height="16" rx="4" fill="#fef3ed" stroke="#f3b69d"/>
      <text x="161" y="58.5" text-anchor="middle" fill="#be3c0c" font-size="7.5">Reward</text>
      <rect x="189" y="48" width="56" height="16" rx="4" fill="#ecf7f1" stroke="#86efac" stroke-dasharray="3 2"/>
      <text x="217" y="58.5" text-anchor="middle" fill="#166534" font-size="7.5">${isZh ? '组内均值替代' : 'Group Norm'}</text>
      <text x="253" y="59" fill="#1c6b42" font-size="7.5" font-weight="700">-50% VRAM</text>
    </g>
  </svg>`;
}

// ---------------------------------------------------------------------------
// Shared Base Stylesheet (ContextFlow Archival Alabaster / Obsidian / Vermilion)
// ---------------------------------------------------------------------------

const BASE_CSS = `
  :root {
    --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", sans-serif;
    --font-serif: "New York", Georgia, "Songti SC", "STSong", serif;
    --font-mono: "SF Mono", ui-monospace, Menlo, Monaco, Consolas, monospace;
    --paper: #f7f7f5;
    --raised: #ffffff;
    --sunk: #f0f0ec;
    --line: #e2e1da;
    --line-soft: #ecebe5;
    --line-strong: #c8c6bc;
    --ink: #141413;
    --ink-soft: #3d3c39;
    --quote: #5e5d57;
    --muted: #75746e;
    --accent: #be3c0c;
    --accent-soft: rgba(190, 60, 12, .13);
    --accent-wash: rgba(190, 60, 12, .07);
    --ok: #1c6b42;
    --ok-soft: #ecf7f1;
    --ok-line: #bce0cb;
    --hl-yellow: rgba(255, 214, 10, .44);
    --hl-green: rgba(52, 199, 89, .34);
    --hl-blue: rgba(10, 132, 255, .28);
    --hl-pink: rgba(255, 55, 95, .27);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    font-family: var(--font-sans); color: var(--ink);
    -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
  }

  /* Store 1280x800 editorial stage canvas */
  .stage-canvas {
    width: 1280px; height: 800px; position: relative; overflow: hidden;
    background:
      radial-gradient(ellipse 68% 44% at 88% 0%, rgba(190, 60, 12, .09), transparent 62%),
      radial-gradient(ellipse 52% 40% at 10% 100%, rgba(20, 20, 19, .04), transparent 65%),
      linear-gradient(180deg, #f8f7f3 0%, #efede6 100%);
    padding: 24px 36px 26px;
    display: flex; flex-direction: column; gap: 16px;
  }
  .stage-canvas::before {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background-image: radial-gradient(rgba(20, 20, 19, .055) 1px, transparent 1px);
    background-size: 22px 22px; opacity: .55;
  }

  /* Header band */
  .hero-header {
    position: relative; z-index: 2;
    display: flex; align-items: flex-start; justify-content: space-between; gap: 20px;
  }
  .hero-copy { display: flex; flex-direction: column; gap: 5px; max-width: 1020px; }
  .hero-title {
    font-family: var(--font-sans); font-size: 31px; font-weight: 760; line-height: 1.2;
    letter-spacing: -0.025em; color: var(--ink);
  }
  .hero-title .em { color: var(--accent); }
  .hero-sub {
    font-size: 14.5px; font-weight: 480; line-height: 1.45; color: var(--quote);
    letter-spacing: -0.005em;
  }
  .brand-pill {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 7px 13px; border-radius: 12px;
    background: rgba(255, 255, 255, .92); border: 1px solid var(--line);
    box-shadow: 0 2px 8px rgba(20, 20, 19, .06), inset 0 1px 0 #fff;
    font-size: 13.5px; font-weight: 700; letter-spacing: -0.02em; white-space: nowrap; flex: none;
  }
  .brand-pill .flow { color: var(--accent); }
  .brand-pill .cn { font-family: var(--font-serif); font-weight: 600; margin-left: 2px; color: var(--ink); }

  /* macOS Browser Window */
  .browser-win {
    position: relative; z-index: 2; flex: 1; min-height: 0;
    background: #ffffff; border-radius: 14px;
    border: 1px solid rgba(20, 20, 19, .13);
    box-shadow: 0 22px 54px -18px rgba(20, 20, 19, .24), 0 4px 14px -4px rgba(20, 20, 19, .09);
    display: flex; flex-direction: column; overflow: hidden;
  }
  .browser-chrome {
    height: 40px; flex: none; padding: 0 14px;
    background: linear-gradient(180deg, #f8f7f4 0%, #f1f0eb 100%);
    border-bottom: 1px solid var(--line);
    display: flex; align-items: center; gap: 14px;
  }
  .traffic { display: flex; align-items: center; gap: 7px; }
  .traffic i { width: 11px; height: 11px; border-radius: 50%; display: block; }
  .traffic .r { background: #ff5f57; border: 1px solid #e0443e; }
  .traffic .y { background: #febc2e; border: 1px solid #d89e24; }
  .traffic .g { background: #28c840; border: 1px solid #1aab29; }
  .addr-bar {
    flex: 1; max-width: 580px; margin: 0 auto; height: 26px; padding: 0 12px;
    background: #ffffff; border: 1px solid #dfded6; border-radius: 7px;
    display: flex; align-items: center; justify-content: center; gap: 6px;
    font: 500 11.5px/1 var(--font-mono); color: #52514c;
    box-shadow: inset 0 1px 2px rgba(20, 20, 19, .03);
  }
  .addr-bar .lock { color: #1c6b42; font-size: 11px; }
  .chrome-ext-btn {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 3px 8px; border-radius: 7px; background: #fff; border: 1px solid #dfded6;
    font-size: 11px; font-weight: 600; color: var(--ink-soft); position: relative;
  }
  .chrome-ext-btn .dot-live {
    width: 6px; height: 6px; border-radius: 50%; background: var(--ok);
    box-shadow: 0 0 0 2px rgba(28, 107, 66, .18);
  }

  /* Highlights matching src/core/highlight.js */
  mark.hl-yellow { background: var(--hl-yellow); color: inherit; padding: 1px 0; border-radius: 2px; }
  mark.hl-yellow.noted { text-decoration: underline solid rgba(120, 90, 42, .62); text-decoration-thickness: 1.2px; text-underline-offset: 3px; }
  mark.hl-green { background: var(--hl-green); color: inherit; padding: 1px 0; border-radius: 2px; }
  mark.hl-green.noted { text-decoration: underline solid rgba(22, 101, 52, .55); text-decoration-thickness: 1.2px; text-underline-offset: 3px; }
  mark.hl-blue { background: var(--hl-blue); color: inherit; padding: 1px 0; border-radius: 2px; }
  mark.hl-pink { background: var(--hl-pink); color: inherit; padding: 1px 0; border-radius: 2px; }
  mark.hl-explain {
    background: rgba(180, 83, 9, .12); color: inherit; padding: 1px 0; border-radius: 2px;
    text-decoration: underline dotted rgba(180, 83, 9, .92); text-decoration-thickness: 1.4px; text-underline-offset: 3px;
  }

  /* ContextFlow Sidebar (pixel-faithful) */
  .cf-sidebar {
    width: 374px; flex: none; background: var(--paper);
    border-left: 1px solid var(--line);
    display: flex; flex-direction: column; position: relative; z-index: 3;
    box-shadow: -8px 0 24px -12px rgba(20, 20, 19, .10);
  }
  .cf-sb-head {
    height: 46px; padding: 0 14px; border-bottom: 1px solid var(--line-soft);
    display: flex; align-items: center; justify-content: space-between; background: var(--paper);
  }
  .cf-sb-brand { display: flex; align-items: center; gap: 7px; font-weight: 700; font-size: 13.5px; letter-spacing: -0.02em; }
  .cf-sb-tools { display: flex; align-items: center; gap: 5px; color: var(--quote); font-size: 12px; }
  .cf-sb-tool-btn {
    width: 26px; height: 26px; border-radius: 7px; border: 1px solid transparent;
    display: grid; place-items: center; color: var(--quote); background: transparent;
  }
  .cf-sb-tabs {
    display: flex; align-items: center; gap: 4px; padding: 8px 12px 0;
    border-bottom: 1px solid var(--line-soft); font-size: 12px; font-weight: 560; color: var(--quote);
  }
  .cf-sb-tab {
    padding: 6px 10px 8px; border-bottom: 2px solid transparent; display: inline-flex; align-items: center; gap: 5px;
  }
  .cf-sb-tab.active { color: var(--ink); font-weight: 660; border-bottom-color: var(--accent); }
  .cf-sb-tab .cnt {
    font: 600 10.5px/1 var(--font-mono); padding: 2px 5px; border-radius: 999px;
    background: var(--sunk); color: var(--ink-soft);
  }
  .cf-sb-body {
    flex: 1; overflow: hidden; padding: 11px 12px; display: flex; flex-direction: column; gap: 9px;
  }
  .cf-card {
    background: var(--raised); border: 1px solid var(--line); border-radius: 11px;
    padding: 10px 12px; display: flex; flex-direction: column; gap: 6px;
    box-shadow: 0 1px 2px rgba(20, 20, 19, .04);
  }
  .cf-card.active {
    border-color: rgba(190, 60, 12, .42);
    box-shadow: 0 0 0 2px rgba(190, 60, 12, .08), 0 6px 16px -8px rgba(20, 20, 19, .14);
  }
  .cf-card-meta {
    display: flex; align-items: center; justify-content: space-between;
    font: 550 10.5px/1 var(--font-mono); color: var(--muted);
  }
  .cf-card-quote {
    padding-left: 9px; border-left: 2.5px solid #d97706;
    font-size: 11.5px; line-height: 1.48; color: var(--quote);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .cf-card-quote.green { border-left-color: #16a34a; }
  .cf-card-quote.blue { border-left-color: #2563eb; }
  .cf-card-quote.pink { border-left-color: #db2777; }
  .cf-card-quote.explain { border-left-color: var(--accent); }
  .cf-card-note {
    font-size: 12.2px; line-height: 1.56; color: var(--ink);
  }
  .cf-card-note .katex { font-size: 1.02em; }
  .cf-sb-foot {
    padding: 9px 12px; border-top: 1px solid var(--line); background: var(--raised);
    display: flex; flex-direction: column; gap: 7px;
  }
  .cf-sync-row {
    display: flex; align-items: center; justify-content: space-between; font-size: 11px; color: var(--quote);
  }
  .sync-badge {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 2.5px 8px; border-radius: 999px;
    background: var(--ok-soft); border: 1px solid var(--ok-line);
    color: var(--ok); font-weight: 620; font-size: 10.8px;
  }
  .sync-badge .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); }
  .cf-foot-btns { display: flex; align-items: center; gap: 6px; }
  .cf-foot-btn {
    flex: 1; height: 28px; border-radius: 7px; border: 1px solid var(--line);
    background: var(--paper); color: var(--ink-soft); font-size: 11.2px; font-weight: 580;
    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  }
  .cf-foot-btn.ok {
    background: var(--ok-soft); border-color: var(--ok-line); color: var(--ok); font-weight: 640;
  }

  /* Edge annotation minimap */
  .cf-minimap {
    position: absolute; top: 56px; bottom: 26px; width: 14px; z-index: 4;
  }
  .cf-minimap .track {
    position: absolute; inset: 0 3px; border-radius: 999px; background: rgba(20, 20, 19, .055);
  }
  .cf-minimap .lens {
    position: absolute; left: 2px; right: 2px; top: 14%; height: 34%;
    border-radius: 999px; background: rgba(20, 20, 19, .13);
  }
  .cf-minimap .tick {
    position: absolute; right: 2px; width: 8px; height: 3.5px; border-radius: 999px;
    box-shadow: 0 0 0 1px #fff;
  }
  .cf-minimap .tick.active { width: 12px; height: 4.5px; }

  /* Wikilink chip */
  .wikilink {
    display: inline-flex; align-items: center; gap: 3px;
    padding: 0.5px 6px; border-radius: 5px;
    background: rgba(124, 58, 237, .09); border: 1px solid rgba(124, 58, 237, .22);
    color: #5b21b6; font: 580 11.5px/1.45 var(--font-mono);
    vertical-align: baseline;
  }

  /* Spatial tether SVG overlay */
  .tether-overlay {
    position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 20; overflow: visible;
  }
`;

function wrapDoc({ title, baseUrl, body, extraCss = '', extraScript = '' }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>${title}</title>
<link rel="stylesheet" href="${baseUrl}/katex/katex.min.css">
<script src="${baseUrl}/katex/katex.min.js"></script>
<style>${BASE_CSS}${extraCss}</style>
</head>
<body>
${body}
<script>
  window.__renderMath = () => {
    if (!window.katex) return;
    document.querySelectorAll('[data-math]').forEach((el) => {
      const displayMode = el.dataset.display === '1';
      window.katex.render(el.dataset.math, el, { displayMode, throwOnError: true, strict: false });
    });
  };
  window.__drawTether = (srcSel, dstSel, svgSel, color = '#be3c0c') => {
    const src = document.querySelector(srcSel);
    const dst = document.querySelector(dstSel);
    const svg = document.querySelector(svgSel);
    if (!src || !dst || !svg) return;
    const host = svg.getBoundingClientRect();
    const rects = Array.from(src.getClientRects()).filter((r) => r.width > 2 && r.height > 2);
    const rSrc = rects.reduce((best, r) => (r.right > best.right ? r : best), rects[0] || src.getBoundingClientRect());
    const rDst = dst.getBoundingClientRect();
    const block = src.closest('p, div, article') || src.parentElement;
    const blockRight = block ? block.getBoundingClientRect().right : rSrc.right;
    const x1 = rSrc.right - host.left + 3;
    const x2 = rDst.left - host.left - 1;
    const y2 = rDst.top + Math.min(34, rDst.height * 0.28) - host.top;
    // If trailing text sits to the right of the highlight on the same line,
    // route cleanly along the inter-line gap to the paragraph right margin first
    // (exact geometry of src/skill/tether.js routedTetherPath) so the tether
    // never crosses over body text.
    const hasTrailing = (blockRight - rSrc.right) > 28;
    const y1 = hasTrailing
      ? (rSrc.bottom - host.top + 2.5)
      : (rSrc.top + rSrc.height * 0.52 - host.top);
    let d;
    if (hasTrailing) {
      const mx = Math.min(Math.max(x1 + 14, blockRight - host.left + 10), x2 - 28);
      const dx = x2 - mx;
      const ctrl = Math.max(24, Math.min(110, Math.abs(dx) * 0.48));
      d = \`M \${x1.toFixed(1)} \${y1.toFixed(1)} L \${mx.toFixed(1)} \${y1.toFixed(1)} C \${(mx + ctrl).toFixed(1)} \${y1.toFixed(1)}, \${(x2 - ctrl).toFixed(1)} \${y2.toFixed(1)}, \${x2.toFixed(1)} \${y2.toFixed(1)}\`;
    } else {
      const dx = x2 - x1;
      const ctrl = Math.max(36, Math.min(140, Math.abs(dx) * 0.45));
      d = \`M \${x1.toFixed(1)} \${y1.toFixed(1)} C \${(x1 + ctrl).toFixed(1)} \${y1.toFixed(1)}, \${(x2 - ctrl).toFixed(1)} \${y2.toFixed(1)}, \${x2.toFixed(1)} \${y2.toFixed(1)}\`;
    }
    svg.innerHTML = \`
      <path d="\${d}" fill="none" stroke="\${color}" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="4 3.5" opacity="0.88"/>
      <circle cx="\${x1.toFixed(1)}" cy="\${y1.toFixed(1)}" r="5" fill="\${color}" opacity="0.16"/>
      <circle cx="\${x1.toFixed(1)}" cy="\${y1.toFixed(1)}" r="2.4" fill="\${color}" stroke="#ffffff" stroke-width="1.2"/>
      <circle cx="\${x2.toFixed(1)}" cy="\${y2.toFixed(1)}" r="5" fill="\${color}" opacity="0.16"/>
      <circle cx="\${x2.toFixed(1)}" cy="\${y2.toFixed(1)}" r="2.4" fill="\${color}" stroke="#ffffff" stroke-width="1.2"/>
    \`;
  };
  window.__renderMath();
  ${extraScript}
</script>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Scene Builders: 5 Store Screenshots (ZH & EN, 1280x800)
// ---------------------------------------------------------------------------

function buildShot01(lang, { fullBleed = false } = {}) {
  const isZh = lang === 'zh';
  const extraCss = `
    .arxiv-viewport { flex: 1; display: flex; min-height: 0; position: relative; background: #ffffff; }
    .arxiv-pane { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; position: relative; }
    .arxiv-top-bar {
      height: 34px; background: #b31b1b; color: #fff; padding: 0 24px;
      display: flex; align-items: center; justify-content: space-between; font-size: 12px; flex: none;
    }
    .arxiv-logo { font-family: Georgia, serif; font-size: 16px; font-weight: 700; letter-spacing: -0.02em; }
    .arxiv-meta-pills { display: flex; align-items: center; gap: 10px; font: 500 11px/1 var(--font-mono); opacity: .94; }
    .arxiv-badge { padding: 2px 7px; border-radius: 4px; background: rgba(255,255,255,.18); }
    .arxiv-paper {
      flex: 1; padding: ${fullBleed ? '24px 44px 24px 48px' : '18px 34px 16px 36px'};
      font-family: "New York", Georgia, "Times New Roman", serif;
      color: #191918; line-height: 1.62; overflow: hidden;
    }
    .paper-kicker {
      font: 600 10.5px/1 var(--font-mono); color: #8c2121; letter-spacing: .04em; margin-bottom: 5px;
    }
    .paper-title {
      font-size: ${fullBleed ? '24px' : '21px'}; font-weight: 700; line-height: 1.24; letter-spacing: -0.015em; margin-bottom: 6px;
    }
    .paper-authors {
      font-family: var(--font-sans); font-size: 11.5px; color: #5b5a55; margin-bottom: 13px;
      padding-bottom: 10px; border-bottom: 1px solid #e7e5dc;
    }
    .paper-h2 { font-size: ${fullBleed ? '16px' : '14.5px'}; font-weight: 700; margin: 6px 0 7px; color: #141413; }
    .paper-p { font-size: ${fullBleed ? '14.2px' : '13px'}; line-height: 1.68; margin-bottom: 10px; color: #222220; }
    .paper-eq-box {
      margin: 10px 0 11px; padding: 10px 14px; border-radius: 8px;
      background: #faf9f6; border: 1px solid #eae8e0;
      display: flex; align-items: center; justify-content: space-between;
    }
    .paper-eq-box .katex { font-size: ${fullBleed ? '1.08em' : '0.96em'}; }
    .eq-num { font: 500 11.5px/1 var(--font-mono); color: #75746e; margin-left: 10px; }

    /* Inline popover for fullBleed README shot */
    .inline-pop {
      position: absolute; left: 54px; bottom: 34px; width: 456px; z-index: 12;
      background: rgba(255, 255, 255, .98); border: 1px solid #dfded6; border-radius: 13px;
      box-shadow: 0 18px 42px -12px rgba(20, 20, 19, .26), 0 2px 6px rgba(20, 20, 19, .08);
      padding: 13px 15px; font-family: var(--font-sans);
    }
    .inline-pop-head {
      display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;
    }
    .inline-pop-title { display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 660; }
    .inline-pop-sub { font-size: 10.8px; color: var(--ok); font-weight: 600; background: var(--ok-soft); border: 1px solid var(--ok-line); padding: 2px 7px; border-radius: 999px; }
    .inline-pop-quote {
      padding: 6px 10px; border-left: 2.5px solid #d97706; background: #faf9f6; border-radius: 0 6px 6px 0;
      font-size: 11.5px; line-height: 1.45; color: var(--quote); margin-bottom: 8px;
    }
    .inline-pop-input {
      border: 1.5px solid rgba(190, 60, 12, .55); border-radius: 8px; padding: 8px 10px;
      background: #fff; font-size: 12.5px; line-height: 1.55; color: var(--ink);
      box-shadow: 0 0 0 3px rgba(190, 60, 12, .09);
    }
    .inline-pop-foot {
      display: flex; align-items: center; justify-content: space-between; margin-top: 9px; font-size: 11px; color: var(--muted);
    }
    .inline-pop-done {
      padding: 5px 14px; border-radius: 7px; background: var(--accent); color: #fff; font-size: 12px; font-weight: 620;
    }
  `;

  const grpoEq = String.raw`\mathcal{J}_{\text{GRPO}}(\theta) = \mathbb{E}\!\left[\frac{1}{G}\sum_{i=1}^{G} \min\!\left(r_i(\theta) A_i,\;\operatorname{clip}(r_i(\theta), 1-\varepsilon, 1+\varepsilon) A_i\right) - \beta\,\mathbb{D}_{\text{KL}}(\pi_\theta \,\|\, \pi_{\text{ref}})\right]`;
  const advEq = String.raw`A_i = \frac{r_i - \operatorname{mean}(\mathbf{r})}{\operatorname{std}(\mathbf{r})}`;
  const cardEq = String.raw`A_i = \frac{r_i - \bar{r}}{\sigma_r}`;

  const viewportHtml = `
    <div class="arxiv-viewport" id="viewport-root">
      <div class="arxiv-pane">
        <div class="arxiv-top-bar">
          <div class="arxiv-logo">arXiv.org <span style="font-family:var(--font-sans);font-size:11.5px;font-weight:400;opacity:.86;margin-left:8px;">cs.CL · DeepSeekMath</span></div>
          <div class="arxiv-meta-pills">
            <span>arXiv:2402.03300v3</span>
            <span class="arxiv-badge">HTML5</span>
          </div>
        </div>
        <article class="arxiv-paper">
          <div class="paper-kicker">COMPUTATION AND LANGUAGE · SECTION 4.1</div>
          <h1 class="paper-title">DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models</h1>
          <div class="paper-authors">Zhihong Shao, Peiyi Wang, Qihao Zhu, Runxin Xu, Junxiao Song, Mingchuan Zhang, Y.K. Li, Y. Wu, Daya Guo — DeepSeek-AI</div>
          <h2 class="paper-h2">4.1 Group Relative Policy Optimization (GRPO)</h2>
          <p class="paper-p">
            In Proximal Policy Optimization (PPO), a value function of comparable size to the policy model is typically trained alongside the policy, bringing substantial memory and computational burden. To address this, we propose Group Relative Policy Optimization (GRPO), which <mark id="tether-src" class="hl-yellow noted">foregoes the critic model and estimates the baseline from group scores instead</mark>, substantially reducing training resources.
          </p>
          <div class="paper-eq-box">
            <span data-math="${grpoEq}" data-display="0"></span>
            <span class="eq-num">(3)</span>
          </div>
          <p class="paper-p">
            Specifically, for each question <em>q</em>, GRPO samples a group of outputs {<em>o</em><sub>1</sub>, …, <em>o</em><sub>G</sub>} from the old policy and optimizes the policy objective using the relative advantage <span data-math="${advEq}"></span>. <mark class="hl-green noted">Normalizing rewards within the sampled group aligns naturally with comparative reward models trained on pairwise outputs</mark>, eliminating value-estimation drift on long reasoning chains.
          </p>
          <p class="paper-p">
            Instead of adding a per-token KL penalty into the reward function, GRPO regularizes by <mark class="hl-blue">directly adding the unbiased KL divergence estimator into the loss</mark>. Across 7B mathematical reasoning benchmarks, <mark class="hl-pink">GRPO cuts RL training memory overhead by ~50% while improving MATH accuracy to 51.7%</mark>.
          </p>
          ${fullBleed ? `
          <h2 class="paper-h2" style="margin-top:14px;">4.2 Iterative RL with Outcome &amp; Process Supervision</h2>
          <p class="paper-p">
            As the reinforcement learning training process progresses, the old reward model may not be sufficient to supervise the current policy model. Therefore, we also explore iterative RL with GRPO: generating fresh training sets from the policy model and continually updating the reward model using a replay mechanism incorporating 10% of historical data.
          </p>` : ''}
        </article>

        ${fullBleed ? `
        <div class="inline-pop">
          <div class="inline-pop-head">
            <div class="inline-pop-title">${cfMarkSvg({ size: 17 })}<span>原位批注</span></div>
            <span class="inline-pop-sub">● 与右侧栏实时同步</span>
          </div>
          <div class="inline-pop-quote">“foregoes the critic model and estimates the baseline from group scores instead”</div>
          <div class="inline-pop-input">
            GRPO 用组内相对回报 <span data-math="${cardEq}"></span> 替代 Critic 网络，省去整套 Value Model 显存，7B 模型也能跑长思维链 RLVR。
          </div>
          <div class="inline-pop-foot">
            <span>已保存在浏览器 · 支持 KaTeX 与粘贴截图</span>
            <span class="inline-pop-done">✓ 完成</span>
          </div>
        </div>` : ''}

        <!-- Edge Annotation Minimap -->
        <div class="cf-minimap" style="right: 5px;">
          <div class="track"></div>
          <div class="lens"></div>
          <div class="tick active" style="top: 34%; background: #d97706;"></div>
          <div class="tick" style="top: 56%; background: #16a34a;"></div>
          <div class="tick" style="top: 72%; background: #2563eb;"></div>
          <div class="tick" style="top: 81%; background: #db2777;"></div>
        </div>
      </div>

      <!-- ContextFlow Sidebar -->
      <aside class="cf-sidebar" style="${fullBleed ? 'width: 406px;' : ''}">
        <div class="cf-sb-head">
          <div class="cf-sb-brand">${cfMarkSvg({ size: 20 })}<span>Context<span style="color:var(--accent)">Flow</span></span></div>
          <div class="cf-sb-tools">
            <span class="sync-badge"><span class="dot"></span>${isZh ? 'Obsidian 已就绪' : 'Obsidian Ready'}</span>
          </div>
        </div>
        <div class="cf-sb-tabs">
          <div class="cf-sb-tab active">${isZh ? '阅读记录' : 'Notes'} <span class="cnt">4</span></div>
          <div class="cf-sb-tab">${isZh ? '文章速览' : 'Brief'}</div>
          <div class="cf-sb-tab">${isZh ? '我的笔记' : 'My Vault'}</div>
        </div>
        <div class="cf-sb-body">
          <article class="cf-card active" id="tether-dst">
            <div class="cf-card-meta">
              <span style="color:var(--accent);font-weight:650;">● ${isZh ? '在读 · 原位批注' : 'IN VIEW · MARGIN NOTE'}</span>
              <span>${isZh ? '原文 ↗' : 'Jump ↗'}</span>
            </div>
            <div class="cf-card-quote">foregoes the critic model and estimates the baseline from group scores instead</div>
            <div class="cf-card-note">
              ${isZh
                ? `用组内相对回报 <span data-math="${cardEq}"></span> 直接替代 Critic 网络，省去整套 Value Model 显存，小团队也能跑 RLVR。`
                : `Replaces the critic with group-normalized advantage <span data-math="${cardEq}"></span> — cutting ~50% RLVR memory with cleaner gradients.`}
            </div>
            <div style="margin-top:2px;">${grpoMiniDiagramSvg(lang)}</div>
          </article>

          <article class="cf-card">
            <div class="cf-card-meta">
              <span>${isZh ? '批注 · 绿色高亮' : 'NOTE · GREEN'}</span>
              <span>2m</span>
            </div>
            <div class="cf-card-quote green">Normalizing rewards within the sampled group aligns naturally with comparative reward models</div>
            <div class="cf-card-note">
              ${isZh
                ? '组采样规模 G=64 时组内均值天然充当基线，免去长推理链上的价值函数漂移。'
                : 'Group baseline (G=64) mirrors pairwise reward training and avoids value drift on long CoT.'}
            </div>
          </article>

          <article class="cf-card">
            <div class="cf-card-meta">
              <span>${isZh ? '高亮 · 蓝色' : 'HIGHLIGHT · BLUE'}</span>
              <span>4m</span>
            </div>
            <div class="cf-card-quote blue">directly adding the unbiased KL divergence estimator into the loss</div>
            ${fullBleed ? `<div class="cf-card-note">KL 散度直接进 Loss 而不混入 reward，消除了单步 token 奖惩耦合。</div>` : ''}
          </article>
        </div>
        <div class="cf-sb-foot">
          <div class="cf-sync-row">
            <span><strong style="color:var(--ink)">4</strong> ${isZh ? '条记录 · 含公式与附图' : 'notes · KaTeX + figure'}</span>
            <span style="color:var(--ok);font-weight:600;">✓ ${isZh ? '已同步至 Obsidian' : 'Synced to Obsidian'}</span>
          </div>
          <div class="cf-foot-btns">
            <div class="cf-foot-btn">${isZh ? '复制 MD' : 'Copy MD'}</div>
            <div class="cf-foot-btn">${isZh ? '下载' : 'Export'}</div>
            <div class="cf-foot-btn ok">${isZh ? 'Obsidian ✓' : 'Obsidian ✓'}</div>
          </div>
        </div>
      </aside>

      <svg class="tether-overlay" id="tether-svg"></svg>
    </div>
  `;

  if (fullBleed) {
    return wrapDoc({
      title: 'ContextFlow Inline Annotation',
      baseUrl: '__BASE_URL__',
      extraCss: extraCss + `.full-bleed-shell { width: 1440px; height: 920px; display: flex; flex-direction: column; background: #fff; }`,
      body: `<div class="full-bleed-shell">${viewportHtml}</div>`,
      extraScript: `window.__drawTether('#tether-src', '#tether-dst', '#tether-svg', '#be3c0c');`,
    });
  }

  return wrapDoc({
    title: `Shot 01 (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="stage-canvas">
        <header class="hero-header">
          <div class="hero-copy">
            <h1 class="hero-title">${isZh
              ? '别只收藏不看。划词批注，<span class="em">直接长进你的 Obsidian</span>'
              : 'Stop hoarding unread clips. <span class="em">Highlight straight into Obsidian.</span>'}</h1>
            <p class="hero-sub">${isZh
              ? '真实 arXiv 论文原位精读 · 四色零侵入高亮 · 1px 空间虚线精准连向 KaTeX 公式与贴图批注'
              : 'Real arXiv HTML papers · 4-color zero-DOM highlights · 1px spatial tether to KaTeX & pasted-figure notes'}</p>
          </div>
          <div class="brand-pill">${cfMarkSvg({ size: 20 })}<span>Context<span class="flow">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</span></div>
        </header>
        <section class="browser-win">
          <div class="browser-chrome">
            <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
            <div class="addr-bar"><span class="lock">🔒</span><span>arxiv.org/html/2402.03300v3#S4.SS1</span></div>
            <div class="chrome-ext-btn">${cfMarkSvg({ size: 14 })}<span>ContextFlow</span><span class="dot-live"></span></div>
          </div>
          ${viewportHtml}
        </section>
      </div>
    `,
    extraScript: `window.__drawTether('#tether-src', '#tether-dst', '#tether-svg', '#be3c0c');`,
  });
}

function buildShot02(lang) {
  const isZh = lang === 'zh';
  const extraCss = `
    .blog-viewport { flex: 1; display: flex; min-height: 0; position: relative; background: #fbfaf7; }
    .blog-pane {
      flex: 1; min-width: 0; padding: 24px 38px; overflow: hidden;
      font-family: "New York", Georgia, serif; color: #191918;
    }
    .blog-site-bar {
      display: flex; align-items: center; justify-content: space-between;
      padding-bottom: 12px; margin-bottom: 16px; border-bottom: 1px solid #e6e3da;
      font-family: var(--font-sans); font-size: 12px; color: #5b5952;
    }
    .blog-brand { font-weight: 720; letter-spacing: 0.08em; text-transform: uppercase; color: #141413; font-size: 11.5px; }
    .blog-title { font-size: 27px; font-weight: 700; line-height: 1.22; letter-spacing: -0.02em; margin-bottom: 8px; }
    .blog-meta { font-family: var(--font-sans); font-size: 12px; color: #6e6c65; margin-bottom: 16px; }
    .blog-p { font-size: 14px; line-height: 1.72; margin-bottom: 13px; color: #262523; max-width: 580px; }

    /* Floating Inline Cross-Note AI Popover (ZERO red demo badges!) */
    .explain-pop {
      position: absolute; left: 266px; top: 112px; width: 534px; z-index: 15;
      background: rgba(255, 255, 255, .98); border: 1px solid #dcdad0; border-radius: 15px;
      box-shadow: 0 28px 60px -16px rgba(20, 20, 19, .28), 0 4px 14px -4px rgba(20, 20, 19, .10);
      overflow: hidden; font-family: var(--font-sans);
    }
    .exp-head {
      padding: 9px 15px; border-bottom: 1px solid var(--line-soft); background: #faf9f6;
      display: flex; align-items: center; justify-content: space-between;
    }
    .exp-title { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; color: var(--ink); }
    .exp-vault-chip {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 3px 9px; border-radius: 999px;
      background: var(--ok-soft); border: 1px solid var(--ok-line);
      color: var(--ok); font-size: 11px; font-weight: 620;
    }
    .exp-body { padding: 11px 15px 12px; display: flex; flex-direction: column; gap: 9px; }
    .exp-quote {
      padding: 7px 11px; border-left: 2.5px solid var(--accent); background: #f8f7f3; border-radius: 0 8px 8px 0;
      font-size: 11.8px; line-height: 1.46; color: var(--quote);
    }
    .exp-pills { display: flex; align-items: center; gap: 7px; }
    .exp-pill {
      padding: 4.5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 600;
      border: 1px solid var(--line); background: #fff; color: var(--quote);
    }
    .exp-pill.active {
      background: var(--accent-wash); border-color: rgba(190, 60, 12, .35); color: var(--accent);
    }
    .exp-answer {
      display: flex; flex-direction: column; gap: 8px;
      font-size: 12.6px; line-height: 1.62; color: var(--ink);
    }
    .exp-answer-kicker {
      font: 650 11px/1 var(--font-mono); color: var(--accent); letter-spacing: .03em;
      display: flex; align-items: center; gap: 6px;
    }
    .exp-bullet {
      padding: 8px 10px; border-radius: 9px; background: #faf9f6; border: 1px solid #eceae2;
      font-size: 12.3px; line-height: 1.58;
    }
    .exp-bullet strong.tag-agree { color: #1c6b42; }
    .exp-bullet strong.tag-tension { color: #b45309; }

    /* User's own thought box below AI answer */
    .user-thought {
      padding: 9px 12px; border-radius: 10px;
      background: linear-gradient(180deg, #fffdf8 0%, #fef9ed 100%);
      border: 1px solid #ebd7a7;
      display: flex; flex-direction: column; gap: 4px;
    }
    .user-thought-label {
      font-size: 11px; font-weight: 680; color: #92400e; display: flex; align-items: center; gap: 5px;
    }
    .user-thought-text { font-size: 12.3px; line-height: 1.54; color: #2b261c; font-weight: 500; }

    .exp-foot {
      padding: 9px 16px; border-top: 1px solid var(--line-soft); background: #faf9f6;
      display: flex; align-items: center; justify-content: space-between;
      font-size: 11px; color: var(--muted);
    }
    .exp-foot-ok { color: var(--ok); font-weight: 640; }
  `;

  return wrapDoc({
    title: `Shot 02 (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="stage-canvas">
        <header class="hero-header">
          <div class="hero-copy">
            <h1 class="hero-title">${isZh
              ? '<span class="em">带着你的历史笔记</span>，在原文旁向本地 AI 追问'
              : 'Ask your local AI with <span class="em">your own past notes</span> in context'}</h1>
            <p class="hero-sub">${isZh
              ? '一键「对照我的笔记」检索本地知识库 · 自动引用 [[双链]] 指出印证与分歧 · 叠加你自己的思考判断'
              : 'One-click "Compare with my notes" across your local vault · Auto-cites [[wikilinks]] & tensions · Append your own judgment'}</p>
          </div>
          <div class="brand-pill">${cfMarkSvg({ size: 20 })}<span>Context<span class="flow">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</span></div>
        </header>

        <section class="browser-win">
          <div class="browser-chrome">
            <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
            <div class="addr-bar"><span class="lock">🔒</span><span>anthropic.com/engineering/building-effective-agents</span></div>
            <div class="chrome-ext-btn">${cfMarkSvg({ size: 14 })}<span>ContextFlow</span><span class="dot-live"></span></div>
          </div>

          <div class="blog-viewport">
            <article class="blog-pane">
              <div class="blog-site-bar">
                <span class="blog-brand">ANTHROPIC · ENGINEERING</span>
                <span>Dec 19 · 14 min read</span>
              </div>
              <h1 class="blog-title">Building effective agents</h1>
              <div class="blog-meta">Erik Schluntz, Barry Zhang — Applied AI</div>
              <p class="blog-p">
                Over the past year, we've worked with dozens of teams building large language model (LLM) agents across industries. <mark id="exp-src" class="hl-explain">Consistently, the most successful implementations weren't using complex frameworks or specialized libraries. Instead, they were building with simple, composable patterns.</mark>
              </p>
              <p class="blog-p">
                <mark class="hl-yellow noted">Workflows are systems where LLMs and tools are orchestrated through predefined code paths. Agents, on the other hand, are systems where LLMs dynamically direct their own processes and tool usage.</mark>
              </p>
              <p class="blog-p">
                When building applications with LLMs, we recommend finding the simplest solution possible, and only increasing complexity when needed. Agentic systems often trade latency and cost for better task performance, and you should consider when this tradeoff makes sense.
              </p>
              <p class="blog-p">
                <mark class="hl-green">Frameworks often create extra layers of abstraction that can obscure the underlying prompts and responses, making them harder to debug.</mark>
              </p>
            </article>

            <!-- Floating Cross-Note AI Popover -->
            <div class="explain-pop" id="exp-pop">
              <div class="exp-head">
                <div class="exp-title">${cfMarkSvg({ size: 18 })}<span>${isZh ? '本地 AI · 对照我的笔记' : 'Local AI · Compare with My Notes'}</span></div>
                <span class="exp-vault-chip">● ${isZh ? '已检索 2 篇本地双链笔记' : '2 Vault Notes Matched'}</span>
              </div>
              <div class="exp-body">
                <div class="exp-quote">
                  “Consistently, the most successful implementations weren't using complex frameworks or specialized libraries. Instead, they were building with simple, composable patterns.”
                </div>
                <div class="exp-pills">
                  <span class="exp-pill active">${isZh ? '对照我的笔记' : 'Compare with my notes'}</span>
                  <span class="exp-pill">${isZh ? '查证域外资料' : 'Verify context'}</span>
                  <span class="exp-pill">${isZh ? '通俗解释' : 'Explain simply'}</span>
                </div>
                <div class="exp-answer">
                  <div class="exp-answer-kicker">✦ ${isZh ? '跨笔记对照结论（基于本地授权库）' : 'CROSS-NOTE SYNTHESIS (LOCAL VAULT)'}</div>
                  <div class="exp-bullet">
                    <strong class="tag-agree">${isZh ? '● 印证' : '● Reinforces'}</strong>
                    <span class="wikilink">[[${isZh ? 'Agent 架构复盘 2025' : 'Agent Architecture Notes'}]]</span>：
                    ${isZh
                      ? '你上月记录“重型框架封装让 Prompt 调试链路变黑盒”，本文提出的 5 种可组合原语（Routing / Evaluator-Optimizer）正好给出轻量替代方案。'
                      : 'Matches your note that heavy wrappers obscure prompt debugging—the 5 composable patterns here offer a clean baseline.'}
                  </div>
                  <div class="exp-bullet">
                    <strong class="tag-tension">${isZh ? '▲ 分歧提醒' : '▲ Tension with'}</strong>
                    <span class="wikilink">[[${isZh ? '工具编排与状态机选型' : 'Tool Orchestration Tradeoffs'}]]</span>：
                    ${isZh
                      ? '旧笔记倾向“默认引入状态机管理长任务”，而本文实证显示在 80% 单步校验场景中，纯循环 + 工具返回值已优于刚性图编排。'
                      : 'Your earlier note favored explicit state machines by default; this guide shows tight tool-feedback loops beat rigid graphs in ~80% of tasks.'}
                  </div>
                </div>
                <div class="user-thought">
                  <div class="user-thought-label">✎ ${isZh ? '我的补充思考（已关联本条记录）' : 'My own follow-up thought (saved with answer)'}</div>
                  <div class="user-thought-text">
                    ${isZh
                      ? '下次重构先用「Routing + 结构化校验循环」，只有在跨人审批节点才引入状态机。'
                      : 'Start next refactor with Routing + structured validation loop; only bring in state machines for human approval gates.'}
                  </div>
                </div>
              </div>
              <div class="exp-foot">
                <span>${isZh ? '本地检索 · Claude Code / Ollama 可选直连' : 'Local Read-Only Vault · Claude Code / Ollama'}</span>
                <span class="exp-foot-ok">✓ ${isZh ? '已写入阅读记录并同步 Obsidian' : 'Saved & synced to Obsidian'}</span>
              </div>
            </div>

            <!-- Right Sidebar -->
            <aside class="cf-sidebar" style="width: 344px;">
              <div class="cf-sb-head">
                <div class="cf-sb-brand">${cfMarkSvg({ size: 19 })}<span>Context<span style="color:var(--accent)">Flow</span></span></div>
                <span class="sync-badge"><span class="dot"></span>${isZh ? '已同步' : 'Synced'}</span>
              </div>
              <div class="cf-sb-tabs">
                <div class="cf-sb-tab active">${isZh ? '阅读记录' : 'Notes'} <span class="cnt">5</span></div>
                <div class="cf-sb-tab">${isZh ? '文章速览' : 'Brief'}</div>
                <div class="cf-sb-tab">${isZh ? '我的笔记' : 'Vault'}</div>
              </div>
              <div class="cf-sb-body">
                <article class="cf-card active">
                  <div class="cf-card-meta"><span style="color:var(--accent);">● ${isZh ? '跨笔记对照 · 刚刚' : 'VAULT COMPARE · NOW'}</span><span>2 ${isZh ? '双链' : 'links'}</span></div>
                  <div class="cf-card-quote explain">the most successful implementations weren't using complex frameworks</div>
                  <div class="cf-card-note" style="font-size:11.8px;">
                    ${isZh ? '已关联 <span class="wikilink">[[Agent 架构复盘 2025]]</span> 等 2 篇旧笔记，并记录重构决策。' : 'Linked <span class="wikilink">[[Agent Architecture Notes]]</span> + 1 note with refactor decision.'}
                  </div>
                </article>
                <article class="cf-card">
                  <div class="cf-card-meta"><span>${isZh ? '批注 · 黄色' : 'NOTE · YELLOW'}</span><span>3m</span></div>
                  <div class="cf-card-quote">Workflows are systems where LLMs and tools are orchestrated through predefined code paths</div>
                  <div class="cf-card-note" style="font-size:11.8px;">
                    ${isZh ? '清晰区分 Workflow 与 Agent：确定性链路用代码，探索性任务才交给模型循环。' : 'Sharp split: deterministic pipelines stay in code; open-ended loops go to agents.'}
                  </div>
                </article>
                <article class="cf-card">
                  <div class="cf-card-meta"><span>${isZh ? '高亮 · 绿色' : 'HIGHLIGHT · GREEN'}</span><span>6m</span></div>
                  <div class="cf-card-quote green">Frameworks often create extra layers of abstraction that can obscure prompts</div>
                </article>
              </div>
              <div class="cf-sb-foot">
                <div class="cf-sync-row">
                  <span>${isZh ? '5 条记录 · 保留历史回答版本' : '5 notes · Revision history kept'}</span>
                  <span style="color:var(--ok);font-weight:600;">✓ Obsidian</span>
                </div>
              </div>
            </aside>
          </div>
        </section>
      </div>
    `,
  });
}

function buildShot03(lang) {
  const isZh = lang === 'zh';
  const extraCss = `
    .split-stage {
      position: relative; z-index: 2; flex: 1; min-height: 0;
      display: grid; grid-template-columns: 1.03fr 0.97fr; gap: 18px;
    }
    .mini-browser {
      background: #fff; border-radius: 14px; border: 1px solid rgba(20, 20, 19, .14);
      box-shadow: 0 22px 48px -18px rgba(20, 20, 19, .24);
      display: flex; flex-direction: column; overflow: hidden;
    }
    .mini-blog { flex: 1; display: flex; min-height: 0; }
    .mini-article {
      flex: 1; padding: 18px 20px; font-family: "New York", Georgia, serif; overflow: hidden; background: #fff;
    }
    .lilog-head {
      display: flex; align-items: center; justify-content: space-between;
      font-family: var(--font-sans); font-size: 11px; color: #75746e;
      padding-bottom: 9px; margin-bottom: 12px; border-bottom: 1px solid #eceae2;
    }
    .lilog-title { font-size: 19px; font-weight: 700; line-height: 1.25; margin-bottom: 6px; color: #141413; }
    .lilog-meta { font-family: var(--font-sans); font-size: 11px; color: #75746e; margin-bottom: 12px; }
    .lilog-h3 { font-size: 13.5px; font-weight: 700; margin: 10px 0 6px; color: #141413; }
    .lilog-p { font-size: 12.4px; line-height: 1.66; margin-bottom: 10px; color: #262523; }

    .mini-cf-rail {
      width: 224px; flex: none; background: var(--paper); border-left: 1px solid var(--line);
      display: flex; flex-direction: column; padding: 10px; gap: 8px;
    }
    .mini-cf-head { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; font-weight: 700; }
    .mini-cf-card {
      background: #fff; border: 1px solid var(--line); border-radius: 9px; padding: 8px 9px;
      font-size: 11px; line-height: 1.48; display: flex; flex-direction: column; gap: 4px;
    }
    .mini-cf-card.fresh {
      border-color: rgba(28, 107, 66, .48); background: #fbfffd;
      box-shadow: 0 0 0 2px rgba(28, 107, 66, .10);
    }
    .mini-cf-q { padding-left: 7px; border-left: 2px solid #d97706; color: var(--quote); font-size: 10.2px; line-height: 1.4; }
    .mini-cf-q.g { border-left-color: #16a34a; }
    .mini-cf-q.b { border-left-color: #2563eb; }
    .fresh-tag {
      display: inline-flex; align-items: center; gap: 4px; align-self: flex-start;
      padding: 1.5px 6px; border-radius: 999px; background: var(--ok-soft); color: var(--ok);
      font: 650 9.5px/1.2 var(--font-mono);
    }

    /* Right Obsidian Desktop App Window (Sleek Dark Slate) */
    .obsidian-win {
      background: #1b1b1f; color: #e4e4ec; border-radius: 14px;
      border: 1px solid #32323c;
      box-shadow: 0 26px 56px -16px rgba(10, 10, 14, .44);
      display: flex; flex-direction: column; overflow: hidden; position: relative;
    }
    .ob-chrome {
      height: 40px; padding: 0 14px; background: #141418; border-bottom: 1px solid #282830;
      display: flex; align-items: center; gap: 12px;
    }
    .ob-tab {
      display: inline-flex; align-items: center; gap: 7px;
      padding: 5px 12px; border-radius: 7px; background: #23232a; border: 1px solid #343440;
      font: 550 11.5px/1 var(--font-mono); color: #e6e6f0;
    }
    .ob-tab .ob-gem { color: #a882ff; font-size: 12px; }
    .ob-vault-label { margin-left: auto; font: 500 11px/1 var(--font-mono); color: #8c8ca0; }
    .ob-body { flex: 1; display: flex; min-height: 0; }
    .ob-tree {
      width: 162px; flex: none; background: #16161a; border-right: 1px solid #26262e;
      padding: 12px 9px; font-size: 11px; color: #9c9cae; display: flex; flex-direction: column; gap: 4px;
    }
    .ob-folder { font-weight: 640; color: #c9c9d6; padding: 3px 6px; font-size: 11px; margin-top: 4px; }
    .ob-file {
      padding: 4.5px 8px; border-radius: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      display: flex; align-items: center; gap: 5px;
    }
    .ob-file.active { background: rgba(168, 130, 255, .15); color: #f4f4fa; font-weight: 600; }
    .ob-file .sdot { width: 5.5px; height: 5.5px; border-radius: 50%; background: #4ade80; flex: none; }

    .ob-editor {
      flex: 1; padding: 15px 18px 54px; font-family: var(--font-mono); font-size: 11.4px; line-height: 1.62;
      overflow: hidden; display: flex; flex-direction: column; gap: 8px;
    }
    .yaml-block {
      padding: 8px 10px; border-radius: 8px; background: #141418; border: 1px solid #282832;
      font-size: 10.6px; line-height: 1.52; color: #9c9cae;
    }
    .yaml-k { color: #a882ff; }
    .yaml-v { color: #cbd5e1; }
    .yaml-tag { color: #4ade80; }
    .md-h1 { font-family: var(--font-sans); font-size: 16px; font-weight: 720; color: #ffffff; margin-top: 2px; }
    .md-h2 { font-family: var(--font-sans); font-size: 12.5px; font-weight: 680; color: #a882ff; margin-top: 2px; }
    .md-item { display: flex; flex-direction: column; gap: 4px; padding: 6px 9px; border-radius: 8px; }
    .md-item.new-diff {
      background: rgba(74, 222, 128, .09); border: 1px solid rgba(74, 222, 128, .35);
      box-shadow: 0 0 20px -6px rgba(74, 222, 128, .25);
    }
    .md-bq {
      padding-left: 9px; border-left: 2.5px solid #6d6d82; color: #b4b4c4;
      font-family: var(--font-sans); font-size: 11.4px; line-height: 1.48;
    }
    .md-note {
      font-family: var(--font-sans); font-size: 11.8px; line-height: 1.52; color: #f2f2f7;
    }
    .md-wl { color: #b99cff; text-decoration: underline; text-decoration-color: rgba(185, 156, 255, .45); text-underline-offset: 2px; }
    .diff-pill {
      display: inline-flex; align-items: center; gap: 4px; align-self: flex-start;
      padding: 1.5px 7px; border-radius: 999px; background: rgba(74, 222, 128, .16);
      color: #4ade80; font: 650 9.8px/1.2 var(--font-mono); margin-bottom: 2px;
    }

    /* Floating green status badge bottom-right of Obsidian window */
    .ob-sync-toast {
      position: absolute; right: 14px; bottom: 13px; z-index: 6;
      display: inline-flex; align-items: center; gap: 8px;
      padding: 7px 13px; border-radius: 10px;
      background: #0d2619; border: 1px solid #266b47;
      box-shadow: 0 10px 26px rgba(0, 0, 0, .42);
      color: #4ade80; font-family: var(--font-sans); font-size: 12px; font-weight: 660;
    }
    .ob-sync-toast .pulse {
      width: 8px; height: 8px; border-radius: 50%; background: #4ade80;
      box-shadow: 0 0 0 3px rgba(74, 222, 128, .25);
    }

    /* Center Sync Connector Pill — positioned in clean bottom gutter below cards, zero text overlap */
    .sync-bridge {
      position: absolute; left: 50.8%; bottom: 26px; transform: translateX(-50%); z-index: 25;
      display: inline-flex; align-items: center; gap: 7px;
      padding: 7px 14px; border-radius: 999px;
      background: #141413; color: #ffffff; border: 1.5px solid #ff7238;
      box-shadow: 0 12px 28px rgba(20, 20, 19, .38);
      font-size: 11.5px; font-weight: 680; white-space: nowrap;
    }
    .sync-bridge .arrow { color: #ff7238; font-weight: 800; }
  `;

  return wrapDoc({
    title: `Shot 03 (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="stage-canvas">
        <header class="hero-header">
          <div class="hero-copy">
            <h1 class="hero-title">${isZh
              ? '左侧划词批注，右侧 Obsidian / 思源<span class="em">实时增量落盘</span>'
              : 'Annotate on the left. <span class="em">Live incremental sync</span> to Obsidian.'}</h1>
            <p class="hero-sub">${isZh
              ? '自动写入 YAML Frontmatter、原文引用块与双链 · 反复回读只更新同一份 .md 文件，绝不产生重复副本'
              : 'Auto-writes YAML Frontmatter, blockquotes & notes · Revisits append cleanly to the exact same .md file, zero duplicates'}</p>
          </div>
          <div class="brand-pill">${cfMarkSvg({ size: 20 })}<span>Context<span class="flow">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</span></div>
        </header>

        <div class="split-stage">
          <!-- Left: Chrome Browser -->
          <section class="mini-browser">
            <div class="browser-chrome" style="padding:0 12px;gap:10px;">
              <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
              <div class="addr-bar" style="max-width:390px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><span class="lock">🔒</span><span>lilianweng.github.io/posts/2023-06-23-agent</span></div>
              <div class="chrome-ext-btn" style="padding:2px 6px;">${cfMarkSvg({ size: 13 })}<span class="dot-live"></span></div>
            </div>
            <div class="mini-blog">
              <div class="mini-article">
                <div class="lilog-head"><strong style="color:#141413;">Lil'Log</strong><span>June 23, 2023 · 31 min</span></div>
                <h2 class="lilog-title">LLM Powered Autonomous Agents</h2>
                <div class="lilog-meta">Lilian Weng · OpenAI Research</div>
                <h3 class="lilog-h3">Component One: Planning</h3>
                <p class="lilog-p">
                  <mark class="hl-yellow noted">Chain of thought (CoT) transforms big tasks into multiple manageable tasks and sheds light into an interpretation of the model's thinking process.</mark>
                </p>
                <p class="lilog-p">
                  Self-reflection is a vital aspect that allows autonomous agents to improve iteratively by refining past action decisions and correcting previous mistakes.
                </p>
                <h3 class="lilog-h3">Component Two: Memory</h3>
                <p class="lilog-p">
                  <mark class="hl-green noted">Long-term memory provides the agent with the capability to retain and recall infinite information over extended periods, often by leveraging an external vector store and fast retrieval.</mark>
                </p>
                <p class="lilog-p">
                  In practice, <mark class="hl-blue">combining episodic reading traces with structured summaries prevents context dilution</mark> across multi-session workflows.
                </p>
              </div>
              <aside class="mini-cf-rail">
                <div class="mini-cf-head">
                  <span style="display:flex;align-items:center;gap:5px;">${cfMarkSvg({ size: 15 })}<span>${isZh ? '阅读记录 3' : 'Notes 3'}</span></span>
                  <span style="color:var(--ok);font-size:10.5px;">● ${isZh ? '自动同步' : 'Auto'}</span>
                </div>
                <div class="mini-cf-card">
                  <div class="mini-cf-q">Chain of thought transforms big tasks into multiple manageable tasks</div>
                  <div>${isZh ? '拆解任务的关键是每一步具备可观测的反馈边界。' : 'Subgoals work best when every step has an observable check.'}</div>
                </div>
                <div class="mini-cf-card">
                  <div class="mini-cf-q g">Long-term memory provides the agent with the capability to retain and recall</div>
                  <div>${isZh ? '个人笔记库本质上是人类精选的长期记忆索引。' : 'A curated Markdown vault acts as high-signal long-term memory.'}</div>
                </div>
                <div class="mini-cf-card fresh" id="sync-src">
                  <span class="fresh-tag">+ ${isZh ? '刚刚新增 · 第 3 条' : 'JUST ADDED · #3'}</span>
                  <div class="mini-cf-q b">combining episodic reading traces with structured summaries prevents context dilution</div>
                  <div>${isZh ? '和 [[Agent 架构复盘 2025]] 的上下文压缩原则一致，归档进长期记忆目录。' : 'Aligns with [[Agent Architecture Notes]] on preventing context dilution.'}</div>
                </div>
              </aside>
            </div>
          </section>

          <!-- Center Sync Bridge -->
          <div class="sync-bridge">
            <span>${isZh ? '单文件增量写回' : 'Incremental Sync'}</span>
            <span class="arrow">━━▶</span>
          </div>

          <!-- Right: Authentic Dark Obsidian Editor -->
          <section class="obsidian-win">
            <div class="ob-chrome">
              <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
              <div class="ob-tab"><span class="ob-gem">◆</span><span>LLM-Agents.md</span></div>
              <span class="ob-vault-label">Obsidian · MyVault</span>
            </div>
            <div class="ob-body">
              <nav class="ob-tree">
                <div class="ob-folder">▾ 01_Reading</div>
                <div class="ob-file">📄 DeepSeekMath.md</div>
                <div class="ob-file">📄 Effective-Agents.md</div>
                <div class="ob-file active"><span class="sdot"></span><span>LLM-Agents.md</span></div>
                <div class="ob-file">📄 Need-to-Read.md</div>
                <div class="ob-folder">▾ 02_Concepts</div>
                <div class="ob-file">📄 ${isZh ? 'Agent 架构复盘.md' : 'Agent-Arch.md'}</div>
                <div class="ob-file">📄 ${isZh ? 'RLVR 显存笔记.md' : 'RLVR-Memory.md'}</div>
              </nav>
              <div class="ob-editor">
                <div class="yaml-block">
                  <div>---</div>
                  <div><span class="yaml-k">title:</span> <span class="yaml-v">"LLM Powered Autonomous Agents"</span></div>
                  <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><span class="yaml-k">source:</span> <span class="yaml-v">https://lilianweng.github.io/posts/2023-06-23-agent</span></div>
                  <div><span class="yaml-k">updated:</span> <span class="yaml-v">2026-12-28 14:22</span> &nbsp; <span class="yaml-k">tags:</span> <span class="yaml-tag">[reading, ai-agents]</span></div>
                  <div>---</div>
                </div>
                <div class="md-h1"># LLM Powered Autonomous Agents</div>
                <div class="md-h2">## ${isZh ? '批注与想法' : 'Annotations & Notes'}</div>
                <div class="md-item">
                  <div class="md-bq">&gt; Chain of thought (CoT) transforms big tasks into multiple manageable tasks...</div>
                  <div class="md-note">- ${isZh ? '拆解任务的关键是每一步具备可观测的反馈边界。' : 'Subgoals work best when every step has an observable check.'}</div>
                </div>
                <div class="md-item">
                  <div class="md-bq">&gt; Long-term memory provides the agent with the capability to retain and recall infinite information...</div>
                  <div class="md-note">- ${isZh ? '个人笔记库本质上是人类精选的长期记忆索引。' : 'A curated Markdown vault acts as high-signal long-term memory.'}</div>
                </div>
                <div class="md-item new-diff" id="sync-dst">
                  <span class="diff-pill">+ ${isZh ? '增量追加 · 不覆盖原有笔记' : 'APPENDED LIVE · ZERO OVERWRITE'}</span>
                  <div class="md-bq">&gt; combining episodic reading traces with structured summaries prevents context dilution</div>
                  <div class="md-note">- ${isZh ? '和 <span class="md-wl">[[Agent 架构复盘 2025]]</span> 的上下文压缩原则一致，归档进长期记忆目录。' : 'Aligns with <span class="md-wl">[[Agent Architecture Notes]]</span> on preventing context dilution.'}</div>
                </div>
              </div>
            </div>
            <div class="ob-sync-toast">
              <span class="pulse"></span>
              <span>${isZh ? '已同步至 Obsidian / 思源' : 'Synced to Obsidian / SiYuan'}</span>
            </div>
          </section>
        </div>
      </div>
    `,
  });
}

function buildShot04(lang) {
  const isZh = lang === 'zh';
  const extraCss = `
    .focus-stage {
      flex: 1; position: relative; display: flex; min-height: 0; background: #fbfaf7; overflow: hidden;
    }
    .essay-col {
      width: 680px; padding: 28px 46px 24px 66px; font-family: "New York", Georgia, "Songti SC", serif;
      color: #191918; position: relative; z-index: 2;
    }
    .essay-kicker {
      font: 600 11px/1 var(--font-mono); color: var(--accent); letter-spacing: .08em; text-transform: uppercase;
      margin-bottom: 8px;
    }
    .essay-title { font-size: 28px; font-weight: 700; line-height: 1.24; letter-spacing: -0.02em; margin-bottom: 7px; }
    .essay-meta { font-family: var(--font-sans); font-size: 12px; color: #75746e; margin-bottom: 20px; }
    .essay-p { font-size: 15px; line-height: 1.82; margin-bottom: 16px; color: #242320; }

    /* Collapsed right-edge ContextFlow handle */
    .collapsed-handle {
      position: absolute; right: 0; top: 82px; width: 30px; height: 50px; z-index: 6;
      background: rgba(255, 255, 255, .92); border: 1px solid var(--line); border-right: none;
      border-radius: 10px 0 0 10px; box-shadow: -4px 4px 14px rgba(20, 20, 19, .08);
      display: grid; place-items: center;
    }

    /* Authentic Frosted HoverPeek Micro-Card (matching src/skill/hover-peek.js) */
    .hover-peek {
      position: absolute; left: 86px; top: ${isZh ? '262px' : '294px'}; width: 376px; z-index: 12;
      padding: 12px 14px 11px; border-radius: 13px;
      background: rgba(255, 255, 255, .96);
      backdrop-filter: blur(18px) saturate(160%);
      border: 1px solid rgba(20, 20, 19, .10);
      box-shadow: 0 20px 44px -12px rgba(20, 20, 19, .24), 0 4px 12px -4px rgba(20, 20, 19, .08);
      display: flex; flex-direction: column; gap: 9px; font-family: var(--font-sans);
    }
    .hover-cursor {
      position: absolute; left: 266px; top: ${isZh ? '228px' : '256px'}; width: 20px; height: 20px; z-index: 14;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, .28));
    }
    .hp-top { display: flex; align-items: center; justify-content: space-between; }
    .hp-kind { display: inline-flex; align-items: center; gap: 6px; font: 650 11px/1 var(--font-mono); color: var(--quote); letter-spacing: .04em; }
    .hp-dot { width: 8px; height: 8px; border-radius: 50%; background: #d97706; }
    .hp-swatches { display: inline-flex; align-items: center; gap: 7px; }
    .hp-sw {
      width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid rgba(20, 20, 19, .18);
    }
    .hp-sw.y { background: rgba(255, 214, 10, .85); box-shadow: 0 0 0 2px #fff, 0 0 0 3.5px #141413; }
    .hp-sw.g { background: rgba(52, 199, 89, .78); }
    .hp-sw.b { background: rgba(10, 132, 255, .75); }
    .hp-sw.p { background: rgba(255, 55, 95, .75); }
    .hp-body { font-size: 12.6px; line-height: 1.58; color: var(--ink-soft); }
    .hp-bar {
      display: flex; align-items: center; gap: 5px; padding-top: 8px; border-top: 1px solid var(--line-soft);
    }
    .hp-btn {
      padding: 4.5px 9px; border-radius: 7px; font-size: 11.5px; font-weight: 580; color: var(--ink-soft);
      display: inline-flex; align-items: center; gap: 4px;
    }
    .hp-btn.active {
      background: var(--accent-wash); color: var(--accent); border: 1px solid rgba(190, 60, 12, .28); font-weight: 660;
    }

    /* Editorial Dark Reading Quote Card Preview (pixel-faithful to src/skill/quote-card.js) */
    .quote-card-wrap {
      position: absolute; right: 56px; top: 34px; width: 428px; z-index: 16;
      display: flex; flex-direction: column; gap: 10px;
    }
    .qc-chrome-bar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 6px 12px; border-radius: 10px; background: rgba(255, 255, 255, .94);
      border: 1px solid var(--line); box-shadow: 0 8px 20px -8px rgba(20, 20, 19, .16);
      font-size: 11.5px; font-weight: 600; color: var(--ink-soft);
    }
    .qc-theme-pills { display: inline-flex; padding: 2px; background: var(--sunk); border-radius: 7px; gap: 2px; }
    .qc-theme-pills span { padding: 2.5px 8px; border-radius: 5px; font-size: 10.8px; color: var(--quote); }
    .qc-theme-pills span.on { background: #141413; color: #fff; }
    .qc-card {
      position: relative; border-radius: 14px; overflow: hidden;
      background:
        radial-gradient(circle at 88% 12%, rgba(255, 114, 56, .20), transparent 52%),
        radial-gradient(rgba(255, 255, 255, .055) 1px, transparent 1px),
        #131315;
      background-size: 100% 100%, 18px 18px, 100% 100%;
      border: 1px solid #2b2b34;
      box-shadow: 0 28px 60px -14px rgba(10, 10, 14, .48), 0 4px 14px rgba(0, 0, 0, .2);
      padding: 36px 32px 26px; color: #f7f7f5;
    }
    .qc-bookmark {
      position: absolute; left: 32px; top: 0; width: 36px; height: 4px;
      border-radius: 0 0 3px 3px; background: #ff7238;
    }
    .qc-open-q {
      position: absolute; left: 26px; top: 10px; font: 700 58px/1 var(--font-serif);
      color: rgba(245, 185, 66, .22); pointer-events: none;
    }
    .qc-quote {
      position: relative; padding-left: 16px; border-left: 3.5px solid #f5b942;
      font: 600 18.5px/1.55 var(--font-serif); color: #f7f7f5; letter-spacing: -0.01em;
      margin-top: 10px;
    }
    .qc-divider { height: 1px; background: #2a2a33; margin: 18px 0 14px; }
    .qc-note-kicker {
      display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 620;
      color: #9d9da8; margin-bottom: 6px;
    }
    .qc-note-kicker i { width: 6px; height: 6px; border-radius: 50%; background: #f5b942; display: inline-block; }
    .qc-note { font-size: 13.5px; line-height: 1.6; color: #d4d4dc; }
    .qc-meta { margin-top: 16px; padding-top: 14px; border-top: 1px solid #2a2a33; }
    .qc-src-title { font-size: 12.5px; font-weight: 620; color: #e2e2ea; }
    .qc-src-domain { font: 500 11px/1.4 var(--font-mono); color: #8c8c9a; margin-top: 2px; }
    .qc-brand-row {
      margin-top: 16px; display: flex; align-items: center; justify-content: space-between;
      font-size: 11px; color: #9d9da8;
    }
    .qc-brand-l { display: inline-flex; align-items: center; gap: 7px; font-weight: 560; }
    .qc-brand-r { font: 500 10.5px/1 var(--font-mono); color: #787886; }
    .qc-actions {
      display: flex; align-items: center; justify-content: flex-end; gap: 8px;
    }
    .qc-act-btn {
      padding: 6px 12px; border-radius: 8px; font-size: 11.5px; font-weight: 620;
      background: rgba(255, 255, 255, .94); border: 1px solid var(--line); color: var(--ink-soft);
      box-shadow: 0 6px 16px -8px rgba(20, 20, 19, .2);
    }
    .qc-act-btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }

    /* Subtle tooltip next to minimap */
    .minimap-tip {
      position: absolute; right: 38px; bottom: 58px; z-index: 10;
      padding: 5px 10px; border-radius: 8px; background: rgba(255, 255, 255, .94);
      border: 1px solid var(--line); box-shadow: 0 6px 16px -8px rgba(20, 20, 19, .18);
      font-size: 10.8px; color: var(--quote); white-space: nowrap;
    }
  `;

  return wrapDoc({
    title: `Shot 04 (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="stage-canvas">
        <header class="hero-header">
          <div class="hero-copy">
            <h1 class="hero-title">${isZh
              ? '收起侧栏沉浸读。<span class="em">悬停微卡换色，一键出图分享</span>'
              : 'Distraction-free reading. <span class="em">Hover to recolor, share in one click.</span>'}</h1>
            <p class="hero-sub">${isZh
              ? '侧栏收起零打扰 · 悬停高亮浮现磨砂微卡四色即点即换 · 右缘批注标尺 + 2× 高清「笺流」阅读金句卡片'
              : 'Sidebar tucked away · Frosted HoverPeek with 4-color swap · Edge annotation minimap + 2× HiDPI Quote Cards'}</p>
          </div>
          <div class="brand-pill">${cfMarkSvg({ size: 20 })}<span>Context<span class="flow">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</span></div>
        </header>

        <section class="browser-win">
          <div class="browser-chrome">
            <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
            <div class="addr-bar"><span class="lock">🔒</span><span>${isZh ? 'paulgraham.com/read.html · 深度阅读译注' : 'paulgraham.com/read.html'}</span></div>
            <div class="chrome-ext-btn">${cfMarkSvg({ size: 14 })}<span>ContextFlow</span><span class="dot-live"></span></div>
          </div>

          <div class="focus-stage">
            <article class="essay-col">
              <div class="essay-kicker">${isZh ? 'ESSAY · PAUL GRAHAM' : 'ESSAY · NOVEMBER 2022'}</div>
              <h1 class="essay-title">${isZh ? '阅读的必要性（The Need to Read）' : 'The Need to Read'}</h1>
              <div class="essay-meta">Paul Graham · paulgraham.com</div>
              <p class="essay-p">
                ${isZh
                  ? '为什么在信息过载的时代，真正会写作和思考的人仍然坚持精读长文？因为阅读不仅仅是获取事实的管道。'
                  : 'Why is it so important to read? Because reading is not merely a channel for absorbing facts from other people.'}
              </p>
              <p class="essay-p">
                ${isZh
                  ? '<mark class="hl-yellow noted" style="text-decoration-thickness:1.6px;">优秀的写作者几乎必然是挑剔的读者——阅读不仅告诉你别人想了什么，更在悄悄重塑你组织思考的方式。</mark> 当你停下来追问一句“它的前提成立吗”，思考才真正开始。'
                  : '<mark class="hl-yellow noted" style="text-decoration-thickness:1.6px;">A good writer doesn\'t just think, and then write down what he thought, as a sort of transcript. A good writer will almost always discover new things in the process of writing.</mark>'}
              </p>
              <p class="essay-p" style="margin-top:${isZh ? '176px' : '172px'};">
                ${isZh
                  ? '<mark class="hl-green">把别人的段落原样搬进收藏夹不会产生复利；只有把原文和自己的反驳、联想留在同一个上下文里，知识才会真正长出来。</mark>'
                  : '<mark class="hl-green">You can\'t think well without writing well, and you can\'t write well without reading well—the three form a single compounding loop.</mark>'}
              </p>
              <p class="essay-p" style="color:#5a5953;margin-bottom:0;">
                ${isZh
                  ? '当你再次打开这篇旧文，右缘标尺与原位高亮依然在原地等你。'
                  : 'When you revisit an essay months later, your highlights and margin notes wait right where you left off.'}
              </p>
            </article>

            <!-- Hover cursor on highlighted line -->
            <svg class="hover-cursor" viewBox="0 0 24 24" fill="none">
              <path d="M4 2.5L19.5 12.2L12.2 13.7L9.2 20.5L4 2.5Z" fill="#141413" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
            </svg>

            <!-- Frosted HoverPeek Micro-Card -->
            <div class="hover-peek">
              <div class="hp-top">
                <span class="hp-kind"><span class="hp-dot"></span>${isZh ? '批注预览 · 悬停即窥' : 'MARGIN NOTE · HOVER PEEK'}</span>
                <div class="hp-swatches">
                  <span class="hp-sw y"></span>
                  <span class="hp-sw g"></span>
                  <span class="hp-sw b"></span>
                  <span class="hp-sw p"></span>
                </div>
              </div>
              <div class="hp-body">
                ${isZh
                  ? '读写一体的关键在于“在原文旁就地写下第一反应”，而不是等读完后再开空白文档补写。'
                  : 'Writing right beside the passage captures the spark while the context is still alive.'}
              </div>
              <div class="hp-bar">
                <span class="hp-btn">${isZh ? '✎ 批注' : '✎ Note'}</span>
                <span class="hp-btn">${isZh ? '✦ 解释' : '✦ Explain'}</span>
                <span class="hp-btn active">${isZh ? '❝ 卡片' : '❝ Card'}</span>
                <span class="hp-btn">${isZh ? '◫ 侧栏' : '◫ Panel'}</span>
              </div>
            </div>

            <!-- Right-Floating High-Aesthetic Quote Card Preview -->
            <div class="quote-card-wrap">
              <div class="qc-chrome-bar">
                <span>${isZh ? '分享阅读卡片 · 2× HiDPI PNG' : 'Reading Quote Card · 2× HiDPI PNG'}</span>
                <div class="qc-theme-pills">
                  <span>${isZh ? '暖纸' : 'Paper'}</span>
                  <span class="on">${isZh ? '暗黑' : 'Dark'}</span>
                </div>
              </div>
              <div class="qc-card">
                <div class="qc-bookmark"></div>
                <div class="qc-open-q">“</div>
                <div class="qc-quote">
                  ${isZh
                    ? '优秀的写作者几乎必然是挑剔的读者——阅读不仅告诉你别人想了什么，更在悄悄重塑你组织思考的方式。'
                    : 'A good writer will almost always discover new things in the process of writing—reading reshapes how you think.'}
                </div>
                <div class="qc-divider"></div>
                <div class="qc-note-kicker"><i></i><span>${isZh ? '我的批注' : 'My Note'}</span></div>
                <div class="qc-note">
                  ${isZh
                    ? '读写一体的关键在于“在原文旁就地写下第一反应”，让每一次阅读都沉淀为可检索的个人判断。'
                    : 'Capturing reactions right beside the passage turns passive reading into durable personal judgment.'}
                </div>
                <div class="qc-meta">
                  <div class="qc-src-title">${isZh ? '阅读的必要性 · The Need to Read' : 'The Need to Read — Paul Graham'}</div>
                  <div class="qc-src-domain">paulgraham.com/read.html</div>
                </div>
                <div class="qc-brand-row">
                  <span class="qc-brand-l">${cfMarkSvg({ size: 17, dark: true })}<span>${isZh ? 'ContextFlow 笺流 · 网页原位批注' : 'ContextFlow · Web Margin Notes'}</span></span>
                  <span class="qc-brand-r">${isZh ? '开源免费' : 'Open Source'}</span>
                </div>
              </div>
              <div class="qc-actions">
                <span class="qc-act-btn">${isZh ? '下载 PNG' : 'Download PNG'}</span>
                <span class="qc-act-btn primary">${isZh ? '一键复制图片' : 'Copy Image'}</span>
              </div>
            </div>

            <!-- Collapsed Handle + Edge Annotation Minimap -->
            <div class="collapsed-handle">${cfMarkSvg({ size: 16 })}</div>
            <div class="cf-minimap" style="right: 8px; top: 146px; bottom: 24px;">
              <div class="track"></div>
              <div class="lens" style="top: 10%; height: 38%;"></div>
              <div class="tick active" style="top: 22%; background: #d97706;"></div>
              <div class="tick" style="top: 39%; background: #16a34a;"></div>
              <div class="tick" style="top: 58%; background: #2563eb;"></div>
              <div class="tick" style="top: 74%; background: #db2777;"></div>
              <div class="tick" style="top: 86%; background: #be3c0c;"></div>
            </div>
            <div class="minimap-tip">${isZh ? '右缘批注标尺 · 点击直跳' : 'Edge minimap · Click to jump'} →</div>
          </div>
        </section>
      </div>
    `,
  });
}

function buildShot05(lang, { fullBleed = false } = {}) {
  const isZh = lang === 'zh';
  const extraCss = `
    .lib-app {
      flex: 1; min-height: 0; display: flex; flex-direction: column;
      background:
        radial-gradient(ellipse 68% 36% at 50% 0%, rgba(190, 60, 12, .065), transparent 62%),
        var(--paper);
      padding: ${fullBleed ? '22px 48px 24px' : '15px 24px 16px'};
      overflow: hidden;
    }
    .lib-header {
      display: flex; align-items: center; gap: 11px; margin-bottom: ${fullBleed ? '14px' : '10px'};
    }
    .lib-logo-box {
      width: 34px; height: 34px; border-radius: 9px; background: #fff; border: 1px solid var(--line);
      display: grid; place-items: center;
    }
    .lib-nav {
      display: flex; gap: 14px; border-bottom: 1px solid var(--line-soft);
      margin-bottom: ${fullBleed ? '16px' : '11px'}; font-size: 12.5px; color: var(--quote);
    }
    .lib-nav span { padding: 6px 4px 8px; border-bottom: 2px solid transparent; }
    .lib-nav span.on { color: var(--ink); font-weight: 660; border-bottom-color: var(--accent); }
    .lib-toolbar {
      display: flex; align-items: center; gap: 10px; margin-bottom: ${fullBleed ? '14px' : '10px'};
    }
    .lib-search {
      flex: 1; height: 36px; padding: 0 12px; border-radius: 9px;
      background: #fff; border: 1.5px solid var(--accent);
      box-shadow: 0 0 0 3px rgba(190, 60, 12, .10);
      display: flex; align-items: center; justify-content: space-between;
      font-size: 13px; color: var(--ink); font-weight: 560;
    }
    .lib-stat-pill {
      padding: 6px 12px; border-radius: 9px; background: #fff; border: 1px solid var(--line);
      font: 600 12px/1 var(--font-mono); color: var(--ink-soft); white-space: nowrap;
    }
    .lib-grid {
      flex: 1; min-height: 0; display: grid; grid-template-columns: 356px 1fr; gap: 14px;
    }
    .lib-list { display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
    .lib-item {
      padding: 10px 12px; border-radius: 11px; background: #fff; border: 1px solid var(--line);
      display: flex; flex-direction: column; gap: 3px;
    }
    .lib-item.on {
      border-color: rgba(190, 60, 12, .52); background: #fffdf9;
      box-shadow: 0 0 0 2px rgba(190, 60, 12, .08);
    }
    .lib-item-t { font-size: 13px; font-weight: 660; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lib-item-m { font: 500 10.8px/1.3 var(--font-mono); color: var(--muted); display: flex; justify-content: space-between; }
    .lib-item-s { font-size: 11.5px; line-height: 1.44; color: var(--quote); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .hit { background: rgba(255, 214, 10, .55); color: #141413; border-radius: 2px; padding: 0 2px; font-weight: 620; }

    .lib-detail {
      background: #fff; border: 1px solid var(--line); border-radius: 12px;
      padding: 15px 18px; display: flex; flex-direction: column; gap: 11px; overflow: hidden;
    }
    .lib-det-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
    .lib-det-title { font-family: var(--font-serif); font-size: 18px; font-weight: 700; color: var(--ink); line-height: 1.3; }
    .lib-det-url { font: 500 11px/1.4 var(--font-mono); color: var(--muted); margin-top: 2px; }
    .lib-det-acts { display: flex; gap: 6px; flex: none; }
    .lib-btn {
      padding: 5.5px 10px; border-radius: 7px; border: 1px solid var(--line); background: var(--paper);
      font-size: 11.5px; font-weight: 600; color: var(--ink-soft); white-space: nowrap;
    }
    .lib-btn.accent { background: var(--accent-wash); border-color: rgba(190, 60, 12, .3); color: var(--accent); }
    .lib-entry {
      padding: 10px 12px; border-radius: 9px; background: var(--paper); border: 1px solid var(--line-soft);
      display: flex; flex-direction: column; gap: 5px;
    }
    .lib-entry-q { padding-left: 9px; border-left: 2.5px solid #d97706; font-size: 12.2px; line-height: 1.5; color: var(--quote); }
    .lib-entry-q.g { border-left-color: #16a34a; }
    .lib-entry-n { font-size: 12.5px; line-height: 1.55; color: var(--ink); }

    /* Trust Footer Strip (for 1280x800 store shot) */
    .trust-strip {
      position: relative; z-index: 2; flex: none;
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px;
    }
    .trust-card {
      padding: 11px 16px; border-radius: 12px;
      background: #141413; color: #f4f4f6; border: 1px solid #2b2b32;
      box-shadow: 0 10px 24px -10px rgba(20, 20, 19, .35);
      display: flex; align-items: center; gap: 12px;
    }
    .trust-ico {
      width: 34px; height: 34px; border-radius: 9px; flex: none;
      background: rgba(255, 114, 56, .16); border: 1px solid rgba(255, 114, 56, .35);
      display: grid; place-items: center; color: #ff7238; font-size: 16px; font-weight: 700;
    }
    .trust-t { font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em; color: #ffffff; }
    .trust-d { font-size: 11.5px; color: #a6a6b2; margin-top: 1px; }

    /* Bottom backup card for fullBleed README shot (1440x900) */
    .backup-card {
      margin-top: 14px; padding: 13px 18px; border-radius: 12px; background: #fff; border: 1px solid var(--line);
      display: flex; align-items: center; justify-content: space-between; gap: 16px; flex: none;
    }
  `;

  const articles = isZh ? [
    {
      title: 'DeepSeekMath: Group Relative Policy Optimization',
      host: 'arxiv.org/html/2402.03300',
      count: '6 条批注',
      snip: 'GRPO 用组内相对回报替代 Critic，<span class="hit">Agent</span> / 推理训练省 50% 显存',
      active: true,
    },
    {
      title: 'Building Effective Agents — Anthropic Engineering',
      host: 'anthropic.com/engineering',
      count: '5 条批注',
      snip: '80% 生产级 <span class="hit">Agent</span> 场景用可组合原语优于重型框架',
    },
    {
      title: 'LLM Powered Autonomous Agents',
      host: 'lilianweng.github.io',
      count: '7 条批注',
      snip: '长程 <span class="hit">Agent</span> 的规划拆解与外部长期记忆检索闭环',
    },
    {
      title: 'AI 时代如何建立本地优先的深度阅读工作流',
      host: 'sspai.com/post/94812',
      count: '5 条批注',
      snip: '结合本地 <span class="hit">Agent</span> 与纯文本 Markdown 留住深度思考',
    },
    {
      title: 'The Need to Read — Paul Graham',
      host: 'paulgraham.com/read.html',
      count: '4 条批注',
      snip: '写作与精读形成复利：在原文旁即时写下自己的判断',
    },
  ] : [
    {
      title: 'DeepSeekMath: Group Relative Policy Optimization',
      host: 'arxiv.org/html/2402.03300',
      count: '6 notes',
      snip: 'GRPO replaces critic model for <span class="hit">Agent</span> & reasoning RLVR (-50% VRAM)',
      active: true,
    },
    {
      title: 'Building Effective Agents — Anthropic Engineering',
      host: 'anthropic.com/engineering',
      count: '5 notes',
      snip: 'Composable patterns beat heavy <span class="hit">Agent</span> frameworks in production',
    },
    {
      title: 'LLM Powered Autonomous Agents',
      host: 'lilianweng.github.io',
      count: '7 notes',
      snip: 'Planning decomposition & long-term memory for <span class="hit">Agent</span> loops',
    },
    {
      title: 'Local-First Software: You Own Your Data',
      host: 'inkandswitch.com/local-first',
      count: '5 notes',
      snip: 'Plain Markdown & offline <span class="hit">Agent</span> archives outlive cloud apps',
    },
    {
      title: 'The Need to Read — Paul Graham',
      host: 'paulgraham.com/read.html',
      count: '4 notes',
      snip: 'Reading and writing compound when notes live beside the source',
    },
  ];

  const libInner = `
    <div class="lib-app">
      <div class="lib-header">
        <div class="lib-logo-box">${cfMarkSvg({ size: 20 })}</div>
        <div>
          <div style="font-size:14.5px;font-weight:720;letter-spacing:-0.02em;">Context<span style="color:var(--accent)">Flow</span>${isZh ? ' 笺流' : ''}</div>
          <div style="font-size:11px;color:var(--muted);">${isZh ? '你的阅读，留下自己的理解' : 'Your reading, your local knowledge'}</div>
        </div>
        <span class="sync-badge" style="margin-left:auto;"><span class="dot"></span>${isZh ? '纯本地运行 · 零云端账号' : '100% Local · Zero Account'}</span>
      </div>
      <nav class="lib-nav">
        <span>${isZh ? '开始使用' : 'Get Started'}</span>
        <span>${isZh ? '连接与设置' : 'Sync & AI'}</span>
        <span class="on">${isZh ? '我的阅读库' : 'Reading Library'}</span>
        <span>${isZh ? '备份与恢复' : 'Backup & Restore'}</span>
      </nav>
      <div class="lib-toolbar">
        <div class="lib-search">
          <span>🔍 &nbsp;Agent</span>
          <span style="font:500 11px/1 var(--font-mono);color:var(--accent);">${isZh ? '命中 4 篇 · 22 处匹配' : '4 articles · 22 matches'}</span>
        </div>
        <div class="lib-stat-pill">${isZh ? '18 篇文章 · 64 条批注' : '18 articles · 64 notes'}</div>
      </div>
      <div class="lib-grid">
        <div class="lib-list">
          ${articles.slice(0, fullBleed ? 5 : 4).map((a) => `
            <div class="lib-item ${a.active ? 'on' : ''}">
              <div class="lib-item-t">${a.title}</div>
              <div class="lib-item-m"><span>${a.host}</span><span>${a.count}</span></div>
              <div class="lib-item-s">${a.snip}</div>
            </div>
          `).join('')}
        </div>
        <div class="lib-detail">
          <div class="lib-det-head">
            <div>
              <div class="lib-det-title">DeepSeekMath: Pushing the Limits of Mathematical Reasoning</div>
              <div class="lib-det-url">arxiv.org/html/2402.03300v3 · ${isZh ? '6 条批注 · 已同步 Obsidian' : '6 notes · Synced to Obsidian'}</div>
            </div>
            <div class="lib-det-acts">
              <span class="lib-btn accent">${isZh ? '在原文中查看 ↗' : 'Jump to Page ↗'}</span>
              <span class="lib-btn">${isZh ? '下载 MD' : 'Export MD'}</span>
              <span class="lib-btn">Obsidian</span>
            </div>
          </div>
          <div class="lib-entry">
            <div class="lib-entry-q">foregoes the critic model and estimates the baseline from group scores instead, substantially reducing training resources.</div>
            <div class="lib-entry-n">${isZh
              ? '用组内相对回报替代 Critic，省去 50% 显存，是小团队训练推理型 <span class="hit">Agent</span> 的实用基线。关联 <span class="wikilink">[[RLVR 显存笔记]]</span>。'
              : 'Group-normalized baseline cuts ~50% VRAM—practical recipe for reasoning <span class="hit">Agent</span> RLVR. Linked <span class="wikilink">[[RLVR Memory Notes]]</span>.'}</div>
          </div>
          <div class="lib-entry">
            <div class="lib-entry-q g">Normalizing rewards within the sampled group aligns naturally with comparative reward models trained on pairwise outputs.</div>
            <div class="lib-entry-n">${isZh
              ? '对比 <span class="wikilink">[[Building Effective Agents]]</span>：验证器反馈越清晰，越不需要重型价值函数或复杂状态图。'
              : 'Connects with <span class="wikilink">[[Building Effective Agents]]</span>: crisp verifier rewards remove the need for heavy critic graphs.'}</div>
          </div>
          <div class="lib-entry">
            <div class="lib-entry-q" style="border-left-color:#2563eb;">GRPO regularizes by directly adding the unbiased KL divergence estimator into the loss, cutting RL training memory overhead by ~50%.</div>
            <div class="lib-entry-n">${isZh
              ? '结合本地 <span class="hit">Agent</span> 复盘：把奖励信号与正则项解耦后，超参调优和消融实验的归因清晰得多。'
              : 'Local <span class="hit">Agent</span> takeaway: decoupling KL regularization from reward makes ablation runs far easier to attribute.'}</div>
          </div>
          ${fullBleed ? `
          <div class="lib-entry">
            <div class="lib-entry-q" style="border-left-color:#be3c0c;">AI 跨笔记对照 · 已保留 2 个历史回答版本</div>
            <div class="lib-entry-n">印证 <span class="wikilink">[[RLVR 显存笔记]]</span> 与 <span class="wikilink">[[LLM Powered Autonomous Agents]]</span>：高质量可验证奖励（Verifiable Rewards）正替代人工标注成为推理型 <span class="hit">Agent</span> 后训练主轴。</div>
          </div>` : ''}
        </div>
      </div>
      ${fullBleed ? `
      <div class="backup-card">
        <div>
          <div style="font-size:14px;font-weight:700;color:var(--ink);">本地完整备份与增量恢复（单份上限 32 MB）</div>
          <div style="font-size:12px;color:var(--quote);margin-top:2px;">包含全部文章高亮、原位批注、历史 AI 回答与粘贴图片，纯本地 JSON 文件随时迁移，绝不覆盖已有记录。</div>
        </div>
        <div style="display:flex;gap:8px;flex:none;">
          <span class="lib-btn" style="padding:8px 14px;">选择备份恢复</span>
          <span class="lib-btn" style="padding:8px 16px;background:var(--accent);border-color:var(--accent);color:#fff;">下载 32 MB JSON 备份</span>
        </div>
      </div>` : ''}
    </div>
  `;

  if (fullBleed) {
    return wrapDoc({
      title: 'ContextFlow Reading Library',
      baseUrl: '__BASE_URL__',
      extraCss: extraCss + `.full-bleed-lib { width: 1440px; height: 900px; display: flex; flex-direction: column; }`,
      body: `<div class="full-bleed-lib">${libInner}</div>`,
    });
  }

  return wrapDoc({
    title: `Shot 05 (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="stage-canvas" style="gap:13px;padding-bottom:20px;">
        <header class="hero-header">
          <div class="hero-copy">
            <h1 class="hero-title">${isZh
              ? '跨文章离线阅读库：<span class="em">开源免费，数据永远留在本地</span>'
              : 'Offline reading library. <span class="em">Open-source, zero account, 100% yours.</span>'}</h1>
            <p class="hero-sub">${isZh
              ? '全文毫秒检索所有读过的 arXiv 论文与技术长文 · 无需注册账号 · 支持单份 32 MB 本地 JSON 完整备份'
              : 'Instant full-text search across every paper & essay · No sign-up, no telemetry · Export 32 MB local JSON backups'}</p>
          </div>
          <div class="brand-pill">${cfMarkSvg({ size: 20 })}<span>Context<span class="flow">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</span></div>
        </header>

        <section class="browser-win">
          <div class="browser-chrome" style="height:36px;">
            <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
            <div class="addr-bar"><span class="lock">🔒</span><span>ContextFlow · ${isZh ? '我的阅读库（离线可用）' : 'Offline Reading Library'}</span></div>
            <div class="chrome-ext-btn">${cfMarkSvg({ size: 13 })}<span>MIT</span></div>
          </div>
          ${libInner}
        </section>

        <footer class="trust-strip">
          <div class="trust-card">
            <div class="trust-ico">✦</div>
            <div>
              <div class="trust-t">${isZh ? 'MIT 开源免费' : 'MIT Open Source'}</div>
              <div class="trust-d">${isZh ? '代码公开可审计 · 零月费订阅' : 'Auditable code · Zero subscription'}</div>
            </div>
          </div>
          <div class="trust-card">
            <div class="trust-ico">⊘</div>
            <div>
              <div class="trust-t">${isZh ? '零云端账号 · 无遥测' : 'Zero Account · No Telemetry'}</div>
              <div class="trust-d">${isZh ? '装完即用 · 笔记只存你自己的设备' : 'Works offline · Data stays on device'}</div>
            </div>
          </div>
          <div class="trust-card">
            <div class="trust-ico">⤓</div>
            <div>
              <div class="trust-t">${isZh ? '32 MB 本地 JSON 备份' : '32 MB Local JSON Backup'}</div>
              <div class="trust-d">${isZh ? '含图文完整导出与无损增量恢复' : 'Full export + additive restore anytime'}</div>
            </div>
          </div>
        </footer>
      </div>
    `,
  });
}

// ---------------------------------------------------------------------------
// High-Contrast Promo Tiles (440x280 & 1400x560, ZH & EN)
// ---------------------------------------------------------------------------

function buildSmallPromo(lang) {
  const isZh = lang === 'zh';
  const extraCss = `
    .promo-440 {
      width: 440px; height: 280px; position: relative; overflow: hidden;
      background:
        radial-gradient(circle at 92% 16%, rgba(255, 114, 56, .28), transparent 52%),
        radial-gradient(circle at 8% 96%, rgba(255, 114, 56, .12), transparent 46%),
        #141413;
      padding: 24px 26px 22px;
      display: flex; flex-direction: column; justify-content: space-between;
      color: #ffffff;
    }
    .promo-440::before {
      content: ""; position: absolute; inset: 0; pointer-events: none;
      background-image: radial-gradient(rgba(255, 255, 255, .06) 1px, transparent 1px);
      background-size: 16px 16px;
    }
    .p440-top {
      position: relative; z-index: 2; display: flex; align-items: center; gap: 13px;
    }
    .p440-brand { display: flex; flex-direction: column; gap: 1px; }
    .p440-name { font-size: 20px; font-weight: 760; letter-spacing: -0.025em; line-height: 1.1; }
    .p440-name .fl { color: #ff7238; }
    .p440-name .cn { font-family: var(--font-serif); font-weight: 600; margin-left: 5px; font-size: 17px; color: #f4f4f6; }
    .p440-kicker { font: 600 10.5px/1.2 var(--font-mono); color: #a1a1ad; letter-spacing: .06em; text-transform: uppercase; }

    .p440-headline {
      position: relative; z-index: 2;
      font-size: ${isZh ? '37px' : '33px'}; font-weight: 800; line-height: 1.18;
      letter-spacing: -0.028em;
    }
    .p440-headline .accent { color: #ff7238; display: block; margin-top: 2px; }

    .p440-sub {
      position: relative; z-index: 2;
      font-size: 13.5px; font-weight: 560; color: #d4d4de; letter-spacing: 0.01em;
      display: flex; align-items: center; gap: 8px;
    }
    .p440-sub .bar { width: 16px; height: 2.5px; border-radius: 2px; background: #ff7238; flex: none; }

    /* Subtle right-side decorative slip silhouette */
    .p440-deco {
      position: absolute; right: -10px; top: 22px; width: 112px; height: 112px; opacity: .14; pointer-events: none;
    }
  `;

  return wrapDoc({
    title: `Promo Small 440x280 (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="promo-440">
        <div class="p440-deco">${cfMarkSvg({ size: 112, dark: true })}</div>
        <div class="p440-top">
          ${cfAppIconTile(48)}
          <div class="p440-brand">
            <div class="p440-name">Context<span class="fl">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</div>
            <div class="p440-kicker">${isZh ? 'LOCAL-FIRST READING' : 'OPEN-SOURCE HIGHLIGHTER'}</div>
          </div>
        </div>
        <div class="p440-headline">
          <span>${isZh ? '网页高亮批注' : 'Web Highlights'}</span>
          <span class="accent">${isZh ? '直写本地笔记' : '→ Local Markdown'}</span>
        </div>
        <div class="p440-sub">
          <span class="bar"></span>
          <span>${isZh ? '原位精读 · 离线阅读库 · MIT 开源零账号' : 'Margin Notes · Offline Library · Open Source'}</span>
        </div>
      </div>
    `,
  });
}

function buildMarqueePromo(lang) {
  const isZh = lang === 'zh';
  const cardEq = String.raw`A_i = \frac{r_i - \bar{r}}{\sigma_r}`;
  const extraCss = `
    .marquee {
      width: 1400px; height: 560px; position: relative; overflow: hidden;
      background:
        radial-gradient(ellipse 55% 75% at 80% 45%, rgba(255, 114, 56, .20), transparent 62%),
        radial-gradient(circle at 6% 12%, rgba(255, 114, 56, .12), transparent 44%),
        #141413;
      padding: 46px 54px; display: flex; align-items: center; gap: 46px; color: #fff;
    }
    .marquee::before {
      content: ""; position: absolute; inset: 0; pointer-events: none;
      background-image: radial-gradient(rgba(255, 255, 255, .05) 1px, transparent 1px);
      background-size: 20px 20px;
    }
    .mq-left {
      position: relative; z-index: 2; width: 580px; flex: none;
      display: flex; flex-direction: column; gap: 20px;
    }
    .mq-brand { display: flex; align-items: center; gap: 14px; }
    .mq-bname { font-size: 24px; font-weight: 760; letter-spacing: -0.025em; }
    .mq-bname .fl { color: #ff7238; }
    .mq-bname .cn { font-family: var(--font-serif); font-weight: 600; margin-left: 7px; font-size: 21px; }
    .mq-h1 {
      font-size: ${isZh ? '47px' : '44px'}; font-weight: 800; line-height: 1.15; letter-spacing: -0.03em;
    }
    .mq-h1 .em { color: #ff7238; display: block; margin-top: 4px; }
    .mq-sub { font-size: 17px; line-height: 1.56; color: #c4c4d0; max-width: 530px; }
    .mq-tags { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
    .mq-tag {
      padding: 7px 14px; border-radius: 999px; font-size: 13px; font-weight: 620;
      background: rgba(255, 255, 255, .07); border: 1px solid rgba(255, 255, 255, .14); color: #ececf2;
    }
    .mq-tag.hi { background: rgba(255, 114, 56, .16); border-color: rgba(255, 114, 56, .42); color: #ff9a70; }

    .mq-right {
      position: relative; z-index: 2; flex: 1; height: 468px;
      display: flex; align-items: center;
    }
    .mq-win {
      width: 100%; height: 438px; border-radius: 15px; overflow: hidden;
      background: #ffffff; color: #141413;
      border: 1px solid rgba(255, 255, 255, .2);
      box-shadow: 0 32px 72px rgba(0, 0, 0, .55);
      display: flex; flex-direction: column; position: relative;
    }
    .mq-win-body { flex: 1; display: flex; min-height: 0; position: relative; }
    .mq-article {
      flex: 1; padding: 18px 22px; font-family: "New York", Georgia, serif; overflow: hidden;
    }
    .mq-art-t { font-size: 18px; font-weight: 700; line-height: 1.25; margin-bottom: 8px; }
    .mq-art-p { font-size: 12.6px; line-height: 1.66; color: #262523; margin-bottom: 10px; }
    .mq-rail {
      width: 274px; flex: none; background: var(--paper); border-left: 1px solid var(--line);
      padding: 12px; display: flex; flex-direction: column; gap: 9px;
    }
    .mq-ob-chip {
      position: absolute; right: 16px; bottom: 14px; z-index: 6;
      padding: 7px 13px; border-radius: 10px; background: #0d2619; border: 1px solid #266b47;
      color: #4ade80; font-size: 12px; font-weight: 660;
      display: inline-flex; align-items: center; gap: 7px;
      box-shadow: 0 12px 26px rgba(0, 0, 0, .3);
    }
    .mq-ob-chip i { width: 7px; height: 7px; border-radius: 50%; background: #4ade80; display: block; }
  `;

  return wrapDoc({
    title: `Promo Marquee 1400x560 (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="marquee">
        <div class="mq-left">
          <div class="mq-brand">
            ${cfAppIconTile(54)}
            <div class="mq-bname">Context<span class="fl">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</div>
          </div>
          <h1 class="mq-h1">
            <span>${isZh ? '别只收藏不看。' : 'Stop hoarding clips.'}</span>
            <span class="em">${isZh ? '划词批注，直写本地笔记' : 'Highlight into Markdown.'}</span>
          </h1>
          <p class="mq-sub">${isZh
            ? '在真实网页与 arXiv 论文旁四色高亮、原位写批注、带着历史笔记问本地 AI，并增量写回纯文本 Markdown。'
            : 'Annotate arXiv papers & essays in place, compare passages against your local notes, and sync clean Markdown automatically.'}</p>
          <div class="mq-tags">
            <span class="mq-tag hi">${isZh ? 'MIT 开源免费' : 'MIT Open Source'}</span>
            <span class="mq-tag">${isZh ? '零云端账号' : 'Zero Account'}</span>
            <span class="mq-tag">${isZh ? '离线阅读库' : 'Offline Library'}</span>
          </div>
        </div>

        <div class="mq-right">
          <div class="mq-win">
            <div class="browser-chrome" style="height:36px;">
              <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
              <div class="addr-bar" style="max-width:340px;"><span class="lock">🔒</span><span>arxiv.org/html/2402.03300v3</span></div>
              <div class="chrome-ext-btn">${cfMarkSvg({ size: 13 })}<span>ContextFlow</span></div>
            </div>
            <div class="mq-win-body">
              <div class="mq-article">
                <div style="font:600 10px/1 var(--font-mono);color:#8c2121;margin-bottom:5px;">ARXIV:2402.03300 · DEEPSEEKMATH</div>
                <div class="mq-art-t">4.1 Group Relative Policy Optimization</div>
                <p class="mq-art-p">
                  We propose GRPO, which <mark id="mq-src" class="hl-yellow noted">foregoes the critic model and estimates the baseline from group scores instead</mark>, substantially reducing training resources.
                </p>
                <p class="mq-art-p">
                  <mark class="hl-green">Normalizing rewards within the sampled group aligns naturally with comparative reward models</mark> and cuts RL training memory by ~50%.
                </p>
                <p class="mq-art-p">
                  <mark class="hl-blue">Directly adding the unbiased KL divergence estimator into the loss</mark> improves stability across long reasoning chains.
                </p>
              </div>
              <div class="mq-rail">
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:700;">
                  <span style="display:flex;align-items:center;gap:5px;">${cfMarkSvg({ size: 15 })}<span>${isZh ? '阅读记录 4' : 'Notes 4'}</span></span>
                  <span style="color:var(--ok);font-size:10.5px;">● ${isZh ? '已同步' : 'Synced'}</span>
                </div>
                <div class="cf-card active" id="mq-dst" style="padding:9px 10px;">
                  <div class="cf-card-quote">foregoes the critic model and estimates the baseline from group scores</div>
                  <div class="cf-card-note" style="font-size:11.5px;">
                    ${isZh
                      ? `组内相对回报 <span data-math="${cardEq}"></span> 省去 Value Critic，显存直降 50%。`
                      : `Group baseline <span data-math="${cardEq}"></span> drops the critic — 50% less VRAM.`}
                  </div>
                </div>
                <div class="cf-card" style="padding:9px 10px;">
                  <div class="cf-card-quote green">Normalizing rewards within the sampled group</div>
                  <div class="cf-card-note" style="font-size:11.3px;">
                    ${isZh ? '呼应 <span class="wikilink">[[RLVR 显存笔记]]</span> 组采样方差分析。' : 'Links <span class="wikilink">[[RLVR Memory Notes]]</span> variance check.'}
                  </div>
                </div>
                <div class="cf-card" style="padding:9px 10px;">
                  <div class="cf-card-quote blue">directly adding the unbiased KL divergence estimator</div>
                  <div class="cf-card-note" style="font-size:11.2px;">
                    ${isZh ? 'KL 直接进 Loss，避免单步奖惩耦合。' : 'KL goes straight into loss — cleaner gradients.'}
                  </div>
                </div>
              </div>
              <svg class="tether-overlay" id="mq-svg"></svg>
            </div>
            <div class="mq-ob-chip"><i></i><span>${isZh ? '已增量同步至本地 Markdown' : 'Live Incremental Markdown Sync'}</span></div>
          </div>
        </div>
      </div>
    `,
    extraScript: `window.__drawTether('#mq-src', '#mq-dst', '#mq-svg', '#be3c0c');`,
  });
}

// ---------------------------------------------------------------------------
// Video Builders (1280x720 deterministic frame-by-frame animation scenes)
// ---------------------------------------------------------------------------

function buildHeroLoopHtml(lang) {
  const isZh = lang === 'zh';
  const grpoEq = String.raw`\mathcal{J}_{\text{GRPO}}(\theta) = \mathbb{E}\!\left[\frac{1}{G}\sum_{i=1}^{G} \min\!\left(r_i(\theta) A_i,\;\operatorname{clip}(r_i(\theta), 1-\varepsilon, 1+\varepsilon) A_i\right) - \beta\,\mathbb{D}_{\text{KL}}(\pi_\theta \,\|\, \pi_{\text{ref}})\right]`;
  const cardEq = String.raw`A_i = \frac{r_i - \bar{r}}{\sigma_r}`;

  const extraCss = `
    .video-stage {
      width: 1280px; height: 720px; position: relative; overflow: hidden;
      background: #141413; color: #fff; font-family: var(--font-sans);
    }
    .scene { position: absolute; inset: 0; opacity: 0; pointer-events: none; will-change: opacity, transform; }

    /* ACT 1: Pain Point Contrast (0s - 3s) */
    .act1 {
      background:
        radial-gradient(circle at 80% 15%, rgba(255, 114, 56, .20), transparent 50%),
        #141413;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px;
      padding: 40px 64px;
    }
    .chaos-tabs {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; max-width: 980px;
    }
    .ctab {
      padding: 8px 14px; border-radius: 9px; background: #202026; border: 1px solid #34343f;
      color: #a1a1b0; font: 500 13px/1 var(--font-mono); display: inline-flex; align-items: center; gap: 7px;
      box-shadow: 0 8px 20px rgba(0,0,0,.35);
    }
    .ctab .x { color: #f87171; font-weight: 700; }
    .pain-badge {
      padding: 7px 16px; border-radius: 999px; background: rgba(248, 113, 113, .14);
      border: 1px solid rgba(248, 113, 113, .38); color: #fca5a5; font-size: 14px; font-weight: 650;
    }
    .pain-h1 {
      font-size: 46px; font-weight: 800; letter-spacing: -0.03em; text-align: center; line-height: 1.22;
    }
    .pain-h1 .strike { text-decoration: line-through; text-decoration-color: #ef4444; text-decoration-thickness: 4px; color: #8c8c9a; }
    .pain-h1 .bright { color: #ff7238; display: block; margin-top: 6px; }

    /* Wipe brand flash */
    .wipe-bar {
      position: absolute; inset: 0; z-index: 30;
      background: linear-gradient(135deg, #be3c0c 0%, #141413 65%);
      display: flex; align-items: center; justify-content: center; gap: 18px;
      transform: translateX(100%);
    }
    .wipe-text { font-size: 38px; font-weight: 800; letter-spacing: -0.025em; color: #fff; }

    /* ACT 2 + ACT 3 shared smooth desktop canvas */
    .act23 {
      background:
        radial-gradient(ellipse 65% 42% at 85% 0%, rgba(190, 60, 12, .10), transparent 60%),
        linear-gradient(180deg, #f7f6f1 0%, #eceae2 100%);
      padding: 20px 26px; display: flex; flex-direction: column; gap: 12px; color: var(--ink);
    }
    .v-topbar {
      display: flex; align-items: center; justify-content: space-between;
    }
    .v-step-pill {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 6px 14px; border-radius: 999px; background: #141413; color: #fff;
      font-size: 13.5px; font-weight: 680; box-shadow: 0 6px 18px rgba(20,20,19,.18);
    }
    .v-step-pill .num { color: #ff7238; font-family: var(--font-mono); }

    .v-desk {
      flex: 1; min-height: 0; position: relative; display: flex; gap: 16px;
    }
    .v-browser {
      position: relative; height: 100%; width: 100%; flex: none;
      background: #fff; border-radius: 13px; border: 1px solid rgba(20,20,19,.14);
      box-shadow: 0 22px 48px -18px rgba(20,20,19,.24);
      display: flex; flex-direction: column; overflow: hidden;
    }
    .v-bbody { flex: 1; display: flex; min-height: 0; position: relative; }
    .v-paper {
      flex: 1; padding: 18px 28px; font-family: "New York", Georgia, serif; color: #191918; overflow: hidden;
    }
    .v-paper h2 { font-size: 20px; font-weight: 700; margin-bottom: 6px; line-height: 1.25; }
    .v-paper .p { font-size: 13.5px; line-height: 1.68; margin-bottom: 10px; color: #232220; }
    .v-eq { padding: 9px 12px; border-radius: 8px; background: #faf9f6; border: 1px solid #eae8e0; margin: 9px 0 10px; overflow: hidden; }
    .v-eq .katex { font-size: 0.92em; display: inline-block; transform-origin: left center; }

    /* Animated sweep highlight */
    .sweep-hl {
      background: linear-gradient(90deg, rgba(255, 214, 10, .48) var(--hl-pct, 0%), transparent var(--hl-pct, 0%));
      border-radius: 2px; padding: 1px 0;
    }
    .sweep-hl.noted { text-decoration: underline solid rgba(120, 90, 42, .65); text-decoration-thickness: 1.3px; text-underline-offset: 3px; }

    /* Floating selection toolbar */
    .sel-bar {
      position: absolute; left: 264px; top: 122px; z-index: 15;
      display: inline-flex; align-items: center; gap: 5px;
      padding: 5px 8px; border-radius: 10px;
      background: rgba(20, 20, 19, .95); color: #fff;
      box-shadow: 0 14px 32px rgba(0, 0, 0, .32);
      font-size: 12px; font-weight: 600; opacity: 0; transform: translateY(8px) scale(.94);
    }
    .sel-dot { width: 13px; height: 13px; border-radius: 50%; }
    .sel-btn { padding: 4px 9px; border-radius: 6px; color: #e4e4ec; }
    .sel-btn.hi { background: #be3c0c; color: #fff; }

    /* Animated sidebar */
    .v-sidebar {
      width: 356px; flex: none; background: var(--paper); border-left: 1px solid var(--line);
      display: flex; flex-direction: column; overflow: hidden;
    }
    .v-ai-card {
      background: #fff; border: 1px solid rgba(190, 60, 12, .45); border-radius: 11px; padding: 11px 12px;
      box-shadow: 0 6px 18px -8px rgba(190, 60, 12, .18);
      display: flex; flex-direction: column; gap: 7px; opacity: 0; transform: translateY(10px);
    }

    /* Animated Right Obsidian Window (glides in during Act 3) */
    .v-obsidian {
      position: absolute; right: 0; top: 0; bottom: 0; width: 574px;
      background: #1b1b1f; color: #e4e4ec; border-radius: 13px; border: 1px solid #32323c;
      box-shadow: 0 26px 56px rgba(10, 10, 14, .44);
      display: flex; flex-direction: column; overflow: hidden;
      transform: translateX(620px); opacity: 0;
    }
    .v-ob-toast {
      position: absolute; right: 14px; bottom: 14px;
      display: inline-flex; align-items: center; gap: 7px;
      padding: 7px 14px; border-radius: 10px; background: #0d2619; border: 1px solid #266b47;
      color: #4ade80; font-size: 12.5px; font-weight: 680; opacity: 0; transform: translateY(10px);
    }
    .v-ob-toast i { width: 8px; height: 8px; border-radius: 50%; background: #4ade80; display: block; }

    /* Animated cursor */
    .v-cursor {
      position: absolute; z-index: 40; width: 22px; height: 22px; pointer-events: none;
      filter: drop-shadow(0 3px 5px rgba(0,0,0,.32)); opacity: 0;
    }
    .v-progress {
      position: absolute; left: 0; bottom: 0; height: 3.5px; background: #ff7238; z-index: 50; width: 0%;
    }
  `;

  const aiFullText = isZh
    ? '呼应 [[RLVR 显存笔记]]：GRPO 用组内相对回报替代 Value Model，省掉约 50% 显存开销，小团队也能在单机跑长推理链训练。'
    : 'Matches [[RLVR Memory Notes]]: GRPO replaces the Value Critic with group-normalized rewards—cutting ~50% VRAM on long-CoT runs.';

  return wrapDoc({
    title: `Hero Loop Video (${lang})`,
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="video-stage">
        <!-- ACT 1: 0s - 3s Pain Point -->
        <div class="scene act1" id="act1">
          <div class="pain-badge">${isZh ? '传统网页剪藏的宿命' : 'THE PROBLEM WITH WEB CLIPPERS'}</div>
          <div class="chaos-tabs" id="chaos-tabs">
            <span class="ctab"><span class="x">●</span> ${isZh ? '47 个未读标签页' : '47 unread tabs'}</span>
            <span class="ctab"><span class="x">●</span> ${isZh ? '剪藏 128 篇 · 重读 0 篇' : '128 clipped · 0 revisited'}</span>
            <span class="ctab"><span class="x">●</span> arxiv.org/2402.03300 (later)</span>
            <span class="ctab"><span class="x">●</span> ${isZh ? '复制粘贴丢公式与上下文' : 'Broken math & lost context'}</span>
            <span class="ctab"><span class="x">●</span> ${isZh ? '读完就忘的收藏夹黑洞' : 'Read-later graveyard'}</span>
          </div>
          <h1 class="pain-h1">
            <span class="strike">${isZh ? '把整篇文章塞进吃灰收藏夹' : 'Hoarding unread full-page clips'}</span>
            <span class="bright">${isZh ? '在原文旁直接划词、对照旧笔记' : 'Highlight & think right beside the text'}</span>
          </h1>
        </div>

        <!-- Wipe Transition -->
        <div class="wipe-bar" id="wipe">
          ${cfAppIconTile(64)}
          <div class="wipe-text">${isZh ? 'ContextFlow 笺流' : 'ContextFlow'}</div>
        </div>

        <!-- ACT 2 & ACT 3: 3s - 10s Live arXiv -> AI Vault Compare -> Obsidian Sync -->
        <div class="scene act23" id="act23">
          <div class="v-topbar">
            <div class="v-step-pill" id="step-pill">
              <span class="num" id="step-num">01</span>
              <span id="step-label">${isZh ? '真实 arXiv 论文划词 · 一键对照我的本地笔记' : 'Highlight arXiv paper · Compare with local vault'}</span>
            </div>
            <div class="brand-pill" style="padding:5px 11px;font-size:12.5px;">${cfMarkSvg({ size: 17 })}<span>Context<span class="flow">Flow</span>${isZh ? '<span class="cn">笺流</span>' : ''}</span></div>
          </div>

          <div class="v-desk">
            <div class="v-browser" id="v-browser">
              <div class="browser-chrome" style="height:36px;">
                <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
                <div class="addr-bar" style="max-width:410px;"><span class="lock">🔒</span><span>arxiv.org/html/2402.03300v3#S4.SS1</span></div>
                <div class="chrome-ext-btn">${cfMarkSvg({ size: 13 })}<span>ContextFlow</span><span class="dot-live"></span></div>
              </div>
              <div class="v-bbody">
                <div class="v-paper">
                  <div style="font:600 10px/1 var(--font-mono);color:#8c2121;margin-bottom:5px;">ARXIV:2402.03300 · DEEPSEEKMATH</div>
                  <h2>4.1 Group Relative Policy Optimization (GRPO)</h2>
                  <p class="p">
                    To save training memory over PPO, GRPO <span class="sweep-hl" id="v-hl">foregoes the critic model and estimates the baseline from group scores instead</span>, substantially reducing compute overhead.
                  </p>
                  <div class="v-eq"><span data-math="${grpoEq}"></span></div>
                  <p class="p">
                    <mark class="hl-green">Normalizing rewards within the sampled group aligns naturally with comparative reward models</mark>, avoiding value-model drift across long reasoning chains.
                  </p>
                </div>

                <!-- Selection Popover -->
                <div class="sel-bar" id="sel-bar">
                  <span class="sel-dot" style="background:#facc15;"></span>
                  <span class="sel-dot" style="background:#4ade80;"></span>
                  <span class="sel-dot" style="background:#60a5fa;"></span>
                  <span style="width:1px;height:14px;background:#3a3a46;margin:0 3px;"></span>
                  <span class="sel-btn">${isZh ? '批注' : 'Note'}</span>
                  <span class="sel-btn hi" id="sel-compare">${isZh ? '✦ 对照我的笔记' : '✦ Compare Notes'}</span>
                </div>

                <!-- Sidebar -->
                <aside class="v-sidebar" id="v-sidebar">
                  <div class="cf-sb-head" style="height:40px;">
                    <div class="cf-sb-brand" style="font-size:12.5px;">${cfMarkSvg({ size: 17 })}<span>${isZh ? '阅读记录' : 'Notes'}</span></div>
                    <span class="sync-badge"><span class="dot"></span>${isZh ? 'Obsidian 已连' : 'Vault Live'}</span>
                  </div>
                  <div class="cf-sb-body" style="padding:10px;">
                    <div class="v-ai-card" id="v-ai-card">
                      <div style="display:flex;justify-content:space-between;font:650 10.5px/1 var(--font-mono);color:var(--accent);">
                        <span>✦ ${isZh ? '本地 AI · 对照旧笔记' : 'LOCAL AI · VAULT COMPARE'}</span>
                        <span style="color:var(--ok);">● 1 ${isZh ? '双链' : 'link'}</span>
                      </div>
                      <div class="cf-card-quote">foregoes the critic model and estimates the baseline from group scores</div>
                      <div class="cf-card-note" id="v-ai-stream" style="font-size:12px;"></div>
                      <div style="padding:6px 8px;border-radius:7px;background:#faf9f6;border:1px solid #eceae2;font-size:11.5px;">
                        ${isZh ? '公式笔记：' : 'Math note: '}<span data-math="${cardEq}"></span>
                      </div>
                    </div>
                  </div>
                </aside>

                <svg class="tether-overlay" id="v-tether"></svg>
              </div>
            </div>

            <!-- Obsidian Window sliding in from right during Act 3 -->
            <div class="v-obsidian" id="v-obsidian">
              <div style="height:36px;padding:0 12px;background:#141418;border-bottom:1px solid #282830;display:flex;align-items:center;gap:10px;">
                <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
                <span style="padding:4px 10px;border-radius:6px;background:#23232a;font:550 11px/1 var(--font-mono);color:#e6e6f0;">◆ DeepSeekMath-GRPO.md</span>
                <span style="margin-left:auto;font:500 10.5px/1 var(--font-mono);color:#8c8ca0;">Obsidian · MyVault</span>
              </div>
              <div style="padding:16px 20px;font-family:var(--font-mono);font-size:11.6px;line-height:1.62;display:flex;flex-direction:column;gap:9px;">
                <div style="padding:8px 10px;border-radius:8px;background:#141418;border:1px solid #282832;font-size:10.8px;color:#9c9cae;">
                  <div>---</div>
                  <div><span style="color:#a882ff;">title:</span> "DeepSeekMath: GRPO"</div>
                  <div><span style="color:#a882ff;">source:</span> https://arxiv.org/html/2402.03300v3</div>
                  <div><span style="color:#a882ff;">tags:</span> <span style="color:#4ade80;">[arxiv, rlvr, llm-reasoning]</span></div>
                  <div>---</div>
                </div>
                <div style="font-family:var(--font-sans);font-size:16px;font-weight:720;color:#fff;"># DeepSeekMath: GRPO</div>
                <div id="ob-new-block" style="padding:10px 12px;border-radius:9px;background:rgba(74,222,128,.10);border:1px solid rgba(74,222,128,.40);opacity:0;transform:translateY(14px);">
                  <div style="font:650 10px/1 var(--font-mono);color:#4ade80;margin-bottom:5px;">+ ${isZh ? '实时增量追加 · 单文件无重复' : 'APPENDED LIVE · SINGLE FILE'}</div>
                  <div style="padding-left:9px;border-left:2.5px solid #f5b942;color:#c2c2d0;font-family:var(--font-sans);font-size:11.8px;margin-bottom:6px;">&gt; foregoes the critic model and estimates the baseline from group scores instead</div>
                  <div style="font-family:var(--font-sans);font-size:12.2px;color:#fff;line-height:1.55;">
                    - ${isZh ? '呼应 <span style="color:#b99cff;">[[RLVR 显存笔记]]</span>：用组内相对回报替代 Critic，省去 50% 显存。' : 'Matches <span style="color:#b99cff;">[[RLVR Memory Notes]]</span>: group baseline cuts ~50% VRAM.'}
                  </div>
                </div>
              </div>
              <div class="v-ob-toast" id="v-ob-toast"><i></i><span>${isZh ? '已同步至 Obsidian · 单文件增量更新' : 'Synced to Obsidian · Incremental Markdown'}</span></div>
            </div>
          </div>
        </div>

        <!-- Animated Cursor SVG -->
        <svg class="v-cursor" id="v-cursor" viewBox="0 0 24 24" fill="none">
          <path d="M4 2.5L19.5 12.2L12.2 13.7L9.2 20.5L4 2.5Z" fill="#141413" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        </svg>

        <div class="v-progress" id="v-prog"></div>
      </div>
    `,
    extraScript: `
      const clamp01 = (v) => Math.max(0, Math.min(1, v));
      const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
      const easeInOut = (t) => { t = clamp01(t); return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; };
      const lerp = (a, b, t) => a + (b - a) * t;
      const aiText = ${JSON.stringify(aiFullText)};
      const isZh = ${JSON.stringify(isZh)};

      window.__setTime = (t) => {
        const dur = 10.0;
        document.getElementById('v-prog').style.width = (clamp01(t / dur) * 100).toFixed(2) + '%';

        const act1 = document.getElementById('act1');
        const wipe = document.getElementById('wipe');
        const act23 = document.getElementById('act23');
        const cursor = document.getElementById('v-cursor');
        const hl = document.getElementById('v-hl');
        const selBar = document.getElementById('sel-bar');
        const aiCard = document.getElementById('v-ai-card');
        const aiStream = document.getElementById('v-ai-stream');
        const browser = document.getElementById('v-browser');
        const sidebar = document.getElementById('v-sidebar');
        const obsidian = document.getElementById('v-obsidian');
        const obBlock = document.getElementById('ob-new-block');
        const obToast = document.getElementById('v-ob-toast');
        const tetherSvg = document.getElementById('v-tether');
        const stepNum = document.getElementById('step-num');
        const stepLabel = document.getElementById('step-label');

        // Act 1: 0.0 - 2.9s
        if (t < 2.95) {
          act1.style.opacity = '1';
          const tabs = document.querySelectorAll('.ctab');
          tabs.forEach((el, idx) => {
            const p = easeOut((t - idx * 0.14) / 0.45);
            el.style.opacity = p.toFixed(3);
            el.style.transform = \`translateY(\${lerp(18, 0, p).toFixed(1)}px)\`;
          });
        } else {
          act1.style.opacity = '0';
        }

        // Wipe: 2.35s - 3.15s
        if (t >= 2.35 && t <= 3.25) {
          const p = easeInOut((t - 2.35) / 0.85);
          const x = p < 0.5 ? lerp(100, 0, p * 2) : lerp(0, -105, (p - 0.5) * 2);
          wipe.style.transform = \`translateX(\${x.toFixed(1)}%)\`;
        } else {
          wipe.style.transform = 'translateX(110%)';
        }

        // Act 2 & 3 visible from 2.8s onward
        act23.style.opacity = t >= 2.8 ? '1' : '0';
        if (t < 2.8) { cursor.style.opacity = '0'; return; }

        // Highlight sweep 3.2s -> 4.1s
        const hlP = easeOut((t - 3.2) / 0.9);
        hl.style.setProperty('--hl-pct', (hlP * 100).toFixed(1) + '%');
        hl.classList.toggle('noted', t >= 4.45);

        // Selection bar pop 4.1s -> 4.95s
        if (t >= 4.1 && t < 5.0) {
          const sp = easeOut((t - 4.1) / 0.25);
          selBar.style.opacity = sp.toFixed(3);
          selBar.style.transform = \`translateY(\${lerp(8, 0, sp).toFixed(1)}px) scale(\${lerp(.94, 1, sp).toFixed(3)})\`;
        } else {
          selBar.style.opacity = '0';
        }

        // Cursor choreography during Act 2 (3.0s - 5.1s)
        if (t >= 3.0 && t < 5.2) {
          cursor.style.opacity = '1';
          let cx = 190, cy = 248;
          if (t < 4.1) {
            const p = easeOut((t - 3.2) / 0.9);
            cx = lerp(180, 560, p); cy = 248;
          } else if (t < 4.75) {
            const p = easeInOut((t - 4.1) / 0.5);
            cx = lerp(560, 404, p); cy = lerp(248, 222, p);
          } else {
            cx = 404; cy = 222;
          }
          const clickScale = (t >= 4.65 && t <= 4.82) ? 0.84 : 1;
          cursor.style.left = cx.toFixed(1) + 'px';
          cursor.style.top = cy.toFixed(1) + 'px';
          cursor.style.transform = \`scale(\${clickScale})\`;
        } else {
          cursor.style.opacity = '0';
        }

        // AI Card & streaming text 4.85s -> 6.8s
        if (t >= 4.85) {
          const cp = easeOut((t - 4.85) / 0.35);
          aiCard.style.opacity = cp.toFixed(3);
          aiCard.style.transform = \`translateY(\${lerp(12, 0, cp).toFixed(1)}px)\`;
          const charRatio = clamp01((t - 5.0) / 1.55);
          const chars = Math.floor(aiText.length * charRatio);
          aiStream.textContent = aiText.slice(0, chars) + (charRatio < 1 ? '▍' : '');
        } else {
          aiCard.style.opacity = '0';
          aiStream.textContent = '';
        }

        // Split-screen glide to Obsidian (Act 3: 7.0s -> 10.0s)
        const splitP = easeInOut((t - 7.0) / 0.75);
        const bw = lerp(1228, 638, splitP);
        browser.style.width = bw.toFixed(1) + 'px';
        sidebar.style.width = lerp(356, 232, splitP).toFixed(1) + 'px';
        const eqK = document.querySelector('.v-eq .katex');
        if (eqK) eqK.style.transform = \`scale(\${lerp(1, 0.56, splitP).toFixed(3)})\`;
        obsidian.style.transform = \`translateX(\${lerp(620, 0, splitP).toFixed(1)}px)\`;
        obsidian.style.opacity = clamp01(splitP * 1.4).toFixed(3);

        if (t < 7.0) {
          stepNum.textContent = '01';
          stepLabel.textContent = isZh ? '真实 arXiv 论文划词 · 本地 AI 实时对照旧笔记' : 'Highlight arXiv paper · Local AI compares your vault';
        } else {
          stepNum.textContent = '02';
          stepLabel.textContent = isZh ? '右侧 Obsidian 实时增量落盘 · 绝不产生重复文件' : 'Live incremental Markdown sync to Obsidian · Zero duplicates';
        }

        // Draw tether when AI card is visible
        if (t >= 5.05) {
          window.__drawTether('#v-hl', '#v-ai-card', '#v-tether', '#be3c0c');
        } else {
          tetherSvg.innerHTML = '';
        }

        // Obsidian new block slide-in 7.75s -> 8.5s
        const obP = easeOut((t - 7.75) / 0.6);
        obBlock.style.opacity = obP.toFixed(3);
        obBlock.style.transform = \`translateY(\${lerp(16, 0, obP).toFixed(1)}px)\`;

        // Synced toast 8.4s -> 10.0s
        const tp = easeOut((t - 8.4) / 0.45);
        obToast.style.opacity = tp.toFixed(3);
        obToast.style.transform = \`translateY(\${lerp(12, 0, tp).toFixed(1)}px)\`;
      };
    `,
  });
}

function buildCwsDemo35sHtml() {
  const grpoEq = String.raw`\mathcal{J}_{\text{GRPO}}(\theta) = \mathbb{E}\!\left[\frac{1}{G}\sum_{i=1}^{G} \min\!\left(r_i(\theta) A_i,\;\operatorname{clip}(r_i(\theta), 1-\varepsilon, 1+\varepsilon) A_i\right) - \beta\,\mathbb{D}_{\text{KL}}(\pi_\theta \,\|\, \pi_{\text{ref}})\right]`;
  const cardEq = String.raw`A_i = \frac{r_i - \bar{r}}{\sigma_r}`;

  const extraCss = `
    .cws-stage {
      width: 1280px; height: 720px; position: relative; overflow: hidden;
      background: #141413; color: #fff; font-family: var(--font-sans);
    }
    .cws-scene {
      position: absolute; inset: 0; opacity: 0; pointer-events: none;
    }
    .cws-hook {
      background:
        radial-gradient(circle at 78% 18%, rgba(255, 114, 56, .24), transparent 48%),
        #141413;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; text-align: center;
      padding: 48px 80px;
    }
    .cws-hook-h1 { font-size: 54px; font-weight: 820; letter-spacing: -0.032em; line-height: 1.14; }
    .cws-hook-h1 .em { color: #ff7238; display: block; margin-top: 6px; }
    .cws-hook-sub { font-size: 20px; color: #c4c4d0; max-width: 780px; line-height: 1.5; }
    .cws-pills { display: flex; gap: 12px; margin-top: 8px; }
    .cws-pill {
      padding: 8px 16px; border-radius: 999px; font-size: 14px; font-weight: 640;
      background: rgba(255, 255, 255, .07); border: 1px solid rgba(255, 255, 255, .16); color: #f4f4f6;
    }
    .cws-pill.hi { background: rgba(255, 114, 56, .18); border-color: rgba(255, 114, 56, .46); color: #ff9a70; }

    /* Shared light editorial shell for scenes 1-5 */
    .cws-light {
      background:
        radial-gradient(ellipse 65% 42% at 86% 0%, rgba(190, 60, 12, .10), transparent 60%),
        linear-gradient(180deg, #f8f7f3 0%, #edebe3 100%);
      padding: 18px 28px 22px; display: flex; flex-direction: column; gap: 12px; color: var(--ink);
    }
    .cws-cap-row { display: flex; align-items: center; justify-content: space-between; }
    .cws-cap {
      display: inline-flex; align-items: center; gap: 10px;
      padding: 7px 15px; border-radius: 999px; background: #141413; color: #fff;
      font-size: 14px; font-weight: 680; box-shadow: 0 8px 20px rgba(20,20,19,.18);
    }
    .cws-cap .idx { color: #ff7238; font-family: var(--font-mono); }

    .cws-sweep {
      background: linear-gradient(90deg, rgba(255, 214, 10, .48) var(--p, 0%), transparent var(--p, 0%));
      border-radius: 2px;
    }
    .cws-sweep-g {
      background: linear-gradient(90deg, rgba(52, 199, 89, .38) var(--p, 0%), transparent var(--p, 0%));
      border-radius: 2px;
    }
    .cws-prog { position: absolute; left: 0; bottom: 0; height: 4px; background: #ff7238; z-index: 60; width: 0%; }
    .cws-cur { position: absolute; z-index: 55; width: 22px; height: 22px; opacity: 0; filter: drop-shadow(0 3px 5px rgba(0,0,0,.35)); }
  `;

  return wrapDoc({
    title: 'ContextFlow 35s Chrome Web Store Demo (EN)',
    baseUrl: '__BASE_URL__',
    extraCss,
    body: `
      <div class="cws-stage">
        <!-- SCENE 0 (0-4s): Kinetic Hook -->
        <div class="cws-scene cws-hook" id="s0">
          ${cfAppIconTile(76)}
          <h1 class="cws-hook-h1">
            <span>Stop hoarding unread clips.</span>
            <span class="em">Highlight straight into Obsidian.</span>
          </h1>
          <p class="cws-hook-sub">Zero-DOM 4-color highlights · KaTeX margin notes · Local AI with your own vault · Incremental Markdown sync</p>
          <div class="cws-pills">
            <span class="cws-pill hi">MIT Open Source</span>
            <span class="cws-pill">Zero Cloud Account</span>
            <span class="cws-pill">Chrome &amp; Edge</span>
          </div>
        </div>

        <!-- SCENE 1 (4-11s): arXiv Paper + 4-Color Highlights + KaTeX Note + Tether -->
        <div class="cws-scene cws-light" id="s1">
          <div class="cws-cap-row">
            <div class="cws-cap"><span class="idx">01 / 05</span><span>Real arXiv Papers · Zero-DOM Highlights &amp; KaTeX Margin Notes</span></div>
            <div class="brand-pill" style="padding:5px 11px;font-size:12.5px;">${cfMarkSvg({ size: 17 })}<span>Context<span class="flow">Flow</span></span></div>
          </div>
          <div class="browser-win">
            <div class="browser-chrome" style="height:36px;">
              <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
              <div class="addr-bar"><span class="lock">🔒</span><span>arxiv.org/html/2402.03300v3#S4.SS1</span></div>
              <div class="chrome-ext-btn">${cfMarkSvg({ size: 13 })}<span>ContextFlow</span><span class="dot-live"></span></div>
            </div>
            <div style="flex:1;display:flex;min-height:0;position:relative;">
              <div style="flex:1;padding:18px 30px;font-family:'New York',Georgia,serif;overflow:hidden;">
                <div style="font:600 10px/1 var(--font-mono);color:#8c2121;margin-bottom:5px;">ARXIV:2402.03300 · DEEPSEEKMATH</div>
                <div style="font-size:21px;font-weight:700;margin-bottom:8px;">4.1 Group Relative Policy Optimization (GRPO)</div>
                <p style="font-size:13.5px;line-height:1.68;margin-bottom:10px;color:#222;">
                  To eliminate PPO's memory-heavy critic network, GRPO <span class="cws-sweep" id="s1-hl1">foregoes the critic model and estimates the baseline from group scores instead</span>, substantially reducing training resources.
                </p>
                <div style="padding:9px 12px;border-radius:8px;background:#faf9f6;border:1px solid #eae8e0;margin:9px 0 11px;"><span data-math="${grpoEq}"></span></div>
                <p style="font-size:13.5px;line-height:1.68;color:#222;">
                  <span class="cws-sweep-g" id="s1-hl2">Normalizing rewards within the sampled group aligns naturally with comparative reward models</span> and cuts RL training memory overhead by ~50%.
                </p>
              </div>
              <aside class="cf-sidebar" style="width:366px;">
                <div class="cf-sb-head" style="height:40px;">
                  <div class="cf-sb-brand" style="font-size:12.5px;">${cfMarkSvg({ size: 17 })}<span>Notes · 2</span></div>
                  <span class="sync-badge"><span class="dot"></span>KaTeX Ready</span>
                </div>
                <div class="cf-sb-body">
                  <div class="cf-card active" id="s1-card1" style="opacity:0;transform:translateY(10px);">
                    <div class="cf-card-meta"><span style="color:var(--accent);font-weight:660;">● MARGIN NOTE</span><span>Jump ↗</span></div>
                    <div class="cf-card-quote">foregoes the critic model and estimates the baseline from group scores</div>
                    <div class="cf-card-note" id="s1-typed"></div>
                    <div id="s1-math-chip" style="opacity:0;padding:5px 8px;border-radius:6px;background:#faf9f6;border:1px solid #eceae2;font-size:11.5px;">
                      Advantage: <span data-math="${cardEq}"></span>
                    </div>
                    <div id="s1-fig" style="opacity:0;">${grpoMiniDiagramSvg('en')}</div>
                  </div>
                </div>
              </aside>
              <svg class="tether-overlay" id="s1-svg"></svg>
            </div>
          </div>
        </div>

        <!-- SCENE 2 (11-18s): Local AI Compare with My Notes -->
        <div class="cws-scene cws-light" id="s2">
          <div class="cws-cap-row">
            <div class="cws-cap"><span class="idx">02 / 05</span><span>Ask Local AI Against Your Own Vault — With [[Wikilinks]]</span></div>
            <div class="brand-pill" style="padding:5px 11px;font-size:12.5px;">${cfMarkSvg({ size: 17 })}<span>Context<span class="flow">Flow</span></span></div>
          </div>
          <div class="browser-win">
            <div class="browser-chrome" style="height:36px;">
              <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
              <div class="addr-bar"><span class="lock">🔒</span><span>anthropic.com/engineering/building-effective-agents</span></div>
              <div class="chrome-ext-btn">${cfMarkSvg({ size: 13 })}<span>ContextFlow</span><span class="dot-live"></span></div>
            </div>
            <div style="flex:1;display:flex;position:relative;background:#fbfaf7;padding:24px 36px;">
              <div style="max-width:520px;font-family:'New York',Georgia,serif;">
                <div style="font:700 11px/1 var(--font-sans);letter-spacing:.08em;color:#5b5952;margin-bottom:10px;">ANTHROPIC · ENGINEERING</div>
                <div style="font-size:26px;font-weight:700;margin-bottom:12px;">Building effective agents</div>
                <p style="font-size:14.2px;line-height:1.72;color:#262523;margin-bottom:12px;">
                  Over the past year, we've worked with dozens of teams building LLM agents. <mark class="hl-explain">Consistently, the most successful implementations weren't using complex frameworks. Instead, they were building with simple, composable patterns.</mark>
                </p>
                <p style="font-size:14.2px;line-height:1.72;color:#262523;">
                  Workflows orchestrate LLMs through predefined code paths; agents dynamically direct their own tool usage.
                </p>
              </div>
              <div id="s2-pop" style="position:absolute;right:40px;top:24px;width:580px;background:#fff;border:1px solid #dcdad0;border-radius:14px;box-shadow:0 24px 56px -14px rgba(20,20,19,.28);overflow:hidden;opacity:0;transform:translateY(14px);">
                <div style="padding:11px 16px;background:#faf9f6;border-bottom:1px solid var(--line-soft);display:flex;align-items:center;justify-content:space-between;">
                  <span style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;">${cfMarkSvg({ size: 17 })}<span>Local AI · Compare with My Notes</span></span>
                  <span class="sync-badge"><span class="dot"></span>2 Vault Notes Matched</span>
                </div>
                <div style="padding:14px 16px;display:flex;flex-direction:column;gap:10px;font-size:12.6px;line-height:1.6;">
                  <div style="padding:8px 10px;border-radius:9px;background:#faf9f6;border:1px solid #eceae2;">
                    <strong style="color:#1c6b42;">● Reinforces</strong> <span class="wikilink">[[Agent Architecture Notes]]</span>:
                    <span id="s2-txt1"></span>
                  </div>
                  <div id="s2-b2" style="padding:8px 10px;border-radius:9px;background:#faf9f6;border:1px solid #eceae2;opacity:0;">
                    <strong style="color:#b45309;">▲ Tension with</strong> <span class="wikilink">[[Tool Orchestration Tradeoffs]]</span>:
                    <span id="s2-txt2"></span>
                  </div>
                  <div id="s2-user" style="padding:9px 12px;border-radius:9px;background:#fef9ed;border:1px solid #ebd7a7;opacity:0;transform:translateY(8px);">
                    <div style="font-size:11px;font-weight:700;color:#92400e;margin-bottom:3px;">✎ My follow-up judgment</div>
                    <div style="font-size:12.4px;color:#2b261c;font-weight:520;">Default to Routing + validation loops; reserve state machines for human approval gates.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- SCENE 3 (18-24.5s): Live Split-Screen Sync to Obsidian -->
        <div class="cws-scene cws-light" id="s3">
          <div class="cws-cap-row">
            <div class="cws-cap"><span class="idx">03 / 05</span><span>Live Single-File Incremental Sync to Obsidian &amp; SiYuan</span></div>
            <div class="brand-pill" style="padding:5px 11px;font-size:12.5px;">${cfMarkSvg({ size: 17 })}<span>Context<span class="flow">Flow</span></span></div>
          </div>
          <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:18px;min-height:0;position:relative;">
            <div class="browser-win">
              <div class="browser-chrome" style="height:36px;">
                <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
                <div class="addr-bar" style="max-width:390px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><span class="lock">🔒</span><span>lilianweng.github.io/posts/2023-06-23-agent</span></div>
              </div>
              <div style="flex:1;padding:18px 22px;font-family:'New York',Georgia,serif;overflow:hidden;">
                <div style="font-size:19px;font-weight:700;margin-bottom:8px;">LLM Powered Autonomous Agents</div>
                <p style="font-size:13px;line-height:1.68;margin-bottom:10px;color:#222;"><mark class="hl-yellow noted">Chain of thought transforms big tasks into multiple manageable subgoals.</mark></p>
                <p style="font-size:13px;line-height:1.68;margin-bottom:10px;color:#222;"><mark class="hl-green noted">Long-term memory provides the capability to retain and recall infinite information.</mark></p>
                <p style="font-size:13px;line-height:1.68;color:#222;"><mark class="hl-blue">Combining episodic reading traces with structured summaries prevents context dilution.</mark></p>
              </div>
            </div>
            <div style="background:#1b1b1f;border-radius:14px;border:1px solid #32323c;color:#e4e4ec;display:flex;flex-direction:column;overflow:hidden;position:relative;box-shadow:0 24px 54px rgba(10,10,14,.38);">
              <div style="height:36px;padding:0 12px;background:#141418;border-bottom:1px solid #282830;display:flex;align-items:center;gap:10px;">
                <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
                <span style="padding:4px 10px;border-radius:6px;background:#23232a;font:550 11px/1 var(--font-mono);color:#e6e6f0;">◆ LLM-Powered-Agents.md</span>
                <span style="margin-left:auto;font:500 10.5px/1 var(--font-mono);color:#8c8ca0;">Obsidian · MyVault</span>
              </div>
              <div style="padding:16px 20px;font-family:var(--font-mono);font-size:11.5px;line-height:1.6;display:flex;flex-direction:column;gap:9px;">
                <div style="padding:8px 10px;border-radius:8px;background:#141418;border:1px solid #282832;font-size:10.6px;color:#9c9cae;">
                  <div>---</div>
                  <div><span style="color:#a882ff;">title:</span> "LLM Powered Autonomous Agents"</div>
                  <div><span style="color:#a882ff;">tags:</span> <span style="color:#4ade80;">[reading, ai-agents, memory]</span></div>
                  <div>---</div>
                </div>
                <div id="s3-item1" style="padding:7px 10px;border-radius:8px;opacity:0;transform:translateY(10px);">
                  <div style="border-left:2.5px solid #f5b942;padding-left:9px;color:#b8b8c8;font-family:var(--font-sans);">&gt; Chain of thought transforms big tasks into manageable subgoals.</div>
                  <div style="font-family:var(--font-sans);margin-top:3px;color:#f4f4f6;">- Every subgoal needs an observable check boundary.</div>
                </div>
                <div id="s3-item2" style="padding:9px 10px;border-radius:8px;background:rgba(74,222,128,.10);border:1px solid rgba(74,222,128,.40);opacity:0;transform:translateY(12px);">
                  <div style="font:650 10px/1 var(--font-mono);color:#4ade80;margin-bottom:4px;">+ INCREMENTAL APPEND · ZERO DUPLICATES</div>
                  <div style="border-left:2.5px solid #60a5fa;padding-left:9px;color:#c2c2d0;font-family:var(--font-sans);">&gt; Combining episodic reading traces with structured summaries prevents context dilution.</div>
                  <div style="font-family:var(--font-sans);margin-top:3px;color:#ffffff;">- Matches <span style="color:#b99cff;">[[Agent Architecture Notes]]</span> memory compression rule.</div>
                </div>
              </div>
              <div id="s3-toast" style="position:absolute;right:14px;bottom:14px;padding:7px 14px;border-radius:10px;background:#0d2619;border:1px solid #266b47;color:#4ade80;font-size:12.5px;font-weight:680;display:flex;align-items:center;gap:7px;opacity:0;transform:translateY(10px);">
                <span style="width:8px;height:8px;border-radius:50%;background:#4ade80;display:block;"></span>
                <span>Synced to Obsidian / SiYuan</span>
              </div>
            </div>
          </div>
        </div>

        <!-- SCENE 4 (24.5-29.5s): Focus Mode HoverPeek + Live Color Swap + Quote Card -->
        <div class="cws-scene cws-light" id="s4">
          <div class="cws-cap-row">
            <div class="cws-cap"><span class="idx">04 / 05</span><span>Sidebar Collapsed · HoverPeek Recolor &amp; 2× HiDPI Quote Card</span></div>
            <div class="brand-pill" style="padding:5px 11px;font-size:12.5px;">${cfMarkSvg({ size: 17 })}<span>Context<span class="flow">Flow</span></span></div>
          </div>
          <div class="browser-win">
            <div class="browser-chrome" style="height:36px;">
              <div class="traffic"><i class="r"></i><i class="y"></i><i class="g"></i></div>
              <div class="addr-bar"><span class="lock">🔒</span><span>paulgraham.com/read.html</span></div>
            </div>
            <div style="flex:1;position:relative;background:#fbfaf7;padding:30px 54px;font-family:'New York',Georgia,serif;">
              <div style="max-width:580px;">
                <div style="font:600 11px/1 var(--font-mono);color:var(--accent);margin-bottom:8px;">PAUL GRAHAM · ESSAY</div>
                <div style="font-size:28px;font-weight:700;margin-bottom:14px;">The Need to Read</div>
                <p style="font-size:15.5px;line-height:1.8;color:#222;">
                  <span id="s4-hl" style="background:rgba(255,214,10,.46);padding:2px 0;border-radius:3px;">A good writer will almost always discover new things in the process of writing—reading quietly reshapes how you think.</span>
                </p>
              </div>
              <div id="s4-peek" style="position:absolute;left:80px;bottom:64px;width:348px;padding:12px 14px;border-radius:13px;background:rgba(255,255,255,.95);border:1px solid var(--line);box-shadow:0 18px 40px -10px rgba(20,20,19,.24);font-family:var(--font-sans);opacity:0;transform:translateY(10px);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span style="font:650 11px/1 var(--font-mono);color:var(--quote);">● MARGIN NOTE · HOVER PEEK</span>
                  <div style="display:flex;gap:6px;">
                    <span id="s4-sw-y" style="width:15px;height:15px;border-radius:50%;background:#facc15;box-shadow:0 0 0 2px #fff,0 0 0 3.5px #141413;"></span>
                    <span id="s4-sw-g" style="width:15px;height:15px;border-radius:50%;background:#4ade80;"></span>
                    <span id="s4-sw-b" style="width:15px;height:15px;border-radius:50%;background:#60a5fa;"></span>
                    <span style="width:15px;height:15px;border-radius:50%;background:#f472b6;"></span>
                  </div>
                </div>
                <div style="font-size:12.5px;color:var(--ink-soft);margin-bottom:8px;">Capturing reactions right beside the passage turns passive reading into durable judgment.</div>
                <div style="display:flex;gap:6px;padding-top:7px;border-top:1px solid var(--line-soft);font-size:11.5px;font-weight:600;color:var(--ink-soft);">
                  <span>✎ Note</span><span>✦ Explain</span><span style="color:var(--accent);background:var(--accent-wash);padding:2px 8px;border-radius:6px;">❝ Share Card</span>
                </div>
              </div>
              <div id="s4-card" style="position:absolute;right:54px;top:36px;width:438px;border-radius:14px;padding:34px 30px 24px;background:radial-gradient(circle at 88% 12%,rgba(255,114,56,.22),transparent 52%),#131315;border:1px solid #2b2b34;color:#f7f7f5;box-shadow:0 28px 60px rgba(10,10,14,.46);opacity:0;transform:translateX(32px) scale(.96);">
                <div style="position:absolute;left:30px;top:0;width:36px;height:4px;border-radius:0 0 3px 3px;background:#ff7238;"></div>
                <div id="s4-card-bar" style="padding-left:15px;border-left:3.5px solid #f5b942;font:600 18.5px/1.55 var(--font-serif);">A good writer will almost always discover new things in the process of writing—reading reshapes how you think.</div>
                <div style="height:1px;background:#2a2a33;margin:16px 0 12px;"></div>
                <div style="font-size:13px;color:#d4d4dc;font-family:var(--font-sans);line-height:1.56;">Capturing reactions right beside the passage turns passive reading into durable personal judgment.</div>
                <div style="margin-top:16px;padding-top:12px;border-top:1px solid #2a2a33;display:flex;justify-content:space-between;align-items:center;font-family:var(--font-sans);font-size:11.5px;color:#9d9da8;">
                  <span style="display:flex;align-items:center;gap:6px;">${cfMarkSvg({ size: 16, dark: true })}<span>ContextFlow · paulgraham.com</span></span>
                  <span style="font-family:var(--font-mono);color:#ff9a70;">2× PNG</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- SCENE 5 (29.5-35s): Offline Library + Final CTA -->
        <div class="cws-scene cws-hook" id="s5">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;width:960px;margin-bottom:14px;" id="s5-cards">
            <div style="padding:18px 20px;border-radius:14px;background:#1d1d22;border:1px solid #30303a;text-align:left;">
              <div style="font:650 12px/1 var(--font-mono);color:#ff7238;margin-bottom:7px;">OFFLINE LIBRARY</div>
              <div style="font-size:19px;font-weight:740;margin-bottom:5px;">Full-Text Search</div>
              <div style="font-size:13px;color:#a8a8b6;line-height:1.5;">Search across every annotated arXiv paper, essay &amp; doc instantly offline.</div>
            </div>
            <div style="padding:18px 20px;border-radius:14px;background:#1d1d22;border:1px solid #30303a;text-align:left;">
              <div style="font:650 12px/1 var(--font-mono);color:#4ade80;margin-bottom:7px;">ZERO ACCOUNT</div>
              <div style="font-size:19px;font-weight:740;margin-bottom:5px;">100% Local-First</div>
              <div style="font-size:13px;color:#a8a8b6;line-height:1.5;">No sign-up, no ads, no cloud lock-in. Export 32 MB JSON backups anytime.</div>
            </div>
            <div style="padding:18px 20px;border-radius:14px;background:#1d1d22;border:1px solid #30303a;text-align:left;">
              <div style="font:650 12px/1 var(--font-mono);color:#a882ff;margin-bottom:7px;">MIT LICENSE</div>
              <div style="font-size:19px;font-weight:740;margin-bottom:5px;">Open Source &amp; Free</div>
              <div style="font-size:13px;color:#a8a8b6;line-height:1.5;">Works with Obsidian, SiYuan, Markdown &amp; your own local AI models.</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:16px;">
            ${cfAppIconTile(62)}
            <div style="text-align:left;">
              <div style="font-size:36px;font-weight:820;letter-spacing:-0.03em;line-height:1.15;">Context<span style="color:#ff7238;">Flow</span></div>
              <div style="font-size:18px;color:#d4d4de;margin-top:3px;">Highlight the web straight into Obsidian — Free on Chrome &amp; Edge</div>
            </div>
          </div>
        </div>

        <svg class="cws-cur" id="cws-cur" viewBox="0 0 24 24" fill="none">
          <path d="M4 2.5L19.5 12.2L12.2 13.7L9.2 20.5L4 2.5Z" fill="#141413" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
        </svg>
        <div class="cws-prog" id="cws-prog"></div>
      </div>
    `,
    extraScript: `
      const clamp01 = (v) => Math.max(0, Math.min(1, v));
      const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
      const lerp = (a, b, t) => a + (b - a) * t;
      const s1Full = 'GRPO replaces the critic with group-normalized advantage — cutting ~50% RLVR training VRAM.';
      const s2T1 = ' Matches your takeaway that heavy orchestration wrappers obscure prompt debugging.';
      const s2T2 = ' Your earlier note favored state machines; tight tool loops win in ~80% of tasks.';

      window.__setTime = (t) => {
        document.getElementById('cws-prog').style.width = (clamp01(t / 35.0) * 100).toFixed(2) + '%';
        const scenes = [
          { id: 's0', a: 0, b: 4.0 },
          { id: 's1', a: 4.0, b: 11.0 },
          { id: 's2', a: 11.0, b: 18.0 },
          { id: 's3', a: 18.0, b: 24.5 },
          { id: 's4', a: 24.5, b: 29.5 },
          { id: 's5', a: 29.5, b: 35.1 },
        ];
        for (const s of scenes) {
          const el = document.getElementById(s.id);
          let op = 0;
          if (t >= s.a && t < s.b) {
            op = Math.min(easeOut((t - s.a) / 0.35), s.id === 's5' ? 1 : easeOut((s.b - t) / 0.3));
          }
          el.style.opacity = op.toFixed(3);
        }

        const cur = document.getElementById('cws-cur');
        cur.style.opacity = '0';

        // Scene 1: 4.0 - 11.0s
        if (t >= 4.0 && t < 11.0) {
          const lt = t - 4.0;
          const p1 = easeOut((lt - 0.5) / 1.1);
          document.getElementById('s1-hl1').style.setProperty('--p', (p1 * 100).toFixed(1) + '%');
          const p2 = easeOut((lt - 2.0) / 1.0);
          document.getElementById('s1-hl2').style.setProperty('--p', (p2 * 100).toFixed(1) + '%');
          const c1 = document.getElementById('s1-card1');
          const cp = easeOut((lt - 1.5) / 0.45);
          c1.style.opacity = cp.toFixed(3);
          c1.style.transform = \`translateY(\${lerp(12, 0, cp).toFixed(1)}px)\`;
          const tr = clamp01((lt - 2.2) / 2.2);
          document.getElementById('s1-typed').textContent = s1Full.slice(0, Math.floor(s1Full.length * tr)) + (tr > 0 && tr < 1 ? '▍' : '');
          document.getElementById('s1-math-chip').style.opacity = easeOut((lt - 4.3) / 0.45).toFixed(3);
          document.getElementById('s1-fig').style.opacity = easeOut((lt - 4.8) / 0.5).toFixed(3);
          if (lt >= 1.8) window.__drawTether('#s1-hl1', '#s1-card1', '#s1-svg', '#be3c0c');
          else document.getElementById('s1-svg').innerHTML = '';
          if (lt >= 0.4 && lt < 2.2) {
            cur.style.opacity = '1';
            cur.style.left = lerp(240, 640, p1).toFixed(1) + 'px';
            cur.style.top = '232px';
          }
        }

        // Scene 2: 11.0 - 18.0s
        if (t >= 11.0 && t < 18.0) {
          const lt = t - 11.0;
          const pop = document.getElementById('s2-pop');
          const pp = easeOut((lt - 0.5) / 0.5);
          pop.style.opacity = pp.toFixed(3);
          pop.style.transform = \`translateY(\${lerp(16, 0, pp).toFixed(1)}px)\`;
          const r1 = clamp01((lt - 1.1) / 1.6);
          document.getElementById('s2-txt1').textContent = s2T1.slice(0, Math.floor(s2T1.length * r1));
          const b2 = document.getElementById('s2-b2');
          b2.style.opacity = easeOut((lt - 2.7) / 0.4).toFixed(3);
          const r2 = clamp01((lt - 2.9) / 1.6);
          document.getElementById('s2-txt2').textContent = s2T2.slice(0, Math.floor(s2T2.length * r2));
          const u = document.getElementById('s2-user');
          const up = easeOut((lt - 4.7) / 0.5);
          u.style.opacity = up.toFixed(3);
          u.style.transform = \`translateY(\${lerp(10, 0, up).toFixed(1)}px)\`;
        }

        // Scene 3: 18.0 - 24.5s
        if (t >= 18.0 && t < 24.5) {
          const lt = t - 18.0;
          const i1 = document.getElementById('s3-item1');
          const p1 = easeOut((lt - 0.6) / 0.5);
          i1.style.opacity = p1.toFixed(3);
          i1.style.transform = \`translateY(\${lerp(12, 0, p1).toFixed(1)}px)\`;
          const i2 = document.getElementById('s3-item2');
          const p2 = easeOut((lt - 2.1) / 0.65);
          i2.style.opacity = p2.toFixed(3);
          i2.style.transform = \`translateY(\${lerp(14, 0, p2).toFixed(1)}px)\`;
          const toast = document.getElementById('s3-toast');
          const pt = easeOut((lt - 3.3) / 0.5);
          toast.style.opacity = pt.toFixed(3);
          toast.style.transform = \`translateY(\${lerp(12, 0, pt).toFixed(1)}px)\`;
        }

        // Scene 4: 24.5 - 29.5s
        if (t >= 24.5 && t < 29.5) {
          const lt = t - 24.5;
          const pk = document.getElementById('s4-peek');
          const pp = easeOut((lt - 0.4) / 0.45);
          pk.style.opacity = pp.toFixed(3);
          pk.style.transform = \`translateY(\${lerp(12, 0, pp).toFixed(1)}px)\`;
          // Live swatch color switch at lt=1.6s (yellow -> green)
          const swapped = lt >= 1.6;
          document.getElementById('s4-hl').style.background = swapped ? 'rgba(52,199,89,.38)' : 'rgba(255,214,10,.46)';
          document.getElementById('s4-sw-y').style.boxShadow = swapped ? 'none' : '0 0 0 2px #fff, 0 0 0 3.5px #141413';
          document.getElementById('s4-sw-g').style.boxShadow = swapped ? '0 0 0 2px #fff, 0 0 0 3.5px #141413' : 'none';
          document.getElementById('s4-card-bar').style.borderLeftColor = swapped ? '#4ade80' : '#f5b942';
          const card = document.getElementById('s4-card');
          const cp = easeOut((lt - 2.2) / 0.6);
          card.style.opacity = cp.toFixed(3);
          card.style.transform = \`translateX(\${lerp(32, 0, cp).toFixed(1)}px) scale(\${lerp(.96, 1, cp).toFixed(3)})\`;
        }
      };
    `,
  });
}

// ---------------------------------------------------------------------------
// PNG Rendering & Video Encoding Drivers
// ---------------------------------------------------------------------------

async function renderPng(browser, serverCtx, { outPath, width, height, html, label }) {
  const finalHtml = html.replaceAll('__BASE_URL__', serverCtx.baseUrl);
  assertCleanHtml(label, finalHtml);
  serverCtx.setHtml(finalHtml);

  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  try {
    await page.goto(`${serverCtx.baseUrl}/scene`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      if (window.__renderMath) window.__renderMath();
      await document.fonts.ready;
      // Re-run tether after KaTeX fonts settle
      if (document.querySelector('#tether-src') && document.querySelector('#tether-dst')) {
        window.__drawTether('#tether-src', '#tether-dst', '#tether-svg', '#be3c0c');
      }
      if (document.querySelector('#mq-src') && document.querySelector('#mq-dst')) {
        window.__drawTether('#mq-src', '#mq-dst', '#mq-svg', '#be3c0c');
      }
    });
    const katexErrors = await page.locator('.katex-error').count();
    assert.equal(katexErrors, 0, `[QA] KaTeX error found in ${label}`);

    const absOut = join(ROOT, outPath);
    mkdirSync(dirname(absOut), { recursive: true });
    await page.screenshot({ path: absOut, type: 'png', animations: 'disabled' });

    const png = readFileSync(absOut);
    const pw = png.readUInt32BE(16);
    const ph = png.readUInt32BE(20);
    assert.equal(pw, width, `[QA] Width mismatch for ${outPath}: got ${pw}, expected ${width}`);
    assert.equal(ph, height, `[QA] Height mismatch for ${outPath}: got ${ph}, expected ${height}`);
    console.log(`  [PNG] ${outPath} (${pw}x${ph}, ${(png.length / 1024).toFixed(1)} KB)`);
  } finally {
    await page.close();
  }
}

async function renderVideo(browser, serverCtx, { outPath, width, height, fps, durationSec, html, label, maxBytes = 0, crf = 24 }) {
  const finalHtml = html.replaceAll('__BASE_URL__', serverCtx.baseUrl);
  assertCleanHtml(label, finalHtml);
  serverCtx.setHtml(finalHtml);

  const absOut = join(ROOT, outPath);
  mkdirSync(dirname(absOut), { recursive: true });
  const totalFrames = Math.round(fps * durationSec);

  const encode = async (currentCrf) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const cdp = await page.context().newCDPSession(page);
    try {
      await page.goto(`${serverCtx.baseUrl}/scene`, { waitUntil: 'networkidle' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        if (window.__renderMath) window.__renderMath();
        await document.fonts.ready;
      });

      const ffArgs = [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(fps),
        '-i', '-',
        '-an',
        '-c:v', 'libx264',
        '-preset', 'slow',
        '-crf', String(currentCrf),
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        absOut,
      ];
      const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
      let ffErr = '';
      ff.stderr.on('data', (chunk) => { ffErr += chunk.toString(); });
      const ffDone = new Promise((res, rej) => {
        ff.on('error', rej);
        ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}: ${ffErr.slice(-400)}`))));
      });

      for (let i = 0; i < totalFrames; i++) {
        const t = i / fps;
        await page.evaluate((sec) => window.__setTime(sec), t);
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const buf = Buffer.from(data, 'base64');
        if (!ff.stdin.write(buf)) {
          await new Promise((res) => ff.stdin.once('drain', res));
        }
      }
      ff.stdin.end();
      await ffDone;
    } finally {
      await page.close();
    }
    return statSync(absOut).size;
  };

  let currentCrf = crf;
  let size = await encode(currentCrf);
  while (maxBytes > 0 && size > maxBytes && currentCrf < 32) {
    currentCrf += 3;
    console.log(`  [VID] ${outPath} was ${(size / 1024).toFixed(0)} KB > ${(maxBytes / 1024).toFixed(0)} KB, retrying crf=${currentCrf}...`);
    size = await encode(currentCrf);
  }
  if (maxBytes > 0) {
    assert.ok(size <= maxBytes, `[QA] ${outPath} exceeds limit: ${size} > ${maxBytes}`);
  }
  console.log(`  [MP4] ${outPath} (${width}x${height}, ${durationSec}s @ ${fps}fps, crf=${currentCrf}, ${(size / 1024).toFixed(1)} KB)`);
}

// ---------------------------------------------------------------------------
// Main Execution
// ---------------------------------------------------------------------------

async function main() {
  const { chromium } = findPlaywright();
  const executablePath = findChrome();
  const katexDist = findKatexDist();
  const serverCtx = await startAssetServer(katexDist);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--disable-gpu-sandbox', '--font-render-hinting=none'],
  });

  try {
    if (RUN_IMAGES) {
      console.log('Rendering 16 static PNG assets...');
      const imageSpecs = [
        // ZH Store Screenshots (1280x800)
        { outPath: 'store/media/01-spatial-reading.png', width: 1280, height: 800, html: buildShot01('zh'), label: 'zh/01' },
        { outPath: 'store/media/02-chat2agent.png', width: 1280, height: 800, html: buildShot02('zh'), label: 'zh/02' },
        { outPath: 'store/media/03-desktop-companion.png', width: 1280, height: 800, html: buildShot03('zh'), label: 'zh/03' },
        { outPath: 'store/media/04-seamless-obsidian-sync.png', width: 1280, height: 800, html: buildShot04('zh'), label: 'zh/04' },
        { outPath: 'store/media/05-reading-library-privacy.png', width: 1280, height: 800, html: buildShot05('zh'), label: 'zh/05' },
        // ZH Promo Tiles
        { outPath: 'store/media/promo-small-440x280.png', width: 440, height: 280, html: buildSmallPromo('zh'), label: 'zh/promo-small' },
        { outPath: 'store/media/promo-marquee-1400x560.png', width: 1400, height: 560, html: buildMarqueePromo('zh'), label: 'zh/promo-marquee' },
        // EN Store Screenshots (1280x800)
        { outPath: 'store/media/en/01-spatial-reading.png', width: 1280, height: 800, html: buildShot01('en'), label: 'en/01' },
        { outPath: 'store/media/en/02-chat2agent.png', width: 1280, height: 800, html: buildShot02('en'), label: 'en/02' },
        { outPath: 'store/media/en/03-desktop-companion.png', width: 1280, height: 800, html: buildShot03('en'), label: 'en/03' },
        { outPath: 'store/media/en/04-seamless-obsidian-sync.png', width: 1280, height: 800, html: buildShot04('en'), label: 'en/04' },
        { outPath: 'store/media/en/05-reading-library-privacy.png', width: 1280, height: 800, html: buildShot05('en'), label: 'en/05' },
        // EN Promo Tiles
        { outPath: 'store/media/en/promo-small-440x280.png', width: 440, height: 280, html: buildSmallPromo('en'), label: 'en/promo-small' },
        { outPath: 'store/media/en/promo-marquee-1400x560.png', width: 1400, height: 560, html: buildMarqueePromo('en'), label: 'en/promo-marquee' },
        // README / Website Product Shots
        { outPath: 'assets/readme/inline-annotation.png', width: 1440, height: 920, html: buildShot01('zh', { fullBleed: true }), label: 'readme/inline' },
        { outPath: 'assets/readme/reading-library.png', width: 1440, height: 900, html: buildShot05('zh', { fullBleed: true }), label: 'readme/library' },
      ];
      for (const spec of imageSpecs) {
        await renderPng(browser, serverCtx, spec);
      }
    }

    if (RUN_VIDEOS) {
      console.log('Rendering 3 H.264 promo videos...');
      await renderVideo(browser, serverCtx, {
        outPath: 'assets/promo/hero-loop.mp4',
        width: 1280, height: 720, fps: 24, durationSec: 10,
        html: buildHeroLoopHtml('zh'), label: 'video/hero-loop-zh',
        maxBytes: Math.floor(1.45 * 1024 * 1024), crf: 23,
      });
      await renderVideo(browser, serverCtx, {
        outPath: 'assets/promo/hero-loop-en.mp4',
        width: 1280, height: 720, fps: 24, durationSec: 10,
        html: buildHeroLoopHtml('en'), label: 'video/hero-loop-en',
        maxBytes: Math.floor(1.45 * 1024 * 1024), crf: 23,
      });
      await renderVideo(browser, serverCtx, {
        outPath: 'assets/promo/cws-demo-35s-en.mp4',
        width: 1280, height: 720, fps: 24, durationSec: 35,
        html: buildCwsDemo35sHtml(), label: 'video/cws-demo-35s-en',
        crf: 23,
      });
    }
  } finally {
    await browser.close();
    serverCtx.server.close();
  }
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
