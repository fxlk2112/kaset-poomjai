# Neutral grey and pine theme

Date: 2026-12-08 (Asia/Bangkok)

- Owner: Codex, explicit user selection of the grey + pine palette; SUCHA integration review retained.
- Branch: `codex/pine-neutral-theme`, source `3e7b9b5`; refreshed `origin/develop` verified as ancestor before editing.
- Task / Scope: Apply the selected neutral palette to the existing main app's shared screen theme, keeping existing layouts, search improvements and motion behavior.
- Files changed: `css/appearance.css`, browser theme color in `js/appearance.js`, PWA colors in `manifest.json`, asset versions in `index.html`, `collector.html`, `wallet-preview.html`, service-worker cache version in `sw.js`, this evidence and `COLLAB_STATUS.md`.
- Commit: This handoff is included in the implementation commit `style: apply neutral grey and pine palette`.
- Deployment: NOT_DEPLOYED. No push or production changes.
- Next action: Review the main-app local preview at `http://127.0.0.1:4203/`.

## Changes

- Light: neutral grey page, opaque white cards, grey input surfaces, pine green primary controls and focus rings.
- Dark: charcoal page, separate card/input layers and subdued green accents.
- Removed large green gradients and translucent backgrounds from the shared shell/cards; overview plot card now matches the other cards.
- Native progress bars, selected states, search frames and select options use the shared palette. Placeholder opacity is 1 for readable secondary text.
- Ledger cost/revenue summary colors previously used fixed light-mode colors that were difficult to read in dark mode. Summary amounts, positive/negative amounts and type badges now use semantic theme variables.
- Updated browser/PWA colors and cache versions. No task, accounting, inventory, sync or record-write logic changes.

## Desktop and mobile visual checks

Actual local browser screenshots and DOM/computed-style readback, desktop 1440×1000 and responsive mobile 390×844. Screenshots were inspected. Temporary viewport override was reset and the preview was returned to the light overview. These are responsive browser checks, not physical-device testing.

| Evidence | Observed result |
|---|---|
| [01 desktop light](01-overview-desktop-light.png), [02 desktop dark](02-overview-desktop-dark.png) | Grey/charcoal page, opaque cards, pine selected day and primary controls, subdued progress bars. Body background image is `none`. Browser theme color matches the page. |
| [03 mobile dark](03-overview-mobile-dark.png), [04 mobile light](04-overview-mobile-light.png) | Overview fits the viewport; no page-level horizontal overflow in checked views. |
| [05 plot search](05-plot-search-light.png) | Single search frame with pine focus; `คะน้า` returns plot B, 1 of 3; clear restores all 3. |
| [06 light form/select](06-form-select-light.png), [07 dark mobile form](07-form-mobile-dark.png) | Neutral form sections, readable labels and input values, visible select focus. Existing task opened and closed without field changes or submission. |
| [08 mobile stock](08-stock-mobile-dark.png), [09 stock filters](09-stock-filters-mobile-dark.png) | Dark search/input boundaries and the existing direct filter dialog remain usable. No material or stock changes submitted. |
| [10 project list](10-projects-desktop-dark.png) | Neutral composer/cards and muted native progress bars. |
| [11 ledger dark](11-ledger-desktop-dark.png), [12 ledger light](12-ledger-desktop-light.png) | Readable table hierarchy, search/filter controls and corrected cost/revenue colors. Dark summary readback: cost `rgb(239,200,135)`, revenue `rgb(166,201,182)`. |
| [13 calendar](13-calendar-desktop-light.png) | Neutral calendar panels and pine selected day/primary action; warning color retained. |

The pre-existing user tab contained an open edit form and was not reloaded or dismissed. Inspection used a separate local preview tab.

## Contrast readback

Computed shared tokens are saved in [palette-readback.json](palette-readback.json); relative luminance calculations are in [contrast-readback.json](contrast-readback.json).

| Pair | Light | Dark |
|---|---:|---:|
| Primary button label/background | 7.93:1 | 7.09:1 |
| Main text/card | 14.94:1 | 13.04:1 |
| Secondary text/card | 5.45:1 | 7.44:1 |
| Placeholder/input | 5.12:1 | 7.99:1 |
| Focus outline/card | 7.93:1 | 7.06:1 |

Placeholder opacity readback is `1`. These ratios cover the listed color pairs, not a complete accessibility certification.

## Validation

- Final `npm run check`: 844 tests passed, 0 failed; `RELAY_VALIDATION_OK messages=9`.
- `git diff --check`: PASS (LF/CRLF normalization warnings only).
- `manifest.json` parses successfully.
- Browser and computed-style checks listed above completed after loading the revised assets; final ledger captures include the semantic color fix.

## Data and safety boundaries

- Browser QA made no activity completion, record save, inventory or cost transaction. Seven incomplete records were not edited by this task.
- Existing automated tests cover business rules. No fresh transaction save/re-save test or unchanged-snapshot assertion is claimed here: this local QA dataset was also in use, so screenshots can reflect different live task/stock counts.
- DATA_ONLY, SAFE_OFF, same-origin API and financial review flows are unchanged.
- Blocked / Risks: No blocker. Native select popups vary by browser/OS; the checked evidence covers the field/focus and computed option colors, not every platform's popup. Companion collector/wallet styles inherit the versioned theme but their authenticated flows and every nested screen were not visually re-audited. No PDF export or production testing was performed.
