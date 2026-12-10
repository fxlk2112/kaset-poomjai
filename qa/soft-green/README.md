# Softer green refinement — 8 December 2026

## Color review

The selected day and primary action previously used bright mint `#a8d4b5` on the dark background. They drew more attention than the task content. The existing layered backgrounds and warning colors were useful and are retained.

Selected days and primary actions now use muted forest green: dark `#42604b` with `#f0f3ed` text; light `#466753` with white text. Dark-theme text/icon/progress accents use sage `#91ab96`. A fine border preserves selection visibility without a luminous fill. Task-count dots use the same palette; failed-task dots retain amber.

## Overview check

1. Captured the current local QA overview in dark mode before changing colors (`before-dark.jpg`).
2. Reloaded the edited main app, selected the same 7 December date, and checked at 1440×1000. The selected day computes to RGB(66,96,75), text RGB(240,243,237), with the inset selection edge. Captured both themes (`after-dark.jpg`, `after-light.jpg`).
3. Checked overview at 390×844 in both themes; no horizontal overflow. Selected day retains its visible edge and pressed state (`overview-*-mobile.jpg`).

## Activity form check

The user supplied an additional screenshot of the activity form during this refinement. The step badge, selected “done” mode and review button now use the same muted primary fill. The optional-project panel uses a neutral surface instead of a separate saturated green patch. Its headings and labels use the shared text colors.

Opened the existing synthetic draft, checked actual computed colors, and captured the form on desktop and mobile in dark mode plus mobile light mode. The step badge, selected mode and review button all compute to `#42604b` / `#f0f3ed` in dark mode; the light review button computes to `#466753` / white. No confirmation/save was submitted. Draft content was not edited.

## Validation

- `npm run check`: **844 passed, 0 failed**; relay validation: **9 passed**.
- Text/fill contrast calculated from the rendered solid colors: **6.24:1 dark**, **6.31:1 light**. This verifies these specific pairs, not full accessibility compliance.
- Browser screenshots/readbacks: desktop 1440×1000 and mobile 390×844. Physical-phone screen comfort remains subjective and was not measured.
- Read-only persisted cost/stock verification: PASS; one 50-baht/1-kg activity, plot/cycle/project each 250 baht, stock 9 kg, task count unchanged; seven incomplete records remain unchanged.
- `git diff --check`: PASS. Animation logic, business data and API contracts unchanged.

## Handoff

- Owner: Codex, explicit user-requested refinement; SUCHA integration review.
- Branch: `codex/system-theme-motion`; continuation of the same theme task, source `714c80d`, `origin/develop` retained as ancestor.
- Task / Scope: Soften green accents and align the activity-form colors.
- Files changed: `css/appearance.css`; CSS asset versions in `index.html`, `collector.html`, `wallet-preview.html`; `sw.js`; `COLLAB_STATUS.md`; this QA folder.
- Commit: The refinement commit containing this report, identified in the final handoff.
- Validation: Checks and screenshots above PASS.
- Blocked / Risks: No blocker; subjective color preference can be reviewed in the live local preview.
- Deployment: **NOT_DEPLOYED**. No push, production writes or hardware changes; DATA_ONLY / SAFE_OFF and same-origin API retained.
- Next action: Review the updated local main app at <http://127.0.0.1:4203/>.
