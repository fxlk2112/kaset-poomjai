# Project page frame alignment

- Source: released runtime `543172f9526d8442549f29b664dee20f15d80f1a`.
- Branch: `codex/project-card-fit-20261210`.
- Read-only production inspection: at 390px, three project preview cards were about 318px high and one was about 240px. The project detail used a two-plus-one metric layout and uneven action-button widths.
- Change: project previews share row heights and keep summary information at the bottom; long context and objective text show two lines on the list. The mobile filter fills its row. Project detail actions use equal-width buttons and metrics use one full-width column on phone screens; tablet metrics use three equal columns.
- Validation: `npm run check` passed 859 tests and relay validation 9/9; `git diff --check` passed.
- Visual readback: pending new runtime deployment. The pre-change production screen was inspected at the affected widths; no account data was written.
- Deployment: NOT_DEPLOYED at this checkpoint.
