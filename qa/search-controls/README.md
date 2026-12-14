# Search controls — implementation and handoff

Date: 2026-12-08 (Asia/Bangkok)

- Owner: Codex, explicit user request following the search audit; SUCHA integration review retained.
- Branch: `codex/search-filter-ui`, source `87a4917`; refreshed `origin/develop` verified as ancestor before editing.
- Task / Scope: Simplify search frames and implement the reviewed search/filter usability fixes in the existing main app.
- Files changed: `css/appearance.css`; scoped search markup/handlers in `js/app.js`, `js/stock.js`, `js/project-workspace.js`, `js/cycle-notebook.js`, `js/ledger-preview.js`, `js/farm-calendar.js`, `js/workspace.js`; asset/cache versions in `index.html`, `collector.html`, `wallet-preview.html`, `sw.js`; task status and these QA artifacts, including the preceding `qa/search-controls-audit/` evidence.
- Commit: This handoff is included in the implementation commit (`fix: unify search controls and simplify filters`).
- Deployment: NOT_DEPLOYED. No push or production writes.
- Next action: Review the main-app local preview at `http://127.0.0.1:4203/`.

## Changes

- Search wrapper owns one background/border and a visible focus ring. Inner input is transparent with no additional border/outline. The wrapper is at least 48px tall, input text 16px, clear target 44×44px.
- Named search and clear controls support keyboard focus. Native and custom clear buttons do not overlap. Clearing reuses the existing input handler and restores input focus.
- Stock filters can be opened directly beside the search field on mobile; the existing filter dialog and accounting logic are unchanged.
- Project search matches name, code and plot/crop scope, intersects with status, shows a result count and a filtered-empty state. Filtering updates only the results so the unsent project brief is retained.
- History and ledger show result counts and a reset action when filtered. History reset preserves recorded/planned and table/date views; plot and crop-cycle context remains selected.
- The GPS hint on the plot list no longer resembles another input field.

## Search and filter checks

Tests use the existing synthetic local QA account through the main entry served on loopback. No new financial/activity records were saved during these checks.

| Surface | Observed browser result |
|---|---|
| Plots | `คะน้า` returns plot B, 1 of 3. Clear restores all 3. Computed input border 0px/background transparent, wrapper border 1px and clear target 44×44px. Final X icon rendered correctly after reload. |
| Crop cycles | `คะน้า` returns plot B's two cycles. Clear empties and refocuses the input. |
| Stock | `QA-60` finds the 60th synthetic material beyond the first page. Mobile `ตัวกรอง` opens the existing filter dialog directly. Clear restores the unfiltered list. |
| Projects | Lowercase `prj-2569-002` returns one active project. Selecting closed with that query returns zero with a filter-empty message. Reset returns all 3 projects. `แปลง A` returns one. Typed synthetic brief remains intact across search, status changes and reset, then was cleared without submission. |
| Activities | `ตรวจความชื้น` returns 1 task after the existing debounce. Named clear works. |
| Calendar | Same query shows one work item on 8 December in the mobile week view; clear control works. Calendar's visual readback is used because its accessibility snapshot omits the animated content region. |
| Plot materials | `QA` shows the original single fertilizer usage: 1 kg / 50 baht. Existing clear works with the new shared frame. |
| History | `ปุ๋ยตัวอย่าง` plus fertilizer type gives 1 of 72 recorded tasks, 1 kg / 50 baht. Reset restores all 72 and the original table view. |
| Ledger | Same query plus expense type gives 1 of 82 rows / 50 baht. Reset restores all 82 / 350 baht total. |
| Sales | Search typing/clear, input focus and frame verified on the empty QA sales dataset. Matching actual sale rows is not claimed. |

## Light/dark and responsive checks

Actual browser screenshots/readbacks at desktop 1440×1000 and responsive mobile 390×844. Temporary viewport override reset afterwards. Saved screenshots were inspected. No physical-device test claimed.

| Evidence | Coverage |
|---|---|
| [01](01-plots-desktop-dark.png), [02](02-plots-mobile-light.png), [13](13-plots-desktop-light-final.png) | Plot list: dark desktop search/focus, light mobile and final light desktop default frame |
| [03](03-cycles-mobile-light.png) | Crop-cycle search and focused frame on mobile |
| [04](04-stock-mobile-light.png) | Direct stock-filter entry beside mobile search; unfiltered view |
| [05](05-project-search-desktop-dark.png), [06](06-project-search-mobile-dark.png) | Project search in desktop/mobile dark layouts; keyboard focus on clear |
| [07](07-activity-mobile-dark.png), [08](08-calendar-mobile-light.png) | Activity and calendar results on mobile |
| [09](09-materials-desktop-dark.png), [10](10-history-mobile-dark.png) | Material/history search and filters |
| [11](11-ledger-desktop-dark.png), [12](12-sales-desktop-light.png) | Ledger results/reset and empty sales search |

## Cost, stock and incomplete data checks

`node qa/system-appearance/verify.cjs` — PASS against persisted local SQLite state using the shipped Pages `/api` and Worker handlers:

- Task count unchanged; fertilizer material cost still 50 baht.
- Plot A, crop cycle and linked project each report 250 baht (the same underlying costs in different views, not added together).
- Original stock 10 kg became 9 kg in the earlier recording test; it remains 9 kg after this UI/search work.
- All seven incomplete records remain unchanged.

This is an unchanged-data regression readback, not a new save/re-save transaction test. No cost/stock write path was modified. DATA_ONLY, SAFE_OFF and the same-origin API contract are preserved.

## Validation and limitations

- `npm run check`: 844 tests passed, 0 failed; `RELAY_VALIDATION_OK messages=9`.
- `git diff --check`: PASS (existing LF/CRLF conversion warnings only).
- Browser checks above cover the main search surfaces. No deployment, production account testing, physical phone, collector/wallet companion, market-price or every nested picker claim.
- The previous audit's broader activity-form simplification remains a separate design task; this change addresses search/filter controls.
- Blocked / Risks: No blocker in this scope. Shared UI and stock/sales search markup retain SUCHA/integration-owner review. Existing native scrolling, transitions and financial confirmation flows are unchanged.
