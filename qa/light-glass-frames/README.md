# Light glass frames

- Owner: Codex. SUCHA retains shared integration review.
- Branch: `codex/light-glass-frames`.
- Task / Scope: Make light-mode panel edges visible on the farm overview, reports and navigation. Use translucent fills, an outer stroke, an inner highlight and a soft shadow. Apply a lighter outline to unselected days and project cards.
- Files changed: `css/appearance.css`, `index.html`, `sw.js`, collaboration status and visual evidence.
- Commit: Local branch HEAD containing this handoff.
- Blocked / Risks: Verified in the local browser with synthetic data. Mobile checks used responsive viewports.
- Deployment: NOT_DEPLOYED.
- Next action: Review the light overview in the local preview.

## Validation

`npm run check` passed 857 tests and validated nine relay messages. Browser checks had zero console errors. In light mode, the overview and report surfaces rendered a 66%-opacity base, `#97a99e` outer border and inset highlight. Date/project frames rendered with `#aab9af` outlines. Mobile navigation used a 12 px backdrop blur. Fields retained an opaque fill and a separate control border. Dark-mode overview cards still rendered `#212527` with `#3b4245` edges. At 320 pixels the overview fit the viewport. Selecting November in mobile reports returned ฿7,800 revenue and ฿2,310 cost in the synthetic dataset.

| View | Desktop 1440 × 1000 | Mobile 390 × 844 |
| --- | --- | --- |
| Light overview | [Screenshot](overview-desktop-light.jpg) | [Screenshot](overview-mobile-light.jpg) |
| Light reports | [Screenshot](reports-desktop-light.jpg) | [Screenshot](reports-mobile-light.jpg) |
| Dark overview | [Screenshot](overview-desktop-dark.jpg) | |
