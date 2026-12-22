// Helpers of walk.js (issue report docs/issues/U57-A19-remembered-language-logs-error-every-request.md).
// Requiring this file runs nothing. Every helper drives the screens a person uses or reads the server's log.
const fs = require('fs');
const {idle, screen, record, serverLog} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 300) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** Per-app screen words. */
const WORDS = {
    ojs: {noun: 'Journal', hosted: 'Hosted Journals', table: 'Journals', create: 'Create Journal'},
    omp: {noun: 'Press', hosted: 'Hosted Presses', table: 'Presses', create: 'Create Press'},
    ops: {noun: 'Server', hosted: 'Hosted Servers', table: 'Servers', create: 'Create Server'},
};

/** Administration › "Hosted Journals" › "Create …": English the one language, enabled, saved. Returns the save's status. */
async function createOneLanguageContext(page, app, {name, initials, path: urlPath, email}) {
    const {HostedJournalsPage} = require('../../../pages/HostedJournalsPages.js');
    const hosted = new HostedJournalsPage(page, WORDS[app.name]);
    await hosted.goto();
    const win = await hosted.openCreate();
    await win.type(win.title('en'), name);
    await win.type(win.initials('en'), initials);
    await win.type(win.contactName, name);
    await win.type(win.contactEmail, email);
    await win.country.selectOption({label: 'Canada'});
    await win.type(win.path, urlPath);
    await win.setBox(win.languageBox('en'), true);
    if (await win.languageBox('fr_CA').isChecked()) await win.setBox(win.languageBox('fr_CA'), false);
    await win.setBox(win.primaryChoice('en'), true);
    await win.setBox(win.enableBox, true);
    const r = await win.pressSave();
    await page.waitForURL(/\/admin\/wizard\/\d+/, {timeout: T}).catch(() => {});
    await idle(page).catch(() => {});
    return r.status();
}

/**
 * The requests the server answered since `from`, each with the locale errors its log holds for it. The server
 * answers one request at a time and writes the PHP error text before the request's own line, so every line
 * between two request lines belongs to the second.
 */
function requestsSince(file, from) {
    if (!fs.existsSync(file)) return [];
    const out = [];
    let pending = [];
    for (const line of fs.readFileSync(file).subarray(from).toString('utf8').split('\n')) {
        const m = line.match(/\s127\.0\.0\.1:\d+ \[(\d{3})\]: (\w+) (\S+)/);
        if (m) {
            const errors = pending.filter((l) => /Invalid\/unsupported locale/.test(l));
            out.push({status: Number(m[1]), method: m[2], path: m[3], localeErrors: errors.length,
                bytes: errors.length ? Buffer.byteLength(pending.join('\n')) : 0, lines: errors.length ? pending.length : 0,
                text: errors.length ? pending : [],
                other: pending.filter((l) => /error|exception|fatal|warning/i.test(l) && !/Invalid\/unsupported locale/.test(l) && !/^#\d+ /.test(l.trim())).map((l) => flat(l))});
            pending = [];
        } else if (!/ Accepted$| Closing$/.test(line) && line.trim()) {
            pending.push(line);
        }
    }
    return out;
}

/**
 * Do `act` (open an address, press a link) and return what the page shows (address, language, heading) and
 * what the server's log gained: the requests the app answered and the locale errors among them.
 */
async function watched(page, app, key, act) {
    const srv = serverLog(app);
    const from = srv.mark();
    let error = null;
    const resp = await Promise.resolve(act()).catch((e) => { error = flat(e.message); return null; });
    await idle(page).catch(() => {});
    await sleep(400);
    record(key, await screen(page).catch((e) => ({screenError: flat(e.message)})));
    const reqs = requestsSince(srv.file, from).filter((r) => /^\/index\.php/.test(r.path));
    const first = reqs.find((r) => r.localeErrors);
    return {
        error,
        status: resp && typeof resp.status === 'function' ? resp.status() : null,
        url: page.url().replace(app.baseURL, ''),
        lang: await page.locator('html').getAttribute('lang').catch(() => null),
        requests: reqs.length,
        localeErrors: reqs.reduce((n, r) => n + r.localeErrors, 0),
        logBytes: reqs.reduce((n, r) => n + r.bytes, 0),
        list: reqs.map((r) => `${r.status} ${r.method} ${r.path}${r.localeErrors ? ` LOCALE ERROR x${r.localeErrors} (${r.lines} lines, ${r.bytes} bytes)` : ''}`),
        other: reqs.flatMap((r) => r.other),
        ...(first ? {firstText: first.text} : {}),
    };
}

/** The language the browser's `currentLocale` cookie holds. */
async function remembered(page) {
    return ((await page.context().cookies()).find((c) => c.name === 'currentLocale') || {}).value || null;
}

module.exports = {T, sleep, flat, WORDS, createOneLanguageContext, watched, remembered};
