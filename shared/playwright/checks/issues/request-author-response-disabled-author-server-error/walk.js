// Kept walk for docs/issues/U30-A15-A16-request-author-response-disabled-author-server-error.md
// (spec U30, register A15 and A16), on a dataset fleet loaded from PKP's default test dataset.
//
//   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs walk.js      (and omp)
//   NEIGHBOUR=1 …                                                              the neighbour alone
//
// Step 1: dbarnes marks round B's submitted reviews complete ("Read Review" › "Mark as Complete").
// Part A (steps 2–4): dbarnes assigns a second author on round A, rvaca disables that author's
// account, dbarnes opens the request page (OJS: "Request Response"; a press: the page's address).
// Part B (steps 5–10): dbarnes opens the request page with round B's only author, rvaca disables
// that author in a second browser, dbarnes presses "Submit Request" and reloads the page; rvaca
// enables the author again and dbarnes reopens the round, whose table shows whether a request was
// recorded. NEIGHBOUR=1: steps 1, 5 and 7 with nobody disabled (the send must still go out).
// On a stable line the script first checks that the feature exists (the table, the page's address).
// Each step records what the screen gave and never throws on a state the fix brings. OPS has no
// review stage and is skipped.
const {forEachApp, launch, signIn, record, screen, shot, note, serverLog} = require('../../../probe');
const L = require('./lib');

const NEIGHBOUR = !!process.env.NEIGHBOUR;

const CASES = {
    ojs: {
        byButton: true,
        A: {id: 13, stageId: 3, author: 'Lise Kumiega', second: {role: 'Author', search: 'Corino', name: 'Carlo Corino', email: 'ccorino@mailinator.com'}},
        B: {id: 10, stageId: 3, author: 'John Novak', email: 'jnovak@mailinator.com', confirm: ['Aisla McCrae', 'Adela Gallego']},
    },
    omp: {
        byButton: false,
        A: {id: 16, stageId: 3, author: 'Michael Power', second: {role: 'Author', search: 'Clark', name: 'Arthur Clark', email: 'aclark@mailinator.com'}},
        B: {id: 12, stageId: 2, author: 'Laurent Elder', email: 'lelder@mailinator.com', confirm: ['Paul Hudson']},
    },
};

const SUBJECT = 'Request For Author Response To Reviewer Feedback';

forEachApp(async (app) => {
    const c = CASES[app.name];
    if (!c) {
        note(`${app.name}: no review stage, nothing to walk`);
        return;
    }
    const ctx = {contextPath: app.contextPath};
    const log = serverLog(app);
    const ed = await launch(app);
    const mg = await launch(app);
    const E = ed.page;
    const M = mg.page;
    const facts = {line: app.line || 'main', mode: NEIGHBOUR ? 'neighbour' : 'walk'};
    try {
        await signIn(E, 'dbarnes', ctx);
        await signIn(M, 'rvaca', ctx);
        const roundB = L.roundId(app, c.B.id, c.B.stageId);
        facts.roundB = roundB;

        // The surface: the round's "Author Response" table (OJS) or the page by its address (a press).
        await L.openRound(E, app, c.B.id, c.B.stageId, roundB);
        facts.tableB0 = await L.readTable(E);
        // On a stable line, first whether the feature is there at all: the table (OJS) and the page by its address.
        const onLine = !!app.line && app.line !== 'main';
        if ((c.byButton && !facts.tableB0) || onLine) {
            const probe = await L.openRequestPage(E, app, {byButton: false, id: c.B.id, stageId: c.B.stageId, round: roundB});
            facts.typedAddress = probe;
            if (!probe.heading) {
                facts.surface = `no request page${c.byButton && !facts.tableB0 ? ' and no "Author Response" table on the round' : ''}`;
                record('surface', {...facts, screen: await screen(E)});
                return;
            }
        }

        // Step 5, first part: "Read Review" › "Mark as Complete" for each completed review of round B.
        facts.b5confirm = [];
        for (const name of c.B.confirm) {
            facts.b5confirm.push(await L.markComplete(E, name).catch((e) => ({name, error: String(e).slice(0, 300)})));
            await L.openRound(E, app, c.B.id, c.B.stageId, roundB);
        }
        facts.tableB1 = await L.readTable(E);

        if (NEIGHBOUR) {
            // Steps 5 and 7 with the author enabled.
            let from = log.mark();
            const since = new Date();
            facts.nb5 = await L.openRequestPage(E, app, {byButton: c.byButton, id: c.B.id, stageId: c.B.stageId, round: roundB});
            if (facts.nb5.heading) {
                facts.nb7 = await L.submitRequest(E);
                const mail = await app.fleetMail.find({to: c.B.email, subject: SUBJECT, since, timeoutMs: 20_000}).catch(() => null);
                facts.nb7.mailToAuthor = mail ? {subject: mail.Subject, to: (mail.To || []).map((t) => t.Address)} : null;
            }
            facts.nbLog = log.since(from);
            await shot(E, 'neighbour');
            record('neighbour', facts);
            return;
        }

        // Part A, steps 1–2: a second author on the round.
        const roundA = L.roundId(app, c.A.id, c.A.stageId);
        facts.roundA = roundA;
        facts.a2 = await L.assignAuthor(E, app, c.A.id, c.A.stageId, roundA, c.A.second).catch((e) => ({error: String(e).slice(0, 300)}));
        // Step 3: the manager disables that author.
        facts.a3 = await L.disableUser(M, app.contextPath, c.A.second.name, c.A.second.email).catch((e) => ({error: String(e).slice(0, 300)}));
        // Step 4: the editor's table, then the request page.
        await L.openRound(E, app, c.A.id, c.A.stageId, roundA);
        facts.a4table = await L.readTable(E);
        let from = log.mark();
        facts.a4 = await L.openRequestPage(E, app, {byButton: c.byButton, id: c.A.id, stageId: c.A.stageId, round: roundA});
        facts.a4log = log.since(from);
        await shot(E, 'a4');
        record('a4', {...facts.a4, table: facts.a4table, log: facts.a4log, screen: await screen(E)});

        // Part B, step 5: the page with the only author enabled.
        await L.openRound(E, app, c.B.id, c.B.stageId, roundB);
        from = log.mark();
        facts.b5 = await L.openRequestPage(E, app, {byButton: c.byButton, id: c.B.id, stageId: c.B.stageId, round: roundB});
        record('b5', {...facts.b5, screen: await screen(E)});
        // Step 6: the manager disables that author in the second browser.
        facts.b6 = await L.disableUser(M, app.contextPath, c.B.author, c.B.email).catch((e) => ({error: String(e).slice(0, 300)}));
        // Step 7: "Submit Request" on the page left open.
        const since = new Date();
        if (facts.b5.heading) {
            from = log.mark();
            facts.b7 = await L.submitRequest(E);
            facts.b7.log = log.since(from);
            facts.b7.mailToAuthor = await app.mail.count({to: c.B.email, subject: SUBJECT, since}).catch(() => null);
            facts.b7.dbRequested = require('../../../probe').sql(app, `select setting_name || '=' || setting_value from review_round_settings where review_round_id = ${roundB}`);
            await shot(E, 'b7');
            record('b7', facts.b7);
        } else {
            facts.b7 = {skipped: 'the request page did not open at step 5'};
        }
        // Step 8: reload the page.
        from = log.mark();
        facts.b8 = await L.reloadRequestPage(E);
        facts.b8.log = log.since(from);
        await shot(E, 'b8');
        record('b8', {...facts.b8, screen: await screen(E)});
        // Step 9: the manager enables the author again; step 10: the round again, whose table shows
        // whether the failed request was recorded (OJS; a press has no table).
        facts.b9 = await L.disableUser(M, app.contextPath, c.B.author, c.B.email, 'Enable User').catch((e) => ({error: String(e).slice(0, 300)}));
        await L.openRound(E, app, c.B.id, c.B.stageId, roundB);
        facts.b10table = await L.readTable(E);
        record('b10', {table: facts.b10table, screen: await screen(E)});
        record('walk', facts);
    } finally {
        await ed.close();
        await mg.close();
    }
});
