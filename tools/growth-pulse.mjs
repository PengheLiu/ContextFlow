#!/usr/bin/env node
/**
 * ContextFlow 笺流 — Growth Pulse Telemetry CLI
 *
 * Zero-dependency Node 22+ ESM tool that collects real live public & authorized
 * product/growth metrics from Chrome Web Store and GitHub, prints a delta
 * scoreboard, and persists compact daily snapshots to docs/growth/metrics-log.md.
 *
 * Usage:
 *   node tools/growth-pulse.mjs                  # live terminal summary w/ deltas
 *   node tools/growth-pulse.mjs --append         # upsert today's row in docs/growth/metrics-log.md
 *   node tools/growth-pulse.mjs --json           # print structured JSON snapshot to stdout
 *   node tools/growth-pulse.mjs --append --json  # upsert log + print JSON
 *   node tools/growth-pulse.mjs --note "Launch"  # attach note when used with --append
 *   node tools/growth-pulse.mjs --file <path>    # override metrics-log.md path
 *   node tools/growth-pulse.mjs --help           # show usage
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
export const DEFAULT_LOG_PATH = resolve(ROOT, 'docs/growth/metrics-log.md');
const TABLE_HEADER =
  '| Date | CWS Ver | CWS Users | CWS Rating | GH Stars | GH Forks | Open Issues | Open PRs | Latest Rel | Rel DLs | 14d Views (T/U) | 14d Clones (T/U) | Top Referrers | Top Paths | Notes |';
const TABLE_SEPARATOR =
  '| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- | --- |';

const LOCAL_HOME_PATH_RE = new RegExp(`(?:/${'Users'}/|/home/|[A-Za-z]:\\\\${'Users'}\\\\)[^\\s'"\`]+`, 'g');

/** Strip local paths and token patterns so terminal/log outputs never leak secrets. */
export function sanitizeMessage(input) {
  return String(input ?? '')
    .replace(LOCAL_HOME_PATH_RE, '<local-path>')
    .replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]+\b/g, '<redacted-token>')
    .replace(/\bgithub_pat_[A-Za-z0-9_]+\b/g, '<redacted-token>')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer <redacted>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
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

/**
 * Parse live Chrome Web Store HTML gracefully.
 * Returns null fields + descriptive warnings instead of throwing if Google shifts markup.
 */
export function parseChromeWebStoreHtml(html) {
  const warnings = [];
  const source = String(html ?? '');
  const bodyIdx = source.indexOf('<body');
  const body = bodyIdx >= 0 ? source.slice(bodyIdx) : source;
  const cleanBody = body
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '');

  // 1. Active user count (e.g., ">4</span><span ...>users</span>", "1,000+ users")
  let usersDisplay = null;
  let users = null;
  const usersSpanMatch = />([^<>]{1,24})<\/span>\s*<span[^>]*>\s*users?\s*<\/span>/i.exec(cleanBody);
  if (usersSpanMatch) {
    const candidate = decodeHtmlEntities(usersSpanMatch[1]).trim();
    const parsed = parseCompactNumber(candidate);
    if (parsed !== null) {
      usersDisplay = candidate;
      users = parsed;
    }
  }
  if (users === null) {
    const visibleLines = cleanBody.replace(/<[^>]+>/g, '\n').replace(/\n+/g, '\n');
    const lineMatch = /(?:^|\n)\s*([\d,.]+\s*[KkMm]?\+?)\s*\n\s*users?\s*(?:\n|$)/i.exec(visibleLines);
    if (lineMatch) {
      usersDisplay = lineMatch[1].trim();
      users = parseCompactNumber(usersDisplay);
    }
  }
  if (users === null) {
    warnings.push('chromeWebStore: could not parse active user count from HTML');
  }

  // 2. Rating & review/rating count (e.g., "0 out of 5" + "No ratings", or "4.9 out of 5" + "12 ratings")
  let rating = null;
  let reviewCount = null;
  const ratingHeadingMatch = />(\d+(?:\.\d+)?)\s+out of 5</i.exec(cleanBody);
  if (ratingHeadingMatch) {
    const parsedRating = Number(ratingHeadingMatch[1]);
    if (Number.isFinite(parsedRating)) rating = parsedRating;
    const afterHeading = cleanBody.slice(ratingHeadingMatch.index, ratingHeadingMatch.index + 900);
    if (/>\s*No ratings?\s*</i.test(afterHeading)) {
      reviewCount = 0;
    } else {
      const countMatch = />\s*([\d,.]+\s*[KkMm]?)\s+(?:ratings?|reviews?)\s*</i.exec(afterHeading);
      if (countMatch) reviewCount = parseCompactNumber(countMatch[1]);
    }
  } else {
    const ariaRatingMatch = /aria-label="(\d+(?:\.\d+)?)\s+out of 5 stars?"/i.exec(cleanBody);
    if (ariaRatingMatch) {
      const parsedRating = Number(ariaRatingMatch[1]);
      if (Number.isFinite(parsedRating)) rating = parsedRating;
      const afterAria = cleanBody.slice(ariaRatingMatch.index, ariaRatingMatch.index + 900);
      if (/>\s*No ratings?\s*</i.test(afterAria)) {
        reviewCount = 0;
      } else {
        const countMatch = />\s*([\d,.]+\s*[KkMm]?)\s+(?:ratings?|reviews?)\s*</i.exec(afterAria);
        if (countMatch) reviewCount = parseCompactNumber(countMatch[1]);
      }
    }
  }
  if (reviewCount === null && usersSpanMatch) {
    const heroWindow = cleanBody.slice(Math.max(0, usersSpanMatch.index - 600), usersSpanMatch.index);
    const heroRatings = />\s*([\d,.]+\s*[KkMm]?)\s+(?:ratings?|reviews?)\s*</i.exec(heroWindow);
    if (heroRatings) reviewCount = parseCompactNumber(heroRatings[1]);
  }
  if (rating === null) {
    warnings.push('chromeWebStore: could not parse rating score from HTML');
  }
  if (reviewCount === null) {
    warnings.push('chromeWebStore: could not parse review/rating count from HTML');
  }

  // 3. Details list items (Version, Updated, Size)
  const extractDetail = (label) => {
    const tagPairRe = new RegExp(
      `>${label}<\\/(?:div|dt|span|th)>\\s*<(?:div|dd|span|td)[^>]*>([^<]+)<`,
      'i',
    );
    const match = tagPairRe.exec(cleanBody);
    return match ? decodeHtmlEntities(match[1]).trim() : null;
  };

  const version = extractDetail('Version');
  const updated = extractDetail('Updated');
  const size = extractDetail('Size');

  if (version === null) {
    warnings.push('chromeWebStore: could not parse published version from HTML');
  }
  if (updated === null) {
    warnings.push('chromeWebStore: could not parse last updated date from HTML');
  }

  // 4. Languages (handles both single language and multi-language tooltip)
  let languages = [];
  const langMatch = />Languages<\/(?:div|dt|span|th)>\s*<(?:div|dd|span|td)[^>]*>([\s\S]*?)<\/li>/i.exec(cleanBody);
  if (langMatch) {
    const langBlock = langMatch[1];
    const tooltipIdx = langBlock.indexOf('role="tooltip"');
    const tooltipContentStart = tooltipIdx >= 0 ? langBlock.indexOf('>', tooltipIdx) + 1 : -1;
    const rawLangs =
      tooltipContentStart > 0 ? stripTags(langBlock.slice(tooltipContentStart)) : stripTags(langBlock);
    if (rawLangs) {
      languages = rawLangs
        .split(/\s*,\s*/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  const available = users !== null || version !== null || rating !== null || updated !== null;
  return {
    available,
    url: CWS_URL,
    version,
    users,
    usersDisplay,
    rating,
    reviewCount,
    updated,
    size,
    languages,
    warnings,
  };
}

export async function fetchChromeWebStore(fetchImpl = fetch, url = CWS_URL) {
  const empty = {
    available: false,
    url,
    version: null,
    users: null,
    usersDisplay: null,
    rating: null,
    reviewCount: null,
    updated: null,
    size: null,
    languages: [],
  };

  try {
    const res = await fetchImpl(url, {
      headers: {
        'User-Agent': CHROME_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      return {
        ...empty,
        reason: `HTTP ${res.status}`,
        warnings: [`chromeWebStore: request failed with HTTP ${res.status}`],
      };
    }
    const html = await res.text();
    const parsed = parseChromeWebStoreHtml(html);
    if (!parsed.available) {
      return {
        ...parsed,
        reason: 'unexpected-html-layout',
        warnings:
          parsed.warnings.length > 0
            ? parsed.warnings
            : ['chromeWebStore: unexpected HTML layout (no fields matched)'],
      };
    }
    return parsed;
  } catch (err) {
    const reason = sanitizeMessage(err?.message || 'fetch-failed');
    return {
      ...empty,
      reason,
      warnings: [`chromeWebStore: fetch failed (${reason})`],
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

async function githubRestJson(endpoint, { fetchImpl = fetch, token = null } = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ContextFlow-Growth-Pulse',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchImpl(`https://api.github.com/${endpoint}`, {
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const remaining = res.headers?.get?.('x-ratelimit-remaining');
    const rateLimited = res.status === 403 && remaining === '0';
    const err = new Error(rateLimited ? 'GitHub HTTP 403 (rate-limited)' : `GitHub HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function fetchGithubEndpoint(endpoint, { requireAuth = false, fetchImpl = fetch, ghRunner = ghApiJson } = {}) {
  try {
    const data = await ghRunner(endpoint);
    return { ok: true, source: 'gh', data };
  } catch (ghErr) {
    const stderr = String(ghErr?.stderr || ghErr?.message || '');
    const statusMatch = /\bHTTP\s+(\d{3})\b|\b(401|403|404)\b/.exec(stderr);
    const status = statusMatch ? Number(statusMatch[1] || statusMatch[2]) : null;
    const isPermissionError =
      status === 401 ||
      status === 403 ||
      /Must have push access|Resource not accessible|authentication|not logged/i.test(stderr);
    const envToken = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || null;

    if (requireAuth) {
      if (envToken && !isPermissionError) {
        try {
          const data = await githubRestJson(endpoint, { fetchImpl, token: envToken });
          return { ok: true, source: 'rest-token', data };
        } catch (tokenErr) {
          return {
            ok: false,
            source: 'rest-token',
            status: tokenErr?.status ?? null,
            reason:
              tokenErr?.status === 403 || tokenErr?.status === 401
                ? 'requires-push-access'
                : sanitizeMessage(tokenErr?.message || 'github-traffic-failed'),
          };
        }
      }
      return {
        ok: false,
        source: 'gh',
        status,
        reason: isPermissionError ? 'requires-push-access' : sanitizeMessage(stderr || 'gh-unavailable'),
      };
    }

    // Public endpoints: gracefully fall back to GitHub REST API (with env token if available, else unauthenticated)
    if (status === 404) {
      return { ok: false, source: 'gh', status: 404, reason: 'not-found' };
    }
    const fallbackSource = envToken ? 'rest-token' : 'public-api';
    try {
      const data = await githubRestJson(endpoint, { fetchImpl, token: envToken });
      return { ok: true, source: fallbackSource, data };
    } catch (apiErr) {
      return {
        ok: false,
        source: fallbackSource,
        status: apiErr?.status ?? null,
        reason: apiErr?.status === 404 ? 'not-found' : sanitizeMessage(apiErr?.message || stderr || 'github-api-failed'),
      };
    }
  }
}

export async function fetchGithubCore({ fetchImpl = fetch, ghRunner = ghApiJson } = {}) {
  const warnings = [];
  const [repoRes, prsRes, releaseRes] = await Promise.all([
    fetchGithubEndpoint(`repos/${REPO}`, { fetchImpl, ghRunner }),
    fetchGithubEndpoint(`repos/${REPO}/pulls?state=open&per_page=100`, { fetchImpl, ghRunner }),
    fetchGithubEndpoint(`repos/${REPO}/releases/latest`, { fetchImpl, ghRunner }),
  ]);

  let openPRs = null;
  if (prsRes.ok && Array.isArray(prsRes.data)) {
    openPRs = prsRes.data.length;
    if (openPRs === 100) {
      const searchRes = await fetchGithubEndpoint(`search/issues?q=repo:${REPO}+is:pr+is:open&per_page=1`, {
        fetchImpl,
        ghRunner,
      });
      if (searchRes.ok && typeof searchRes.data?.total_count === 'number') {
        openPRs = searchRes.data.total_count;
      } else {
        warnings.push('github: open PR count reached 100 page cap and search fallback failed');
      }
    }
  } else {
    warnings.push(`github: could not fetch open PRs (${prsRes.reason || 'unknown'})`);
  }

  let github;
  if (!repoRes.ok) {
    warnings.push(`github: could not fetch repo metadata (${repoRes.reason || 'unknown'})`);
    github = {
      available: false,
      source: repoRes.source,
      reason: repoRes.reason || 'unknown',
      stars: null,
      forks: null,
      openIssues: null,
      openPRs,
      openIssuesAndPRs: null,
      watchers: null,
    };
  } else {
    const d = repoRes.data || {};
    const openIssuesAndPRs = Number(d.open_issues_count ?? 0);
    // GitHub's open_issues_count includes open PRs; subtract openPRs when known.
    const openIssues = typeof openPRs === 'number' ? Math.max(0, openIssuesAndPRs - openPRs) : openIssuesAndPRs;
    if (openPRs === null) {
      warnings.push('github: openIssues reflects GitHub open_issues_count (may include PRs)');
    }
    github = {
      available: true,
      source: repoRes.source,
      stars: Number(d.stargazers_count ?? 0),
      forks: Number(d.forks_count ?? 0),
      openIssues,
      openPRs,
      openIssuesAndPRs,
      watchers: Number(d.subscribers_count ?? 0),
    };
  }

  let latestRelease;
  if (!releaseRes.ok) {
    if (releaseRes.reason !== 'not-found') {
      warnings.push(`github: could not fetch latest release (${releaseRes.reason || 'unknown'})`);
    } else {
      warnings.push('github: no published releases found');
    }
    latestRelease = {
      available: false,
      source: releaseRes.source,
      reason: releaseRes.reason || 'unavailable',
      tag: null,
      publishedAt: null,
      totalDownloads: null,
      binaryDownloads: null,
      checksumDownloads: null,
      assetCount: 0,
      assets: [],
    };
  } else {
    const rel = releaseRes.data || {};
    const rawAssets = Array.isArray(rel.assets) ? rel.assets : [];
    let totalDownloads = 0;
    let binaryDownloads = 0;
    const assets = rawAssets.map((asset) => {
      const name = String(asset.name ?? '');
      const downloadCount = Number(asset.download_count ?? 0);
      totalDownloads += downloadCount;
      if (!name.endsWith('.sha256')) binaryDownloads += downloadCount;
      return { name, downloadCount };
    });
    latestRelease = {
      available: true,
      source: releaseRes.source,
      tag: String(rel.tag_name ?? ''),
      publishedAt: rel.published_at ?? null,
      totalDownloads,
      binaryDownloads,
      checksumDownloads: totalDownloads - binaryDownloads,
      assetCount: assets.length,
      assets,
    };
  }

  return { github, latestRelease, warnings };
}

export async function fetchGithubTraffic({ fetchImpl = fetch, ghRunner = ghApiJson } = {}) {
  const warnings = [];
  const [viewsRes, clonesRes, refRes, pathsRes] = await Promise.all([
    fetchGithubEndpoint(`repos/${REPO}/traffic/views`, { requireAuth: true, fetchImpl, ghRunner }),
    fetchGithubEndpoint(`repos/${REPO}/traffic/clones`, { requireAuth: true, fetchImpl, ghRunner }),
    fetchGithubEndpoint(`repos/${REPO}/traffic/popular/referrers`, { requireAuth: true, fetchImpl, ghRunner }),
    fetchGithubEndpoint(`repos/${REPO}/traffic/popular/paths`, { requireAuth: true, fetchImpl, ghRunner }),
  ]);

  const anyOk = viewsRes.ok || clonesRes.ok || refRes.ok || pathsRes.ok;
  if (!anyOk) {
    const reason = viewsRes.reason || clonesRes.reason || refRes.reason || pathsRes.reason || 'requires-push-access';
    warnings.push(`githubTraffic: 14-day traffic unavailable (${reason})`);
    return {
      traffic14d: {
        available: false,
        reason,
        views: null,
        clones: null,
        referrers: [],
        paths: [],
      },
      warnings,
    };
  }

  if (!viewsRes.ok) warnings.push(`githubTraffic: views unavailable (${viewsRes.reason})`);
  if (!clonesRes.ok) warnings.push(`githubTraffic: clones unavailable (${clonesRes.reason})`);
  if (!refRes.ok) warnings.push(`githubTraffic: referrers unavailable (${refRes.reason})`);
  if (!pathsRes.ok) warnings.push(`githubTraffic: popular paths unavailable (${pathsRes.reason})`);

  const traffic14d = {
    available: true,
    views: viewsRes.ok
      ? {
          count: Number(viewsRes.data?.count ?? 0),
          uniques: Number(viewsRes.data?.uniques ?? 0),
        }
      : null,
    clones: clonesRes.ok
      ? {
          count: Number(clonesRes.data?.count ?? 0),
          uniques: Number(clonesRes.data?.uniques ?? 0),
        }
      : null,
    referrers:
      refRes.ok && Array.isArray(refRes.data)
        ? refRes.data.map((r) => ({
            referrer: String(r.referrer ?? ''),
            count: Number(r.count ?? 0),
            uniques: Number(r.uniques ?? 0),
          }))
        : [],
    paths:
      pathsRes.ok && Array.isArray(pathsRes.data)
        ? pathsRes.data.map((p) => ({
            path: String(p.path ?? ''),
            title: String(p.title ?? ''),
            count: Number(p.count ?? 0),
            uniques: Number(p.uniques ?? 0),
          }))
        : [],
  };

  return { traffic14d, warnings };
}

export async function collectPulse({ now = new Date(), fetchImpl = fetch, ghRunner = ghApiJson } = {}) {
  const capturedAt = now.toISOString();
  const date = capturedAt.slice(0, 10);

  const [cwsRes, coreRes, trafficRes] = await Promise.all([
    fetchChromeWebStore(fetchImpl),
    fetchGithubCore({ fetchImpl, ghRunner }),
    fetchGithubTraffic({ fetchImpl, ghRunner }),
  ]);

  const { warnings: cwsWarnings, ...chromeWebStore } = cwsRes;
  const warnings = [...(cwsWarnings || []), ...(coreRes.warnings || []), ...(trafficRes.warnings || [])];

  return {
    date,
    capturedAt,
    repo: REPO,
    chromeExtensionId: CHROME_EXTENSION_ID,
    chromeWebStore,
    github: coreRes.github,
    latestRelease: coreRes.latestRelease,
    traffic14d: trafficRes.traffic14d,
    warnings,
  };
}

function escapeCell(value) {
  return String(value ?? '')
    .replace(/\|/g, '/')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

function parseIntCell(raw) {
  const v = String(raw ?? '').trim();
  if (!v || v === 'n/a' || v === '-') return null;
  const num = parseCompactNumber(v);
  return num !== null ? num : null;
}

function parsePairCell(raw) {
  const v = String(raw ?? '').trim();
  const match = /^(\d+)\s*\/\s*(\d+)$/.exec(v);
  if (!match) return null;
  return { count: Number(match[1]), uniques: Number(match[2]) };
}

function parseRatingCell(raw) {
  const v = String(raw ?? '').trim();
  if (!v || v === 'n/a' || v === '-') return { rating: null, reviewCount: null };
  const match = /^(\d+(?:\.\d+)?)\s*\/\s*5\s*\((\d+)\)$/.exec(v);
  if (!match) return { rating: null, reviewCount: null };
  return { rating: Number(match[1]), reviewCount: Number(match[2]) };
}

function splitMarkdownRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null;
  return trimmed
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

/** Parse existing daily rows from docs/growth/metrics-log.md. */
export function parseMetricsLogMarkdown(markdown) {
  const rows = [];
  const lines = String(markdown ?? '').split(/\r?\n/);
  for (const line of lines) {
    const cells = splitMarkdownRow(line);
    if (!cells || cells.length < 12) continue;
    const date = cells[0];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const { rating, reviewCount } = parseRatingCell(cells[3]);
    rows.push({
      date,
      cwsVersion: cells[1] === 'n/a' ? null : cells[1],
      cwsUsers: parseIntCell(cells[2]),
      cwsRating: rating,
      cwsReviewCount: reviewCount,
      stars: parseIntCell(cells[4]),
      forks: parseIntCell(cells[5]),
      openIssues: parseIntCell(cells[6]),
      openPRs: parseIntCell(cells[7]),
      latestReleaseTag: cells[8] === 'n/a' ? null : cells[8],
      latestReleaseDownloads: parseIntCell(cells[9]),
      views: parsePairCell(cells[10]),
      clones: parsePairCell(cells[11]),
      topReferrers: cells[12] ?? 'n/a',
      topPaths: cells[13] ?? 'n/a',
      notes: cells[14] ?? '',
      rawLine: line,
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export function readMetricsLogMarkdown(logPath = DEFAULT_LOG_PATH) {
  if (!existsSync(logPath)) return { text: null, rows: [] };
  const text = readFileSync(logPath, 'utf8');
  return { text, rows: parseMetricsLogMarkdown(text) };
}

export function findPreviousRow(rows, currentDate) {
  const earlier = (rows || [])
    .filter((row) => row?.date && row.date < currentDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  return earlier.length > 0 ? earlier[earlier.length - 1] : null;
}

export function buildAutoNote(snapshot, { isBaseline = false } = {}) {
  const parts = [];
  if (isBaseline) parts.push('Day-0 Baseline');
  const cws = snapshot.chromeWebStore || {};
  if (cws.available) {
    if (cws.updated) parts.push(`CWS updated ${cws.updated}`);
    if (Array.isArray(cws.languages) && cws.languages.length > 0) {
      parts.push(`${cws.languages.length} lang${cws.languages.length > 1 ? 's' : ''}`);
    }
  }
  const rel = snapshot.latestRelease || {};
  if (rel.available && typeof rel.binaryDownloads === 'number') {
    parts.push(`${rel.binaryDownloads} pkg DLs`);
  }
  if (snapshot.warnings?.length > 0) {
    parts.push(`${snapshot.warnings.length} warn`);
  }
  return parts.join('; ') || 'auto snapshot';
}

export function formatMarkdownRow(snapshot, noteOverride = null, { isBaseline = false } = {}) {
  const cws = snapshot.chromeWebStore || {};
  const gh = snapshot.github || {};
  const rel = snapshot.latestRelease || {};
  const tr = snapshot.traffic14d || {};

  const cwsVer = cws.version ?? 'n/a';
  const cwsUsers = cws.usersDisplay ?? (cws.users != null ? String(cws.users) : 'n/a');
  const cwsRating =
    cws.rating != null && cws.reviewCount != null
      ? `${cws.rating}/5 (${cws.reviewCount})`
      : cws.rating != null
        ? `${cws.rating}/5 (?)`
        : 'n/a';
  const stars = gh.stars != null ? String(gh.stars) : 'n/a';
  const forks = gh.forks != null ? String(gh.forks) : 'n/a';
  const openIssues = gh.openIssues != null ? String(gh.openIssues) : 'n/a';
  const openPRs = gh.openPRs != null ? String(gh.openPRs) : 'n/a';
  const latestRel = rel.tag ?? 'n/a';
  const relDls = rel.totalDownloads != null ? String(rel.totalDownloads) : 'n/a';
  const views = tr.views ? `${tr.views.count}/${tr.views.uniques}` : 'n/a';
  const clones = tr.clones ? `${tr.clones.count}/${tr.clones.uniques}` : 'n/a';

  let topReferrers = 'n/a';
  if (tr.available) {
    topReferrers =
      tr.referrers.length > 0
        ? tr.referrers
            .slice(0, 3)
            .map((r) => `${r.referrer} (${r.count}/${r.uniques})`)
            .join(', ')
        : 'none';
  }

  let topPaths = 'n/a';
  if (tr.available) {
    topPaths =
      tr.paths.length > 0
        ? tr.paths
            .slice(0, 2)
            .map((p) => `${p.path} (${p.count}/${p.uniques})`)
            .join(', ')
        : 'none';
  }

  const note =
    noteOverride != null && noteOverride !== ''
      ? noteOverride
      : buildAutoNote(snapshot, { isBaseline });

  const cells = [
    snapshot.date,
    cwsVer,
    cwsUsers,
    cwsRating,
    stars,
    forks,
    openIssues,
    openPRs,
    latestRel,
    relDls,
    views,
    clones,
    topReferrers,
    topPaths,
    note,
  ].map(escapeCell);

  return `| ${cells.join(' | ')} |`;
}

function createInitialMarkdownDocument(rowLine) {
  return [
    '# ContextFlow 笺流 — Daily Growth Metrics Log',
    '',
    '> Automated measurement ledger maintained by [`tools/growth-pulse.mjs`](../../tools/growth-pulse.mjs) and governed by [`docs/growth/OPERATING_SYSTEM.md`](./OPERATING_SYSTEM.md).',
    '> Run `node tools/growth-pulse.mjs --append` daily (and every Monday review) to persist live metrics before GitHub\'s 14-day rolling traffic window expires.',
    '> Privacy guarantee: zero in-app telemetry — 100% public Chrome Web Store listing, GitHub API, and voluntary community signals.',
    '',
    '## Daily Snapshots',
    '',
    TABLE_HEADER,
    TABLE_SEPARATOR,
    rowLine,
    '',
    '## Column Legend',
    '',
    '- **CWS Users**: Chrome Web Store 7-day rolling active install count (North Star public proxy).',
    '- **CWS Rating**: `score/5 (reviewCount)` from public Chrome Web Store listing (`?hl=en`).',
    '- **Open Issues / Open PRs**: Non-PR open GitHub issues and open pull requests counted separately.',
    '- **Rel DLs**: Total asset download count across all assets of the latest GitHub Release (including installers, ZIPs, and `.sha256` checksums).',
    '- **14d Views / Clones (T/U)**: GitHub 14-day rolling `Total/Unique` views and clones (note: clones include CI/mirrors; track Views & Referrers as human discovery).',
    '',
  ].join('\n');
}

/**
 * Upsert today's snapshot row into docs/growth/metrics-log.md.
 * Deduplicates same-day runs cleanly in-place while preserving surrounding prose.
 */
export function upsertMetricsLogMarkdown(existingText, snapshot, { note = null } = {}) {
  if (!existingText || !existingText.includes(TABLE_HEADER)) {
    const rowLine = formatMarkdownRow(snapshot, note, { isBaseline: true });
    return {
      markdown: createInitialMarkdownDocument(rowLine),
      action: 'created',
      totalDays: 1,
    };
  }

  const lines = existingText.split(/\r?\n/);
  const headerIdx = lines.findIndex((line) => line.trim() === TABLE_HEADER);
  let sepIdx = headerIdx + 1;
  while (sepIdx < lines.length && lines[sepIdx].trim() === '') sepIdx += 1;

  // Collect contiguous table data rows immediately following separator
  let dataStart = sepIdx + 1;
  let dataEnd = dataStart;
  while (dataEnd < lines.length && lines[dataEnd].trim().startsWith('|')) {
    dataEnd += 1;
  }

  const existingByDate = new Map();
  let existingSameDayNote = null;
  for (let i = dataStart; i < dataEnd; i += 1) {
    const line = lines[i];
    const cells = splitMarkdownRow(line);
    if (!cells || !/^\d{4}-\d{2}-\d{2}$/.test(cells[0])) continue;
    const rowDate = cells[0];
    if (rowDate === snapshot.date && cells[14]) {
      existingSameDayNote = cells[14];
    }
    existingByDate.set(rowDate, line);
  }

  const action = existingByDate.has(snapshot.date) ? 'updated' : 'appended';
  const isBaseline = existingByDate.size === 0 || (existingByDate.size === 1 && existingByDate.has(snapshot.date));
  const effectiveNote = note !== null ? note : existingSameDayNote;
  const newRow = formatMarkdownRow(snapshot, effectiveNote, { isBaseline });
  existingByDate.set(snapshot.date, newRow);

  const sortedRows = [...existingByDate.entries()]
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([, row]) => row);

  const rebuilt = [...lines.slice(0, dataStart), ...sortedRows, ...lines.slice(dataEnd)].join('\n');
  const markdown = rebuilt.endsWith('\n') ? rebuilt : `${rebuilt}\n`;
  return {
    markdown,
    action,
    totalDays: sortedRows.length,
  };
}

export function numericDelta(current, previous) {
  if (typeof current !== 'number' || !Number.isFinite(current)) return null;
  if (typeof previous !== 'number' || !Number.isFinite(previous)) return null;
  return Number((current - previous).toFixed(2));
}

export function computeDeltas(snapshot, previousRow) {
  if (!previousRow) return null;
  const sameRelease =
    snapshot.latestRelease?.tag != null &&
    previousRow.latestReleaseTag != null &&
    snapshot.latestRelease.tag === previousRow.latestReleaseTag;

  return {
    comparedTo: previousRow.date,
    cwsUsers: numericDelta(snapshot.chromeWebStore?.users, previousRow.cwsUsers),
    cwsRating: numericDelta(snapshot.chromeWebStore?.rating, previousRow.cwsRating),
    cwsReviewCount: numericDelta(snapshot.chromeWebStore?.reviewCount, previousRow.cwsReviewCount),
    stars: numericDelta(snapshot.github?.stars, previousRow.stars),
    forks: numericDelta(snapshot.github?.forks, previousRow.forks),
    openIssues: numericDelta(snapshot.github?.openIssues, previousRow.openIssues),
    openPRs: numericDelta(snapshot.github?.openPRs, previousRow.openPRs),
    latestReleaseDownloads: sameRelease
      ? numericDelta(snapshot.latestRelease?.totalDownloads, previousRow.latestReleaseDownloads)
      : null,
    releaseTagChanged:
      snapshot.latestRelease?.tag != null &&
      previousRow.latestReleaseTag != null &&
      snapshot.latestRelease.tag !== previousRow.latestReleaseTag,
    viewsCount: numericDelta(snapshot.traffic14d?.views?.count, previousRow.views?.count),
    viewsUniques: numericDelta(snapshot.traffic14d?.views?.uniques, previousRow.views?.uniques),
    clonesCount: numericDelta(snapshot.traffic14d?.clones?.count, previousRow.clones?.count),
    clonesUniques: numericDelta(snapshot.traffic14d?.clones?.uniques, previousRow.clones?.uniques),
  };
}

export function formatDeltaLabel(current, previous, suffix = '') {
  if (typeof current !== 'number' || !Number.isFinite(current)) return 'n/a';
  if (typeof previous !== 'number' || !Number.isFinite(previous)) return 'baseline';
  const diff = current - previous;
  if (diff === 0) return suffix ? `0 ${suffix}` : '0';
  const formatted = Number.isInteger(diff) ? String(diff) : diff.toFixed(1);
  const signed = diff > 0 ? `+${formatted}` : formatted;
  return suffix ? `${signed} ${suffix}` : signed;
}

function padRow(label, value, delta = '') {
  const c1 = label.padEnd(28);
  const c2 = String(value).padEnd(22);
  return delta ? `  ${c1} ${c2} (${delta})` : `  ${c1} ${c2}`;
}

export function formatSummary(snapshot, previousRow = null) {
  const lines = [];
  const compareLabel = previousRow ? `vs ${previousRow.date}` : 'Day-0 Baseline';
  const bar = '='.repeat(72);
  const sub = '-'.repeat(72);

  lines.push(bar);
  lines.push(`  ContextFlow 笺流 Growth Pulse | ${snapshot.date} (${compareLabel})`);
  lines.push(`  Captured: ${snapshot.capturedAt}`);
  lines.push(bar);

  // 1. Chrome Web Store
  const cws = snapshot.chromeWebStore || {};
  lines.push(`[Chrome Web Store] ${CHROME_EXTENSION_ID}`);
  if (!cws.available) {
    lines.push(`  unavailable (${cws.reason || 'unknown'})`);
  } else {
    lines.push(
      padRow(
        'Active Users (North Star)',
        cws.usersDisplay ?? cws.users ?? 'n/a',
        formatDeltaLabel(cws.users, previousRow?.cwsUsers),
      ),
    );
    const ratingVal =
      cws.rating != null
        ? cws.reviewCount === 0
          ? `${cws.rating} / 5 (no ratings)`
          : `${cws.rating} / 5`
        : 'n/a';
    lines.push(padRow('Rating Score', ratingVal, formatDeltaLabel(cws.rating, previousRow?.cwsRating)));
    lines.push(
      padRow(
        'Reviews / Ratings',
        cws.reviewCount ?? 'n/a',
        formatDeltaLabel(cws.reviewCount, previousRow?.cwsReviewCount),
      ),
    );
    lines.push(
      padRow(
        'Published Version',
        cws.version ?? 'n/a',
        `updated ${cws.updated ?? 'n/a'}`,
      ),
    );
    if (Array.isArray(cws.languages) && cws.languages.length > 0) {
      lines.push(padRow('Store Languages', cws.languages.join(', ')));
    }
  }

  lines.push(sub);

  // 2. GitHub Repository
  const gh = snapshot.github || {};
  lines.push(`[GitHub Repository] ${REPO} (${gh.source || 'unavailable'})`);
  if (!gh.available) {
    lines.push(`  unavailable (${gh.reason || 'unknown'})`);
  } else {
    lines.push(padRow('Stars', gh.stars, formatDeltaLabel(gh.stars, previousRow?.stars)));
    lines.push(padRow('Forks', gh.forks, formatDeltaLabel(gh.forks, previousRow?.forks)));
    lines.push(padRow('Open Issues', gh.openIssues, formatDeltaLabel(gh.openIssues, previousRow?.openIssues)));
    lines.push(padRow('Open PRs', gh.openPRs ?? 'n/a', formatDeltaLabel(gh.openPRs, previousRow?.openPRs)));
  }

  lines.push(sub);

  // 3. Latest GitHub Release
  const rel = snapshot.latestRelease || {};
  lines.push(`[Latest GitHub Release] ${rel.tag || 'none'}`);
  if (!rel.available) {
    lines.push(`  unavailable (${rel.reason || 'unknown'})`);
  } else {
    const sameTag = previousRow?.latestReleaseTag === rel.tag;
    const dlDelta = !previousRow
      ? 'baseline'
      : sameTag
        ? formatDeltaLabel(rel.totalDownloads, previousRow.latestReleaseDownloads)
        : `new tag; prev ${previousRow.latestReleaseTag}: ${previousRow.latestReleaseDownloads ?? 'n/a'}`;
    lines.push(padRow('All-Asset Downloads', rel.totalDownloads, dlDelta));
    lines.push(
      padRow(
        'Binary / Package Downloads',
        rel.binaryDownloads,
        `+${rel.checksumDownloads} sha256 across ${rel.assetCount} assets`,
      ),
    );
    if (rel.publishedAt) {
      lines.push(padRow('Published At', rel.publishedAt));
    }
    if (Array.isArray(rel.assets) && rel.assets.length > 0) {
      lines.push('  Asset Breakdown:');
      for (const asset of rel.assets) {
        if (asset.name.endsWith('.sha256')) continue;
        const sha = rel.assets.find((a) => a.name === `${asset.name}.sha256`);
        const shaText = sha ? ` (+${sha.downloadCount} sha256)` : '';
        lines.push(`    - ${asset.name.padEnd(36)} ${String(asset.downloadCount).padStart(4)}${shaText}`);
      }
    }
  }

  lines.push(sub);

  // 4. GitHub 14-Day Traffic
  const tr = snapshot.traffic14d || {};
  lines.push('[GitHub Traffic — 14-Day Rolling Window]');
  if (!tr.available) {
    lines.push(`  unavailable (${tr.reason || 'requires-push-access'})`);
  } else {
    if (tr.views) {
      lines.push(
        padRow(
          'Views (Total / Unique)',
          `${tr.views.count} / ${tr.views.uniques}`,
          formatDeltaLabel(tr.views.uniques, previousRow?.views?.uniques, 'uniq'),
        ),
      );
    }
    if (tr.clones) {
      lines.push(
        padRow(
          'Clones (Total / Unique)',
          `${tr.clones.count} / ${tr.clones.uniques}`,
          formatDeltaLabel(tr.clones.uniques, previousRow?.clones?.uniques, 'uniq'),
        ),
      );
    }
    if (tr.referrers.length > 0) {
      const refs = tr.referrers
        .slice(0, 5)
        .map((r) => `${r.referrer} (${r.count}/${r.uniques})`)
        .join(', ');
      lines.push(padRow('Top Referrers (T/U)', refs));
    } else {
      lines.push(padRow('Top Referrers (T/U)', '(none)'));
    }
    if (tr.paths.length > 0) {
      const paths = tr.paths
        .slice(0, 5)
        .map((p) => `${p.path} (${p.count}/${p.uniques})`)
        .join(', ');
      lines.push(padRow('Top Paths (T/U)', paths));
    } else {
      lines.push(padRow('Top Paths (T/U)', '(none)'));
    }
  }

  if (snapshot.warnings?.length > 0) {
    lines.push(sub);
    lines.push(`[Warnings] (${snapshot.warnings.length})`);
    for (const warning of snapshot.warnings) {
      lines.push(`  ! ${warning}`);
    }
  }

  lines.push(bar);
  return lines.join('\n');
}

export function parseCliArgs(argv) {
  const opts = {
    json: false,
    append: false,
    help: false,
    note: null,
    file: DEFAULT_LOG_PATH,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') opts.json = true;
    else if (arg === '--append') opts.append = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--note') {
      const next = argv[i + 1];
      if (next === undefined) throw new Error('--note requires a string value');
      opts.note = next;
      i += 1;
    } else if (arg === '--file') {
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
        'Usage: node tools/growth-pulse.mjs [options]',
        '',
        'Collects real live Chrome Web Store & GitHub metrics for ContextFlow 笺流.',
        '',
        'Options:',
        '  --append        Append or update today\'s Markdown row in docs/growth/metrics-log.md',
        '  --json          Print full structured JSON snapshot (with deltas) to stdout',
        '  --note <text>   Attach a custom note to today\'s row when used with --append',
        '  --file <path>   Override target metrics-log.md path',
        '  -h, --help      Show this help message',
      ].join('\n'),
    );
    return;
  }

  const existing = readMetricsLogMarkdown(opts.file);
  const snapshot = await collectPulse();
  const previousRow = findPreviousRow(existing.rows, snapshot.date);
  const deltas = computeDeltas(snapshot, previousRow);

  let logResult = null;
  if (opts.append) {
    logResult = upsertMetricsLogMarkdown(existing.text, snapshot, { note: opts.note });
    mkdirSync(dirname(opts.file), { recursive: true });
    writeFileSync(opts.file, logResult.markdown, 'utf8');
  }

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          ...snapshot,
          previous: previousRow
            ? {
                date: previousRow.date,
                cwsUsers: previousRow.cwsUsers,
                cwsRating: previousRow.cwsRating,
                cwsReviewCount: previousRow.cwsReviewCount,
                stars: previousRow.stars,
                forks: previousRow.forks,
                openIssues: previousRow.openIssues,
                openPRs: previousRow.openPRs,
                latestReleaseTag: previousRow.latestReleaseTag,
                latestReleaseDownloads: previousRow.latestReleaseDownloads,
                views: previousRow.views,
                clones: previousRow.clones,
              }
            : null,
          deltas,
          logUpdate: logResult
            ? { action: logResult.action, totalDays: logResult.totalDays, file: opts.file }
            : null,
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(formatSummary(snapshot, previousRow));
  if (logResult) {
    console.log(
      `Metrics log ${logResult.action} for ${snapshot.date} (${logResult.totalDays} day(s) recorded).`,
    );
  } else {
    console.log('Dry run only. Pass --append to record today\'s row in docs/growth/metrics-log.md.');
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(`growth-pulse failed: ${sanitizeMessage(err?.message || err)}`);
    process.exitCode = 1;
  });
}
