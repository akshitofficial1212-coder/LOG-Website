# Build Performance & Offline Report

Measured from `npm run build` on 2026-12-27.

## Bundle & Asset Budgets

| Metric | Measured | Budget | Status |
| --- | --- | --- | --- |
| Largest JS chunk (`index-Dkv67F2O.js`) | 219.3 KB gzip (1041.1 KB raw) | < 400.0 KB gzip | PASS |
| Total JS (10 chunks) | 302.6 KB gzip (1444.9 KB raw) | — | — |
| Total CSS (1 files) | 26.3 KB gzip (185.9 KB raw) | — | — |
| Milestone emblems (19 files) | 115.0 KB | < 200.0 KB | PASS |
| README screenshots (3 files) | 695.0 KB | — | — |

## Heaviest Build Assets

| Asset | Raw | Gzip |
| --- | --- | --- |
| `index-Dkv67F2O.js` | 1041.1 KB | 219.3 KB |
| `PassportScreen-BXZH16qo.js` | 175.1 KB | 35.5 KB |
| `index-CfmcbODW.css` | 185.9 KB | 26.3 KB |
| `QuestMapScreen-J56v6CZv.js` | 89.1 KB | 18.7 KB |
| `FamilyCircleScreen-SMl03I_l.js` | 76.8 KB | 15.4 KB |

## Offline Verification

Run `node scripts/offline-check.mjs` against a local `npm run build && npm start` server in an environment with Chromium + `puppeteer-core` to confirm service-worker offline reload persistence.
