// Issue report docs/issues/pkp-lib-12152b-orcid-work-contributor-role-numbered-key.md
// (pkp/pkp-lib#12152, the ORCID item of its list): the work an ORCID deposit sends puts each
// contributor's role under a numbered key inside "contributor-attributes" instead of
// "contributor-role". Runs on PKP's default test dataset (a dataset fleet, reset before each walk).
//
//   MODE=steps (default)  the report's steps: ORCID on under the member API with the request log
//                         at "All" (on screen), the contributor's verified iD and token (SQL, as
//                         VerifyIdentityWithOrcid stores them), the Contributors page, publish
//                         (OJS submission 5 into Vol. 1 No. 2 (2014); OPS submission 1, "Post"),
//                         then the work body the ORCID log records.
//   MODE=nb               the neighbour (main): the same, with "Translator" ticked beside "Author"
//                         on the contributor before publishing: one role must go out, and the rest
//                         of the work body must not change.
//
//   PROBE_FEATURE=<dataset fleet feature> PROBE_AGENT=lt1221b [MODE=nb] [PROBE_RUN=…] \
//     node bin/probe.js <ojs|ops|all> shared/playwright/checks/issues/orcid-work-contributor-role-numbered-key/walk.js
// On stable-3_5_0 (PKP_E2E_LINE=stable-3_5_0) the contributor's role is its user group ("Author"),
// and the log is <files_dir>/orcid.log.
const {forEachApp, launch, signIn, signOut, record, sql} = require('../../../probe');
const L = require('./lib');

const MODE = process.env.MODE || 'steps';

forEachApp(async (app) => {
    if (!L.WORDS[app.name]) {
        record(`orcid-${MODE}-facts`, {skipped: `${app.name}: deposits no ORCID works (SendSubmissionToOrcid::canDepositSubmission() is false)`});
        return;
    }
    const W = L.WORDS[app.name];
    const facts = {mode: MODE, line: app.line || 'main', dataset: app.dataset, submission: W.id};
    const fact = (k, v) => { facts[k] = v; record(`orcid-${MODE}-facts`, facts); console.log(`[${app.name} ${MODE}] ${k}:`, JSON.stringify(v).slice(0, 2500)); };
    const {page, close} = await launch(app);
    try {
        // Precondition: ORCID on, member API, request log "All".
        await signIn(page, 'dbarnes');
        try { fact('settings', await L.setOrcidMember(page, app)); } catch (e) { fact('settingsError', L.flat(e.message, 400)); }
        // Precondition: the verified iD and token only ORCID's authorization creates.
        fact('precondition', L.seedVerifiedOrcid(app, W.id, W.email));
        // Steps 1-2.
        await L.openWorkflow(page, app, W.id);
        try { fact('contributors', await L.readContributors(page, app)); } catch (e) { fact('contributorsError', L.flat(e.message, 400)); }
        fact('rolesStored', sql(app, L.v35(app)
            ? `select a.author_id, a.user_group_id from authors a join submissions s on s.current_publication_id=a.publication_id where s.submission_id=${W.id} order by a.seq`
            : `select a.author_id, string_agg(cr.contributor_role_identifier, ',' order by cr.contributor_role_id) from authors a join submissions s on s.current_publication_id=a.publication_id left join credit_contributor_roles c on c.contributor_id=a.author_id left join contributor_roles cr on cr.contributor_role_id=c.contributor_role_id where s.submission_id=${W.id} group by a.author_id, a.seq order by a.seq`));
        if (MODE === 'nb') {
            try { fact('addRole', await L.addRole(page, app, W.name, 'Translator')); } catch (e) { fact('addRoleError', L.flat(e.message, 400)); }
        }
        // Steps 3-4.
        const log = L.orcidLog(app);
        const from = log.mark();
        try { fact('publish', await L.publishItem(page, app, W.id, W.issue)); } catch (e) { fact('publishError', L.flat(e.message, 500)); }
        await L.sleep(1500);
        fact('dbAfterPublish', sql(app, `select publication_id, status, date_published from publications where submission_id=${W.id} order by publication_id`));
        const lines = log.since(from);
        fact('orcidLog', {where: log.where, lines: lines.map((l) => L.flat(l.replace(/(Request body \(without put-code\): ).*/, (m, a) => `${a}<work JSON, ${m.length - a.length} chars>`), 300))});
        const body = L.workBody(lines);
        fact('workBody', body ? body.raw : null);
        const contributors = body && body.json && body.json.contributors && body.json.contributors.contributor;
        fact('contributorAttributes', contributors ? contributors.map((c) => c['contributor-attributes']) : null);
        if (body && body.json) {
            const rest = JSON.parse(JSON.stringify(body.json));
            (rest.contributors.contributor || []).forEach((c) => delete c['contributor-attributes']);
            fact('restOfWork', rest);
        }
        await signOut(page).catch(() => {});
    } finally {
        await close();
    }
});
