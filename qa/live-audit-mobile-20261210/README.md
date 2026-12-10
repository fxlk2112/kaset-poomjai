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
- Mobile and desktop visual readback after the changes is **pending**. The browser could not reach the loopback preview and refused direct file navigation; no screenshot of the fixed pages is claimed.
- No production records or stock were changed. The existing QA images from the preceding audit show the original defects.

## Release gate

SUCHA integration review, responsive visual readback, and the repository's production approval are required before deployment.
