# Magic overview copy handoff

- Owner: Codex for Folk; SUCHA integration review.
- Branch: `codex/magic-overview-copy`.
- Task / Scope: Copied farm overview using the installed official Magic UI Bento Grid, green desktop/mobile layout and original data/recording handlers.
- Files changed: `ui/src/overview/*`, `ui/vite.overview.config.ts`, `ui/package.json`, `ui/README.md`, `scripts/build-magic-overview.mjs`, `js/magic-overview-bridge.js`, `css/magic-overview-shell.css`, root scripts/ignore, focused tests, QA evidence, `design-qa.md`, `COLLAB_STATUS.md`.
- Commit: This local feature commit; predecessor `d48c7b2` preserves the original Magic UI setup. No remote push.
- Validation: TypeScript/Vite PASS; `npm run check` 833 PASS / relay 9 PASS; desktop/mobile screenshots and UI save/load/re-save PASS; persisted cost +50 once, plot/cycle/project 250, stock 10 → 9; seven incomplete entries retain their missing values.
- Blocked / Risks: No local blocker. Separate entry must be deliberately integrated into release build/cache before production use. Responsive desktop browser testing, not a physical phone. Local QA data is synthetic; the production account has not been read or modified. Existing empty-field normalization is documented in QA README.
- Deployment: NOT_DEPLOYED. DATA_ONLY / SAFE_OFF and same-origin `/api` retained. Original entry/core business logic unchanged.
- Next action: Review the local copy at <http://127.0.0.1:4201/> before integration into the production entry.
