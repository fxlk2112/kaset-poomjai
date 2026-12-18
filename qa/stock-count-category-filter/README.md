# Stock count category filter

- Owner: Codex. Branch: `codex/stock-count-category-filter`; source: released stock-count branch `df35c17`.
- The filter reads each product's existing `category` field. Available categories and counts follow the selected stock-count scope; the all-products scope also offers uncategorized items. Search and category filters affect visible rows only. Drafted quantities remain in the round when filters change, and validation reveals an entered row that needs correction even if hidden by a filter.
- This change does not classify products, alter category data, change count arithmetic, or write stock by itself.
- Validation before release: `npm run check` passed 887/887 tests and relay validation 9/9; focused stock-count UI tests passed 7/7. Tests cover switching among medicine categories, showing uncategorized products under all stock, retaining entered counts across filters, and revealing a hidden invalid row. `git diff --check` passed.
- Browser preview on `127.0.0.1:4214` could not be reached from either the in-app browser or Edge in this environment; no visual claim is made from that attempt. The local server was stopped. Production readback after deployment should confirm the filter on desktop and phone without submitting a count.
