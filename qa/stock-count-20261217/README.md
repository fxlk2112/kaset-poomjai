# Stock count handoff · 2026-12-17

- Owner: Codex; integration review: SUCHA. Branch `codex/stock-count-20261217` from released runtime `b67845b` (which contains `origin/develop` as an ancestor).
- Scope: Stock page entry, medicine-first count form, sealed/opened quantities, variance review, record-only or apply, account-scoped draft and audit history, and the Lark import option that retains quantities previously applied by a count.
- Data rule: 0 means counted empty; blank means not counted. A counted row requires both quantities. The opened quantity is entered in the item's content unit when package size is known. The system rejects stale balances, unrepresentable precision, and application below planned reservations. Count corrections change inventory only and do not create a farm activity, sale, expense, or stock issue.
- Test data: synthetic stock items in `tests/stock-count.test.cjs` and `tests/stock-count-ui.test.cjs`; no production account records were changed.
- Validation: `npm run check` passed 875 tests and relay validation 9/9. `git diff --check` passed. The Pages artifact contract test passed with the new assets. JavaScript syntax checks passed.
- Visual QA limitation: the isolated local preview server started at `127.0.0.1:4178`, but the in-app browser could not reach either `127.0.0.1` or `localhost` from this sandbox; no desktop/mobile screenshot was taken. The count UI should receive visual review before release.
- Integration risk: source runtime includes earlier unmerged feature branches; the PR to `develop` must be reviewed in dependency order. Manual Lark sync now defaults to preserving quantities on items with applied count records, while newly imported items retain their Lark quantities. The user can explicitly untick this choice to replace counted quantities.
- Deployment: not requested in this task; not deployed.
