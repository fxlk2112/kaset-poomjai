# Confirm uncounted products as out of stock

- Owner: Codex. Branch: `codex/stock-count-missing-zero`; source: released category filter branch `3621322`.
- In stock-count review, the collapsed “ยังไม่ได้ตรวจ” section lists products with a positive balance and no count entered in either field, across all categories. The user searches and selects only products physically checked and found empty. A separate confirmation inserts explicit zero for sealed and opened stock into the draft. The final review shows the zero difference before the existing “บันทึกและปรับยอด” action changes inventory.
- Products not selected, already at zero, or partially entered remain untouched. A reservation or changed stock still prevents applying the correction. Product records and their history are retained; zero stock is visible as out of stock in the full catalog and excluded by the existing in-stock filter.

## Validation

- Focused stock-count UI/core tests: 17/17 passed. Covers selective zero application, cancellation, editing after confirmation, and reserved quantities.
- Full `npm run check`: 891/891 passed; relay validation 9/9. `git diff --check` passed.
- Local synthetic QA account browser: counted one fertilizer, selected one uncounted item in the review, saw the explicit confirmation, and verified the review changed that item from 20 to 0 while two other uncounted products remained. Did not click the final save/apply button. Temporary browser tab was closed.
- Responsive readback at 390 × 844: document width 380px, with the uncounted product list, checkboxes, search and action visible without horizontal page overflow. The viewport override was reset afterward.
- Production account stock, inventory, Lark, and API data were not changed or used for this test.
