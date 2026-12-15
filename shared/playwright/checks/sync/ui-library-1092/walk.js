// PR review of pkp-lib#12411 (ui-library#1092 on main, #1093 on ore): long task and discussion names in the
// Tasks & Discussions table. Seeds a review-stage submission (OJS, OMP) or a first-stage one (OPS) with items whose
// names are long (spaced prose, the 255-character maximum, one 110-character word), then reads the table on the
// editor's workflow page and, OJS/OMP, the reviewer's step 3 (accepted) and step 4 (completed), at three widths.
// Per view: the page's horizontal overflow, the panel's own overflow, the name cell's width, whether a name spills
// out of its cell, whether the row's last column ("More Actions") stays inside the viewport, and the "Activity"
// column's width and whether its two-line clamp cut its message (round 2: its own max-w-[25em]).
// Run at the PR head and at its base (the submodule rebuilt there) for the before/after; VARIANT=nomax at the head.
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/ui-library-1092/walk.js
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const SPACED = 'Please check that the supplementary data files match the figures in the revised manuscript before round two';
const MAX = ('Long name ' + 'with many ordinary words in it that wraps over several lines in the table '.repeat(4)).slice(0, 255);
const WORD = 'Supplementary_data_set_revised_after_the_second_review_round_final_version_with_all_corrections.pdf';
const WIDTHS = [1024, 1280, 1600];

forEachApp(async (app) => {
    const t = tag('w1092');
    const u = (s) => `${t}${s}`;
    const ops = app.name === 'ops';
    const users = [{username: u('mg'), roles: ['manager']}, {username: u('se'), roles: ['sectionEditor']}, {username: u('au'), roles: ['author']}];
    if (!ops) users.push({username: u('rv1'), roles: ['externalReviewer']}, {username: u('rv3'), roles: ['externalReviewer']});
    const C = await app.api.createContext({tag: t, users, ...(ops ? {} : {review: {defaultReviewMode: 'open'}})});
    const D = (title, parts) => ({title, creator: u('mg'), participants: parts.map(u), message: `${title.slice(0, 30)} first message`});
    const T = (title, parts) => ({title, type: 'task', creator: u('mg'), participants: parts.map(u), owner: u('se'), dateDue: '2035-04-01', started: true, message: 'task message'});
    const items = ops
        ? [D(SPACED, ['mg', 'se']), D(MAX, ['mg', 'se']), D(WORD, ['mg', 'se']), T(`Task: ${SPACED}`, ['mg', 'se'])]
        : [D(SPACED, ['mg', 'se', 'rv1']), D(WORD, ['mg', 'se', 'rv1']), D(MAX, ['mg', 'se', 'rv3']), D(`${WORD} (2)`, ['mg', 'se', 'rv3']), T(`Task: ${SPACED}`, ['mg', 'se'])];
    const S = await app.api.createSubmission({tag: `${t}s`, context: C.path, submitter: u('au'), title: `Long names ${t}`,
        participants: [{username: u('se'), role: 'sectionEditor'}],
        ...(ops ? {} : {decisions: [app.name === 'omp' ? 'sendExternalReview' : 'sendExternalReview'],
            reviewRounds: [{reviewers: [{username: u('rv1'), status: 'accepted'}, {username: u('rv3'), status: 'completed'}]}]}),
        tasks: items.map((x) => (ops ? x : {...x, stage: 'review'}))});
    const key = ops ? 'workflow_5' : `workflow_${S.reviewRounds[0].stageId}_${S.reviewRounds[0].id}`;
    const views = [{who: 'mg', name: 'editor', url: app.url(`/index.php/${C.path}/en/dashboard/editorial?workflowSubmissionId=${S.submissionId}&workflowMenuKey=${key}`)}];
    if (!ops) {
        const rv = app.url(`/index.php/${C.path}/en/reviewer/submission/${S.submissionId}`);
        views.push({who: 'rv1', name: 'reviewer-step3', url: rv, step3: true}, {who: 'rv3', name: 'reviewer-step4', url: rv});
    }
    const facts = {};
    for (const v of views) {
        const {page, close} = await launch(app);
        try {
            await signIn(page, u(v.who), {contextPath: C.path});
            for (const w of WIDTHS) {
                await page.setViewportSize({width: w, height: 900});
                await page.goto(v.url);
                await idle(page);
                if (v.step3) {
                    // A seeded "accepted" review opens at step 1: walk on with "Save and continue" and "Continue to Step #3".
                    for (let i = 0; i < 2 && !(await page.locator('[data-cy="discussion-manager"]:visible').count()); i++) {
                        await page.getByRole('button', {name: /^(Save and continue|Continue to Step #3)$/}).first().click({timeout: 10000}).catch(() => {});
                        await idle(page);
                    }
                }
                // VARIANT=nomax (round 1, head 8b3d7cec8a): the name cell's max-w-[25em] lifted (the overflow-wrap kept), question 1's try.
                if (process.env.VARIANT === 'nomax') await page.addStyleTag({content: 'td.max-w-\\[25em\\] { max-width: none !important; }'});
                const panel = page.locator('[data-cy="discussion-manager"]:visible').first();
                await panel.waitFor({timeout: 30000}).catch(() => {});
                await page.waitForFunction(() => { const p = [...document.querySelectorAll('[data-cy="discussion-manager"]')].find((e) => e.getClientRects().length); return p && p.querySelector('[id^="discussion_name_"]'); }, null, {timeout: 20000}).catch(() => {});
                await panel.scrollIntoViewIfNeeded().catch(() => {});
                const m = await page.evaluate(() => {
                    const de = document.documentElement;
                    const p = [...document.querySelectorAll('[data-cy="discussion-manager"]')].find((e) => e.getClientRects().length);
                    if (!p) return {noPanel: true, docOverflow: de.scrollWidth - de.clientWidth};
                    const pr = p.getBoundingClientRect();
                    const table = p.querySelector('table');
                    let scroller = table && table.parentElement; // nearest horizontally scrolling ancestor of the table, if any
                    while (scroller && scroller !== document.body && !(scroller.scrollWidth > scroller.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowX))) scroller = scroller.parentElement;
                    const rows = [...p.querySelectorAll('[id^="discussion_name_"]')].map((s) => {
                        const cell = s.closest('td,th');
                        const tr = s.closest('tr');
                        const cr = cell.getBoundingClientRect();
                        const sr = s.getBoundingClientRect();
                        const lh = parseFloat(getComputedStyle(s).lineHeight) || 20;
                        const last = tr.lastElementChild.getBoundingClientRect();
                        const act = tr.children[1] && tr.children[1].querySelector('.line-clamp-2');
                        return {name: s.innerText.trim().slice(0, 40), len: s.innerText.trim().length, cellW: Math.round(cr.width), lines: Math.round(sr.height / lh),
                            spill: Math.round(Math.max(sr.right, s.scrollWidth + sr.left) - cr.right), lastRight: Math.round(last.right), cols: [...tr.children].map((c) => Math.round(c.getBoundingClientRect().width)),
                            actClamped: act ? act.scrollHeight > act.clientHeight + 1 : null};
                    });
                    return {docOverflow: de.scrollWidth - de.clientWidth, viewport: de.clientWidth, panelW: Math.round(pr.width), panelRight: Math.round(pr.right),
                        tableW: table ? Math.round(table.getBoundingClientRect().width) : null, tableScroller: scroller && scroller !== document.body ? `${scroller.tagName}.${scroller.className}`.slice(0, 80) : null, rows};
                });
                facts[`${v.name}@${w}`] = m;
                console.log(`[${app.name} ${v.name}@${w}]`, JSON.stringify({doc: m.docOverflow, panelW: m.panelW, tableW: m.tableW, scroller: m.tableScroller, rows: (m.rows || []).map((r) => `${r.len}ch cell=${r.cellW} lines=${r.lines} spill=${r.spill} lastRight=${r.lastRight}/${m.viewport} act=${r.cols[1]}${r.actClamped ? ' clamped' : ''}`)}));
                await shot(page, `${v.name}-${w}`).catch(() => {});
            }
        } finally {
            await close();
        }
    }
    record('facts', {context: C.path, submission: S.submissionId, facts});
});
