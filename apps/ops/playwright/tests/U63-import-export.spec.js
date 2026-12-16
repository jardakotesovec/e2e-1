// @ts-check
/**
 * @file playwright/tests/U63-import-export.spec.js
 *
 * Import & export — OPS suite, one test per canonical scenario the spec
 * runs on a preprint server: S1–S4 (common), in the preprint server's own
 * words (the Preprint Server Manager, the "Export Preprints" tab, list
 * and button, the "Production" stage the seeded preprints wait in). S5–S6
 * are {OJS OMP} and S7–S10 {OJS}: a preprint server has no "Users XML
 * Plugin", no PubMed and no DOAJ tool, which S1's control reads on the
 * server's own Tools list (its two lines alone). S1's Editor bullet and
 * "DOAJ Plugin" bullet are the journal's and the press's (a preprint
 * server has no Editor role and no DOAJ tool), S3's "Export Issues" and
 * ONIX bullets the journal's and the press's (the ONIX reminder is read
 * absent), S4's unknown-issue and unknown-series bullets likewise. S11–S13
 * are {OJS OMP} and {OJS}. S14 (sections in a Native XML file, Rules 12a,
 * 16b, 20) runs without its {OJS} bullets: the issue export and the four
 * issue files are the journal's (a preprint server has no issues).
 * Everything runs in the parallel `ops` project: every scenario reads its
 * own scratch server or the seeded one, and nothing here scans globally.
 * Spec: docs/specs/U63-import-export.md
 *
 * Deliberately NOT covered (register IDs from the spec's Findings register;
 * a 🐞 is never asserted as the contract, a ❓ is parked, not a gap; the
 * spec's Coverage section is the record of everything else left out):
 * - A8: S4's and S14's "Errors occured:" lines are left unread, S4's
 *   no-Country and no-email lines and S14's refusal and no-Country lines
 *   aside.
 * - A10: S3 reads the posted preprint's absence under "Production" only.
 * - A1, A4, A6, A7, A11–A16, A19–A26, A29: not on these scenarios' paths.
 * - OJS1, OJS2, OJS4–OJS15: the journal's. OMP1–OMP6: the press's.
 *
 * Seeding (footnote sc): S2 reads `publicknowledge` with the OPS roster
 * (`assistant.rita` is the Editorial Board Member; a preprint server has
 * no Reviewer); every other scenario seeds its own scratch servers with
 * `POST scenarios/context` (a principal contact, a throwaway Preprint
 * Server Manager named in both servers of S4, whose two servers also
 * take `metadata` with the three statements at "request") and `POST
 * scenarios/submission` (`galleys[]` with `preprint.pdf`, `published`). A
 * seeded preprint without `published` is submitted and waits in
 * Production; its submitter's contributor entry has no Country
 * (seed-facts). Two test-side workarounds the footnote names: S4's three
 * statements are put on A's preprint with the publication page's own PUT,
 * sent from the manager's session, since no submission key sets
 * `dataAvailability` or `fundingStatement` (`putPublication`), and S4's
 * "Organization or group" and "Anonymous" contributors of "Puffin colony
 * notes" (the submitter's record, Ada Lovelace, seeded with her ORCID iD
 * through `author`) are added through the contributors API, since
 * `contributors[]` makes a Person alone (`addContributor`; footnote sc).
 * The files S4 imports are written by the test into its own output
 * folder from the exports it made on screen, "Kea notes" included.
 * S14 seeds A with `sections[]` ("Preprints" as `PRE`, the default
 * section renamed to itself, and "Nabbed Notes" as `NAB`), "Numbat notes"
 * `published` in `NAB` and a throwaway "Gecko notes" in "Preprints" by
 * Ada Lovelace (no Country); then NAB's `abbrev` rows are deleted from
 * `section_settings`, the state no screen makes (Rule 16b; footnote sc),
 * through the app's own query builder in the PHP CLI (`tools/bootstrap.php`,
 * PRINCIPLES D8, as the U62 suites read `versions`), since no scenario key
 * or test fixture does it. Its "Gecko notes"/"Mink notes" file is written
 * from A's export of "Gecko notes": the `<preprint>` twice under one
 * `<preprints>` root, the second titled "Mink notes" with `section_ref`
 * "ZZZ" (footnote sc).
 * Scratch names carry the test's tag.
 *
 * Every absence is read settled (the list's own fetch, the landing after
 * an action) and paired with a positive control taken the same way (M4,
 * M6); the mail catcher's silence is bounded by a message the test asks
 * for (A8). No results tab is ever pressed again (spec Rule 9: it would
 * import the file once more). Waits are web-first or bounded by the
 * screen's own answer (A5).
 */
const fs = require('fs');
const {execFileSync} = require('child_process');
const {test, expect} = require('../support/fixtures.js');
const {LoginPage} = require('../../../../shared/playwright/pages/LoginPage.js');
const {WorkflowPage} = require('../../../../shared/playwright/pages/WorkflowPage.js');
const {EditorialDashboardPage} = require('../pages/EditorialDashboardPage.js');
const {GalleyFilesPage} = require('../pages/SubmissionFilesPages.js');
const {PublicationScreen} = require('../pages/PublicationPages.js');
const {ContributorsScreen} = require('../pages/ContributorPages.js');
const {SectionsTab} = require('../../../../shared/playwright/pages/SectionsPages.js');
const {
    ToolsPage,
    NativeXmlPage,
    sideMenuEntry,
    expectSideMenu,
    deniedSentence,
    resultLines,
    nativeWithUnknownElement,
    putPublication,
    addContributor,
    nativeWithContributorsEdited,
    authorsInFile,
    whole,
    loose,
    nativeWithUnknownSection,
} = require('../../../../shared/playwright/pages/ImportExportPages.js');

const T = 30_000;
const SERVER = 'publicknowledge';

// ---- the OPS words ------------------------------------------------------------------
/** Native XML Plugin's labels on a preprint server (Fields). */
const NATIVE = {exportTab: 'Export Preprints', exportButton: 'Export Preprints', importResults: 'Import Results'};
/** The Tools list's lines, in no fixed order (Rule 2; Fields; T-ojs-2). */
const TOOL_LINES = [
    'Crossref XML Export Plugin: Export preprint metadata in Crossref XML format.',
    "Native XML Plugin: Import and export submissions in OPS's native XML format.",
];
const TOOL_NAMES = TOOL_LINES.map((l) => l.slice(0, l.indexOf(':')));
/** The journal's and the press's tools a preprint server does not list (Purpose; Fields). */
const NOT_LISTED = ['Users XML Plugin', 'DOAJ Export Plugin', 'PubMed XML Export Plugin', 'DataCite Export/Registration Plugin'];
const NATIVE_TABS = ['Import', 'Export Preprints'];
const EXPORTED = 'The export completed successfully. Download the exported file from the button below.';
const IMPORTED = 'The import completed successfully. The following items were imported:';
const FAILED = 'The process failed. Check below for errors/warnings.';
const ONIX_REMINDER = /missing some required information for ONIX metadata/;
const PREPRINT_LABELS = {publicationGroup: 'Preprint'};

const OKAPI = 'Okapi field notes';
const QUOKKA = 'Quokka survey';
const AXOLOTL = 'Axolotl limb memory';
const WOMBAT = 'Wombat notes';
const PUFFIN = 'Puffin colony notes';
const KEA = 'Kea notes';
/** Ada Lovelace's ORCID iD on "Puffin colony notes" (S4, footnote sc). */
const ORCID = 'https://orcid.org/0000-0002-1825-0097';
const GALLEY = 'PDF';
const PREPRINT_FILE = 'preprint.pdf';

/** S4's three statements: the setting, the field (page, form, name, label) and A's text (Rule 20a). */
const STATEMENT_METADATA = {plainLanguageSummary: 'request', dataAvailability: 'request', fundingStatement: 'request'};
const STATEMENT_HTML =
    '<p>Okapi <strong>notes</strong> <em>in the field</em>, see <a href="https://pkp.sfu.ca">PKP</a> &amp; more</p>';
const STATEMENT_TEXT = 'Okapi notes in the field, see PKP & more';
const STATEMENTS = [
    {page: 'Title & Abstract', form: 'titleAbstract', name: 'plainLanguageSummary', label: 'Plain Language Summary'},
    {page: 'Data', form: 'dataAvailability', name: 'dataAvailability', label: 'Data Availability Statement'},
    {page: 'Funding', form: 'fundingStatement', name: 'fundingStatement', label: 'Funding Statement'},
];
/** Rule 12's line for a contributor with no Country ({name}: the given name the app prints). */
const NO_COUNTRY = (givenName) => `The author ${givenName} does not have a country.`;
/** Rule 12b's line for a contributor with no email ({name}: the given name the app prints). */
const NO_EMAIL = (givenName) => `The author ${givenName} does not have an email.`;

/** Unique per-run tag: single alphanumeric token, feature + scenario + app + worker. */
function makeTag(scenario, testInfo) {
    return `u63${scenario}opw${testInfo.parallelIndex}${Math.random().toString(36).slice(2, 8)}`;
}

/** A throwaway account's address (users.md: `<username>@mail.test`). */
const mailOf = (username) => `${username}@mail.test`;

/** A throwaway account for `createContext`'s `users[]`. */
function user(username, givenName, familyName, roles) {
    return {username, givenName, familyName, email: mailOf(username), roles};
}

/** A scratch server's principal contact (footnote sc). */
const contact = (tag) => ({contactName: 'Pat Contact', contactEmail: mailOf(`${tag}pc`), country: 'CA'});

/** A page as `username`. */
async function pageAs(asUser, username) {
    return (await asUser(username)).newPage();
}

/** A browser with nobody signed in (an explicit empty state, patterns.md lesson 8). */
async function freshPage(browser, baseURL) {
    const context = await browser.newContext({baseURL, storageState: {cookies: [], origins: []}});
    return context.newPage();
}

/**
 * The mail catcher's silence for `others`, bounded by a positive control:
 * a password reset for the server's own manager, asked on the server's
 * "Forgot your password?" page after the actions (A8). The manager's inbox
 * then holds that one message and nothing else.
 */
async function expectNoMailBesidesControl(browser, baseURL, pkpMail, tag, manager, others) {
    const visitor = await freshPage(browser, baseURL);
    await visitor.goto(`/index.php/${tag}/login/lostPassword`);
    await visitor.locator('form#lostPasswordForm input#email').fill(mailOf(manager));
    await visitor.locator('form#lostPasswordForm').getByRole('button', {name: 'Reset Password'}).click();
    await pkpMail.find({to: mailOf(manager), subject: 'Password Reset Confirmation'});
    expect(await pkpMail.count({to: mailOf(manager)}), 'the manager received the control alone').toBe(1);
    for (const other of others) {
        expect(await pkpMail.count({to: mailOf(other)}), `no mail to ${other}`).toBe(0);
    }
    await visitor.context().close();
}

/**
 * The sidebar's global search on a server's Dashboard (every status);
 * resolves once the list answered the phrase.
 */
async function dashboardSearch(dashboard, phrase) {
    const answered = dashboard.page.waitForResponse(
        (r) => /\/api\/v1\/_submissions/.test(r.url()) && r.url().includes(`searchPhrase=${encodeURIComponent(phrase)}`),
        {timeout: T}
    );
    await dashboard.globalSearch(phrase);
    await answered;
}

// ---- S14: sections in a Native XML file ----------------------------------------------
const NUMBAT = 'Numbat notes';
const GECKO = 'Gecko notes';
const MINK = 'Mink notes';
const NABBED = 'Nabbed Notes';
/** Rule 16b's line on a preprint server (heading "Preprint"). */
const NO_ABBREV_LINE = (title, section) =>
    `The preprint "${title}" was exported without a section because its section "${section}" does not have an abbreviation. Add an abbreviation to the section and export the preprint again.`;
/** Rule 12a's two refusals on a preprint server. */
const NO_SECTION_LINE = (title) => `Nothing was imported because the preprint "${title}" does not have a section.`;
const UNKNOWN_SECTION_LINE = (abbrev, title) => `Nothing was imported because the section "${abbrev}" of the preprint "${title}" does not exist.`;

/**
 * Delete a section's `abbrev` rows (every locale) on a scratch server,
 * found by its abbreviation, through the app's own query builder in the
 * PHP CLI (PRINCIPLES D8; the same bootstrap the U62 suites read
 * `versions` through). The state no screen makes (Rule 16b: the section
 * window refuses "Save" with the box empty). Returns the rows deleted.
 *
 * @param {number} serverId
 * @param {string} abbrev letters only
 */
function deleteSectionAbbrev(serverId, abbrev) {
    if (!Number.isInteger(serverId) || !/^[A-Z]+$/.test(abbrev)) throw new Error(`deleteSectionAbbrev: unexpected ${serverId} ${abbrev}`);
    const out = execFileSync(
        'php',
        [
            '-r',
            `require 'tools/bootstrap.php'; $db = \\Illuminate\\Support\\Facades\\DB::class; ` +
                `$ids = $db::table('sections')->join('section_settings', 'section_settings.section_id', '=', 'sections.section_id')` +
                `->where('sections.server_id', ${serverId})->where('section_settings.setting_name', 'abbrev')->where('section_settings.setting_value', '${abbrev}')` +
                `->pluck('sections.section_id')->unique()->values()->all(); ` +
                `$n = count($ids) === 1 ? $db::table('section_settings')->where('section_id', $ids[0])->where('setting_name', 'abbrev')->delete() : 0; ` +
                `echo "\\n" . json_encode(['sections' => $ids, 'deleted' => $n]);`,
        ],
        {cwd: process.env.PKP_APP_ROOT, env: process.env, encoding: 'utf8', timeout: 60_000}
    );
    const result = JSON.parse(out.trim().split('\n').pop() || 'null');
    if (!result || result.sections.length !== 1) throw new Error(`deleteSectionAbbrev(${serverId}, ${abbrev}): ${out}`);
    return result.deleted;
}

/** A results panel's text from `lines` in order, any space between words. */
function inOrder(...lines) {
    return new RegExp(lines.map(loose).join('[\\s\\S]*?'));
}

test.describe('Import & export', () => {
    test("S1: the Tools page, its list and a tool's page", async ({asUser, opsApi}, testInfo) => {
        test.setTimeout(120_000);
        const tag = makeTag('s1', testInfo);
        const manager = `${tag}mg`;
        await opsApi.createContext({tag, context: contact(tag), users: [user(manager, 'Mona', 'Manager', ['manager'])]});
        const page = await pageAs(asUser, manager);
        const tools = new ToolsPage(page, tag);

        // The Tools page from the side menu: "Import/Export" (open) and
        // "Permissions" (Rule 1).
        await page.goto(`/index.php/${tag}/dashboard/editorial`);
        await expectSideMenu(page);
        await sideMenuEntry(page, 'Tools').click();
        await expect(page).toHaveURL(new RegExp(`/index\\.php/${tag}/management/tools`));
        await tools.expectLoaded();
        await expect(tools.tabs()).toHaveText(['Import/Export', 'Permissions']);
        await expect(tools.tab('Import/Export')).toHaveAttribute('aria-selected', 'true');

        // The list: one line per tool, its name a link, then a colon and its
        // description, the preprint server's two lines (Rule 2; Fields).
        await tools.expectLineSet(TOOL_LINES);
        for (const name of TOOL_NAMES) {
            await expect(tools.toolLink(name), name).toBeVisible();
        }

        // Control: no "Users XML Plugin" line (nor the journal's other
        // tools); the list holds its two lines alone, read beside them
        // (Purpose; Fields).
        await expect(tools.line('Native XML Plugin')).toBeVisible();
        for (const name of NOT_LISTED) {
            await expect(tools.line(name), name).toHaveCount(0);
            await expect(tools.toolLink(name), name).toHaveCount(0);
        }
        await expect(tools.lines()).toHaveCount(TOOL_LINES.length);

        // A tool's page: heading, trail, the tabs "Import" (open) and "Export
        // Preprints", the "Import" box; the trail's "Tools" returns (Rules 4,
        // 7; Fields).
        await tools.openTool('Native XML Plugin');
        const native = new NativeXmlPage(page, tag, NATIVE);
        await expect(native.trail()).toHaveText(/^\s*Tools\s*\/\s*Native XML Plugin\s*$/);
        await expect(native.trailToolsLink()).toBeVisible();
        await native.expectTabs(NATIVE_TABS);
        await native.expectSelected('Import');
        await expect(native.uploadHeading()).toBeVisible();
        await expect(native.uploadButton()).toBeVisible();
        await expect(native.dropHint()).toBeVisible();
        await expect(native.importButton()).toBeVisible();
        await native.trailToolsLink().click();
        await tools.expectLoaded();
        await tools.expectLineSet(TOOL_LINES);
    });

    test('S2: roles kept off the Tools page', async ({browser, baseURL, asUser}) => {
        test.setTimeout(120_000);
        const toolsUrl = `/index.php/${SERVER}/management/tools`;
        const nativeUrl = `/index.php/${SERVER}/management/importexport/plugin/NativeImportExportPlugin`;

        // The Section Editor (the server's Moderator): no "Tools" in the side
        // menu (its other entries on screen); both addresses answer the
        // access-denied page (Actors rows 1–2).
        const ana = await pageAs(asUser, 'sectioneditor.ana');
        await ana.goto(`/index.php/${SERVER}/user/profile`);
        await expectSideMenu(ana);
        await expect(sideMenuEntry(ana, 'Start A New Submission')).toHaveCount(1);
        await expect(sideMenuEntry(ana, 'Tools')).toHaveCount(0);
        for (const url of [toolsUrl, nativeUrl]) {
            await ana.goto(url);
            await expect(deniedSentence(ana), url).toBeVisible();
        }

        // Editorial Board Member, Author, Reader: the same page at both
        // addresses (Actors rows 1–2).
        for (const username of ['assistant.rita', 'author.alex', 'reader.rosa']) {
            const page = await pageAs(asUser, username);
            for (const url of [toolsUrl, nativeUrl]) {
                await page.goto(url);
                await expect(deniedSentence(page), `${username} at ${url}`).toBeVisible();
                await expect(page.locator('.pkp_page_importexport_plugins'), `${username} at ${url}`).toHaveCount(0);
            }
        }

        // Signed out: the Login page (Actors row 1).
        const visitor = await freshPage(browser, baseURL);
        await visitor.goto(toolsUrl);
        await expect(visitor).toHaveURL(/\/login/);
        await new LoginPage(visitor).expectForm();
        await visitor.context().close();

        // Control: the Preprint Server Manager opens both (Actors rows 1–2).
        const maya = await pageAs(asUser, 'manager.maya');
        const tools = new ToolsPage(maya, SERVER);
        await tools.goto();
        await expect(tools.tab('Import/Export')).toHaveAttribute('aria-selected', 'true');
        await expect(tools.line('Native XML Plugin')).toBeVisible();
        const native = new NativeXmlPage(maya, SERVER, NATIVE);
        await native.goto();
        await native.expectSelected('Import');
    });

    test('S3: exporting submissions', async ({asUser, opsApi, appContext}, testInfo) => {
        test.setTimeout(180_000);
        const tag = makeTag('s3', testInfo);
        const manager = `${tag}mg`;
        const ada = `${tag}al`;
        await opsApi.createContext({
            tag,
            context: contact(tag),
            users: [user(manager, 'Mona', 'Manager', ['manager']), user(ada, 'Ada', 'Lovelace', ['author'])],
        });
        const okapi = await opsApi.createSubmission({tag: `${tag}ok`, context: tag, submitter: ada, title: OKAPI});
        await opsApi.createSubmission({tag: `${tag}qu`, context: tag, submitter: ada, title: QUOKKA});
        await opsApi.createSubmission({
            tag: `${tag}ax`,
            context: tag,
            submitter: ada,
            title: AXOLOTL,
            galleys: [{label: GALLEY, file: PREPRINT_FILE}],
            published: true,
        });
        const page = await pageAs(asUser, manager);
        const native = new NativeXmlPage(page, tag, NATIVE);
        const list = native.list;

        // The export tab: the list titled "Preprints" with its search box and
        // "Filters"; three lines, each a box, the title and "View"; "Select
        // All" and "Export Preprints" under it (Rule 14; Fields). No ONIX
        // reminder on a preprint server, read beside the list's title
        // (Rule 19).
        await native.goto();
        await native.openExportTab();
        await expect(list.title()).toHaveText('Preprints');
        await expect(list.searchBox()).toBeVisible();
        await expect(list.filtersButton()).toBeVisible();
        await list.expectTitles([OKAPI, QUOKKA, AXOLOTL]);
        for (const title of [OKAPI, QUOKKA, AXOLOTL]) {
            await expect(list.box(title), title).not.toBeChecked();
            await expect(list.viewLink(title), title).toBeVisible();
        }
        await expect(list.selectButton()).toHaveText('Select All');
        await expect(list.exportButton()).toBeVisible();
        await expect(list.panel.getByText(ONIX_REMINDER)).toHaveCount(0);

        // "Select All": every line ticked, "Select None"; pressed, every line
        // unticked (Rule 15).
        await list.selectButton().click();
        for (const title of [OKAPI, QUOKKA, AXOLOTL]) await expect(list.box(title), title).toBeChecked();
        await expect(list.selectButton()).toHaveText('Select None');
        await list.selectButton().click();
        for (const title of [OKAPI, QUOKKA, AXOLOTL]) await expect(list.box(title), title).not.toBeChecked();
        await expect(list.selectButton()).toHaveText('Select All');

        // Exporting two: "Export Submissions Results" with the sentence and
        // "Download Exported File"; the file holds the two (Rule 16).
        await list.box(OKAPI).check();
        await list.box(AXOLOTL).check();
        const results = await list.pressExport(native);
        await expect(results).toContainText(EXPORTED);
        await expect(native.downloadButton(results)).toBeVisible();
        const file = await native.download(results);
        expect(file.name).toMatch(/\.xml$/);
        expect(file.text).toContain(OKAPI);
        expect(file.text).toContain(AXOLOTL);

        // "Close": the tab goes; "Export Preprints" shows (Fields).
        await native.closeResultsTab('Export Submissions Results');
        await native.expectTabs(NATIVE_TABS);
        await native.expectSelected('Export Preprints');

        // "Filters": the panel's groups; "Production" alone under "Stages"
        // (the journal's stages read absent beside it), "Days since last
        // activity" with "Add filter", the section's line; "Production"
        // pressed lists the two unposted preprints (Rule 14a; Fields). The
        // posted one matches no stage (A10, read as the list's set).
        await list.expectLoaded();
        await list.openFilters();
        await expect(list.sidebarHeadings()).toHaveText(['Stages', 'Activity', 'Sections']);
        await expect(list.filterButton('Production')).toBeVisible();
        for (const stage of ['Submission', 'Review', 'Internal Review', 'External Review', 'Copyediting']) {
            await expect(list.filterButton(stage), stage).toHaveCount(0);
        }
        await expect(list.addActivityFilterButton()).toBeVisible();
        await expect(list.sidebar().getByRole('slider', {name: 'Days since last activity', exact: true})).toBeVisible();
        await expect(list.filterButton('Preprints')).toBeVisible();
        await list.pressFilter('Production');
        await list.expectTitles([OKAPI, QUOKKA]);

        // Search: typed, nothing changes until Enter; Enter: "Okapi field
        // notes" alone; its "View" opens its workflow (Rule 14).
        const searched = [];
        page.on('request', (r) => {
            if (/\/api\/v1\/submissions\?/.test(r.url()) && r.url().includes('searchPhrase=')) searched.push(r.url());
        });
        await list.typeSearch('Okapi');
        await expect(list.searchBox()).toHaveValue('Okapi');
        await list.expectTitles([OKAPI, QUOKKA]);
        expect(searched, 'no search sent before Enter').toEqual([]);
        await list.commitSearch();
        await list.expectTitles([OKAPI]);
        await list.viewLink(OKAPI).click();
        const workflow = new WorkflowPage(page, tag, {appContext, labels: PREPRINT_LABELS});
        await workflow.expectOpen(okapi.submissionId);
        await expect(workflow.titleLine()).toContainText(OKAPI);

        // Control: the downloaded file holds no "Quokka survey", which was not
        // ticked (Rule 16).
        expect(file.text).not.toContain(QUOKKA);
    });

    test('S4: importing submissions from another journal', async ({browser, baseURL, asUser, opsApi, pkpMail, appContext}, testInfo) => {
        test.setTimeout(300_000);
        const tag = makeTag('s4', testInfo);
        const a = `${tag}a`;
        const b = `${tag}b`;
        const manager = `${tag}mg`;
        const ada = `${tag}al`;
        await opsApi.createContext({
            tag: a,
            context: contact(a),
            metadata: STATEMENT_METADATA,
            users: [user(manager, 'Mona', 'Manager', ['manager']), user(ada, 'Ada', 'Lovelace', ['author'])],
        });
        await opsApi.createContext({
            tag: b,
            context: contact(b),
            metadata: STATEMENT_METADATA,
            users: [{username: manager, roles: ['manager']}],
        });
        const okapi = await opsApi.createSubmission({
            tag: `${a}ok`,
            context: a,
            submitter: ada,
            title: OKAPI,
            galleys: [{label: GALLEY, file: PREPRINT_FILE}],
        });
        // "Puffin colony notes": Ada Lovelace with her ORCID iD as the
        // submitter's contributor record; its "Organization or group" and
        // "Anonymous" contributors are added below through the contributors
        // API (footnote sc).
        const puffin = await opsApi.createSubmission({
            tag: `${a}pf`,
            context: a,
            submitter: ada,
            title: PUFFIN,
            galleys: [{label: GALLEY, file: PREPRINT_FILE}],
            author: {orcid: ORCID, orcidIsVerified: false},
        });
        const page = await pageAs(asUser, manager);
        // Dashboard reads go through a second page, so the Native page's
        // upload box keeps its file between the imports (Rule 8).
        const side = await page.context().newPage();

        // A's file: "Okapi field notes", its three statements put on it
        // first (footnote sc), exported and downloaded (Rule 16).
        const nativeA = new NativeXmlPage(page, a, NATIVE);
        await nativeA.goto();
        const put = await putPublication(page, a, okapi, Object.fromEntries(STATEMENTS.map((f) => [f.name, {en: STATEMENT_HTML}])));
        expect(put.status, `the publication's PUT: ${JSON.stringify(put.body).slice(0, 300)}`).toBe(200);
        for (const f of STATEMENTS) expect(put.body[f.name], f.name).toEqual({en: STATEMENT_HTML});
        for (const contributor of [
            {contributorType: 'ORGANIZATION', organizationName: {en: 'Puffin Trust'}, country: 'CA'},
            {contributorType: 'ANONYMOUS'},
        ]) {
            const added = await addContributor(page, a, puffin, contributor);
            expect(added.status, `${contributor.contributorType} added: ${JSON.stringify(added.body).slice(0, 300)}`).toBe(200);
        }
        await nativeA.openExportTab();
        await nativeA.list.box(OKAPI).check();
        const exported = await nativeA.list.pressExport(nativeA);
        const file = await nativeA.download(exported);
        expect(file.name).toMatch(/\.xml$/);
        const okapiFile = testInfo.outputPath('okapi-from-a.xml');
        fs.writeFileSync(okapiFile, file.text);
        // The file the format refuses, written from A's (footnote sc).
        const wombatFile = testInfo.outputPath('wombat-unknown-element.xml');
        fs.writeFileSync(wombatFile, nativeWithUnknownElement(file.text, {element: 'preprint', from: OKAPI, to: WOMBAT}));

        // Choosing the file on B's "Import": its name in the box and "Change
        // File" (Rule 8).
        const nativeB = new NativeXmlPage(page, b, NATIVE);
        await nativeB.goto();
        await nativeB.expectSelected('Import');
        await nativeB.upload(okapiFile);
        await expect(nativeB.importForm()).toContainText('okapi-from-a.xml');
        await expect(nativeB.changeFileButton()).toBeVisible();

        // "Import": "Import Results" with the success text and the line
        // ""{number}" - "Okapi field notes"" (Rules 9, 10). A8's other error
        // lines are left unread.
        const imported = await nativeB.pressImport();
        await expect(imported).toContainText(IMPORTED);
        const itemLine = resultLines(imported).filter({hasText: new RegExp(`^\\s*"\\d+" - "${OKAPI}"\\s*$`)});
        await expect(itemLine).toHaveCount(1);
        const number = Number(((await itemLine.innerText()).match(/"(\d+)"/) || [])[1]);
        expect(number).toBeGreaterThan(0);

        // The contributor with no Country: among the lines under the success
        // text, "The author Ada does not have a country." (Rule 12).
        await expect(resultLines(imported).filter({hasText: new RegExp(`^\\s*${NO_COUNTRY('Ada').replace(/\./g, '\\.')}\\s*$`)})).toHaveCount(1);

        // B's Dashboard: "Okapi field notes" under that number in
        // "Production", the stage it had in A; its workflow shows the
        // contributor and, on the "Galleys" page, its file's galley (Rule 10).
        const dashB = new EditorialDashboardPage(side, b);
        await dashB.goto();
        await dashboardSearch(dashB, 'Okapi');
        const row = dashB.row(OKAPI);
        await expect(row).toHaveCount(1);
        await expect(row.getByRole('cell').first()).toHaveText(new RegExp(`^\\s*${number}\\s*$`));
        await expect(dashB.stageCell(row)).toContainText('Production');
        const workflow = new WorkflowPage(side, b, {appContext, labels: PREPRINT_LABELS});
        await workflow.gotoEditorial(number);
        await expect(workflow.contributorsLine()).toContainText('Lovelace');
        await workflow.selectPage('Galleys');
        await expect(new GalleyFilesPage(side, workflow).galleyRow(GALLEY)).toBeVisible({timeout: T});

        // The three statements on the copy's publication pages: "Plain
        // Language Summary" ("Title & Abstract"), "Data Availability
        // Statement" ("Data") and "Funding Statement" ("Funding") each read
        // as in A, the bold, the italics, the link and "&" included (Rule 20a).
        const publication = new PublicationScreen(side);
        for (const f of STATEMENTS) {
            await publication.openPage(f.page);
            await expect(publication.fieldWrapper(f.form, f.name, 'en'), f.label).toContainText(f.label);
            const body = publication.richTextBody(f.form, f.name, 'en');
            await expect(body, f.label).toHaveText(STATEMENT_TEXT, {timeout: T});
            await expect(body.locator('strong'), f.label).toHaveText('notes');
            await expect(body.locator('em'), f.label).toHaveText('in the field');
            await expect(body.locator('a[href="https://pkp.sfu.ca"]'), f.label).toHaveText('PKP');
        }

        // A file that does not match the format: "The process failed…", then
        // "Errors occured:" and "Validation errors:", each with lines; no
        // "Wombat notes" on B's Dashboard, read beside "Okapi field notes"
        // (Rule 11).
        await nativeB.openTab('Import');
        await expect(nativeB.changeFileButton()).toBeVisible();
        await nativeB.upload(wombatFile);
        const failed = await nativeB.pressImport();
        await expect(nativeB.tabsNamed(NATIVE.importResults)).toHaveCount(2);
        await expect(failed).toContainText(FAILED);
        await expect(failed).toHaveText(/The process failed\. Check below for errors\/warnings\.\s*Errors occured:\s*\S[\s\S]*Validation errors:\s*\S/);
        await expect(failed.locator('h2').filter({hasText: /^\s*Validation errors:\s*$/}).locator('+ ul > li').first()).toBeVisible();
        await dashB.goto();
        await dashboardSearch(dashB, 'Okapi');
        await expect(dashB.row(OKAPI).first()).toBeVisible();
        await dashboardSearch(dashB, 'Wombat');
        await expect(dashB.row(WOMBAT)).toHaveCount(0);

        // Contributors of three types: A's "Puffin colony notes" ticked alone
        // on "Export Preprints" and imported into B: the success text and its
        // line, and no "The author Puffin Trust does not have an email."
        // (Rule 12b), the item line its positive control in the same settled
        // panel; its other lines are left unread (A8). A's export tab is
        // read on the second page, so B's upload box keeps its file.
        const nativeA2 = new NativeXmlPage(side, a, NATIVE);
        await nativeA2.goto();
        await nativeA2.openExportTab();
        await nativeA2.list.box(PUFFIN).check();
        const puffinExported = await nativeA2.list.pressExport(nativeA2);
        const puffinXml = (await nativeA2.download(puffinExported)).text;
        const puffinFile = testInfo.outputPath('puffin-from-a.xml');
        fs.writeFileSync(puffinFile, puffinXml);
        // The "Kea notes" file, written from that export (footnote sc): the
        // title and the two names replaced, the Person's email removed, an
        // ORCID iD added to the organization, the Anonymous contributor
        // removed.
        const keaFile = testInfo.outputPath('kea-notes.xml');
        fs.writeFileSync(
            keaFile,
            nativeWithContributorsEdited(puffinXml, {
                from: PUFFIN,
                to: KEA,
                edits: {
                    PERSON: {names: {Ada: 'Kea', Lovelace: 'Moana'}, dropEmail: true},
                    ORGANIZATION: {names: {'Puffin Trust': 'Kea Trust'}, addOrcid: ORCID},
                    ANONYMOUS: {remove: true},
                },
            })
        );
        await nativeB.openTab('Import');
        await expect(nativeB.changeFileButton()).toBeVisible();
        await nativeB.upload(puffinFile);
        const puffinResults = await nativeB.pressImport();
        await expect(nativeB.tabsNamed(NATIVE.importResults)).toHaveCount(3);
        await expect(puffinResults).toContainText(IMPORTED);
        const puffinLine = resultLines(puffinResults).filter({hasText: new RegExp(`^\\s*"\\d+" - "${PUFFIN}"\\s*$`)});
        await expect(puffinLine).toHaveCount(1);
        await expect(resultLines(puffinResults).filter({hasText: whole(NO_EMAIL('Puffin Trust'))})).toHaveCount(0);
        const puffinNumber = Number(((await puffinLine.innerText()).match(/"(\d+)"/) || [])[1]);
        expect(puffinNumber).toBeGreaterThan(0);

        // The copy's "Contributors" in B (under "Preprint"): each
        // contributor's "Edit" shows the type it had in A, a Person with
        // its names and email, an organization with its name and Country,
        // an Anonymous one with no name box (Rule 20c).
        await workflow.gotoEditorial(puffinNumber);
        const contributors = new ContributorsScreen(side);
        await contributors.openFromWorkflow();
        await expect(contributors.rows()).toHaveCount(3, {timeout: T});
        let edit = await contributors.openEditPanel('Ada Lovelace');
        await expect(contributors.typeRadio(edit, 'Person')).toBeChecked();
        await expect(contributors.input('givenName', 'en')).toHaveValue('Ada');
        await expect(contributors.input('familyName', 'en')).toHaveValue('Lovelace');
        await expect(contributors.input('email')).toHaveValue(mailOf(ada));
        await contributors.closePanel(edit);
        edit = await contributors.openEditPanel('Puffin Trust');
        await expect(contributors.typeRadio(edit, 'Organization or group')).toBeChecked();
        await expect(contributors.input('organizationName', 'en')).toHaveValue('Puffin Trust');
        await expect(contributors.input('country').locator('option:checked')).toHaveText('Canada');
        await contributors.closePanel(edit);
        edit = await contributors.openEditPanel('Anonymous');
        await expect(contributors.typeRadio(edit, 'Anonymous')).toBeChecked();
        await expect(contributors.input('email')).toBeVisible();
        await expect(contributors.input('givenName', 'en')).toHaveCount(0);
        await expect(contributors.input('familyName', 'en')).toHaveCount(0);
        await expect(contributors.input('organizationName', 'en')).toHaveCount(0);
        await contributors.closePanel(edit);

        // A Person with no email: the "Kea notes" file imported: the success
        // text, its line and, under "Errors occured:", "The author Kea does
        // not have an email."; the copy's Kea Moana has an empty email box,
        // and "Save" is refused with "This field is required." under it, the
        // panel staying open (Rule 12b).
        await nativeB.openTab('Import');
        await expect(nativeB.changeFileButton()).toBeVisible();
        await nativeB.upload(keaFile);
        const keaResults = await nativeB.pressImport();
        await expect(nativeB.tabsNamed(NATIVE.importResults)).toHaveCount(4);
        await expect(keaResults).toContainText(IMPORTED);
        const keaLine = resultLines(keaResults).filter({hasText: new RegExp(`^\\s*"\\d+" - "${KEA}"\\s*$`)});
        await expect(keaLine).toHaveCount(1);
        await expect(keaResults).toContainText('Errors occured:');
        await expect(resultLines(keaResults).filter({hasText: whole(NO_EMAIL('Kea'))})).toHaveCount(1);
        const keaNumber = Number(((await keaLine.innerText()).match(/"(\d+)"/) || [])[1]);
        expect(keaNumber).toBeGreaterThan(0);
        await workflow.gotoEditorial(keaNumber);
        await contributors.openFromWorkflow();
        await expect(contributors.rows()).toHaveCount(2, {timeout: T});
        edit = await contributors.openEditPanel('Kea Moana');
        await expect(contributors.typeRadio(edit, 'Person')).toBeChecked();
        await expect(contributors.input('givenName', 'en')).toHaveValue('Kea');
        await expect(contributors.input('email')).toHaveValue('');
        await contributors.saveButton(edit).click();
        await expect(contributors.fieldError(edit, 'email').filter({hasText: 'This field is required.'})).toBeVisible({timeout: T});
        await expect(edit).toBeVisible();
        await contributors.closePanel(edit);

        // The copies exported: B's "Puffin colony notes" and "Kea notes"
        // ticked on "Export Preprints" and exported: Ada Lovelace's ORCID
        // iD, "ANONYMOUS" for the Anonymous contributor's name, and no ORCID
        // iD for Kea Trust, whose element is there (Rule 20c).
        await nativeB.goto();
        await nativeB.openExportTab();
        await nativeB.list.box(PUFFIN).check();
        await nativeB.list.box(KEA).check();
        const copiesExported = await nativeB.list.pressExport(nativeB);
        const copiesXml = (await nativeB.download(copiesExported)).text;
        fs.writeFileSync(testInfo.outputPath('copies-from-b.xml'), copiesXml);
        const authors = authorsInFile(copiesXml);
        const named = (type, name) => authors.filter((x) => x.type === type && x.givenName === name);
        expect(named('PERSON', 'Ada'), 'Ada Lovelace in the file').toHaveLength(1);
        expect(named('PERSON', 'Ada')[0].xml).toContain(`<orcid>${ORCID}</orcid>`);
        expect(named('ANONYMOUS', 'ANONYMOUS'), 'the Anonymous contributor named "ANONYMOUS"').toHaveLength(1);
        expect(named('ORGANIZATION', 'Kea Trust'), 'Kea Trust in the file').toHaveLength(1);
        expect(named('ORGANIZATION', 'Kea Trust')[0].xml).not.toContain('<orcid>');

        // Control: A's Dashboard still lists "Okapi field notes" in
        // "Production" (Side effects bullet 3); no email from the import
        // (Rule 10; Side effects bullet 1).
        const dashA = new EditorialDashboardPage(side, a);
        await dashA.goto();
        await dashboardSearch(dashA, 'Okapi');
        const rowA = dashA.row(OKAPI);
        await expect(rowA).toHaveCount(1);
        await expect(rowA.getByRole('cell').first()).toHaveText(new RegExp(`^\\s*${okapi.submissionId}\\s*$`));
        await expect(dashA.stageCell(rowA)).toContainText('Production');
        await expectNoMailBesidesControl(browser, baseURL, pkpMail, a, manager, [ada]);
    });

    test('S14: sections in a Native XML file', async ({asUser, opsApi}, testInfo) => {
        test.setTimeout(300_000);
        const tag = makeTag('s14', testInfo);
        const a = `${tag}a`;
        const b = `${tag}b`;
        const manager = `${tag}mg`;
        const ada = `${tag}al`;
        // Given: A with "Preprints" and "Nabbed Notes", "Numbat notes"
        // posted in the second; B a new server's state; the "Gecko notes"
        // source by Ada Lovelace, no Country (footnote sc).
        const created = await opsApi.createContext({
            tag: a,
            context: contact(a),
            sections: [
                {abbrev: 'PRE', title: 'Preprints'},
                {abbrev: 'NAB', title: NABBED},
            ],
            users: [user(manager, 'Mona', 'Manager', ['manager']), user(ada, 'Ada', 'Lovelace', ['author'])],
        });
        await opsApi.createContext({tag: b, context: contact(b), users: [{username: manager, roles: ['manager']}]});
        await opsApi.createSubmission({
            tag: `${a}nb`,
            context: a,
            submitter: ada,
            title: NUMBAT,
            section: 'NAB',
            galleys: [{label: GALLEY, file: PREPRINT_FILE}],
            published: true,
        });
        await opsApi.createSubmission({tag: `${a}gk`, context: a, submitter: ada, title: GECKO, galleys: [{label: GALLEY, file: PREPRINT_FILE}]});
        expect(deleteSectionAbbrev(Number(created.contextId), 'NAB'), "NAB's abbrev rows deleted").toBeGreaterThan(0);

        const page = await pageAs(asUser, manager);
        // A's screens, the Dashboards and the export lists go through a second
        // page, so B's upload box keeps its file between the imports (Rule 8).
        const side = await page.context().newPage();
        const nativeA = new NativeXmlPage(side, a, NATIVE);
        const nativeB = new NativeXmlPage(page, b, NATIVE);

        // The "Gecko notes"/"Mink notes" file, written from A's export of
        // "Gecko notes" (footnote sc).
        await nativeA.goto();
        await nativeA.openExportTab();
        await nativeA.list.box(GECKO).check();
        const geckoExport = await nativeA.download(await nativeA.list.pressExport(nativeA));
        const geckoFile = testInfo.outputPath('gecko-mink.xml');
        fs.writeFileSync(geckoFile, nativeWithUnknownSection(geckoExport.text, {element: 'preprint', from: GECKO, first: GECKO, second: MINK, sectionRef: 'ZZZ'}));

        // The export's warning: "Numbat notes" ticked alone and exported:
        // the success sentence, then "Warnings encountered:", "Preprint" and
        // the line naming "Nabbed Notes"; "Download Exported File" gives an
        // .xml file (Rules 16, 16b).
        await nativeA.goto();
        await nativeA.openExportTab();
        await nativeA.list.box(NUMBAT).check();
        const warned = await nativeA.list.pressExport(nativeA);
        await expect(warned).toContainText(EXPORTED);
        await expect(warned).toHaveText(inOrder(EXPORTED, 'Warnings encountered:', 'Preprint', NO_ABBREV_LINE(NUMBAT, NABBED)));
        await expect(resultLines(warned).filter({hasText: whole(NO_ABBREV_LINE(NUMBAT, NABBED))})).toHaveCount(1);
        await expect(nativeA.downloadButton(warned)).toBeVisible();
        const numbatExport = await nativeA.download(warned);
        expect(numbatExport.name).toMatch(/\.xml$/);
        expect(numbatExport.text).toContain(NUMBAT);
        const numbatFile = testInfo.outputPath('numbat-no-section.xml');
        fs.writeFileSync(numbatFile, numbatExport.text);

        // Imported with no section: on B's "Import", the file chosen and
        // imported: "The process failed…", then under "Errors occured:" and
        // "Generic Items" the article's refusal (Rules 11, 12a, 20).
        await nativeB.goto();
        await nativeB.expectSelected('Import');
        await nativeB.upload(numbatFile);
        const noSection = await nativeB.pressImport();
        await expect(nativeB.tabsNamed(NATIVE.importResults)).toHaveCount(1);
        await expect(noSection).toContainText(FAILED);
        await expect(noSection).toHaveText(inOrder(FAILED, 'Errors occured:', 'Generic Items', NO_SECTION_LINE(NUMBAT)));
        await expect(resultLines(noSection).filter({hasText: whole(NO_SECTION_LINE(NUMBAT))})).toHaveCount(1);

        // A section B lacks, after a good submission: "Change File", the
        // "Gecko notes" file imported: another "Import Results" tab, "The
        // process failed…", the "ZZZ" refusal for "Mink notes" under
        // "Errors occured:" and "Generic Items", and under it "The author Ada
        // does not have a country." for "Gecko notes"; its other lines are
        // left unread (A8) (Rules 12, 12a).
        await nativeB.openTab('Import');
        await expect(nativeB.changeFileButton()).toBeVisible();
        await nativeB.upload(geckoFile);
        const unknown = await nativeB.pressImport();
        await expect(nativeB.tabsNamed(NATIVE.importResults)).toHaveCount(2);
        await expect(unknown).toContainText(FAILED);
        await expect(unknown).toHaveText(
            inOrder(FAILED, 'Errors occured:', 'Generic Items', UNKNOWN_SECTION_LINE('ZZZ', MINK), NO_COUNTRY('Ada'))
        );
        await expect(resultLines(unknown).filter({hasText: whole(UNKNOWN_SECTION_LINE('ZZZ', MINK))})).toHaveCount(1);
        await expect(resultLines(unknown).filter({hasText: whole(NO_COUNTRY('Ada'))}).first()).toBeVisible();

        // B's Dashboard lists no submission: "No Items" for "Numbat", "Gecko"
        // and "Mink"; the positive control, A's Dashboard searched the same
        // way, lists "Numbat notes" and "Gecko notes" (Rules 11, 12a).
        const dashA = new EditorialDashboardPage(side, a);
        await dashA.goto();
        for (const [phrase, title] of [['Numbat', NUMBAT], ['Gecko', GECKO]]) {
            await dashboardSearch(dashA, phrase);
            await expect(dashA.row(title), `A lists ${title}`).toHaveCount(1);
        }
        const dashB = new EditorialDashboardPage(side, b);
        await dashB.goto();
        for (const [phrase, title] of [['Numbat', NUMBAT], ['Gecko', GECKO], ['Mink', MINK]]) {
            await dashboardSearch(dashB, phrase);
            await expect(dashB.noItemsRow(), `B: ${phrase}`).toHaveCount(1);
            await expect(dashB.dataRows(), `B: ${phrase}`).toHaveCount(1);
            await expect(dashB.row(title), `B: ${phrase}`).toHaveCount(0);
        }

        // B's "Export Preprints" lists no submission, read after the list's
        // own fetch: its empty line and no lines; the positive control, A's
        // list read the same way, lists "Numbat notes" (Rules 12a, 14).
        await nativeA.gotoExportList();
        await expect(nativeA.list.item(NUMBAT)).toHaveCount(1);
        const nativeBList = new NativeXmlPage(side, b, NATIVE);
        await nativeBList.gotoExportList();
        await expect(nativeBList.list.title()).toHaveText('Preprints');
        await expect(nativeBList.list.emptyLine()).toHaveText(/^\s*No submissions found\.\s*$/);
        await expect(nativeBList.list.items()).toHaveCount(0);

        // The abbreviation added: Settings › Server › "Sections", "Edit" on
        // "Nabbed Notes" (its box empty), NAB typed and saved (Rule 16b).
        const sections = new SectionsTab(side, a);
        await sections.goto();
        const win = await sections.openEdit(NABBED);
        await expect(win.box('abbrev[en]')).toHaveValue('');
        await win.type('abbrev[en]', 'NAB');
        const saved = await win.saveAndClose();
        expect(saved.ok(), 'the section saved').toBe(true);

        // Exported again: the new results tab has no "exported without a
        // section" line, read beside its success sentence and button (Rule
        // 16b).
        await nativeA.goto();
        await nativeA.openExportTab();
        await nativeA.list.box(NUMBAT).check();
        const clean = await nativeA.list.pressExport(nativeA);
        await expect(clean).toContainText(EXPORTED);
        await expect(nativeA.downloadButton(clean)).toBeVisible();
        await expect(clean).not.toContainText('was exported without a section');
        await expect(resultLines(clean).filter({hasText: /was exported without a section/})).toHaveCount(0);
        const nabExport = await nativeA.download(clean);
        expect(nabExport.name).toMatch(/\.xml$/);
        const nabFile = testInfo.outputPath('numbat-nab.xml');
        fs.writeFileSync(nabFile, nabExport.text);

        // That file on B's "Import" ("Change File"): another "Import Results"
        // tab, "The process failed…", then under "Errors occured:" and
        // "Generic Items" the "NAB" refusal for "Numbat notes" (Rules 12a, 20).
        await nativeB.openTab('Import');
        await expect(nativeB.changeFileButton()).toBeVisible();
        await nativeB.upload(nabFile);
        const nab = await nativeB.pressImport();
        await expect(nativeB.tabsNamed(NATIVE.importResults)).toHaveCount(3);
        await expect(nab).toContainText(FAILED);
        await expect(nab).toHaveText(inOrder(FAILED, 'Errors occured:', 'Generic Items', UNKNOWN_SECTION_LINE('NAB', NUMBAT)));
        await expect(resultLines(nab).filter({hasText: whole(UNKNOWN_SECTION_LINE('NAB', NUMBAT))})).toHaveCount(1);

        // Control: A's "Export Preprints" still lists "Numbat notes" (Rule 14;
        // Side effects bullet 3).
        await nativeA.gotoExportList();
        await expect(nativeA.list.item(NUMBAT)).toHaveCount(1);
        await expect(nativeA.list.box(NUMBAT)).toBeVisible();
    });
});
