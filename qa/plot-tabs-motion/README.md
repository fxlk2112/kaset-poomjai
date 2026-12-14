# Plot actions and animated navigation — 2026-12-08

- Owner: Codex, user-authorized; SUCHA shared integration review retained.
- Branch: `codex/plot-tabs-motion`, based on `05d066c`; refreshed `origin/develop` ancestry verified.
- Task / Scope: Align edit buttons independently of evidence-label length; change plot navigation into a single rounded track with Aviro-inspired selection motion.
- Files changed: `css/appearance.css`, `js/app.js` (render/mount/capture only), `js/cycle-notebook.js` (action wrapper only), new `js/plot-tabs.js`, its focused tests, asset/cache references in `index.html`, `collector.html`, `wallet-preview.html`, `sw.js`, QA evidence and `COLLAB_STATUS.md`.
- Commit: local branch HEAD containing this handoff; exact hash provided in the final response.
- Deployment: NOT_DEPLOYED. No push, production interaction or hardware action.
- Next action: Review the local preview at `http://127.0.0.1:4203/`.

## Edit-button alignment

Verified using existing QA plot A history, including rows with `ดูรายละเอียด` and the `2 รูป` row. The evidence control and edit button now occupy independent grid columns; a 220px table action column preserves room at intermediate widths. Planned-work rescheduling occupies a separate row in the same action cell.

- 1440×1000 desktop: all five sampled edit controls x=1294, width=72, height=44 CSS pixels. Evidence controls width=118 regardless of label.
- 1024×800: evidence control clientWidth=scrollWidth=118; label does not spill into edit. Existing table scroll remains local to its region.
- 390×844 mobile: edit controls x=268, width=72, height=44 across both evidence types. Main page width equals document viewport width (380 after the scrollbar).
- 320×740 narrow check: edit controls x=198, width=72, height=44; document width=viewport width=310.
- Screenshots: `desktop-light-actions.png`, `tablet-actions.png`, `mobile-light-actions.png`, `mobile-dark-actions.png`.
- Measured evidence: `desktop-readback.json`, `mobile-readback.json`.

## Rounded plot tabs and motion

Inspected the live [Aviro reference](https://demo.codeandchill.store/aviro/reports/receipts): rounded shared track, stretching clip-path thumb and compressed button press. Implemented a 480ms stretch/slide and a restrained 360ms press rebound using the existing pine/neutral palette.

- All five views remain reachable: overview, cycles, activities, materials, plot information/water data.
- On mobile, the track scrolls horizontally instead of truncating long labels or creating rectangular rows. Keyboard navigation reveals the selected tab.
- Removed the legacy mobile sticky `top` offset from this new track; screenshot/readback confirmed track and scroll frame have the same Y position.
- Arrow keys, Home and End switch views and restore focus after the app rebuilds the DOM.
- Browser motion readback from cycles to activities: intermediate clip `inset(4px 613.098px 4px 201px round 999px)`; settled clip `inset(4px 465px 4px 424px round 999px)` matches the inline target.
- Calm preference tested through the UI: selected clip equals target immediately. Restored motion preference to System and original dark theme after testing; temporary viewport override reset.
- Screenshots: `desktop-light-tabs.png`, `desktop-dark.png`, `mobile-light-tabs.png`, `mobile-dark-tabs.png`. Mobile tab screenshots use QA plot B; mixed-evidence action checks use QA plot A.

## Validation and boundaries

- `npm run check`: **848 passed, 0 failed**; `RELAY_VALIDATION_OK messages=9`.
- New behavior tests cover focus/scroll after DOM replacement, interruption during rapid selection, plot isolation, real resize versus initial observer delivery, reduced-motion/fallback behavior and arrow/Home/End navigation.
- Initial release-artifact test failed because the new script was untracked and the assembler includes Git-tracked assets only. Added the script to the local Git index, then the complete check passed. Final CSS adjustment was followed by another complete passing check.
- No browser console errors observed in the final local preview.
- No task, cost, stock or project record writes performed. Seven incomplete records were not filled. Existing quantity/cost review handlers and transaction calculations were not changed; the existing regression suite passed. No new production stock/cost transaction test is claimed.
- DATA_ONLY / SAFE_OFF and same-origin API behavior retained.
- Limitations: viewport emulation in the in-app Chromium browser, not a physical phone/Safari test. This change styles plot navigation and shared history actions; other unrelated segmented controls retain their existing style.
