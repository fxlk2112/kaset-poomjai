# Magic UI farm overview copy — design QA, 2026-12-08

final result: passed

Scope: local copy of the approved desktop/mobile overview, using existing farm state, original recording handlers and an isolated Magic UI/React renderer. This is a functional adaptation, not pixel-identical reproduction. Previous report preserved at `qa/magic-overview/previous-design-qa.md`.

## Visual references and comparison

Reference directory: `C:/Users/USER/.codex/generated_images/01a207c1-667e-7670-86ba-5df7a70aacb0/`.

- Desktop: `exec-a7fa03de-2776-47da-a321-0bc647283993.png` (1536 × 1024).
- Mobile: `exec-d536f5d2-a24c-4f90-a0ca-2c570fa1725a.png` (836 × 1880).
- Browser: <http://127.0.0.1:4201/>, synthetic account, local API persistence.
- Desktop tested at 1536 × 1024. Full-page implementation `qa/magic-overview/desktop-final.jpg` is 1536 × 1423. Browser viewport capture unexpectedly output 1172 × 1024; full-page evidence is authoritative for geometry.
- Mobile tested at 390 × 844 and 360 × 800. `mobile-final.jpg` is 390 × 2033; `mobile-viewport.jpg` is 390 × 844. Document width equals viewport width at both mobile sizes.

Desktop and mobile references were each opened together with implementation captures using image inspection. Desktop was tightened after the first comparison, moving the existing scope disclosure below the working content and placing the overdue shortcut inside the week bar. Final desktop screenshot was read back. No screenshots were edited to improve apparent fidelity.

## Fidelity and intentional adaptations

- Retained existing FARMULTIMATE logo, sidebar/navigation and Sarabun typography, green/mint palette, white cards and visible borders on the pale canvas.
- Desktop: summary cards, date strip with plot selection, today/project grid, upcoming work/active plots, sync status. Mobile: compact summary, date/filter strip, overdue alert, today, next work, projects, plots, fixed record navigation.
- One plan progress bar with canonical counts; no duplicate circular percentage. Null remains a meaningful no-planned-tasks state; optional planned times are absent when not supplied.
- Preserved readable labels, at least 44-pixel completion/detail targets and working form controls. This requires more vertical scrolling than the generated mobile image, especially with undated work and explicit activity/progress context.
- Counts, dates, task order and progress come from current canonical data, not illustration values. Final captures show the confirmed fertilizer task under done and project progress at 70% after the actual QA recording, rather than the mock's 60%.
- No invented imagery or decorative animation. Existing green iconography is sufficient. Reduced-motion CSS disables animation/transition, and the shared dark theme was visually inspected.

## Resolved findings

- P1: New fixed mobile navigation initially overlaid the original modal footer (z-index 105 vs modal 70). Reduced navigation to 30. Re-tested blank-quantity rejection, cancel, confirm, details/edit and re-save from the mobile browser. The modal now receives the intended taps.
- P2: Existing scope disclosure and separate desktop overdue banner pushed the task grid too far down. Scope remains accessible below the overview; desktop overdue control sits inside the week heading, expanding the original task list when requested. Mobile keeps the visible warning row.
- P2: Mobile header lost brand text when the desktop breadcrumb was hidden. Added compact brand text for the copied overview only. Shared shell on other pages remains unchanged.
- P2: Detail chevron target was 36 px on mobile. Increased to 44 px and verified no horizontal overflow at 360/390 px.

No unresolved P0/P1/P2 findings remain within this local overview scope.

## Functional and data evidence

Date/plot filters, overdue/done disclosures, original calendar/project/plot/cycle links and mobile record action were exercised. Blank quantity rejected; one 1-kg, 50-baht fertilizer completion synced through shipped Pages/Worker handlers and loaded back. Re-saving unchanged left one activity, stock 9 kg from 10, and plot/cycle/project each 250 baht (200 + 50). Seven incomplete records retain their missing dates/quantities; existing normalization only adds empty optional fields.

TypeScript/Vite PASS; 833 automated tests and relay validation 9 PASS; persisted SQLite verification PASS. No final overview console errors/warnings observed.

## Boundary

Local copy only; no deployment, no production data access, no hardware/irrigation changes. Original `index.html`, API, ledger and stock implementation unchanged. Physical-device testing and production release remain outside this check.
