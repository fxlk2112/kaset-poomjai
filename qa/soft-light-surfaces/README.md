# Soft light surfaces

- Owner: Codex. SUCHA retains shared integration review.
- Branch: `codex/soft-light-surfaces`.
- Task / Scope: Soften the shared light colors for the page, cards, navigation, inputs and dialogs. Match the browser and installed app background colors.
- Files changed: `css/appearance.css`, `js/appearance.js`, `index.html`, `collector.html`, `wallet-preview.html`, `manifest.json`, `sw.js` and this handoff with screenshots.
- Commit: Local branch HEAD containing this handoff.
- Validation: `npm run check` passed 857 tests and validated nine relay messages. Browser checks had zero console errors.
- Blocked / Risks: Visual testing used synthetic data in the local preview. Companion entries use the same versioned stylesheet.
- Deployment: NOT_DEPLOYED.
- Next action: Review the light overview in the local preview.

## Browser verification

The stylesheet previously set both light card and dialog surfaces to `#fff`. In the updated preview, both the overview and reports rendered their page at `#e6ebe6`, cards at `#f1f4ee` and filter fields at `#eef2ec`. Dark mode still rendered the existing `#171a1c` page and `#212527` cards. Relative contrast on the tested light colors was 13.46:1 for main text on a card, 5.50:1 for secondary text on inputs, and 3.19:1 for the input border against its fill.

| View | Desktop 1440 × 1000 | Mobile 390 × 844 |
| --- | --- | --- |
| Farm overview | [Screenshot](overview-desktop-light.jpg) | [Screenshot](overview-mobile-light.jpg) |
| Reports and analytics | [Screenshot](reports-desktop-light.jpg) | [Screenshot](reports-mobile-light.jpg) |
