// U41 claim check I1222, second script: Rule 14's lines the entry script i1222.js does not reach, read signed out on a
// published item's landing page: a contributor's two typed affiliations (the comma, A27; their order against the
// "Edit" window's, A26) and the two ORCID iD icons (verified, unauthenticated). Records; asserts nothing.
// One scratch context (tag i41aff…, ORCID on) with two published items by {t}a: V (verified iD, a second contributor
// "Tomas Varga" given "First Univ" then "Second Univ" on screen by the manager {t}m), U (unauthenticated iD).
// Run per app, twice:
//   PROBE_FEATURE=U41 PROBE_AGENT=ccI1222 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs \
//     shared/playwright/checks/U41/I1222/affiliations.js                                      (omp, ops; r2)
// Outputs: .reports/U41/ccI1222/aff-facts-<run>-<app>.json and aff-<step>-<run>-<app>.{json,png}. Never in CI.
const {forEachApp, launch, signIn, screen, shot, record, idle, sql, tag} = require('../../../probe');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

forEachApp(async (app) => {
    const facts = {};
    const fact = (k, v) => { facts[k] = v; record('aff-facts', facts); console.log(`[aff ${process.env.PROBE_RUN} ${app.name}] ${k}: ${JSON.stringify(v).slice(0, 1200)}`); };
    const snap = async (page, name) => { record(`aff-${name}`, await screen(page)); await shot(page, `aff-${name}`).catch(() => {}); };
    const t = tag('i41aff');
    await app.api.createContext({tag: t, orcid: {}, context: {name: `U41 I1222 aff ${t}`},
        users: [{username: `${t}m`, roles: ['manager']}, {username: `${t}a`, roles: ['author'], givenName: 'Quilla', familyName: 'Brandt'}],
        ...(app.name === 'ojs' ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {})});
    const mk = (k, verified, extra = {}) => app.api.createSubmission({tag: `${t}${k}`, context: t, submitter: `${t}a`, submitted: true, published: true, title: `Item ${k}`,
        author: {orcid: 'https://orcid.org/0000-0002-1825-0097', orcidIsVerified: verified}, ...(app.name === 'ojs' ? {issue: {volume: 1, number: 1, year: 2026}} : {}), ...extra});
    const V = await mk('v', true, {contributors: [{givenName: 'Tomas', familyName: 'Varga', email: `${t}tv@mail.test`, country: 'CA'}]});
    const U = await mk('u', false);
    const landing = {ojs: 'article/view', omp: 'catalog/book', ops: 'preprint/view'}[app.name];
    const read = async (page, sid, name) => {
        await page.goto(app.url(`/index.php/${t}/en/${landing}/${sid}`)); await idle(page);
        await snap(page, name);
        return page.locator('.item.authors').first().evaluate((el) => ({text: el.innerText.replace(/\s+/g, ' ').trim(),
            affiliations: [...el.querySelectorAll('.affiliation')].map((x) => x.innerText.trim()),
            orcid: [...el.querySelectorAll('.orcid')].map((x) => ({text: x.innerText.trim(), svgClass: x.querySelector('svg') ? x.querySelector('svg').getAttribute('class') : null, svgPaths: x.querySelectorAll('svg path').length, fills: [...new Set([...x.querySelectorAll('svg *')].map((p) => p.getAttribute('class') || p.getAttribute('fill')).filter(Boolean))]}))}));
    };
    const {page, close} = await launch(app);
    try {
        await page.route('https://api.ror.org/**', (r) => r.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body: '{"items":[]}'}));
        await signIn(page, `${t}m`, {contextPath: t});
        const pid = V.publicationId || Number(sql(app, `select max(publication_id) from publications where submission_id=${V.submissionId}`));
        const open = async () => {
            await page.goto(app.url(`/index.php/${t}/en/dashboard/editorial?workflowSubmissionId=${V.submissionId}&workflowMenuKey=publication_${pid}_contributors`));
            await idle(page);
            await page.locator('.listPanel__item').filter({hasText: 'Tomas Varga'}).getByRole('button', {name: 'Edit', exact: true}).click({timeout: 30_000});
            const d = page.getByRole('dialog', {name: 'Edit', exact: true});
            await d.locator('#contributor-affiliations input.pkpAutosuggest__input').waitFor({timeout: 30_000});
            await idle(page); await sleep(500);
            return d;
        };
        const rows = (d) => d.locator('#contributor-affiliations tbody tr').allInnerTexts().then((x) => x.map((y) => y.replace(/\s+/g, ' ').trim().slice(0, 60)));
        let d = await open();
        const f = d.locator('#contributor-affiliations');
        for (const inst of ['First Univ', 'Second Univ']) {
            await f.locator('input.pkpAutosuggest__input').click();
            await f.locator('input.pkpAutosuggest__input').pressSequentially(inst, {delay: 20});
            await sleep(1200); await idle(page);
            await f.locator('li.autosuggest__results-item').filter({hasText: inst}).first().click(); await sleep(300);
            await f.getByRole('button', {name: 'Add', exact: true}).click(); await sleep(700);
        }
        fact('rows typed', await rows(d));
        await d.getByRole('button', {name: 'Save', exact: true}).click();
        await d.waitFor({state: 'detached', timeout: 15_000}); await idle(page);
        d = await open();
        await snap(page, 'edit-reopened');
        fact('rows reopened', await rows(d));
    } catch (e) { fact('ERROR', String(e.message).slice(0, 500)); } finally { await close(); }
    const R = await launch(app);
    try {
        fact('landing V', await read(R.page, V.submissionId, 'landing-v'));
        fact('landing U', await read(R.page, U.submissionId, 'landing-u'));
    } finally { await R.close(); }
});
