// U48 claim check, chunk I1222 (housekeeping 2026-12-22): the incidentals row of 2026-12-21 on the generated JATS XML of
// an article whose "Pages" are typed with an en dash, and the spec lines it bears on: Rule 2 of
// docs/specs/U48-jats-and-body-text.md (what the generated XML carries). OJS `main`, the slot's campaign fleet; OMP and
// OPS have no "JATS XML" (the script returns there).
//
// Each run seeds its own scratch journal through the test API (online and print ISSN, one published issue, mg
// manager, au author with an affiliation) and four articles: P and V in Production, R rich, S (an HTML-free published
// control). As mg:
//   pages    P: Publication › "Publication Settings": each value of PAGES typed in "Pages" and saved, then "JATS XML":
//            the page's fpage, lpage, page-range and page-count (or that there are none), its shown line; the DOI
//            exports' own reading of the value is not driven here
//   published V: "Pages" 99–120 (en dash) typed and saved, "Make available with publication" ticked, published on
//            screen into the issue; the version's "JATS XML" page; signed out: the article page's first and last
//            page tags and the published "JATS XML"; then V2, the same with 99-120 (hyphen)
//   rich     R: abstract with a bulleted list, bold, italic, a link and a tag typed as text; keywords; references with
//            a web address, "doi:", a doi.org address, arXiv, a handle, a URN and a publisher's address holding a DOI,
//            a data citation; the contributor's CRediT role and
//            degree on "Contributors"; a license address on "Permissions & Disclosure"; a funder with a grant on
//            "Funding"; the XML before the version has a stage; on a second journal with the metadata
//            lookup on, a reference given a DOI by hand in "Edit citation"; R's title retyped, the page opened again (Rule 1)
// Rule 2a (the full-text part) is ../K1/k1.js, its own phases, run beside this one:
//   PHASES=seed,body PROBE_FEATURE=U48 PROBE_AGENT=ccI1222k1a bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U48/K1/k1.js      (and again with PROBE_AGENT=ccI1222k1b)
// Run from the repo root, twice (each run seeds afresh), under the slot's lock, in the background:
//   PROBE_RUN=r1 PROBE_FEATURE=U48 PROBE_AGENT=ccI1222 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U48/I1222/i1222.js        (and PROBE_RUN=r2)
//   number   a second journal with "Article Number" on: the number typed on "Metadata" with no "Pages", then "Pages" with
//            an en dash beside it
//   PART=pages,published,number,rich (default all) narrows. Outputs: .reports/U48/ccI1222/u48i1222-<nnn>-<label>-<run>-ojs.json/.png,
//   facts-<run>-ojs.json, xml-<label>-<run>-ojs.xml. No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, serverLog} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const PARTS = (process.env.PART || 'pages,published,number,rich').split(',');
const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const EN = '\u2013';
const PAGES = [['hyphen', '99-120'], ['endash', `99${EN}120`], ['one', '99'], ['endash-spaced', `99 ${EN} 120`], ['hyphen-spaced', '99 - 120'],
    ['pp-hyphen', 'pp. 99-120'], ['pp-endash', `pp. 99${EN}120`], ['double-hyphen', '99--120'], ['two-ranges', '1-5, 8-10'], ['enumber', 'e12'], ['empty', '']];
const REFS = {
    doiorg: 'Alpha, A. (2020). A cited work. Journal of Tests, 1(1), 1-2. https://doi.org/10.1234/alpha',
    doi: 'Bravo, B. (2021). A second work. Journal of Tests, 2(1), 3-4. doi:10.1234/bravo',
    arxiv: 'Charlie, C. (2019). A preprint. arXiv:2001.12345v2',
    handle: 'Delta, D. (2018). A thesis. hdl:10419/12345',
    urn: 'Echo, E. (2017). A report. urn:nbn:de:101:1-2017123456',
    web: 'Foxtrot, F. (2016). A web page. https://example.org/page',
    hand: 'Golf, G. (2015). A work with no identifier.',
    publisher: 'Hotel, H. (2014). A work at a publisher. https://onlinelibrary.example.com/doi/10.1234/hotel',
};
const ABSTRACT = '<p>Opening with <strong>bold words</strong>, <em>italic words</em> and <a href="https://example.org/abs">a link</a>.</p>'
    + '<ul><li>First item</li><li>Second item</li></ul><ol><li>Step one</li><li>Step two</li></ol><p>Write &lt;i&gt;species names&lt;/i&gt; in italics.</p>';

forEachApp(async (app) => {
    if (app.name !== 'ojs') { console.log(`[${app.name}] no "JATS XML" (U48 {OJS}): nothing to drive`); return; }
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    const {JatsPage} = require('../../../pages/JatsBodyTextPages.js');
    const {ReferencesPage} = require('../../../pages/CitationsPages.js');
    const {ContributorsPanel} = require(path.join(app.suiteDir, 'pages', 'ContributorPages.js'));
    const {FundingScreen, stubRegistrySearch} = require(path.join(app.suiteDir, 'pages', 'FundingPages.js'));
    const {PublishScreen} = require(path.join(app.suiteDir, 'pages', 'PublishSchedulePages.js'));

    const log = (...a) => console.log(`[${RUN} ojs]`, new Date().toISOString().slice(11, 19), ...a);
    const facts = {failed: {}};
    const fact = (k, v) => { facts[k] = v; record('facts', {[k]: v}, {merge: true}); log(`[${k}]`, JSON.stringify(v).slice(0, 1500)); };
    const sect = async (name, fn) => {
        try { return await fn(); } catch (e) { facts.failed[name] = flat(e.message, 600); record('facts', {failed: facts.failed}, {merge: true}); log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 6).join(' | ')); return null; }
    };

    const t = tag('i48i1222');
    const U = {mg: `${t}mg`, au: `${t}au`};
    const C = await app.api.createContext({
        tag: t, context: {name: `I1222 Journal ${t}`, contactName: 'I1222 Contact', contactEmail: `${t}c@mail.test`},
        onlineIssn: '0378-5955', printIssn: '1050-124X', issues: [{volume: 3, number: 2, year: 2026, published: true}],
        users: [{username: U.mg, roles: ['manager'], givenName: 'Mila', familyName: 'Manager'},
            {username: U.au, roles: ['author'], givenName: 'Ana', familyName: 'Author', affiliation: 'Kestrel University', country: 'IS'}].map((u) => { const {country, ...r} = u; return r; }),
    });
    const cp = C.path || t;
    const prod = {decisions: ['skipExternalReview', 'sendToProduction']};
    const seed = async (k, spec) => {
        const r = await app.api.createSubmission({tag: `${t}${k.toLowerCase()}`, context: cp, submitter: U.au, title: `I1222 ${k} ${t}`, ...prod, ...spec});
        return {id: r.submissionId, pub: r.publicationId};
    };
    const S = {P: await seed('P', {}), V: await seed('V', {}), V2: await seed('V2', {}),
        R: await seed('R', {abstract: ABSTRACT, keywords: ['tides', 'moorings'], citationsRaw: Object.values(REFS),
            dataCitations: [{title: 'Kestrel dataset', relationshipType: 'supporting', identifierType: 'DOI', identifier: '10.5281/kestrel', repository: 'Zenodo', year: 2024}]})};
    fact('seed', {context: cp, subs: S});

    const slog = serverLog(app); const from = slog.mark();
    const {page, close} = await launch(app);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    let n = 0;
    const snap = async (name) => {
        const label = `u48i1222-${String(++n).padStart(3, '0')}-${name}`;
        const s = await screen(page).catch((e) => ({error: flat(e.message, 200)}));
        record(label, s); await shot(page, label).catch(() => {});
        return {label: `${label}-${RUN}-ojs`, notices: s.notices, dialog: s.text && s.text.dialog};
    };
    const frame = new WorkflowPage(page, cp);
    const jats = new JatsPage(page, frame);
    const openPub = async (s, key) => {
        await page.goto('about:blank');
        await frame.gotoEditorial(s.id, {menuKey: `publication_${s.pub}_${key}`});
        await idle(page); await sleep(1000);
    };
    const visibleSave = () => page.getByRole('dialog').getByRole('button', {name: 'Save', exact: true}).last();
    const pubSaved = () => page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
    const pick = (xml) => ({
        elements: (xml.match(/<(fpage|lpage|page-range|elocation-id|page-count|counts)\b[^>]*>(?:[^<]*<\/\1>)?/g) || []).map((x) => flat(x, 120)),
        any: /page/i.test(xml.replace(/pub-id|xlink:href="[^"]*"/g, '')) ? [...new Set((xml.match(/<[^>]*page[^>]*>/gi) || []).map((x) => flat(x, 120)))] : [],
    });
    const openJats = async (s, name) => {
        await page.goto('about:blank');
        await jats.open(s.id, s.pub); await idle(page); await sleep(600);
        const xml = await jats.xmlText();
        fs.writeFileSync(outFile(`xml-${name}.xml`), xml);
        return {xml, line: flat(await jats.line().innerText().catch(() => null), 200), snap: (await snap(`${name}-jats`)).label};
    };
    const savePages = async (s, value, name) => {
        await openPub(s, 'issue');
        const box = page.locator('input[name="pages"]:visible').first();
        await box.waitFor({timeout: T});
        await loc(page, 'Publication Settings: "Pages"', box);
        const o = {before: await box.inputValue()};
        const form = page.locator('form').filter({has: page.locator('input[name="pages"]')}).last();
        const none = form.getByRole('radio', {name: "Don't Assign To An Issue", exact: true});
        if (await none.count() && !(await form.locator('input[name="assignment"]:checked').count() && await none.isChecked())) await none.check().catch((e) => { o.noneError = flat(e.message, 100); });
        await box.fill(value);
        const answered = pubSaved().catch(() => null);
        await form.getByRole('button', {name: 'Save', exact: true}).click();
        const r = await answered;
        o.status = r && r.status(); o.stored = r ? ((await r.json().catch(() => ({}))).pages ?? null) : null;
        await idle(page); await sleep(400);
        o.snap = (await snap(`${name}-pages-saved`)).label;
        await page.reload(); await idle(page);
        await page.locator('input[name="pages"]:visible').first().waitFor({timeout: T}); await sleep(600);
        o.afterReload = await page.locator('input[name="pages"]:visible').first().inputValue();
        return o;
    };

    try {
        await signIn(page, U.mg, {contextPath: cp}); await idle(page);

        if (PARTS.includes('pages')) {
            const o = {};
            for (const [k, value] of PAGES) await sect(`pages-${k}`, async () => {
                const save = await savePages(S.P, value, `P-${k}`);
                const j = await openJats(S.P, `P-${k}`);
                o[k] = {typed: value, save, xml: pick(j.xml), line: j.line, snap: j.snap};
                fact('pages', o);
            });
        }

        if (PARTS.includes('published')) for (const [k, value] of [['V', `99${EN}120`], ['V2', '99-120']]) await sect(`published-${k}`, async () => {
            const s = S[k];
            const o = {typed: value, save: await savePages(s, value, k)};
            await jats.open(s.id, s.pub); await idle(page);
            await jats.makePublicLabel().click();
            const d = page.getByRole('dialog').filter({hasText: 'Enable JATS XML Download'}).last();
            await d.getByRole('button', {name: 'Confirm', exact: true}).click(); await idle(page); await sleep(800);
            o.ticked = await jats.makePublicBox().isChecked();
            await openPub(s, 'titleAbstract');
            await new PublishScreen(page, cp).publish({backIssueLabel: /Vol\. 3 No\. 2/});
            await idle(page);
            const j = await openJats(s, `${k}-published`);
            o.workflow = {xml: pick(j.xml), version: (j.xml.match(/<article-version[^>]*>[^<]*/g) || []).map((x) => flat(x, 200)), issue: (j.xml.match(/<(volume|issue)\b[^>]*>[^<]*<\/\1>/g) || []), snap: j.snap};
            const ctx = await page.context().browser().newContext();
            const pub = await ctx.newPage();
            await pub.goto(app.url(`/index.php/${cp}/en/article/view/${s.id}`)); await idle(pub).catch(() => {});
            record(`u48i1222-${k}-article`, await screen(pub)); await shot(pub, `u48i1222-${k}-article`);
            o.article = {firstLast: await pub.locator('meta[name="citation_firstpage"], meta[name="citation_lastpage"]').evaluateAll((els) => els.map((e) => `${e.name}=${e.content}`))};
            const link = pub.getByRole('link', {name: /JATS XML/}).first();
            const href = await link.getAttribute('href').catch(() => null);
            if (href) {
                const xml = await (await ctx.request.get(href)).text();
                fs.writeFileSync(outFile(`xml-${k}-download.xml`), xml);
                o.download = pick(xml);
            } else o.download = 'no JATS XML link';
            await ctx.close();
            fact(`published-${k}`, o);
        });

        if (PARTS.includes('number')) await sect('number', async () => {
            const k = `${t}n`; const o = {};
            const L = await app.api.createContext({tag: k, context: {name: `I1222 Number ${k}`, contactName: 'I1222 Contact', contactEmail: `${k}c@mail.test`},
                users: [{username: `${k}mg`, roles: ['manager'], givenName: 'Nell', familyName: 'Number'}, {username: `${k}au`, roles: ['author'], givenName: 'Ana', familyName: 'Author'}]});
            const c2 = L.path || k;
            const r = await app.api.createSubmission({tag: `${k}a`, context: c2, submitter: `${k}au`, title: `I1222 N ${k}`, ...prod});
            const s = {id: r.submissionId, pub: r.publicationId};
            await signIn(page, `${k}mg`, {contextPath: c2}); await idle(page);
            const frame2 = new WorkflowPage(page, c2); const j2 = new JatsPage(page, frame2);
            await page.goto(app.url(`/index.php/${c2}/en/management/settings/workflow#submission/metadata`)); await idle(page); await sleep(1000);
            const tick = page.locator('input[type="checkbox"][name="enableArticleNumber"]:visible').first();
            await tick.waitFor({timeout: T}); await tick.check(); await snap('N-setting');
            const saved = page.waitForResponse((r) => /\/contexts\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
            await page.locator('form').filter({has: tick}).last().getByRole('button', {name: 'Save', exact: true}).click(); o.settingStatus = (await saved).status(); await idle(page);
            const open2 = async (key) => { await page.goto('about:blank'); await frame2.gotoEditorial(s.id, {menuKey: `publication_${s.pub}_${key}`}); await idle(page); await sleep(1000); };
            const xml2 = async (name) => {
                await page.goto('about:blank'); await j2.open(s.id, s.pub); await idle(page); await sleep(600);
                const x = await j2.xmlText(); fs.writeFileSync(outFile(`xml-${name}.xml`), x); await snap(`${name}-jats`); return pick(x);
            };
            await open2('metadata');
            const box = page.locator('input[name="articleNumber"]:visible').first();
            await box.waitFor({timeout: T}); await loc(page, 'Metadata: "Article Number"', box);
            await box.fill('e42');
            const a = pubSaved(); await visibleSave().click(); o.status = (await a).status(); await idle(page); await snap('N-number-saved');
            o.numberOnly = await xml2('N-number');
            await open2('issue');
            const pg = page.locator('input[name="pages"]:visible').first(); await pg.waitFor({timeout: T});
            const none = page.getByRole('radio', {name: "Don't Assign To An Issue", exact: true});
            if (await none.count() && !(await none.first().isChecked())) await none.first().check();
            await pg.fill(`99${EN}120`);
            const b = pubSaved(); await visibleSave().click(); o.pagesStatus = (await b).status(); await idle(page); await snap('N-pages-saved');
            o.numberAndEnDash = await xml2('N-number-endash');
            fact('number', o);
            await signIn(page, U.mg, {contextPath: cp}); await idle(page);
        });

        if (PARTS.includes('rich')) await sect('rich', async () => {
            const o = {};
            await sect('rich-credit', async () => {
                await openPub(S.R, 'contributors');
                const panel = new ContributorsPanel(page);
                const dialog = await panel.openEdit('Author'); await idle(page);
                await panel.fillPerson(dialog, {country: 'Iceland'}).catch((e) => { o.country = flat(e.message, 120); });
                await panel.addCreditRole(dialog, 'Conceptualization', 'Lead');
                await snap('R-contributor-credit');
                await panel.savePanel(dialog);
            });
            await sect('rich-license', async () => {
                await openPub(S.R, 'license');
                await page.locator('input[name="licenseUrl"]:visible').first().fill('https://creativecommons.org/licenses/by/4.0/');
                const r = pubSaved(); await visibleSave().click(); o.license = (await r).status(); await idle(page);
            });
            await sect('rich-funder', async () => {
                await stubRegistrySearch(page);
                await openPub(S.R, 'funding');
                await new FundingScreen(page).addFunder('Kestrel Foundation', {grants: [{grantNumber: 'KF-42'}]});
                await snap('R-funding');
            });
            const j = await openJats(S.R, 'R');
            const x = j.xml;
            o.line = j.line; o.snap = j.snap;
            const cut = (re, m = 400) => (x.match(re) || []).map((y) => flat(y, m));
            o.journal = {title: cut(/<journal-title[^>]*>[^<]*/g), issn: cut(/<issn[^>]*>[^<]*/g)};
            o.section = cut(/<subj-group[\s\S]*?<\/subj-group>/g);
            o.title = cut(/<article-title[^>]*>[^<]*/g).slice(0, 2);
            o.contrib = cut(/<contrib [\s\S]*?<\/contrib>/g, 1200); o.aff = cut(/<aff[\s\S]*?<\/aff>/g);
            o.version = cut(/<article-version[\s\S]*?>/g);
            o.abstract = cut(/<abstract[\s\S]*?<\/abstract>/g, 1500);
            o.keywords = cut(/<kwd-group[\s\S]*?<\/kwd-group>/g); o.permissions = cut(/<permissions[\s\S]*?<\/permissions>/g, 700);
            o.funding = cut(/<funding-group[\s\S]*?<\/funding-group>/g, 700);
            o.issue = cut(/<(volume|issue)\b[^>]*>[^<]*/g);
            o.refs = cut(/<ref [\s\S]*?<\/ref>/g, 900); o.refListLast = x.lastIndexOf('<ref-list') > x.lastIndexOf('</front>');
            o.body = /<body/.test(x);
            // a DOI given by hand: "Edit citation" has a "DOI" box only where the journal looks references up
            await sect('rich-hand-doi', async () => {
                const k = `${t}k`;
                const L = await app.api.createContext({tag: k, context: {name: `I1222 Lookup ${k}`, contactName: 'I1222 Contact', contactEmail: `${k}c@mail.test`}, citationsMetadataLookup: true,
                    users: [{username: `${k}mg`, roles: ['manager'], givenName: 'Lena', familyName: 'Lookup'}, {username: `${k}au`, roles: ['author'], givenName: 'Ana', familyName: 'Author'}]});
                const r = await app.api.createSubmission({tag: `${k}g`, context: L.path || k, submitter: `${k}au`, title: `I1222 G ${k}`, ...prod, citationsRaw: [REFS.hand]});
                const s = {id: r.submissionId, pub: r.publicationId};
                await signIn(page, `${k}mg`, {contextPath: L.path || k}); await idle(page);
                const frame2 = new WorkflowPage(page, L.path || k);
                await frame2.gotoEditorial(s.id, {menuKey: `publication_${s.pub}_citations`}); await idle(page);
                const refs = new ReferencesPage(page, frame2);
                await refs.expectLoaded();
                const p = await refs.edit('Golf, G.');
                await p.field('DOI').fill('10.1234/golf');
                await p.save();
                await snap('G-references');
                await page.goto('about:blank');
                const j2 = new JatsPage(page, frame2);
                await j2.open(s.id, s.pub); await idle(page); await sleep(600);
                const g = await j2.xmlText(); fs.writeFileSync(outFile('xml-G.xml'), g); await snap('G-jats');
                o.handDoi = (g.match(/<ref [\s\S]*?<\/ref>/g) || []).map((y) => flat(y, 900));
                await signIn(page, U.mg, {contextPath: cp}); await idle(page);
            });
            // Rule 1: another page's change shows at the next opening
            await sect('rich-retitle', async () => {
                await openPub(S.R, 'titleAbstract');
                const f = page.locator('iframe[id*="title-control-en"]').first();
                await f.contentFrame().locator('body').click(); await page.keyboard.press('Control+a'); await page.keyboard.type(`I1222 R retitled ${t}`, {delay: 15});
                await sleep(400);
                const r = pubSaved(); await visibleSave().click(); await r; await idle(page);
                o.retitled = (await openJats(S.R, 'R-retitled')).xml.includes(`I1222 R retitled ${t}`);
            });
            fact('rich', o);
        });
        if (RUN === 'r1') note('JATS XML page: "Pages" is typed on Publication Settings (menu key publication_{id}_issue, `input[name="pages"]`), and each opening of publication_{id}_jats generates the XML anew (checks/U48/I1222/i1222.js).');
    } finally {
        fact('end', {failed: facts.failed, serverLog: slog.since(from, {only: `/${cp}/`}).map((l) => flat(l, 300)).slice(0, 20)});
        await signOut(page).catch(() => {});
        await close();
    }
});
