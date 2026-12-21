// Helpers for the reader's "Archives" order (U50 A13), shared by walk.js and neighbour.js.
// Requiring this file runs nothing. publishIssue and createIssue are copies of the helpers of two
// neighbouring issue walks (unpublish-back-issue-clears-current, export-issues-list-no-order), kept
// here so this folder stands alone.
const {idle, screen, record, shot, sql} = require('../../../probe');

const T = 20_000;
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Record the screen and a full-page picture under `name`. */
async function snap(page, name) {
    record(name, await screen(page));
    await shot(page, name).catch(() => {});
}

function issuesAdmin(page, contextPath) {
    const {IssuesAdmin} = require('../../../pages/IssuesPages.js');
    return new IssuesAdmin(page, contextPath);
}

/** Issues › "Future Issues" › the row's arrow › "Publish Issue", the email box unticked, "OK". */
async function publishIssue(page, contextPath, name) {
    const issues = issuesAdmin(page, contextPath);
    await issues.goto('Future Issues');
    const win = await issues.openPublish(name);
    await win.mailBox().uncheck();
    await win.ok();
}

/**
 * Issues › "Future Issues" › "Create Issue": volume, number, year, title, "Save". Returns the
 * save's status (a refused save also answers 200).
 */
async function createIssue(issues, {volume, number, year, title}) {
    await issues.goto('Future Issues');
    const {form} = await issues.openCreate();
    await form.volumeBox().fill(String(volume));
    await form.numberBox().fill(String(number));
    await form.yearBox().fill(String(year));
    await form.titleBox().fill(title);
    const res = await form.save();
    await sleep(500);
    return res.status();
}

/**
 * Database read (SELECT and EXPLAIN only, PostgreSQL): the journal's published issues with their
 * place in the table (ctid), the archive's query as IssueHandler::archive() builds it (no saved
 * order: ORDER BY o.seq alone) and the plan PostgreSQL picks for it. Evidence, not a step.
 */
function dbArchive(app) {
    const j = sql(app, `select journal_id from journals where path='${app.contextPath}'`);
    const where = `from issues as i left join custom_issue_orders as o on o.issue_id = i.issue_id where i.journal_id in (${j}) and i.published = 1`;
    return {
        rows: sql(app, `select i.issue_id, i.volume, i.number, i.year, i.ctid ${where} order by i.issue_id`).split('\n'),
        customOrders: sql(app, `select count(*) from custom_issue_orders where journal_id = ${j}`),
        archiveQuery: sql(app, `select i.issue_id ${where} order by o.seq asc limit 25 offset 0`).split('\n').join(','),
        plan: sql(app, `explain select i.* ${where} order by o.seq asc limit 25 offset 0`).split('\n').map((l) => l.replace(/\s+\(cost=.*$/, '').trimEnd()),
    };
}

/** Issues › "Back Issues": the issue names, in order. */
async function backIssues(page, contextPath) {
    const issues = issuesAdmin(page, contextPath);
    await issues.goto('Back Issues');
    await issues.showTab('Back Issues');
    return (await issues.names('Back Issues').allInnerTexts()).map(flat);
}

/**
 * The journal's header, "Archives": each issue summary as "{title link}" plus " — {series}" when
 * the summary carries a series line under a title, in order.
 */
async function archives(page, contextPath, label) {
    const {IssueReader} = require('../../../pages/IssuesPages.js');
    const reader = new IssueReader(page, contextPath);
    await reader.gotoHome();
    await reader.pressHeader('Archives');
    await idle(page).catch(() => {});
    const list = await reader.summaries().evaluateAll((els) => els.map((el) => {
        const f = (s) => String(s || '').replace(/\s+/g, ' ').trim();
        const title = f((el.querySelector('a.title') || {}).innerText);
        const series = f((el.querySelector('.series') || {}).innerText);
        return series ? `${title} — ${series}` : title;
    }));
    await snap(page, `${label}-archives`);
    return list;
}

/** Issues › "Back Issues" › the row's arrow › "Edit" › "Issue Data" › "Save"; the save's status. */
async function saveIssueData(page, contextPath, name) {
    const issues = issuesAdmin(page, contextPath);
    await issues.goto('Back Issues');
    await issues.showTab('Back Issues');
    const win = await issues.openManagement('Back Issues', name);
    const form = await win.openData();
    const status = (await form.save()).status();
    await sleep(500);
    return status;
}

/** Settings › Website › "Setup" › "Lists": "Items per page" set to `n`, "Save"; the save's status. */
async function setItemsPerPage(page, contextPath, n) {
    const {WebsiteSettings} = require('../../../pages/AppearancePages.js');
    const site = new WebsiteSettings(page, contextPath);
    await site.goto();
    const form = await site.open('lists');
    await form.itemsPerPage.fill(String(n));
    return (await form.save()).status();
}

/**
 * The journal's "Archives", page `n` (`issue/archive/<n>`, the address the page links lead to;
 * page 1 is `issue/archive`): the heading and each issue summary's title link, in order.
 */
async function archivePage(page, contextPath, n, label) {
    const {IssueReader} = require('../../../pages/IssuesPages.js');
    const reader = new IssueReader(page, contextPath);
    const res = await reader.goto(n > 1 ? `issue/archive/${n}` : 'issue/archive');
    await idle(page).catch(() => {});
    const heading = flat(await reader.heading().innerText().catch(() => ''));
    const list = await reader.summaries().evaluateAll((els) => els.map((el) => String((el.querySelector('a.title') || {}).innerText || '').replace(/\s+/g, ' ').trim()));
    await snap(page, `${label}-archive-page${n}`);
    return {status: res ? res.status() : null, heading, list};
}

/** Issues › "Back Issues" › "Order": drag `name` above `target`, "Done"; the save's status. */
async function orderBackIssue(page, contextPath, name, target) {
    const issues = issuesAdmin(page, contextPath);
    await issues.goto('Back Issues');
    await issues.showTab('Back Issues');
    const ordering = issues.backOrdering();
    await ordering.start();
    await issues.dragBackIssueAbove(name, target);
    const r = await ordering.done();
    return r ? r.status() : null;
}

module.exports = {T, flat, sleep, snap, issuesAdmin, publishIssue, createIssue, dbArchive, backIssues, archives, archivePage, setItemsPerPage, saveIssueData, orderBackIssue};
