// ContextFlow's archival alabaster / obsidian / signal-orange visual system.
// Shared by injected Shadow UI and generated static styles. Brand is not status:
// green means success, red means error; neither is a navigation/CTA colour.
export const FONTS = Object.freeze({
  sans: '-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
  serif: 'Georgia,"New York","Songti SC","Noto Serif CJK SC",serif',
  mono: 'ui-monospace,"SF Mono",SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace',
});
export const RADII = Object.freeze({ control: '8px', card: '12px', panel: '16px' });
export const MOTION = Object.freeze({
  spring: 'cubic-bezier(.3,1.38,.48,1)',
  'ease-out': 'cubic-bezier(.16,1,.3,1)',
  'press-ease': 'cubic-bezier(.2,.8,.2,1)',
  'return-ease': 'cubic-bezier(.2,.9,.34,1.16)',
});
const common = {
  ...Object.fromEntries(Object.entries(FONTS).map(([key, value]) => [`font-${key}`, value])),
  ...Object.fromEntries(Object.entries(RADII).map(([key, value]) => [`radius-${key}`, value])),
  ...Object.fromEntries(Object.entries(MOTION).map(([key, value]) => [`motion-${key}`, value])),
  'inverse-paper': '#0c0c0e', 'inverse-surface': '#151518', 'inverse-ink': '#f4f4f6',
  'inverse-muted': '#9d9da8', 'inverse-line': '#27272e', 'inverse-accent': '#ff7238',
};
export const LIGHT = Object.freeze({
  ...common,
  paper: '#f7f7f5', 'paper-raised': '#ffffff',
  sunk: '#f0f0ec', 'sunk-hover': '#e7e6e1',
  line: '#e2e1da', 'line-soft': '#ecebe5', 'line-strong': '#c8c6bc',
  ink: '#141413', 'ink-soft': '#3d3c39', quote: '#5e5d57', placeholder: '#686761',
  accent: '#be3c0c', 'accent-hover': '#9c2f08', 'on-accent': '#ffffff',
  'accent-soft': 'rgba(190,60,12,.14)', 'accent-wash': 'rgba(190,60,12,.075)',
  blue: '#2f65a8', 'blue-soft': 'rgba(47,101,168,.11)',
  ok: '#1c6b42', 'ok-soft': '#ecf7f1', 'ok-line': '#bce0cb',
  bad: '#b42318', 'bad-soft': '#fef3f2', 'bad-line': '#f5c2be',
  warning: '#854d0e', 'warning-soft': '#fef9e7', 'warning-line': '#ecd58a',
  'focus-line': '#be3c0c', 'focus-ring': 'rgba(190,60,12,.16)', hover: 'rgba(20,20,19,.05)',
  specular: 'rgba(255,255,255,.92)', glass: 'rgba(247,247,245,.82)', 'glass-raised': 'rgba(255,255,255,.86)',
  'grid-line': 'rgba(20,20,19,.045)',
  'shadow-float': '0 0 0 1px rgba(20,20,19,.05),0 14px 38px -12px rgba(20,20,19,.20),0 4px 12px -4px rgba(20,20,19,.08)',
  'shadow-panel': '-1px 0 0 rgba(20,20,19,.06),-20px 0 54px -24px rgba(20,20,19,.24)',
  'shadow-control': '0 1px 2px rgba(20,20,19,.06),0 8px 20px -10px rgba(20,20,19,.18)',
  scroll: '#cfcec6', 'scroll-hover': '#aeada4', grain: 'rgba(20,20,19,.028)',
});
export const DARK = Object.freeze({
  ...common,
  paper: '#0c0c0e', 'paper-raised': '#151518',
  sunk: '#08080a', 'sunk-hover': '#1e1e23',
  line: '#27272e', 'line-soft': '#1e1e24', 'line-strong': '#3d3d47',
  ink: '#f4f4f6', 'ink-soft': '#d4d4dc', quote: '#9d9da8', placeholder: '#8b8b97',
  accent: '#ff7238', 'accent-hover': '#ff8b5c', 'on-accent': '#0c0c0e',
  'accent-soft': 'rgba(255,114,56,.20)', 'accent-wash': 'rgba(255,114,56,.10)',
  blue: '#7cb3f4', 'blue-soft': 'rgba(124,179,244,.14)',
  ok: '#4ade80', 'ok-soft': '#0d2418', 'ok-line': '#1f5136',
  bad: '#f87171', 'bad-soft': '#2c1215', 'bad-line': '#63262c',
  warning: '#fbbf24', 'warning-soft': '#281f0b', 'warning-line': '#5c4518',
  'focus-line': '#ff7238', 'focus-ring': 'rgba(255,114,56,.24)', hover: 'rgba(255,255,255,.06)',
  specular: 'rgba(255,255,255,.08)', glass: 'rgba(12,12,14,.80)', 'glass-raised': 'rgba(21,21,24,.84)',
  'grid-line': 'rgba(255,255,255,.038)',
  'shadow-float': '0 0 0 1px rgba(255,255,255,.07),0 22px 54px -14px rgba(0,0,0,.72)',
  'shadow-panel': '-1px 0 0 rgba(255,255,255,.06),-24px 0 56px -18px rgba(0,0,0,.72)',
  'shadow-control': '0 1px 2px rgba(0,0,0,.45),0 10px 26px -10px rgba(0,0,0,.62)',
  scroll: '#34343d', 'scroll-hover': '#4b4b57', grain: 'rgba(255,255,255,.03)',
});
const HIGH_CONTRAST = {
  light: { quote: '#494842', placeholder: '#55544e', line: '#b2b0a5' },
  dark: { quote: '#c8c8d2', placeholder: '#b4b4c0', line: '#4e4e5a' },
};
export function declarations(tokens) {
  return Object.entries(tokens).map(([key, value]) => `--cf-${key}:${value};`).join('');
}
// A surface makes its tone policy explicit. The website stays light;
// desktop and options follow the OS; injected UI sets data-theme from the page canvas.
export function themeCSS(selector, { systemDark = false } = {}) {
  const dark = selector === ':host' ? ':host([data-theme=dark])' : `${selector}[data-theme=dark]`;
  const auto = selector === ':host' ? ':host(:not([data-theme=light]))' : `${selector}:not([data-theme=light])`;
  return `${selector}{color-scheme:light;${declarations(LIGHT)}}\n` +
    `${dark}{color-scheme:dark;${declarations(DARK)}}\n` +
    (systemDark ? `@media(prefers-color-scheme:dark){${auto}{color-scheme:dark;${declarations(DARK)}}}\n` : '') +
    `@media(prefers-contrast:more){${selector}{${declarations(HIGH_CONTRAST.light)}}${dark}{${declarations(HIGH_CONTRAST.dark)}}}\n` +
    (systemDark ? `@media(prefers-color-scheme:dark) and (prefers-contrast:more){${auto}{${declarations(HIGH_CONTRAST.dark)}}}\n` : '');
}
export function rootThemeCSS(options) { return themeCSS(':root', options); }
