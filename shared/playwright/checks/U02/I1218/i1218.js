// U02 "Registration & account validation": claim check, chunk I1218 (2026-12-18).
// Incidentals row: on a journal's own Register page, "Register" pressed with the privacy consent box
// unticked lists "You must agree to the terms of the privacy statement." as a link to `#privacyConsent`,
// but the box carries no id, so the link goes nowhere; the site-level page's consent links
// (`privacyConsent[0]`, `privacyConsent[N]`) are the control. Spec lines owned: Rule 5, the Fields row of
// the journal-level consent box, the site-level consent rows, footnote d.
//
//   PROBE_FEATURE=U02 PROBE_NOTES_FEATURE=U02 PROBE_AGENT=cci1218i PROBE_RUN=r1 \
//     bin/app-lock.sh shared <app> -- node bin/probe.js <app> shared/playwright/checks/U02/I1218/i1218.js
//   PART=site0 PROBE_FEATURE=U02 PROBE_NOTES_FEATURE=U02 PROBE_AGENT=cci1218i PROBE_RUN=r1 \
//     bin/app-lock.sh exclusive <app> -- node bin/probe.js <app> shared/playwright/checks/U02/I1218/i1218.js
// (r1, r2 on main; the campaign fleet of the slot, `npm run fleet-prep -- --feature U02`). Helpers come
// from the U02 SW2 sweep's `../SW2/lib.js` (fill, press, errorsOf, block, roleBox, snap, W); nothing
// else is read or written between scripts.
//
// Each run seeds three scratch contexts `<tag>`, `<tag>b`, `<tag>e` (tag u02i1218…, the installer's default
// Privacy Statement; `<tag>e`'s manager `<tag>emg` empties it on Settings › Website › Setup › "Privacy
// Statement") and registers throwaway visitors `<tag>…`; `publicknowledge` and the roster are only read.
// PART (comma list; default journal,site):
//   journal  signed out on `<tag>`'s own Register page: (A) at 1280×900, 1280×720 and a phone's 390×844, the form
//            filled validly with the consent box unticked, "Register" pressed: the refusal list, where
//            the page sits, then the list's "You must agree to the terms of the privacy statement." link
//            clicked, Tab, then the same link focused and Enter, Tab: scroll, hash, :target, focus each
//            time (at 1280×900 first the label's "privacy statement" link, pressed: the new tab);
//            (B) a press with four refusals (a taken username, a taken email, passwords that differ, the
//            box unticked): every link of the list followed the same way; (C) the box ticked: the
//            account and its user_settings rows (read-only query); (E) `<tag>e`'s Register page (no box),
//            its about/privacy, a registration with nothing ticked
//   site     the site-level Register page, signed out: the consent lines on load; (S1) `<tag>`'s Reader
//            ticked, its line left unticked: the refusal's link followed (the per-context control);
//            (S2) `<tag>` and `<tag>b` ticked, both lines unticked: the refusal lines and their links;
//            (S3) nothing ticked; (S4) `<tag>e`'s Reader ticked: both register, user_settings read
//   site0    (site-wide: run under `app-lock.sh exclusive`) admin types a site Privacy Statement under
//            Administration › Site Settings › Site Setup › Information; the site-level page pressed with
//            the site box unticked: the refusal's link followed; the statement emptied again
// Nothing is asserted: screens go to screen() records, facts to `facts-<part>-<app>`.
const {forEachApp, launch, signIn, shot, record, loc, note, idle, tag, sql} = require('../../../probe');
const L = require('../SW2/lib.js');

const {flat, rel, sleep, W, T} = L;
const PARTS = (process.env.PART || 'journal,site').split(',');

/** Where the page sits and what has focus, as data. */
async function where(page, field = null) {
    return page.evaluate((field) => {
        const flat = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const desc = (el) => {
            if (!el || el === document.body) return el ? 'body' : null;
            const tag = el.tagName.toLowerCase();
            const label = el.closest('label') ? flat(el.closest('label').innerText).slice(0, 60) : flat(el.innerText || '').slice(0, 60);
            return `${tag}${el.id ? '#' + el.id : ''}${el.name ? `[name=${el.name}]` : ''}${el.getAttribute('href') ? `[href=${el.getAttribute('href')}]` : ''} "${label}"`;
        };
        const out = {scrollY: Math.round(window.scrollY), innerHeight: window.innerHeight, docHeight: document.documentElement.scrollHeight, hash: location.hash, target: desc(document.querySelector(':target')), focus: desc(document.activeElement)};
        const list = document.querySelector('#formErrors');
        if (list) out.errorListDocY = Math.round(list.getBoundingClientRect().top + window.scrollY);
        if (field) {
            const byId = document.getElementById(field);
            const byName = document.querySelector(`[name="${CSS.escape(field)}"]`);
            const el = byId || byName;
            out.field = {
                name: field,
                elementWithId: !!byId,
                elementWithName: byName ? desc(byName) : null,
                nameElementId: byName ? byName.id || null : null,
                docY: el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null,
                viewportTop: el ? Math.round(el.getBoundingClientRect().top) : null,
                left: el ? Math.round(el.getBoundingClientRect().left) : null,
                inViewport: el ? (() => {
                    const r = el.getBoundingClientRect();
                    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
                })() : null,
            };
        }
        return out;
    }, field);
}

/**
 * Follow one link of the refusal list: clicked; then (from the list again) focused and Enter; then Tab.
 * `message` is the link's whole text; the link is pressed by its own role and name.
 */
async function follow(page, message, label) {
    const out = {message};
    const link = page.locator('#formErrors').getByRole('link', {name: message, exact: true});
    out.count = await link.count();
    if (!out.count) return out;
    out.href = await link.getAttribute('href');
    const field = (out.href || '').replace(/^#/, '');
    // back to the list, as the page put it on load
    await page.evaluate(() => {
        location.hash = 'formErrors';
    });
    await sleep(300);
    out.before = await where(page, field);
    await link.click();
    await sleep(500);
    out.clicked = await where(page, field);
    await shot(page, `${label}-clicked`, {viewport: true});
    await page.keyboard.press('Tab');
    await sleep(200);
    out.clickedThenTab = await where(page, field);
    // keyboard: back to the list, focus the link, Enter, then Tab
    await page.evaluate(() => {
        location.hash = 'formErrors';
    });
    await sleep(300);
    await link.focus();
    out.focusedBefore = await where(page, field);
    await page.keyboard.press('Enter');
    await sleep(500);
    out.enter = await where(page, field);
    await page.keyboard.press('Tab');
    await sleep(200);
    out.enterThenTab = await where(page, field);
    return out;
}

forEachApp(async (app) => {
    const w = W[app.name];
    const t = tag('u02i1218');
    const sfx = t.slice(-6);
    const u = (p) => app.url(`/index.php/${p}`);
    const ctx = {path: t, name: `I1218 ${sfx}`};
    const person = (s) => ({username: `${t}${s}`, email: `${t}${s}@mail.test`, password: `Pw9${sfx}${s}x`, given: 'Ida', family: `C${s}${sfx}`});
    const errors = [];
    const step = async (f, name, fn) => {
        try {
            await fn();
        } catch (error) {
            errors.push({step: name, error: String(error.message || error).split('\n').slice(0, 3).join(' | ')});
            console.error(`[i1218] ${app.name} ${name} FAILED: ${String(error.message || error).split('\n')[0]}`);
        }
        void f;
    };
    const visitor = async (fn) => {
        const b = await launch(app);
        try {
            return await fn(b.page);
        } finally {
            await b.close();
        }
    };

    const ctxB = {path: `${t}b`, name: `I1218 B ${sfx}`};
    const ctxE = {path: `${t}e`, name: `I1218 E ${sfx}`};
    if (PARTS.some((p) => ['journal', 'site'].includes(p))) {
        for (const c of [ctx, ctxB, ctxE]) {
            const made = await app.api.createContext({tag: c.path, context: {name: c.name, acronym: 'I12', country: 'CA'}, users: [{username: `${c.path}mg`, roles: ['manager']}]});
            c.id = made.contextId;
        }
        // ctxE: its manager empties the Privacy Statement on Settings › Website › Setup › "Privacy Statement"
        const m = await launch(app);
        try {
            await signIn(m.page, `${ctxE.path}mg`, {contextPath: ctxE.path});
            const {SettingsPages} = require('../../../pages/ContextIdentityPages.js');
            const settings = new SettingsPages(m.page, ctxE.path, {locale: 'en'});
            const form = await settings.openWebsiteSetupTab('privacy');
            ctxE.before = flat(await form.richContent('privacy-privacyStatement-control-en'), 120);
            await form.typeRich('privacy-privacyStatement-control-en', '');
            const r = await form.pressSave();
            await form.savedStatus.waitFor({timeout: T}).catch(() => {});
            ctxE.save = {status: r.status(), saved: await form.savedStatus.isVisible().catch(() => false)};
            await L.snap(m.page, 'e-00-privacy-emptied');
        } finally {
            await m.close();
        }
    }
    const linksOf = (page) => page.locator('#formErrors li a').evaluateAll((as) => as.map((a) => ({text: (a.innerText || '').replace(/\s+/g, ' ').trim(), href: a.getAttribute('href')})));
    const userSettings = (username) => {
        try {
            return sql(app, `select us.setting_name, left(us.setting_value, 40) from user_settings us join users u on u.user_id = us.user_id where u.username = '${username}' order by 1`).split('\n').filter(Boolean);
        } catch (e) {
            return [`error: ${flat(e.message, 200)}`];
        }
    };

    // ============================================================================================
    if (PARTS.includes('journal')) {
        const f = {app: app.name, contexts: [ctx, ctxB, ctxE]};
        // (A) the consent box alone left unticked, at two window sizes: the kit's 1280×900 and a phone's 390×844
        for (const [vname, vp] of [['desktop', {width: 1280, height: 900}], ['laptop', {width: 1280, height: 720}], ['phone', {width: 390, height: 844}]]) {
            await step(f, `journal.A.${vname}`, async () => {
                await visitor(async (page) => {
                    await page.setViewportSize(vp);
                    await page.goto(u(`${ctx.path}/user/register`));
                    await idle(page);
                    const s0 = await L.snap(page, `j-01-register-${vname}`);
                    if (vname === 'desktop') await shot(page, 'j-01-register');
                    const A = {viewport: vp, url: rel(s0.url)};
                    A.consentBox = await page.locator('form#register input[name="privacyConsent"]').evaluate((el) => {
                        const lab = el.closest('label');
                        const a = lab ? lab.querySelector('a') : null;
                        return {id: el.id || null, checked: el.checked, required: el.required, label: lab ? lab.innerText.replace(/\s+/g, ' ').trim() : null, link: a ? {text: a.innerText.trim(), href: a.getAttribute('href'), target: a.getAttribute('target')} : null};
                    }).catch((e) => `none: ${flat(e.message, 100)}`);
                    A.onLoad = await where(page, 'privacyConsent');
                    if (vname === 'desktop') {
                        await loc(page, 'journal-level Register: the consent box', page.locator('form#register input[name="privacyConsent"]'));
                        // the label's "privacy statement" link, pressed
                        const link = page.locator('form#register .optin-privacy').getByRole('link', {name: 'privacy statement', exact: true});
                        const popup = page.waitForEvent('popup', {timeout: T}).catch(() => null);
                        await link.click();
                        const tab = await popup;
                        if (tab) {
                            await tab.waitForLoadState('load').catch(() => {});
                            A.statementTab = {url: rel(tab.url()), title: await tab.title(), h1: flat(await tab.locator('h1').first().innerText().catch(() => null)), text: flat(await tab.locator('.pkp_structure_main').first().innerText().catch(() => null), 300)};
                            await L.snap(tab, 'j-01b-privacy-statement-tab');
                            await tab.close();
                        } else A.statementTab = null;
                        A.afterLinkUrl = rel(page.url());
                    }
                    await L.fill(page, person(`a${vname[0]}`), {consent: false});
                    A.press = await L.press(page);
                    A.afterPress = await where(page, 'privacyConsent');
                    await L.snap(page, `j-02-refused-consent-${vname}`);
                    await shot(page, `j-02-refused-consent-${vname}`, {viewport: true});
                    if (vname === 'desktop') {
                        await loc(page, 'journal-level Register: the refusal list', page.locator('#formErrors'));
                        await loc(page, "journal-level Register: the refusal's consent link", page.locator('#formErrors').getByRole('link', {name: 'You must agree to the terms of the privacy statement.', exact: true}));
                    }
                    A.follow = await follow(page, 'You must agree to the terms of the privacy statement.', `j-03-consent-link-${vname}`);
                    await L.snap(page, `j-03-after-consent-link-${vname}`);
                    A.values = await L.valuesOf(page);
                    A.account = sql(app, `select count(*) from users where username = '${person(`a${vname[0]}`).username}'`);
                    f[`A_${vname}`] = A;
                });
            });
        }
        // (B) four refusals at once: every link of the list followed
        await step(f, 'journal.B', async () => {
            await visitor(async (page) => {
                await page.goto(u(`${ctx.path}/user/register`));
                await idle(page);
                const p = person('b');
                await L.fill(page, {...p, username: 'admin', email: 'reader.rosa@mail.test'}, {consent: false});
                await page.locator('form#register input[name="password2"]').fill(`${p.password}z`);
                f.B = {press: await L.press(page)};
                f.B.afterPress = await where(page);
                await L.snap(page, 'j-04-refused-four');
                await shot(page, 'j-04-refused-four', {viewport: true});
                f.B.links = await linksOf(page);
                f.B.follow = [];
                for (const [i, l] of f.B.links.entries()) {
                    f.B.follow.push(await follow(page, l.text, `j-05-link${i + 1}`));
                }
                await L.snap(page, 'j-06-after-links');
            });
        });
        // (C) the box ticked: the account is made; what the account holds
        await step(f, 'journal.C', async () => {
            await visitor(async (page) => {
                await page.goto(u(`${ctx.path}/user/register`));
                await idle(page);
                const p = person('c');
                await L.fill(page, p, {consent: true});
                f.C = {press: await L.press(page), complete: await L.completeFacts(page)};
                await L.snap(page, 'j-07-ticked-complete');
                f.C.userSettings = userSettings(p.username);
            });
        });
        // (E) the context whose Privacy Statement was emptied: no box, its about/privacy, a registration with nothing ticked
        await step(f, 'journal.E', async () => {
            await visitor(async (page) => {
                await page.goto(u(`${ctxE.path}/user/register`));
                await idle(page);
                await L.snap(page, 'j-08-emptied-register');
                const form = await L.formFacts(page);
                f.E = {consentBox: form.controls.find((c) => c.name === 'privacyConsent') || null, emailConsent: !!form.controls.find((c) => c.name === 'emailConsent'), legends: form.legends, links: form.links};
                const res = await page.goto(u(`${ctxE.path}/about/privacy`));
                f.E.aboutPrivacy = {status: res && res.status(), h1: flat(await page.locator('h1').first().innerText().catch(() => null)), text: flat(await page.locator('body').innerText(), 200)};
                await L.snap(page, 'j-09-emptied-about-privacy');
                await page.goto(u(`${ctxE.path}/user/register`));
                await idle(page);
                await L.fill(page, person('e'), {consent: false});
                f.E.press = await L.press(page);
                f.E.complete = await L.completeFacts(page);
                await L.snap(page, 'j-10-emptied-complete');
            });
        });
        record('facts-journal', {...f, errors: errors.slice()});
    }

    // ============================================================================================
    if (PARTS.includes('site')) {
        const f = {app: app.name, contexts: [ctx, ctxB, ctxE]};
        const names = [ctx.name, ctxB.name, ctxE.name];
        // (S1) one context's Reader ticked, its line left unticked: the refusal's link (the control)
        await step(f, 'site.context', async () => {
            await visitor(async (page) => {
                await page.goto(u('index/user/register'));
                await idle(page);
                await L.snap(page, 's-01-site-register');
                const before = await L.formFacts(page, {names});
                f.linesOnLoad = before.contexts.named.map((b) => ({name: b.name, privacy: b.privacy && {onScreen: b.privacy.onScreen, cls: b.privacy.cls, box: b.privacy.box, text: b.privacy.text}}));
                f.siteBoxOnLoad = before.siteConsent;
                const blk = L.block(page, ctx.name);
                f.block = await blk.count();
                await L.roleBox(blk, 'Reader').check();
                await sleep(250);
                f.lineAfterTick = (await L.formFacts(page, {names: [ctx.name]})).contexts.named[0] || null;
                await L.fill(page, person('s'));
                f.press = await L.press(page);
                f.afterPress = await where(page, `privacyConsent[${ctx.id}]`);
                f.lineAfterPress = (await L.formFacts(page, {names: [ctx.name]})).contexts.named[0] || null;
                await L.snap(page, 's-02-refused-context-consent');
                await shot(page, 's-02-refused-context-consent', {viewport: true});
                const links = await linksOf(page);
                f.links = links;
                f.follow = [];
                for (const [i, l] of links.entries()) {
                    f.follow.push(await follow(page, l.text, `s-03-link${i + 1}`));
                }
                await loc(page, "site-level Register: the refusal's per-context consent link", page.locator('#formErrors li a').first());
                await L.snap(page, 's-04-after-link');
            });
        });
        // (S2) two contexts' Readers ticked, both lines left unticked: how many refusal lines, where the link goes
        await step(f, 'site.two', async () => {
            await visitor(async (page) => {
                await page.goto(u('index/user/register'));
                await idle(page);
                for (const c of [ctx, ctxB]) await L.roleBox(L.block(page, c.name), 'Reader').check();
                await sleep(250);
                await L.fill(page, person('t'));
                f.two = {press: await L.press(page), links: await linksOf(page)};
                await L.snap(page, 's-05-refused-two');
                f.two.follow = [];
                for (const [i, l] of f.two.links.entries()) {
                    f.two.follow.push(await follow(page, l.text, `s-06-link${i + 1}`));
                }
            });
        });
        // (S3) nothing ticked, no site statement: registers with no consent at all; (S4) the emptied context's Reader ticked
        for (const [k, c] of [['none', null], ['emptied', ctxE]]) {
            await step(f, `site.${k}`, async () => {
                await visitor(async (page) => {
                    await page.goto(u('index/user/register'));
                    await idle(page);
                    if (c) {
                        await L.roleBox(L.block(page, c.name), 'Reader').check();
                        await sleep(250);
                        f[`line_${k}`] = (await L.formFacts(page, {names: [c.name]})).contexts.named[0] || null;
                    }
                    const p = person(k === 'none' ? 'n' : 'm');
                    await L.fill(page, p);
                    f[k] = {press: await L.press(page), complete: await L.completeFacts(page)};
                    await L.snap(page, `s-07-${k}-complete`);
                    f[k].userSettings = userSettings(p.username);
                });
            });
        }
        record('facts-site', {...f, errors: errors.slice()});
    }

    // ============================================================================================
    if (PARTS.includes('site0')) {
        const f = {app: app.name};
        const statement = `I1218 site statement ${sfx}`;
        const admin = await launch(app);
        try {
            await signIn(admin.page, 'admin');
            const {SiteSettingsPage} = require('../../../pages/SiteSettingsPages.js');
            const site = new SiteSettingsPage(admin.page);
            const setStatement = async (text) => {
                await site.goto();
                const form = await site.information();
                const before = flat(await form.richContent(form.privacyId()), 120);
                await form.typeRich(form.privacyId(), text);
                const res = await form.pressSave();
                await sleep(800);
                return {before, status: res.status()};
            };
            try {
                await step(f, 'site0.set', async () => {
                    f.set = await setStatement(statement);
                    await L.snap(admin.page, 'z-01-site-information-saved');
                });
                await step(f, 'site0.drive', async () => {
                    await visitor(async (page) => {
                        await page.goto(u('index/user/register'));
                        await idle(page);
                        await L.snap(page, 'z-02-site-register-statement');
                        f.siteBox = (await L.formFacts(page, {names: []})).siteConsent;
                        await L.fill(page, person('z'));
                        f.press = await L.press(page);
                        f.afterPress = await where(page, 'privacyConsent[0]');
                        await L.snap(page, 'z-03-refused-site-consent');
                        await shot(page, 'z-03-refused-site-consent', {viewport: true});
                        const links = await page.locator('#formErrors li a').evaluateAll((as) => as.map((a) => ({text: (a.innerText || '').replace(/\s+/g, ' ').trim(), href: a.getAttribute('href')})));
                        f.links = links;
                        f.follow = [];
                        for (const [i, l] of links.entries()) {
                            f.follow.push(await follow(page, l.text, `z-04-link${i + 1}`));
                        }
                        await L.snap(page, 'z-05-after-link');
                    });
                });
            } finally {
                await step(f, 'site0.clear', async () => {
                    f.cleared = await setStatement('');
                    await visitor(async (page) => {
                        await page.goto(u('index/user/register'));
                        await idle(page);
                        f.afterClear = (await L.formFacts(page, {names: []})).siteConsent;
                        await L.snap(page, 'z-06-site-register-cleared');
                    });
                });
            }
        } finally {
            await admin.close();
        }
        record('facts-site0', {...f, errors: errors.slice()});
    }

    if (errors.length) console.error(`[i1218] ${app.name}: ${errors.length} step failures: ${JSON.stringify(errors).slice(0, 1500)}`);
    void note;
    void T;
    void w;
});
