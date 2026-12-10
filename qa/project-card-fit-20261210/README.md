# Project page frame alignment

- Source: released runtime `543172f9526d8442549f29b664dee20f15d80f1a`.
- Branch: `codex/project-card-fit-20261210`.
- Read-only production inspection: at 390px, three project preview cards were about 318px high and one was about 240px. The project detail used a two-plus-one metric layout and uneven action-button widths.
- Change: project previews share row heights and keep summary information at the bottom; long context and objective text show two lines on the list. The mobile filter fills its row. Project detail actions use equal-width, 60px-high buttons and metrics use one full-width column on phone screens; tablet metrics use three equal columns. The final selector overrides the shared theme's 44px minimum.
- Validation: `npm run check` passed 859 tests and relay validation 9/9; `git diff --check` passed; Pages artifact build passed. Production `index.html`, `sw.js`, `css/project-workspace.css`, and `css/project-proposal.css` returned HTTP 200 with correct types and byte-for-byte matched the artifact. Same-origin API, document capability, and SAFE_OFF health passed.
- Visual readback: production release `53fb9f21` in the signed-in QA account. At 390px, the four preview cards were each 310px high; the four detail buttons were each 172x60px and the three metric rows were each 320px wide. Document width was 380px within a 390px viewport. At 829px, cards were each 282px high and the three detail metrics were each 232px wide. Browser error log was empty. Visual QA did not mutate account data.
- Deployment: DEPLOYED 2026-12-10 to `https://farmultimate-solutions.pages.dev/`, Cloudflare production deployment `05bd127c-06d5-4218-b7d9-c97db75fa51c`, runtime commit `53fb9f21d4a1a056b2038378bc2597813f37f3ad`. Git `master` and `develop` remain unchanged. Draft PR #26 requires integration review; its `npm-check` passed and independent `Workers Builds: flytechfarm` failed.
- Hardware output/commissioning: `NOT_RUN`.
