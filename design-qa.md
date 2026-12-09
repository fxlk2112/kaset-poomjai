# Main overview — design QA, 2026-12-08

final result: passed

Scope: main `index.html`, using the latest two user-supplied desktop/mobile references. Earlier copy report preserved at `qa/main-overview/previous-design-qa.md`.

## Reference and comparison

- Desktop: `C:/Users/USER/AppData/Local/Temp/codex-clipboard-6aaede10-7f5f-4483-8b54-ff02f6914afe.png` (1536 × 1024).
- Mobile: `C:/Users/USER/AppData/Local/Temp/codex-clipboard-7c5757bb-1c16-4718-b498-22a120325f85.png` (836 × 1880).
- Browser evidence: `qa/main-overview/desktop-final.jpg`, `mobile-final.jpg`, `mobile-viewport.jpg`, `mobile-dark.jpg`.
- References and implementation screenshots were inspected together. Tested at 1536 × 1024, 390 × 844 and 360 × 800. Narrow-phone next-week/empty state had no horizontal overflow.
- Mobile full-page captures retain fixed navigation at the original viewport bottom. Use the viewport capture for on-screen positioning. No image editing or rearrangement.

## Decisions

- Preserve existing logo/navigation and green palette, with stronger card boundaries and pale green canvas.
- Desktop: summary, date strip, today/projects and upcoming/plots. Mobile keeps work first, followed by projects/plots, with fixed record navigation.
- Plot selection inside the week strip; previous/next week and return-to-today replace a redundant second date picker.
- Single plan-progress bar with counts; no duplicate circular percentage. Missing plans receive an explicit no-plan message.
- Batch entry in the three-dot menu. Single record form receives selected date/plot.
- Dates, order, counts and rounded percentages use canonical data. No invented times. Final screenshots show actual QA completion (3/5 today and 7/10 project), not illustration numbers.
- Real data, undated work and retained navigation require more vertical space than the generated reference. Completion/detail targets remain 44 pixels. No decorative animation.

## Resolved findings

- P1: Existing batch enhancer added a full-width header row. Its entry now lives in the recording-options disclosure, preventing duplicate insertion while preserving access.
- P2: Mobile recording options were positioned outside the heading. Corrected containing block; verified opening and batch navigation.
- P2: Two-digit dates wrapped inconsistently on phones. Kept short dates on one line and checked 360-pixel next-week controls.
- P2: Legacy dark-mode date labels retained pale pills. Reset their background and inspected the current theme.
- P2: Completed activity count repeated plan count. Show the note only when different or needed for missing-data/partial outcomes.

No unresolved blocking P0/P1/P2 finding was observed in the changed overview. Responsive browser checks do not imply physical-device or production testing.

## Integrity

The overview remains a read model. Material completion uses existing quantity/cost review. Mobile testing rejected empty quantity, preserved data on cancel, then saved, synced, reloaded and re-saved unchanged. Persisted checks confirm one 50-baht addition, stock 10 → 9, plot/cycle/project totals 250, whole-farm cost 350 and seven incomplete records unchanged except existing empty defaults.

Validation: 836 tests, relay 9, Pages assembly/proxy and persisted-state verifier PASS. **NOT_DEPLOYED**. Main preview: <http://127.0.0.1:4202/>.
