// Helpers of walk.js (issue report docs/issues/U45-OJS15-issue-export-dois-window-stays-open.md).
// Requiring this file runs nothing. flat, noticeRecorder, notices and setTar are copied from
// ../datacite-export-without-tar-downloads-nothing/lib.js, clearDeadProxy from
// ../doi-export-invalid-xml-no-message/lib.js, so this folder stays self-contained.
const fs = require('fs');
const path = require('path');

const T = 30_000;
const REPO = path.resolve(__dirname, '../../../../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => String(u).replace(/^https?:\/\/[^/]+/, '');
const configFile = (app) => path.resolve(REPO, app.configFile);

/** Page notices as they appear (they expire before a settled read). Call before the first goto. */
function noticeRecorder(page) {
    return page.context().addInitScript(() => {
        window.__seenNotices = [];
        const sweep = () => {
            document.querySelectorAll('.app__notifications .pkpNotification, .pkp_notification, [role="alert"]').forEach((e) => {
                const t = (e.innerText || '').replace(/\s+/g, ' ').trim();
                if (t && !window.__seenNotices.includes(t)) window.__seenNotices.push(t);
            });
        };
        new MutationObserver(sweep).observe(document, {childList: true, subtree: true, characterData: true});
    });
}

/** The notices that appeared since the last call (one still on screen from before is left out). */
const takeNotices = (page) => page.evaluate(() => {
    const seen = window.__seenNotices || [];
    const fresh = seen.slice(window.__takenNotices || 0);
    window.__takenNotices = seen.length;
    return fresh;
}).catch(() => []);

/**
 * The precondition "the server reaches the agency's site", which holds the schema an export is checked against:
 * the test install's config points `[proxy]` at a dead port, so both keys are emptied, as a team install has them.
 */
function clearDeadProxy(app) {
    const file = configFile(app);
    const before = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, before.replace(/^http_proxy = .*$/m, 'http_proxy = ""').replace(/^https_proxy = .*$/m, 'https_proxy = ""'));
    return fs.readFileSync(file, 'utf8').split('\n').filter((l) => /^https?_proxy =/.test(l));
}

/** Set `[cli] tar` in the fleet's config ('' leaves it empty). Returns the line as written. */
function setTar(app, value) {
    const file = configFile(app);
    const text = fs.readFileSync(file, 'utf8');
    const re = /^(\[cli\][\s\S]*?^)tar\s*=.*$/m;
    if (!re.test(text)) throw new Error(`no [cli] tar line in ${file}`);
    const line = value ? `tar = ${value}` : 'tar =';
    fs.writeFileSync(file, text.replace(re, `$1${line}`));
    return line;
}

module.exports = {T, sleep, flat, rel, noticeRecorder, takeNotices, clearDeadProxy, setTar};
