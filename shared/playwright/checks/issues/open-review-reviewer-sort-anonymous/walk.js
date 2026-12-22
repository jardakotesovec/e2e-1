// Issue report docs/issues/pkp-lib-14037-open-review-reviewer-sort-anonymous.md: its Steps, walked
// through the screens on PKP's default test dataset (a dataset fleet, harness.md "Dataset fleets"),
// OJS journal `publicknowledge`, as the dataset's own users. The kit builds nothing.
//
// No bundled theme puts the open review display (<pkp-open-review>) on a page, so the walk needs the
// section of mount.diff in the Default theme. trial.diff is mount.diff and fix.diff in one.
//   steps      submission 13 (three confirmed reviews, submitted by Julie Janssen, Aisla McCrae, Adela
//              Gallego in that order): Janssen's and Gallego's made Open and public, McCrae's public but
//              left anonymous; accepted, sent to production, published; signed out, article 13's "Peer
//              Review" section sorted by "Review Round", then "Reviewer", in Chromium and in Firefox
//   two        (argument) the same submission with Janssen's alone made Open, the other two anonymous:
//              no error in Chromium, one group with no name for both anonymous reviews
//   neighbour  (argument) submission 10: Aisla McCrae's and Adela Gallego's reviews both made Open and
//              public and marked complete, published: every reviewer named, the same with the fix in and out
//
// Under the checkout's lock (bin/app-lock.sh exclusive ojs -- …), as one command:
//   node bin/try-fix.js apply shared/playwright/checks/issues/open-review-reviewer-sort-anonymous/mount.diff ojs
//   npm run fleet-prep -- --feature <fleet> --dataset <n> --reset
//   PROBE_FEATURE=<fleet> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/open-review-reviewer-sort-anonymous/walk.js [two|neighbour]
//   node bin/try-fix.js revert shared/playwright/checks/issues/open-review-reviewer-sort-anonymous/mount.diff ojs
const {firefox} = require('playwright-core');
const {forEachApp, launch, signIn, signOut, record} = require('../../../probe');
const L = require('./lib');

const ISSUE = /Vol\. 1 No\. 2 \(2014\)/;
const PLANS = {
    steps: {id: 13, edits: [['Julie Janssen', 'Open'], ['Adela Gallego', 'Open'], ['Aisla McCrae', null]], confirm: []},
    two: {id: 13, edits: [['Julie Janssen', 'Open'], ['Adela Gallego', null], ['Aisla McCrae', null]], confirm: []},
    neighbour: {id: 10, edits: [['Aisla McCrae', 'Open'], ['Adela Gallego', 'Open']], confirm: ['Aisla McCrae', 'Adela Gallego']},
};
const MODE = ['two', 'neighbour'].find((m) => process.argv.includes(m)) || 'steps';
const PLAN = PLANS[MODE];

forEachApp(async (app) => {
    if (app.name !== 'ojs') return; // only OJS's reader bundle and article page know the display
    const {page, close} = await launch(app);
    const facts = {mode: MODE, steps: []};
    const step = async (name, run) => {
        const out = await run();
        facts.steps.push({name, ...out});
        console.log(name, L.flat(JSON.stringify(out), 500));
    };
    try {
        await signIn(page, 'dbarnes');
        for (const [name, reviewType] of PLAN.edits) {
            await step(`edit ${name}`, () => L.editReview(page, app, PLAN.id, name, {reviewType, makePublic: true}));
        }
        for (const name of PLAN.confirm) await step(`complete ${name}`, () => L.markComplete(page, app, PLAN.id, name));
        await step('accept, production', () => L.acceptAndSendToProduction(page, app, PLAN.id));
        await step('publish', () => L.publish(page, app, PLAN.id, ISSUE));
        await signOut(page);
        facts.chromium = await L.readSorts(page, app, PLAN.id, `${MODE}-chromium`);
        console.log('chromium', JSON.stringify(facts.chromium, null, 1));
        const browser = await firefox.launch();
        try {
            facts.firefox = await L.readSorts(await browser.newPage(), app, PLAN.id, `${MODE}-firefox`);
            console.log('firefox', JSON.stringify(facts.firefox, null, 1));
        } finally {
            await browser.close();
        }
    } finally {
        record(MODE, facts);
        await close();
    }
});
