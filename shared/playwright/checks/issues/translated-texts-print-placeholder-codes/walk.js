// The walk of docs/issues/U57-A18-translated-texts-print-placeholder-codes.md, on a dataset fleet (PKP's default test
// dataset). The list of every text of the class is list.js (no browser), the fix is built by correct.js.
//
// MODES (comma separated; default "prepare,steps"):
//   prepare    `admin` installs the app's language below and ticks its "UI"; nothing on OMP
//   steps      the report's Steps, each screen in the language and, as the control, in English
//   neighbour  read only: what the fix must leave alone. The English and the French screens the Steps do not name,
//              and the emails the site has stored: how many, and a fingerprint of those without a wrong code
//   cleanup    `admin` removes the language again
// Run: PROBE_FEATURE=<feature> PROBE_AGENT=<agent> [MODE=…] [PROBE_RUN=…] node bin/probe.js <app|all> <this file>
const crypto = require('crypto');
const {forEachApp, launch, signIn, signOut, screen, shot, record, idle, sql} = require('../../../probe');
const L = require('./lib');

const LANG = {ojs: 'lt', ops: 'de'};
const ID = 12;
const MODE = (process.env.MODE || 'prepare,steps').split(',');
const RUN = process.env.PROBE_RUN || 'main';

forEachApp(async (app) => {
    const lang = LANG[app.name];
    const {page, close} = await launch(app);
    page.setDefaultTimeout(L.T);
    const fact = (k, v) => { record('facts', {[k]: v}, {merge: true}); console.log(`[${app.name} ${RUN} ${k}]`, JSON.stringify(v).slice(0, 2600)); };
    const snap = async (name) => { const s = await screen(page); record(name, s); await shot(page, name).catch(() => {}); return s; };
    const part = async (name, fn) => {
        try { fact(name, await fn()); } catch (e) { fact(`${name}.FAILED`, String(e.stack || e).slice(0, 700)); await snap(`failed-${name}`).catch(() => {}); process.exitCode = 1; }
    };
    const reviewer = {name: 'Aisla McCrae', email: 'amccrae@mailinator.com'};
    const letterOf = (text) => ({codes: L.codesIn(text), text: L.flat(text, 2500)});

    try {
        if (MODE.includes('prepare') && lang) await part('prepare', async () => {
            await signIn(page, 'admin');
            const site = await L.installLocale(page, lang);
            const ui = await L.tickUi(page, app, lang);
            await signOut(page);
            return {lang, site, ui};
        });

        if (MODE.includes('steps')) {
            await part('step1-notice', async () => {
                await signIn(page, 'rvaca');
                const out = {};
                for (const l of ['fr_CA', 'en']) {
                    const r = await L.saveWrongContact(page, app, l);
                    const s = await snap(`step1-contact-${l}`);
                    out[l] = {...r, notices: s.notices};
                }
                await L.go(page, L.url(app, 'en', 'dashboard/editorial'));
                return out;
            });
            if (app.name === 'ojs') await part('step2-letter', async () => {
                await signIn(page, 'dbarnes');
                const en = await L.openReviewerLetter(page, app, 'en', ID, reviewer.name);
                await snap('step2-letter-en');
                const {form, letter} = await L.openReviewerLetter(page, app, lang, ID, reviewer.name);
                await form.locator('.tox-tinymce, textarea').first().scrollIntoViewIfNeeded().catch(() => {});
                await snap(`step2-letter-${lang}`);
                const mail = await L.sendLetter(page, app, lang, form, reviewer.email);
                return {en: letterOf(en.letter), [lang]: letterOf(letter), mail: {subject: mail.subject, ...letterOf(mail.text)}};
            });
            if (app.name === 'omp') await part('step2-log', async () => {
                await signIn(page, 'dbarnes');
                const out = {};
                for (const l of ['fr_CA', 'en']) { out[l] = await L.readActivityLog(page, app, l, ID); await snap(`step2-log-${l}`); }
                return out;
            });
            if (app.name === 'ops') await part('step2-dates', async () => {
                await signOut(page);
                const out = {};
                for (const l of [lang, 'en']) {
                    const status = await L.go(page, L.url(app, l));
                    await snap(`step2-home-${l}`);
                    const lines = (await page.locator('.obj_article_summary, .pkp_structure_main').first().innerText()).split('\n').map((x) => x.trim()).filter((x) => /\{|\d{4}-\d\d-\d\d/.test(x));
                    out[l] = {status, lines: lines.slice(0, 4)};
                }
                return out;
            });
        }

        if (MODE.includes('neighbour')) await part('neighbour', async () => {
            const out = {};
            await signIn(page, 'dbarnes');
            for (const l of ['en', 'fr_CA']) {
                if (app.name !== 'ops') { const r = await L.openReviewerLetter(page, app, l, ID, 'Adela Gallego'); out[`letter-${l}`] = letterOf(r.letter); await snap(`nb-letter-${l}`); }
                out[`log-${l}`] = (await L.readActivityLog(page, app, l, ID)).filter((x) => !/accept/i.test(x)).slice(0, 6);
                await L.go(page, L.url(app, l, 'about/submissions'));
                out[`about-${l}`] = L.flat((await snap(`nb-about-${l}`)).text.main, 600);
            }
            const rows = sql(app, "select email_key || '|' || locale || '|' || md5(coalesce(subject,'') || coalesce(body,'')) from email_templates_default_data order by 1");
            const lines = String(rows).split('\n').map((x) => x.trim()).filter(Boolean);
            out.stored = {total: lines.length, md5: crypto.createHash('md5').update(lines.join('\n')).digest('hex')};
            record('stored', {lines});
            return out;
        });

        if (MODE.includes('cleanup') && lang) await part('cleanup', async () => {
            await signIn(page, 'admin');
            const removed = await L.removeLocale(page, lang);
            return {removed, installed: sql(app, 'select installed_locales from site')};
        });
    } finally {
        await idle(page).catch(() => {});
        await close();
    }
});
