# Tessel fidelity correction — 8 December 2026

## Why the first pass missed

The user correctly reported that the first implementation did not reproduce the reference's motion or surfaces. Functional tests alone did not establish visual fidelity. This correction follows a live browser review of <https://demo.codeandchill.store/tessel/home>, including its theme switch, settings and native scrolling.

Observed in the reference: translucent light/dark glass cards, 24px corners, highlighted edges, floating shell, contrasting solid accent cards, a circular theme reveal from the clicked control, and staggered scroll-triggered opacity/translation/scale entrances. The reference's studio content, background photograph and monochrome brand are not copied into the farm workflow; the existing green identity, navigation and real farm data remain.

Actual defects in the first pass: the legacy `#view` radius token still resolved to 8px, `view.no-anim` suppressed page entrance, and theme changes were instant palette updates. These were replaced with scoped shared tokens, an independent IntersectionObserver/WAAPI presentation module and a View Transition circle. Specificity conflicts discovered during this correction (accent panel background, pill buttons and sidebar overflow) were also fixed.

## Interaction and visual checks

1. Captured the live reference in dark/light and scrolled states (`01`–`03`). Compared its light capture and the corrected farm capture together. Both desktop viewports were 1440×1000; the farm full-page image extends below the viewport.
2. On the local main app with synthetic QA data, checked light/dark at 1440×1000. Verified 24px card/pill corners, opaque text-entry dialogs, contrasting plot panel, sidebar scroll width equal to client width, and actual theme-circle rendering (`06`–`08`).
3. Checked mobile at 390×844 and 360×800. Neither had document horizontal overflow. The seven-day strip and floating bottom navigation remained usable. Full-page screenshots retain fixed navigation at the capture viewport boundary; this is not its position in the scrolling document (`09`, `11`, `14`).
4. Scrolled natively from the mobile overview into the project section. Four successive DOM readbacks showed opacity 0.118 → 0.368 → 0.554 → 0.717, translation 29.99 → 21.48 → 15.15 → 9.62px and scale approaching 1. After completion: opacity 1, transform none, no running reveal marker. See `scroll-readback.json`. This is actual runtime evidence, not just code inspection. The animation runs once per section per navigation scene, with no wheel/touch interception.
5. Enabled Calm from the appearance dialog: theme changed immediately, no transition marker, dialog animation `none`. Restored system motion. OS reduced-motion remains authoritative (`12`).
6. Entered a temporary synthetic title in the existing batch-entry draft and clicked the header theme switch. The exact unsaved title remained, with no form rebuild or confirmation submission (`17`, `18`). Cleared the temporary title and returned to overview. Also checked cross-tab preference propagation with an open activity form.
7. Verified the existing profile theme buttons pass their own click origin and update pressed state. Checked shared dark surfaces in calendar and stock (`15`, `16`). The stock page still displayed 9 kg and inventory value 450 baht.

Motion settings: 680ms card entrance, 85ms stagger capped at 340ms; 720ms circular theme reveal; native scrolling retained. Unsupported View Transition/IntersectionObserver paths remain immediately visible and usable. Keyboard focus finishes active entrances instead of hiding a focused control. Changing back from Calm resumes observation without replaying completed sections.

## Cost, stock and missing data check

Read-only verification of the already persisted local Pages/Worker/SQLite QA fixture: PASS. One fertilizer activity remains 1 kg / 50 baht; plot, cycle and project each total 250 baht with a single 50-baht increment. Stock remains 9 kg from the original 10. Task count is unchanged. All seven incomplete records remain missing exactly as before, apart from pre-existing empty-field normalization. No new costed record was submitted during this correction.

## Automated validation

- `npm run check`: 844 passed, 0 failed; relay validation 9 passed.
- Three new behavior regressions: clicked-origin theme wipe/draft retention; rapid/same-theme/reduced-motion cleanup and fallback; scroll intersection, once-per-scene behavior, Calm resume and keyboard focus.
- Existing canonical cost/stock verifier: PASS.
- `git diff --check`: PASS.

## Handoff

- Owner: Codex under explicit user request; SUCHA integration review.
- Branch: `codex/system-theme-motion`; correction based on `38c00de`, refreshed `origin/develop` confirmed as ancestor.
- Task / Scope: Correct reference fidelity in system themes and motion on the existing main app.
- Files changed: shared `css/appearance.css`, `js/appearance.js`, new `js/app-motion.js`; scoped hooks in `js/app.js` and `js/auth.js`; asset/cache versions in `index.html`, `collector.html`, `wallet-preview.html`, `sw.js`; focused tests, QA and collaboration status.
- Commit: See the correction commit containing this report and the final handoff.
- Validation: Automated and browser checks above PASS; current-run unedited captures are in this directory.
- Blocked / Risks: No blocker. This is an adaptation of the reference's surfaces and motion, not a pixel-for-pixel clone of its studio layout. Real-phone performance, authenticated companion workflows and deployed service-worker upgrade were not exercised. Browser visual checks cover the listed pages; they are not a full accessibility certification.
- Deployment: **NOT_DEPLOYED**. No push, production writes, backend/schema changes or hardware actions. DATA_ONLY / SAFE_OFF and same-origin `/api` retained.
- Next action: Review <http://127.0.0.1:4203/>; use the header sun/moon toggle and scroll to the lower cards.
