// U16 drift sweep SW1221 (2026-12-21), the chunk's entry script: docs/specs/U16-categories.md, the whole spec
// (body, scenarios, register, Coverage), driven where the kept checks of shared/playwright/checks/U16/ (INC1204,
// K1, K16c, K2, K3, K4, K5) and the filed reports' walks do not reach. Run those kept checks first, as their own
// headers say; this script adds the parts below. Each part is its own script in this folder, seeds its own
// scratch contexts (tag prefix u16sw1221<part>) and names its outputs <part>-…; see each file's header for its
// PHASES and state file.
//
//   a.js  the tab, the category window, the delete dialog; Settings 2–4, 6; A9, A16, A17, A18, A21, A24, A25
//   b.js  Rules 1–7 (a path with "/" beyond the parent's page; {OMP} a menu item and a series); A4, A8, A11, A26
//   c.js  a category's page: the picture's two ends, paging past the last page, {OMP} featured books
//   d.js  the "Browse" block: other blocks beside it, the press's partial "Settings", OJS/OPS controls
//   e.js  the picker: OJS with no issue, an assistant-level "Editorial Assignments" tick, A12 from the wizard, OPS1
//   f.js  canonical scenarios 1–4, bullet by bullet
//   g.js  canonical scenarios 5, 7, 8 with their own givens (scenario 6 is INC1204's)
//
// One part per process (the parts call forEachApp at load), per app, twice (PROBE_RUN r1, then r2), under the
// slot's lock, as a background run (a lock wait can pass 600 s):
//
//   PART=a PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared ojs -- \
//       node bin/probe.js ojs shared/playwright/checks/U16/SW1221/sw1221.js
//   (PART a … g; ojs, omp, ops; then PROBE_RUN=r2.) A part's own PHASES= and RESEED=1 pass through.
//   Outputs: .reports/U16/ccSW1221/<part>-<step>-<run>-<app>.json, <part>-facts-<run>-<app>.json,
//   run-<run>-<app>-*.json (the run record). No assertions: the scripts record, the reader judges.
const path = require('path');

const PARTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const part = (process.env.PART || '').trim().toLowerCase();
if (!PARTS.includes(part)) {
    console.error(`[sw1221] PART must be one of ${PARTS.join(', ')} (one part per process); got "${part}"`);
    process.exitCode = 2;
} else {
    require(path.join(__dirname, `${part}.js`));
}
