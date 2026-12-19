# Overview crop age QA — 2026-12-14

- Branch: `codex/overview-crop-age-20261214`, based on plot-area runtime `0922a09` with `origin/develop` as an ancestor. Integration depends on PR #27.
- Source: `js/farm-overview.js` reads each active cycle's saved `startDate`. It calculates age against today's date, regardless of the work day selected in the overview. A missing or invalid date shows `ยังไม่ระบุวันปลูก`; a future date shows its start date rather than a fabricated age.
- Multiple crops: the behavior test puts corn and kale in one physical plot with separate dates and 2 rai each. It checks distinct 0-day and 10-day ages, missing and future dates, and that rendering does not mutate saved state.
- Validation: `npm run check` passed 868 tests and `RELAY_VALIDATION_OK messages=9`; `git diff --check` passed.
- Visual readback: the isolated local synthetic fixture at `http://127.0.0.1:4185/?projectPreview=1` showed ages 47, 44 and 41 days for the three active example plots on 2026-12-14. At the default desktop viewport the age appears beside each crop description. At 390px it remains in the crop row; at 320px it wraps underneath without clipping. The 320px dark-mode document width was 310px; each plot row was 260px wide with the same `scrollWidth`. The age badges were readable in both light and dark modes. The temporary viewport override was reset.
- Scope: read-only overview presentation. No production account records or farm data were written. The user later requested the main-site release; see `DEPLOYMENT-20261214.md`.
