# ContextFlow 笺流 — Daily Growth Metrics Log

> Automated measurement ledger maintained by [`tools/growth-pulse.mjs`](../../tools/growth-pulse.mjs) and governed by [`docs/growth/OPERATING_SYSTEM.md`](./OPERATING_SYSTEM.md).
> Run `node tools/growth-pulse.mjs --append` daily (and every Monday review) to persist live metrics before GitHub's 14-day rolling traffic window expires.
> Privacy guarantee: zero in-app telemetry — 100% public Chrome Web Store listing, GitHub API, and voluntary community signals.

## Daily Snapshots

| Date | CWS Ver | CWS Users | CWS Rating | GH Stars | GH Forks | Open Issues | Open PRs | Latest Rel | Rel DLs | 14d Views (T/U) | 14d Clones (T/U) | Top Referrers | Top Paths | Notes |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | --- | --- | --- |
| 2026-12-19 | 1.2.0 | 4 | 0/5 (0) | 4 | 0 | 1 | 0 | v1.2.0 | 30 | 1/1 | 230/111 | none | /PengheLiu/ContextFlow (1/1) | Wave 1A: XHS + Zhihu(1+2) + X(ZH+EN) + demo.html P0 + 6 GH ecosystem |
| 2026-12-20 | 1.2.0 | 6 | 0/5 (0) | 4 | 0 | 1 | n/a | v1.2.0 | 48 | 5/4 | 315/136 | none | /PengheLiu/ContextFlow (5/4) | Day 1 evening pulse (19:20) |
| 2026-12-23 | 1.2.1 | 8 | 0/5 (0) | 5 | 0 | 1 | 0 | v1.2.0 | 83 | 13/12 | 409/162 | github.com (3/3), Google (2/2), pengheliu.github.io (1/1) | /PengheLiu/ContextFlow (11/10), /PengheLiu/ContextFlow/blob/main/docs/GETTING_STARTED.md (1/1) | SEO R1 audit (GSC 5 indexed, 10 impr, readwise alternative; Bing 20/20) + R2 launch (24 pages) |
| 2026-12-28 | 1.2.1 | 7 | 0/5 (0) | 6 | 0 | 1 | 0 | v1.2.0 | 109 | 15/13 | 447/187 | github.com (3/3), Google (2/2), pengheliu.github.io (1/1) | /PengheLiu/ContextFlow (13/11), /PengheLiu/ContextFlow/blob/main/docs/GETTING_STARTED.md (1/1) | 12/28 diagnostic before Swarm product & growth overhaul |
| 2026-12-30 | 1.2.2 | 7 | 0/5 (0) | 6 | 0 | 1 | 0 | v1.2.0 | 121 | 16/14 | 451/180 | github.com (3/3), Google (2/2), pengheliu.github.io (1/1) | /PengheLiu/ContextFlow (14/12), /PengheLiu/ContextFlow/blob/main/docs/GETTING_STARTED.md (1/1) | CWS 1.2.2 LIVE + Edge Add-ons 1.2.2 LIVE (0) + Obsidian contextflow-reading 1.0.1 LIVE (17 DLs / 25 main.js) |
| 2027-01-02 | 2.0.0 | 8 | 0/5 (0) | 6 | 0 | 1 | 0 | v1.2.0 | 137 | 33/28 | 482/196 | github.com (5/5), Google (2/2), pengheliu.github.io (1/1) | /PengheLiu/ContextFlow (17/15), /PengheLiu/ContextFlow/issues (5/5) | CWS 2.0.0 LIVE (Dec 31, 8 users) + Obsidian 1.0.2 LIVE (32 DLs / 40 main.js) + GH 14d views doubled (33/28) |

## Column Legend

- **CWS Users**: Chrome Web Store 7-day rolling active install count (North Star public proxy).
- **CWS Rating**: `score/5 (reviewCount)` from public Chrome Web Store listing (`?hl=en`).
- **Open Issues / Open PRs**: Non-PR open GitHub issues and open pull requests counted separately.
- **Rel DLs**: Total asset download count across all assets of the latest GitHub Release (including installers, ZIPs, and `.sha256` checksums).
- **14d Views / Clones (T/U)**: GitHub 14-day rolling `Total/Unique` views and clones (note: clones include CI/mirrors; track Views & Referrers as human discovery).
