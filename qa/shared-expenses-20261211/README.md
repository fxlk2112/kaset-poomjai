# Shared expenses across crop areas — 2026-12-11

## Scope and source

- Branch `codex/shared-expenses-20261211`, based on released plot-area work `0922a09` (with `origin/develop` as an ancestor). No existing user task, plot, crop cycle, or wallet record was changed.
- The new activity form offers multiple targets for work and expense records as well as spray and fertilizer. A target is a physical plot plus one active crop cycle, or the plot-wide unassigned option. The latter cannot be combined with a crop target of the same plot.
- The entered total is split by actual area. New child tasks retain a common batch ID; farm, plot and cycle sums read the child amounts, and material stock is consumed once across the combined quantity. Plans remain outside actual finance until confirmed. Existing single-record editing continues to use the original task ID.

## Verification

- `npm run check`: 872 passed, 0 failed; relay validation 9/9.
- `git diff --check`: passed.
- `node scripts/build-pages.mjs --out <fresh QA folder>`: validated Pages artifact.
- Data tests: D 4 rai with corn 1 rai and kale 3 rai splits a 200 baht non-material expense into 50/150 while plot cost stays 200; same-plot material total reduces stock once; planned work cost enters actual finance only after each crop result; duplicate targets, plot-wide/crop mixing, and excessive combined area fail without changing state.
- Browser readback on loopback preview: expense type exposes multi-area selector; selecting two crop targets shows separate area inputs. A synthetic 200 baht transport fee over 1 and 3 rai shows 50 and 150 baht in review and 200 baht in the overall summary. After the wording correction, review says “2 พื้นที่ปลูกจาก 2 แปลง” and lists both crop names. The plot-wide option is disabled on plots with selected crop targets.
- Visual inspection: desktop preview and 390×844 phone viewport in the light theme. The modal stayed within the 390px document width. The test draft was discarded; no test task was submitted. The D-specific two-crop case was validated through the data and form tests, since this browser account's preview has A/B/C only.

## Release boundary

- `NOT_DEPLOYED`. This branch depends on the earlier plot-area PR #27 and needs SUCHA integration review before a production release under repository rules. No farm-control or telemetry code changed.
