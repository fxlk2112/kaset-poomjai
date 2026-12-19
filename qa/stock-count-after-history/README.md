# Count unreviewed stock after a saved round

- Owner: Codex. Branch: `codex/stock-count-after-history`; source: released stock-count branch `9400af6`.
- The previous count remains in history. From the count form or history, “รายการที่ยังมีในระบบ” opens a new round showing positive-balance products not present in any saved count record. An all-positive view allows a deliberate recount of products counted before.
- The user selects only products physically checked as empty. The existing item confirmation enters two explicit zeros in the new draft, then the variance review and final apply gate run. No item is automatically zeroed or deleted. Unselected stock and earlier audit records retain their values.
- Validation: `node --test tests/stock-count-ui.test.cjs tests/stock-count.test.cjs` passed 18/18; `npm run check` passed 892/892 plus relay validation 9/9; `git diff --check` passed.
- Local browser QA at `http://127.0.0.1:4216/?preview=1&build=local` used the synthetic QA account. From the stock count form, the new button opened the positive-balance picker. At 390 × 844, the screen had no horizontal overflow (`scrollWidth` 380 for viewport 390). Selecting one product and confirming opened the review with only that product changed from 10 to 0; three others remained unselected. No browser count was saved.
- Reservation safeguard observed: applying zero to the fixture fertilizer was blocked because its planned reservation exceeded the proposed balance. The user must resolve that reservation before the final stock adjustment.
- Deployment: NOT_DEPLOYED; this branch is a follow-up to the prior approved production commit and needs a separate release decision.
