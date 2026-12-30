import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertExtensionText } from '../tools/extension-text.mjs';

const collectFiles = (base, rel = '', out = []) => {
  const dir = rel ? join(base, rel) : base;
  for (const name of readdirSync(dir)) {
    const child = rel ? `${rel}/${name}` : name;
    const entry = lstatSync(join(dir, name));
    if (entry.isDirectory()) collectFiles(base, child, out);
    else out.push(child);
  }
  return out.sort();
};

const extractSectionSummary = (source, heading) => {
  const sections = source.replace(/\r\n?/g, '\n').split(`## ${heading}\n\n`);
  assert.equal(sections.length, 2, `商店资料必须有且仅有一个「${heading}」段落`);
  const summary = sections[1].split('\n')[0];
  assert.ok(summary.trim(), `商店${heading}不可为空`);
  return summary;
};
const extractListingSummary = (source) => extractSectionSummary(source, '简介');

const directory = mkdtempSync(join(tmpdir(), 'contextflow-store-test-'));
const output = join(directory, 'extension');
const sentinel = 'cf-test-token-publisher-secret-must-never-ship';
try {
  writeFileSync(join(directory, 'config.json'), JSON.stringify({ token: sentinel }));
  execFileSync(process.execPath, ['tools/build.mjs', '--ext', '--store'], {
    env: { ...process.env, CONTEXTFLOW_DIR: directory, CONTEXTFLOW_EXT_DIR: output }, stdio: 'pipe',
  });
  const files = collectFiles(output);
  for (const file of files) assert.ok(!readFileSync(join(output, file)).includes(sentinel), `${file} 泄露发布者 token`);
  for (const file of files.filter(name => /\.(?:js|json|html|css)$/.test(name))) {
    assertExtensionText(readFileSync(join(output, file)), file);
  }
  const manifest = JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8'));
  assert.equal(manifest.default_locale, 'en', '商店包必须声明 default_locale 为 en');
  assert.equal(manifest.name, '__MSG_extName__');
  assert.equal(manifest.description, '__MSG_extDescription__');
  assert.equal(manifest.action.default_title, '__MSG_actionTitle__');
  assert.ok(files.includes('_locales/en/messages.json'), '缺少英文 locale 消息表');
  assert.ok(files.includes('_locales/zh_CN/messages.json'), '缺少简体中文 locale 消息表');
  const enMessages = JSON.parse(readFileSync(join(output, '_locales/en/messages.json'), 'utf8'));
  const zhMessages = JSON.parse(readFileSync(join(output, '_locales/zh_CN/messages.json'), 'utf8'));
  const { JSDOM }=await import('jsdom');
  const policy=new JSDOM(readFileSync(join(output,'privacy.html'),'utf8')).window.document;
  const sourcePolicy=new JSDOM(readFileSync('store/privacy.html','utf8')).window.document;
  assert.equal(policy.body.textContent,sourcePolicy.body.textContent,'扩展与官网隐私正文必须完全一致');
  assert.ok(files.includes(policy.querySelector('link[rel=icon]').getAttribute('href')),'扩展隐私图标必须随包提供');
  const listing=readFileSync('store/LISTING.zh-CN.md','utf8');
  const enListing=readFileSync('store/LISTING.en.md','utf8');
  const release=JSON.parse(readFileSync('product/release.json','utf8'));
  const listingName=extractSectionSummary(listing,'名称');
  const enListingName=extractSectionSummary(enListing,'Name');
  const listingSummary=extractListingSummary(listing);
  const enListingSummary=extractSectionSummary(enListing,'Summary');
  assert.equal(listingName,zhMessages.extName.message,'中文商店名称与 _locales/zh_CN 一致');
  assert.equal(enListingName,enMessages.extName.message,'英文商店名称与 _locales/en 一致');
  assert.equal(listingSummary,zhMessages.extDescription.message,'中文商店简介与 _locales/zh_CN 一致');
  assert.equal(enListingSummary,enMessages.extDescription.message,'英文商店简介与 _locales/en 一致');
  const CWS_METADATA_BANNED_BRANDS = /Obsidian|SiYuan|思源|Claude|Codex|Ollama|LM Studio|Antigravity|DeepSeek|OpenCode|Kimi|ZCode|ChatGPT|Gemini|Readwise|Glasp|Hypothes\.is|Omnivore|Notion|Roam|Logseq|Web Clipper|五彩|简悦/i;
  const CWS_LISTING_BANNED_TERMS = /Claude Code|\bClaude\b|Codex|Antigravity|DeepSeek|OpenCode|Kimi|ZCode|Ollama|LM Studio|ChatGPT|Gemini|Readwise|Glasp|Hypothes\.is|Omnivore|Web Clipper|五彩|简悦|Chat2HTML|Chat2Agent/i;
  for (const [locale, messages] of [['en', enMessages], ['zh_CN', zhMessages]]) {
    const extName = messages.extName.message;
    const extDescription = messages.extDescription.message;
    assert.ok(extName.length <= 75, `${locale} extName 超过 75 字符上限 (${extName.length} > 75)`);
    assert.ok(extDescription.length <= 132, `${locale} extDescription 超过 132 字符上限 (${extDescription.length} > 132)`);
    assert.doesNotMatch(extName, CWS_METADATA_BANNED_BRANDS, `${locale} extName 不得包含第三方品牌名（Yellow Argon 合规）`);
    assert.doesNotMatch(extDescription, CWS_METADATA_BANNED_BRANDS, `${locale} extDescription 不得包含第三方品牌名（Yellow Argon 合规）`);
  }
  assert.doesNotMatch(enListing, CWS_LISTING_BANNED_TERMS, 'store/LISTING.en.md 不得包含第三方 AI 品牌列表、竞品名或已淘汰术语');
  assert.doesNotMatch(listing, CWS_LISTING_BANNED_TERMS, 'store/LISTING.zh-CN.md 不得包含第三方 AI 品牌列表、竞品名或已淘汰术语');
  for(const newline of ['\n','\r\n']) {
    assert.equal(extractListingSummary(listing.replace(/\r\n?/g,'\n').replace(/\n/g,newline)),zhMessages.extDescription.message,'LF / CRLF 商店简介均须与 _locales/zh_CN 一致');
    assert.equal(extractSectionSummary(enListing.replace(/\r\n?/g,'\n').replace(/\n/g,newline),'Summary'),enMessages.extDescription.message,'LF / CRLF 英文商店简介均须与 _locales/en 一致');
    assert.throws(()=>extractListingSummary('## 其他\n\n内容'.replace(/\n/g,newline)),/必须有且仅有一个/);
    assert.throws(()=>extractListingSummary('## 简介\n\n重复\n\n## 简介\n\n重复'.replace(/\n/g,newline)),/必须有且仅有一个/);
    assert.throws(()=>extractListingSummary('## 简介\n\n\n\n## 其他'.replace(/\n/g,newline)),/商店简介不可为空/);
    assert.throws(()=>assert.equal(extractListingSummary('## 简介\n\n错误的简介\n\n## 其他'.replace(/\n/g,newline)),zhMessages.extDescription.message),assert.AssertionError,'换行兼容不可掩盖简介与 locale 的真实差异');
  }
  assert.equal(manifest.version,release.candidateVersion,'打包候选版本必须与中央发布状态一致');
  assert.ok(release.publishedExtension.version,'中央发布状态保留真实公开版本，不靠营销正文判定商店审核结果');
  assert.ok(listing.includes(`当前源码版本 **${release.candidateVersion}**`),'商店源稿必须区分当前源码与历史实际送审内容');
  assert.match(policy.body.textContent,/设置与帮助.*浏览器授权/,'隐私撤销指引必须可在真实桌面界面找到');
  policy.defaultView?.close();sourcePolicy.defaultView?.close();
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(
    manifest.permissions,
    ['storage', 'alarms', 'activeTab', 'scripting', 'offscreen', 'declarativeNetRequestWithHostAccess'],
    '默认仅申请存储、定时检查、当前标签页按需注入、离屏工作页与受控回环头改写权限，不含 nativeMessaging',
  );
  assert.ok(!manifest.permissions.includes('nativeMessaging'), 'nativeMessaging 必须移入 optional_permissions');
  assert.deepEqual(manifest.optional_permissions, ['nativeMessaging'], '桌面端本地桥接权限必须按需动态申请');
  assert.equal(manifest.key, undefined);
  assert.deepEqual(manifest.host_permissions, ['http://127.0.0.1/*', 'https://pengheliu.github.io/ContextFlow/*']);
  assert.deepEqual(
    manifest.optional_host_permissions,
    [
      'http://localhost/*',
      'https://api.deepseek.com/*',
      'https://api.openai.com/*',
      'https://api.anthropic.com/*',
      'https://generativelanguage.googleapis.com/*',
      'https://openrouter.ai/*',
      'https://api.siliconflow.cn/*',
      'https://dashscope.aliyuncs.com/*',
      'https://api.moonshot.cn/*',
      'https://open.bigmodel.cn/*',
      'https://*/*',
    ],
    '外部模型 API 与 localhost 域名通过 optional_host_permissions 按需申请，且不重复包含静态 127.0.0.1 回环',
  );
  for (const host of ['https://api.deepseek.com/*', 'https://api.openai.com/*', 'https://api.anthropic.com/*']) {
    assert.ok(manifest.optional_host_permissions.includes(host), `optional_host_permissions 缺少 ${host}`);
  }
  assert.ok(!manifest.optional_host_permissions.includes('http://127.0.0.1/*'), '本机 Ollama/回环已由 host_permissions 覆盖，无需进 optional_host_permissions');
  assert.equal(manifest.options_ui.page, 'options.html');
  for (const file of ['options.html', 'options.js', 'options.css', 'offscreen.js', 'offscreen.html', 'reauth.js', 'reauth.html', 'privacy.html']) {
    assert.ok(files.includes(file), `商店构建缺少 ${file}`);
    assertExtensionText(readFileSync(join(output, file)), file);
  }
  for (const script of ['options.js', 'offscreen.js', 'reauth.js']) {
    assert.ok(!readFileSync(join(output, script), 'utf8').includes('__CONTEXTFLOW_TOKEN__'), `${script} 存在未替换的 token 占位符`);
  }
  const icon = readFileSync(join(output, manifest.icons[128]));
  assert.equal(icon.readUInt32BE(16), 128);
  assert.equal(icon.readUInt32BE(20), 128);
  const app = readFileSync(join(output, 'app.js'), 'utf8');
  assert.ok(app.includes('Third-party Markdown and math libraries'));
  assert.ok(app.includes('Khan Academy and other contributors'));
  assert.ok(app.indexOf('setBrowserStorage({') < app.indexOf('migrateLegacyKeys()'));
  assert.ok(app.includes('cf-offline'));
  assert.ok(app.includes('createContentStartup') && app.includes('startup-error'),'content startup failure has a bounded recovery path');
  const worker = readFileSync(join(output, 'sw.js'), 'utf8');
  assert.ok(worker.includes('TRUSTED_CONTEXTS'));
  assert.ok(worker.includes('PAIRING_REQUIRED'));
  console.log('商店构建：凭证隔离、manifest、设置页、图标及私有存储初始化顺序通过');
} finally {
  rmSync(directory, { recursive: true, force: true });
}
