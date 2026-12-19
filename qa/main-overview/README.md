# Main farm overview refresh — 2026-12-08

Implements the user's desktop/mobile references in the main `index.html` entry. Previous isolated Magic UI copy remains on `codex/magic-overview-copy` at `4946c75`. Uses the existing main renderer and shared actions; no React bundle or new backend is added to the production entry.

## Local preview

Run `node qa/main-overview/serve-backend.mjs` from the repository, then open <http://127.0.0.1:4202/>. The loopback-only server serves the main frontend, shipped Pages `/api` proxy and Worker handlers against synthetic SQLite/R2 adapters. Session, database and baseline are under ignored `.private/`; do not publish them. Service-worker registration is stripped from the QA HTML response only.

The fixture reuses the previous overview fixture: three plots, two active projects, five tasks on 8 December 2026, two overdue tasks and seven incomplete records in a closed integrity project. Dates are fixed test data, not application defaults. Refreshing the app never reseeds the QA database.

## Changes

- Bordered summary cards, week strip, plot filter and overdue shortcut.
- Desktop: today/projects above upcoming/active plots. Mobile: today, upcoming, projects and plots, with fixed record navigation.
- Single recording inherits selected day/plot through the existing form. Central scope and optional planned times remain supported.
- Batch recording remains accessible through the three-dot menu, including its existing saved-draft behavior.
- One canonical plan-progress bar per project. Missing plans have no percentage; partial/failed work stays separate from completed work.
- Collapsed whole-farm finance explicitly includes central activity costs and excludes product sales, using `ytdFinance`.
- Existing task, project, plot, cycle and record handlers remain authoritative. No ledger, stock or API calculation code changed.

## Validation

- `npm run check`: **836 passed**, zero failed; relay **9 messages passed**.
- Focused overview tests: **18 passed**, including plot/day selection, central scope, read-only rendering, missing plan progress, material review and idempotent cost/stock behavior.
- Pages release assembly and verification: PASS (`scripts/build-pages.mjs`), including asset references, same-origin proxy and fail-closed missing binding.
- Desktop 1536 × 1024; mobile 390 × 844 and 360 × 800. No horizontal overflow in the narrow-phone next-week/empty state. Light and dark inspected.
- Mobile UI: selected plot A and 11 December; record form prefilled plot A, active cycle and date. Closed without saving.
- Material circle opened review. Blank quantity rejected visibly. Discarded the unsaved edit; task remained planned and stock stayed 10.
- Confirmed 1 kg at 50 baht; awaited API acknowledgement, reloaded, re-saved the same record unchanged and reloaded again. Project progress became 7/10 (70%).
- Visible project cost **250 baht**, whole-farm activity cost **350 baht**, stock **9 kg**, stock value **450 baht**.
- `node qa/main-overview/verify.cjs`: persisted-state PASS: one record, one 50-baht addition to plot/cycle/project, no duplicate task, stock 10 → 9, seven incomplete records unchanged apart from existing empty-field normalization.
- Batch entry, mobile menu, date/week selection, overdue expansion, project link and original stock/settings navigation verified.

## Evidence and limits

`desktop-final.jpg`, `mobile-final.jpg`, `mobile-viewport.jpg`, `mobile-dark.jpg` are unedited browser captures with synthetic data. A full-page mobile capture naturally retains the fixed navigation at the original viewport bottom; use `mobile-viewport.jpg` for its actual position. `previous-design-qa.md` preserves the earlier copy's report.

This is local browser and shipped-handler validation, not a physical-phone or production test. No real farm data or missing values were entered. Deployment: **NOT_DEPLOYED**. DATA_ONLY / SAFE_OFF retained.
