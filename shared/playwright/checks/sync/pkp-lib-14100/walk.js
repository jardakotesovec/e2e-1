// PR review of pkp-lib#14099 (pkp-lib#14100, stable-3_5_0): the reader-facing header's menus and an
// announcement image's tag, on PKP's default dataset, all three apps.
//   For each user (signed out, the manager, a sub-editor, an author): the press/journal/server home page,
//   the user menu's links (#navigationUserWrapper) and the primary menu's (#navigationPrimary): each
//   link's visible text and whether a span.task_count element is in it, and whether "task_count" shows as text.
//   MODE=dash: the "Dashboard" entry titled `Desk & "Tasks"` (en), then the same reads.
//   MODE=change (once per fleet): primary item "About" titled `Policies & "Ethics"` (en), and the first
//   announcement given an image with alt text `Bridge & "tower" <b>`; then the announcement page's img.
// Reset first: PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature pr-14100 --dataset --reset
// Run: PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=pr-14100 PROBE_RUN=<label> [MODE=change] node bin/probe.js all shared/playwright/checks/sync/pkp-lib-14100/walk.js
// Seen 2026-12-21, round 1, OJS, OMP and OPS on the 3.5 dataset fleets (the journal has a second "Forms"
// language), lib/pkp at the base 7052e85308 and at the head 178ea4ae83:
//   base: rvaca's / the author's "Dashboard" holds span.task_count ("Dashboard 0", OMP rvaca "Dashboard 12");
//     the name has none (U05 A15, pkp-e2e#1034); an announcement image's alt `Bridge & "tower" <b>` reads
//     `Bridge & ` with stray attributes `tower"` and `<b` (list and page).
//   head: the same "Dashboard" reads `Dashboard <span class="task_count"> 0 </span>` as text (item 1); the sub-editor's
//     "Dashboard" plain at both; the alt reads as typed, src unchanged; `Policies & "Ethics"` as typed at both.
//   head + dashboard-title.patch: "Dashboard 0 [badge]" again, and the name gets its badge back (A15), alt and
//     titles as at the head.
const {forEachApp, launch, signIn, sql, apiAs, idle} = require('../../../probe');

const USERS = {ojs: ['rvaca', 'dbuskins', 'amwandenga'], omp: ['rvaca', 'dbuskins', 'afinkel'], ops: ['rvaca', 'dbuskins', 'zwoods']};
const ALT = 'Bridge & "tower" <b>';

async function change(app) {
    const about = sql(app, "select navigation_menu_item_id from navigation_menu_items where type='NMI_TYPE_ABOUT' and context_id=1 limit 1").trim();
    sql(app, `delete from navigation_menu_item_settings where navigation_menu_item_id=${about} and setting_name='title' and locale='en'`);
    sql(app, `insert into navigation_menu_item_settings (navigation_menu_item_id, locale, setting_name, setting_value, setting_type) values (${about}, 'en', 'title', 'Policies & "Ethics"', 'string')`);
    // The announcement, saved as the manager through the API the screen calls; the image object without an
    // upload is stored as sent (sec-292's mechanism), with a plain file name: only the alt text carries & and ".
    const {page, close} = await launch(app);
    try {
        await signIn(page, 'rvaca', {password: 'rvacarvaca', contextPath: app.contextPath});
        await page.goto(app.url(`/index.php/${app.contextPath}/en/management/settings/announcements`));
        await idle(page).catch(() => {});
        await apiAs(page, 'PUT', `contexts/1`, {enableAnnouncements: true});
        const r = await apiAs(page, 'POST', 'announcements', {
            title: {en: 'PR 14100 check'}, description: {en: '<p>Body</p>'}, descriptionShort: {en: '<p>Short</p>'},
            image: {name: 'bridge.png', uploadName: 'announcement_bridge.png', dateUploaded: '2026-12-21 12:00:00', altText: ALT},
        });
        console.log(`[fact] ${app.name} POST announcements -> ${r.status()} ${(await r.text()).slice(0, 200)}`);
    } finally {
        await close();
    }
    console.log(`[fact] ${app.name} changed: about item ${about}; image stored: ${sql(app, "select setting_value from announcement_settings where setting_name='image'").trim()}`);
}

async function menus(app, page, who) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/index`));
    for (const sel of ['#navigationUserWrapper', '#navigationPrimary']) {
        const rows = await page.locator(`${sel} a`).evaluateAll((as) => as.map((a) =>
            `${a.textContent.replace(/\s+/g, ' ').trim()}${a.querySelector('span.task_count') ? ' [badge element]' : ''}`));
        console.log(`[fact] ${app.name} ${who} ${sel}: ${JSON.stringify(rows)}`);
    }
    if (process.env.DUMP) console.log(`[fact] ${app.name} ${who} user menu html: ${(await page.locator('#navigationUserWrapper').innerHTML()).replace(/\s+/g, ' ')}`);
    const text = await page.locator('header').innerText().catch(() => '');
    console.log(`[fact] ${app.name} ${who} header text shows "task_count": ${/task_count/.test(text)}`);
}

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet');
    if (process.env.MODE === 'change') await change(app);
    if (process.env.MODE === 'dash') {
        // The "Dashboard" entry (the user menu's child item) titled `Desk & "Tasks"` (en)
        const dash = sql(app, "select i.navigation_menu_item_id from navigation_menu_items i join navigation_menu_item_settings s using (navigation_menu_item_id) where i.type='NMI_TYPE_USER_DASHBOARD' and i.context_id=1 and s.setting_name='titleLocaleKey' and s.setting_value='navigation.dashboard' limit 1").trim();
        sql(app, `delete from navigation_menu_item_settings where navigation_menu_item_id=${dash} and setting_name='title' and locale='en'`);
        sql(app, `insert into navigation_menu_item_settings (navigation_menu_item_id, locale, setting_name, setting_value, setting_type) values (${dash}, 'en', 'title', 'Desk & "Tasks"', 'string')`);
        console.log(`[fact] ${app.name} dashboard item ${dash} titled Desk & "Tasks"`);
    }
    for (const who of ['signed out', ...USERS[app.name]]) {
        const {page, close} = await launch(app);
        try {
            if (who !== 'signed out') await signIn(page, who, {password: who + who, contextPath: app.contextPath});
            await menus(app, page, who);
            if (who === 'signed out') {
                const ann = sql(app, 'select max(announcement_id) from announcements').trim();
                if (ann) {
                    for (const where of [`announcement/view/${ann}`, 'announcement', 'index']) {
                    await page.goto(app.url(`/index.php/${app.contextPath}/en/${where}`));
                    const img = await page.locator('img.obj_announcement_full_image, img.obj_announcement_summary_image').evaluateAll((is) => is.map((i) =>
                        ({alt: i.getAttribute('alt'), src: i.getAttribute('src'), attrs: i.getAttributeNames()})));
                    console.log(`[fact] ${app.name} ${where} img: ${JSON.stringify(img)} (alt as typed: ${img.length > 0 && img.every((i) => i.alt === ALT)})`);
                    }
                }
            }
        } finally {
            await close();
        }
    }
});
