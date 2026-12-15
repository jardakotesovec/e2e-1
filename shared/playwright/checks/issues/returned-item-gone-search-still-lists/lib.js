// Helpers of walk.js (U15 OMP3, OPS4: a published book or preprint returned to the workflow
// leaves the catalog and opens "404 Not Found" for a visitor, while the Search page lists it).
// Requiring this file runs nothing. The search is copied from the U15 A3 walk's lib, the
// decision pages from the U71 OMP2 walk's, so this folder stands on its own.
const {idle} = require('../../../probe');

const T = 30_000;
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/**
 * Signed out or in, the context's "Search" page: `words` typed into the box, "Search"
 * pressed. Returns whether the item is listed, the listed titles and the notice.
 */
async function search(app, page, words, itemId) {
    await page.goto(app.url(`/index.php/${app.contextPath}/search`));
    await idle(page).catch(() => {});
    const form = page.locator('.page_search form').filter({has: page.locator('input[name="query"]')}).first();
    await form.locator('input[name="query"]').fill(words);
    const loaded = page.waitForEvent('load', {timeout: T});
    await form.locator('button[type="submit"]').first().click();
    await loaded;
    await idle(page).catch(() => {});
    const links = await page.locator('.page_search a[href*="/article/view/"], .page_search a[href*="/catalog/book/"], .page_search a[href*="/preprint/view/"]')
        .evaluateAll((as) => as.map((a) => ({text: a.textContent.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href')})));
    const itemRe = new RegExp(`/(view|book)/${itemId}(?:$|[/?#])`);
    const titles = [...new Set(links.filter((l) => l.text).map((l) => l.text))];
    const notice = flat(await page.locator('.page_search .cmp_notification, .page_search .search_results[role="status"]').first().innerText({timeout: 2000}).catch(() => null), 200);
    const hit = links.find((l) => itemRe.test(l.href || ''));
    return {words, found: !!hit, listedAs: hit ? flat(hit.text, 160) : null, titles: titles.map((t) => flat(t, 120)).slice(0, 10), notice};
}

/** The open workflow's status box and the decision buttons it offers. */
const roundState = (page) => page.evaluate(() => {
    const vis = (e) => e.getClientRects().length > 0;
    const root = [...document.querySelectorAll('[role=dialog]')].filter(vis)[0] || document.body;
    const actions = root.querySelector('[data-cy="workflow-action-items"]');
    const h = [...root.querySelectorAll('h1,h2,h3,h4')].filter(vis).find((x) => /Status$/.test(x.innerText.trim()));
    return {
        status: h ? h.parentElement.innerText.replace(/\s+/g, ' ').trim().slice(0, 400) : null,
        buttons: actions ? [...actions.querySelectorAll('button, a')].filter(vis).map((b) => b.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean) : null,
    };
});

/** The decision buttons the open workflow offers. */
async function offered(page) {
    return (await roundState(page)).buttons;
}

const onWizard = (page) => /\/decision\/record\//.test(page.url());

/** Press the decision button `name` on the open workflow; any window that asks first is answered with its first choice. */
async function pressDecision(page, name) {
    const dlg = page.locator('[role="dialog"]:visible').first();
    const btn = dlg.locator('[data-cy="workflow-action-items"]').getByRole('button', {name, exact: true}).first();
    await btn.waitFor({state: 'visible', timeout: 10_000}).catch(() => {});
    if (!(await btn.count())) return {absent: true, offered: (await roundState(page)).buttons};
    const before = page.url();
    await btn.click();
    await idle(page);
    const windows = [];
    for (let i = 0; i < 3 && !onWizard(page); i++) {
        await page.waitForFunction((b) => location.href !== b || [...document.querySelectorAll('[role=dialog]')].filter((e) => e.getClientRects().length).length > 1, before, {timeout: 10_000}).catch(() => {});
        if (onWizard(page)) break;
        const open = page.locator('[role="dialog"]:visible');
        if ((await open.count()) < 2) break;
        const top = open.last();
        windows.push(flat(await top.innerText(), 500));
        const radios = top.locator('input[type=radio]');
        if (await radios.count()) await radios.first().check({force: true});
        const next = top.getByRole('button', {name: /^(Next|Yes, Continue|Continue|OK)$/}).first();
        if (!(await next.count())) break;
        await next.click();
        await idle(page);
    }
    await page.waitForURL(/decision\/record/, {timeout: 20_000}).catch(() => {});
    return {windows, onWizard: onWizard(page)};
}

/** "Continue" through the decision's pages to "Record Decision", then press it. Returns each page's heading and the decision's requests. */
async function throughWizard(page) {
    const pages = [];
    const rec = page.getByRole('button', {name: 'Record Decision', exact: true}).first();
    for (let n = 1; n < 8; n++) {
        await page.locator('.composer__loadingTemplateMask').waitFor({state: 'hidden', timeout: T}).catch(() => {});
        await idle(page);
        await page.waitForTimeout(400);
        pages.push(flat(await page.locator('main h1').first().innerText({timeout: 3000}).catch(() => null), 120));
        if (await rec.isVisible().catch(() => false)) break;
        const cont = page.getByRole('button', {name: 'Continue', exact: true}).first();
        if (!(await cont.isVisible().catch(() => false))) break;
        await cont.click();
        await idle(page);
    }
    if (!(await rec.isVisible().catch(() => false))) return {pages, requests: [], done: null};
    const requests = [];
    const onResponse = (r) => {
        if (/\/submissions\/\d+\/decisions/.test(r.url()) && r.request().method() !== 'GET') requests.push({url: r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 160), status: r.status()});
    };
    page.on('response', onResponse);
    await rec.click();
    await idle(page);
    await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog]')].some((e) => e.getClientRects().length), null, {timeout: T}).catch(() => {});
    await page.waitForTimeout(800);
    await idle(page);
    page.off('response', onResponse);
    const done = flat(await page.locator('[role="dialog"]:visible').last().innerText().catch(() => null), 400);
    return {pages, requests, done};
}

/** Press the decision `name` and take its pages to "Record Decision". */
async function decide(page, name) {
    const pressed = await pressDecision(page, name);
    if (!pressed.onWizard) return {label: name, ...pressed};
    const w = await throughWizard(page);
    return {label: name, pages: w.pages, requests: w.requests, done: w.done};
}

/**
 * OMP: the press's Catalog management page (`manageCatalog`) as the signed-in editor: whether
 * the book's row is there on first load, and after typing `word` in the list's "Search" and
 * pressing Enter (the list's own `_submissions` fetch, with its status). Rows are read by
 * their "View Entry" / "View Submission" links' submission id.
 */
async function catalogManagement(app, page, word, id) {
    const {CatalogPage} = require('../../../../../apps/omp/playwright/pages/CatalogPages.js');
    const cat = new CatalogPage(page, app.contextPath);
    await page.goto(app.url(`/index.php/${app.contextPath}/manageCatalog`));
    await cat.expectLoaded().catch(() => {});
    const has = async () => {
        await page.waitForTimeout(600);
        const titles = (await cat.rows().locator('.listPanel__itemSubtitle').allInnerTexts().catch(() => [])).map((t) => flat(t, 120));
        const hrefs = await cat.rows().locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href'))).catch(() => []);
        const re = new RegExp(`(workflowSubmissionId=|submissionId=|/catalog/book/|/workflow/[^/]+/)${id}(?:$|[^0-9])`);
        return {rows: titles.length, listed: hrefs.some((h) => re.test(h || '')), titles: titles.slice(0, 8)};
    };
    const first = await has();
    let fetch = null;
    const got = page.waitForResponse((r) => /\/_submissions\?/.test(r.url()) && r.request().method() === 'GET', {timeout: T}).catch(() => null);
    await cat.searchBox().fill(word);
    await cat.searchBox().press('Enter');
    const r = await got;
    if (r) fetch = {status: r.status(), query: r.url().replace(/^[^?]*\?/, '').slice(0, 300)};
    await idle(page).catch(() => {});
    return {firstLoad: first, afterSearch: await has(), fetch};
}

/**
 * On the open workflow: Publication (OPS: Preprint) › "Title & Abstract" pressed; its
 * "Status: …" line and the publishing controls beside it.
 */
async function titleAbstract(page, app) {
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    const frame = new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: app.name === 'ops' ? 'Preprint' : 'Publication'}});
    const entry = await frame.revealPublicationEntry('Title & Abstract');
    await entry.click();
    await idle(page).catch(() => {});
    await frame.publicationStatusLine().first().waitFor({state: 'visible', timeout: T}).catch(() => {});
    await page.waitForTimeout(600);
    return {
        status: flat(await frame.publicationStatusLine().first().innerText({timeout: 5000}).catch(() => null), 80),
        controls: (await frame.controlsRight().getByRole('button').allInnerTexts().catch(() => [])).map((t) => flat(t, 60)).filter(Boolean),
        stage: (await header(page)).bubble,
    };
}

/** The published item of each app's steps (dataset ids), a word of its title, its page and its listing page. */
const ITEM = {
    ojs: {id: 17, word: 'Antimicrobial', page: (ctx) => `/index.php/${ctx}/article/view/17`, list: (ctx) => `/index.php/${ctx}/issue/current`},
    omp: {id: 14, word: 'LEGO', page: (ctx) => `/index.php/${ctx}/catalog/book/14`, list: (ctx) => `/index.php/${ctx}/catalog`},
    ops: {id: 12, word: 'Sodium', page: (ctx) => `/index.php/${ctx}/preprint/view/12`, list: (ctx) => `/index.php/${ctx}/preprints`},
};
/** The neighbour's other published item per app (dataset ids), never touched by the steps. */
const OTHER = {
    ojs: {id: 1, word: 'Signalling', page: (ctx) => `/index.php/${ctx}/article/view/1`},
    omp: {id: 5, word: 'Bomb', page: (ctx) => `/index.php/${ctx}/catalog/book/5`},
    ops: {id: 2, word: 'Facets', page: (ctx) => `/index.php/${ctx}/preprint/view/2`},
};

/** The neighbour's never-published submissions per app (dataset ids), which must stay hidden from a visitor. */
const UNPUBLISHED = {
    ojs: [{id: 5, page: (ctx) => `/index.php/${ctx}/article/view/5`}],
    omp: [{id: 4, page: (ctx) => `/index.php/${ctx}/catalog/book/4`}],
    ops: [{id: 1, page: (ctx) => `/index.php/${ctx}/preprint/view/1`}, {id: 4, page: (ctx) => `/index.php/${ctx}/preprint/view/4`}],
};

/**
 * `page.goto(url)`, once more after two seconds when the first answer never came: the test
 * server (php -S) crashed (exit 139) on the first catalog request after a fix trial swapped the
 * file under its running process, and restarts within a second.
 */
async function open(page, url) {
    let r = await page.goto(url).catch(() => null);
    if (!r) {
        await page.waitForTimeout(2000);
        r = await page.goto(url).catch(() => null);
    }
    return r;
}

/** Open `path` and read what it answers: the status, the page's first heading and whether it is the bare 404 page. */
async function readPage(app, page, path) {
    const r = await open(page, app.url(path));
    await idle(page).catch(() => {});
    const h1 = flat(await page.locator('h1').first().innerText({timeout: 3000}).catch(() => null), 200);
    const body = flat(await page.locator('body').innerText().catch(() => ''), 300);
    return {path, status: r ? r.status() : null, h1, bare404: /^404 Not Found$/.test(body || '')};
}

/** Whether the listing page at `path` links to item `id` (its catalog, preprint list or current issue). */
async function listed(app, page, path, id) {
    const r = await open(page, app.url(path));
    await idle(page).catch(() => {});
    const re = new RegExp(`/(article/view|catalog/book|preprint/view)/${id}(?:$|[/?#])`);
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    return {path, status: r ? r.status() : null, listed: hrefs.some((h) => re.test(h || ''))};
}

/**
 * The context's OAI-PMH interface, as a harvester reads it: ListRecords in oai_dc, raw XML
 * (the browser shows it through an XSL stylesheet). Whether a record carries `word`.
 */
async function oaiListed(app, page, word) {
    const url = app.url(`/index.php/${app.contextPath}/oai?verb=ListRecords&metadataPrefix=oai_dc`);
    const r = await page.request.get(url).catch(() => null);
    const xml = r ? await r.text() : '';
    return {status: r ? r.status() : null, records: (xml.match(/<record>/g) || []).length, listed: xml.includes(word), error: (xml.match(/<error[^>]*>[^<]*/) || [null])[0]};
}

/** On the open workflow: the header's stage bubble and its buttons. */
async function header(page) {
    await idle(page).catch(() => {});
    const head = page.locator('[data-cy="sidemodal-header"]').first();
    await head.waitFor({state: 'visible', timeout: T}).catch(() => {});
    await page.waitForTimeout(600);
    return {
        bubble: flat(await head.locator('span[class*="bg-stage-"] + span').first().innerText({timeout: 5000}).catch(() => null), 80),
        buttons: (await head.getByRole('button').allInnerTexts().catch(() => [])).map((s) => flat(s, 60)).filter(Boolean),
    };
}

/** The header's "Return to Workflow", then "Confirm" in its dialog. Returns what was offered and the header after it. */
async function returnToWorkflow(page) {
    const head = page.locator('[data-cy="sidemodal-header"]').first();
    const btn = head.getByRole('button', {name: 'Return to Workflow', exact: true});
    if (!(await btn.count())) return {offered: false, header: await header(page)};
    await btn.click();
    const dialog = page.getByRole('dialog', {name: 'Return to Workflow', exact: true});
    await dialog.waitFor({state: 'visible', timeout: T});
    const text = flat(await dialog.innerText(), 300);
    const done = page.waitForResponse((r) => /\/decisions/.test(r.url()) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await dialog.getByRole('button', {name: 'Confirm', exact: true}).click();
    const r = await done;
    await dialog.waitFor({state: 'hidden', timeout: T}).catch(() => {});
    await page.waitForTimeout(1500);
    return {offered: true, dialog: text, decision: r ? r.status() : null, header: await header(page)};
}

/** The workflow's side menu: "Production" pressed (the stage the decision buttons sit on). */
async function openProduction(page) {
    const link = page.locator('[role="dialog"]:visible').first().getByRole('navigation').getByRole('link', {name: 'Production', exact: true}).first();
    await link.waitFor({state: 'visible', timeout: T});
    await link.click();
    await idle(page).catch(() => {});
    await page.locator('[data-cy="workflow-action-items"]').first().waitFor({state: 'visible', timeout: 15_000}).catch(() => {});
    await page.waitForTimeout(600);
    return {offered: await offered(page)};
}

/** "Decline Submission" on the open workflow, through its pages to "Record Decision". */
async function decline(page) {
    const out = await decide(page, 'Decline Submission');
    await page.waitForTimeout(800);
    return out;
}

module.exports = {T, flat, ITEM, OTHER, UNPUBLISHED, search, readPage, listed, oaiListed, header, returnToWorkflow, titleAbstract, catalogManagement, openProduction, decline, offered, decide};
