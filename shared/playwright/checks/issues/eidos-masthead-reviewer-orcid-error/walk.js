// Issue report docs/issues/U76-A37-eidos-masthead-reviewer-orcid-error.md (U76 A37): under the
// Eidos theme, "Editorial Masthead" answers a server error once it credits a reviewer who has a
// verified ORCID iD. Takes the report's Steps through the screens on PKP's default test dataset
// (a dataset fleet, harness.md "Dataset fleets"). OJS only (Eidos is a journal's theme).
//   preconditions  the report's two SQL statements: Julie Janssen's ORCID iD as ORCID's sign-in
//                  stores it (AuthorizeUserData::getOrcidOAuthAccessData()); her completed review
//                  of submission 13 moved into last calendar year
//   steps 1–3      as `rvaca`: Plugins › "Theme Plugins" › tick "Eidos"; Appearance › "Theme" ›
//                  "Eidos", "Save"; Appearance › "Editorial Masthead" › tick "Enable listing of
//                  reviewers on the masthead", "Save"
//   step 4         signed out: the journal's "Editorial Masthead" page
//   control        `rvaca` chooses "Default Theme"; signed out, the same page
//   `neighbour` as the script's argument, on a fresh reset (the fix's reach; read with the fix in
//   and out): the same without the ORCID precondition: Julie Janssen listed with no iD.
// A line without Eidos (3.5 and older) records the "Theme Plugins" rows and stops.
//
// Reset first:  npm run fleet-prep -- --feature issues-ir1214d --dataset 8 --reset
// Run (main):   PROBE_FEATURE=issues-ir1214d PROBE_AGENT=ir1214d node bin/probe.js ojs shared/playwright/checks/issues/eidos-masthead-reviewer-orcid-error/walk.js [neighbour]
// Facts: .reports/<feature>/<agent>/a37-facts[-<run>]-ojs.json (a37-nb-facts for the neighbour)
const {forEachApp, launch, signIn, signOut, screen, shot, record, sql} = require('../../../probe');
const L = require('./lib');

const NEIGHBOUR = process.argv[2] === 'neighbour';

const ORCID_SQL = `insert into user_settings (user_id, locale, setting_name, setting_value)
select u.user_id, '', s.name, s.value from users u, (values
  ('orcid', 'https://sandbox.orcid.org/0000-0002-1825-0097'),
  ('orcidIsVerified', '1'),
  ('orcidAccessToken', 'an-access-token-from-orcid'),
  ('orcidAccessScope', '/authenticate'),
  ('orcidRefreshToken', 'a-refresh-token-from-orcid'),
  ('orcidAccessExpiresOn', '2046-10-03 12:00:00')
) as s(name, value) where u.username = 'jjanssen'`;

const LAST_YEAR_SQL = `update review_assignments set date_completed = date_trunc('year', now()) - interval '6 months'
where submission_id = 13 and reviewer_id = (select user_id from users where username = 'jjanssen')`;

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset n --reset)');
    if (app.name !== 'ojs') {
        console.log(`[a37] ${app.name}: no Eidos theme; skipped`);
        return;
    }
    const ctx = app.contextPath;
    const name = NEIGHBOUR ? 'a37-nb-facts' : 'a37-facts';
    const fact = (k, v) => { record(name, {[k]: v}, {merge: true}); console.log('[a37]', k, JSON.stringify(v).slice(0, 3000)); };
    const snap = async (page, key) => {
        record(`${name}-${key}`, await screen(page).catch((e) => ({url: page.url(), screenError: L.flat(e.message, 300)})));
        await shot(page, `${name}-${key}`).catch(() => {});
    };
    const step = async (key, fn) => {
        try {
            const v = await fn();
            fact(key, v);
            return v;
        } catch (e) {
            fact(key, {error: L.flat(e.message, 600)});
            return null;
        }
    };
    fact('run', {line: app.line || 'main', mode: NEIGHBOUR ? 'neighbour' : 'steps', at: new Date().toISOString()});

    // Preconditions.
    if (!NEIGHBOUR) {
        sql(app, ORCID_SQL);
    }
    sql(app, LAST_YEAR_SQL);
    fact('preconditions', {
        jjanssenOrcid: sql(app, "select s.setting_name || '=' || s.setting_value from user_settings s join users u using (user_id) where u.username = 'jjanssen' and s.setting_name like 'orcid%' order by 1").split('\n').filter(Boolean),
        review: sql(app, "select ra.submission_id || '|' || ra.stage_id || '|' || ra.date_completed from review_assignments ra join users u on u.user_id = ra.reviewer_id where u.username = 'jjanssen' and ra.date_completed is not null"),
    });

    // Steps 1–3.
    {
        const {page, close} = await launch(app);
        try {
            await signIn(page, 'rvaca', {contextPath: ctx});
            const tick = await step('1 rvaca ticks Eidos', () => L.tickEidos(page, app));
            await snap(page, 'plugins');
            if (!tick || !tick.listed) {
                fact('stop', 'no "Eidos" row under "Theme Plugins" on this line: the steps cannot be taken');
                return;
            }
            await step('2 rvaca chooses Eidos, Save', () => L.setTheme(page, app, 'Eidos'));
            await snap(page, 'theme-eidos');
            await step('3 rvaca ticks "Enable listing of reviewers on the masthead", Save', () => L.listReviewers(page, app));
            await snap(page, 'masthead-settings');
            await signOut(page);
        } finally {
            await close();
        }
    }

    // Step 4: signed out, the "Editorial Masthead" page.
    {
        const {page, close} = await launch(app);
        try {
            await step('4 visitor opens "Editorial Masthead" (Eidos)', () => L.openMasthead(page, app));
            await snap(page, 'masthead-eidos');
        } finally {
            await close();
        }
    }

    if (NEIGHBOUR) return;

    // Control: "Default Theme", the same page.
    {
        const {page, close} = await launch(app);
        try {
            await signIn(page, 'rvaca', {contextPath: ctx});
            await step('control rvaca chooses Default Theme, Save', () => L.setTheme(page, app, 'Default Theme'));
            await signOut(page);
            await step('control visitor opens "Editorial Masthead" (Default Theme)', () => L.openMasthead(page, app));
            await snap(page, 'masthead-default');
        } finally {
            await close();
        }
    }
});
