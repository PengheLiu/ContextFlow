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

function parseCliArgs(argv) {
  const opts = { write: false, json: false, help: false, file: DEFAULT_LOG_PATH };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write') opts.write = true;
    else if (arg === '--json') opts.json = true;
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
        '  --json         Print the collected snapshot as JSON',
        '  --file <path>  Override target metrics-log.json path',
        '  -h, --help     Show this help message',
      ].join('\n'),
    );
    return;
  }

  const existingLog = readMetricsLog(opts.file);
  const snapshot = await collectSnapshot();
  const previous = findPreviousSnapshot(existingLog, snapshot.date);

  let updatedLog = existingLog;
  if (opts.write) {
    updatedLog = mergeSnapshot(existingLog, snapshot);
    writeMetricsLog(opts.file, updatedLog);
  }

  if (opts.json) {
    console.log(JSON.stringify(snapshot, null, 2));
    return;
  }

  console.log(formatScoreboard(snapshot, previous));
  if (opts.write) {
    console.log(`Saved snapshot for ${snapshot.date} (${updatedLog.snapshots.length} total recorded day(s)).`);
  } else {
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
