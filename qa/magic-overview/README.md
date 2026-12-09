# Magic UI overview copy — 2026-12-08

Separate frontend entry on `codex/magic-overview-copy`. Production entry, core recording handlers, ledger, stock, API and schema are unchanged. Local checkpoint `d48c7b2` preserves the preceding Magic UI installation.

## Preview

```powershell
npm run ui:overview:build
node qa/magic-overview/serve-backend.mjs
```

Open <http://127.0.0.1:4201/>. This is a loopback-only synthetic account using the shipped Pages `/api` and Worker handlers against local SQLite. It does not contact production. Runtime state and generated sessions live in ignored `.private/`; never publish that folder. The fixture seeds only when this QA account has no persisted row, so restarting retains test edits.

For the original local preview account, use `npm run preview` and <http://127.0.0.1:4173/overview-magic.html?projectPreview=1>. It uses that account's existing data and shows an empty state when none exists. `index.html` remains the original page. A localhost preview cannot silently access another origin's production account.

## Browser acceptance performed

- Desktop 1536 × 1024; mobile 390 × 844 plus 360 × 800 overflow readback. Actual browser screenshots, not code-only approval.
- Date strip, plot filter, overdue expansion, done disclosure, project/plot/cycle/calendar links and mobile record action work.
- Original material confirmation opens from the completion circle. Empty quantity rejected with “ตรวจชื่อวัสดุ หน่วย และปริมาณที่ใช้จริงให้มากกว่า 0”. Cancelling leaves it planned.
- Mobile confirmation of `overview-fertilizer`: 1 kg × 50 baht, one existing task becomes done. Today 2/5 → 3/5, project plan 6/10 → 7/10 (60% → 70%).
- Wait for successful sync, reload, edit and re-save unchanged, wait for sync, reload again. Project history contains the single 50-baht entry. Plot, cycle and project display 250 baht each. Stock shows 9 kg (450 baht) from 10 kg.
- `node qa/magic-overview/verify.cjs` reads persisted SQLite, checks +50 once across the original finance helpers, one task ID, stock 9, unchanged task count and all seven incomplete entries. Existing load normalization only adds empty `doneNote`, `doneTime`, `wateringSessions`; missing dates/quantities and supported cost values remain unchanged.
- No browser console errors/warnings observed on the final overview. Empty-account state also read back on the original local preview origin.

## Automated validation

- `npm run ui:overview:build`: TypeScript and Vite PASS; bundle 404.07 kB raw / 102.19 kB gzip.
- `npm run check`: 833 PASS, 0 fail; relay validation 9 messages PASS.
- Focused tests cover canonical read model, original material guard, prefilled entries, null progress/time, partial status, repeated saves, and production entry isolation.
- `node qa/magic-overview/verify.cjs`: persisted cost/stock/missing-data assertions PASS.
- `git diff --check`: PASS.

## Evidence and boundaries

`desktop-final.jpg` is a full-page image at 1536 CSS px width; `mobile-final.jpg` is full-page at 390 CSS px. `mobile-viewport.jpg` is the first 390 × 844 viewport. Fixed navigation appears at the first viewport's bottom in a full-page capture, not at the bottom of the long document.

`desktop-viewport.jpg` was output by the browser capture service at 1172 × 1024 despite the DOM viewport being 1536 × 1024; use `desktop-final.jpg` for geometry comparison. No screenshot was resized or edited.

See root `design-qa.md` for the source/mock comparison and resolved overlay finding. Previous design QA was preserved in `previous-design-qa.md`.

Deployment: NOT_DEPLOYED. No production writes, hardware commands, LAN exposure or inferred values for the seven missing records. Physical phone and production API testing are outside this local copy check.
