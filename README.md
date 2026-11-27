# RumahLedger — Keluarga Hartono · November 2026

[![make.fun bounty](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/ancoyandi402-code/rumahledger-household-budget/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/ancoyandi402-code/rumahledger-household-budget/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

RumahLedger is the Hartono household's working budget book for November
2026 — two earners, $8,600 in, $5,675.53 out, 34.0% saved. It runs offline
in a desktop or phone browser from its own static files: no framework, no
build step, no network request, one system font.

## What it does

- **Overview** — "Safe to spend today" ($133.62) in large type, income /
  spent / saved at a glance, spending by envelope, a savings donut, bills
  still to pay, and the month's biggest spending.
- **Envelopes** — eight envelopes with progress bars and editable caps.
  Dining & Coffee is over by $26.15; Thanksgiving week did that.
- **Ledger** — all 42 November entries, filterable by envelope and earner,
  with add, edit and delete. Every total on the site follows any change.
- **Bills** — five bills with due dates, autopay flags and paid toggles,
  plus a savings-goals snapshot.
- **Goals** — three savings goals with progress bars and add-funds.
- **What-If Planner** — slide any envelope's planned spend and watch the
  projected savings rate and safe-to-spend answer back.
- **Split** — each earner carries the month in proportion to their income;
  the page shows who paid what and the one transfer that settles November.

## How the numbers work

Every figure is computed at runtime from `app/data.json` — the household's
November 2026 data file and the single source of truth. The page first
tries `fetch('data.json')`; opening the site straight from disk, where
`fetch()` fails, it falls back to an embedded copy of the same data, which
`tools/build.mjs` regenerates from `app/data.json` (run it after any data
change, and check it with `node tools/build.mjs --check`). Change one entry
and the totals, bars, charts, safe-to-spend and settle-up all move.

## Try it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
node tools/build.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` checks the data file against its embedded copy, checks the
screenshots against the caps, copies `app/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun
library (`vendor/makefun-frontend.ts`, the kit's copy, unchanged).

## Layout

- `app/index.html` — page shell and navigation
- `app/style.css` — the warm ledger-book design
- `app/data.json` — the November 2026 data (single source of truth)
- `app/embedded-data.js` — generated fallback copy of the data (do not edit)
- `app/data.js` — loading, state and every derived figure
- `app/charts.js` — hand-drawn SVG bars and donut
- `app/views.js` — the seven views
- `app/main.js` — routing and all interactions
- `main.ts` — the hand-in program
- `tools/build.mjs` — regenerates the embedded data copy
- `screenshots/` — four renders of the working site

## Entry

Built for the make.fun bounty
[Make the best household budget site](https://make.fun/bounty/best-household-budget-site-20261126-1457)
($50, 10 places at $5 each).
