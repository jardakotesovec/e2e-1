// UI dependency update of 2026-12-14 (pkp/ui-library#1089, vue 3.5.22 -> 3.5.47): OJS's Cypress
// ReviewerRecommendation.cy.js:107 failed once on pkp/ojs#6245 (8.2, mariadb): right after "Add
// Recommendation" saved and the new row appeared, "More Actions" on that row was clicked and its menu
// ("Edit", "Delete") never showed; the screenshot has the focus back on "Add Recommendation".
// Does that click lose its menu more often with the update than on main?
//
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/dep-update-2026-12-14/recommendation-menu.js
//
// Run once on main and once with the update applied (bin/try-fix.js, DEP-UPDATE.md step 5). Each round
// adds a recommendation through the window, waits for its row as the Cypress test does, clicks the
// row's "More Actions" at once and records whether "Edit" shows within 3 s.
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const ROUNDS = Number(process.env.ROUNDS || 15);

forEachApp(async (app) => {
    const T = tag('recmenu');
    const mgr = `${T}mgr`;
    await app.api.createContext({tag: T, users: [{username: mgr, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'}]});
    const facts = {rounds: [], opened: 0, missed: 0};
    const {page, close} = await launch(app);
    try {
        await signIn(page, mgr, {contextPath: T});
        // As the Cypress test's accessReviewerRecommendations(): the Review tab, then its side tab.
        await page.goto(app.url(`/index.php/${T}/en/management/settings/workflow#review`));
        await idle(page);
        await page.locator('button, [role=tab]').filter({hasText: 'Reviewer Recommendations'}).first().click();
        const manager = page.locator('[data-cy="reviewer-recommendation-manager"]');
        await manager.waitFor({timeout: 30_000});
        for (let i = 1; i <= ROUNDS; i++) {
            const title = `Probe recommendation ${i}`;
            const before = await manager.locator('tbody > tr').count();
            await manager.getByRole('button', {name: 'Add Recommendation'}).click();
            const dialog = page.locator('div[role=dialog]').filter({hasText: 'Add Recommendation'});
            await dialog.locator('input#reviewerRecommendation-title-control-en').fill(title);
            await page.locator('select[name="type"]').selectOption({index: 0});
            await dialog.getByRole('button', {name: 'Save'}).click();
            await manager.locator('tbody > tr').nth(before).waitFor({timeout: 15_000});
            const row = manager.locator('tr').filter({hasText: title});
            await row.locator('button[aria-label*="More Actions"]').click();
            let opened = true;
            try {
                await manager.locator('button:has-text("Edit"), [role=menuitem]:has-text("Edit")').first().waitFor({state: 'visible', timeout: 3_000});
            } catch {
                opened = false;
                await shot(page, `missed-${i}`);
            }
            const focus = await page.evaluate(() => (document.activeElement?.innerText || document.activeElement?.tagName || '').trim().slice(0, 40));
            facts.rounds.push({i, opened, focus});
            facts[opened ? 'opened' : 'missed']++;
            await page.keyboard.press('Escape');
            await page.waitForTimeout(300);
        }
    } catch (e) {
        facts.error = String(e.message || e).slice(0, 400);
        await shot(page, `error-${app.name}`).catch(() => {});
    } finally {
        record(`result-${app.name}`, facts);
        await close();
    }
});
