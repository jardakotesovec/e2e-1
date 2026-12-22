// U57 claim check, chunk I1222 (incidentals row 2026-12-22): a translated text that renames or breaks the
// "{$name}" it carries. What a reader, an author, an editor and an email's recipient see, English beside it.
// docs/specs/U57-languages-and-locales.md A18 (Montenegrin "{$stavka}") and Rule 21a; the list of every such
// text is checks/issues/translated-texts-print-placeholder-codes/list.js [main|stable-3_5_0] (no browser).
//
// PHASES (comma separated; default "seed,walk"):
//   install  ONCE before the runs: `admin` installs the app's LANGS below in one "Install Locale" Save
//   seed     one scratch context (tag i57…) with its languages under "UI" and "Forms", its people and submissions
//   walk     the screens below; needs the seed of the same PROBE_RUN (state: i1222-state-<run>-<app>.json)
//   cleanup  ONCE after the runs: `admin` removes the LANGS again
// PART=<names> narrows the walk to some of its sections (settings, masthead, wizard, reviewRequest, volumeEditor,
// volume, activityLog, cancelReviewer, dates, inactiveSection, revertDecline, a18).
// Screens (each in the language and in English):
//   all  Settings › Journal/Press/Server › "Contact" with two bad addresses, "Save", as the manager, French
//        (Canada): the page notice (form.errors); the site's language list in Montenegrin (A18)
//   ojs  lt: the submission wizard's "Submitting to…" line (author); "Add Reviewer"'s letter, sent, and the email
//        nl: "Editorial Masthead"'s peer-reviewer sentence (visitor)
//   omp  mk: an Edited Volume's page and "Editorial Masthead" (visitor); "Cancel Reviewer"'s letter, sent, and the
//        email. fr_CA: the Activity Log's "accepted" line
//   ops  de: the preprint list's dates (visitor), the "Section" list with an inactive section (manager)
//        pt_BR: "Revert Decline"'s letter, sent, and the email
//
// Run (main, slot fleet). The site's languages change, so ONE exclusive command per app:
//   bin/app-lock.sh exclusive ojs -- bash -c 'export PROBE_FEATURE=U57 PROBE_AGENT=ccI1222;
//     S=shared/playwright/checks/U57/I1222/i1222.js; PHASES=install node bin/probe.js ojs $S;
//     PROBE_RUN=r1 node bin/probe.js ojs $S; PROBE_RUN=r2 node bin/probe.js ojs $S; PHASES=cleanup node bin/probe.js ojs $S'
// (the same with omp and ops). Output: .reports/U57/ccI1222/ (facts-<run>-<app>.json, one snapshot per screen).
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, sql, serverLog} = require('../../../probe');
const {readPo} = require('./placeholders');

const LANGS = {ojs: ['cnr', 'lt', 'nl'], omp: ['cnr', 'mk'], ops: ['cnr', 'de', 'pt_BR']};
const T = 30_000;
const SITE_CHANGE = 480_000;
const RUN = process.env.PROBE_RUN || 'r0';
const PHASES = (process.env.PHASES || 'seed,walk').split(',');
const on = (p) => PHASES.includes(p);
const PART = process.env.PART ? process.env.PART.split(',') : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const strip = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const langs = LANGS[app.name];
    const sf = outFile('i1222-state.json');
    const S = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
    const fact = (k, v) => { record('facts', {[k]: v}, {merge: true}); console.log(`[i1222 ${app.name} ${RUN} ${k}]`, flat(JSON.stringify(v), 2500)); };
    const installed = () => sql(app, 'select installed_locales from site');

    /** The app's own text for a key in a language, for a button's name. */
    const po = {};
    function label(l, key) {
        if (!po[l]) {
            po[l] = {};
            for (const d of [`lib/pkp/locale/${l}`, `locale/${l}`]) {
                const dir = path.join(app.root, d);
                for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.po')) : []) {
                    for (const [k, v] of Object.entries(readPo(path.join(dir, f)))) if (v.strs[0]) po[l][k] = v.strs[0];
                }
            }
        }
        return po[l][key];
    }

    // ------------------------------------------------------------------ seed
    if (on('seed') && !S.path) {
        const t = tag('i57');
        const all = ['en', 'fr_CA', ...langs];
        const u = (k, roles, givenName, familyName) => ({username: `${t}${k}`, roles, givenName, familyName, email: `${t}${k}@mail.test`});
        const spec = {tag: t, context: {name: Object.fromEntries(all.map((l) => [l, `Tidewater ${t}`])), acronym: {en: 'TID'}, contactName: 'Tide Contact', contactEmail: `${t}@mail.test`, country: 'CA',
            supportedLocales: all, supportedFormLocales: all, supportedSubmissionLocales: ['en', 'fr_CA']},
        users: [u('mg', ['manager'], 'Mira', 'Manager'), u('ed', ['editor'].filter(() => !isOPS).concat(isOPS ? ['sectionEditor'] : []), 'Edda', 'Editor'), u('au', ['author'], 'Ari', 'Author'),
            ...(isOPS ? [] : [u('ra', ['externalReviewer'], 'Rana', 'Accepted'), u('rb', ['externalReviewer'], 'Rolf', 'Accepted'), u('rc', ['externalReviewer'], 'Rhea', 'Spare'), u('rd', ['externalReviewer'], 'Remy', 'Spare'), u('re', ['externalReviewer'], 'Ruth', 'Completed')])],
        mailingAddress: '1 Tide Street', supportName: 'Tide Support', supportEmail: `${t}sup@mail.test`,
        ...(isOPS ? {} : {enableEnrollmentMastheadReviewers: true})};
        if (isOJS) spec.sections = [{title: 'Articles', abbrev: 'ART'}, {title: 'Reviews', abbrev: 'REV'}];
        if (isOPS) spec.sections = [{title: 'Preprints', abbrev: 'PRE'}, {title: 'Old Notes', abbrev: 'OLD', isInactive: true}];
        const c = await app.api.createContext(spec);
        S.path = c.path || t; S.t = t;
        const sub = async (k, title, extra) => { const r = await app.api.createSubmission({tag: `${t}${k}`, context: S.path, submitter: `${t}au`, title, ...extra}); S[k] = {id: r.submissionId, pub: r.publicationId, title}; };
        const lastYear = `${new Date().getFullYear() - 1}-06-15`;
        const round = [{reviewers: [{username: `${t}ra`, status: 'accepted'}, {username: `${t}rb`, status: 'accepted'}, {username: `${t}re`, status: 'completed', dateCompleted: lastYear}]}];
        if (!isOPS) await sub('rev', 'Tides in review', {decisions: ['sendExternalReview'], reviewRounds: round});
        if (isOJS) await sub('draft', 'Tides in draft', {submitted: false});
        if (isOMP) await sub('vol', 'Tides collected', {workType: 'editedVolume', published: true, contributors: [{givenName: 'Lee', familyName: 'Volume', email: `${t}lee@mail.test`}]});
        if (isOPS) {
            await sub('posted', 'Tides posted', {published: true});
            await sub('declA', 'Tides declined A', {decisions: ['decline']});
            await sub('declB', 'Tides declined B', {decisions: ['decline']});
        }
        fs.writeFileSync(sf, JSON.stringify(S, null, 1));
        fact('seed', S);
    }
    if (on('walk') && !S.path) throw new Error('no seed');

    // ------------------------------------------------------------------ browser and helpers
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    /** Every code still on the page: its text, its form boxes, its rich-text editors. */
    const codes = () => page.evaluate(() => {
        const find = (s) => (String(s || '').match(/[^\s{]{0,24}\s?\{\s*\$[^\n<]{0,60}|[^\s{]{0,24}\$[A-Za-z]+\}/g) || []);
        const vals = [...document.querySelectorAll('input:not([type=hidden]), textarea')].filter((e) => e.getClientRects().length).flatMap((e) => find(e.value));
        const mce = window.tinymce ? (window.tinymce.get() || []).flatMap((e) => { try { return find(e.getContent({format: 'text'})); } catch (x) { return []; } }) : [];
        return {text: find(document.body.innerText).slice(0, 20), boxes: vals, editors: mce};
    }).catch((e) => ({err: String(e.message).slice(0, 120)}));
    async function snap(name, extra = {}) {
        const s = await screen(page);
        const c = await codes();
        record(name, {...s, codes: c, ...extra});
        await shot(page, name).catch(() => {});
        return {s, c};
    }
    const crashes = {};
    async function sect(name, fn) {
        if (PART && !on('install') && !on('cleanup') && !PART.includes(name)) return;
        const log = serverLog(app), from = log.mark();
        try { await fn(); } catch (e) {
            fact(`${name}.FAILED`, String(e.stack || e).split('\n').slice(0, 5).join(' | ').slice(0, 900));
            await snap(`zz-failed-${name}`).catch(() => {});
        }
        const errs = S.path ? log.since(from, {only: `/${S.path}/`}) : [];
        if (errs.length) crashes[name] = errs.slice(0, 6).map((x) => flat(x, 300));
    }
    const as = async (k) => { await signIn(page, k === 'admin' ? 'admin' : `${S.t}${k}`, k === 'admin' ? {} : {contextPath: S.path}); await idle(page); };
    const go = async (url) => { const r = await page.goto(app.url(url)); await idle(page); return r && r.status(); };
    const line = (text, re) => (String(text || '').split('\n').map((x) => x.trim()).filter((x) => re.test(x)));
    /** One public or editorial page in a language: its codes and the lines that match. */
    async function read(name, url, re) {
        const status = await go(url);
        const {s, c} = await snap(name);
        return {url, status, codes: c, lines: line(s.text.main || '', re).slice(0, 8)};
    }
    async function openWorkflow(l, id, menu) {
        await go(`/index.php/${S.path}/${l}/dashboard/editorial?workflowSubmissionId=${id}${menu ? `&workflowMenuKey=${menu}` : ''}`);
        await page.locator('[role="dialog"]:visible').first().waitFor();
        await idle(page); await sleep(500);
    }
    const editorText = (scope) => page.evaluate((sel) => (window.tinymce ? window.tinymce.get() || [] : []).filter((e) => !sel || document.querySelector(sel)?.contains(e.getElement())).map((e) => e.getContent({format: 'text'})), scope);
    const waitLetter = (scope) => page.waitForFunction((sel) => (window.tinymce ? window.tinymce.get() || [] : []).some((e) => e.initialized && (!sel || document.querySelector(sel)?.contains(e.getElement())) && e.getContent({format: 'text'}).trim().length > 40), scope, {timeout: T});
    async function mailTo(k, since) {
        const found = await app.mail.find({to: `${S.t}${k}@mail.test`, since, timeoutMs: 30_000});
        const m = await app.mail.fullMessage(found.ID);
        const text = String(m.HTML || m.Text || '').replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '');
        return {subject: m.Subject, text: flat(text, 2500), html: String(m.HTML || '').slice(0, 4000), codes: (`${m.Subject}\n${text}`.match(/\{\s*\$[^\n]{0,60}/g) || [])};
    }

    async function landSite(l) {
        await go(`/index.php/index/${l}/admin/settings`);
        await page.locator('#setup-button').first().click().catch(() => {});
        await page.locator('#languages-button').filter({visible: true}).first().click().catch(() => {});
        await page.locator('#languageGridContainer tr.gridRow').first().waitFor();
        await idle(page); await sleep(400);
    }
    const siteRows = () => page.locator('#languageGridContainer tbody tr.gridRow').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim()).join(' · ')));

    try {
        // ============================================================ install (once)
        if (on('install')) await sect('install', async () => {
            const before = installed();
            await as('admin');
            await landSite('en');
            const want = langs.filter((l) => !before.includes(`"${l}"`));
            if (want.length) {
                await page.locator('#languageGridContainer .header a').filter({hasText: 'Install Locale'}).first().click();
                const f = page.locator('form#installLanguageForm').first();
                await f.waitFor(); await idle(page);
                for (const l of want) await f.locator(`input[type=checkbox][value="${l}"]`).first().check();
                const w = page.waitForResponse((x) => /save-install-locale|saveInstallLocale/.test(x.url()), {timeout: SITE_CHANGE});
                await f.getByRole('button', {name: 'Save', exact: true}).first().click();
                await w; await idle(page);
            }
            await landSite('en');
            await snap('in-01-site-list-en');
            fact('install', {before, after: installed(), rows: await siteRows()});
        });

        // ============================================================ walk
        if (on('walk')) {
            const P = `/index.php/${S.path}`;

            // All apps: a settings form refused, in French (Canada) and in English.
            await sect('settings', async () => {
                await as('mg');
                const out = {};
                for (const l of ['en', 'fr_CA']) {
                    await go(`${P}/${l}/management/settings/context`);
                    await page.locator('#contact-button').first().click();
                    for (const f of ['contactEmail', 'supportEmail']) {
                        const box = page.locator(`[id="contact-${f}-control"]`).first();
                        await box.waitFor();
                        await box.fill('tide-at-nowhere');
                    }
                    const save = page.locator('#contact form').getByRole('button', {name: label(l, 'common.save'), exact: true});
                    await loc(page, `Settings › Journal › Contact, Save (${l})`, save);
                    const w = page.waitForResponse((r) => /\/contexts\/\d+/.test(r.url()) && r.request().method() !== 'GET');
                    await save.click();
                    const r = await w;
                    await idle(page); await sleep(600);
                    const {s, c} = await snap(`settings-${l}`);
                    out[l] = {status: r.status(), notices: s.notices, codes: c, fieldErrors: (await page.locator('#contact .pkpFieldError').allInnerTexts()).map((x) => flat(x, 200)), title: s.title};
                }
                fact('settings', out);
                await go(`${P}/en/management/settings/website`);
            });

            if (isOJS) {
                await sect('masthead', async () => {
                    await signOut(page);
                    const o = {};
                    for (const l of ['en', 'nl']) o[l] = await read(`masthead-${l}`, `${P}/${l}/about/editorialMasthead`, /20\d\d|\{/);
                    fact('masthead', o);
                });
                await sect('wizard', async () => {
                    await as('au');
                    const o = {};
                    for (const l of ['en', 'lt']) o[l] = await read(`wizard-${l}`, `${P}/${l}/submission?id=${S.draft.id}`, /Articles|English|anglų|\{/);
                    fact('wizard', o);
                });
                await sect('reviewRequest', async () => {
                    await as('ed');
                    const o = {};
                    for (const [l, k, who] of [['en', 'rc', 'Rhea Spare'], ['lt', 'rd', 'Remy Spare']]) {
                        const since = new Date();
                        await openWorkflow(l, S.rev.id);
                        await page.locator('[data-cy="reviewer-manager"]').getByRole('button', {name: label(l, 'editor.submission.addReviewer'), exact: true}).click();
                        const win = page.getByRole('dialog').filter({has: page.locator('.listPanel--selectReviewer')});
                        const item = win.locator('.listPanel--selectReviewer .listPanel__item').filter({hasText: who});
                        await item.waitFor();
                        await page.waitForFunction(() => { const t = document.querySelector('#reviewerFormFooter textarea[name="personalMessage"]'); const e = t && window.tinymce && window.tinymce.get(t.id); return !!(e && e.initialized); });
                        await item.getByRole('button').filter({hasText: who}).first().click();
                        await page.locator('#regularReviewerForm').waitFor();
                        await waitLetter('#regularReviewerForm'); await idle(page); await sleep(600);
                        const {c} = await snap(`addreviewer-${l}`);
                        const letter = (await editorText('#regularReviewerForm')).join('\n');
                        await page.locator('#regularReviewerForm').getByRole('button', {name: label(l, 'editor.submission.addReviewer'), exact: true}).click();
                        await page.locator('#regularReviewerForm').waitFor({state: 'hidden'});
                        await idle(page);
                        await snap(`addreviewer-${l}-sent`);
                        o[l] = {codes: c, letter: flat(letter, 2500), mail: await mailTo(k, since)};
                    }
                    fact('reviewRequest', o);
                });
            }

            if (isOMP) {
                await sect('volumeEditor', async () => {
                    await as('ed');
                    const {ContributorsScreen} = require(path.join(__dirname, '../../../../../apps/omp/playwright/pages/ContributorPages.js'));
                    if (S.volumeEditor) return;
                    await openWorkflow('en', S.vol.id, `publication_${S.vol.pub}_contributors`);
                    const cs = new ContributorsScreen(page);
                    await page.locator('.contributorsListPanel').first().waitFor(); await idle(page);
                    const dlg = await cs.openRowEdit('Lee Volume');
                    await idle(page); await sleep(400);
                    await dlg.getByRole('checkbox', {name: /Volume editor/i}).first().check();
                    await snap('volume-editor-ticked');
                    await cs.savePanel(dlg);
                    S.volumeEditor = true; fs.writeFileSync(sf, JSON.stringify(S, null, 1));
                });
                await sect('volume', async () => {
                    await signOut(page);
                    const o = {};
                    for (const l of ['en', 'mk']) {
                        o[l] = {book: await read(`volume-${l}`, `${P}/${l}/catalog/book/${S.vol.id}`, /Lee Volume|\(ed\)|\{/),
                            catalog: await read(`catalog-${l}`, `${P}/${l}/catalog`, /Lee Volume|Ari Author|\(ed\)|\{/),
                            masthead: await read(`masthead-${l}`, `${P}/${l}/about/editorialMasthead`, /20\d\d|Edda|\{/)};
                    }
                    fact('volume', o);
                });
                await sect('activityLog', async () => {
                    await as('ed');
                    const o = {};
                    for (const l of ['en', 'fr_CA']) {
                        await openWorkflow(l, S.rev.id);
                        await page.getByRole('button', {name: label(l, 'editor.activityLog'), exact: true}).click();
                        await page.locator('.pkp_controllers_grid tr.gridRow, #eventLogGrid tr.gridRow').first().waitFor(); await idle(page); await sleep(500);
                        const {c} = await snap(`activitylog-${l}`);
                        o[l] = {codes: c, lines: (await page.locator('tr.gridRow').allInnerTexts()).map((x) => flat(x, 260)).filter((x) => /Rana|Rolf|\{/.test(x)).slice(0, 8)};
                    }
                    fact('activityLog', o);
                });
                await sect('cancelReviewer', async () => {
                    await as('ed');
                    const o = {};
                    for (const [l, k, who] of [['en', 'ra', 'Rana Accepted'], ['mk', 'rb', 'Rolf Accepted']]) {
                        const since = new Date();
                        await openWorkflow(l, S.rev.id);
                        const row = page.locator('[data-cy="reviewer-manager"]').getByRole('row').filter({hasText: who});
                        await row.getByRole('button').last().click();
                        await page.getByRole('menuitem', {name: label(l, 'editor.review.cancelReviewer'), exact: true}).click();
                        const form = page.locator('form#cancelReviewForm'); await form.waitFor();
                        await waitLetter('form#cancelReviewForm'); await idle(page); await sleep(500);
                        const {c} = await snap(`cancelreviewer-${l}`);
                        const letter = (await editorText('form#cancelReviewForm')).join('\n');
                        await form.locator('button[type=submit], button.submitFormButton').first().click();
                        await form.waitFor({state: 'hidden'}); await idle(page);
                        o[l] = {codes: c, letter: flat(letter, 2500), mail: await mailTo(k, since)};
                    }
                    fact('cancelReviewer', o);
                });
            }

            if (isOPS) {
                await sect('dates', async () => {
                    await signOut(page);
                    const o = {};
                    for (const l of ['en', 'de']) {
                        o[l] = {home: await read(`home-${l}`, `${P}/${l}`, /Downloads|20\d\d|\{/), list: await read(`preprints-${l}`, `${P}/${l}/preprints`, /Downloads|20\d\d|\{/),
                            page: await read(`preprint-${l}`, `${P}/${l}/preprint/view/${S.posted.id}`, /20\d\d|\{/)};
                    }
                    fact('dates', o);
                });
                await sect('inactiveSection', async () => {
                    await as('mg');
                    const o = {};
                    for (const l of ['en', 'de']) {
                        await openWorkflow(l, S.posted.id, `publication_${S.posted.pub}_preprintEntry`);
                        await page.locator('select[name="sectionId"]').first().waitFor();
                        const {c} = await snap(`section-${l}`);
                        o[l] = {codes: c, options: await page.locator('select[name="sectionId"]').first().locator('option').allInnerTexts()};
                    }
                    fact('inactiveSection', o);
                });
                await sect('revertDecline', async () => {
                    await as('mg');
                    const o = {};
                    for (const [l, k] of [['en', 'declA'], ['pt_BR', 'declB']]) {
                        const since = new Date();
                        await openWorkflow(l, S[k].id, 'workflow_5');
                        const btn = page.getByRole('button', {name: label(l, 'editor.submission.decision.revertDecline'), exact: true});
                        await loc(page, `Revert Decline (${l})`, btn);
                        await btn.click();
                        await page.waitForURL(/decision\/record/);
                        await page.locator('.composer__loadingTemplateMask').waitFor({state: 'hidden'}).catch(() => {});
                        await waitLetter(null); await idle(page); await sleep(500);
                        const {c} = await snap(`revertdecline-${l}`);
                        const letter = (await editorText(null)).join('\n');
                        const rec = page.getByRole('button', {name: label(l, 'editor.decision.recordDecision'), exact: true});
                        await loc(page, `Record Decision (${l})`, rec);
                        await rec.click();
                        await idle(page); await sleep(1000);
                        await snap(`revertdecline-${l}-recorded`);
                        o[l] = {codes: c, letter: flat(letter, 2500), mail: await mailTo('au', since)};
                    }
                    fact('revertDecline', o);
                });
            }

            // A18: the site's language list in Montenegrin and in English.
            await sect('a18', async () => {
                await as('admin');
                const o = {};
                for (const l of ['en', 'cnr']) { await landSite(l); await snap(`site-languages-${l}`); o[l] = await siteRows(); }
                fact('a18', o);
            });
            fact('serverErrors', crashes);
        }

        // ============================================================ cleanup (once)
        if (on('cleanup')) await sect('cleanup', async () => {
            await as('admin');
            for (const l of langs) {
                await landSite('en');
                const row = page.locator(`#languageGridContainer tr.gridRow[id$="-row-${l}"]`).first();
                if (!(await row.count())) continue;
                await row.locator('a.show_extras').first().click();
                await sleep(400);
                await page.locator(`#languageGridContainer tr[id$="-row-${l}-control-row"] a`).filter({hasText: /^\s*Remove\s*$/}).first().click();
                const d = page.locator('[role=dialog]:visible').last();
                await d.waitFor();
                const w = page.waitForResponse((x) => x.request().method() === 'POST' && /admin-language-grid\//.test(x.url()), {timeout: SITE_CHANGE});
                await d.getByRole('button', {name: 'OK', exact: true}).first().click();
                await w; await idle(page); await sleep(800);
            }
            await landSite('en');
            await snap('cl-01-site-list-en');
            fact('cleanup', {after: installed(), rows: await siteRows()});
        });
    } finally {
        await close();
    }
});
