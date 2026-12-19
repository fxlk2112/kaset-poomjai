# System themes, scrolling and motion — 2026-12-08

Implements the user's request in the main FARMULTIMATE entry, preserving the completed overview design and canonical activity/material workflows. This changes presentation, navigation and device preferences, not accounting, stock mutation, API or hardware rules.

## What changed

- Shared green light palette with off-white page background, white cards and visible borders; charcoal dark palette with distinct surfaces and readable green accents.
- A 44-pixel theme button in the header. Account → การแสดงผล exposes light, dark, system and timed modes, larger text and reduced motion. Existing preferences are reused; changing appearance does not rebuild forms or lose drafts.
- Short 180 ms control/dialog transitions; reduced motion honors both the user's selection and the operating system, including explicit JavaScript scrolling. Native scrolling, themed visible scrollbars and horizontal scroll for large-text week navigation; no wheel interception or auto-scrolling animation.
- Stock and ledger render 25/50 entries per page. History/activity/material-date lists load 25 more on request. Filtering happens before slicing; counts and financial totals use the full matching collection. List filters, page and reading position are retained where the view remains in the same scope.
- Activity and stock evidence use a manual image dialog with previous/next buttons, arrow keys, pointer swipe, Escape and focus restoration. Images never auto-advance.
- Collector and wallet companion pages share the theme tokens. Wallet reuses its existing theme button, so there is only one control; its old independent body-class toggle is retained only as a fallback without the shared module. Wallet authentication remains locked at boot. The existing wallet security test now checks the required `wallet-locked` class token while allowing an additional presentation class.
- New public assets included in the service-worker shell and release artifact; no new dependency.

## Preview and reproducibility

From the repository, run `node qa/system-appearance/serve-backend.mjs`, then open <http://127.0.0.1:4203/>. Only one instance should run on this port. Node must support `node:sqlite`.

The loopback-only server uses the shipped Pages `/api` proxy and Worker handlers with synthetic SQLite/photo adapters. No cloud resource or production account is used. The fixture extends the main-overview test with 60 zero-quantity stock entries, 65 zero-cost inspection entries and two explicitly synthetic SVG photos. The underlying three plots, two projects and seven incomplete records remain available. Dates are fixed QA data, not application defaults.

Runtime database, session material, baseline and logs live in `.private/`, explicitly ignored by this directory's `.gitignore`. Do not publish them. Reloading does not reseed the database. The QA response alone disables service-worker registration, so browser checks exercise current source; offline asset assembly is covered by `npm run check`.

## Theme, scrolling and interaction checks

- Desktop 1440×1000: overview, activities, plot history, materials, projects/detail, calendar, stock, ledger, sales and settings inspected in dark mode; light/dark switching and chart colors checked.
- Mobile 390×844 and 360×800: no document horizontal overflow. At 360 with larger text, the week strip scrolls independently instead of overlapping labels. The fixed record navigation remains reachable.
- Project idea and batch-work draft text survive theme changes. Theme/reduced-motion preferences survive reload. Explicit calm mode gives zero-duration transitions; normal mode restores 180 ms control transitions.
- Stock: 61 entries, page 2 shows 26–50; changing to 50 shows 1–50; searching QA 60 finds the last item and resets the page. Stock valuation stays based on all stock, not only rendered cards.
- Ledger: 81 rows before the material confirmation, 25 rendered per page, unchanged 300-baht whole-result cost across pages; search QA 65 finds the final matching entry. Unit regression also checks 61 ten-baht records: 610 total across pages, 10 after filtering to one.
- Plot history: 72 recorded activities after material confirmation, 25 → 50 on load-more; date grouping and search remain usable. Material date/name views both show the same 1 kg / 50 baht result.
- Evidence: buttons, ArrowLeft, Escape/focus restoration and a horizontal pointer drag at mobile viewport all verified. No automatic slide advance.
- Collector login button contrast checked after correction. Wallet checked at its locked PIN screen only. Its backing wallet service is deliberately unavailable in this QA harness; no unlock or real financial flow was performed.
- Browser console: no errors captured in the main-app acceptance run. Tests use a desktop browser with responsive viewports, not physical iOS/Android devices.

## Cost, stock and missing-data checks

The mobile completion circle for “ใส่ปุ๋ยครั้งที่ 2” opened the existing quantity/cost review. Empty quantity was rejected. Entering 1 kg showed 50 baht before confirmation. After saving, the UI acknowledged sync; the browser reloaded, edited and saved the same record unchanged, then reloaded again.

`node qa/system-appearance/verify.cjs` read the persisted synthetic database and passed:

| Check | Result |
| --- | --- |
| Material activity | One record, 1 kg, 50 baht |
| Plot / cycle / project cost | 250 baht each; each increased by 50 once |
| Whole-farm activity cost | 350 baht; increased by 50 once |
| Stock | 10 → 9 kg once; value 450 baht |
| Task count | Unchanged after completion and re-save |
| Seven incomplete records | Unchanged except existing empty-field normalization |

The browser/API test validates the unchanged canonical write path; pagination never feeds a sliced list into accounting or stock mutations.

## Automated validation

- `npm run check`: **841 passed, 0 failed**; relay validation: **9 messages passed**. Includes release assembly/asset checks and same-origin/fail-closed contracts.
- Five focused regressions cover theme resolution, preferences, reduced motion/blocked storage, pagination/load-more boundaries and whole-result ledger totals.
- `git diff --check`: PASS.

## Visual evidence

All images are unedited browser captures of synthetic data. Main comparisons: `desktop-light.jpg`, `desktop-dark.jpg`, `mobile-viewport.jpg`, `mobile-dark-viewport.jpg`. Additional captures cover appearance controls, large text, calendar, project, stock, ledger, material review, batch entry, evidence slider and companion gates.

Full-page mobile captures retain the fixed navigation at the capture viewport boundary; use the `*-viewport.jpg` files to judge its actual screen position.

## Handoff

- Owner: Codex under explicit user request; SUCHA integration review. Scoped Stock/Sales edits are presentation adapters only.
- Branch: `codex/system-theme-motion`, based on `d8e42ba`; `origin/develop` verified as ancestor.
- Task / Scope: System light/dark styling, accessible appearance preferences, native scrolling/list windows and evidence navigation.
- Files changed: `css/appearance.css`; `js/appearance.js`, `js/list-navigation.js`, `js/evidence-viewer.js`; scoped integrations in auth/app/stock/ledger/cycle/materials/overview/calendar/inspection/sales and the theme adapter in `js/wallet-read-ui.js`; `index.html`, collector/wallet companion HTML, `sw.js`; focused appearance tests and wallet boot-class assertion; QA fixtures, evidence and collaboration status.
- Commit: Implementation commit on this branch; exact revision is supplied with the final handoff.
- Validation: 841 tests, relay 9, responsive browser acceptance and persisted canonical cost/stock verification PASS.
- Blocked / Risks: No implementation blocker. Wallet/collector authenticated workflows, physical-phone behavior and deployed service-worker upgrade were not exercised in this local run. List windowing reduces rendered rows; it does not add backend pagination or reduce the initial sync payload.
- Deployment: **NOT_DEPLOYED**. No push, production writes or hardware actions. DATA_ONLY / SAFE_OFF and same-origin `/api` retained.
- Next action: Review the main-app preview at <http://127.0.0.1:4203/>.
