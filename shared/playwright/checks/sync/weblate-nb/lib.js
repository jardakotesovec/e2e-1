// Helpers of walk.js (issue report docs/issues/2026-10-13-pkp-lib-weblate-nb.md). Requiring this
// file runs nothing. The screens are driven through the page objects of U57 (LanguagesPages.js);
// beginSubmission is copied from checks/issues/contributor-rows-no-affiliation/lib.js, with the
// submission language as an argument.
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {idle, shot} = require('../../../probe');

const T = 30_000;
const NB = 'nb_NO';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/[\s ]+/g, ' ').trim().slice(0, n));

const listFile = (app) => path.join(app.root, 'lib/pkp/lib/weblateLanguages/languages.json');
const norwegianIn = (app) => Object.keys(JSON.parse(fs.readFileSync(listFile(app), 'utf8'))).filter((k) => /^(nb|no|nn)(_|$)/.test(k));

/** Write the list so its mtime (the app's cache key) is a new one, and wait out the 2 s opcache check. */
async function writeList(app, text) {
    await sleep(1_500);
    fs.writeFileSync(listFile(app), text);
    await sleep(2_500);
    return norwegianIn(app);
}

/**
 * The list with Norwegian Bokmål under `code`: `nb_NO` is the list as built before 2026-09-30 (this one
 * row is all that differs between language-data 2026.10 and 2026.11), `nb` the list since.
 */
async function putList(app, code) {
    const out = {};
    for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(listFile(app), 'utf8')))) {
        const nb = k === 'nb' || k === NB;
        out[nb ? code : k] = nb ? (code === NB ? 'Norwegian Bokmål (Norway)' : 'Norwegian Bokmål') : v;
    }
    return writeList(app, JSON.stringify(out));
}

/** What an administrator can do by hand: in the file as it is, the one code `"nb"` typed as `"nb_NO"`. */
async function renameInList(app) {
    const text = fs.readFileSync(listFile(app), 'utf8');
    if (text.split('"nb":').length !== 2) throw new Error('the list does not name "nb" once');
    return writeList(app, text.replace('"nb":', '"nb_NO":'));
}

/** "Update the code": the part of `composer install` in lib/pkp that downloads the list. */
async function composerUpdate(app) {
    await sleep(1_500);
    const r = spawnSync('composer', ['run-script', 'weblateFilesDownload'], {cwd: path.join(app.root, 'lib/pkp'), encoding: 'utf8'});
    await sleep(2_500);
    return {exit: r.status, output: flat(`${r.stdout}${r.stderr}`, 300), norwegian: norwegianIn(app)};
}

/** "Empty the cache folder" (the fleet's own `cache/opcache`), what an hour or the upgrade tool does. */
function emptyCacheFolder(app) {
    const dir = path.join(app.root, `cache/opcache-ds${app.dataset}`);
    if (!fs.existsSync(dir)) throw new Error(`no ${dir}`);
    spawnSync('find', [dir, '-type', 'f', '-delete']);
}

/** Administration › "Delete Data Caches" (the admin signed in). */
async function deleteDataCaches(page, app) {
    page.once('dialog', (d) => d.accept().catch(() => {}));
    await page.goto(app.url('/index.php/index/en/admin'));
    await idle(page);
    await page.getByRole('button', {name: 'Delete Data Caches', exact: true}).click();
    await page.waitForLoadState('load');
    await idle(page);
    return page.url().replace(app.baseURL, '');
}

/** The boxes of an open "Install Locale" or "Add/Remove Languages" window, as read. */
async function boxLabels(win) {
    return win.boxes.evaluateAll((els) => els.map((b) => (b.closest('label') || b.parentElement).innerText.replace(/\s+/g, ' ').trim()));
}
const norwegianLabels = (labels) => labels.filter((l) => /norw|bokm|nynorsk/i.test(l));

/** The languages "Make a Submission" offers. */
async function submissionLanguages(page, app) {
    const r = await page.goto(app.url(`/index.php/${app.contextPath}/en/submission`));
    await idle(page);
    const radios = page.locator('input[name="locale"]');
    return {
        status: r.status(),
        languages: await radios.evaluateAll((els) => els.map((e) => `${e.closest('label').innerText.trim()} (${e.value})`)),
    };
}

/** "Make a Submission": the title, the language, the boxes, "Begin Submission"; returns the id. */
async function beginSubmission(page, app, {title, language}) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/submission`));
    await page.getByRole('heading', {name: /Make a Submission/}).first().waitFor({timeout: T});
    await idle(page);
    await page.frameLocator('iframe[id*="title"]').first().locator('body').click();
    await page.keyboard.type(title);
    await page.locator(`input[name="locale"][value="${language}"]`).check();
    for (const name of ['sectionId', 'workType']) {
        const radio = page.locator(`input[type="radio"][name="${name}"]`).first();
        if (await radio.count()) await radio.check();
    }
    for (const box of await page.locator('form input[type="checkbox"]').all()) await box.check();
    await page.getByRole('button', {name: 'Begin Submission'}).click();
    await page.waitForURL(/[?&]id=\d+/, {waitUntil: 'commit', timeout: 45_000});
    await page.locator('.pkpSteps__step__label--current').waitFor({timeout: T});
    await idle(page);
    return Number(new URL(page.url()).searchParams.get('id'));
}

/**
 * dbarnes opens submission `id` and one of its publication pages from the workflow's menu: what the
 * page shows, the requests that failed, how many boxes it drew.
 */
async function openPublicationPage(page, app, id, name) {
    const failed = [];
    const watch = (r) => r.status() >= 500 && failed.push(`${r.status()} ${r.url().replace(app.baseURL, '')}`);
    page.on('response', watch);
    try {
        await page.goto(app.url(`${`/index.php/${app.contextPath}`}/en/dashboard/editorial?currentViewId=active&workflowSubmissionId=${id}`));
        await idle(page);
        const workflow = page.getByRole('dialog').first();
        const entry = workflow.getByRole('link', {name, exact: true}).or(workflow.getByRole('button', {name, exact: true})).first();
        await workflow.getByText('Title & Abstract', {exact: true}).first().waitFor({timeout: T});
        if (!(await entry.count())) return 'no such page';
        await entry.click();
        await idle(page);
        await sleep(2_500);
        const text = flat(await page.getByRole('dialog').last().innerText(), 4000);
        return {
            failed: [...new Set(failed)],
            boxes: await workflow.locator('form .pkpFormField').count(),
            language: (text.match(/Current Submission Language:.{0,40}/) || [null])[0],
            tail: text.slice(-260),
        };
    } finally {
        page.off('response', watch);
    }
}

/** "Title & Abstract": "Change" beside the submission's language, Norwegian, the two texts, "Confirm". */
async function changeSubmissionLanguage(page, app, id, {title, abstract}) {
    await openPublicationPage(page, app, id, 'Title & Abstract');
    await page.getByRole('button', {name: 'Change', exact: true}).first().click();
    const panel = page.getByRole('dialog', {name: /Change Submission Language/}).last();
    await panel.getByRole('radio', {name: /Norwegian Bokm/}).check({timeout: T});
    await sleep(3_000);
    const boxes = await panel.locator('.pkpFormField').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 60)));
    await shot(page, 'a14-change-language');
    const answer = page.waitForResponse((r) => /changeLocale/.test(r.url()), {timeout: T});
    for (const [box, text] of [['title', title], ['abstract', abstract]]) {
        const frame = `iframe[id*="changeSubmissionLanguageMetadata-${box}-control"]`;
        if (!(await page.locator(frame).count())) continue;
        await page.frameLocator(frame).first().locator('body').click();
        await page.keyboard.type(text);
    }
    await panel.getByRole('button', {name: 'Confirm', exact: true}).click();
    const status = (await answer).status();
    await idle(page);
    await sleep(1_500);
    return {status, boxes};
}

module.exports = {renameInList, openPublicationPage, changeSubmissionLanguage, T, NB, sleep, flat, listFile, norwegianIn, writeList, putList, composerUpdate, emptyCacheFolder, deleteDataCaches, boxLabels, norwegianLabels, submissionLanguages, beginSubmission};
