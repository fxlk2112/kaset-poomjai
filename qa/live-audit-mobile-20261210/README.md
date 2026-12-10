# Live audit mobile corrections

Source: `46a135081d9995e7f7783718898238547f40fdb1`. Branch: `codex/live-audit-fixes-20261210`.

## Fixed in code

- Crop notebook uses two number cards on narrow screens with the third card full width. Amount digits remain together.
- Report finance tables keep monetary cells intact and scroll inside their own region; the first round column remains visible while scrolling.
- The farm report lists non-harvest income source activities for review, without changing accounting data.
- An untouched activity form closes without creating a draft; edited drafts remain recoverable.
- Activity entry explicitly starts as recorded work, the project composer is collapsed for returning users, and project success counts distinguish failed outcomes.
- The wallet menu opens the previously used wallet application rather than a Pages fallback path. The settings version is injected from the release SHA in the Pages build.

## Validation

- `npm run check`: 859 tests passed; relay validation 9/9.
- `node scripts/build-pages.mjs --out <new directory>`: validated the release artifact and SHA meta tag.
- Production visual readback after deployment covered crop-cycle amounts at 390 × 844 in light and dark modes and report finance tables at that size in dark mode. Amounts stayed together; the report table scrolled inside its region. The browser did not report JavaScript errors. No screenshot file was retained.
- No production records or stock were changed. The existing QA images from the preceding audit show the original defects.

## Release

The user requested deployment on 2026-12-10. The tested runtime `543172f9` is live; see [deployment readback](DEPLOYMENT-20261210.md). SUCHA integration review and GitHub PR checks remain outstanding.
