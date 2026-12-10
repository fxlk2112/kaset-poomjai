# Live audit mobile corrections — production release

- Owner: Codex for the user; SUCHA retains integration review.
- Branch: `codex/live-audit-fixes-20261210`, based on `46a135081d9995e7f7783718898238547f40fdb1` with `origin/develop` as ancestor.
- Scope: Mobile crop-cycle totals, farm report table layout and income drilldown, empty activity drafts, entry label, project composer and counts, wallet menu destination, and release identity.
- Runtime commit: `543172f9526d8442549f29b664dee20f15d80f1a`.
- Validation: `npm run check` passed 859 tests and relay 9/9. `git diff --check` passed. `scripts/build-pages.mjs` assembled the runtime and verified the Pages proxy and routes.
- Deployment: **DEPLOYED** on 2026-12-10 after the user's deploy request. Cloudflare Pages production deployment `3a04dc03-87f0-4674-bb16-1da80869bf25` at https://3a04dc03.farmultimate-solutions.pages.dev/; canonical site https://farmultimate-solutions.pages.dev/.
- Blocked / risks: Integration PR review remains outstanding. Git `master` and `develop` were not pushed or merged. The wallet destination was not exercised in the live browser. Its separate origin remains a temporary exception. No production data writes were made.
- Next action: SUCHA reviews the feature PR for integration into `develop`.

## Readback

- Wrangler listed the new deployment as Production, branch `master`, source `543172f`.
- Canonical `index.html`, `sw.js`, `css/screen-layout.css`, `css/reports-dashboard.css`, `js/reports-dashboard.js`, `js/task-wizard.js` and `js/app.js` returned HTTP 200 with the expected MIME types and byte-identical SHA-256 hashes to the assembled artifact. `index.html` carried release meta `543172f9`.
- Same-origin API health passed before and after release, including document capability and `SAFE_OFF`.
- In the signed-in QA account, the production browser at 390 × 844 showed the crop-cycle totals `26,735 บาท` and `8,911.667 บาท` without digit wrapping in light and dark modes. The farm report table kept `70,220`, `28,135` and `+42,085` on single lines within a horizontal-scroll region. Expanded round detail used a wider, scrollable table. Browser console had no errors.
- The responsive viewport and light appearance were restored after inspection. No activity, sale, stock, cost or document was submitted. Screenshots were viewed in the browser but not saved as files.

This was a manual Pages artifact release using the repo's established deployment path. It did not change the backend, service binding, secrets, production database or water-control state.
