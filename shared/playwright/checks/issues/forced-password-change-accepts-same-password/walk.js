// Kept walk of issue report docs/issues/pkp-lib-11768-forced-password-change-accepts-same-password.md.
// On PKP's default test dataset:
//   steps (default): `admin` ticks "Change Password" in ccorino's (OMP aclark's) "Edit User"; ccorino
//     signs in, types the current password in all three boxes of the forced "Change Password" page,
//     "OK"; signs out and in again. Then, when signed in, the same three values on Profile ›
//     "Password". With the fix in, the refused form is recorded and then answered with a new password.
//   nb: what the fix must leave alone, on cmontgomerie (OMP bbarnetson), flagged the same way: two new
//     passwords that differ, a wrong current password, then a right change; the next sign-in with the
//     new password; and Profile › "Password" refusing the password in use.
// No assertions: the script records, the reader judges.
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run (main):   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/forced-password-change-accepts-same-password/walk.js [nb]
// 3.5:          prefix both with PKP_E2E_LINE=stable-3_5_0 and use that line's feature
const {forEachApp, launch, signIn, signOut, screen, shot, record, sql} = require('../../../probe');
const L = require('./lib.js');

const nb = process.argv.slice(2).includes('nb');
const NEW = 'ulc2newpassword';

async function flag(app, facts, username) {
    const {page, close} = await launch(app);
    try {
        await signIn(page, 'admin');
        facts.flagTicked = await L.flagForChange(page, app, username);
        await signOut(page);
    } finally {
        await close();
    }
}

async function keep(page, facts, key, value) {
    facts[key] = value;
    record(`lc2-${key}`, await screen(page));
    await shot(page, `lc2-${key}`);
    return value;
}

async function steps(app, facts, stored) {
    const who = L.ACCOUNTS[app.name].flagged;
    const same = `${who}${who}`;
    await flag(app, facts, who);
    facts.s2Stored = stored(who);
    const {page, close} = await launch(app);
    try {
        await keep(page, facts, 's3SignIn', await L.signInAt(page, app, who, same));
        const after = await keep(page, facts, 's4SamePassword', await L.forcedChange(page, {current: same, next: same}));
        facts.s4Stored = stored(who);
        if (!after.forcedForm) await signOut(page);
        const again = await keep(page, facts, 's5SignInAgain', await L.signInAt(page, app, who, same));
        if (again.forcedForm) {
            await keep(page, facts, 's5bNewPassword', await L.forcedChange(page, {current: same, next: NEW}));
            facts.s5bStored = stored(who);
        } else {
            await keep(page, facts, 's6Profile', await L.profileChange(page, app, {current: same, next: same}));
        }
    } finally {
        await close();
    }
}

async function neighbour(app, facts, stored) {
    const who = L.ACCOUNTS[app.name].neighbour;
    const old = `${who}${who}`;
    await flag(app, facts, who);
    const {page, close} = await launch(app);
    try {
        await L.signInAt(page, app, who, old);
        facts.nbMismatch = await L.forcedChange(page, {current: old, next: NEW, repeat: `${NEW}x`});
        facts.nbWrongCurrent = await L.forcedChange(page, {current: 'wrongwrong', next: NEW});
        facts.nbStoredRefused = stored(who);
        await keep(page, facts, 'nbChanged', await L.forcedChange(page, {current: old, next: NEW}));
        facts.nbStoredChanged = stored(who);
        await signOut(page);
        facts.nbSignInNew = await L.signInAt(page, app, who, NEW);
        await keep(page, facts, 'nbProfile', await L.profileChange(page, app, {current: NEW, next: NEW}));
    } finally {
        await close();
    }
}

forEachApp(async (app) => {
    const facts = {app: app.name, line: app.line || 'main', mode: nb ? 'nb' : 'steps'};
    const stored = (u) => sql(app, `select must_change_password from users where username = '${u}'`).trim();
    try {
        await (nb ? neighbour : steps)(app, facts, stored);
    } catch (e) {
        facts.error = String((e && e.stack) || e).slice(0, 1200);
    } finally {
        record(nb ? 'lc2-nb-facts' : 'lc2-facts', facts);
        console.log(JSON.stringify(facts, null, 1));
    }
});
