# Reports dashboard validation

- Owner: Codex. SUCHA retains integration review.
- Branch: `codex/reports-dashboard`.
- Task / Scope: Rebuild Reports and Analytics with farm, shop and inventory, and work and project views. Open the farm ledger with the same period, plot, and crop-cycle filters.
- Files changed: `js/reports-dashboard.js`, `css/reports-dashboard.css`, analytics wiring in `js/app.js`, `js/ledger-preview.js`, `css/ledger-preview.css`, `index.html`, `sw.js`, tests and QA evidence.
- Commit: Local branch HEAD containing this handoff.
- Blocked / Risks: Local synthetic data only. Seven incomplete records retained their original blanks. No activity, sale, or inventory submissions.
- Deployment: NOT_DEPLOYED.
- Next action: Review the reports in the local preview at `http://127.0.0.1:4216/`.

## Validation

`npm run check` passed all 857 tests and validated nine relay messages. The browser restored each of the three views after reload with no console errors. Desktop light mode was checked at 1440 × 1000. Mobile dark mode was checked at 390 × 844 and 320 × 740. At 320 pixels the document fit the viewport, and the monthly chart scrolled inside its card.

| Scenario | Observed result |
| --- | --- |
| Farm, all of 2569 | ฿15,565 revenue, ฿12,625 cost, ฿2,940 difference, 1,245 kg of recorded harvest. The cost breakdown sums to ฿12,625. |
| Farm, November, plot A, cycle 2 | ฿7,800 revenue and ฿1,950 cost in the dashboard and ledger. Central-only December shows ฿425 cost on one ledger row. |
| Farm, December tapped on mobile | ฿2,200 revenue, ฿1,225 cost, ฿975 difference. |
| Shop, all of 2569 | ฿4,170 net sales from six non-void receipts. One receipt with unknown cost leaves annual costs and gross profit pending. |
| Shop, November | ฿2,300 net sales, ฿1,360 cost and ฿940 gross profit. Current known stock value stays at ฿1,680 across period changes. |
| Work and projects | 23 completed records, two active projects at 60% and 38%, seven undated records flagged for review. |

## Browser captures

- [Farm on desktop](farm-desktop-light.jpg)
- [Shop and inventory on desktop](shop-desktop-light.jpg)
- [Work and projects on desktop](work-desktop-light.jpg)
- [Farm on mobile](farm-mobile-dark.jpg)
- [December selected in the mobile chart](farm-mobile-chart.jpg)
