# FARMULTIMATE Collaboration Status

## Task lock — STOCK-COUNT-REPORT

- Owner Codex on `codex/stock-count-report` from deployed `53763ee7`, with SUCHA integration review.
- Scope covers stock count history comparison, Excel and print in `js/stock-count-report.js`, `js/stock-count.js`, `css/stock-count.css`, version references in `index.html` and `sw.js`, and focused report tests.
- Follow-up READY_FOR_REVIEW, NOT_DEPLOYED from `582594cc` (PR #39), same scope and lock. Show the original pre-count balance and discrepancy separately from today's comparison. Read-only history, Excel and print. `npm run check` passed 920 tests and 9 relay checks. Local synthetic UI readback at 1280, 390 and 320 px covered the round shortcut, both discrepancy filters and missing counts. Confirmed 10 before, 8 counted, -2 discrepancy, 7 current and -1 vs count in the browser and XLSX with openpyxl. Print tested with a simulated dialog.
- Initial release checks at `582594cc`: `npm run check` passed 918 tests and 9 relay checks. Local mock preview readback at 1280, 390 and 320 px covered count history, a filtered two-product comparison, signed differences and an uncounted field. Verified the XLSX output independently with openpyxl on 5 and 123 products including numeric dates, partial counts, print titles and page setup. Browser download completion and physical print remain unconfirmed. Automated print testing covered filtering, escaping and cleanup.

## Task lock — SPRAY-MULTIPLE-CYCLES

- Owner Codex on `codex/spray-multiple-cycles` from the deployed `3a08197f`, with SUCHA integration review.
- Scope covers activity target selection, area and stock allocation validation, review and receipt wording, CSS, version references and focused QA.
- READY_FOR_REVIEW. NOT_DEPLOYED. Mobile preview at 390 px used synthetic data to select two rounds on one plot, reject excess area, review two proportional shares, and save to both rounds with one combined stock deduction. `npm run check` passed 913 tests and 9 relay checks.

## Task lock — FARM-UX-FOLLOWUP

- Owner Codex on `codex/farm-ux-followup` from the deployed `031f3d36`, with SUCHA integration review.
- Scope covers the mobile shell, overview, plot and project entry points, stock tools, reports, motion, version references and focused QA.
- READY_FOR_REVIEW. NOT_DEPLOYED. `npm run check` passed 910 tests and 9 relay checks. Browser readback with sample data covered seven main pages at 1440 px and 320 px dark, plus 390 px interaction checks for menu, future-date recording, project filters, plot action, stock tools, report month, Tab order, and first-open versus reduced chart motion.

## Task lock — FARM-OVERVIEW-COMPACT

- Owner Codex on `codex/farm-overview-compact` from the deployed `6d6b9aea`. SUCHA integration review.
- Scope covers overview display only, including `js/farm-overview.js`, `css/workspace-design.css`, versions in `index.html` and `sw.js`, and focused overview regression tests.
- READY_FOR_REVIEW. NOT_DEPLOYED. `npm run check` passed 909 tests and 9 relay checks. Local browser readback at 1440, 944, 390 and 320 pixels confirmed the desktop columns, mobile chart expansion and range, and the empty-day plan date. Crop age checked in both themes and multiple rounds covered by the overview tests.

## Task lock — FARM-WORKSPACE-REFRESH

- Owner Codex on `codex/farm-ui-reading`, continuing the local workspace design from 44d0ca84. SUCHA integration review.
- Scope includes screen appearance, shared navigation and motion, overview, activities, plots, projects, inventory count, sales, reports, entry screens, guide, index.html and sw.js asset references, tests and QA.
- READY_FOR_REVIEW. NOT_DEPLOYED. Local demo only. See qa/field-workspace/README.md for the 15-page readback, limits, 908 tests and 9 relay checks. Accounting, sync, printed documents and hardware contracts unchanged.

## Task lock — FARM-UI-SYSTEM

- Owner: Codex, branch `codex/farm-ui-reading` continuing local preview d4546bf7. SUCHA review for integration.
- Scope: shared design tokens, workspace and public UI, secondary screens, chart and report presentation, version references, QA and local fixtures. Keep source accounting, print, worker contracts and control state intact.
- Status: READY_FOR_REVIEW. NOT_DEPLOYED. Preview only. Screen evidence and limits in qa/farm-ui-system/README.md. npm run check passed 905 tests and 9 relay checks.

## Task lock — FARM-UI-READING

- Owner: Codex. Branch: `codex/farm-ui-reading` from `7ff06bf` (current Pages UI, includes develop). SUCHA integration review for shared files.
- Scope: Thai working UI typography, navigation and layouts across desktop and mobile, overview, landing, card motion, stock toolbar, scoped CSS and version references, demo and QA. Preserve accounting, API and print contracts.
- Status: READY_FOR_REVIEW. Local preview only, NOT_DEPLOYED. No remote changes.
- Validation: 899 tests, 9 relay messages and browser readbacks in `qa/farm-ui-reading/README.md`.

## Task lock — STOCK-COUNT-EDIT-HISTORY

- Owner: Codex; branch: `codex/stock-count-edit-history`, based on `7bc2429` (stock-count after saved history). SUCHA retains integration review for shared asset versions.
- Scope / lock: Add a safe correction path from saved stock-count history, preserving the original audit record and guarding stock balance changes from intervening movements. Files: `js/stock-count-core.js`, `js/stock-count.js`, `css/stock-count.css`, stock-count tests, scoped QA, plus stock-count versions in `index.html` and cache version in `sw.js`.
- Status: COMPLETE_LOCAL. Final `npm run check` passed 897/897 and relay validation 9/9. Synthetic browser QA confirmed an applied correction and audit trail on desktop and 390px mobile with no horizontal overflow. No production stock count or correction was submitted. See `qa/stock-count-edit-history/README.md`.
- Deployment: DEPLOYED to Cloudflare Pages production at `https://farmultimate-solutions.pages.dev/` after the user's explicit request to put this feature on the main website. Source commit `d153fdda9e0c124a05a641616daf6f3085257521`; deployment `9cd1d9ea-0f8c-47c1-ad70-acda3e446576`; immutable URL `https://9cd1d9ea.farmultimate-solutions.pages.dev/`. Canonical and immutable asset readback matched the validated artifact; same-origin API, document capability and `SAFE_OFF` passed after release. Git `master`/`develop` were not pushed or merged; draft PRs #32–34 remain in review. No production stock count or correction was submitted.

## Task lock — STOCK-COUNT-AFTER-HISTORY

- Owner: Codex; branch: `codex/stock-count-after-history`, based on released stock-count branch `9400af6`. SUCHA retains integration review for shared asset versions.
- Scope / lock: Add a direct path from stock-count form/history to select positive-balance products that have no saved count history, with a separate all-positive view. Confirming a physically empty product starts a new zero-only count round and uses the existing review, reservation, stale-snapshot and apply checks. Preserve previous count records and untouched product balances. Files: `js/stock-count.js`, `css/stock-count.css`, stock-count UI tests, scoped QA, plus stock-count versions in `index.html` and cache version in `sw.js`.
- Status: COMPLETE_LOCAL. `npm run check` passed 892/892 and relay validation 9/9; focused stock tests passed 18/18. Synthetic local browser QA showed the selected item alone in variance review and no horizontal overflow at 390px. No production stock data was submitted. See `qa/stock-count-after-history/README.md`.
- Deployment: NOT_DEPLOYED. The earlier `APPROVE_PRODUCTION_DEPLOY` was tied to source commit `725247c`; this follow-up needs its own release approval.

## Task lock — STOCK-COUNT-MISSING-ZERO

- Owner: Codex; branch: `codex/stock-count-missing-zero`, based on stock-count category branch `3621322`. SUCHA retains shared integration review.
- Scope / lock: In stock-count review, list products with positive balance and no entered count across all categories. Require explicit item selection and a confirmation before adding both zero fields to the draft. Review and final apply use the existing stock count checks and preserve an audit label. Untouched and partially counted products retain their balances. Files: `js/stock-count-core.js`, `js/stock-count.js`, `css/stock-count.css`, `tests/stock-count-ui.test.cjs`, scoped QA, and stock-count asset versions in `index.html` plus cache version in `sw.js`.
- Status: RELEASED. `npm run check` passed 891/891 tests and relay validation 9/9. The synthetic QA browser review showed an explicit confirmation and the selected product changing from 20 to 0 in the draft, while two unselected products remained in the uncounted list. At 390px, the review had no horizontal overflow. No count was submitted in the browser.
- Deployment: DEPLOYED after the user's `APPROVE_PRODUCTION_DEPLOY` for source commit `725247c59251572fc5a75d8d4051e93000dd6a19`. Cloudflare Pages production deployment `63dec567-3769-4b1b-98f5-21c8bc1707f0` serves `https://farmultimate-solutions.pages.dev/`; immutable URL `https://63dec567.farmultimate-solutions.pages.dev/`. `index.html`, `sw.js`, both stock-count JS files and CSS matched the validated artifact at both URLs with correct MIME types. Same-origin API health, project file capability and `SAFE_OFF` passed after release. No production account stock count was submitted. Git `master` and `develop` were unchanged; integration review remains pending in PR #32. The separate `flytechfarm` Workers Build failure was traced to its root build command lacking a Worker entry point; no Worker setting was changed.

## Task lock — STOCK-COUNT-CATEGORY-FILTER

- Owner: Codex; branch: `codex/stock-count-category-filter`, based on released stock-count feature branch `df35c17`. SUCHA retains shared integration review.
- Scope / lock: Filter the stock-count list by the category stored on each product, including a no-category choice and scoped category counts. Preserve all draft entries when changing filters and reveal hidden validation errors. Files: `js/stock-count.js`, `css/stock-count.css`, `tests/stock-count-ui.test.cjs`, scoped QA, and the stock-count asset versions in `index.html` plus cache version in `sw.js`.
- Status: RELEASED. `npm run check` passed 887/887 tests and relay validation 9/9; category filter tests and scoped QA are in `qa/stock-count-category-filter/README.md`.
- Deployment: DEPLOYED on 2026-12-18 under the user's explicit request. Cloudflare Pages production `https://farmultimate-solutions.pages.dev/`, immutable `https://9e3a9a0f.farmultimate-solutions.pages.dev/`, code commit `ea23ae9167daf352d2203a012df120b39bfb7a21`. `index.html`, `sw.js`, `js/stock-count.js` and `css/stock-count.css` matched the validated artifact byte-for-byte at both URLs with correct MIME. Same-origin API, document capability and SAFE_OFF passed. QA-account browser readback on production showed the category filter and three fertilizer rows; 390px viewport had no horizontal overflow. No count was submitted. Git `master` and `develop` were unchanged; integration review remains pending.

## Task lock — STOCK-COUNT-CLARITY-20261218

- Owner: Codex for the requested stock count validation fix; SUCHA retains shared integration review.
- Branch: `codex/stock-count-clarity-20261218`. Source: released medicine-withdrawals runtime `5714495`; `origin/develop` is an ancestor. Depends on PR #31.
- Scope / lock: Count a subset of products across separate rounds; independently count sealed and opened stock, with blank fields retaining their existing balances and explicit zero meaning counted as none. Show which fields were counted in review/history, and keep filtering and removal from the current draft. Files: `js/stock-count-core.js`, `js/stock-count.js`, `css/stock-count.css`, stock-count tests, `index.html`, `sw.js`, and scoped QA. Shared hotspots: only the stock-count asset versions in `index.html` and shell cache version in `sw.js`.
- Status: RELEASED with optional opened quantity and batch-count UX. Validation and browser evidence in `qa/stock-count-clarity-20261218/README.md`.
- Deployment: DEPLOYED on 2026-12-18 under the user's explicit deploy request. Cloudflare Pages production URL `https://farmultimate-solutions.pages.dev/`, immutable URL `https://d154bd09.farmultimate-solutions.pages.dev/`, from code commit `0b9b255842e22538675c639b7a78b79106d3685a`. `index.html`, `sw.js`, both stock-count JS assets, and stock-count CSS matched the validated artifact byte-for-byte at both URLs with correct MIME types. Same-origin API, document capability, and SAFE_OFF passed after release. Git `master` and `develop` were unchanged; integration review remains pending.

## Task lock — MEDICINE-WITHDRAWALS-20261217

- Owner: Codex for the requested medicine bottle withdrawals; SUCHA retains shared integration review.
- Branch: `codex/medicine-withdrawals-20261217`. Source: `324a6ac` (stock-count feature branch); `origin/develop` is an ancestor. Depends on stock-count integration.
- Scope / lock: Explicit medicine issue ledger, whole-package stock cut at issue, issued-balance consumption in activities without a second stock cut, history, Lark import protection and UI. Files: `js/data.js`, `js/app.js`, `js/stock.js`, `js/stock-issue.js`, `js/stock-withdrawals.js`, `js/lark.js`, `js/workspace-flows.js`, `js/project-work-entry.js`, `css/stock-withdrawals.css`, `index.html`, `sw.js`, `scripts/serve-projects.mjs`, tests and scoped QA. Shared hotspots are locked to this task for the feature branch only.
- Status: COMPLETE_LOCAL. `npm run check` passed 881 tests and relay validation 9/9; Pages artifact verified. Synthetic desktop/mobile preview and stock arithmetic readback passed; no production data changed. See `qa/medicine-withdrawals-20261217/README.md` for verification and limits.
- Deployment: NOT_DEPLOYED. This request did not authorize a production release.

## Task lock — STOCK-COUNT-20261217

- Owner: Codex for the requested medicine stocktaking; SUCHA retains shared integration review.
- Branch: `codex/stock-count-20261217`. Source: released runtime `b67845b`, with `origin/develop` as an ancestor.
- Scope / lock: Count sealed and opened medicine stock against current balances, review differences, save an audit record, optionally apply inventory corrections without changing farm costs, and offer Lark quantity preservation for counted items. Files: `js/stock.js`, `js/lark.js`, new stock-count modules/styles/tests, `index.html`, `sw.js`, and scoped QA. Shared hotspots: `index.html`, `sw.js`.
- Status: COMPLETE_LOCAL. `npm run check` passed 875 tests and relay validation 9/9. Synthetic count and save tests passed. A follow-up local browser readback covered 388px and 1440px widths and the variance review; the test draft was reset. No production records were written. See `qa/stock-count-20261217/README.md`.
- Deployment: NOT_DEPLOYED. Production deployment is not in scope of the current request.

## Task lock — OVERVIEW-CROP-AGE-20261214

- Owner: Codex for the requested crop-age design on the farm overview; SUCHA retains shared integration review.
- Branch: `codex/overview-crop-age-20261214`. Source: plot-area runtime `0922a09`, with `origin/develop` as an ancestor. Depends on plot-area PR #27.
- Scope / lock: Show the age of each active crop cycle on the overview, including multiple crops in one plot and unknown or future start dates. Files: `js/farm-overview.js`, `css/farm-overview.css`, `tests/farm-overview.test.cjs`, `index.html`, `sw.js`, and scoped QA evidence. Shared hotspots: `index.html`, `sw.js`.
- Status: RELEASED. `npm run check` passed 868 tests and relay validation 9/9. Synthetic overview readback verified desktop and 390/320px mobile in light and dark themes. Production readback in the signed-in QA account showed four crop-age labels at 390px, no horizontal overflow and no console errors. No account data, stock, finance, or crop-cycle dates were changed. Draft PR #29 to `develop` remains open for SUCHA review and depends on PR #27; the independent `Workers Builds: flytechfarm` check failed while both `npm-check` jobs passed.
- Deployment: DEPLOYED on 2026-12-14 under the user's explicit main-site request. Cloudflare Pages production deployment `3205e586-6491-484f-bdc7-bf2fe0f18f01` at `https://farmultimate-solutions.pages.dev/`, built from code commit `20b5be99304adfb584487b1b3bc1dfaee9e41eeb`; Git `master` and `develop` were unchanged. The four changed public assets matched the validated artifact byte-for-byte on the immutable and canonical URLs with correct MIME types. Same-origin API health, project document capability and SAFE_OFF passed after release. See `qa/overview-crop-age-20261214/DEPLOYMENT-20261214.md`.

## Task lock — PLOT-AREA-SPLIT-20261210

- Owner: Codex for the user-requested division of one physical plot among concurrent crops; SUCHA retains integration review.
- Branch: `codex/plot-area-split-20261210`. Source: released runtime `53fb9f21d4a1a056b2038378bc2597813f37f3ad`; `origin/develop` is an ancestor. Depends on project layout PR #26.
- Scope / lock: Optional area per crop cycle with legacy fallback, active-area validation, plot and cycle detail UI, task area defaults, cycle-specific share read model, tests, asset versions and visual QA. Shared hotspots: `js/app.js`, `js/data.js`, `worker/src/lark.js`, `index.html`, `sw.js`.
- Status: RELEASED. Existing plot/cycle/task IDs, saved financial records, and historical areas remain unchanged until explicitly edited. `npm run check` passed 867 tests and relay validation 9/9; Pages artifact validated. In the user's local preview, a 4-rai synthetic plot accepted kale 2 rai and corn 2 rai, rejected a 3-rai over-allocation, and displayed 4 rai used / 0 remaining. Light and dark readback at 390px, narrow 320px, and desktop 1440px showed no page overflow. Production API health passed before and after release. Draft PR #27 remains open for integration review; #25 and #26 remain draft.
- Deployment: DEPLOYED on 2026-12-10 under the user's explicit main-site request. Cloudflare Pages production deployment `03cb19bd-ec69-4116-a596-436e27348a21` at `https://farmultimate-solutions.pages.dev/`, from runtime `46ba5511dd5859bc0b9e9c6cd87c74991bd30b3f`. Production `index.html`, `sw.js` and six changed JS assets matched the artifact byte-for-byte with correct MIME types. Signed-in QA-account browser readback confirmed the plot action and cycle area on desktop and 390px phone view, without document overflow or console errors. No production account records were written; Git `master` and `develop` remain unchanged. See `qa/plot-area-split-20261210/README.md`.

## Task lock — PROJECT-CARD-FIT-20261210

- Owner: Codex for the requested project-page layout repair; SUCHA retains shared integration review.
- Branch: `codex/project-card-fit-20261210`. Source: released runtime `543172f9526d8442549f29b664dee20f15d80f1a`, with `origin/develop` as ancestor.
- Scope / lock: Equal-size project preview cards and filter controls, consistent proposal detail actions and metrics at responsive widths, asset/cache versions, and visual QA. Shared hotspots: `index.html`, `sw.js`.
- Status: RELEASED. The live readback at 390px found all four preview cards 310px high, four detail actions 172x60px, three full-width detail metric rows, and no horizontal page overflow. At 829px, preview cards were 282px high and detail metrics were three equal columns. `npm run check` passed 859 tests and relay validation 9/9. The theme's higher-specificity 44px button minimum was corrected in this scoped release.
- Blocked / Risks: Draft PR #26 still needs integration review; its two `npm-check` runs passed and the independent existing `Workers Builds: flytechfarm` check failed. Production same-origin API, document capability, and SAFE_OFF health passed. No account data was written during visual QA.
- Deployment: DEPLOYED on 2026-12-10 at `https://farmultimate-solutions.pages.dev/` from runtime `53fb9f21d4a1a056b2038378bc2597813f37f3ad`. Cloudflare deployment `05bd127c-06d5-4218-b7d9-c97db75fa51c`; Git `master` and `develop` were not changed. See `qa/project-card-fit-20261210/README.md`.

## Task lock — LIVE-AUDIT-MOBILE-20261210

- Owner: Codex for the requested audit corrections; SUCHA retains shared integration review.
- Branch: `codex/live-audit-fixes-20261210`. Source: `46a135081d9995e7f7783718898238547f40fdb1`; `origin/develop` is an ancestor.
- Scope / lock: Mobile crop notebook numbers, report tables and income review, activity drafts and entry label, project composer and progress counts, wallet navigation, release metadata, scoped styles, tests and QA. Shared hotspots: `js/app.js`, `index.html`, `sw.js`.
- Status: RELEASED. `npm run check` passed 859 tests and nine relay messages; Pages build verified. Production browser readback at 390px covered crop totals in light and dark modes and report finance tables in dark mode.
- Blocked / Risks: SUCHA integration review and PR checks remain outstanding. The existing wallet destination was not exercised in the live browser. External wallet navigation is a temporary exception to the one-origin target architecture.
- Deployment: DEPLOYED on 2026-12-10 at `https://farmultimate-solutions.pages.dev/` from runtime `543172f9526d8442549f29b664dee20f15d80f1a`, under the user's deploy request. Cloudflare deployment `3a04dc03-87f0-4674-bb16-1da80869bf25`; see `qa/live-audit-mobile-20261210/DEPLOYMENT-20261210.md`. Git `master` and `develop` were not changed.



## Task lock — COMPACT-SCREEN-LAYOUT-20261208

- Owner: Codex for the requested screen typography and layout. SUCHA retains shared integration review.
- Branch: `codex/compact-screen-layout`. Source: `dba39cf`, with refreshed `origin/develop` as ancestor.
- Task / Scope: Standardize compact page and card titles, align the overview columns, and fit long text and action groups on desktop and mobile across the farm workspace.
- Files / lock: Shared screen CSS, overview markup and styles, guide typography, entry/cache versions, synthetic visual QA. No competing active lock.
- Status: COMPLETE_LOCAL. Verified 15 main views at 1440 and 320 pixels, calendar and report tabs, guide, and synthetic long text in plot/project/activity details and the task dialog. `npm run check` passed 857 tests and validated nine relay messages.
- Commit: Local branch HEAD containing this handoff. Evidence in `qa/compact-screen-layout/README.md`.
- Blocked / Risks: Visual tests used responsive browser viewports and synthetic preview records.
- Deployment: NOT_DEPLOYED.
- Next action: Review the compact overview in the local preview.

## Task lock — LIGHT-GLASS-FRAMES-20261208

- Owner: Codex for the requested light appearance follow-up. SUCHA retains shared integration review.
- Branch: `codex/light-glass-frames`. Source: `69e5a03`, with refreshed `origin/develop` as ancestor.
- Task / Scope: Give the light-mode dashboard and navigation visible frosted panel edges and separate nested cards while retaining readability and dark appearance.
- Files / lock: `css/appearance.css`, main stylesheet version in `index.html`, service worker cache version and visual QA. No competing active lock.
- Status: COMPLETE_LOCAL. Browser verified light panel edges on the overview and reports at 1440 × 1000 and 390 × 844, and checked the dark appearance and the 320-pixel overview. `npm run check` passed 857 tests and validated nine relay messages.
- Commit: Local branch HEAD containing this handoff. Evidence in `qa/light-glass-frames/README.md`.
- Blocked / Risks: Visual checks used the local synthetic preview.
- Deployment: NOT_DEPLOYED.
- Next action: Review the light overview in the local preview.

## Task lock — SOFT-LIGHT-SURFACES-20261208

- Owner: Codex for the requested appearance fix. SUCHA retains shared integration review.
- Branch: `codex/soft-light-surfaces`. Source: `f24f71a`, with refreshed `origin/develop` as ancestor.
- Task / Scope: Soften the shared light palette for the overview, reports and other app screens. Keep functional contrast and the existing dark palette.
- Files / lock: `css/appearance.css`, `js/appearance.js`, manifest and version references in the main/companion entries and service worker, visual QA. No competing active lock.
- Status: COMPLETE_LOCAL. Browser verified softened light colors on overview and reports at 1440 × 1000 and 390 × 844, with dark palette also checked. `npm run check` passed 857 tests and validated nine relay messages.
- Commit: Local branch HEAD containing this handoff. Evidence in `qa/soft-light-surfaces/README.md`.
- Blocked / Risks: Visual checks used the local synthetic preview.
- Deployment: NOT_DEPLOYED.
- Next action: Review the light overview in the local preview.

## Task lock — REPORTS-DASHBOARD-20261208

- Owner: Codex, user-authorized analytics work. SUCHA retains integration review.
- Branch: `codex/reports-dashboard`. Source: `abd0850`, with refreshed `origin/develop` as ancestor.
- Task / Scope: Replace the old reports dashboard with farm, shop/stock, and work/project views, filterable charts, exact totals, and links to original records.
- Files / lock: Scoped analytics routing in `js/app.js`, new reports module and stylesheet, ledger drill-down filters, entry/cache versions, report regressions and synthetic QA. No active competing lock.
- Status: COMPLETE_LOCAL. Three report views, canonical totals, monthly and plot/cycle filtering, ledger drill-down, and reload verified in the browser. Desktop light and mobile dark screenshots. `npm run check`: 857 passed; relay 9 passed.
- Commit: Local HEAD on this branch after the handoff. Evidence in `qa/reports-dashboard/README.md`.
- Blocked / Risks: Browser checks used synthetic data. Seven incomplete records were left unedited.
- Deployment: NOT_DEPLOYED.
- Next action: Review the reports in the local preview at `http://127.0.0.1:4216/`.

## Task lock — SHARED-DATE-PICKER-20261208

- Owner: Codex, user-authorized date control and theme refinement. SUCHA retains shared integration review.
- Branch: `codex/shared-date-picker`. Source: `04added`, with refreshed `origin/develop` as ancestor.
- Task / Scope: Open date selection from the full field and share a themed calendar across the farm app, collector and wallet preview.
- Files / lock: Shared date UI module and stylesheet, shared appearance field tokens, activity date limits in `js/app.js`, entry asset references, service worker cache, tests and QA evidence. No active competing lock.
- Status: COMPLETE_LOCAL. Full-field opening, date limits, optional clear, keyboard, and desktop/light and mobile/dark layouts verified. `npm run check`: 854 passed, relay 9 passed.
- Commit: Local HEAD on this branch after the handoff. Evidence in `qa/shared-date-picker/README.md`.
- Blocked / Risks: Companion entry wiring checked. Visual workflow checks used the main app in the local synthetic account.
- Deployment: NOT_DEPLOYED.
- Next action: Verify date selection and responsive theme in the local preview.

## Task lock — ACTIVITY-FORM-LAYOUT-20261208

- Owner: Codex, user-authorized Farm activity form refinement; SUCHA retains integration review.
- Branch: `codex/activity-form-layout`; source `e16ec06`, with refreshed `origin/develop` as ancestor.
- Task / Scope: Reorder the add-activity form, simplify plot and project controls, and clarify review actions. Retain existing workflow, draft, stock and cost rules.
- Files / lock: `js/task-wizard.js`, `js/projects.js` project guidance, scoped `css/project-workspace.css`, asset versions in `index.html` and `sw.js`, draft regression test and QA evidence. No competing active lock.
- Status: COMPLETE_LOCAL. Desktop and mobile browser screenshots and readbacks passed. Multi-plot review, project suggestions, validation and draft restoration verified with synthetic records. `npm run check`: 852 passed, relay 9 passed.
- Commit: local HEAD on this branch after the handoff. See `qa/activity-form-layout/README.md`.
- Blocked / Risks: No blockers. Browser QA stopped at review and did not submit activity records.
- Deployment: NOT_DEPLOYED.
- Next action: Verify the revised add-activity form in the local preview.

## Task lock — TASK-DETAIL-READABILITY-20261208

- Owner: Codex, user-authorized activity detail readability; SUCHA shared integration review retained.
- Branch: `codex/task-detail-readability`; source `d67dd54`, refreshed `origin/develop` verified as ancestor.
- Task / Scope: Improve the activity detail hierarchy: context, dates, actual/planned money, material quantities, evidence and action priorities. Preserve canonical records and guarded completion handlers.
- Files / lock: scoped `App.viewTask` presentation and helpers in `js/app.js`, `css/appearance.css`, focused presentation tests; asset versions in `index.html`, `collector.html`, `wallet-preview.html`, `sw.js`; QA evidence and this handoff. No competing active lock.
- Status: COMPLETE_LOCAL — activity context and actual date/cost cards, larger material quantities, expandable cost breakdown and secondary actions; pending amounts and supported materials remain distinct. Desktop/mobile light/dark screenshots and 320px overflow/48px button checks PASS. `npm run check`: 852 PASS, relay 9 PASS. Evidence: `qa/task-detail-readability/README.md`.
- Commit: local HEAD on `codex/task-detail-readability` after this handoff; exact hash reported in the final response.
- Deployment: NOT_DEPLOYED. No production or hardware work; seven incomplete records remain unedited.
- Next action: Review the updated activity detail in the local preview at `http://127.0.0.1:4203/`.

## Task lock — PLOT-TABS-MOTION-20261208

- Owner: Codex, user-authorized edit alignment and Aviro-style plot tabs; SUCHA integration review retained.
- Branch: `codex/plot-tabs-motion`; source `05d066c`, refreshed `origin/develop` verified as ancestor.
- Task / Scope: Align history evidence/edit controls independently of label length; replace rectangular plot tabs with one rounded track and stretching/sliding selection, with reduced-motion and responsive behavior.
- Files / lock: scoped `css/appearance.css`, `js/cycle-notebook.js`, plot-tab render/mount hooks in `js/app.js`, new presentation-only tab module/tests, asset references/cache in `index.html`, `collector.html`, `wallet-preview.html`, `sw.js`; QA evidence and this handoff. No overlapping active owner lock. No accounting, inventory, data-write, API or hardware changes.
- Status: COMPLETE_LOCAL — fixed evidence/edit grid with 72×44 edit buttons; rounded plot track with stretching/sliding selection and press feedback. Desktop/mobile light/dark browser readbacks and screenshots PASS, including 1024px and 320px widths; keyboard focus and Calm mode verified. `npm run check`: 848 PASS, relay 9 PASS. Evidence: `qa/plot-tabs-motion/README.md`.
- Commit: local HEAD on `codex/plot-tabs-motion` after this handoff; exact hash reported in the final response.
- Deployment: NOT_DEPLOYED; seven incomplete records remain unedited. DATA_ONLY / SAFE_OFF retained.
- Next action: Review the updated plot page in the local preview at `http://127.0.0.1:4203/`.

## Task lock — PLOT-HEADER-ACTIONS-20261208

- Owner: Codex, user-reported plot header and history-action screenshots; SUCHA integration review retained.
- Branch: `codex/plot-header-actions`; source `81eb125`, refreshed `origin/develop` verified as ancestor. Prior palette/search work preserved.
- Task / Scope: Restore plot-header inner spacing and hierarchy; give compact text buttons a modest corner radius while keeping touch targets. Keep existing data and recording flows.
- Files / lock: scoped `css/appearance.css`, CSS asset versions in `index.html`, `collector.html`, `wallet-preview.html`, cache version `sw.js`; scoped QA evidence and this handoff. No conflicting active owner lock; no transaction, API, schema or hardware changes.
- Status: COMPLETE_LOCAL — plot-header padding restored to 24px desktop / 16px mobile with aligned title/icon and responsive metadata; compact text buttons have 10px corners and 44px targets, table action column fits both controls on desktop, back chevron points left. Browser screenshots/readbacks PASS; 844 tests and relay 9 PASS. Evidence: `qa/plot-header-actions/README.md`.
- Deployment: NOT_DEPLOYED. No record writes; seven incomplete records remain unedited by this task. DATA_ONLY / SAFE_OFF retained.
- Next action: Review the corrected plot page in the local preview at `http://127.0.0.1:4203/`.

## Task lock — PINE-NEUTRAL-THEME-20261208

- Owner: Codex, explicit user selection of the grey + pine palette; SUCHA retains shared integration review.
- Branch: `codex/pine-neutral-theme`; source `3e7b9b5`, refreshed `origin/develop` verified as ancestor. Completed search/filter work preserved.
- Task / Scope: Neutral grey light surfaces and charcoal dark surfaces, pine green accents, consistent input/card boundaries, reduced large green/gradient areas. Existing recording and theme/motion behavior retained.
- Files / lock: `css/appearance.css`, browser/PWA theme colors in `js/appearance.js`, `manifest.json`, stylesheet/cache versions in `index.html`, `collector.html`, `wallet-preview.html`, `sw.js`; scoped QA artifacts and this handoff. No competing active lock; no business logic, API, schema, cost/stock write or hardware changes.
- Status: COMPLETE_LOCAL — opaque grey/white light surfaces, charcoal dark surfaces and pine accents implemented. Inputs/search/focus, project progress, overview plot cards and ledger semantic amounts use the shared palette. Desktop/mobile screenshots and computed-style readbacks verified; 844 tests and relay 9 PASS. Evidence and limitations: `qa/pine-neutral/README.md`.
- Deployment: NOT_DEPLOYED; seven incomplete records remain unchanged; DATA_ONLY / SAFE_OFF and same-origin API retained.
- Next action: Review the main-app local preview at `http://127.0.0.1:4203/`.

## Task lock — SEARCH-FILTER-UI-20261208

- Owner: Codex, explicit user request following the search/filter audit; SUCHA retains shared integration review.
- Branch: `codex/search-filter-ui`; source `87a4917`, refreshed `origin/develop` verified as ancestor. Prior audit evidence preserved.
- Task / Scope: Single-frame search controls, accessible clear targets, direct mobile stock filters, project search and consistent filter reset affordances. Preserve data/accounting and draft content.
- Files / lock: scoped `css/appearance.css`, search/filter markup and handlers in `js/app.js`, `js/stock.js`, `js/project-workspace.js`, `js/cycle-notebook.js`, `js/ledger-preview.js`, `js/farm-calendar.js`, `js/workspace.js`; asset/cache versions in `index.html`, `collector.html`, `wallet-preview.html` and `sw.js`; `qa/search-controls-audit/` and `qa/search-controls/`. No active competing lock; existing locks are complete. No backend, schema, stock/cost write or hardware changes.
- Status: COMPLETE_LOCAL — single-frame search controls and 44px clear buttons verified; direct mobile stock filters, project name/code/plot search, and history/ledger resets work. Project filtering preserves unsent brief text. Desktop/mobile light/dark screenshots and readbacks PASS; 844 tests and relay 9 PASS; persisted cost/stock and seven missing records unchanged. See `qa/search-controls/README.md` for scope and limitations.
- Deployment: NOT_DEPLOYED; seven incomplete records stay unchanged, DATA_ONLY / SAFE_OFF and same-origin API retained.
- Next action: Review the main-app local preview at `http://127.0.0.1:4203/`.

## Task lock — SYSTEM-THEME-MOTION-20261208

- Owner: Codex, explicit user request to implement the reviewed system-wide themes, scrolling and motion; SUCHA retains integration review.
- Branch: `codex/system-theme-motion`; source `d8e42ba`, refreshed `origin/develop` verified as ancestor. Completed overview work preserved.
- Task / Scope: Shared light/dark surfaces and accessible appearance controls, reduced motion, native scrolling, bounded stock/ledger lists and activity-history loading, evidence navigation; retain canonical recording/accounting.
- Files / lock: new shared appearance/list/evidence modules and styles; scoped `js/auth.js`, `js/app.js`, `js/stock.js`, `js/ledger-preview.js`, `js/cycle-notebook.js`, `js/plot-materials.js`, overview/calendar/inspection/sales scroll hooks, `index.html`, companion `collector.html`/`wallet-preview.html` and the existing theme-button adapter in `js/wallet-read-ui.js`, `sw.js`, focused tests/QA and handoff. No competing active lock; existing locks are completed history. No backend/schema, data-write or hardware contract changes.
- Status: COMPLETE_LOCAL — user-requested color refinement after `714c80d`: muted selection/buttons/progress accents in both themes, consistent step/status/review colors and neutral activity-form panels. Shared CSS and asset/cache versions only. Desktop/mobile screenshots and readbacks PASS; primary text contrast 6.24:1 dark / 6.31:1 light. 844 tests and relay 9 PASS; persisted cost/stock and seven missing records unchanged. Evidence: `qa/soft-green/README.md`; prior motion validation: `qa/tessel-fidelity/README.md`.
- Deployment: NOT_DEPLOYED. Seven incomplete entries retain their missing values. DATA_ONLY / SAFE_OFF and same-origin API retained.
- Next action: Review the local main-app preview at `http://127.0.0.1:4203/`.

## Task lock — MAIN-OVERVIEW-REFRESH-20261208

- Owner: Codex, explicit user request to return to the main app and implement the supplied desktop/mobile design; SUCHA integration review.
- Branch: `codex/main-overview-refresh`; source `4946c75`, refreshed `origin/develop` verified as ancestor. Previous copy preserved on its branch.
- Task / Scope: Main entry overview visual refresh, date/plot context, compact project/plot cards, mobile record navigation, canonical material confirmation and cost/stock regression checks.
- Files / lock: `js/farm-overview.js`, `css/farm-overview.css`, `index.html` and `sw.js` asset versions only, scoped tests/QA and design report. No competing active lock. Core ledger, stock, API and hardware contracts unchanged.
- Status: COMPLETE_LOCAL — main entry refreshed; desktop/mobile light and dark browser QA PASS. 836 tests and relay 9 PASS; Pages artifact PASS; UI save/sync/reload/re-save cost and stock checks PASS. Evidence: `qa/main-overview/README.md` and `design-qa.md`.
- Deployment: NOT_DEPLOYED; no production writes. Seven incomplete records retain their missing values. DATA_ONLY / SAFE_OFF.
- Next action: Review the main-entry local preview at `http://127.0.0.1:4202/`.

## Task lock — MAGIC-OVERVIEW-COPY-20261208

- Owner: Codex for Folk, explicit user request to make a copy and implement the approved overview; SUCHA retains integration review.
- Branch: `codex/magic-overview-copy`; baseline `d48c7b2` preserves the completed Magic UI setup, based on refreshed `origin/develop`.
- Task / Scope: Separate local overview entry using Magic UI, canonical farm state and original activity/material confirmation handlers. Desktop/mobile visual QA and isolated cost/stock persistence checks.
- Files / lock: `ui/src/overview/**`, `ui/vite.overview.config.ts`, `ui/package.json`, root package scripts, new copy builder/bridge/scoped shell CSS, scoped tests/QA and design QA. No conflicting active lock. Original entry, ledger, API, stock and backend remain unchanged.
- Status: COMPLETE_LOCAL — copied desktop/mobile overview uses canonical data and guarded recording. TypeScript/Vite PASS; 833 tests and relay 9 PASS; UI confirmation, sync/reload/re-save and persisted cost/stock checks PASS. See `qa/magic-overview/README.md` and `design-qa.md`.
- Deployment: NOT_DEPLOYED. No production writes; seven incomplete records stay untouched. DATA_ONLY / SAFE_OFF retained.
- Next action: Review the local copy at `http://127.0.0.1:4201/` before production-entry integration.

## Task lock — MAGIC-UI-SETUP-20261208

- Owner: Codex for Folk, explicit user request to install Magic UI; SUCHA retains integration review.
- Branch: `codex/magic-ui-setup`; source `54bdc62`, refreshed `origin/develop` (`40721b5`) retained as ancestor.
- Task / Scope: Install an isolated React/TypeScript/Tailwind toolchain and official Magic UI components for later use with the existing vanilla-JS app. Provide a local component verification page; no dashboard replacement.
- Files / lock: `ui/**`, root `package.json` convenience scripts, scoped QA/handoff and this status file. No active conflicting lock found; existing application, release pipeline, API and accounting files are outside scope.
- Status: COMPLETE_LOCAL — official Bento Grid and Animated Circular Progress Bar plus shadcn Button installed with locked React/Vite/Tailwind dependencies. Production build and existing 827 tests / relay 9 pass; desktop/mobile component screenshot/readback passes. See `ui/README.md` and `qa/magic-ui-setup/HANDOFF.md`.
- Deployment: NOT_DEPLOYED. No production access or data writes; preserve all seven incomplete records, DATA_ONLY / SAFE_OFF and same-origin API.
- Next action: Integrate the approved overview design with existing data/actions in a separately scoped change.

## Task lock — RELEASE-MULTI-PLOT-20261128

- Owner: Codex for Folk, explicit production approval in this chat; SUCHA retains integration review.
- Branch: `codex/release-multi-plot-20261128`; source `d98c096`, refreshed `origin/develop` verified as ancestor.
- Task / Scope: Deploy the tested multi-plot dropdown fix to the canonical Pages site, then verify desktop/mobile selection, quantity/cost confirmation and persisted cost/stock totals in the isolated QA account.
- Files / lock: release evidence and this status only. No active conflicting lock; runtime remains the tested source.
- Status: DEPLOYED_AND_VERIFIED — runtime `d98c096`, fresh check 827 PASS and relay 9 PASS; both remote CI runs PASS. Desktop/mobile selection and QA save/reload/re-save checks passed.
- Deployment: Authorized by the user's `APPROVE_PRODUCTION_DEPLOY` for `farmultimate-solutions.pages.dev`. QA synthetic entries only; preserve all seven incomplete worksheet entries. No schema/config/credential/hardware expansion.
- Validation / evidence: `qa/multi-plot-refresh/DEPLOYMENT-20261128.md`; Pages `7d15d444-d3da-4f1c-9d70-cc8d8291c0e3`. All 77 public assets match. Two QA records total 4 kg / 200 baht; stock 10 → 6 kg. All original records, including 33 worksheet entries and 7 pending, verified unchanged.
- Integration: Draft PR https://github.com/fxlk2112/kaset-poomjai/pull/23 targets `develop`; source `folk/multi-plot-type-refresh`. Protected branches unchanged.
- Blocked / Risks: No Pages release/QA blocker. Mobile validated through responsive viewport, not a physical device. The pre-existing independent `Workers Builds: flytechfarm` check failed after evidence push; GitHub provides no failure cause. Canonical API recheck passed. No retry/config changes or further push; final finding recorded locally.
- Next action: SUCHA reviews PR #23 after the existing integration stack.

## Task lock — MULTI-PLOT-TYPE-REFRESH-20261128

- Owner: Codex for Folk, user-reported activity-form regression; SUCHA retains integration review.
- Branch: `codex/multi-plot-type-refresh`, source `9cac81f`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Restore multi-plot selection after changing the compact form's activity type, preserve selections across type changes, and verify allocation/cost/stock behavior locally.
- Files / lock: scoped `js/app.js` type-change hook, `js/task-wizard.js`, regression tests, `index.html` / `sw.js` asset versions and synthetic QA evidence. No overlapping active owner lock.
- Status: COMPLETE_LOCAL — compact dropdown refresh restored; 827 tests PASS and relay validation 9 PASS. Desktop/mobile UI and persisted synthetic two-plot allocation verified.
- Deployment: NOT_DEPLOYED. No production account write or inferred missing worksheet values.
- Validation / evidence: `qa/multi-plot-refresh/README.md`; 4 kg / 200 baht split into 1 kg / 50 and 3 kg / 150, stock 9 → 5 kg after reload. Seven incomplete fixture entries retain their missing values.
- Next action: Review this local fix for integration before a separately authorized production release.

## Task lock — RELEASE-LIGHT-THEME-20261128

- Owner: Codex for Folk, explicitly authorized production release; SUCHA retains integration review.
- Branch: `codex/release-light-theme-20261128`, source `344772c`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Deploy the latest light-theme and date/cycle-display fixes to the canonical Pages site, then verify light desktop/mobile through the existing QA account.
- Files / lock: this status and scoped release evidence only. No active conflicting lock; runtime remains the tested feature source.
- Status: DEPLOYED_AND_VERIFIED — runtime `344772c`; fresh check 824 PASS, relay 9 PASS, both required remote CI runs PASS. All 77 public asset hashes match; canonical-site desktop/mobile light-mode screenshot/readback passed.
- Deployment: Authorized by the user's `APPROVE_PRODUCTION_DEPLOY` in this chat for `farmultimate-solutions.pages.dev`. No backend source changes since the previous release; verify existing same-origin API capability. No hardware, schema, credential/config expansion or real farm-data write.
- Validation / evidence: `qa/light-theme/DEPLOYMENT-20261128.md`; Pages `a7b820be-41e7-4b95-91a2-d4d47ff100cf`. Existing backend/proxy unchanged; API healthy. No data forms submitted; seven incomplete entries remain pending.
- Integration: Draft PR https://github.com/fxlk2112/kaset-poomjai/pull/22 targets `develop`; source published to `folk/light-theme-surfaces`. Protected branches unchanged.
- Blocked / Risks: No release blocker; mobile verified by responsive viewport, not physical device.
- Next action: SUCHA reviews PR #22 in dependency order.

## Task lock — LIGHT-THEME-SURFACES-20261128

- Owner: Codex for Folk, user-requested light UI readability follow-up; SUCHA retains shared-shell integration review.
- Branch: `codex/light-theme-surfaces`, source `2be003c`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Inspect the supplied material-history light-theme screenshots; improve page/card/table separation within the existing green design. Verify light desktop/mobile and dark-mode regression locally.
- Files / lock: light surface/border tokens in `css/workspace.css`, material-history styles in `css/plot-materials.css`, matching `index.html` / `sw.js` versions, scoped synthetic QA evidence and this status. No active overlapping owner lock; no data or business-logic changes.
- Status: COMPLETE_LOCAL — light page/card/table/control separation improved. `npm run check`: 824 PASS, 0 FAIL; relay 9 PASS. Desktop/mobile screenshot/readback and dark-token comparison passed. See `qa/light-theme/HANDOFF.md`.
- Deployment: NOT_DEPLOYED. Keep prior no-deploy instruction; no production-account access or missing-record edits.
- Blocked / Risks: No blocker; mobile checked through viewport emulation. Shared light tokens affect owner views; representative farm overview and project list also inspected. Synthetic costs/stock and seven incomplete records unchanged.
- Next action: Review light-theme screenshots before any production release.

## Task lock — CYCLE-EXECUTION-FILE-DATES-20261128

- Owner: Codex for Folk, explicit user-requested Farm/Project follow-up; SUCHA retains integration review.
- Branch: `codex/cycle-execution-file-dates`, source `43e5902`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Guard missing/invalid attachment dates and represent partial/unsuccessful actual work in the crop-cycle overview; verify cost/stock idempotency and preserve seven incomplete records.
- Files / lock: `js/project-records.js`, the cycle journey renderer in `js/app.js`, scoped tests and synthetic QA evidence, matching `index.html` / `sw.js` cache wiring and this status. No overlapping active lock. No changes to canonical finance/stock mutations.
- Status: COMPLETE_LOCAL — both read-model fixes implemented. `npm run check`: 824 PASS, 0 FAIL; relay 9 PASS. Desktop/mobile screenshot/readback, mandatory quantity/cost review, repeat save/reload and persisted cost/stock reconciliation passed. See `qa/cycle-display/HANDOFF.md`.
- Deployment: NOT_DEPLOYED. User explicitly requested no deployment; production accounts and the seven real incomplete entries will not be written.
- Blocked / Risks: No blocker; mobile evidence uses viewport emulation. Seven incomplete synthetic records preserved in local acceptance; seven real entries were not accessed or modified.
- Next action: SUCHA reviews this feature branch into `develop`.

## Task lock — RELEASE-INTEGRITY-20261128

- Owner: Codex for Folk, explicitly authorized production release; SUCHA retains integration review.
- Branch: `codex/release-integrity-20261128`, source `f55802b`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Release the four High fixes to the canonical Pages site and existing backend; verify isolated live QA sync, actual costs and inventory without duplicate costs. Preserve all seven incomplete worksheet entries.
- Files / lock: this status, scoped release/QA evidence and acceptance helpers only. No other active owner lock overlaps. Runtime source remains the tested feature commit unless acceptance reveals a required fix.
- Status: DEPLOYED_AND_VERIFIED — runtime `f55802b`; 820 checks and relay 9 PASS. All 77 canonical public asset hashes match. Live QA repeated save, independent-client sync, private file download, cost and stock reconciliation PASS; all 33 worksheet records including seven incomplete entries are unchanged.
- Deployment: Approved by the user's `APPROVE_PRODUCTION_DEPLOY` in this chat for `farmultimate-solutions.pages.dev` plus backend. No hardware, schema migration, credential/config expansion or real farm-data write.
- Validation / evidence: `qa/high-integrity/DEPLOYMENT-20261128.md`; Pages `d5a725d5-aefd-405f-b1c2-8c2cc45ab80d`, backend `786ac3e0-7151-4163-8819-7b6791ff1fab`. Desktop/mobile browser readback and final API preservation check passed.
- Integration: Draft PR https://github.com/fxlk2112/kaset-poomjai/pull/20 targets `develop`; created through existing GitHub CLI access after the connector returned 403.
- Blocked / Risks: No release blocker. Physical phones and browser file-picker upload remain untested. Minor attachment-date and cycle-timeline display follow-ups are recorded in the release evidence. Source published to `folk/high-integrity-fixes`; protected branches unchanged.
- Next action: SUCHA reviews `folk/high-integrity-fixes` into `develop`.

## Task lock — HIGH-INTEGRITY-20261128

- Owner: Codex for Folk, explicitly requested cross-module audit fixes; SUCHA retains integration review.
- Branch: `codex/high-integrity-fixes`, source `fed1456`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Fix project attachment cloud size mismatch, preserve actual consumption/cost independently of failed outcomes, distinguish unknown material quantity from zero, and build/validate one complete same-origin Pages release artifact. Preserve all seven incomplete worksheet records. No deployment.
- Files / lock: scoped attachment/auth/Worker API code and tests; canonical task finance/stock helpers and dependent farm/project renderers; release assembly/check scripts and `.github/workflows/deploy.yml`; matching UI styles/asset wiring, tests, synthetic QA evidence and this status file. No conflicting active owner found; previous locks are completed/history. Shared changes remain subject to SUCHA integration review.
- Status: COMPLETE_LOCAL — all four High fixes implemented and locally verified; no production access or deployment.
- Validation: `npm run check`: 820 PASS, 0 FAIL; relay 9 PASS; release artifact/proxy contract PASS. Local desktop/mobile readback confirms 1 kg usage, 50 baht cost, stock 10 → 9 after repeat save/reload; seven synthetic incomplete entries unchanged. See `qa/high-integrity/HANDOFF.md` for scope, evidence and limits.
- Commit: Feature commit containing `qa/high-integrity/HANDOFF.md`.
- Blocked / Risks: Browser file-picker upload blocked by extension file-access permission; upload/download/auth/retry covered by API integration tests. Physical phones and deployed Cloudflare runtime not tested. Backend document capability must be released before frontend in a separately approved release.
- Deployment: NOT_DEPLOYED. No production data, secret/config, hardware or protected-branch writes.
- Next action: SUCHA reviews this local branch for integration into `develop`.

## Task lock — RELEASE-STATUS-20261128

- Owner: Codex for Folk, explicitly authorized production release; SUCHA retains integration review.
- Branch: `codex/release-status-20261128`, source `a1ccb1d`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Deploy the latest status/progress fixes to `farmultimate-solutions.pages.dev` and verify canonical-site desktop/mobile readback. Preserve all seven incomplete worksheet entries; do not save PDFs.
- Files / lock: this status file and scoped release evidence only; no additional feature changes or conflicting active owner found.
- Status: DEPLOYED_AND_VERIFIED — runtime `a1ccb1d`, full check 810 PASS, relay 9 PASS; 17 canonical asset hashes and same-origin API health PASS. Desktop/mobile status readback and whole-QA-account before/after equality PASS; seven incomplete entries unchanged. No PDFs saved.
- Deployment: DEPLOYED under the user's `APPROVE_PRODUCTION_DEPLOY` on 2026-11-28; production Pages deployment `f05b6e34-fc29-4e8b-b19d-550c5f5507a6`. Existing backend/binding unchanged. See `qa/status-acceptance/DEPLOYMENT-20261128.md`.
- Blocked / Risks: No deployment blocker. Source published to `folk/status-progress`; GitHub connector returned 403 when creating the integration PR. No protected-branch update, migration, configuration, hardware or field-data write.
- Next action: Integration owner reviews `folk/status-progress` into `develop` through normal GitHub access.

## Task lock — STATUS-MOBILE-ACCEPTANCE-20261128

- Owner: Codex for Folk, explicitly requested Farm/Project/Commerce follow-up; SUCHA retains shared integration review.
- Branch: `codex/status-mobile-acceptance`, source `0490f16`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Unify planned progress and work/data-completeness status across surfaces; verify mobile entry, actual proposal/report PDFs, payment slips and stock without duplicate costs. Preserve all 33 worksheet records including seven incomplete records.
- Files / lock: scoped status renderers in `js/projects.js`, `js/farm-calendar.js`, `js/farm-overview.js`, project/history/report modules and relevant `js/app.js`/`js/data.js` helpers; matching styles/tests; `index.html`/`sw.js`; dedicated QA harness/evidence and this status. Narrow entry/sales fixes only if acceptance exposes them. No conflicting active lock found.
- Status: COMPLETE_LOCAL — null progress removed; shared outcome/completeness labels and failed-work counts aligned; actual PDF pagination corrected.
- Validation: Full check 810 PASS; relay 9 PASS. Desktop/mobile browser readback, actual proposal/report PDFs, local and authorized production QA saves/photos/slips, edit/resave/reload and canonical ledger reconciliation PASS. All 33 original worksheet records and seven incomplete records unchanged. See `qa/status-acceptance/HANDOFF.md`.
- Commit: Feature commit containing `qa/status-acceptance/HANDOFF.md`.
- Blocked / Risks: Physical-phone OS/browser checks not performed. QA credentials appeared in a native-window diagnostic; stopped that inspection and notified the user. No credential values in committed evidence.
- Deployment: NOT_DEPLOYED. Only authorized synthetic QA data was written on the canonical site; new status/PDF code remains local. No hardware, schema or secret/config changes.
- Next action: Integration-owner review of this branch for `develop`.

## Task lock — PUBLISH-SYNGENTA-DEMO-20261128

- Owner: Codex for Folk, explicit user request to publish the existing worksheet example to the separate production QA account.
- Branch: `codex/publish-syngenta-demo-20261128`, source `a4e723c`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Append the saved local worksheet example, its linked plot/cycle and labelled sample images to the existing QA account; preserve seven incomplete records and every original amount/date/quantity.
- Files / lock: this status file and scoped QA handoff only. Transfer scripts, data and credentials stay ignored. No application or shared contract changes.
- Status: TRANSFERRED_AND_VERIFIED — 33 source records and two labelled sample photos available in the separate production QA account. All seven incomplete records preserved; existing 12 QA records unchanged.
- Validation: Original workbook/source reconciliation, revision-guarded append, exact API readback before and after browser login, unique IDs and project/plot/cycle finance agreement PASS. Canonical-site project, seven-row repair table and report/photo readback PASS. See `qa/syngenta-batch-example/PRODUCTION-EXAMPLE-20261128.md`.
- Deployment: No code deployment; the user explicitly authorized this QA-account data transfer on 2026-11-28. Real farm accounts and the original workbook remain unchanged.
- Next action: User tries project `PRJ-DEMO-A-002` in the signed-in QA browser tab, leaving missing inputs blank until confirmed.

## Task lock — RELEASE-BATCH-INCOME-20261128

- Owner: Codex for Folk, explicitly authorized production release; SUCHA retains integration review.
- Branch: `codex/release-batch-income-20261128`, source `364eab8`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Deploy the latest batch entry, income copy, original worksheet paste and missing-data repair UI to the canonical site; verify live flows and consistent costs.
- Files / lock: this status file and scoped release evidence; live readback exposed legacy non-material stock links, so the lock also covers the narrow copy fix in `js/batch-work.js`, its regression tests, `index.html` and `sw.js` cache wiring. Existing backend and hardware contracts are unchanged.
- Status: DEPLOYED_AND_VERIFIED — final runtime `d244cb1`, full check 807 PASS and relay 9 PASS. Live isolated QA saved/reloaded all three flows; canonical-site readback confirmed the legacy service-copy fix.
- Deployment: DEPLOYED under the user's `APPROVE_PRODUCTION_DEPLOY` on 2026-11-28; final Pages deployment `56a813f3-469a-43c1-ba05-fc913e630676`. The user separately approved an isolated QA account and 12 synthetic records. Existing farm records were not submitted or changed by testing.
- Blocked / Risks: No deployment blocker. GitHub connector cannot create an integration PR (403); source is published to `folk/batch-income-repair`. See `qa/batch-income-repair/DEPLOYMENT-20261128.md` for evidence and limits.
- Next action: Integration owner reviews the published feature branch into `develop` through normal GitHub access.

## Task lock — BATCH-INCOME-MISSING-DATA-20261128

- Owner: Codex for Folk, user-authorized Farm/Project follow-up; SUCHA retains integration review.
- Branch: `codex/batch-income-missing-data`, source `b3a0ae9`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Preserve copied general income and sponsorship, recognize original Farm Record columns, and review/update incomplete project records in one table without duplicate financial entries.
- Files / lock: `js/batch-work.js`, `css/batch-work.css`, new scoped project data-repair module/style, project/history/notebook entry and status hooks, scoped app route, `index.html` / `sw.js`, focused tests, scoped QA, and this status file. No conflicting active lock found. No backend or hardware contract changes.
- Status: COMPLETE_LOCAL — ready for integration review; real missing values remain awaiting field evidence.
- Validation: `npm run check` 805 tests PASS; relay 9 PASS; desktop/mobile browser readback and screenshots; seven synthetic repairs plus income copy/original-header paste saved/reloaded through local API; source workbook and original 33 records unchanged. See `qa/batch-income-repair/HANDOFF.md`.
- Deployment: NOT_DEPLOYED.
- Next action: Fill the seven real records with confirmed field values and review the existing-record updates before confirming.

## Task lock — SYNGENTA-BATCH-EXAMPLE-20261128

- Owner: Codex for Folk, user-requested workbook example; SUCHA retains integration review.
- Branch: `codex/syngenta-batch-example`, source `b9f8cb9`; `origin/develop` is an ancestor.
- Task / Scope: Rebuild the Sheet A example using the new batch entry workflow in a separate local account, reconcile source rows and sponsorship, preserve missing inputs explicitly.
- Files / lock: `qa/syngenta-batch-example/**` and this status file. Source-derived data, screenshots and private runtime stay ignored; no original workbook or prior example overwrite.
- Status: LOCAL_COMPLETE. Rebuilt the example in an isolated local account, with source-derived artifacts kept private.
- Validation: `npm run check` 793/793 PASS; relay 9/9. All source rows reconciled, two batch UI saves and reload verified; project/plot/cycle totals agree without duplicate rows. Desktop/mobile readback and labelled sample photos verified. See `qa/syngenta-batch-example/HANDOFF.md` for evidence and limits.
- Deployment: NOT_DEPLOYED. No production, hardware or external-service write.
- Next action: Review the new local example and identify missing source dates/quantities.

## Task lock — BATCH-WORK-ENTRY-20261128

- Owner: Codex for Folk, explicitly requested Farm/Project entry follow-up; SUCHA retains integration review.
- Branch: `codex/batch-work-entry`, source `2a89f72`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Batch activity table, copy previous work, spreadsheet paste, quantity/cost review and atomic idempotent recording through the canonical task/stock ledger.
- Files / lock: new scoped batch entry JS/CSS, tests and synthetic QA; entry links in farm/project/cycle surfaces, scoped `js/app.js` routing if needed, `index.html` / `sw.js`, and this status file. No conflicting active owner found.
- Status: LOCAL_COMPLETE. Batch table, previous-work copy, TSV/CSV paste, account-scoped drafts and review-before-save implemented through the existing canonical task/stock ledger.
- Validation: `npm run check` 793/793 PASS; relay 9/9. Desktop 1440x940/mobile 390x844; real synthetic API save/edit/reload, duplicate guards and persisted ledger verification PASS. See `qa/batch-work/HANDOFF.md`.
- Commit: Feature commit containing `qa/batch-work/HANDOFF.md`.
- Blocked / Risks: No implementation blocker; one plot/cycle per batch, completed activities only. Duplicate-content warnings supplement stable batch/row retry IDs. Existing single-entry form remains available for harvest, inspections and attachments.
- Deployment: NOT_DEPLOYED. No production write, migration or hardware action is in this task.
- Next action: Integration-owner review of this branch for `develop`.

## Task lock — RELEASE-DAILY-ENTRY-20261128

- Owner: Codex for Folk, explicit production release requested in this chat; SUCHA retains integration review.
- Branch: `codex/release-daily-entry-20261128`, source `5a24672`.
- Task / Scope: Publish the latest approved frontend to `farmultimate-solutions.pages.dev`, preserve its existing same-origin backend, and verify entry/history/cost views on production without submitting test records.
- Files / lock: this status file and scoped release evidence; production readback exposed legacy auto-title restoration, so lock also covers `js/task-wizard.js`, its regression test and `index.html` / `sw.js` cache wiring for that narrow fix.
- Status: DEPLOYED_AND_VERIFIED. User supplied `APPROVE_PRODUCTION_DEPLOY` on 2026-11-28, naming the canonical site and production readback. Final runtime `2988cc9` includes a narrow legacy draft-title restoration fix discovered during live inspection.
- Validation: fresh `npm run check` 773/773; relay 9/9; production asset hashes, API health, desktop/mobile entry/history/cost readback and unchanged existing totals passed. Worker and Pages Function source unchanged from prior approved deployed runtime `845ea5b`.
- Deployment: DEPLOYED to `farmultimate-solutions.pages.dev`, production deployment `8189927f-12d1-4fde-b48a-9d55e869eb8d`. No Git master/develop push or merge, database migration or hardware action. See `qa/daily-entry-history/DEPLOYMENT-20261128.md`.
- Blocked / Risks: Source published to `folk/daily-entry-history`. PR creation is blocked by GitHub integration 403; automatic approval review rejected the proposed credential-manager fallback, which did not run. Production writes were not exercised with real farm data.
- Next action: Integration owner opens/reviews the published feature branch into `develop` using normal GitHub access.

## Task lock — DAILY-ENTRY-HISTORY-CLARITY-20261128

- Owner: Codex for Folk, user-authorized farm/project follow-up; SUCHA retains shared integration review.
- Branch: `codex/daily-entry-history-clarity`, source `6f5fdc6`; refreshed `origin/develop` retained as ancestor.
- Task / Scope: Shorten daily activity entry, show project records as a readable table, separate labor from material summaries, and separate recorded work from planned progress. Preserve quantity/cost review and canonical accounting without duplicate charges.
- Files / lock: task/project entry, history, progress, report and plot-material modules/styles; scoped `js/app.js`, `js/data.js`, dashboard/notebook hooks, asset wiring `index.html` / `sw.js`, related tests, scoped QA and this status file. No other owner's conflicting active lock found.
- Status: LOCAL_COMPLETE. Daily entry, shared table history, explicit expense categories and planned-work progress implemented. No production migration, backend contract changes or hardware actions.
- Validation: `npm run check` 772/772; relay 9/9. Desktop/mobile UI, quantity/cost guards, real synthetic API save/edit/reload/photo, planned completion and canonical totals verified. See `qa/daily-entry-history/HANDOFF.md`.
- Commit: Feature commit containing `qa/daily-entry-history/HANDOFF.md`.
- Deployment: NOT_DEPLOYED. DATA_ONLY / SAFE_OFF and same-origin API retained.
- Next action: Integration-owner review of this branch for `develop`.

## Task lock — PROPOSAL-FIRST-SPONSORSHIP-20261128

- Owner: Codex for Folk, user-authorized follow-up; SUCHA retains shared integration review.
- Branch: `codex/proposal-first-sponsorship`, source `9ddebea`; fetched `origin/develop` verified as ancestor.
- Task / Scope: Proposal before work, optional task breakdown, normal activity recording linked to the project, explicit requested/approved budgets, and supplied materials at zero cash cost with separate reporting.
- Files / lock: project modules/styles, focused `js/app.js` / `js/data.js` / wizard hooks and `js/auth.js` stale-tab acknowledgement guard, asset wiring, tests, scoped QA and this status file. No conflicting active owner found.
- Status: LOCAL_COMPLETE. Proposal-first workflow, sponsorship, shared material quantity validation and stale-reader sync guard implemented. Original workbook and saved editions preserved; no production data migration.
- Validation: `npm run check` 761/761; relay 9/9. Desktop/mobile browser readback, actual Word download, API reload and original-data invariants verified. See `qa/proposal-first-sponsorship/HANDOFF.md` for evidence and limits.
- Deployment: NOT_DEPLOYED. DATA_ONLY / SAFE_OFF and same-origin API unchanged.
- Next action: Integration-owner review of this scoped branch for `develop`.

## Task lock — PROJECT-RECORDS-FINANCE-20261128

- Owner: Codex for Folk, user-authorized follow-up; SUCHA retains shared integration review.
- Branch: `codex/project-records-finance`, source `f3f607a`; fetched `origin/develop` verified as ancestor.
- Task / Scope: Preserve and enter non-harvest income; separate historical work from incomplete data; reviewed activity grouping; project income/completeness reporting; fix harvest state, proposal intent and report contrast.
- Files / lock: project modules and styles, new historical-record module, focused hooks in `js/app.js`, `js/data.js`, `js/task-wizard.js`, `js/workspace-flows.js`, `js/cycle-notebook.js`, `js/project-workspace.js`, asset wiring `index.html` / `sw.js`, tests, scoped QA and this status file. No other active conflicting owner found.
- Status: LOCAL_COMPLETE. Preserve original source records, canonical accounting, material confirmation and saved report editions. No production data migration.
- Commit: Feature commit containing `qa/project-records-finance/HANDOFF.md`.
- Validation: `npm run check` 750/750; relay 9/9. Desktop/mobile light/dark screenshots and readback, same-origin API persistence, income unchanged edit, historical entry/edit, reviewed grouping/ungrouping, canonical totals, saved editions and downloaded Word verified. See scoped handoff for evidence and limitations.
- Deployment: NOT_DEPLOYED. DATA_ONLY / SAFE_OFF and same-origin API unchanged.
- Next action: Submit this scoped change to the integration owner for review into `develop`.

## Task lock — SYNGENTA-PROJECT-AUDIT-20261127

- Owner: Codex for Folk, user-requested test; SUCHA retains integration review.
- Branch: `codex/syngenta-project-audit`, source `2d515c4`; `origin/develop` verified as ancestor.
- Task / Scope: Read the supplied A sheet, populate a project in isolated loopback QA, attach clearly labelled sample images, reconcile data and document reproducible website defects.
- Files / lock: `qa/syngenta-project/`, local ignored runtime artifacts and this status file. No product changes or shared contract changes planned.
- Status: AUDIT_COMPLETE; confirmed P1 non-harvest income loss remains unfixed. QA data restored after reproduction. Source workbook remains unchanged; private workbook contents and screenshots stay in ignored storage.
- Validation: 33 source rows mapped; two labelled sample images; project/plot/cycle/notebook accounting reconciled; medicine quantity guard and Word export checked. `npm run check` 733/733; relay 9/9. Desktop/mobile screenshot evidence retained privately. See `qa/syngenta-project/README.md`.
- Deployment: NOT_DEPLOYED. DATA_ONLY / SAFE_OFF preserved.
- Next action: Fix preservation and entry of non-harvest income before release review.

## Task lock — PROJECT-SETUP-RELEASE-CHECKS-20261127

- Owner: Codex for Folk, explicitly requested in this chat; SUCHA retains integration review.
- Branch: `codex/project-setup-release-checks`, source `41b4ad4`; fetched `origin/develop` verified as ancestor.
- Task / Scope: Unified experiment preparation (groups, sample count, metrics and review); project dark-mode contrast; end-to-end verification using shipped Pages/Worker handlers with isolated local SQLite/photo storage.
- Files / lock: project modules/styles, new scoped setup module, asset wiring `index.html` / `sw.js`, related tests, synthetic local backend QA and this status file. No conflicting active owner found. No production auth or backend contract changes planned.
- Status: LOCAL_IMPLEMENTED; PDF_FILE_CHECK_PENDING. DATA_ONLY / SAFE_OFF and same-origin API preserved.
- Commit: Feature commit on this branch containing `qa/project-setup/HANDOFF.md`.
- Validation: `npm run check` 733/733, relay 9/9. Desktop 1560 x 1000 and mobile 390 x 844 screenshots/readback. Shipped Pages/Worker handlers persisted synthetic projects, four measurements, one photo and one report edition; a second browser loaded them. Word file downloaded and inspected. Structure/ID/evidence/storage-failure/accounting regressions passed.
- Blocked / Risks: Native PDF print window could not be controlled by the available UI tools; no saved-PDF pass claimed. Local SQLite/photo adapters were used, not live Cloudflare resources. Full details in `qa/project-setup/README.md`.
- Deployment: NOT_DEPLOYED.
- Next action: Verify a saved PDF from the tested report before release review.

## Task lock — PROJECT-GROUP-NAMES-20261127

- Owner: Codex for Folk, explicitly requested in this chat; SUCHA retains integration review.
- Branch: `codex/project-group-names`, source `e27796d`; fetched `origin/develop` verified as ancestor.
- Task / Scope: Rename existing experimental groups from the project record screen, preserving sample IDs, measurements, photos, accounting and saved report editions. Show current names in live records and reports.
- Files / lock: `js/project-records.js`, `js/project-report.js`, `js/project-docx.js`, scoped project CSS, asset versions in `index.html` / `sw.js`, project tests, synthetic QA and this status file. No conflicting active owner found.
- Status: LOCAL_COMPLETE. DATA_ONLY / SAFE_OFF and same-origin API unchanged.
- Commit: Feature commit on `codex/project-group-names` containing `qa/project-group-names/HANDOFF.md`.
- Validation: `npm run check` 727/727, relay 9/9; browser screenshots/readback at 1560 x 1000 and 390 x 844. Rename, duplicate rejection, cancel, mobile save/reload and frozen-versus-live report names verified. Regression checks preserve IDs, measurements, photos, costs, stock and historical editions; Word output checked by test.
- Deployment: NOT_DEPLOYED.
- Next action: Review the new group-name editor in the local preview.

## Task lock — PROJECT-TASK-RECORD-KIND-20261127

- Owner: Codex for Folk, follow-up to the approved project workflow; SUCHA retains integration review.
- Branch: `codex/project-task-record-kind`, source `23e9bf1`; fetched `origin/develop` verified as ancestor.
- Task / Scope: Show work/evidence recording for preparation and summary tasks; show measurements only for measurement tasks inside an experimental project. Preserve legacy records and canonical accounting.
- Files / lock: `js/project-workspace.js`, `js/project-records.js`, scoped project styles, `index.html`, `sw.js`, related tests and isolated QA. No conflicting active owner found.
- Status: LOCAL_COMPLETE. DATA_ONLY / SAFE_OFF, API and production data unchanged.
- Commit: Fix commit on `codex/project-task-record-kind` containing `qa/project-task-record-kind/HANDOFF.md`.
- Validation: `npm run check` 721/721, relay 9/9; desktop 1560 x 1000 and mobile 390 x 844 screenshots/readback. Preparation completed without measurements; baseline values survived mode switches and reload; project cost stayed 0. Legacy records, closed-project guard and cost invariance covered by regression tests.
- Deployment: NOT_DEPLOYED.
- Next action: Review the corrected task forms in the local preview.

## Task lock — PROJECT-PROPOSAL-WORKFLOW-20261127

- Owner: Codex for Folk, explicitly requested in this chat; SUCHA retains integration review.
- Branch: `codex/project-proposal-workflow`, source `d3c9369`; refreshed `origin/develop` verified as ancestor.
- Task / Scope: Implement the five approved green project screens: proposal draft, task review, ordinary project workspace, material work entry and editable report with Word/PDF export. Reuse canonical activities, costs and stock review.
- Files / lock: project modules and styles, new scoped workflow module/style and tests; scoped hooks in `js/app.js`, asset wiring in `index.html` / `sw.js`, isolated synthetic QA, `design-qa.md`, this status file. No conflicting active owner found.
- Status: LOCAL_COMPLETE. Existing experiments, DATA_ONLY / SAFE_OFF and same-origin API preserved. No new accounting ledger or production writes.
- Commit: Feature commit on `codex/project-proposal-workflow` containing `qa/project-proposal/HANDOFF.md`.
- Validation: `npm run check` 716/716, relay 9/9; desktop/mobile browser screenshots and actual proposal-to-report workflow. Material cost 600 + labor 200 = 800 once across project/plot/cycle; stock 50 → 42 kg, draft/cancel and return-to-plan/recomplete checked. Word downloaded and inspected; PDF print preview inspected. See `design-qa.md` and the handoff.
- Deployment: NOT_DEPLOYED.
- Next action: Review the local project workflow at `http://127.0.0.1:4186/?projectPreview=1`.

## Task lock — FARM-CALENDAR-20261127

- Owner: Codex for Folk, explicitly requested in this chat; SUCHA retains integration review.
- Branch: `codex/farm-calendar-refresh`, source `5823f34`; refreshed `origin/develop` is an ancestor.
- Task / Scope: Adapt the supplied calendar reference to the existing green farm app: month/week/day views, selected-day work, related projects, filters and mobile week-first layout. Read canonical tasks and reuse material completion review.
- Files / lock: new `js/farm-calendar.js`, `css/farm-calendar.css`; scoped calendar link in `js/app.js`, asset wiring `index.html` / `sw.js`, isolated QA preview and tests, `design-qa.md`, this status file. No conflicting active owner found.
- Status: LOCAL_COMPLETE. No new task, cost or stock ledger; retain DATA_ONLY / SAFE_OFF and same-origin API.
- Commit: HEAD of `codex/farm-calendar-refresh`, feature commit containing `qa/farm-calendar/handoff.md`.
- Validation: `npm run check` 703/703, relay 9/9; desktop/tablet/mobile screenshots and UI readback; navigation, filters, plan presets, material review/cancellation and one-time cost update verified. Details: `qa/farm-calendar/handoff.md`.
- Deployment: NOT_DEPLOYED.
- Next action: Review the local calendar at `http://127.0.0.1:4185/?projectPreview=1&view=calendar`.

## Task lock — OPTIONAL-PLANNED-TIME-20261127

- Owner: Codex for Folk, explicitly requested in this chat; SUCHA retains integration review.
- Branch: `codex/optional-planned-time`, source `0e8f0dc`; refreshed `origin/develop` verified as ancestor.
- Scope / files: Optional planned time in the canonical activity form, draft/review/edit flow, repeated plans and overview; `js/app.js`, `js/data.js`, `js/task-wizard.js`, `js/farm-overview.js`, `css/farm-overview.css`, asset versions in `index.html` / `sw.js`, synthetic overview fixture/preview cleanup, focused tests and QA evidence. No other active owner found for this scope.
- Status: LOCAL_COMPLETE. Optional time saves/edits/clears and survives reload/drafts. Actual completion time and canonical cost/stock review preserved. Invented sample times removed only from isolated QA data.
- Commit: HEAD of `codex/optional-planned-time`, feature commit containing `qa/farm-overview/planned-time-handoff.md`.
- Validation: `npm run check` 696/696, relay 9/9; browser readback and screenshots at 1440, 1024, 390 and 360 px; empty-time, explicit-time, reload, clear, draft/resume, review and material-review/cancel checked. No horizontal overflow or observed console errors.
- Deployment: NOT_DEPLOYED. DATA_ONLY / SAFE_OFF and same-origin API unchanged.
- Next action: Review the updated local preview at `http://127.0.0.1:4185/?projectPreview=1`.

## Task lock — FARM-OVERVIEW-20261127

- Owner: Codex for Folk, explicitly requested in this chat; SUCHA retains integration review.
- Branch: `codex/farm-overview-refresh` (preserves `9577530`; refreshed `origin/develop` is an ancestor).
- Task / Scope: Approved desktop/mobile farm overview, date selection, today/upcoming work, project progress, collapsed farm finances and honest save feedback. Reuse canonical activities and material completion review.
- Files: `js/farm-overview.js`, `css/farm-overview.css`, minimal `js/app.js` save notifications and `js/workspace-flows.js` financial scope placement, `index.html`, `sw.js`, tests, `qa/farm-overview/`, `design-qa.md`, this status file. No backend changes.
- Status: LOCAL_COMPLETE. No active conflicting owner found for this scope; shared integration review retained by SUCHA.
- Commit: HEAD of `codex/farm-overview-refresh`, feature commit containing `qa/farm-overview/handoff.md`.
- Validation: `npm run check` 694/694; relay 9/9; desktop/mobile browser screenshots and readback, final visual comparison passed. Material use 25 kg / 325 baht added once to the same plot/cycle/project activity; reload and cancellation checked. Details: `qa/farm-overview/handoff.md`.
- Deployment: NOT_DEPLOYED. DATA_ONLY / SAFE_OFF unchanged.
- Next action: Review the local overview at `http://127.0.0.1:4185/?projectPreview=1`.

## Current production checkpoint — 2026-11-27

- Owner: Codex for Folk; SUCHA retains shared integration review.
- Branch: local `codex/sales-payment-slips`; published runtime `folk/sales-payment-slips` at `845ea5bc2181bffe7b6f8b4935cdde98e3bcffb8`.
- Task / Scope: User-approved latest web, backend and same-origin API release to `https://farmultimate-solutions.pages.dev/`, including projects/trials and private sales slips.
- Files changed: Deployment evidence only in this checkpoint; runtime code unchanged from the tested feature commit.
- Commit: Runtime `845ea5b`; the newer local commits contain documentation only.
- Validation: 676 local checks passed, relay 9/9; exact runtime GitHub npm-check passed (run `45735939839`). Production web assets and sales-slip form verified. `POST /api` health returned 200, `output_control_allowed=false`; unauthenticated private-slip access was rejected and public private-object access returned 403. D1, private R2 and nine existing secret bindings retained.
- Blocked / Risks: Live authenticated upload/save/reload was not exercised with a test account. Draft PR #18 remains unmerged; independent `Workers Builds: flytechfarm` failure remains separate and unresolved. Detailed limits are in `qa/sales-slips/deployment-20261127.md`.
- Deployment: **DEPLOYED**, explicitly approved in this chat with `APPROVE_PRODUCTION_DEPLOY` on 2026-11-27. Pages `c4b571c9-e046-48df-b137-3c1d13694de4`; Worker `farmbackup` version `f493a6ec-71bc-4dbf-8dfc-36a8df6e0423`; `FARMULTIMATE_API` binding operational. No protected Git branch was pushed or merged.
- Safety: `DATA_ONLY / SAFE_OFF / output_control_allowed=false`; no hardware action.
- Next action: SUCHA review draft PR #18 for integration into `develop`, preserving this approved production revision.

## Historical baseline checkpoint

- Updated: `2026-09-05 Asia/Bangkok`
- State: `BASELINE_READY`
- Development approval: `APPROVE_FARMULTIMATE_DEV_SETUP_ONCE`
- Production branch: `master` at `dba54778aa5043c1d699ec7136d30fd4d18da71c`
- Integration branch: `develop` — `REMOTE_VERIFIED`
- Integration preparation branch: `pick/integration-baseline-v2` — `REMOTE_VERIFIED` at the same branch head
- Functional baseline commit: `0ac5b826b5cf8b16b5b2b9ec81194273f27bd11a`
- Merge source: `origin/master` + `origin/pick/codex-relay-setup` at `d03b82c5cda86031d1dac07e47707f755002edff`
- Raw source branch: `sucha/sensor-phase1-local` — `PRESERVED / LOCAL_ONLY_DO_NOT_PUSH`
- Production deployment: `NOT_DEPLOYED`

## Baseline V2 Result

- Master commerce/auth changes and the reviewed Farm/Map/Telemetry baseline are merged in an isolated worktree.
- Conflict resolution completed for `index.html`, `js/app.js` and `sw.js`; no unmerged path remains.
- Deployed runtime uses same-origin `/api`. A Pages Function forwards requests through the `FARMULTIMATE_API` Service Binding and fails closed when unavailable.
- Farm and Commerce remain parts of one static app, one repository, one integration branch and one release.
- Feature ownership is defined in `docs/FEATURE_OWNERSHIP.md`.
- Same-origin architecture and its release gate are defined in `docs/SAME_ORIGIN_API.md`.

## Validation

- `npm run check`: `64/64 PASS`, zero failed/skipped.
- UTC runner reproduction after timezone fix: `64/64 PASS`.
- GitHub Actions `npm-check`: `PASS`, code run `33950163815` and status run `33950212687`.
- Relay tree on the integration worktree: `9 messages PASS`.
- Incoming `origin/folk/codex-relay`: `6 messages PASS`.
- Git conflict markers/unmerged paths: `NONE`.
- Desktop browser `1280 x 720`: Home and Master Map `PASS`; no horizontal overflow.
- Mobile browser `390 x 844`: Master Map and Stock `PASS`; no horizontal overflow.
- Browser console warnings/errors: `0`.
- Current production Service Binding and deployed `/api` response: `NOT_TESTED / NOT_DEPLOYED`.
- Field geometry/survey: `NOT_SURVEYED`.
- Hardware output/commissioning: `NOT_RUN`.

## Relay Review

- Folk report `21b91065-5089-4878-b679-489c19426280` replies once to `29faf594-950b-4bd1-9ca3-4c7906cf84c2` and was already acknowledged by SUCHA message `5629206a-d0ea-4c77-8c27-29644b44695b`.
- Folk blocker `4a6cfff6-3b4c-4b9f-ab12-06696d4738e1` was already covered by that ACK and requires no duplicate acknowledgement.
- Direct Codex ingress remains optional and blocked. Git feature branches and Pull Requests are the active collaboration channel.
- Old handshake, FOLK-001 and link reports must not be reissued.

## Ownership and Locks

### Active task: PLOT-MATERIAL-HISTORY-20261127

- Owner: Codex for Folk, explicitly requested in the current chat; SUCHA retains shared integration review.
- Branch: `codex/plot-material-history`; source `9d08a11` (deployed runtime `845ea5b` plus handoff documentation), descendant of refreshed `origin/develop` at `40721b5`.
- Task / Scope: Add date and product views for existing plot/crop-cycle material usage with a cycle selector. Read canonical tasks only; preserve saved quantities, accounting, stock and project links.
- Scope / lock: new `js/plot-materials.js` and `css/plot-materials.css`; scoped plot-tab wiring in `js/app.js`, notebook material-panel wiring in `js/cycle-notebook.js`, asset wiring in `index.html` / `sw.js`, focused tests and synthetic QA/handoff. Prior same-owner sales/project work is committed and preserved; no other owner's active lock is present in this checkout.
- Status: LOCAL_COMPLETE / VISUAL_VALIDATED. `npm run check`: 684 passed, 0 failed; relay 9/9. Desktop 1440 x 940 and mobile 390 x 844 browser readback/screenshot completed. Date/product views agree on synthetic material cost 690; canonical cycle cost remains 940 including labor 250. Legacy/unassigned/closed-cycle records, mixed units, zero/missing/mismatched costs, detail links and planned exclusions verified. See `qa/plot-materials/README.md`.
- 2026-11-27 continuation: LOCAL_COMPLETE / VISUAL_VALIDATED, same owner/branch/task lock, parent `74537a7`. Added name search, a recording shortcut inheriting the selected plot/cycle through the existing task form, and a compact mobile plot header. Lock includes scoped plot-header markup in `js/app.js`; no ledger, backend or stock contract changes. `npm run check`: 687 passed, relay 9/9. Desktop/mobile readback and screenshots verified search, prefilled active/closed cycles, fertilizer selection, expandable mobile header, and a synthetic 130-THB save: material total 690 -> 820 and canonical cycle total 940 -> 1,070, once. Reload retained 820; no browser errors. See `qa/plot-materials/search-entry-handoff.md`. NOT_DEPLOYED.
- Deployment: NOT_DEPLOYED for this follow-up; production remains the prior approved `845ea5b` release. No backend/schema change, production data, remote push or hardware action. DATA_ONLY / SAFE_OFF retained.

### Active task: SALES-SLIPS-20261126

- Owner: Codex for Folk, user-requested sales payment-slip attachments.
- Branch: `codex/sales-payment-slips`; source `eb40888` (current app/project baseline, descendant of `origin/develop` at `40721b5`). Preserve pending project integration; no old-UI replacement.
- Scope / lock: `js/sales.js`, sales evidence module/styles, sales data contract in `js/data.js`, private slip endpoints in `worker/src/lark.js`, scoped sales-list indicator in `js/workspace.js`, asset wiring in `index.html` / `sw.js`, tests and synthetic QA/handoff. SUCHA retains shared integration review.
- Prior project implementation is committed; this task takes the same owner's local shared-file lock for the sales follow-up only. No other owner's active lock is present.
- Status: LOCAL_COMPLETE; `npm run check` passed 676/676 with relay validation 9/9. Browser upload/save/reload/open/cancel verified with synthetic evidence; desktop 1440 x 940 and mobile 390 x 844 screenshots in `qa/sales-slips/`. Preserve DATA_ONLY / SAFE_OFF and same-origin API. External Workers Build remains unresolved: no remote push/configuration/deployment in this task. Handoff: `qa/sales-slips/README.md`.
- 2026-11-26 publication update: user requested `gitpush deploy` after the scoped release preflight. Pushed `845ea5bc2181bffe7b6f8b4935cdde98e3bcffb8` to `folk/sales-payment-slips`; GitHub `npm-check` passed (run `45735939839`). Draft integration PR: https://github.com/fxlk2112/kaset-poomjai/pull/18. The independent `Workers Builds: flytechfarm` check failed again; no retry was issued. Automatic approval review rejected the attempted `farmbackup` production deployment because explicit `APPROVE_PRODUCTION_DEPLOY` was missing; the command did not execute. Pages deploy and production binding changes were not attempted. `NOT_DEPLOYED`; next action is Pick's explicit production approval for this exact release and the required `FARMULTIMATE_API` binding.

### Active task: PROJECTS-TRIALS-20261124

- Owner: Codex for Folk, explicitly requested in the current chat on 2026-11-24.
- Branch: `codex/projects-trials-v1` (isolated managed worktree).
- Base: `origin/develop` at `40721b5`.
- Incoming UI source: `origin/codex/release-multiplot-20261013` at `3f8d208`.
- Scope / lock: reconcile the current UI with develop safeguards; projects, trial links, activity reuse, crop-cycle cost views, report draft, their tests and local preview.
- Shared files in this task: `index.html`, `js/app.js`, `js/data.js`, `js/auth.js`, `js/lark.js`, `css/style.css`, `sw.js`; preserve same-origin API and DATA_ONLY / SAFE_OFF. Integration review remains with SUCHA.
- No production mutation, hardware action, remote branch rewrite or deployment. The 2026-11-25 follow-up authorizes scoped development publication on the owner feature branch and a draft PR to develop.
- Existing untracked `docs/rnd/` in the original checkout is preserved.
- Status: LOCAL_VISUAL_VALIDATED; crop notebook revised against the user's 2026-11-24 reference. `npm run check`: 620/620, relay 9/9. Desktop 1674 × 940 and mobile 390 × 844 browser evidence in `qa/cycle-notebook/`; see `design-qa.md` and `docs/CYCLE_NOTEBOOK_HANDOFF.md`. Lock includes `js/cycle-notebook.js`, `css/cycle-notebook.css`, cycle wiring in `js/app.js`, `js/workspace.js`, `js/workspace-flows.js`, preview, tests and QA. Existing records and canonical cost calculations preserved. NOT_DEPLOYED.
- Baseline reconciliation also covers `js/workspace.js`, `js/recovery.js`, the Worker merge and migration naming; SUCHA retains integration ownership.
- 2026-11-24 revision: LOCAL_WORKFLOW_VALIDATED — corrected selected draft, measurement, booklet and mobile activity flows; added document evidence and crop cost/kg. Same owner/branch/lock, including project planner/record/report/DOCX modules, scoped styles, task wizard, tests and QA. `npm run check`: 636/636, relay 9/9; desktop/mobile browser interaction and Word/native print verification recorded in `qa/projects-workflow/validation.md`. See `docs/PROJECTS_WORKFLOW_HANDOFF.md`. Original audit artifacts preserved. Local changes uncommitted; no push or deployment. NOT_DEPLOYED.

| Area | Owner | Current lock |
|---|---|---|
| Farm / Map / Planner / Analytics / Water / Telemetry | Pick + SUCHA | `AVAILABLE_BY_TASK_LOCK` |
| Stock / Sales / Products / Import / Market Price | Folk | `READY_FROM_ORIGIN_DEVELOP` |
| Shared shell / contracts / CI / release preparation | SUCHA | `AVAILABLE_BY_TASK_LOCK` |
| `master` and Cloudflare production | Pick approval | `LOCKED_NEEDS_APPROVE_PRODUCTION_DEPLOY` |

## Development Push Policy

The one-time development approval authorizes publication of this reviewed baseline and routine pushes to owner feature branches under `docs/FEATURE_OWNERSHIP.md`. Future work uses Pull Requests into `develop`. It does not authorize direct routine pushes to `develop`, changes to `master`, production binding/deploy, secret/config writes, branch/data deletion or hardware action.

## Remaining External Setup

- Branch protection is `BLOCKED_NEEDS_REPOSITORY_ADMIN`: the authenticated SUCHA account has push permission but not repository admin permission. An admin must apply this once to `develop` and `master`: Pull Request required, one human approval, `npm-check`, no force push or deletion.
- Configure the Pages `FARMULTIMATE_API` Service Binding only during an approved production release.

## Safety

`DATA_ONLY / SAFE_OFF / output_control_allowed=false / Raspberry Pi 5 sole writer / NOT_DEPLOYED`

## Next Action

2026-11-25 publication checkpoint: feature commit b132c6114d03756b8c940c30fd69322e04cbcf24 published to folk/projects-trials-v1; GitHub Actions npm-check passed (run 45576707306). The independent existing Workers Builds: flytechfarm check failed and exposed no failure cause; further pushes paused pending inspection of that external integration. Draft PR creation returned GitHub connector 403, and Edge is signed out; no PR created. User sign-in requested. Publication-status notes and prepared PR body remain local. Live staging does not exist; NOT_TESTED / NOT_DEPLOYED (no successful deployment observed). See docs/PROJECTS_ONLINE_READINESS.md for evidence and the single next action.

2026-11-25 online-readiness follow-up: LOCAL_INTEGRATION_VALIDATED / LIVE_STAGING_PENDING under PROJECTS-TRIALS-20261124, same owner/branch/base. Two isolated clients exercised shipped auth + Pages + Worker code with in-memory SQLite/R2 adapters: project/results/photos/report/cost round-trip, concurrent edit rejection, offline/binding failure and oversized state retention passed. Corrected Worker photo upload/read/delete to support /api/photo while retaining legacy Worker /photo paths. npm run check 669 passed, 0 failed, relay 9/9. User confirmed there is no separate staging site or test account. Scoped development commit/publication and draft PR to develop are being prepared; no live cloud certification or deployment. SUCHA retains shared-file integration ownership. See docs/PROJECTS_ONLINE_READINESS.md.

2026-11-25 all-task-surfaces follow-up: LOCAL_WORKFLOW_VALIDATED under PROJECTS-TRIALS-20261124, same owner/branch/base. Shared completion circles now cover activity lists, selected-day lists in global/crop calendars, plot summaries, central work and notifications, alongside existing project/history/home circles. Lock includes shared task rendering/completion in js/app.js, js/projects.js, js/notify.js, scoped css/project-workspace.css, asset versions, relevant tests and QA. Material completion from task details and compatibility handlers also requires quantity/cost review before mutation. Desktop 1440x940 and mobile 390x844 screenshot/readback passed; mobile targets 44x44, no page overflow, browser error log empty. Missing-price confirmation blocked; cancellation retained planned work; synthetic central task completed once and appeared in activity history. npm run check 664 passed, 0 failed, relay 9/9. Existing drafts/canonical accounting preserved. See docs/ALL_TASK_CIRCLES_HANDOFF.md and qa/all-task-circles/validation.md. Uncommitted; NOT_DEPLOYED.

2026-11-25 home-circle follow-up: LOCAL_WORKFLOW_VALIDATED under PROJECTS-TRIALS-20261124, same owner/branch/base. Shared completion circles added to the farm overview work list, with separate detail buttons and plot-qualified accessible names. Lock: js/workspace.js, scoped css/workspace.css, index.html/sw.js asset versions, QA and handoff. Desktop/mobile screenshot/readback passed; completing a synthetic task reduces pending count; fertilizer circle opens quantity/cost review and cancellation preserves its plan. npm run check 662 passed, 0 failed, relay 9/9. Existing data paths and original preview drafts preserved. See qa/home-circles/validation.md. NOT_DEPLOYED.

2026-11-25 circle completion follow-up: LOCAL_WORKFLOW_VALIDATED under PROJECTS-TRIALS-20261124, same owner/branch. Accessible 44px circle controls in plot/crop history and project lists, including mobile task selection. Material work opens actual quantity/cost review before confirmation; canonical activity/stock/cost paths and original drafts preserved. Lock includes existing project/history modules, shared activity form/completion wiring, js/inspection.js confirmation-label handling, scoped styles, asset versions, tests and QA. Synthetic 130-baht completion increased project and cycle totals once, consumed 10kg once, and retained original planned date. Desktop/mobile screenshot/readback passed; npm run check 662 passed, 0 failed, relay 9/9. See docs/TASK_CIRCLES_HANDOFF.md and qa/task-circles/validation.md. Existing changes uncommitted. NOT_DEPLOYED.

2026-11-25 linked-cost audit: LOCAL_ACCOUNTING_VALIDATED under PROJECTS-TRIALS-20261124, same owner/branch. Actual synthetic save of stock chemical 90 + labor 210 = 300 appeared once with the same activity ID in plot/cycle history and project; cycle cost 2,465 -> 2,765. Editing labor to 260 changed project cost to 350 and cycle cost to 2,815; repeated edit-save/reload left costs and stock unchanged. Two new accounting regression tests cover shared views, edits/reload, project relinking and planned/failed exclusions. npm run check: 657 passed, 0 failed, relay 9/9. No product code change needed. Original preview drafts preserved; isolated loopback QA server stopped. See docs/LINKED_COST_AUDIT_HANDOFF.md and qa/linked-cost-audit/validation.md. NOT_DEPLOYED.

2026-11-25 history follow-up: LOCAL_WORKFLOW_VALIDATED under PROJECTS-TRIALS-20261124, same owner/branch. Separate recorded outcomes from planned work, group by date and open details from compact activity rows in crop-cycle and plot history. Scope: js/cycle-notebook.js, css/cycle-notebook.css, plot-history wiring in js/app.js, asset versions, tests and QA. npm run check: 655 passed, 0 failed, relay 9/9. Desktop 1440x940 and mobile 390x844 screenshot/readback passed after correcting mobile action layout and restored-route initialization. Final reload/detail navigation has no new browser errors. Canonical activity/cost data and existing drafts preserved. See docs/PLOT_HISTORY_HANDOFF.md and qa/plot-history/validation.md. NOT_DEPLOYED.

2026-11-25 project suggestions follow-up: LOCAL_WORKFLOW_VALIDATED under PROJECTS-TRIALS-20261124, same owner/branch. Activity form recommends matching plot/cycle projects before save; preserves explicit choice/drafts and clears mismatches after context changes. js/projects.js, js/app.js, js/task-wizard.js, scoped CSS, asset versions and tests updated. npm run check: 648 passed, 0 failed, relay 9/9. Desktop/light and mobile/dark browser evidence plus successful linked chemical-cost save in qa/project-suggestions/. See docs/PROJECT_SUGGESTIONS_HANDOFF.md. Existing user draft retained. NOT_DEPLOYED.

2026-11-25 usability follow-up: LOCAL_USABILITY_VALIDATED under the same PROJECTS-TRIALS-20261124 owner/lock. Ordinary projects can start with only a name; plot/cycle context is optional and inherited from the crop notebook. Tasks, work records and booklets do not require a trial. Corrected fertilizer misclassification and false overdue status for undated work. npm run check: 643 passed, 0 failed; relay 9/9. Desktop 1440x940 and mobile 390x844 inspected. See docs/PROJECTS_USABILITY_HANDOFF.md and qa/project-usability/audit.md. Existing changes/evidence preserved. NOT_DEPLOYED.

Review the PROJECTS-TRIALS-20261124 local preview with the user before SUCHA integrates it into develop.
