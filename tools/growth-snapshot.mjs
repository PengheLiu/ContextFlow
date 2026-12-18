#!/usr/bin/env node
/**
 * ContextFlow Growth Telemetry Snapshot CLI
 *
 * Collects live public & authenticated GitHub metrics plus Chrome Web Store
 * storefront metrics, prints a terminal scoreboard with deltas against the
 * previous recorded day, and optionally persists to docs/growth/metrics-log.json.
 *
 * Usage:
 *   node tools/growth-snapshot.mjs              # dry-run scoreboard
 *   node tools/growth-snapshot.mjs --write      # update docs/growth/metrics-log.json
 *   node tools/growth-snapshot.mjs --weekly     # print Markdown Monday review draft
 *   node tools/growth-snapshot.mjs --weekly --offline  # render from latest logged snapshot
 *   node tools/growth-snapshot.mjs --json       # print snapshot JSON to stdout
 *   node tools/growth-snapshot.mjs --file PATH  # custom metrics log path
 */

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const REPO = 'PengheLiu/ContextFlow';
export const CHROME_EXTENSION_ID = 'aemncphfnlpbhlddifhohpgegejjejfm';
export const CWS_URL = `https://chromewebstore.google.com/detail/contextflow/${CHROME_EXTENSION_ID}?hl=en`;
export const CHROME_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DEFAULT_LOG_PATH = resolve(ROOT, 'docs/growth/metrics-log.json');

const LOCAL_HOME_PATH_RE = new RegExp(`(?:/${'Users'}/|/home/|[A-Za-z]:\\\\${'Users'}\\\\)[^\\s'"\`]+`, 'g');
const TEST_TOKEN_RE = new RegExp(`(?:cf-test-${'token'}-[A-Za-z0-9._-]*|__CONTEXTFLOW_${'TOKEN'}__)`, 'g');

/** Strip local home paths and token-like patterns so logs never leak secrets. */
export function sanitizeMessage(input) {
  return String(input ?? '')
    .replace(LOCAL_HOME_PATH_RE, '<local-path>')
    .replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]+\b/g, '<redacted-token>')
    .replace(/\bgithub_pat_[A-Za-z0-9_]+\b/g, '<redacted-token>')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer <redacted>')
    .replace(TEST_TOKEN_RE, '<redacted>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

function decodeHtmlEntities(text) {
  return String(text ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html) {
  return decodeHtmlEntities(String(html ?? '').replace(/<[^>]+>/g, ' '))
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseCompactNumber(raw) {
  if (raw == null) return null;
  const cleaned = String(raw)
    .replace(/,/g, '')
    .replace(/\+/g, '')
    .trim();
  const match = /^(\d+(?:\.\d+)?)\s*([KkMm])?$/.exec(cleaned);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  const suffix = (match[2] || '').toUpperCase();
  if (suffix === 'K') return Math.round(base * 1_000);
  if (suffix === 'M') return Math.round(base * 1_000_000);
  return Math.round(base);
}

export function parseChromeWebStoreHtml(html) {
  const source = String(html ?? '');
  const bodyIdx = source.indexOf('<body');
  const body = bodyIdx >= 0 ? source.slice(bodyIdx) : source;
  const noSvg = body
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '');

  // Users count: hero stat block "<span ...>3</span><span ...>users</span>"
  let usersDisplay = null;
  let users = null;
  const usersHtmlMatch = />([^<>]{1,24})<\/span>\s*<span[^>]*>\s*users?\s*<\/span>/i.exec(noSvg);
  if (usersHtmlMatch) {
    usersDisplay = decodeHtmlEntities(usersHtmlMatch[1]).trim();
    users = parseCompactNumber(usersDisplay);
  } else {
    const visibleLines = noSvg.replace(/<[^>]+>/g, '\n').replace(/\n+/g, '\n');
    const fallbackUsers = /(?:^|\n)\s*([\d,.]+\s*[KkMm]?\+?)\s*\n\s*users?\s*(?:\n|$)/i.exec(visibleLines);
    if (fallbackUsers) {
      usersDisplay = fallbackUsers[1].trim();
      users = parseCompactNumber(usersDisplay);
    }
  }

  // Rating & rating count from the item's own Reviews heading ("0 out of 5" / "4.8 out of 5")
  let rating = null;
  let ratingCount = null;
  const ratingHeadingMatch = />(\d+(?:\.\d+)?)\s+out of 5</i.exec(noSvg);
  if (ratingHeadingMatch) {
    const parsedRating = Number(ratingHeadingMatch[1]);
    if (Number.isFinite(parsedRating)) rating = parsedRating;
    const afterHeading = noSvg.slice(ratingHeadingMatch.index, ratingHeadingMatch.index + 800);
    if (/>\s*No ratings\s*</i.test(afterHeading)) {
      ratingCount = 0;
    } else {
      const countMatch = />\s*([\d,.]+\s*[KkMm]?)\s+ratings?\s*</i.exec(afterHeading);
      if (countMatch) ratingCount = parseCompactNumber(countMatch[1]);
    }
  }

  // Fallback rating count from hero bar immediately preceding users badge
  if (ratingCount === null && usersHtmlMatch) {
    const heroWindow = noSvg.slice(Math.max(0, usersHtmlMatch.index - 500), usersHtmlMatch.index);
    const heroRatings = />\s*([\d,.]+\s*[KkMm]?)\s+ratings?\s*</i.exec(heroWindow);
    if (heroRatings) ratingCount = parseCompactNumber(heroRatings[1]);
  }

  const extractDetail = (label) => {
    const re = new RegExp(`>${label}<\\/div>\\s*<div[^>]*>([^<]+)<\\/div>`, 'i');
    const m = re.exec(noSvg);
    return m ? decodeHtmlEntities(m[1]).trim() : null;
  };

  const version = extractDetail('Version');
  const updated = extractDetail('Updated');
  const size = extractDetail('Size');

  // Languages: either single language div or rich tooltip listing all languages
  let languages = [];
  const langMatch = />Languages<\/div>\s*<div[^>]*>([\s\S]*?)<\/li>/i.exec(noSvg);
  if (langMatch) {
    const langBlock = langMatch[1];
    const tooltipIdx = langBlock.indexOf('role="tooltip"');
    const rawText = tooltipIdx >= 0
      ? stripTags(langBlock.slice(tooltipIdx))
      : stripTags(langBlock);
    if (rawText) {
      languages = rawText
        .split(/\s*,\s*/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  return {
    available: users !== null || version !== null,
    users,
    usersDisplay,
    version,
    rating,
    ratingCount,
    updated,
    size,
    languages,
  };
}

export async function fetchChromeWebStore(fetchImpl = fetch, url = CWS_URL) {
  try {
    const res = await fetchImpl(url, {
      headers: {
        'User-Agent': CHROME_USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      return {
        available: false,
        reason: `HTTP ${res.status}`,
        users: null,
        usersDisplay: null,
        version: null,
        rating: null,
        ratingCount: null,
        updated: null,
        size: null,
        languages: [],
      };
    }
    const html = await res.text();
    const parsed = parseChromeWebStoreHtml(html);
    if (!parsed.available) {
      return { ...parsed, reason: 'unexpected-html-layout' };
    }
    return parsed;
  } catch (err) {
    return {
      available: false,
      reason: sanitizeMessage(err?.message || 'fetch-failed'),
      users: null,
      usersDisplay: null,
      version: null,
      rating: null,
      ratingCount: null,
      updated: null,
      size: null,
      languages: [],
    };
  }
}

async function ghApiJson(endpoint) {
  const { stdout } = await execFileAsync('gh', ['api', endpoint], {
    encoding: 'utf8',
    timeout: 15_000,
    maxBuffer: 4 * 1024 * 1024,
  });
  return JSON.parse(stdout);
}

async function publicGithubJson(endpoint, fetchImpl = fetch) {
  const res = await fetchImpl(`https://api.github.com/${endpoint}`, {
    headers: {
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'ContextFlow-Growth-Snapshot',
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
  return res.json();
}

async function fetchGithubEndpoint(endpoint, { requireAuth = false, fetchImpl = fetch } = {}) {
  try {
    return { ok: true, source: 'gh', data: await ghApiJson(endpoint) };
  } catch (ghErr) {
    const stderr = String(ghErr?.stderr || ghErr?.message || '');
    const isPermissionError = /\b403\b|Must have push access|Resource not accessible|authentication/i.test(stderr);
    if (requireAuth) {
      return {
        ok: false,
        source: 'gh',
        reason: isPermissionError ? 'requires-push-access' : sanitizeMessage(stderr || 'gh-api-failed'),
      };
    }
    try {
      const data = await publicGithubJson(endpoint, fetchImpl);
      return { ok: true, source: 'public-api', data };
    } catch (apiErr) {
      return {
        ok: false,
        source: 'public-api',
        reason: sanitizeMessage(apiErr?.message || stderr || 'github-api-failed'),
      };
    }
  }
}

export async function fetchGithubStats(fetchImpl = fetch) {
  const res = await fetchGithubEndpoint(`repos/${REPO}`, { fetchImpl });
  if (!res.ok) {
    return {
      available: false,
      reason: res.reason,
      stars: null,
      forks: null,
      openIssues: null,
      watchers: null,
      topicsCount: null,
      topics: [],
    };
  }
  const d = res.data || {};
  const topics = Array.isArray(d.topics) ? [...d.topics].sort() : [];
  return {
    available: true,
    source: res.source,
    stars: Number(d.stargazers_count ?? 0),
    forks: Number(d.forks_count ?? 0),
    openIssues: Number(d.open_issues_count ?? 0),
    watchers: Number(d.subscribers_count ?? 0),
    topicsCount: topics.length,
    topics,
  };
}

export async function fetchGithubTraffic() {
  const [viewsRes, clonesRes, refRes] = await Promise.all([
    fetchGithubEndpoint(`repos/${REPO}/traffic/views`, { requireAuth: true }),
    fetchGithubEndpoint(`repos/${REPO}/traffic/clones`, { requireAuth: true }),
    fetchGithubEndpoint(`repos/${REPO}/traffic/popular/referrers`, { requireAuth: true }),
  ]);

  if (!viewsRes.ok && !clonesRes.ok && !refRes.ok) {
    return {
      available: false,
      reason: viewsRes.reason || clonesRes.reason || refRes.reason || 'requires-push-access',
      views: null,
      clones: null,
      referrers: [],
    };
  }

  return {
    available: true,
    views: viewsRes.ok
      ? { count: Number(viewsRes.data?.count ?? 0), uniques: Number(viewsRes.data?.uniques ?? 0) }
      : null,
    clones: clonesRes.ok
      ? { count: Number(clonesRes.data?.count ?? 0), uniques: Number(clonesRes.data?.uniques ?? 0) }
      : null,
    referrers: refRes.ok && Array.isArray(refRes.data)
      ? refRes.data.map((r) => ({
          referrer: String(r.referrer ?? ''),
          count: Number(r.count ?? 0),
          uniques: Number(r.uniques ?? 0),
        }))
      : [],
  };
}

export async function fetchGithubReleases(fetchImpl = fetch) {
  const res = await fetchGithubEndpoint(`repos/${REPO}/releases?per_page=3`, { fetchImpl });
  if (!res.ok || !Array.isArray(res.data)) {
    return {
      available: false,
      reason: res.reason || 'releases-unavailable',
      latestTag: null,
      latest3TotalDownloads: null,
      latest3BinaryDownloads: null,
      items: [],
    };
  }

  const items = res.data.slice(0, 3).map((rel, index) => {
    const assets = Array.isArray(rel.assets) ? rel.assets : [];
    let totalDownloads = 0;
    let binaryDownloads = 0;
    const assetMap = {};
    for (const asset of assets) {
      const name = String(asset.name ?? '');
      const count = Number(asset.download_count ?? 0);
      totalDownloads += count;
      if (!name.endsWith('.sha256')) binaryDownloads += count;
      if (index === 0) assetMap[name] = count;
    }
    const entry = {
      tag: String(rel.tag_name ?? ''),
      publishedAt: rel.published_at ?? null,
      totalDownloads,
      binaryDownloads,
    };
    if (index === 0) entry.assets = assetMap;
    return entry;
  });

  return {
    available: true,
    latestTag: items[0]?.tag ?? null,
    latest3TotalDownloads: items.reduce((sum, item) => sum + item.totalDownloads, 0),
    latest3BinaryDownloads: items.reduce((sum, item) => sum + item.binaryDownloads, 0),
    items,
  };
}

export async function collectSnapshot({ now = new Date(), fetchImpl = fetch } = {}) {
  const capturedAt = now.toISOString();
  const date = capturedAt.slice(0, 10);
  const [chromeWebStore, github, traffic14d, releases] = await Promise.all([
    fetchChromeWebStore(fetchImpl),
    fetchGithubStats(fetchImpl),
    fetchGithubTraffic(),
    fetchGithubReleases(fetchImpl),
  ]);

  return {
    date,
    capturedAt,
    chromeWebStore,
    github,
    traffic14d,
    releases,
  };
}

export function readMetricsLog(logPath = DEFAULT_LOG_PATH) {
  if (!existsSync(logPath)) {
    return {
      schemaVersion: 1,
      project: 'ContextFlow',
      repository: REPO,
      chromeExtensionId: CHROME_EXTENSION_ID,
      snapshots: [],
    };
  }
  const parsed = JSON.parse(readFileSync(logPath, 'utf8'));
  return {
    schemaVersion: parsed.schemaVersion ?? 1,
    project: parsed.project ?? 'ContextFlow',
    repository: parsed.repository ?? REPO,
    chromeExtensionId: parsed.chromeExtensionId ?? CHROME_EXTENSION_ID,
    snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
  };
}

export function findPreviousSnapshot(log, currentDate) {
  const earlier = (log?.snapshots || [])
    .filter((entry) => entry?.date && entry.date < currentDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  return earlier.length > 0 ? earlier[earlier.length - 1] : null;
}

/** Pick the prior snapshot closest to N days ago (default 7d) for WoW comparison. */
export function findWeeklyComparisonSnapshot(log, currentDate, windowDays = 7) {
  const earlier = (log?.snapshots || [])
    .filter((entry) => entry?.date && entry.date < currentDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (earlier.length === 0) return null;
  const currentMs = Date.parse(`${currentDate}T00:00:00Z`);
  if (!Number.isFinite(currentMs)) return earlier[earlier.length - 1];
  const targetMs = currentMs - windowDays * 24 * 60 * 60 * 1000;
  let best = earlier[0];
  let bestDiff = Math.abs(Date.parse(`${best.date}T00:00:00Z`) - targetMs);
  for (const entry of earlier.slice(1)) {
    const diff = Math.abs(Date.parse(`${entry.date}T00:00:00Z`) - targetMs);
    if (diff <= bestDiff) {
      best = entry;
      bestDiff = diff;
    }
  }
  return best;
}

export function mergeSnapshot(log, snapshot) {
  const rest = (log?.snapshots || []).filter((entry) => entry?.date !== snapshot.date);
  const snapshots = [...rest, snapshot].sort((a, b) => a.date.localeCompare(b.date));
  return {
    schemaVersion: 1,
    project: 'ContextFlow',
    repository: REPO,
    chromeExtensionId: CHROME_EXTENSION_ID,
    snapshots,
  };
}

export function writeMetricsLog(logPath, log) {
  mkdirSync(dirname(logPath), { recursive: true });
  writeFileSync(logPath, `${JSON.stringify(log, null, 2)}\n`, 'utf8');
}

export function formatDelta(current, previous) {
  if (typeof current !== 'number' || !Number.isFinite(current)) return 'n/a';
  if (typeof previous !== 'number' || !Number.isFinite(previous)) return 'baseline';
  const diff = current - previous;
  if (diff === 0) return '0';
  const formatted = Number.isInteger(diff) ? String(diff) : diff.toFixed(1);
  return diff > 0 ? `+${formatted}` : formatted;
}

function padRow(label, value, delta) {
  const col1 = label.padEnd(28);
  const col2 = String(value).padEnd(22);
  return `  ${col1} ${col2} (${delta})`;
}

export function formatScoreboard(snapshot, previous = null) {
  const lines = [];
  const compareLabel = previous ? `vs ${previous.date}` : 'Day-0 Baseline';
  const divider = '='.repeat(68);
  const subDivider = '-'.repeat(68);

  lines.push(divider);
  lines.push(`  ContextFlow Growth Scoreboard | ${snapshot.date} (${compareLabel})`);
  lines.push(divider);

  // 1. Chrome Web Store
  const cws = snapshot.chromeWebStore || {};
  const prevCws = previous?.chromeWebStore || {};
  lines.push('[Chrome Web Store] ' + CHROME_EXTENSION_ID);
  if (!cws.available) {
    lines.push(`  unavailable (${cws.reason || 'unknown'})`);
  } else {
    lines.push(padRow('Active Users', cws.usersDisplay ?? cws.users ?? 'n/a', formatDelta(cws.users, prevCws.users)));
    const ratingVal = cws.ratingCount > 0 ? `${cws.rating} / 5` : '0 / 5 (no ratings)';
    lines.push(padRow('Rating', ratingVal, formatDelta(cws.rating, prevCws.rating)));
    lines.push(padRow('Ratings Count', cws.ratingCount ?? 'n/a', formatDelta(cws.ratingCount, prevCws.ratingCount)));
    lines.push(`  ${'Store Version'.padEnd(28)} ${String(cws.version ?? 'n/a').padEnd(22)} (updated ${cws.updated ?? 'n/a'})`);
    const langs = Array.isArray(cws.languages) && cws.languages.length > 0 ? cws.languages.join(', ') : 'n/a';
    lines.push(`  ${'Languages'.padEnd(28)} ${langs}`);
  }

  lines.push(subDivider);

  // 2. GitHub Repo
  const gh = snapshot.github || {};
  const prevGh = previous?.github || {};
  lines.push('[GitHub Repository] ' + REPO);
  if (!gh.available) {
    lines.push(`  unavailable (${gh.reason || 'unknown'})`);
  } else {
    lines.push(padRow('Stars', gh.stars, formatDelta(gh.stars, prevGh.stars)));
    lines.push(padRow('Forks', gh.forks, formatDelta(gh.forks, prevGh.forks)));
    lines.push(padRow('Open Issues', gh.openIssues, formatDelta(gh.openIssues, prevGh.openIssues)));
    lines.push(padRow('Topics', gh.topicsCount, formatDelta(gh.topicsCount, prevGh.topicsCount)));
  }

  lines.push(subDivider);

  // 3. GitHub Traffic (14d)
  const tr = snapshot.traffic14d || {};
  const prevTr = previous?.traffic14d || {};
  lines.push('[GitHub Traffic — 14-Day Rolling Window]');
  if (!tr.available) {
    lines.push(`  unavailable (${tr.reason || 'requires-push-access'})`);
  } else {
    if (tr.views) {
      lines.push(padRow('Views (Total / Unique)', `${tr.views.count} / ${tr.views.uniques}`, formatDelta(tr.views.uniques, prevTr.views?.uniques) + ' uniq'));
    }
    if (tr.clones) {
      lines.push(padRow('Clones (Total / Unique)', `${tr.clones.count} / ${tr.clones.uniques}`, formatDelta(tr.clones.uniques, prevTr.clones?.uniques) + ' uniq'));
    }
    if (Array.isArray(tr.referrers) && tr.referrers.length > 0) {
      const topRefs = tr.referrers
        .slice(0, 5)
        .map((r) => `${r.referrer}(${r.uniques}/${r.count})`)
        .join(', ');
      lines.push(`  ${'Top Referrers'.padEnd(28)} ${topRefs}`);
    } else {
      lines.push(`  ${'Top Referrers'.padEnd(28)} (none yet)`);
    }
  }

  lines.push(subDivider);

  // 4. GitHub Releases (Latest 3)
  const rel = snapshot.releases || {};
  const prevRel = previous?.releases || {};
  lines.push('[GitHub Releases — Latest 3]');
  if (!rel.available) {
    lines.push(`  unavailable (${rel.reason || 'unknown'})`);
  } else {
    lines.push(
      padRow(
        'Top-3 All-Asset Downloads',
        rel.latest3TotalDownloads,
        formatDelta(rel.latest3TotalDownloads, prevRel.latest3TotalDownloads),
      ),
    );
    lines.push(
      padRow(
        'Top-3 Binary/ZIP Downloads',
        rel.latest3BinaryDownloads,
        formatDelta(rel.latest3BinaryDownloads, prevRel.latest3BinaryDownloads),
      ),
    );
    for (const item of rel.items || []) {
      const prevItem = (prevRel.items || []).find((p) => p.tag === item.tag);
      lines.push(
        padRow(
          `Release ${item.tag}`,
          `${item.binaryDownloads} pkg / ${item.totalDownloads} all`,
          formatDelta(item.binaryDownloads, prevItem?.binaryDownloads) + ' pkg',
        ),
      );
    }
    const latest = rel.items?.[0];
    if (latest?.assets && Object.keys(latest.assets).length > 0) {
      lines.push(`  Latest (${latest.tag}) Per-Asset Breakdown:`);
      for (const [name, count] of Object.entries(latest.assets)) {
        if (name.endsWith('.sha256')) continue;
        const shaCount = latest.assets[`${name}.sha256`];
        const shaSuffix = typeof shaCount === 'number' ? ` (+${shaCount} sha256)` : '';
        lines.push(`    - ${name.padEnd(36)} ${String(count).padStart(4)}${shaSuffix}`);
      }
    }
  }

  lines.push(divider);
  return lines.join('\n');
}

/** Format a Monday Weekly Review Markdown draft aligned with docs/product/METRICS.md. */
export function formatWeeklyReport(snapshot, previous = null) {
  const cws = snapshot.chromeWebStore || {};
  const prevCws = previous?.chromeWebStore || {};
  const gh = snapshot.github || {};
  const prevGh = previous?.github || {};
  const tr = snapshot.traffic14d || {};
  const prevTr = previous?.traffic14d || {};
  const rel = snapshot.releases || {};
  const prevRel = previous?.releases || {};
  const latestRel = rel.items?.[0];
  const prevLatestRel = (prevRel.items || []).find((item) => item.tag === latestRel?.tag);

  const compareTitle = previous ? `对比基线：${previous.date}` : '对比基线：Day-0 基线（暂无前序周快照）';
  const ratingDisplay = cws.available
    ? (cws.ratingCount > 0 ? `${cws.ratingCount} 条 (${cws.rating}★)` : '0 条 (0/5)')
    : 'n/a';
  const langsDisplay = Array.isArray(cws.languages) && cws.languages.length > 0 ? cws.languages.join(', ') : 'n/a';
  const viewsDisplay = tr.available && tr.views ? `${tr.views.uniques} 独立 / ${tr.views.count} 总计` : 'n/a';
  const clonesDisplay = tr.available && tr.clones ? `${tr.clones.uniques} 独立 / ${tr.clones.count} 总计` : 'n/a';
  const referrersDisplay = tr.available && Array.isArray(tr.referrers) && tr.referrers.length > 0
    ? tr.referrers.slice(0, 5).map((r) => `\`${r.referrer}\` (${r.uniques} uniq / ${r.count})`).join('、')
    : '（暂无外部来源）';

  const lines = [
    `# ContextFlow 每周一指标与反馈复盘（${snapshot.date}）`,
    '',
    `> 自动生成自 \`tools/growth-snapshot.mjs --weekly\` · ${compareTitle} · 商店版本 \`${cws.version ?? 'n/a'}\` · 商店语言 \`${langsDisplay}\``,
    '',
    '## 1. 核心指标快照与环比（WoW）',
    '',
    '| 层级 | 指标 | 本周数值 | 环比变化 | 来源 |',
    '| --- | --- | --- | --- | --- |',
    `| 北极星（代理） | Chrome 商店周活跃安装数 | ${cws.available ? (cws.usersDisplay ?? cws.users) : 'n/a'} | ${formatDelta(cws.users, prevCws.users)} | 自动（CWS 公开页） |`,
    `| 口碑 | Chrome 商店评分数 / 星级 | ${ratingDisplay} | ${formatDelta(cws.ratingCount, prevCws.ratingCount)} 条 | 自动（CWS 公开页） |`,
    `| 口碑 | GitHub Stars / Forks / Open Issues | ${gh.available ? `${gh.stars} / ${gh.forks} / ${gh.openIssues}` : 'n/a'} | Stars ${formatDelta(gh.stars, prevGh.stars)} · Forks ${formatDelta(gh.forks, prevGh.forks)} | 自动（GitHub API） |`,
    `| 获客 | GitHub 14 天独立访问 | ${viewsDisplay} | ${formatDelta(tr.views?.uniques, prevTr.views?.uniques)} uniq | 自动（GitHub Traffic） |`,
    `| 获客（辅助） | GitHub 14 天 Clone（含 CI/镜像） | ${clonesDisplay} | ${formatDelta(tr.clones?.uniques, prevTr.clones?.uniques)} uniq | 自动（GitHub Traffic） |`,
    `| 进阶激活 | 最近 3 版安装包/ZIP 下载量（不含 sha256） | ${rel.available ? rel.latest3BinaryDownloads : 'n/a'} | ${formatDelta(rel.latest3BinaryDownloads, prevRel.latest3BinaryDownloads)} | 自动（GitHub Releases） |`,
    `| 进阶激活 | 最新版 (${latestRel?.tag ?? 'n/a'}) 安装包下载量 | ${latestRel ? `${latestRel.binaryDownloads} pkg / ${latestRel.totalDownloads} all` : 'n/a'} | ${formatDelta(latestRel?.binaryDownloads, prevLatestRel?.binaryDownloads)} pkg | 自动（GitHub Releases） |`,
    '| 获客（补录） | Chrome 商店 7 日展示次数（Impressions） | _待从 CWS 后台填入_ | — | 手工（CWS Dashboard CSV） |',
    '| 激活（补录） | Chrome 商店 7 日安装 / 卸载（净增） | _待从 CWS 后台填入_ | — | 手工（CWS Dashboard CSV） |',
    '| 留存（补录） | 7 日卸载率 / W4 留存代理 / 种子激活率 | _待填入_ | — | 手工（CWS + 种子群 + 卸载页） |',
    '',
    `- **GitHub 14 天 Top Referrers**：${referrersDisplay}`,
    '- **GA4 分渠道 UTM 归因（Top 5）**：_待从 CWS 托管 GA4 填入（source / medium / campaign → page_view → install 转化率）_',
    '',
    '## 2. 本周实验与结论',
    '',
    '| 实验编号 | 改动/动作 | 观察指标与本周数据 | 结论（继续 / 达标 / 调整 / 停止） |',
    '| --- | --- | --- | --- |',
    '| EXP-A? | _填写本周在测实验_ | _填写核心指标与样本量_ | _填写判断_ |',
    '',
    '## 3. 用户与卸载反馈要点',
    '',
    '- **卸载反馈 Top 原因**：_待社区角色填入_',
    '- **新 Issue / 种子访谈要点**：_待社区角色填入_',
    '- **热门站点兼容性 / 质量缺陷（P0/P1）**：_待质量角色填入_',
    '',
    '## 4. 下周重点与待决策事项',
    '',
    '- **产品 / 工程（P0）**：_由产品负责人根据本周激活与留存断点排序_',
    '- **增长 / 渠道（小流量验证）**：_仅在激活与兼容性无 P0 阻塞时放量_',
    '- **待创始人拍板 / 登录操作**：_列出需创始人审批或登录后台完成的事项_',
  ];
  return lines.join('\n');
}

function parseCliArgs(argv) {
  const opts = { write: false, json: false, weekly: false, offline: false, help: false, file: DEFAULT_LOG_PATH };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write') opts.write = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--weekly') opts.weekly = true;
    else if (arg === '--offline') opts.offline = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--file') {
      const next = argv[i + 1];
      if (!next) throw new Error('--file requires a path argument');
      opts.file = resolve(process.cwd(), next);
      i += 1;
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  if (opts.offline && opts.write) {
    throw new Error('--offline cannot be combined with --write');
  }
  return opts;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      [
        'Usage: node tools/growth-snapshot.mjs [options]',
        '',
        'Options:',
        '  --write        Append or update today in docs/growth/metrics-log.json',
        '  --weekly       Print Markdown Monday weekly review draft (WoW comparison)',
        '  --offline      Render from the latest recorded snapshot without network calls',
        '  --json         Print the collected snapshot as JSON',
        '  --file <path>  Override target metrics-log.json path',
        '  -h, --help     Show this help message',
      ].join('\n'),
    );
    return;
  }

  const existingLog = readMetricsLog(opts.file);
  let snapshot;
  if (opts.offline) {
    const sorted = [...existingLog.snapshots].sort((a, b) => a.date.localeCompare(b.date));
    if (sorted.length === 0) throw new Error('No recorded snapshots found for --offline mode');
    snapshot = sorted[sorted.length - 1];
  } else {
    snapshot = await collectSnapshot();
  }
  const previous = opts.weekly
    ? findWeeklyComparisonSnapshot(existingLog, snapshot.date, 7)
    : findPreviousSnapshot(existingLog, snapshot.date);

  let updatedLog = existingLog;
  if (opts.write) {
    updatedLog = mergeSnapshot(existingLog, snapshot);
    writeMetricsLog(opts.file, updatedLog);
  }

  if (opts.json) {
    console.log(JSON.stringify(snapshot, null, 2));
    return;
  }

  if (opts.weekly) {
    console.log(formatWeeklyReport(snapshot, previous));
    if (opts.write) {
      console.error(`Saved snapshot for ${snapshot.date} (${updatedLog.snapshots.length} total recorded day(s)).`);
    }
    return;
  }

  console.log(formatScoreboard(snapshot, previous));
  if (opts.write) {
    console.log(`Saved snapshot for ${snapshot.date} (${updatedLog.snapshots.length} total recorded day(s)).`);
  } else if (!opts.offline) {
    console.log('Dry run only. Pass --write to save to docs/growth/metrics-log.json.');
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(`growth-snapshot failed: ${sanitizeMessage(err?.message || err)}`);
    process.exitCode = 1;
  });
}
