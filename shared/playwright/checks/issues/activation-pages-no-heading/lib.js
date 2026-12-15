// Helpers of walk.js (issue report docs/issues/U02-A2-activation-pages-no-heading.md).
// Requiring this file runs nothing. Every helper presses what a person presses or reads what the
// screen shows, except validationServer(), which serves the fleet's install under a copy of its
// config.inc.php with [email] require_validation = On (the report's precondition; the fleet's own
// file is never edited). Page objects are required inside the functions (probe kit rule).
// Copied so this folder stands alone:
//   readPaymentPage: the PayPal error-page report's kept lib (pkp-e2e#352, closed 2026-12-09);
//   validationServer, answers, register (widened here to the Eidos form):
//     ../register-no-support-contact-empty-page/lib.js;
//   openTab, saveForm, themeSelect, chooseTheme, setTheme, GRID, openPlugins, themeRows, rowLoc,
//     pressBox, tickEidos: ../eidos-masthead-reviewer-orcid-error/lib.js.
const fs = require('fs');
const path = require('path');
const http = require('http');
const {spawn} = require('child_process');
const {idle, outFile} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u == null ? u : String(u).replace(/^https?:\/\/[^/]+/, ''));
const REPO_ROOT = path.resolve(__dirname, '../../../../..');

/** The page as a reader sees it: tab title, headings, breadcrumb, the page's text. */
async function readPaymentPage(page, response) {
    await idle(page).catch(() => {});
    await sleep(500);
    const dom = await page.evaluate(() => {
        const t = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : null);
        const main = document.querySelector('.pkp_structure_main') || document.querySelector('main') || document.body;
        return {
            title: document.title,
            h1: [...main.querySelectorAll('h1')].map((h) => t(h)),
            breadcrumb: t(main.querySelector('.cmp_breadcrumbs')),
            breadcrumbCurrent: t(main.querySelector('.cmp_breadcrumbs .current')),
            pageClass: (main.querySelector('.page') || main.querySelector('.system-main') || {}).className || null,
            text: t(main.querySelector('.page') || main.querySelector('.system-main') || main),
        };
    });
    return {url: rel(page.url()), status: response ? response.status() : null, ...dom, text: flat(dom.text, 500)};
}

/**
 * The page as a person sees it: status, tab title, every h1, breadcrumb, the page's text, the
 * links inside the page's body (outside the header, breadcrumb and footer), text and address,
 * and the header's user links (none on an Eidos system page, which has no site header).
 */
async function readPage(page, response) {
    const base = await readPaymentPage(page, response);
    const links = await page
        .evaluate(() => {
            const main = document.querySelector('.pkp_structure_main') || document.querySelector('main') || document.body;
            const body = main.querySelector('.page') || main.querySelector('.system-main') || main;
            return [...body.querySelectorAll('a')]
                .filter((a) => !a.closest('.cmp_breadcrumbs'))
                .map((a) => ({text: (a.innerText || '').replace(/\s+/g, ' ').trim(), href: a.getAttribute('href')}));
        })
        .catch(() => []);
    const allLinks = await page.evaluate(() => [...document.querySelectorAll('a')].map((a) => (a.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => []);
    const header = await page.locator('.pkp_navigation_user, #navigationUser').first().innerText({timeout: 2000}).catch(() => null);
    return {...base, links: links.map((l) => ({...l, href: rel(l.href)})), allLinks, header: flat(header, 200)};
}

/**
 * The newest "Validate Your Account" email to `to` since `since`: subject, sender, and the
 * address of its link (the one that opens /invitation/accept).
 */
async function validationEmail(app, to, since) {
    const m = await app.mail.find({to, since, subject: 'Validate Your Account', timeoutMs: 30_000});
    const full = await app.mail.fullMessage(m.ID);
    const html = full.HTML || '';
    const hrefs = [...html.matchAll(/href=(["'])([^"']+)\1/g)].map((x) => x[2].replace(/&amp;/g, '&'));
    return {
        subject: m.Subject,
        from: m.From && `${m.From.Name} <${m.From.Address}>`,
        link: hrefs.find((h) => /invitation\/accept/.test(h)) || hrefs.find((h) => /activateUser/.test(h)) || null,
    };
}

/** The Login page the browser is on (either theme): type the username and its password, press the form's submit button. */
async function loginHere(page, username) {
    const form = page.locator('form').filter({has: page.locator('input#password')}).first();
    await form.locator('input#username').fill(username);
    await form.locator('input#password').fill(username + username);
    await Promise.all([page.waitForLoadState('load'), form.locator('button[type="submit"]').first().click()]);
    await page.waitForURL((u) => !/\/login\/signIn/.test(u.pathname), {timeout: T}).catch(() => {});
    await idle(page).catch(() => {});
    return {
        signedIn: (await page.locator('input#password').count()) === 0,
        url: rel(page.url()),
        title: await page.title(),
    };
}

function answers(url) {
    return new Promise((resolve) => {
        const req = http.get(url, (res) => {
            res.resume();
            resolve(res.statusCode);
        });
        req.on('error', () => resolve(0));
        req.setTimeout(5000, () => {
            req.destroy();
            resolve(0);
        });
    });
}

/**
 * Serve the fleet's install (its database, files and code) on `port` under a copy of the
 * fleet's config with `require_validation = On`, `base_url` on that port (the activation link
 * is built from it) and a session cookie of its own. Returns {url, log, mark(), since(m), stop()}.
 */
async function validationServer(app, {port, name = 'validation'}) {
    const src = fs.readFileSync(path.resolve(REPO_ROOT, app.configFile), 'utf8');
    const url = `http://127.0.0.1:${port}`;
    const text = src
        .replace(/^require_validation\s*=.*$/m, 'require_validation = On')
        .replace(/^base_url\s*=.*$/m, `base_url = "${url}"`)
        .replace(/^session_cookie_name\s*=\s*(\S+)\s*$/m, (m, v) => `session_cookie_name = ${v.replace(/"/g, '')}V${port}`);
    if (!/^require_validation = On$/m.test(text)) throw new Error('no require_validation key in the config');
    const config = outFile(`config-${name}.inc.php`);
    fs.writeFileSync(config, text);
    const log = outFile(`server-${name}.log`);
    if (await answers(`${url}/index.php/index`)) throw new Error(`port ${port} is taken`);
    const fd = fs.openSync(log, 'a');
    const child = spawn('php', ['-d', 'max_execution_time=120', '-S', `127.0.0.1:${port}`, '-t', path.resolve(REPO_ROOT, app.root)], {
        cwd: path.resolve(REPO_ROOT, app.root),
        env: {...process.env, PKP_CONFIG_FILE: config},
        stdio: ['ignore', fd, fd],
    });
    for (let i = 0; i < 60 && !(await answers(`${url}/index.php/index`)); i++) await sleep(500);
    const size = () => fs.statSync(log).size;
    return {
        url,
        config,
        log,
        mark: size,
        since: (from) =>
            fs.readFileSync(log, 'utf8').slice(from).split('\n')
                .filter((l) => /error|exception|warning|undefined|\[5\d\d\]|: 5\d\d/i.test(l))
                .map((l) => flat(l, 600)),
        stop: async () => {
            child.kill('SIGTERM');
            await sleep(500);
        },
    };
}

/**
 * The Register form at `/index.php/<contextPath>/user/register` (the default theme's form#register
 * or the Eidos form), filled as a newcomer would (email <username>@mailinator.com, password the
 * username twice) and sent. Returns the POST's status, where it landed, title, heading and errors.
 */
async function register(page, contextPath, {givenName, familyName, username}) {
    await page.goto(`/index.php/${contextPath}/user/register`);
    const form = page.locator('form').filter({has: page.locator('input[name="username"]')}).first();
    await form.waitFor({state: 'visible', timeout: T});
    await form.locator('input[name="givenName"]').fill(givenName);
    await form.locator('input[name="familyName"]').fill(familyName);
    await form.locator('input[name="affiliation"]').fill(familyName);
    await form.locator('select[name="country"]').selectOption({label: 'Canada'});
    await form.locator('input[name="email"]').fill(`${username}@mailinator.com`);
    await form.locator('input[name="username"]').fill(username);
    await form.locator('input[name="password"]').fill(username + username);
    await form.locator('input[name="password2"]').fill(username + username);
    const consent = form.locator('input[name="privacyConsent"]');
    if (await consent.count()) await consent.check({force: true});
    const [resp] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST' && /\/user\/register/.test(r.url()), {timeout: 60_000}),
        form.locator('button[type="submit"]').first().click(),
    ]);
    await page.waitForLoadState('load');
    return {
        status: resp.status(),
        url: rel(page.url()),
        title: await page.title(),
        heading: flat(await page.locator('h1').first().innerText({timeout: 2000}).catch(() => null), 200),
        errors: await page.locator('#formErrors li, .pkp_form_error, .cmp_notification, .system-form-error').allInnerTexts().catch(() => []),
    };
}

/** Settings › Website on a top tab and a side tab; returns the side tab's panel. */
async function openTab(page, app, topId, sideId) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/management/settings/website`));
    await idle(page);
    const top = page.locator(`#${topId}-button`).first();
    await top.waitFor({timeout: T});
    if ((await top.getAttribute('aria-selected')) !== 'true') { await top.click(); await idle(page); }
    if (sideId) {
        const side = page.locator(`#${sideId}-button`).first();
        await side.waitFor({timeout: T});
        if ((await side.getAttribute('aria-selected')) !== 'true') { await side.click(); await idle(page); }
    }
    await sleep(300);
    return page.locator(`[role="tabpanel"]#${sideId || topId}`).first();
}

/** Press the form's "Save" and wait for the answer and the "Saved" status. */
async function saveForm(page, panel) {
    const resp = page.waitForResponse((r) => /^(PUT|POST)$/.test(r.request().method()) && /\/api\/v1\//.test(r.url()) && !/temporaryFiles/.test(r.url()), {timeout: T}).catch(() => null);
    await panel.getByRole('button', {name: 'Save', exact: true}).last().click();
    const r = await resp;
    const saved = await page.locator('[role="status"]').filter({hasText: /Saved/}).first().waitFor({timeout: 8000}).then(() => true).catch(() => false);
    await idle(page);
    return r ? {status: r.status(), url: rel(r.url()).slice(0, 160), saved} : {status: null, saved};
}

/** The "Theme" select of the Theme tab: its options and value. */
async function themeSelect(panel) {
    const s = panel.locator('select').first();
    return {value: await s.inputValue().catch(() => null), options: await s.locator('option').allInnerTexts().catch(() => [])};
}

async function chooseTheme(panel, label) {
    await panel.locator('select').first().selectOption({label});
    await sleep(800);
}

/** Appearance › "Theme": choose `label` in "Theme", "Save". Returns the select before and after. */
async function setTheme(page, app, label) {
    const panel = await openTab(page, app, 'appearance', 'theme');
    await panel.locator('select').first().waitFor({timeout: T});
    const before = await themeSelect(panel);
    await chooseTheme(panel, label);
    const save = await saveForm(page, panel);
    return {before, save, after: await themeSelect(panel)};
}

// The installed-plugins grid (legacy)
const GRID = '.pkp_controllers_grid[id^="component-grid-settings-plugins-settingsplugingrid-"]:visible';

async function openPlugins(page, app) {
    const panel = await openTab(page, app, 'plugins');
    await page.locator(GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
    await sleep(400);
    return panel;
}

/** The "Theme Plugins" category of the grid: its rows with their box. */
async function themeRows(page) {
    const g = page.locator(GRID).first();
    if (!(await g.count())) return {found: false};
    return g.evaluate((grid) => {
        const txt = (el) => (el ? el.innerText.replace(/\s+/g, ' ').trim() : null);
        const out = [];
        for (const tb of grid.querySelectorAll('tbody.category_grid_body')) {
            const trs = [...tb.querySelectorAll('tr.gridRow')];
            if (!trs.length || !/Theme Plugins/.test(txt(trs[0]))) continue;
            for (const tr of trs.slice(1)) {
                const box = tr.querySelector('input[type=checkbox]');
                out.push({id: tr.id.replace(/^.*-row-/, ''), name: txt(tr.querySelector('td .label')), checked: box ? box.checked : null});
            }
        }
        return {found: true, rows: out};
    });
}

const rowLoc = (page, id) => page.locator(GRID).first().locator(`tr.gridRow[id$="-row-${id}"]`).first();

/** Press a row's box, answer any window with OK, return the box before and after. */
async function pressBox(page, id) {
    const o = {};
    const box = rowLoc(page, id).locator('input[type=checkbox]').first();
    await box.waitFor({timeout: T});
    o.before = await box.isChecked();
    await box.click({noWaitAfter: true});
    await sleep(800);
    const dlg = page.locator('[role="dialog"]:visible').last();
    if (await dlg.count()) {
        o.window = flat(await dlg.innerText().catch(() => ''), 300);
        const b = dlg.getByRole('button', {name: 'OK', exact: true}).first();
        if (await b.count()) await b.click();
    }
    await idle(page).catch(() => {});
    await sleep(800);
    o.after = await rowLoc(page, id).locator('input[type=checkbox]').first().isChecked().catch(() => null);
    return o;
}

/**
 * Plugins › "Theme Plugins": tick "Eidos" when it is listed and not ticked. Returns the rows and
 * the press, or `{listed: false}` on a line without the theme.
 */
async function tickEidos(page, app) {
    await openPlugins(page, app);
    const rows = await themeRows(page);
    const eidos = rows && rows.rows ? rows.rows.find((r) => /Eidos/.test(r.name || '')) : null;
    if (!eidos) return {listed: false, rows};
    const press = eidos.checked ? {already: true} : await pressBox(page, eidos.id);
    return {listed: true, rows, press};
}

module.exports = {T, sleep, flat, rel, readPage, validationEmail, loginHere, validationServer, register, setTheme, tickEidos};
