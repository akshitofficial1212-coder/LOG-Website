# Build Performance & Offline Report

Measured from `npm run build` on 2026-12-27.

## Bundle & Asset Budgets

| Metric | Measured | Budget | Status |
| --- | --- | --- | --- |
| Largest JS chunk (`index-BJGJ33C1.js`) | 211.9 KB gzip (725.1 KB raw) | < 400.0 KB gzip | PASS |
| Total JS (11 chunks) | 282.3 KB gzip (1042.0 KB raw) | — | — |
| Total CSS (1 files) | 24.0 KB gzip (142.0 KB raw) | — | — |
| Milestone emblems (18 files) | 138.8 KB | < 200.0 KB | PASS |
| README screenshots (3 files) | 695.0 KB | — | — |

## Heaviest Build Assets

| Asset | Raw | Gzip |
| --- | --- | --- |
| `index-BJGJ33C1.js` | 725.1 KB | 211.9 KB |
| `PassportScreen-CKX6esMv.js` | 144.2 KB | 30.4 KB |
| `index-f8bh0cO2.css` | 142.0 KB | 24.0 KB |
| `QuestMapScreen-B2SZqpMO.js` | 63.0 KB | 14.9 KB |
| `FamilyCircleScreen-DIEPYUQ1.js` | 53.4 KB | 11.8 KB |

## Offline Verification

Run `node scripts/offline-check.mjs` against a local `npm run build && npm start` server in an environment with Chromium + `puppeteer-core` to confirm service-worker offline reload persistence.
