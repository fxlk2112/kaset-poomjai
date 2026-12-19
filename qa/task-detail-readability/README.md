# Activity detail readability

- Owner: Codex, user-authorized UI work; SUCHA shared integration review retained.
- Branch: `codex/task-detail-readability`.
- Task / Scope: Make plot/cycle context, actual date, money and material quantities easier to scan in the existing activity detail. Keep existing editing and guarded completion routes.
- Files changed: `js/app.js` (detail presentation only), `css/appearance.css` (scoped detail styles), asset/cache versions in `index.html`, `collector.html`, `wallet-preview.html`, `sw.js`, focused tests, QA evidence and `COLLAB_STATUS.md`.
- Commit: local HEAD on this branch after this handoff; exact hash reported in the final response.
- Deployment: **NOT_DEPLOYED**.

## Design and behavior

- Plot and crop/round appear before the linked project. Removed the duplicated plot prefix and redundant ISO date.
- Actual date and saved total get prominent cards. Planned or failed-without-actuals work clearly labels its budget as an estimate, not actual cost.
- Material names and used quantities get larger type. Per-rai quantity and recorded area remain available.
- Cost components are expandable. Labor quantities remain in the breakdown; material quantities appear in the material card. No amounts are recomputed or posted when viewing details.
- Unknown totals display as pending/unknown. Supported materials retain zero out-of-pocket cost. Empty revenue and empty notes no longer consume space.
- Footer retains the common edit/result actions with 48px targets. Calendar, weather backfill, reset-to-plan, failure and delete actions remain available in an expandable section.

## Validation

- `npm run check`: **852 passed, 0 failed**; relay validation **9 messages passed**. See `validation.txt`.
- Focused tests cover read-only state, saved total vs. material/labor breakdown, planned/failed/partial money labels, pending and supported amounts, escaping, revenue and planned inspection actions.
- Local browser QA used the existing synthetic QA account; no task was saved, deleted, reset, or completed.
- Desktop **1440×1000**, light and dark: hierarchy, project link, date, 50-baht saved cost, 1-kg quantity, expandable cost/actions checked.
- Mobile **390×844**, light and dark: screenshots and DOM readback checked. Both footer buttons measure **176×48px**; document and dialog width equal 390px.
- Narrow mobile **320×740**: document and dialog width equal 320px; both footer buttons remain 48px tall. No horizontal overflow.
- Existing result editor opens from the primary action; cancel returns without saving. Reopened record still shows **50 baht / 1 kg**.
- Planned task shows “งบประมาณตามแผน” and “ยังไม่ใช่ต้นทุนจริง”. Existing inspection retains both attached images and the edit-result action.
- No browser console errors observed. Original dark theme and normal viewport restored.

## Evidence

- [Desktop dark](desktop-dark.png)
- [Desktop light](desktop-light.png)
- [Mobile dark](mobile-dark.png)
- [Mobile light](mobile-light.png)
- [Planned task on mobile](planned-mobile-dark.png)
- [Mobile layout readback](mobile-readback.json)

## Blocked / Risks

- No blockers. Mobile checks used browser viewport emulation, not a physical phone.
- UI-only scope: no production deployment, production writes, stock transaction test posts, accounting changes or hardware operations. Existing automated regression checks cover unchanged accounting/stock paths; this is not a new production stock reconciliation.
- Seven incomplete records were not edited. DATA_ONLY / SAFE_OFF and same-origin API contracts remain unchanged.

## Next action

Review the updated activity detail in the local preview at `http://127.0.0.1:4203/`.
