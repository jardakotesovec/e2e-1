// PR review of pkp/pkp-lib#13144 (pkp/ops#1576), rr13144b S3 (tombstones) and S4 (the set-id fallback collision), OPS. Scratch servers only.
// Since the merge (ojs 2fa13d285b, ops f25ed30cfb) the fallback set is "{path}:section-{id}", so the "{path}:{id}" asks
// read a numeric abbreviation's set and no longer collide; the section-{id} asks were added 2026-12-16 (U19 S13144).
// Run: PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ops shared/playwright/checks/sync/ojs-6229/ops-oai.js
const {forEachApp, launch, signIn, record, tag, serverLog, sql} = require('../../../probe');
const L = require('./oai-lib');
const {readOai} = require('../../../pages/OaiPages.js');
const {SectionsTab} = require('../../../pages/SectionsPages.js');

const oai = async (app, ctx, params) => {
    const a = await readOai(app.baseURL, ctx, params);
    return {params, status: a.status, error: a.error ? `${a.error.code}: ${a.error.message}` : null,
        sets: (a.sets || []).map((x) => `${x.spec} = ${x.name}`),
        headers: (a.headers || []).map((h) => `${h.deleted ? 'DELETED ' : ''}${h.identifier} [${h.setSpecs.join(', ')}]`)};
};

forEachApp(async (app) => {
    const f = {steps: []};
    const log = serverLog(app);
    const from = log.mark();
    const A = tag('rrta'), B = tag('rrtb');
    const mgrA = `${A}mgr`, mgrB = `${B}mgr`;
    try {
        for (const [t, m] of [[A, mgrA], [B, mgrB]]) {
            await app.api.createContext({tag: t, users: [{username: m, roles: ['manager']}],
                sections: [{abbrev: 'PRE', title: {en: 'Preprints'}}, {abbrev: '0', title: {en: 'Zero Notes'}}]});
        }
        const secs = (ctx) => sql(app, `select s.section_id, coalesce((select setting_value from section_settings ss where ss.section_id=s.section_id and setting_name='abbrev' and locale='en'),'<none>') from sections s join servers j on j.server_id=s.server_id where j.path='${ctx}' order by s.section_id`).split('\n').filter(Boolean).map((l) => l.split('|'));
        f.sectionsA = secs(A); f.sectionsB = secs(B);
        const zeroA = f.sectionsA.find((r) => r[1] === '0')[0];
        const zeroB = f.sectionsB.find((r) => r[1] === '0')[0];
        f.zeroA = zeroA; f.zeroB = zeroB;
        const seed = async (ctx, m, t, section) => {
            const r = await app.api.createSubmission({tag: t, context: ctx, submitter: m, title: `rr ${t}`, published: true, section});
            const got = sql(app, `select p.section_id from publications p where p.publication_id=${r.publicationId}`).trim();
            return {tag: t, id: r.submissionId, section, sectionIdStored: got};
        };
        // S3: C in Zero Notes, D in PRE, both posted
        f.C = await seed(A, mgrA, `${A}c`, '0');
        if (f.C.sectionIdStored !== zeroA) { // seed key could not resolve "0": move it with SQL on the scratch row
            sql(app, `update publications set section_id=${zeroA} where submission_id=${f.C.id}`);
            f.C.movedBySql = true;
        }
        f.D = await seed(A, mgrA, `${A}d`, 'PRE');
        f.steps.push({name: 'A before ListSets', ...(await oai(app, A, 'verb=ListSets'))});
        f.steps.push({name: 'A before ListIdentifiers', ...(await oai(app, A, 'verb=ListIdentifiers&metadataPrefix=oai_dc'))});
        const {page, close} = await launch(app);
        page.setDefaultTimeout(30_000);
        try {
            await signIn(page, mgrA);
            f.steps.push({name: 'unpost C (Zero Notes)', ...(await L.unpublish(page, app, A, f.C.id))});
            f.steps.push({name: 'unpost D (PRE)', ...(await L.unpublish(page, app, A, f.D.id))});
            f.tombstones = sql(app, `select data_object_id, set_spec, set_name from data_object_tombstones where data_object_id in (${f.C.id},${f.D.id})`);
            f.steps.push({name: 'A after ListSets', ...(await oai(app, A, 'verb=ListSets'))});
            f.steps.push({name: 'A after ListIdentifiers', ...(await oai(app, A, 'verb=ListIdentifiers&metadataPrefix=oai_dc'))});
            f.steps.push({name: 'A after ListIdentifiers set zero', ...(await oai(app, A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${A}:${zeroA}`))});
            // the merged fallback name (round 3 on): section-{id}
            f.steps.push({name: 'A after ListIdentifiers set section-zero', ...(await oai(app, A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${A}:section-${zeroA}`))});
            f.steps.push({name: 'A after ListIdentifiers set PRE', ...(await oai(app, A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${A}:PRE`))});
            f.steps.push({name: 'A after ListRecords', ...(await oai(app, A, 'verb=ListRecords&metadataPrefix=oai_dc'))});

            // S4: section abbreviated with the "0" section's id, through Create Section
            await signIn(page, mgrB);
            const tab = new SectionsTab(page, B, {locale: 'en'});
            await tab.goto();
            const win = await tab.openAdd();
            await win.type('title[en]', 'Numbers');
            await win.type('abbrev[en]', String(zeroB));
            await win.type('path', `num${zeroB}`);
            const r = await win.saveAndClose();
            f.steps.push({name: `create section Numbers abbrev ${zeroB}`, status: r.status(), rows: (await tab.titleCells().allInnerTexts()).map((t) => L.flat(t))});
            f.sectionsB2 = secs(B);
            f.E = await seed(B, mgrB, `${B}e`, '0');
            if (f.E.sectionIdStored !== zeroB) { sql(app, `update publications set section_id=${zeroB} where submission_id=${f.E.id}`); f.E.movedBySql = true; }
            f.F = await seed(B, mgrB, `${B}f`, String(zeroB));
            f.steps.push({name: 'B ListSets', ...(await oai(app, B, 'verb=ListSets'))});
            f.steps.push({name: 'B ListIdentifiers', ...(await oai(app, B, 'verb=ListIdentifiers&metadataPrefix=oai_dc'))});
            f.steps.push({name: `B ListIdentifiers set ${zeroB}`, ...(await oai(app, B, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${B}:${zeroB}`))});
            f.steps.push({name: `B ListIdentifiers set section-${zeroB}`, ...(await oai(app, B, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${B}:section-${zeroB}`))});
            f.steps.push({name: 'B ListIdentifiers set PRE', ...(await oai(app, B, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${B}:PRE`))});
            f.steps.push({name: 'site ListSets', ...(await oai(app, 'index', 'verb=ListSets'))});
        } finally {
            await close();
        }
    } catch (e) {
        f.error = String(e.stack || e).slice(0, 800);
    }
    f.log = log.since(from, {only: '/rrt'}).slice(0, 20);
    record('oai', f);
    console.log(JSON.stringify(f, null, 1).slice(0, 9000));
});
