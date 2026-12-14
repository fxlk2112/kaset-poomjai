# Shared date picker

- Owner: Codex. SUCHA retains shared integration review.
- Branch: `codex/shared-date-picker`.
- Task / Scope: Open the calendar from the full date field. Apply the shared appearance to date and time field frames and the calendar in the farm, collector and wallet entry points.
- Files changed: `js/date-picker.js`, `css/date-picker.css`, shared appearance tokens, activity date limits, entry asset references, service worker cache, tests and QA evidence.
- Commit: Local HEAD on this branch after the handoff.
- Deployment: NOT_DEPLOYED.

## Validation

- `npm run check` passed 854 tests and 9 relay messages, including the Pages artifact check.
- Clicking the center of the date field opens the calendar. Previous/next month navigation and keyboard arrows work. Enter applies the selected date and returns focus. Escape closes the calendar and leaves the parent form open.
- Jumping to 9 December shows that day in the work calendar. Sales date filters accepted and cleared each endpoint. A project subtask accepted a future date and cleared it as optional.
- The completed-work form disabled future dates and the next month. Confirmed only the review display with the synthetic account.
- At 1280 × 900 light, 390 × 844 dark and 320 × 740 dark the popup fit the viewport without horizontal overflow. No browser console errors.

[Desktop light](desktop-light.jpg) · [Mobile dark](mobile-dark.jpg) · [Browser readback](readback.json)

## Blocked / Risks

Mobile was checked using the browser viewport. Companion entry integration was checked in source. Browser workflows exercised the main app. Browsers without popover support retain the native picker. Time fields use the native time selector with the themed frame.

## Next action

Review the open date picker in the local preview.
