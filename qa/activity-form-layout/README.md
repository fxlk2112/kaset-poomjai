# Add activity form

- Owner: Codex. SUCHA retains shared integration review.
- Branch: `codex/activity-form-layout`.
- Task / Scope: Put the activity type, name, date and optional time before the collapsible plot and project controls. Open the relevant controls when required input is missing. Give review and draft actions a consistent placement.
- Files changed: `js/task-wizard.js`, `js/projects.js`, `css/project-workspace.css`, `index.html`, `sw.js`, `tests/task-wizard.test.cjs`, collaboration status and QA evidence.
- Commit: Local HEAD on this branch after this handoff.
- Deployment: NOT_DEPLOYED.

## Validation

- `npm run check` passed 852 tests and 9 relay messages. Syntax and diff checks passed.
- Browser screenshots show the [desktop light form](desktop-light.jpg), [mobile dark form](mobile-dark.jpg) and [mobile dark review](mobile-review-dark.jpg) with synthetic records.
- Tested 1440 × 1000 and 390 × 844, plus 320px wide. Scroll content fits the modal width and footer actions measure 48px. See [readback](readback.json).
- Missing plot reopens its controls and focuses the selector. Choosing a plot suggests its current cycle's project. Switching plots clears the old incompatible project and shows the reason. Central work can browse all available projects.
- The material review rejected missing quantity. With 1.8 kg across two plots it showed a 90-baht total, split 50/40 baht, and a preview of 8 kg in main stock plus 0.2 kg opened. Returning to edit or reopening the draft retained the quantity.
- The isolated preview made only API load/account reads. It did not submit an activity or post stock or cost. The seven incomplete records were not edited. DATA_ONLY / SAFE_OFF retained.

## Blocked / Risks

Mobile layout was checked using a browser viewport. The stock values above are review previews.

## Next action

Review the updated form in the local preview.
