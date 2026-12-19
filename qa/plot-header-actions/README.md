# Plot header and compact actions

Date: 2026-12-08 (Asia/Bangkok)

- Owner: Codex, user-reported UI screenshots; SUCHA integration review retained.
- Branch: `codex/plot-header-actions`; source `81eb125`, refreshed `origin/develop` verified as ancestor.
- Task / Scope: Correct the reported plot-header spacing and round history text buttons in the existing app.
- Files changed: scoped styles in `css/appearance.css`; stylesheet versions in `index.html`, `collector.html`, `wallet-preview.html`; service-worker cache version in `sw.js`; `COLLAB_STATUS.md` and this QA evidence.
- Commit: Included in `fix: restore plot header spacing and compact actions`.
- Validation: `npm run check` passed 844 tests, 0 failures; `RELAY_VALIDATION_OK messages=9`. `git diff --check` passed. Browser evidence below.
- Blocked / Risks: No blocker. Responsive viewports were tested, not physical devices. The compact-button rule applies to shared `.btn-sm` text controls; primary large buttons and circular completion controls retain their existing shapes. Every nested screen was not re-audited.
- Deployment: NOT_DEPLOYED. Local commit only; no push or production writes.
- Next action: Review the corrected plot page in the local preview at `http://127.0.0.1:4203/`.

## Confirmed causes and correction

- Legacy `.cw-detail > .card` spacing still computed to `20px 0px` after the shared theme restored card backgrounds, leaving the plot contents against the rounded edge. Restored 24px padding on desktop and 16px on mobile, an aligned icon/title row, 24px/22px title, and four/two metadata columns.
- Shared 24px button corners made a 57px-wide edit action look circular. Compact text controls now use 10px corners while retaining 44px height; history actions have at least 72px width. The action column now receives 20% of the table so detail/edit fit together at the tested desktop width.
- The existing return action used a right-facing chevron. Its visible icon is now rotated left; navigation handler unchanged.

## Header checks

| Screenshot | Result |
|---|---|
| [01 desktop light](01-plot-header-desktop-light.png) | 1440×1000: 24px inner padding, icon/title in one flex row, clear metadata hierarchy. |
| [06 desktop dark](06-header-desktop-dark.png) | Same spacing and neutral theme on dark surfaces. |
| [03 mobile light](03-header-mobile-light.png) | 390×844: 16px padding; compact context shown; metadata/tools remain collapsed initially. |
| [04 mobile dark expanded](04-header-mobile-dark-expanded.png) | Expansion shows two 147px metadata columns and existing plot tools; collapsing works. Document width 380px within the 390px viewport including scrollbar. |

## History-action checks

| Screenshot/check | Result |
|---|---|
| [02 desktop light](02-history-desktop-light.png) | Details/edit align at the same y position. Computed dimensions: detail 100×44px, edit 72×44px, both 10px radius. Green surrounding outline is keyboard focus on the scrollable region. |
| [05 mobile dark](05-history-mobile-dark.png) | Existing stacked mobile history rows remain readable; rectangular edit action retains a 44px touch target. |
| Edit | Opens the correct existing activity form for the first row; closed without changes or saving. |
| Details | Opens the matching activity detail on mobile; closed without changes. |
| Back | Returns from plot to overview. Icon readback is `matrix(-1,0,0,-1,0,0)` for the original right chevron. |

The viewport override was reset after QA. Theme restored to the initial dark preference. No activity completion, cost/stock transaction or record save was performed. Seven incomplete records were not edited. No business logic, data schema, API, financial review flow or hardware contract changed; DATA_ONLY / SAFE_OFF retained.
