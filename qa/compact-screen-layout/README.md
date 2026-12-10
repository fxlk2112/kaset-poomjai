# Compact screen typography and layout

- Owner: Codex. SUCHA retains shared integration review.
- Branch: `codex/compact-screen-layout`.
- Task / Scope: Reduce oversized headings, keep task and project titles readable, align overview columns, and wrap long content inside cards and dialogs.
- Files changed: `css/screen-layout.css`, `css/farm-overview.css`, `js/farm-overview.js`, `guide.html`, `index.html`, `sw.js`, collaboration status and visual evidence.
- Commit: Local branch HEAD containing this handoff.
- Blocked / Risks: Visual validation used browser viewports and synthetic records. Document export was outside the screen layout change.
- Deployment: NOT_DEPLOYED.
- Next action: Review the compact overview in the local preview.

## Validation

`npm run check` passed 857 tests and validated nine relay messages. The verified main views were overview, activity list, plots, projects, central work, stock, sales, reports, settings, team inbox, member permissions, weather, equipment, irrigation map and market prices. Each main view fit its content column at 1440 and 320 pixels. Calendar, three report tabs, guide and the add-activity dialog were also checked.

The overview title changed from 36 to 25 px on desktop and from 28 to 22 px on mobile. Columns start at the same height, with 16 px between successive cards in each column. Narrow tables and calendar tabs still scroll inside their own frames.

The isolated QA dataset used long unbroken strings in activity, plot, project, stock and customer names. Three faults found in this dataset were fixed. The activity metadata clipped plot names, the project header and task row pushed its page past the viewport, and planned material rows could exceed their card. The affected pages measured 310 px for both visible and scrollable main content after the fix at a 320 px viewport. The long activity dialog was 320 px wide with 320 px scroll width. No record was submitted.

## Browser evidence

- [Overview on desktop](overview-desktop.jpg)
- [Overview on mobile](overview-mobile.jpg)
- [Reports on mobile](reports-mobile.jpg)
- [Long project name on mobile](long-project-mobile.jpg)
- [Long activity title on mobile in dark mode](long-activity-detail-mobile.jpg)
